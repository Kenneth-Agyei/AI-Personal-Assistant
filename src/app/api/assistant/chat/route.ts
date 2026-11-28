import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isTextUIPart,
  toUIMessageStream,
  type UIMessage,
} from 'ai';
import { getDatabase } from '@/db';
import {
  ProviderConfigurationError,
  ProviderConsentError,
  streamAssistantResponse,
} from '@/core/ai/gateway';
import { getUserModelConfig } from '@/core/ai/models';
import {
  appendConversationMessage,
  buildAssistantInstructions,
  createConversation,
  getConversationWithMessages,
} from '@/core/orchestrator/chat';
import { getAuthContext } from '@/core/security/session';
import { buildAiSdkTools } from '@/core/tools/registry';
import { jsonError } from '@/lib/http';

export const maxDuration = 30;

function extractUserText(message: UIMessage | undefined): string {
  if (!message) return '';
  return message.parts
    .filter(isTextUIPart)
    .map((p) => p.text)
    .join('\n')
    .trim();
}

export async function POST(req: Request): Promise<Response> {
  const { db, sqlite } = getDatabase();
  const auth = await getAuthContext(db, req);
  if (!auth) {
    return jsonError('Unauthorized', 'UNAUTHORIZED', 401);
  }

  let body: { messages?: UIMessage[]; conversationId?: string };
  try {
    body = (await req.json()) as { messages?: UIMessage[]; conversationId?: string };
  } catch {
    return jsonError('Invalid JSON request body', 'INVALID_JSON', 400);
  }

  const uiMessages = Array.isArray(body.messages) ? body.messages : [];
  if (uiMessages.length === 0) {
    return jsonError('Messages array is required', 'VALIDATION_ERROR', 400);
  }

  const lastMessage = uiMessages[uiMessages.length - 1];
  const latestUserText = extractUserText(lastMessage);
  const modelConfig = getUserModelConfig(db, auth.user.id);

  let conversationId = body.conversationId;
  if (conversationId) {
    const existing = getConversationWithMessages(db, conversationId, auth.user.id);
    if (!existing) {
      return jsonError('Conversation not found', 'NOT_FOUND', 404);
    }
  } else {
    const conv = createConversation(
      db,
      auth.user.id,
      latestUserText.slice(0, 80) || 'New Chat',
    );
    conversationId = conv.id;
  }

  if (latestUserText) {
    appendConversationMessage(db, {
      conversationId,
      role: 'user',
      content: latestUserText,
    });
  }

  const { instructions } = buildAssistantInstructions(db, sqlite, auth.user.id, latestUserText);
  const tools = buildAiSdkTools({
    db,
    sqlite,
    userId: auth.user.id,
    sessionId: auth.session.id,
  });

  try {
    const result = streamAssistantResponse({
      db,
      userId: auth.user.id,
      sessionId: auth.session.id,
      provider: modelConfig.provider,
      modelId: modelConfig.model,
      instructions,
      messages: await convertToModelMessages(uiMessages),
      tools,
      temperature: modelConfig.temperature,
      maxOutputTokens: modelConfig.maxTokens,
      onEnd: async (text) => {
        if (text.trim()) {
          appendConversationMessage(db, {
            conversationId,
            role: 'assistant',
            content: text,
          });
        }
      },
    });

    return createUIMessageStreamResponse({
      stream: toUIMessageStream({ stream: result.stream }),
      headers: {
        'X-Conversation-Id': conversationId,
      },
    });
  } catch (err) {
    if (err instanceof ProviderConsentError) {
      return jsonError(err.message, 'CONSENT_REQUIRED', 403);
    }
    if (err instanceof ProviderConfigurationError) {
      return jsonError(err.message, 'PROVIDER_NOT_CONFIGURED', 503);
    }
    const message = err instanceof Error ? err.message : 'Assistant request failed';
    return jsonError(message, 'ASSISTANT_ERROR', 500);
  }
}
