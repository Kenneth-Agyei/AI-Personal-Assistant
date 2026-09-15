import { ok, fail, createAppError } from "@ai-personal-assistant/shared";

describe("shared", () => {
  it("ok() returns a success Result", () => {
    const result = ok(42);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe(42);
    }
  });

  it("fail() returns an error Result", () => {
    const result = fail(new Error("fail"));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.message).toBe("fail");
    }
  });

  it("createAppError builds structured errors", () => {
    const err = createAppError("bad", "BAD", 400);
    expect(err.message).toBe("bad");
    expect(err.code).toBe("BAD");
    expect(err.statusCode).toBe(400);
  });
});
