// AI Gateway — provider-agnostic interface
// Exposes: generate(), stream(), embed(), moderate(), safetyCheck()

import OpenAI from "openai";

// === Types ===

export interface ToolDefinition {
  id: string;
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
  status: "pending" | "executed" | "failed";
}

export interface AIMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCalls?: ToolCall[];
}

export interface AIResponse {
  text: string;
  toolCalls: ToolCall[];
  finishReason: "stop" | "tool_calls" | "length" | "content_filter";
}

export interface StreamChunk {
  type: "text" | "tool_call" | "done" | "error";
  content?: string;
  toolCallId?: string;
  toolName?: string;
  toolArguments?: string;
  finishReason?: string;
}

export interface ModelConfig {
  provider: string;
  model: string;
  temperature: number;
  maxTokens: number;
}

export interface ModerationResult {
  flagged: boolean;
  categories: Record<string, number>;
}

export interface SafetyResult {
  safe: boolean;
  issues: string[];
}

// === Utilities ===

export function validateToolDefinition(definition: ToolDefinition): boolean {
  return (
    typeof definition.name === "string" &&
    definition.name.length > 0 &&
    typeof definition.description === "string" &&
    definition.description.length > 0 &&
    typeof definition.parameters === "object" &&
    definition.parameters !== null
  );
}

export function formatToolResult(toolCallId: string, result: string): object {
  return {
    tool_call_id: toolCallId,
    result,
  };
}

export function buildSystemMessage(config: ModelConfig): AIMessage {
  return {
    role: "system",
    content: `You are a helpful AI assistant. Provider: ${config.provider}, Model: ${config.model}. Respond in the user's language. Use structured tool calls when appropriate.`,
  };
}

export function convertToOpenAIMessages(messages: AIMessage[]): Array<{ role: string; content: string }> {
  return messages.map((m) => ({
    role: m.role === "tool" ? "tool" : m.role,
    content: m.content,
  }));
}

export function isValidRole(role: string): boolean {
  return ["system", "user", "assistant", "tool"].includes(role);
}

// === AI Provider Interface ===

export interface AIProvider {
  generate(
    messages: AIMessage[],
    tools?: ToolDefinition[],
    modelConfig?: ModelConfig
  ): Promise<AIResponse>;
  stream(
    messages: AIMessage[],
    tools?: ToolDefinition[],
    modelConfig?: ModelConfig
  ): AsyncGenerator<StreamChunk>;
  embed(text: string): Promise<number[]>;
  moderate(text: string): Promise<ModerationResult>;
  safetyCheck(text: string): Promise<SafetyResult>;
}

// === OpenAI Provider ===

export class OpenAIProvider implements AIProvider {
  private client: OpenAI;
  private defaultModel: string;

  constructor(config: ModelConfig) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not configured");
    }
    this.client = new OpenAI({ apiKey });
    this.defaultModel = config.model;
  }

  async generate(
    messages: AIMessage[],
    tools?: ToolDefinition[],
    modelConfig?: ModelConfig
  ): Promise<AIResponse> {
    const model = modelConfig?.model || this.defaultModel;
    const temperature = modelConfig?.temperature ?? 0.7;
    const maxTokens = modelConfig?.maxTokens ?? 2048;

    const openaiMessages = convertToOpenAIMessages(messages);

    const params: OpenAI.Chat.ChatCompletionCreateParams = {
      model,
      messages: openaiMessages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
      temperature,
      max_tokens: maxTokens,
    };

    if (tools && tools.length > 0) {
      params.tools = tools.map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters as OpenAI.Chat.Completions.FunctionDefinitionParameters,
        },
      }));
      params.tool_choice = "auto";
    }

    const response = await this.client.chat.completions.create(params);
    const choice = response.choices[0];
    const message = choice.message;

    const toolCalls: ToolCall[] = [];
    if (message.tool_calls) {
      for (const tc of message.tool_calls) {
        toolCalls.push({
          id: tc.id,
          name: tc.function.name,
          arguments: JSON.parse(tc.function.arguments || "{}"),
          status: "pending",
        });
      }
    }

    return {
      text: message.content || "",
      toolCalls,
      finishReason: choice.finish_reason as AIResponse["finishReason"],
    };
  }

  async *stream(
    messages: AIMessage[],
    tools?: ToolDefinition[],
    modelConfig?: ModelConfig
  ): AsyncGenerator<StreamChunk> {
    const model = modelConfig?.model || this.defaultModel;
    const temperature = modelConfig?.temperature ?? 0.7;
    const maxTokens = modelConfig?.maxTokens ?? 2048;

    const openaiMessages = convertToOpenAIMessages(messages);

    const params: OpenAI.Chat.ChatCompletionCreateParamsStreaming = {
      model,
      messages: openaiMessages as OpenAI.Chat.Completions.ChatCompletionMessageParam[],
      temperature,
      max_tokens: maxTokens,
      stream: true,
    };

    if (tools && tools.length > 0) {
      params.tools = tools.map((t) => ({
        type: "function",
        function: {
          name: t.name,
          description: t.description,
          parameters: t.parameters as OpenAI.Chat.Completions.FunctionDefinitionParameters,
        },
      }));
      params.tool_choice = "auto";
    }

    const stream = await this.client.chat.completions.create(params);

    let fullContent = "";
    const accumulatedToolArgs: Record<string, string> = {};
    const accumulatedToolNames: Record<string, string> = {};
    const accumulatedToolIds: Record<string, string> = {};

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta;
      if (!delta) continue;

      if (delta.content) {
        fullContent += delta.content;
        yield { type: "text", content: delta.content };
      }

      if (delta.tool_calls) {
        for (const tc of delta.tool_calls) {
          const id = tc.id || "";
          if (tc.function?.name) {
            accumulatedToolNames[id] = tc.function.name;
          }
          if (tc.function?.arguments) {
            accumulatedToolArgs[id] = (accumulatedToolArgs[id] || "") + tc.function.arguments;
          }
          accumulatedToolIds[id] = id;
          yield {
            type: "tool_call",
            toolCallId: id,
            toolName: accumulatedToolNames[id],
            toolArguments: accumulatedToolArgs[id],
          };
        }
      }

      if (chunk.choices[0]?.finish_reason) {
        // Yield tool calls as done
        for (const [id, name] of Object.entries(accumulatedToolNames)) {
          yield {
            type: "tool_call",
            toolCallId: id,
            toolName: name,
            toolArguments: accumulatedToolArgs[id],
          };
        }
        yield {
          type: "done",
          finishReason: chunk.choices[0].finish_reason,
        };
      }
    }
  }

  async embed(text: string): Promise<number[]> {
    const response = await this.client.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });
    return response.data[0].embedding;
  }

  async moderate(text: string): Promise<ModerationResult> {
    const response = await this.client.moderations.create({ input: text });
    const result = response.results[0];
    return {
      flagged: result.flagged,
      categories: result.categories as Record<string, number>,
    };
  }

  async safetyCheck(text: string): Promise<SafetyResult> {
    const moderation = await this.moderate(text);
    if (moderation.flagged) {
      const issues = Object.entries(moderation.categories)
        .filter(([, score]) => score > 0.5)
        .map(([category]) => category);
      return { safe: false, issues };
    }
    return { safe: true, issues: [] };
  }
}

// === Factory ===

export function createAIProvider(config?: Partial<ModelConfig>): AIProvider {
  const provider = config?.provider || process.env.AI_DEFAULT_PROVIDER || "openai";
  const model = config?.model || process.env.AI_DEFAULT_MODEL || "gpt-4";
  const temperature = config?.temperature ?? 0.7;
  const maxTokens = config?.maxTokens ?? 2048;

  const fullConfig: ModelConfig = { provider, model, temperature, maxTokens };

  if (provider === "openai") {
    return new OpenAIProvider(fullConfig);
  }

  throw new Error(`Unsupported AI provider: ${provider}`);
}
