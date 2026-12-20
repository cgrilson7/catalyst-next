import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import LetterApp from "./LetterApp";
import { config } from "./config";

const title = "Write to Congress about superintelligent AI";
const description =
  "Enter your ZIP code and get a ready-to-send letter to your representative and both senators in the new Congress, asking them to cosponsor the Ban Artificial Superintelligence Act.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/ai-letter" },
  openGraph: { title, description, url: "/ai-letter", type: "article" },
  twitter: { card: "summary_large_image", title, description },
};

const link = "font-semibold text-brand underline underline-offset-2";
const cell = "px-6 py-10 md:px-10 md:py-12";
const split = "grid lg:grid-cols-[1fr_2fr]";
const rows = "divide-y-2 divide-text border-t-2 border-text lg:border-l-2 lg:border-t-0";
const { introduced } = config;

export default function AiLetterPage() {
  return (
    <div className="mx-auto max-w-[90rem] divide-y-2 divide-text border-text min-[90rem]:border-x-2">
      <header className="px-6 py-4 md:px-10">
        <Link href="/" className="inline-flex items-center gap-3 text-xl font-bold">
          <Image src="/swoosh-512.png" alt="" width={100} height={100} />
          Catalyst Data Science
        </Link>
      </header>

      <main className="divide-y-2 divide-text">
        <div className="bg-gold px-6 py-12 md:px-10 md:py-16">
          <h1 className="max-w-[18ch] text-balance text-4xl font-bold leading-[1.05] tracking-tight sm:text-5xl md:text-6xl">
            {title}
          </h1>
          <p className="mt-6 max-w-2xl text-xl leading-relaxed">
            Type your ZIP code. You get a finished letter to your representative and both senators
            in the Congress that starts on {config.newCongressDate}, asking them to cosponsor the{" "}
            {config.billName}, with one button each to take it to their official contact form.
          </p>
          <p className="mt-4">By Colin Wilson, Portland, Maine</p>
        </div>

        <LetterApp />

        <section className={split}>
          <div className={`${cell} bg-coral`}>
            <h2 className="text-4xl font-bold tracking-tight md:text-5xl">How it works</h2>
          </div>
          <div className={rows}>
            <div className={cell}>
              <h3 className="text-2xl font-bold">Who gets a letter</h3>
              <p className="mt-3 max-w-[62ch] text-lg leading-relaxed">
                Your ZIP code picks your members in the 120th Congress. Districts come from the
                Census Bureau&apos;s block-by-block file for that Congress, so the states that redrew
                their maps are up to date. House members are from the Clerk&apos;s unofficial
                member-elect list published {config.houseListPublished}. Some ZIP codes cross
                district lines; when yours does, you choose.
              </p>
            </div>
            <div className={cell}>
              <h3 className="text-2xl font-bold">Why the button doesn&apos;t send it for you</h3>
              <p className="mt-3 max-w-[62ch] text-lg leading-relaxed">
                Congress publishes no central list of members&apos; email addresses. Offices take
                constituent mail through their own web forms, and only approved vendors can deliver
                into House and Senate systems. So each button copies your letter and opens that
                member&apos;s official form, or opens an email where an office publishes an address for
                constituent mail. You paste it in, add your address so they know you&apos;re a
                constituent, and send. This page can&apos;t tell whether you did.
              </p>
            </div>
            <div className={cell}>
              <h3 className="text-2xl font-bold">New members</h3>
              <p className="mt-3 max-w-[62ch] text-lg leading-relaxed">
                Members elected in November get official websites when they take office. Their
                letters are ready now. Contact pages were last checked on {config.contactsChecked}.
              </p>
            </div>
            <div className={cell}>
              <h3 className="text-2xl font-bold">The bill</h3>
              <p className="mt-3 max-w-[62ch] text-lg leading-relaxed">
                The {config.billName} was {introduced.house} and {introduced.senate} in the 119th
                Congress. Those numbers expire when that Congress ends on {config.newCongressDate},
                and the bill has to be introduced again. Members who introduced or cosponsored it (
                <a className={link} href={introduced.houseUrl}>
                  House list
                </a>
                ,{" "}
                <a className={link} href={introduced.senateUrl}>
                  Senate list
                </a>
                ) get a thank-you letter that asks them to do it again.
              </p>
            </div>
          </div>
        </section>

        <section className={split}>
          <div className={`${cell} bg-lilac`}>
            <h2 className="text-4xl font-bold tracking-tight md:text-5xl">Sources</h2>
          </div>
          <div className={`border-t-2 border-text lg:border-l-2 lg:border-t-0 ${cell}`}>
            <ul className="max-w-[62ch] list-disc space-y-3 pl-5 text-lg leading-relaxed">
              <li>
                <a className={link} href={introduced.textUrl}>
                  Text of the {config.billName}
                </a>
              </li>
              <li>
                <a className={link} href="https://openai.com/index/hugging-face-model-evaluation-security-incident">
                  OpenAI&apos;s account of the Hugging Face incident
                </a>
              </li>
              <li>
                <a className={link} href="https://mikethompson.house.gov/sites/evo-subsites/mikethompson-evo.house.gov/files/evo-media-document/2026_09_16-letter-to-johnson-on-ai-safety-signed-1.pdf">
                  House members&apos; September 2026 letter
                </a>{" "}
                urging Congress to act on AI risks
              </li>
              <li>
                <a className={link} href="https://sarajacobs.house.gov/imo/media/doc/safe_ai_act.pdf">
                  SAFE AI Act discussion draft
                </a>
              </li>
              <li>
                Members:{" "}
                <a className={link} href="https://clerk.house.gov/xml/lists/unofficial-120-member-elect-data.xml">
                  House Clerk member-elect list
                </a>{" "}
                and{" "}
                <a className={link} href="https://github.com/unitedstates/congress-legislators">
                  congress-legislators
                </a>
              </li>
              <li>
                Districts and ZIP codes:{" "}
                <a className={link} href="https://www2.census.gov/programs-surveys/decennial/rdo/mapping-files/2027/120-congressional-district-befs/">
                  Census Bureau 120th Congress block files
                </a>
                , its ZIP Code Tabulation Areas, the 2020 Census, and the{" "}
                <a className={link} href="https://data.hrsa.gov/GeoCareNavigator/Resources">
                  HRSA ZIP code crosswalk
                </a>
              </li>
            </ul>
            <p className="mt-6 text-text-muted">Last updated {config.pageUpdated}.</p>
          </div>
        </section>
      </main>

      <footer className="on-dark bg-brand px-6 py-10 text-white md:px-10">
        <div className="flex flex-wrap justify-between gap-x-8 gap-y-2">
          <p>Catalyst Data Science, Portland, Maine</p>
          <Link className="underline underline-offset-4" href="/">
            catalystdatascience.com
          </Link>
        </div>
      </footer>
    </div>
  );
}
