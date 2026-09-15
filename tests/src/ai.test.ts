import {
  validateToolDefinition,
  formatToolResult,
  buildSystemMessage,
  convertToOpenAIMessages,
  isValidRole,
  OpenAIProvider,
  createAIProvider,
  type ToolDefinition,
  type AIMessage,
  type ModelConfig,
} from "@ai-personal-assistant/ai";

describe("ai", () => {
  describe("validateToolDefinition", () => {
    it("returns true for valid definition", () => {
      const def: ToolDefinition = {
        id: "1",
        name: "get_weather",
        description: "Get the weather",
        parameters: { type: "object", properties: {} },
      };
      expect(validateToolDefinition(def)).toBe(true);
    });

    it("returns false for missing name", () => {
      const def: ToolDefinition = {
        id: "1",
        name: "",
        description: "Get the weather",
        parameters: {},
      };
      expect(validateToolDefinition(def)).toBe(false);
    });

    it("returns false for missing description", () => {
      const def: ToolDefinition = {
        id: "1",
        name: "get_weather",
        description: "",
        parameters: {},
      };
      expect(validateToolDefinition(def)).toBe(false);
    });

    it("returns false for missing parameters", () => {
      const def: ToolDefinition = {
        id: "1",
        name: "get_weather",
        description: "Get the weather",
        parameters: null as any,
      };
      expect(validateToolDefinition(def)).toBe(false);
    });
  });

  describe("formatToolResult", () => {
    it("formats tool result correctly", () => {
      const result = formatToolResult("call-123", "The weather is sunny");
      expect(result).toEqual({
        tool_call_id: "call-123",
        result: "The weather is sunny",
      });
    });
  });

  describe("buildSystemMessage", () => {
    it("builds system message with config", () => {
      const config: ModelConfig = {
        provider: "openai",
        model: "gpt-4",
        temperature: 0.7,
        maxTokens: 2048,
      };
      const msg = buildSystemMessage(config);
      expect(msg.role).toBe("system");
      expect(msg.content).toContain("openai");
      expect(msg.content).toContain("gpt-4");
    });
  });

  describe("convertToOpenAIMessages", () => {
    it("converts user message", () => {
      const messages: AIMessage[] = [{ role: "user", content: "Hello" }];
      const result = convertToOpenAIMessages(messages);
      expect(result).toEqual([{ role: "user", content: "Hello" }]);
    });

    it("converts assistant message", () => {
      const messages: AIMessage[] = [{ role: "assistant", content: "Hi there" }];
      const result = convertToOpenAIMessages(messages);
      expect(result).toEqual([{ role: "assistant", content: "Hi there" }]);
    });

    it("converts tool message", () => {
      const messages: AIMessage[] = [{ role: "tool", content: "Result" }];
      const result = convertToOpenAIMessages(messages);
      expect(result).toEqual([{ role: "tool", content: "Result" }]);
    });
  });

  describe("isValidRole", () => {
    it("returns true for valid roles", () => {
      expect(isValidRole("system")).toBe(true);
      expect(isValidRole("user")).toBe(true);
      expect(isValidRole("assistant")).toBe(true);
      expect(isValidRole("tool")).toBe(true);
    });

    it("returns false for invalid roles", () => {
      expect(isValidRole("invalid")).toBe(false);
      expect(isValidRole("")).toBe(false);
    });
  });

  describe("OpenAIProvider", () => {
    it("throws when API key is not configured", () => {
      const originalEnv = process.env.OPENAI_API_KEY;
      delete process.env.OPENAI_API_KEY;
      expect(() => new OpenAIProvider({ provider: "openai", model: "gpt-4", temperature: 0.7, maxTokens: 2048 })).toThrow("OPENAI_API_KEY is not configured");
      process.env.OPENAI_API_KEY = originalEnv || "";
    });
  });

  describe("createAIProvider", () => {
    it("throws for unsupported provider", () => {
      const originalEnv = process.env.OPENAI_API_KEY;
      delete process.env.OPENAI_API_KEY;
      expect(() => createAIProvider({ provider: "unsupported", model: "test", temperature: 0.7, maxTokens: 2048 })).toThrow("Unsupported AI provider");
      process.env.OPENAI_API_KEY = originalEnv || "";
    });
  });
});
