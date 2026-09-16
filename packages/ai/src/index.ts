import { AIMessage, AIResponse, ToolDefinition, ToolCall, StreamChunk, ModelConfig, ModerationResult, SafetyResult } from "./types";
import { OpenAIProvider } from "./providers/OpenAIProvider";
import { createAIProvider } from "./providerFactory";
import { memoryService } from "../memory/src/index";

export class AIProvider implements AIProvider {
  private provider: ReturnType<typeof createAIProvider>;

  constructor(config: ModelConfig) {
    this.provider = createAIProvider(config);
  }

  async generate(
    messages: AIMessage[],
    tools?: ToolDefinition[],
    modelConfig?: ModelConfig
  ): Promise<AIResponse> {
    const userId = messages.find((m) => m.role === "user")?.metadata?.userId as string | undefined;
    let memoryContext = "";
    if (userId) {
      const lastUserMessage = messages.filter((m) => m.role === "user").pop();
      const query = lastUserMessage?.content || "";
      const relevant = await memoryService.retrieveRelevantMemories(userId, query, 5);
      if (relevant.length > 0) {
        memoryContext = "Relevant memories:\n" + relevant.map((m) => `- [${m.category}, confidence=${m.confidence}] ${m.content}`).join("\n") + "\n";
      }
    }

    const systemMessage = {
      role: "system" as const,
      content: memoryContext + "You are a helpful AI assistant. Respond in the user's language. Use structured tool calls when appropriate.",
    };

    const updatedMessages = [systemMessage, ...messages.filter((m) => m.role !== "system")];

    return this.provider.generate(updatedMessages, tools, modelConfig);
  }

  async *stream(
    messages: AIMessage[],
    tools?: ToolDefinition[],
    modelConfig?: ModelConfig
  ): AsyncGenerator<StreamChunk> {
    const userId = messages.find((m) => m.role === "user")?.metadata?.userId as string | undefined;
    let memoryContext = "";
    if (userId) {
      const lastUserMessage = messages.filter((m) => m.role === "user").pop();
      const query = lastUserMessage?.content || "";
      const relevant = await memoryService.retrieveRelevantMemories(userId, query, 5);
      if (relevant.length > 0) {
        memoryContext = "Relevant memories:\n" + relevant.map((m) => `- [${m.category}, confidence=${m.confidence}] ${m.content}`).join("\n") + "\n";
      }
    }

    const systemMessage = {
      role: "system" as const,
      content: memoryContext + "You are a helpful AI assistant. Respond in the user's language. Use structured tool calls when appropriate.",
    };

    const updatedMessages = [systemMessage, ...messages.filter((m) => m.role !== "system")];

    for await (const chunk of this.provider.stream(updatedMessages, tools, modelConfig)) {
      yield chunk;
    }
  }

  async embed(text: string): Promise<number[]> {
    return this.provider.embed(text);
  }

  async moderate(text: string): Promise<ModerationResult> {
    return this.provider.moderate(text);
  }

  async safetyCheck(text: string): Promise<SafetyResult> {
    return this.provider.safetyCheck(text);
  }
}

export function createAIProvider(config?: Partial<ModelConfig>): AIProvider {
  const provider = config?.provider || process.env.AI_DEFAULT_PROVIDER || "openai";
  const model = config?.model || process.env.AI_DEFAULT_MODEL || "gpt-4";
  const temperature = config?.temperature ?? 0.7;
  const maxTokens = config?.maxTokens ?? 2048;

  const fullConfig: ModelConfig = { provider, model, temperature, maxTokens };

  if (provider === "openai") {
    return new AIProvider(fullConfig);
  }

  throw new Error(`Unsupported AI provider: ${provider}`);
}
