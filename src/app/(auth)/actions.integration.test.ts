import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, expect, test } from "vitest";
import { db } from "@/db";
import { sessions, users } from "@/db/schema";
import { auth } from "@/lib/auth";
import { redirectTo } from "@/test/next-request";
import { signInAsDemo } from "./actions";

beforeEach(async () => {
  await db.execute(
    sql`truncate users, sessions, accounts, verifications restart identity cascade`,
  );
});

afterAll(() => db.$client.end());

// The accounts scripts/seed-demo.mjs creates.
async function seedDemo(email: string, role: "coach" | "athlete") {
  const { user } = await auth.api.signUpEmail({
    body: { name: "Demo", email, password: "demo-password", role },
  });
  // Sign-up opens a session; start from none so the test sees the demo one.
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  return user;
}

async function sessionCount(userId: string) {
  return (await db.select().from(sessions).where(eq(sessions.userId, userId)))
    .length;
}

test("signInAsDemo('coach') signs in as the demo coach and opens the dashboard", async () => {
  const coach = await seedDemo("coach@example.com", "coach");

  await expect(signInAsDemo("coach")).rejects.toMatchObject(
    redirectTo("/coach/athletes"),
  );
  expect(await sessionCount(coach.id)).toBe(1);
});

test("signInAsDemo('athlete') signs in as the demo athlete", async () => {
  const athlete = await seedDemo("maya@example.com", "athlete");

  await expect(signInAsDemo("athlete")).rejects.toMatchObject(
    redirectTo("/athlete"),
  );
  expect(await sessionCount(athlete.id)).toBe(1);
});

test("signInAsDemo rejects anything but coach or athlete", async () => {
  await seedDemo("coach@example.com", "coach");

  await expect(signInAsDemo("admin")).rejects.toThrow();
  expect(await db.select().from(sessions)).toEqual([]);
});

test("signInAsDemo says how to fix missing demo accounts", async () => {
  await expect(signInAsDemo("coach")).rejects.toThrow("db:seed:demo");
  expect(await db.select().from(users)).toEqual([]);
});
