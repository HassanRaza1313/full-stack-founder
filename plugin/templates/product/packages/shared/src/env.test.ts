import { describe, expect, it } from "vitest";
import { assertProductionEnv, PRODUCTION_REQUIRED, serverEnv } from "./env";

describe("serverEnv", () => {
  it("applies defaults and treats empty strings as unset", () => {
    const env = serverEnv({ NEXT_PUBLIC_CONTACT_EMAIL: "" });
    expect(env.APP_URL).toBe("http://localhost:3000");
    expect(env.NEXT_PUBLIC_CONTACT_EMAIL).toBeUndefined();
  });

  it("rejects a malformed URL", () => {
    expect(() => serverEnv({ APP_URL: "not a url" })).toThrow(/APP_URL/);
  });
});

describe("assertProductionEnv", () => {
  it("names every missing production variable", () => {
    const required: readonly string[] = PRODUCTION_REQUIRED;
    const check = () => assertProductionEnv(serverEnv({}));
    if (required.length === 0) expect(check).not.toThrow();
    for (const key of required) expect(check).toThrow(key);
  });
});
