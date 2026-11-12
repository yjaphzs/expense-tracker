import { describe, expect, it } from "vitest";

import { emailField, newPasswordField } from "./auth-schemas";

describe("emailField", () => {
  it("trims and lowercases a valid email", () => {
    expect(emailField.parse("  Juan@Example.COM ")).toBe("juan@example.com");
  });

  it("rejects empty, malformed and over-long emails", () => {
    expect(emailField.safeParse("").success).toBe(false);
    expect(emailField.safeParse("not an email").success).toBe(false);
    expect(emailField.safeParse(`${"a".repeat(250)}@x.com`).success).toBe(false);
  });

  it("says an empty email is required", () => {
    const result = emailField.safeParse("   ");
    expect(result.error?.issues[0].message).toBe("Email is required.");
  });
});

describe("newPasswordField", () => {
  it("accepts 6 to 128 characters", () => {
    expect(newPasswordField.safeParse("123456").success).toBe(true);
    expect(newPasswordField.safeParse("x".repeat(128)).success).toBe(true);
  });

  it("rejects shorter and longer passwords", () => {
    expect(newPasswordField.safeParse("12345").success).toBe(false);
    expect(newPasswordField.safeParse("x".repeat(129)).success).toBe(false);
  });
});
