import Image from "next/image";
import snow from "./snow.json";

const work = [
  {
    title: "A social productivity app, from first commit to the App Store",
    body: "Catalyst designed the architecture and built the whole product: React Native apps for iOS and Android, a Next.js web app, and a Supabase backend with real-time updates and push notifications. Both mobile apps are live.",
  },
  {
    title: "Data science for a veterinary prescription platform",
    body: "Veterinary clinics and pet owners used this product directly. Catalyst led data science through a major platform migration, building churn models, reconciling data from the legacy system, and tuning Snowflake.",
  },
  {
    title: "Analytics for a subscription brand",
    body: "A Microsoft Fabric lakehouse fed by PySpark pipelines, with live Shiny dashboards for the executive team. It covers sales, customer lifetime value, cohorts, and marketing attribution.",
  },
];

const services = [
  {
    title: "Apps",
    body: "Web, iOS, and Android, from design through release and the updates after launch.",
    tools: "React, Next.js, React Native, and Supabase",
  },
  {
    title: "Data systems",
    body: "Pipelines, warehouses, and the dashboards and reports built on them.",
    tools: "Snowflake, Microsoft Fabric, Google Cloud, PySpark, and Shiny",
  },
  {
    title: "Forecasting and modeling",
    body: "Demand forecasts, churn, lifetime value, and recommendations, running in production and monitored there.",
    tools: "Python and R",
  },
];

const email = "team@catalystdatascience.com";
const winters = snow.winters.slice(0, -1);
const current = snow.winters[snow.winters.length - 1];
const through = new Date(`${snow.through}T12:00:00Z`).toLocaleDateString("en-US", {
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});
const winterName = (start: number) => `${start}–${String(start + 1).slice(2)}`;

export default function Home() {
  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-6">
        <span className="flex items-center gap-3 font-semibold">
          <Image src="/logo.jpeg" alt="" width={28} height={28} />
          Catalyst Data Science
        </span>
        <nav className="flex gap-6">
          <a href="#work">Work</a>
          <a href="#services">Services</a>
          <a href="#contact">Contact</a>
        </nav>
      </header>

      <main>
        <h1 className="max-w-[24ch] pt-10 text-3xl font-semibold leading-tight tracking-tight sm:text-4xl md:pt-16">
          Catalyst builds apps for web, iOS, and Android, and the data systems behind them.
        </h1>

        <section className="pt-14 md:pt-20">
          <h2 className="max-w-[60ch] text-lg leading-relaxed">
            This is every winter in Portland, Maine, since 1941. The more it snowed, the bigger the
            type.
          </h2>
          <ol className="winters mt-8">
            {winters.map((w) => (
              <li key={w.start}>
                <span className="winter" style={{ "--inches": w.inches } as React.CSSProperties}>
                  {winterName(w.start)}
                </span>{" "}
                <span className="inches">
                  {w.inches.toFixed(1)}
                  <span className="sr-only"> inches</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-[60ch] text-lg leading-relaxed">
            {winterName(current.start)} so far:{" "}
            {current.inches === 0 ? "no measurable snow" : `${current.inches.toFixed(1)} inches`}{" "}
            through {through}.
          </p>
          <p className="mt-2 max-w-[60ch] text-sm text-text-muted">
            The small numbers are inches of snowfall at the Portland Jetport, from NOAA daily
            records. Three winters are missing a few days.
          </p>
        </section>

        <section id="work" className="max-w-[65ch] scroll-mt-8 pt-24 md:pt-36">
          <h2 className="text-3xl font-semibold tracking-tight">Work</h2>
          {work.map((w) => (
            <article key={w.title} className="mt-10">
              <h3 className="text-xl font-semibold">{w.title}</h3>
              <p className="mt-2 text-lg leading-relaxed">{w.body}</p>
            </article>
          ))}
        </section>

        <section id="services" className="max-w-[65ch] scroll-mt-8 pt-24 md:pt-32">
          <h2 className="text-3xl font-semibold tracking-tight">Services</h2>
          {services.map((s) => (
            <div key={s.title} className="mt-10">
              <h3 className="text-xl font-semibold">{s.title}</h3>
              <p className="mt-2 text-lg leading-relaxed">
                {s.body} Built with {s.tools}.
              </p>
            </div>
          ))}
        </section>
      </main>

      <footer id="contact" className="scroll-mt-8 pb-12 pt-24 md:pt-32">
        <h2 className="text-3xl font-semibold tracking-tight">Contact</h2>
        <p className="mt-4 text-lg leading-relaxed">
          Write to <a href={`mailto:${email}`}>{email}</a>.
        </p>
        <p className="mt-20 flex flex-wrap justify-between gap-x-8 gap-y-2 text-sm text-text-muted">
          <span>Catalyst Data Science, Portland, Maine</span>
          <a href="https://github.com/cgrilson7">GitHub</a>
        </p>
      </footer>
    </div>
  );
}
