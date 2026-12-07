import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { signInAsDemo, signOut } from "./(auth)/actions";

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-4 py-16">
      <h1 className="text-3xl font-semibold">Training Log</h1>
      {session ? (
        <>
          <p>
            Signed in as {session.user.name} ({session.user.role}).
          </p>
          {session.user.role === "coach" && (
            <Link href="/coach" className="underline">
              Your workouts →
            </Link>
          )}
          {session.user.role === "athlete" && (
            <Link href="/athlete" className="underline">
              My workouts →
            </Link>
          )}
          <form action={signOut}>
            <button className="rounded-md border border-zinc-300 px-4 py-2 font-medium dark:border-zinc-700">
              Sign out
            </button>
          </form>
        </>
      ) : (
        <>
          <p className="text-zinc-600 dark:text-zinc-400">
            Coaches assign workouts, athletes log them, and a dashboard shows
            each athlete&apos;s progress.
          </p>
          {/* One click into seeded demo data: no sign-up needed to look around. */}
          <div className="flex flex-wrap gap-3">
            <form action={signInAsDemo.bind(null, "coach")}>
              <button className="rounded-md bg-foreground px-4 py-2 font-medium text-background">
                Try as a coach
              </button>
            </form>
            <form action={signInAsDemo.bind(null, "athlete")}>
              <button className="rounded-md border border-zinc-300 px-4 py-2 font-medium dark:border-zinc-700">
                Try as an athlete
              </button>
            </form>
          </div>
          <p className="text-sm text-zinc-500">
            Or{" "}
            <Link href="/sign-in" className="underline">
              sign in
            </Link>{" "}
            or{" "}
            <Link href="/sign-up" className="underline">
              create an account
            </Link>
            .
          </p>
        </>
      )}
    </main>
  );
}
