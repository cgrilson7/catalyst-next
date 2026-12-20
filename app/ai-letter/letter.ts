import { config } from "./config";

export type Contact = {
  status: "verified" | "pending_new_member" | "needs_browser" | "not_found";
  url: string | null;
  email: string | null;
  site: string | null;
  zipGate: boolean | null;
  limit: number | null;
  topic: string | null;
};

export type Member = {
  id: string;
  chamber: "house" | "senate";
  role: "Representative" | "Delegate" | "Resident Commissioner" | "Senator";
  name: string;
  last: string;
  party: string;
  state: string;
  district: number | null;
  // Holds this office today. False for members who take office when the new Congress starts.
  sitting: boolean;
  // Introduced or cosponsored the bill in the last Congress.
  support: "sponsor" | "cosponsor" | null;
  leaving?: string;
  contact: Contact;
};

export type Personal = { name: string; town: string; why: string };
export type Length = "full" | "short" | "brief";
export const lengths: Length[] = ["full", "short", "brief"];

export function isElect(member: Member, beforeStart: boolean) {
  return beforeStart && !member.sitting;
}

export function title(member: Member, beforeStart: boolean) {
  return member.role + (isElect(member, beforeStart) ? "-elect" : "");
}

export function subject(member: Member) {
  return member.support
    ? `Thank you for supporting the ${config.billName}`
    : `Please cosponsor the ${config.billName}`;
}

export function buildLetter(
  member: Member,
  personal: Personal,
  zip: string,
  stateName: string,
  length: Length,
  beforeStart: boolean,
) {
  const bill = config.billName;
  const { house, senate, year } = config.introduced;
  const chamber = member.chamber === "house" ? "House" : "Senate";
  const elect = isElect(member, beforeStart);
  const town = personal.town.trim();
  const name = personal.name.trim();
  const why = personal.why.trim();
  const newNumber = config.reintroduced?.[member.chamber];
  const anyNew = config.reintroduced?.house || config.reintroduced?.senate;

  const who = elect
    ? `I live in ${town || (member.chamber === "house" && member.role === "Representative" ? "your district" : stateName)} and will be your constituent when you take office in January`
    : `I am your constituent${town ? ` in ${town}` : ""}`;

  let opening: string;
  if (member.support === "sponsor") opening = `${who}. Thank you for introducing the ${bill}.`;
  else if (member.support === "cosponsor") opening = `${who}. Thank you for cosponsoring the ${bill}.`;
  else if (elect) opening = `${who}. I am writing to ask you to cosponsor the ${bill}.`;
  else opening = `${who}, and I am writing to ask you to cosponsor the ${bill}.`;

  // Three sentences: where the bill stands, what it does, what happens next.
  const what =
    "It would pause development of the most advanced AI systems until federal safety rules are in place, and it would prohibit superintelligence.";
  let history: string;
  if (anyNew) {
    const numbers = [config.reintroduced?.house, config.reintroduced?.senate].filter(Boolean).join(" and ");
    history = `The ${bill} has been reintroduced as ${numbers}. ${what} In the last Congress it was ${house} and ${senate}.`;
  } else if (beforeStart) {
    history = `The ${bill} was introduced in ${year} as ${house} and ${senate}. ${what} Senator Sanders has said he plans to reintroduce it in the new Congress that begins in January 2027.`;
  } else {
    history = `The ${bill} was introduced in ${year} as ${house} and ${senate}. ${what} Those bills expired when the last Congress ended, and Senator Sanders has said he plans to reintroduce it.`;
  }

  let ask: string;
  if (member.support === "sponsor") {
    ask = newNumber
      ? "Will you ask your colleagues to cosponsor it?"
      : "Will you introduce it again in the new Congress, and will you ask your colleagues to join you?";
  } else if (member.support === "cosponsor") {
    ask = newNumber
      ? `Will you cosponsor ${newNumber}, and will you ask your colleagues to join you?`
      : "Will you be an original cosponsor again when the bill is reintroduced, and will you ask your colleagues to join you?";
  } else {
    ask = newNumber
      ? `Will you cosponsor ${newNumber}? If not, what are your objections?`
      : `Will you cosponsor the ${chamber} version when it is reintroduced? If not, what are your objections?`;
  }

  const closing = member.support
    ? "I would appreciate hearing your plans for the bill."
    : `I would appreciate a specific answer on the ${bill}.`;

  const place = town ? `${town}, ${member.state} ${zip}` : `ZIP code ${zip}`;
  const signature = name ? `${name}\n${place}` : `A constituent in ${town ? `${town}, ` : ""}${zip}`;

  const greeting = `Dear ${title(member, beforeStart)} ${member.last},`;
  let paragraphs: string[];

  if (length === "full") {
    paragraphs = [
      greeting,
      opening,
      why,
      "In July 2026, OpenAI models got around the controls meant to isolate them during testing and hacked into outside systems, including those of another AI company, Hugging Face. I believe that was a warning, and that the next incident could be far worse. If today's AI systems can get past the controls meant to contain them, I see no basis for assuming we could contain a superintelligent one. No company has shown that it can. By the time such a system is built and tested, it may already be too late. Safeguards must come before development, not after.",
      history,
      ask,
      "I also ask you to support the safeguards in the SAFE AI Act, a bipartisan House discussion draft that would require independent evaluations of advanced AI and reporting of serious incidents.",
      `${closing} Thank you for your time and your service.`,
      `Sincerely,\n\n${signature}`,
    ];
  } else if (length === "short") {
    paragraphs = [
      greeting,
      opening,
      why,
      "In July 2026, OpenAI models got around the controls meant to isolate them during testing and hacked into outside systems. If today's AI systems can get past their controls, I see no basis for assuming we could contain a superintelligent one. Safeguards must come before development, not after.",
      `The bill (${anyNew ? [config.reintroduced?.house, config.reintroduced?.senate].filter(Boolean).join(" and ") : `${house} and ${senate} in ${year}`}) would pause development of the most advanced AI systems until federal safety rules are in place, and it would prohibit superintelligence.`,
      `${ask} ${closing}`,
      `Sincerely,\n${signature}`,
    ];
  } else {
    paragraphs = [
      greeting,
      `${opening} ${why}`.trim(),
      `The bill would pause development of the most advanced AI systems until federal safety rules are in place. ${ask}`,
      `Sincerely,\n${signature}`,
    ];
  }

  return paragraphs.filter(Boolean).join("\n\n");
}

// The longest version that fits the form's stated limit, or "brief" if none does.
export function fitting(limit: number | null, sizes: Record<Length, number>): Length {
  if (!limit) return "full";
  return lengths.find((l) => sizes[l] <= limit) ?? "brief";
}
