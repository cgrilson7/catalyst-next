"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { config } from "./config";
import {
  buildLetter,
  fitting,
  isElect,
  lengths,
  subject,
  title,
  type Length,
  type Member,
  type Personal,
} from "./letter";

type StateFile = { state: string; name: string; members: Member[] };
type Option = { id: string; share: number | null };
type Lookup =
  | { kind: "idle" }
  | { kind: "loading"; zip: string }
  | { kind: "unknown"; zip: string }
  | { kind: "unlisted"; zip: string; states: string[] }
  | { kind: "stateOnly"; zip: string; state: string }
  | { kind: "found"; zip: string; options: Option[]; noArea: boolean }
  | { kind: "error"; zip: string };

const field =
  "mt-1.5 w-full rounded-md border-2 border-text bg-surface px-3 py-2.5 text-base font-normal text-text";
const label = "block text-sm font-semibold";
const link = "font-semibold text-brand underline underline-offset-2";
const ordinal = (n: number) =>
  n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th"));
const partyName: Record<string, string> = { D: "Democrat", R: "Republican", I: "Independent" };
const lengthName: Record<Length, string> = { full: "Full", short: "Shorter", brief: "Shortest" };

async function getJson<T>(url: string): Promise<T | null> {
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(String(res.status));
  // A missing file can come back as the site's HTML 404 page.
  if (!(res.headers.get("content-type") ?? "").includes("json")) return null;
  return (await res.json()) as T;
}

// Only the first three digits are ever requested. The match happens here, in the browser.
async function lookUp(zip: string): Promise<Lookup> {
  const file = await getJson<{ states: string[]; zips: Record<string, string> }>(
    `/ai-letter/zip/${zip.slice(0, 3)}.json`,
  );
  if (!file) return { kind: "unknown", zip };
  const value = file.zips[zip];
  if (!value) return { kind: "unlisted", zip, states: file.states };
  if (value.startsWith("=")) return { kind: "stateOnly", zip, state: value.slice(1) };
  const noArea = value.endsWith("*");
  const options = value
    .replace("*", "")
    .split(",")
    .map((part) => {
      const [id, share] = part.split(":");
      return { id, share: share ? Number(share) : null };
    });
  return { kind: "found", zip, options, noArea };
}

function where(member: Member, stateName: string) {
  if (member.chamber === "senate") return stateName;
  if (member.role !== "Representative") return stateName;
  return member.district ? `${stateName}'s ${ordinal(member.district)} district` : `${stateName}, at large`;
}

export default function LetterApp() {
  const [zip, setZip] = useState("");
  const [lookup, setLookup] = useState<Lookup>({ kind: "idle" });
  const [states, setStates] = useState<Record<string, StateFile>>({});
  const [picked, setPicked] = useState<string | null>(null);
  const [personal, setPersonal] = useState<Personal>({ name: "", town: "", why: "" });
  const [personalOpen, setPersonalOpen] = useState(false);
  const [beforeStart] = useState(() => Date.now() < Date.parse(config.newCongressStarts));
  const zipId = useId();

  // Count one page view. Nothing about the visitor or their ZIP is sent.
  useEffect(() => {
    try {
      navigator.sendBeacon("/ai-letter/hit");
    } catch {
      // Counting is optional; the page works without it.
    }
  }, []);

  useEffect(() => {
    if (zip.length !== 5) return;
    let stale = false;
    (async () => {
      try {
        const result = await lookUp(zip);
        const wanted =
          result.kind === "found"
            ? [...new Set(result.options.map((o) => o.id.slice(0, 2)))]
            : result.kind === "stateOnly"
              ? [result.state]
              : result.kind === "unlisted" && result.states.length === 1
                ? result.states
                : [];
        const files = await Promise.all(
          wanted.map((s) => getJson<StateFile>(`/ai-letter/members/${s}.json`)),
        );
        if (stale) return;
        setStates((prev) => {
          const next = { ...prev };
          files.forEach((f) => f && (next[f.state] = f));
          return next;
        });
        setLookup(result);
      } catch {
        if (!stale) setLookup({ kind: "error", zip });
      }
    })();
    return () => {
      stale = true;
    };
  }, [zip]);

  function onZip(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 5);
    setZip(digits);
    setPicked(null);
    setLookup(digits.length === 5 ? { kind: "loading", zip: digits } : { kind: "idle" });
  }

  // Work out who to show. A ZIP that spans districts shows nobody for the House
  // until the visitor picks: the ZIP alone can't settle it.
  const view = useMemo(() => {
    const all = (s: string) => states[s]?.members ?? [];
    const find = (id: string) => all(id.slice(0, 2)).find((m) => m.id === id);
    if (lookup.kind === "found") {
      const options = lookup.options
        .map((o) => ({ ...o, member: find(o.id) }))
        .filter((o): o is Option & { member: Member } => Boolean(o.member));
      const stateCodes = [...new Set(options.map((o) => o.member.state))];
      const chosen = options.length === 1 ? options[0].member : options.find((o) => o.id === picked)?.member;
      const state = chosen?.state ?? (stateCodes.length === 1 ? stateCodes[0] : null);
      const senators = state ? all(state).filter((m) => m.chamber === "senate") : [];
      return { options, chosen, state, senators, needsPick: options.length > 1 };
    }
    const state =
      lookup.kind === "stateOnly" ? lookup.state : lookup.kind === "unlisted" && lookup.states.length === 1 ? lookup.states[0] : null;
    return {
      options: [],
      chosen: undefined,
      state,
      senators: state ? all(state).filter((m) => m.chamber === "senate") : [],
      needsPick: false,
    };
  }, [lookup, states, picked]);

  const members = [...(view.chosen ? [view.chosen] : []), ...view.senators];
  const stateName = view.state ? (states[view.state]?.name ?? view.state) : "";
  const done = lookup.kind !== "idle" && lookup.kind !== "loading";
  const noSenators = done && view.state !== null && view.senators.length === 0 && Boolean(states[view.state]);

  let summary = "";
  if (lookup.kind === "loading") summary = "Looking up " + lookup.zip + ".";
  else if (done && view.needsPick && !view.chosen)
    summary = `${lookup.zip} is split between ${view.options.length} House districts. Choose yours below.`;
  else if (done && members.length)
    summary = `${members.length} ${members.length === 1 ? "letter" : "letters"} ready for ${lookup.zip}.`;

  return (
    <div>
      <div className="border-b-2 border-text bg-lilac px-6 py-10 md:px-10 md:py-14">
        <label htmlFor={zipId} className="block text-2xl font-bold md:text-3xl">
          Your ZIP code
        </label>
        <input
          id={zipId}
          value={zip}
          onChange={(e) => onZip(e.target.value)}
          inputMode="numeric"
          autoComplete="postal-code"
          pattern="[0-9]{5}"
          placeholder="00000"
          aria-describedby={zipId + "-privacy"}
          className="mt-4 w-[7.5ch] max-w-full rounded-[10px] border-2 border-b-[6px] border-text bg-surface px-4 py-2 text-5xl font-bold tracking-[0.08em] placeholder:text-text/25 md:text-6xl"
        />
        <p id={zipId + "-privacy"} className="mt-5 max-w-xl leading-relaxed">
          Your full ZIP code never leaves your browser: the page downloads one small list for every
          ZIP that shares your first three digits and finds yours on your device. The only thing we
          count is how many times this page is opened.
        </p>
        <p role="status" className="mt-3 min-h-6 font-semibold">
          {summary}
        </p>
      </div>

      {done && (
        <div className="px-6 py-10 md:px-10 md:py-12">
          <Notices lookup={lookup} stateName={stateName} noSenators={noSenators} state={view.state} />

          {view.needsPick && (
            <fieldset className="mb-10 max-w-3xl border-2 border-text bg-surface-dim p-5">
              <legend className="px-2 text-xl font-bold">
                {lookup.zip} is split between {view.options.length} House districts. Which is yours?
              </legend>
              <div className="mt-2 space-y-3">
                {view.options.map((o) => (
                  <label key={o.id} className="flex items-start gap-3 text-lg">
                    <input
                      type="radio"
                      name="district"
                      checked={picked === o.id}
                      onChange={() => setPicked(o.id)}
                      className="mt-1.5 h-5 w-5 shrink-0 accent-brand"
                    />
                    <span>
                      <span className="font-semibold">{o.member.name}</span>,{" "}
                      {where(o.member, states[o.member.state]?.name ?? o.member.state)}
                      {o.share !== null && (
                        <span className="text-text-muted">
                          {" "}
                          (about {o.share < 1 ? "under 1" : Math.round(o.share)}% of {lookup.zip}
                          &apos;s residents)
                        </span>
                      )}
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-4 text-sm leading-relaxed text-text-muted">
                Not sure? The House&apos;s{" "}
                <a className={link} href={config.findYourRep} target="_blank" rel="noopener noreferrer">
                  Find Your Representative
                </a>{" "}
                tool can tell from your street address. Until {config.newCongressDate} it may still
                show the outgoing Congress, whose districts differ in some states.
              </p>
            </fieldset>
          )}

          {members.length > 0 && (
            <>
              <details
                className="mb-10 max-w-3xl border-2 border-text"
                open={personalOpen}
                onToggle={(e) => setPersonalOpen(e.currentTarget.open)}
              >
                <summary className="cursor-pointer px-5 py-4 text-xl font-bold">
                  Make it personal (optional)
                </summary>
                <div className="space-y-4 border-t-2 border-text px-5 py-5">
                  <p className="text-text-muted">
                    Offices give more weight to letters in a person&apos;s own words. Anything you
                    add here goes into every letter below. Leave it all blank and the letters still
                    read as finished.
                  </p>
                  <label className={label}>
                    Your name
                    <input
                      className={field}
                      value={personal.name}
                      onChange={(e) => setPersonal({ ...personal, name: e.target.value })}
                      autoComplete="name"
                    />
                  </label>
                  <label className={label}>
                    Your town
                    <input
                      className={field}
                      value={personal.town}
                      onChange={(e) => setPersonal({ ...personal, town: e.target.value })}
                      autoComplete="address-level2"
                    />
                  </label>
                  <label className={label}>
                    Why you care, in a sentence or three
                    <textarea
                      className={field}
                      rows={3}
                      value={personal.why}
                      onChange={(e) => setPersonal({ ...personal, why: e.target.value })}
                    />
                  </label>
                  <p className="text-sm text-text-muted">
                    What you type stays in your browser. This page doesn&apos;t send or save it.
                  </p>
                </div>
              </details>

              <div className="grid items-start gap-8 xl:grid-cols-3">
                {members.map((m) => (
                  <MemberCard
                    key={m.id}
                    member={m}
                    stateName={states[m.state]?.name ?? m.state}
                    personal={personal}
                    zip={lookup.zip}
                    beforeStart={beforeStart}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Notices({
  lookup,
  stateName,
  noSenators,
  state,
}: {
  lookup: Lookup;
  stateName: string;
  noSenators: boolean;
  state: string | null;
}) {
  const box = "mb-8 max-w-3xl border-2 border-text bg-surface-dim p-5 text-lg leading-relaxed";
  const findRep = (
    <a className={link} href={config.findYourRep} target="_blank" rel="noopener noreferrer">
      Find Your Representative
    </a>
  );
  if (lookup.kind === "idle" || lookup.kind === "loading") return null;
  if (lookup.kind === "error")
    return (
      <p className={box}>
        The lookup for {lookup.zip} didn&apos;t load. Check your connection and type the ZIP again.
      </p>
    );
  if (lookup.kind === "unknown")
    return (
      <p className={box}>
        {lookup.zip} isn&apos;t a ZIP code we know. Check the number, or use the House&apos;s {findRep}{" "}
        tool with your street address.
      </p>
    );
  if (lookup.kind === "unlisted")
    return (
      <p className={box}>
        We don&apos;t have {lookup.zip} on file.{" "}
        {lookup.states.length === 1 && stateName
          ? `ZIP codes starting ${lookup.zip.slice(0, 3)} are in ${stateName}, so the letters below are for ${stateName}'s senators. `
          : ""}
        To find your representative, use the House&apos;s {findRep} tool with your street address.
      </p>
    );
  return (
    <>
      {lookup.kind === "stateOnly" && (
        <p className={box}>
          {lookup.zip} is a PO box or single-building ZIP code, and we couldn&apos;t tie it to a House
          district. {noSenators ? "" : `The letters below are for ${stateName}'s senators. `}To find your
          representative, use the House&apos;s {findRep} tool with your street address.
        </p>
      )}
      {lookup.kind === "found" && lookup.noArea && (
        <p className={box}>
          {lookup.zip} is a PO box or single-building ZIP code. We matched it to the area around it.
          If you live somewhere else, enter your home ZIP code.
        </p>
      )}
      {noSenators && state && (
        <p className={box}>
          {state === "DC" ? "The District of Columbia" : stateName} has a{" "}
          {state === "PR" ? "resident commissioner" : "delegate"} in the House and no senators, so
          there is one letter.
        </p>
      )}
    </>
  );
}

function MemberCard({
  member,
  stateName,
  personal,
  zip,
  beforeStart,
}: {
  member: Member;
  stateName: string;
  personal: Personal;
  zip: string;
  beforeStart: boolean;
}) {
  const letterRef = useRef<HTMLTextAreaElement>(null);
  const [status, setStatus] = useState("");
  const [choice, setChoice] = useState<Length | null>(null);
  const id = useId();
  const c = member.contact;

  const versions = useMemo(() => {
    const out = {} as Record<Length, string>;
    lengths.forEach((l) => (out[l] = buildLetter(member, personal, zip, stateName, l, beforeStart)));
    return out;
  }, [member, personal, zip, stateName, beforeStart]);
  const sizes = { full: versions.full.length, short: versions.short.length, brief: versions.brief.length };
  const best = fitting(c.limit, sizes);
  const length = choice ?? best;
  const letter = versions[length];
  const over = c.limit !== null && letter.length > c.limit;
  const subjectLine = subject(member);
  const who = `${title(member, beforeStart)} ${member.last}`;
  const elect = isElect(member, beforeStart);
  const directory = member.chamber === "house" ? config.houseDirectory : config.senateDirectory;
  const directoryName = member.chamber === "house" ? "the House's member directory" : "the Senate's contact list";

  // Copying has to start inside the click itself so the link can still open its tab.
  function copyInClick() {
    const el = letterRef.current;
    if (!el) return false;
    const active = document.activeElement as HTMLElement | null;
    el.select();
    el.setSelectionRange(0, el.value.length);
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    if (ok) {
      el.setSelectionRange(0, 0);
      active?.focus();
    }
    return ok;
  }

  const selectedNote =
    "Your browser blocked copying. The letter is selected: copy it with Ctrl+C or Command+C.";

  async function copyOnly(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setStatus(`${what} copied.`);
    } catch {
      if (what === "Letter") {
        if (copyInClick()) setStatus("Letter copied.");
        else {
          letterRef.current?.select();
          setStatus(selectedNote);
        }
      } else setStatus(`Your browser blocked copying. The subject is: ${text}`);
    }
  }

  function copyAndOpen(e: React.MouseEvent<HTMLAnchorElement>, opened: string) {
    if (copyInClick()) {
      setStatus(`Letter copied. ${opened} opened in a new tab. Paste the letter into the message box.`);
      return; // the link opens the tab
    }
    const url = e.currentTarget.href;
    e.preventDefault();
    navigator.clipboard.writeText(letter).then(
      () => {
        window.open(url, "_blank", "noopener,noreferrer");
        setStatus(`Letter copied. If ${opened.toLowerCase()} didn't open, use the address under the button.`);
      },
      () => {
        letterRef.current?.select();
        setStatus(`${selectedNote} Then open the page with the address under the button.`);
      },
    );
  }

  const mailto = c.email
    ? `mailto:${c.email}?subject=${encodeURIComponent(subjectLine)}&body=${encodeURIComponent(letter)}`
    : null;
  const formUrl = c.status === "verified" ? c.url : null;
  const siteUrl = !formUrl && !mailto ? (c.url ?? c.site) : null;
  const emailNote = "Your email app should open with the letter filled in. Check it, then send it yourself.";
  const short = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

  return (
    <article className="border-2 border-text" aria-labelledby={id + "-name"}>
      <header className={`border-b-2 border-text px-5 py-4 ${member.chamber === "house" ? "bg-gold" : "bg-coral"}`}>
        <h2 id={id + "-name"} className="text-2xl font-bold leading-tight">
          {who}
        </h2>
        <p className="mt-1">
          {member.name}, {partyName[member.party] ?? member.party}, {where(member, stateName)}
        </p>
      </header>

      <div className="space-y-4 px-5 py-5">
        {elect && c.status !== "pending_new_member" && (
          <p className="leading-relaxed">
            {member.last} takes office on {config.newCongressDate}, so the letter is addressed to the{" "}
            {title(member, beforeStart)}.
          </p>
        )}
        {member.support && (
          <p className="leading-relaxed">
            {member.last} {member.support === "sponsor" ? "introduced" : "cosponsored"} the bill in the
            last Congress, so this is the thank-you version.
          </p>
        )}
        {member.leaving && <p className="leading-relaxed">{member.leaving}</p>}

        <div>
          <p className="text-sm font-semibold">Subject</p>
          <p className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span>{subjectLine}</span>
            <button type="button" className={link + " py-1 text-sm"} onClick={() => copyOnly(subjectLine, "Subject")}>
              Copy subject<span className="sr-only"> of the letter to {who}</span>
            </button>
          </p>
        </div>

        <fieldset>
          <legend className="text-sm font-semibold">Letter length</legend>
          <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
            {lengths.map((l) => (
              <label key={l} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={id + "-length"}
                  checked={length === l}
                  onChange={() => setChoice(l)}
                  className="h-5 w-5 accent-brand"
                />
                {lengthName[l]}
                <span className="text-sm text-text-muted">{sizes[l].toLocaleString("en-US")}</span>
              </label>
            ))}
          </div>
          {c.limit !== null && (
            <p className="mt-2 text-sm leading-relaxed">
              This form accepts {c.limit.toLocaleString("en-US")} characters.{" "}
              {over
                ? `This version is ${(letter.length - c.limit).toLocaleString("en-US")} over: pick a shorter one or trim your personal note.`
                : length !== "full"
                  ? "The full letter is too long for it, so this is a shorter version that fits."
                  : "The full letter fits."}
            </p>
          )}
        </fieldset>

        <label className={label}>
          Letter to {who}
          <textarea
            ref={letterRef}
            readOnly
            value={letter}
            rows={14}
            className={`${field} bg-surface-dim leading-relaxed`}
          />
        </label>

        {(formUrl || siteUrl) && (c.topic || c.zipGate) && (
          <ul className="list-disc space-y-1 pl-5 leading-relaxed">
            {c.zipGate && (
              <li>
                The form asks for your ZIP code or address before it shows the message box.
                {member.chamber === "house" && beforeStart
                  ? ` Until ${config.newCongressDate} it may still check the old district lines. If it turns you away, try again after that date.`
                  : ""}
              </li>
            )}
            {c.topic && (
              <li>
                Topic to choose: <span className="font-semibold">{c.topic}</span>
              </li>
            )}
          </ul>
        )}

        {mailto && !formUrl && (
          <div>
            <a href={mailto} className="btn bg-gold" onClick={() => setStatus(emailNote)}>
              Open an email to {who}
            </a>
            <p className="mt-2 [overflow-wrap:anywhere] text-sm text-text-muted">
              Goes to {c.email}, the address this office publishes for constituent messages.
            </p>
          </div>
        )}

        {formUrl && (
          <div>
            <a
              href={formUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn bg-gold"
              onClick={(e) => copyAndOpen(e, "The contact form")}
            >
              Copy letter and open {who}&apos;s contact form
            </a>
            <p className="mt-2 [overflow-wrap:anywhere] text-sm text-text-muted">
              Opens{" "}
              <a className="underline" href={formUrl} target="_blank" rel="noopener noreferrer">
                {short(formUrl)}
              </a>{" "}
              in a new tab.
            </p>
            {mailto && (
              <p className="mt-3 leading-relaxed">
                If the form turns your address away, this office also publishes an email address for
                messages, {c.email}.{" "}
                <a href={mailto} className={link} onClick={() => setStatus(emailNote)}>
                  Open an email to {who}
                </a>
              </p>
            )}
          </div>
        )}

        {c.status === "pending_new_member" && (
          <div className="space-y-3">
            <p className="leading-relaxed">
              {member.sitting
                ? `${who} was sworn in recently and has no official contact form yet.`
                : `${who} takes office on ${config.newCongressDate} and has no official contact form yet.`}{" "}
              Copy the letter now. Once the new office&apos;s website is up, it will be listed in{" "}
              {directoryName}. Until then you can ask the Capitol switchboard for the office at{" "}
              <a className={link} href={`tel:+1${config.switchboard.replace(/\D/g, "")}`}>
                {config.switchboard}
              </a>
              .
            </p>
            <a
              href={directory}
              target="_blank"
              rel="noopener noreferrer"
              className="btn bg-gold"
              onClick={(e) => copyAndOpen(e, member.chamber === "house" ? "The House directory" : "The Senate contact list")}
            >
              Copy letter and open {directoryName}
            </a>
            <p className="mt-2 [overflow-wrap:anywhere] text-sm text-text-muted">
              Opens{" "}
              <a className="underline" href={directory} target="_blank" rel="noopener noreferrer">
                {short(directory)}
              </a>{" "}
              in a new tab.
            </p>
          </div>
        )}

        {c.status !== "pending_new_member" && !formUrl && !mailto && (
          <div className="space-y-3">
            <p className="leading-relaxed">
              {c.status === "not_found"
                ? `We couldn't find a message form on ${who}'s official website. `
                : `We couldn't confirm the exact page of ${who}'s contact form. `}
              {siteUrl
                ? c.status === "not_found"
                  ? "The button opens the website, which lists the office's phone numbers and addresses."
                  : "The button opens the official website: look for Contact or Email."
                : `The button opens ${directoryName}, which links to the official website.`}
            </p>
            <a
              href={siteUrl ?? directory}
              target="_blank"
              rel="noopener noreferrer"
              className="btn bg-gold"
              onClick={(e) => copyAndOpen(e, siteUrl ? "The official website" : "The directory")}
            >
              Copy letter and open {siteUrl ? `${who}'s official website` : directoryName}
            </a>
            <p className="mt-2 [overflow-wrap:anywhere] text-sm text-text-muted">
              Opens{" "}
              <a className="underline" href={siteUrl ?? directory} target="_blank" rel="noopener noreferrer">
                {short(siteUrl ?? directory)}
              </a>{" "}
              in a new tab.
            </p>
          </div>
        )}

        <div>
          <button type="button" className={link + " py-1"} onClick={() => copyOnly(letter, "Letter")}>
            Copy letter only<span className="sr-only"> to {who}</span>
          </button>
        </div>

        <p role="status" className="min-h-6 text-sm font-semibold leading-relaxed">
          {status}
        </p>
      </div>
    </article>
  );
}
