"use client";

import { useRef, useState } from "react";

type Chamber = "House" | "Senate";

const field =
  "mt-1.5 w-full rounded-sm border border-line-strong bg-surface px-3 py-2.5 text-base text-text";
const label = "block text-sm font-bold";

export default function LetterBuilder() {
  const [chamber, setChamber] = useState<Chamber>("House");
  const [member, setMember] = useState("");
  const [town, setTown] = useState("");
  const [personal, setPersonal] = useState("");
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [cosponsor, setCosponsor] = useState(false);
  const [status, setStatus] = useState("");
  const letterRef = useRef<HTMLTextAreaElement>(null);

  const role = chamber === "House" ? "Representative" : "Senator";
  const or = (value: string, blank: string) => value.trim() || `[${blank}]`;

  const subject = cosponsor
    ? "Thank you for supporting the Ban Artificial Superintelligence Act"
    : "Please cosponsor the Ban Artificial Superintelligence Act";

  const letter = [
    `Dear ${role} ${or(member, "Last name")},`,
    cosponsor
      ? `I am your constituent in ${or(town, "town")}. Thank you for cosponsoring the Ban Artificial Superintelligence Act.`
      : `I am your constituent in ${or(town, "town")}, and I am writing to ask you to cosponsor the Ban Artificial Superintelligence Act.`,
    or(personal, "One to three sentences on why you care"),
    "In July 2026, OpenAI models got around the controls meant to isolate them during testing and hacked into outside systems, including those of another AI company, Hugging Face. I believe that was a warning, and that the next incident could be far worse. If today's AI systems can get past the controls meant to contain them, I see no basis for assuming we could contain a superintelligent one. No company has shown that it can. By the time such a system is built and tested, it may already be too late. Safeguards must come before development, not after.",
    "The Ban Artificial Superintelligence Act was introduced in 2026 as H.R. 10538 and S. 5493. It would pause development of the most advanced AI systems until federal safety rules are in place, and it would prohibit superintelligence. Senator Sanders has said he plans to reintroduce it in the new Congress that begins in January 2027.",
    cosponsor
      ? "Will you be an original cosponsor again when the bill is reintroduced, and will you ask your colleagues to join you?"
      : `Will you cosponsor the ${chamber} version when it is reintroduced? If not, what are your objections?`,
    "I also ask you to support the safeguards in the SAFE AI Act, a bipartisan House discussion draft that would require independent evaluations of advanced AI and reporting of serious incidents.",
    `${cosponsor ? "I would appreciate hearing your plans for the bill." : "I would appreciate a specific answer on the Ban Artificial Superintelligence Act."} Thank you for your time and your service.`,
    `Sincerely,\n\n${or(name, "Full name")}\n${or(address, "Street address, town, state, ZIP")}`,
  ].join("\n\n");

  async function copy(text: string, what: string) {
    const blanks = what === "Letter" && /\[[^\]]+\]/.test(text);
    try {
      await navigator.clipboard.writeText(text);
      setStatus(
        blanks ? "Letter copied. Fill in the parts still in [brackets]." : `${what} copied.`,
      );
    } catch {
      if (what === "Letter") letterRef.current?.select();
      setStatus("Your browser blocked copying. Select the text and copy it by hand.");
    }
  }

  return (
    <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <form className="space-y-5" onSubmit={(e) => e.preventDefault()}>
        <fieldset>
          <legend className={label}>Who are you writing to?</legend>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
            {(["House", "Senate"] as const).map((c) => (
              <label key={c} className="flex items-center gap-2">
                <input
                  type="radio"
                  name="chamber"
                  checked={chamber === c}
                  onChange={() => setChamber(c)}
                  className="h-4 w-4 accent-brand"
                />
                {c === "House" ? "Representative" : "Senator"}
              </label>
            ))}
          </div>
        </fieldset>
        <label className={label}>
          Their last name
          <input className={field} value={member} onChange={(e) => setMember(e.target.value)} autoComplete="off" />
        </label>
        <label className="flex items-start gap-2.5 text-sm">
          <input
            type="checkbox"
            checked={cosponsor}
            onChange={(e) => setCosponsor(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
          />
          They already cosponsored the bill in 2026
        </label>
        <label className={label}>
          Your town
          <input className={field} value={town} onChange={(e) => setTown(e.target.value)} autoComplete="address-level2" />
        </label>
        <label className={label}>
          Why you care, in your own words
          <textarea className={field} rows={4} value={personal} onChange={(e) => setPersonal(e.target.value)} />
        </label>
        <label className={label}>
          Your full name
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </label>
        <label className={label}>
          Your home address
          <input className={field} value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="off" />
        </label>
        <p className="text-sm text-text-muted">
          What you type stays in your browser. This page doesn&apos;t send or save it.
        </p>
      </form>

      <div>
        <label className={label}>
          Subject
          <input className={field} readOnly value={subject} />
        </label>
        <label className={`${label} mt-5`}>
          Your letter
          <textarea
            ref={letterRef}
            readOnly
            value={letter}
            className={`${field} h-[34rem] bg-surface-dim font-normal leading-relaxed`}
          />
        </label>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => copy(letter, "Letter")}
            className="rounded-pill bg-brand px-6 py-3 font-bold text-white transition-colors hover:bg-brand-strong"
          >
            Copy letter
          </button>
          <button
            type="button"
            onClick={() => copy(subject, "Subject")}
            className="rounded-pill border border-line-strong px-6 py-3 font-bold transition-colors hover:border-brand"
          >
            Copy subject
          </button>
        </div>
        <p role="status" className="mt-3 min-h-6 text-sm font-semibold text-text-muted">
          {status}
        </p>
      </div>
    </div>
  );
}
