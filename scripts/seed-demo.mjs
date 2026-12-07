// Seeds a demo coach and three athletes with ~8 weeks of history, dated
// relative to today so the dashboard always looks alive. Safe to re-run:
// it deletes only the accounts listed below (cascading to their data), then
// recreates them, which also resets anything visitors changed.
//
//   npm run db:seed:demo   # targets DATABASE_URL_UNPOOLED (.env.local = Neon)
//
// Plain JS run by Node, so it can't use the app's "@/" imports; it hashes
// passwords with Better Auth's own function so the accounts can sign in.
import { randomUUID } from "node:crypto";
import nextEnv from "@next/env";
import { hashPassword } from "better-auth/crypto";
import pg from "pg";

nextEnv.loadEnvConfig(process.cwd());

// The landing page signs in as the coach and Maya (signInAsDemo in
// src/app/(auth)/actions.ts): keep their emails and the password in sync.
const PASSWORD = "demo-password";
const COACH = { name: "Coach Rivera", email: "coach@example.com" };
// `every`: days between workouts; `skip`: every nth past one is left undone.
const ATHLETES = [
  { name: "Maya Chen", email: "maya@example.com", every: 3, skip: 6 },
  { name: "Leo Park", email: "leo@example.com", every: 4, skip: 3 },
  { name: "Sam Ortiz", email: "sam@example.com", every: 5, skip: 4 },
];
const WORKOUTS = [
  ["Tempo run", "20 min at threshold pace, 10 min easy either side", "time"],
  ["Hill repeats", "8 x 60s uphill, jog down to recover", "time"],
  ["Strength circuit", "3 rounds: squats, lunges, push-ups, plank", "sets"],
  ["Long easy run", "60 min at conversational pace", "time"],
  ["Mobility", "Hips, ankles and thoracic spine, 15 min", "time"],
];
const NOTES = [
  "Felt strong",
  "Legs heavy, kept it easy",
  "New best on the last rep",
  "Windy but done",
  null,
];

const url = process.env.DATABASE_URL_UNPOOLED;
if (!url) throw new Error("DATABASE_URL_UNPOOLED is not set");
const client = new pg.Client({
  connectionString: url.replace(
    /([?&])sslmode=require(?=&|$)/,
    "$1sslmode=verify-full",
  ),
});
console.log(`Seeding demo data into ${new URL(url).host}`);

const day = 24 * 60 * 60 * 1000;
const today = new Date(new Date().toISOString().slice(0, 10)); // midnight UTC
const dateOnly = (d) => d.toISOString().slice(0, 10);

async function createUser({ name, email }, role) {
  const id = randomUUID();
  await client.query(
    "insert into users (id, name, email, role) values ($1, $2, $3, $4)",
    [id, name, email, role],
  );
  // Same shape Better Auth writes on email sign-up.
  await client.query(
    `insert into accounts (id, user_id, account_id, provider_id, password)
     values ($1, $2, $2, 'credential', $3)`,
    [randomUUID(), id, await hashPassword(PASSWORD)],
  );
  return id;
}

await client.connect();
try {
  await client.query("begin");
  const emails = [COACH, ...ATHLETES].map((u) => u.email);
  // Athletes first: their assignments block deleting the coach's workouts.
  await client.query(
    "delete from users where email = any($1) and role = 'athlete'",
    [emails],
  );
  await client.query("delete from users where email = any($1)", [emails]);

  const coachId = await createUser(COACH, "coach");
  const workoutIds = [];
  for (const [title, description] of WORKOUTS) {
    const { rows } = await client.query(
      `insert into workouts (coach_id, title, description, created_at)
       values ($1, $2, $3, $4) returning id`,
      [coachId, title, description, new Date(today - 60 * day)],
    );
    workoutIds.push(rows[0].id);
  }

  let logs = 0;
  for (const [a, athlete] of ATHLETES.entries()) {
    const athleteId = await createUser(athlete, "athlete");
    // From 8 weeks ago to a week ahead, one workout every `every` days.
    for (
      let i = 0, offset = -56 + a;
      offset <= 7;
      i++, offset += athlete.every
    ) {
      const w = (i + a) % WORKOUTS.length;
      const due = new Date(today.getTime() + offset * day);
      const { rows } = await client.query(
        `insert into assignments (workout_id, athlete_id, due_date, assigned_at)
         values ($1, $2, $3, $4) returning id`,
        [workoutIds[w], athleteId, dateOnly(due), new Date(due - 5 * day)],
      );
      if (offset >= 0 || i % athlete.skip === athlete.skip - 1) continue;

      const kind = WORKOUTS[w][2];
      await client.query(
        `insert into logs (assignment_id, completed_at, sets, reps, duration_seconds, notes)
         values ($1, $2, $3, $4, $5, $6)`,
        [
          rows[0].id,
          new Date(due - 6 * 60 * 60 * 1000), // evening before the due date
          kind === "sets" ? 3 : null,
          kind === "sets" ? 10 + (i % 3) * 2 : null,
          kind === "time" ? 25 * 60 + ((i * 7 + a * 11) % 30) * 60 : null,
          NOTES[(i + a) % NOTES.length],
        ],
      );
      logs++;
    }
  }
  await client.query("commit");
  console.log(
    `Done: 1 coach, ${ATHLETES.length} athletes, ${WORKOUTS.length} workouts, ${logs} logs.`,
  );
  console.log(`Sign in as ${COACH.email} / ${PASSWORD}`);
} catch (error) {
  await client.query("rollback");
  throw error;
} finally {
  await client.end();
}
