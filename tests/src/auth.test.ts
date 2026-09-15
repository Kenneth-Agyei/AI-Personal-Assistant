import { hashPassword, verifyPassword, generateAccessToken, verifyToken } from "@ai-personal-assistant/auth";

describe("auth", () => {
  it("hashPassword hashes a password", async () => {
    const hash = await hashPassword("password123");
    expect(hash).not.toBe("password123");
  });

  it("verifyPassword returns true for correct password", async () => {
    const hash = await hashPassword("password123");
    expect(await verifyPassword("password123", hash)).toBe(true);
  });

  it("verifyPassword returns false for wrong password", async () => {
    const hash = await hashPassword("password123");
    expect(await verifyPassword("wrong", hash)).toBe(false);
  });

  it("generateAccessToken produces a valid token", () => {
    const token = generateAccessToken("user-123");
    const decoded = verifyToken(token) as { sub: string };
    expect(decoded.sub).toBe("user-123");
  });

  it("hashPassword throws for short passwords", async () => {
    await expect(hashPassword("short")).rejects.toThrow();
  });
});
