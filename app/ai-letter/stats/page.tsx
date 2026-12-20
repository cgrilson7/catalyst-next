import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getStore } from "@netlify/blobs";

export const metadata: Metadata = { title: "Letter page views", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Private page: open it as /ai-letter/stats?key=... where the key is the value of the
// AI_LETTER_STATS_KEY environment variable on Netlify. Without the right key it is a 404.
export default async function StatsPage({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const secret = process.env.AI_LETTER_STATS_KEY;
  const { key } = await searchParams;
  if (!secret || key !== secret) notFound();

  let days: { day: string; views: number }[] = [];
  let problem = "";
  try {
    // Strong consistency, so a view shows up here right away instead of a minute later.
    const store = getStore({ name: "ai-letter", consistency: "strong" });
    const { directories } = await store.list({ prefix: "views/", directories: true });
    days = await Promise.all(
      directories
        .sort()
        .reverse()
        .slice(0, 400)
        .map(async (prefix) => ({
          day: prefix.split("/")[1],
          views: (await store.list({ prefix })).blobs.length,
        })),
    );
  } catch {
    problem = "The view counter's storage isn't reachable from here. It only works on the deployed site.";
  }
  const total = days.reduce((sum, d) => sum + d.views, 0);
  const week = days.slice(0, 7).reduce((sum, d) => sum + d.views, 0);
  const most = Math.max(1, ...days.map((d) => d.views));
  const label = (day: string) =>
    new Date(day + "T12:00:00Z").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });

  return (
    <div className="mx-auto max-w-[90rem] divide-y-2 divide-text border-text min-[90rem]:border-x-2">
      <div className="bg-gold px-6 py-10 md:px-10 md:py-14">
        <h1 className="text-4xl font-bold tracking-tight md:text-5xl">Letter page views</h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed">
          How many times{" "}
          <Link className="font-semibold underline underline-offset-2" href="/ai-letter">
            /ai-letter
          </Link>{" "}
          has been opened in a browser. A reload counts again, and most bots don&apos;t count. Days are in
          Eastern time.
        </p>
      </div>
      <div className="grid sm:grid-cols-2">
        <div className="border-b-2 border-text bg-lilac px-6 py-8 sm:border-b-0 sm:border-r-2 md:px-10">
          <p className="text-5xl font-bold md:text-6xl">{total.toLocaleString("en-US")}</p>
          <p className="mt-2 text-lg">views in all</p>
        </div>
        <div className="bg-coral px-6 py-8 md:px-10">
          <p className="text-5xl font-bold md:text-6xl">{week.toLocaleString("en-US")}</p>
          <p className="mt-2 text-lg">in the last 7 days with any views</p>
        </div>
      </div>
      <div className="px-6 py-10 md:px-10">
        {problem && <p className="max-w-2xl text-lg">{problem}</p>}
        {!problem && days.length === 0 && <p className="text-lg">No views counted yet.</p>}
        {days.length > 0 && (
          <table className="w-full max-w-3xl border-collapse text-lg">
            <caption className="sr-only">Views by day, newest first</caption>
            <thead>
              <tr className="border-b-2 border-text text-left">
                <th scope="col" className="py-2 pr-4 font-semibold">Day</th>
                <th scope="col" className="py-2 pr-4 text-right font-semibold">Views</th>
                <th scope="col" className="w-1/2 py-2" aria-hidden="true" />
              </tr>
            </thead>
            <tbody>
              {days.map((d) => (
                <tr key={d.day} className="border-b border-text/20">
                  <th scope="row" className="py-2 pr-4 text-left font-normal">{label(d.day)}</th>
                  <td className="py-2 pr-4 text-right font-semibold tabular-nums">{d.views.toLocaleString("en-US")}</td>
                  <td className="py-2" aria-hidden="true">
                    <div className="h-4 border-2 border-text bg-brand" style={{ width: `${Math.max(2, (d.views / most) * 100)}%` }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
