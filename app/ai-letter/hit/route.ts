import { getStore } from "@netlify/blobs";

// Counts one page view. The request carries no ZIP code and no details about the
// visitor, and nothing about them is saved: each view becomes an empty record filed
// under the day's date.
export async function POST() {
  try {
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
    await getStore("ai-letter").set(`views/${day}/${crypto.randomUUID()}`, "");
  } catch {
    // Outside Netlify (local development) there is no store. Counting is best effort.
  }
  return new Response(null, { status: 204 });
}
