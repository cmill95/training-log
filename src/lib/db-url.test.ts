import { describe, expect, it } from "vitest";
import { withVerifyFull } from "./db-url";

describe("withVerifyFull", () => {
  it("turns sslmode=require into verify-full and keeps other params", () => {
    expect(
      withVerifyFull(
        "postgresql://u:p@ep-x.neon.tech/db?sslmode=require&channel_binding=require",
      ),
    ).toBe(
      "postgresql://u:p@ep-x.neon.tech/db?sslmode=verify-full&channel_binding=require",
    );
  });

  it("leaves a URL without sslmode unchanged", () => {
    const local =
      "postgres://postgres:postgres@localhost:5433/training_log_test";
    expect(withVerifyFull(local)).toBe(local);
  });

  // CI's Build job has no database: the URL is unset at build time.
  it("passes an unset URL through", () => {
    expect(withVerifyFull(undefined)).toBeUndefined();
  });
});
