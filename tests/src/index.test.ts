import { ok } from "@ai-personal-assistant/shared";

describe("shared", () => {
  it("ok() returns a success Result", () => {
    const result = ok(42);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(42);
    }
  });
});
