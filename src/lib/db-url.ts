// Neon's connection strings use sslmode=require. pg 8 already treats that as
// verify-full (encrypt + check the server's certificate) but warns that pg 9
// will weaken it to libpq's meaning (encrypt only). Asking for verify-full
// keeps today's behavior and silences the warning. The URLs come from the
// Neon integration (new ones for every preview), so we fix them here rather
// than editing env vars. A plain string replace leaves the rest untouched.
// An unset URL passes through: CI builds without a database, and pg only
// needs the URL at the first query.
export function withVerifyFull(url: string | undefined) {
  return url?.replace(/([?&])sslmode=require(?=&|$)/, "$1sslmode=verify-full");
}
