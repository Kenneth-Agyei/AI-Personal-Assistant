import { anthropic } from '@ai-sdk/anthropic';
import { google } from '@ai-sdk/google';
import { openai } from '@ai-sdk/openai';
import {
  generateText,
  isStepCount,
  streamText,
  type LanguageModel,
  type ModelMessage,
  type ToolSet,
} from 'ai';
import type { AssistantDatabase } from '@/db';
import { hasActiveProviderConsent } from '@/core/security/consent';
import { recordAuditEvent } from '@/core/security/audit';
import type { SupportedProvider } from './models';

export class ProviderConsentError extends Error {
  constructor(public readonly provider: SupportedProvider) {
    super(
      `Hosted AI provider '${provider}' requires explicit prompt-egress consent before sending prompts.`,
    );
    this.name = 'ProviderConsentError';
  }
}

export class ProviderConfigurationError extends Error {
  constructor(
    public readonly provider: SupportedProvider,
    envVar: string,
  ) {
    super(`API key for provider '${provider}' is not configured (${envVar}).`);
    this.name = 'ProviderConfigurationError';
  }
}

/**
 * Resolves a Vercel AI SDK LanguageModel instance for the requested provider and model ID.
 */
export function resolveLanguageModel(provider: SupportedProvider, modelId: string): LanguageModel {
  switch (provider) {
    case 'openai':
      if (!process.env.OPENAI_API_KEY) {
        throw new ProviderConfigurationError('openai', 'OPENAI_API_KEY');
      }
      return openai(modelId);
    case 'anthropic':
      if (!process.env.ANTHROPIC_API_KEY) {
        throw new ProviderConfigurationError('anthropic', 'ANTHROPIC_API_KEY');
      }
      return anthropic(modelId);
    case 'google':
      if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
        throw new ProviderConfigurationError('google', 'GOOGLE_GENERATIVE_AI_API_KEY');
      }
      return google(modelId);
  }
}

/**
 * Enforces explicit prompt-egress consent before transmitting user context to a hosted provider.
 */
export function assertHostedProviderConsent(
  db: AssistantDatabase,
  userId: string,
  sessionId: string,
  provider: SupportedProvider,
): void {
  if (!hasActiveProviderConsent(db, userId, provider)) {
    recordAuditEvent(db, {
      userId,
      sessionId,
      action: 'ai.egress_check',
      resourceType: 'provider_consent',
      status: 'denied',
      metadata: { provider, reason: 'missing_consent' },
    });
    throw new ProviderConsentError(provider);
  }
}

export interface GatewayCallParams {
  db: AssistantDatabase;
  userId: string;
  sessionId: string;
  provider: SupportedProvider;
  modelId: string;
  instructions: string;
  messages: ModelMessage[];
  tools?: ToolSet;
  temperature?: number;
  maxOutputTokens?: number;
  maxSteps?: number;
  /** Optional override for deterministic unit testing via MockLanguageModelV4. */
  modelOverride?: LanguageModel;
  onEnd?: (text: string) => void | Promise<void>;
}

export async function generateAssistantResponse(params: GatewayCallParams) {
  assertHostedProviderConsent(params.db, params.userId, params.sessionId, params.provider);
  const model = params.modelOverride ?? resolveLanguageModel(params.provider, params.modelId);

  return generateText({
    model,
    system: params.instructions,
    messages: params.messages,
    tools: params.tools,
    temperature: params.temperature,
    maxOutputTokens: params.maxOutputTokens,
    stopWhen: isStepCount(params.maxSteps ?? 5),
  });
}

export function streamAssistantResponse(params: GatewayCallParams) {
  assertHostedProviderConsent(params.db, params.userId, params.sessionId, params.provider);
  const model = params.modelOverride ?? resolveLanguageModel(params.provider, params.modelId);

  return streamText({
    model,
    system: params.instructions,
    messages: params.messages,
    tools: params.tools,
    temperature: params.temperature,
    maxOutputTokens: params.maxOutputTokens,
    stopWhen: isStepCount(params.maxSteps ?? 5),
    onEnd: params.onEnd
      ? async ({ text }) => {
          await params.onEnd?.(text);
        }
      : undefined,
  });
}
