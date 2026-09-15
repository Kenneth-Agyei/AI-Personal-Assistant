import { isValidRole, type AIMessage } from "@ai-personal-assistant/ai";

describe("conversations", () => {
  it("accepts valid message roles", () => {
    const roles: AIMessage["role"][] = ["system", "user", "assistant", "tool"];
    for (const role of roles) {
      expect(isValidRole(role)).toBe(true);
    }
  });

  it("user messages have content", () => {
    const msg: AIMessage = { role: "user", content: "Hello" };
    expect(msg.content.length).toBeGreaterThan(0);
  });

  it("assistant messages have content", () => {
    const msg: AIMessage = { role: "assistant", content: "Hi there" };
    expect(msg.content.length).toBeGreaterThan(0);
  });

  it("tool messages have content", () => {
    const msg: AIMessage = { role: "tool", content: "Result" };
    expect(msg.content).toBeDefined();
  });
});
