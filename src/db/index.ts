import { drizzle } from "drizzle-orm/node-postgres";
import { withVerifyFull } from "@/lib/db-url";
import * as schema from "./schema";

// Pooled connection string: the app opens many short-lived connections.
export const db = drizzle(withVerifyFull(process.env.DATABASE_URL)!, {
  schema,
});
