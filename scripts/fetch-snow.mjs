// Refreshes app/snow.json with seasonal snowfall at the Portland Jetport (PWM).
// Source: daily station records from NOAA's Regional Climate Centers (ACIS).
// Usage: node scripts/fetch-snow.mjs [YYYY-MM-DD]
import { writeFileSync } from "node:fs";

const yesterday = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
const through = process.argv[2] ?? yesterday;

const res = await fetch("https://data.rcc-acis.org/StnData", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ sid: "PWM", sdate: "1941-07-01", edate: through, elems: [{ name: "snow" }] }),
});
if (!res.ok) throw new Error(`ACIS returned ${res.status}`);
const { data } = await res.json();
if (!data?.length) throw new Error("ACIS returned no data");

const tenths = new Map(); // winter's starting year -> tenths of an inch
for (const [day, value] of data) {
  const year = Number(day.slice(0, 4));
  const start = Number(day.slice(5, 7)) >= 7 ? year : year - 1;
  const inches = Number.parseFloat(value); // "T" (trace) and "M" (missing) become NaN
  tenths.set(start, (tenths.get(start) ?? 0) + (Number.isNaN(inches) ? 0 : Math.round(inches * 10)));
}
const winters = [...tenths].sort((a, b) => a[0] - b[0]).map(([start, t]) => ({ start, inches: t / 10 }));
writeFileSync("app/snow.json", JSON.stringify({ through: data.at(-1)[0], winters }, null, 1) + "\n");
console.log(`${winters.length} winters through ${data.at(-1)[0]}`);
