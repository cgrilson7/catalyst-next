import Image from "next/image";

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
const cell = "px-6 py-10 md:px-10 md:py-12";
const split = "grid lg:grid-cols-[1fr_2fr]";
const rows = "divide-y-2 divide-text border-t-2 border-text lg:border-l-2 lg:border-t-0";

export default function Home() {
  return (
    <div className="mx-auto max-w-[90rem] divide-y-2 divide-text border-text min-[90rem]:border-x-2">
      <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-4 md:px-10">
        <span className="flex items-center gap-3 text-xl font-bold">
          <Image src="/swoosh-512.png" alt="" width={144} height={144} />
          Catalyst Data Science
        </span>
        <nav className="flex gap-6 font-semibold">
          <a className="nav-link" href="#work">Work</a>
          <a className="nav-link" href="#services">Services</a>
          <a className="nav-link" href="#contact">Contact</a>
        </nav>
      </header>

      <main className="divide-y-2 divide-text">
        <div className="bg-gold px-6 py-16 md:px-10 md:py-24">
          <h1 className="max-w-[15ch] text-balance text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl md:text-7xl xl:text-8xl">
            Catalyst builds apps, and the data systems behind them.
          </h1>
          <p className="mt-8 max-w-lg text-xl leading-relaxed">
            Web, iOS, and Android, from design through release. Based in Portland, Maine.
          </p>
          <a href={`mailto:${email}`} className="btn mt-9 bg-surface">
            Email Catalyst
          </a>
        </div>

        <section id="work" className={split}>
          <div className={`${cell} bg-coral`}>
            <h2 className="text-4xl font-bold tracking-tight md:text-5xl">Work</h2>
          </div>
          <div className={rows}>
            {work.map((w) => (
              <article key={w.title} className={cell}>
                <h3 className="max-w-xl text-balance text-2xl font-bold leading-tight md:text-3xl">
                  {w.title}
                </h3>
                <p className="mt-4 max-w-[62ch] text-lg leading-relaxed">{w.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="services" className={split}>
          <div className={`${cell} bg-lilac`}>
            <h2 className="text-4xl font-bold tracking-tight md:text-5xl">Services</h2>
          </div>
          <div className={rows}>
            {services.map((s) => (
              <div key={s.title} className={cell}>
                <h3 className="text-2xl font-bold md:text-3xl">{s.title}</h3>
                <p className="mt-3 max-w-[62ch] text-lg leading-relaxed">
                  {s.body} Built with {s.tools}.
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer id="contact" className="on-dark bg-brand px-6 py-14 text-white md:px-10 md:py-20">
        <h2 className="text-4xl font-bold tracking-tight md:text-5xl">Have something to build?</h2>
        <a
          href={`mailto:${email}`}
          className="mt-5 inline-block break-all text-2xl underline decoration-2 underline-offset-8 hover:decoration-4 md:text-4xl"
        >
          {email}
        </a>
        <div className="mt-14 flex flex-wrap justify-between gap-x-8 gap-y-2">
          <p>Catalyst Data Science, Portland, Maine</p>
          <a className="underline underline-offset-4" href="https://github.com/cgrilson7">GitHub</a>
        </div>
      </footer>
    </div>
  );
}
