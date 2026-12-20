import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import LetterBuilder from "./LetterBuilder";

const title = "Write to Congress about superintelligent AI";
const description =
  "A letter you can personalize and send to your representative and senators, asking them to cosponsor the Ban Artificial Superintelligence Act.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/ai-letter" },
  openGraph: { title, description, url: "/ai-letter", type: "article" },
  twitter: { card: "summary_large_image", title, description },
};

const link = "font-semibold text-brand underline underline-offset-2 hover:text-brand-strong";

export default function AiLetterPage() {
  return (
    <div className="min-h-screen bg-surface text-text">
      <header className="on-dark bg-ink px-6 pb-14 pt-6">
        <div className="mx-auto max-w-5xl">
          <Link href="/" className="inline-flex items-center gap-3">
            <Image src="/logo.jpeg" alt="" width={30} height={30} className="rounded-sm" />
            <span className="text-lg font-extrabold tracking-tight text-on-ink">Catalyst</span>
          </Link>
          <h1 className="mt-12 max-w-3xl text-4xl font-extrabold tracking-tight text-on-ink md:text-5xl">
            {title}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-on-ink-muted">
            Fill in the blanks, copy the letter, and send it through your member&apos;s official
            website. It asks them to cosponsor a bill that would pause development of the most
            advanced AI systems until federal safety rules are in place.
          </p>
          <p className="mt-4 text-sm text-on-ink-muted">By Colin Wilson, Portland, Maine</p>
        </div>
      </header>

      <main className="px-6 py-12">
        <div className="mx-auto max-w-5xl">
        <LetterBuilder />

        <section className="mt-16 max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight">How to send it</h2>
          <ol className="mt-5 list-decimal space-y-3 pl-5 leading-relaxed text-text-muted">
            <li>
              Find{" "}
              <a className={link} href="https://www.house.gov/representatives/find-your-representative">
                your representative
              </a>{" "}
              and{" "}
              <a className={link} href="https://www.senate.gov/senators/senators-contact.htm">
                your two senators
              </a>
              . New members take office in early January.
            </li>
            <li>
              Check whether they already cosponsored the{" "}
              <a className={link} href="https://www.congress.gov/bill/119th-congress/house-bill/10538/cosponsors">
                House bill
              </a>{" "}
              or the{" "}
              <a className={link} href="https://www.congress.gov/bill/119th-congress/senate-bill/5493/cosponsors">
                Senate bill
              </a>
              . If so, tick the box above and the letter will thank them instead.
            </li>
            <li>
              Write the personal part in your own words. Identical letters are easier to tally and
              set aside.
            </li>
            <li>
              Paste it into the contact form on their official website, with your home address so
              they know you&apos;re a constituent.
            </li>
          </ol>
        </section>

        <section className="mt-12 max-w-2xl">
          <h2 className="text-2xl font-extrabold tracking-tight">Sources</h2>
          <ul className="mt-5 list-disc space-y-3 pl-5 leading-relaxed text-text-muted">
            <li>
              <a className={link} href="https://www.govinfo.gov/content/pkg/BILLS-119hr10538ih/html/BILLS-119hr10538ih.htm">
                Text of the Ban Artificial Superintelligence Act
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
          </ul>
          <p className="mt-6 text-sm text-text-muted">Last updated December 20, 2026.</p>
        </section>
        </div>
      </main>
    </div>
  );
}
