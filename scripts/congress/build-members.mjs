#!/usr/bin/env node
// Step 1: build the 120th Congress member list.
//   House:  the Clerk's unofficial member-elect XML.
//   Senate: congress-legislators, with senators whose term ends 2027-01-03 replaced
//           by the winners listed in data/congress/senate-2026.json.
//   Cosponsors of the 119th Congress bill come from govinfo's bill status XML.
// Writes data/congress/members.json. Run with --offline to reuse .cache downloads.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cache = path.join(root, '.cache/congress');
const out = path.join(root, 'data/congress');
const offline = process.argv.includes('--offline');
const UA = 'Mozilla/5.0 (compatible; research-script)';

const SOURCES = {
  house: ['house/member-elect.xml', 'https://clerk.house.gov/xml/lists/unofficial-120-member-elect-data.xml'],
  legislators: ['senate/legislators-current.json', 'https://unitedstates.github.io/congress-legislators/legislators-current.json'],
  hr: ['bill/hr.xml', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/hr/BILLSTATUS-119hr10538.xml'],
  s: ['bill/s.xml', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5493.xml'],
};

async function load(key) {
  const [rel, url] = SOURCES[key];
  const file = path.join(cache, rel);
  if (!offline || !fs.existsSync(file)) {
    const res = await fetch(url, { headers: { 'user-agent': UA } });
    if (!res.ok) throw new Error(url + ' returned ' + res.status);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return fs.readFileSync(file, 'utf8');
}

const tag = (xml, t) => {
  const m = xml.match(new RegExp('<' + t + '(?: [^>]*)?>([^<]*)</' + t + '>'));
  return m ? m[1].trim() : '';
};
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const ascii = (s) => s.normalize('NFD').replace(/\p{M}/gu, '');

const [houseXml, legislatorsJson, hrXml, sXml] = await Promise.all(['house', 'legislators', 'hr', 's'].map(load));
const legislators = JSON.parse(legislatorsJson);
const byBioguide = new Map(legislators.map((l) => [l.id.bioguide, l]));
const senate2026 = JSON.parse(fs.readFileSync(path.join(out, 'senate-2026.json'), 'utf8'));

// ---- cosponsors -----------------------------------------------------------
function sponsors(xml) {
  const ids = (block) => [...(block || '').matchAll(/<bioguideId>([^<]+)<\/bioguideId>/g)].map((m) => m[1]);
  const cos = [...((xml.match(/<cosponsors>[\s\S]*?<\/cosponsors>/) || [''])[0]).matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .filter((m) => !/<sponsorshipWithdrawnDate>\d/.test(m[1]))
    .flatMap((m) => ids(m[1]));
  return { sponsor: ids((xml.match(/<sponsors>[\s\S]*?<\/sponsors>/) || [''])[0]), cosponsors: cos, updated: tag(xml, 'updateDate') };
}
const bill = { house: sponsors(hrXml), senate: sponsors(sXml) };
const support = new Map();
for (const c of Object.values(bill)) {
  c.cosponsors.forEach((b) => support.set(b, 'cosponsor'));
  c.sponsor.forEach((b) => support.set(b, 'sponsor'));
}

// ---- House ----------------------------------------------------------------
const publishDate = (houseXml.match(/publish-date="([^"]+)"/) || [])[1];
const house = [...houseXml.matchAll(/<member>([\s\S]*?)<\/member>/g)].map(([, x]) => {
  const state = (x.match(/postal-code="(..)"/) || [])[1];
  const sd = tag(x, 'statedistrict');
  const districtText = tag(x, 'district');
  const bioguide = tag(x, 'bioguideID');
  const current = byBioguide.get(bioguide);
  const term = current && current.terms.at(-1);
  // "Sitting" means the person is a House member today, so no "-elect" is needed.
  const sitting = Boolean(term && term.type === 'rep');
  return {
    id: state + sd.slice(2),
    chamber: 'house',
    state,
    district: Number(sd.slice(2)),
    role: districtText === 'Delegate' ? 'Delegate' : districtText === 'Resident Commissioner' ? 'Resident Commissioner' : 'Representative',
    name: decode(tag(x, 'official-name')),
    first: decode(tag(x, 'firstname')),
    last: decode(tag(x, 'lastname')),
    bioguide,
    party: tag(x, 'party'),
    sitting,
    priorCongress: Number(tag(x, 'prior-congress')) || null,
    // The district this person holds today, which can differ after redistricting.
    currentSeat: sitting ? term.state + String(term.district).padStart(2, '0') : null,
    siteLead: (sitting && term.url) || null,
    phone: tag(x, 'phone') || null,
    support: support.get(bioguide) || null,
  };
});

// ---- Senate ---------------------------------------------------------------
const senId = (state, last) => state + '-SEN-' + ascii(last).toUpperCase().replace(/[^A-Z]+/g, '');
const senate = [];
for (const l of legislators) {
  const term = l.terms.at(-1);
  if (term.type !== 'sen' || term.end === '2027-01-03') continue;
  const leaving = senate2026.leaving.find((x) => x.state === term.state && x.last === l.name.last);
  senate.push({
    id: senId(term.state, l.name.last),
    chamber: 'senate',
    state: term.state,
    district: null,
    role: 'Senator',
    name: l.name.official_full,
    first: l.name.first,
    last: l.name.last,
    bioguide: l.id.bioguide,
    party: term.party[0],
    sitting: true,
    termStart: l.terms.find((t) => t.type === 'sen').start,
    siteLead: term.url || null,
    formLead: term.contact_form || null,
    phone: term.phone || null,
    support: support.get(l.id.bioguide) || null,
    ...(leaving ? { leaving: leaving.note } : {}),
  });
}
const kept = new Map();
for (const l of legislators) {
  const term = l.terms.at(-1);
  if (term.type === 'sen' && term.end === '2027-01-03') kept.set(term.state + '|' + l.name.official_full, l);
}
// Class 2 seats: the sitting senator stays only if they won again.
const replaced = new Set(senate2026.winners.map((w) => w.state));
for (const l of kept.values()) {
  const term = l.terms.at(-1);
  if (replaced.has(term.state)) continue;
  senate.push({
    id: senId(term.state, l.name.last), chamber: 'senate', state: term.state, district: null, role: 'Senator',
    name: l.name.official_full, first: l.name.first, last: l.name.last, bioguide: l.id.bioguide, party: term.party[0],
    sitting: true, termStart: l.terms.find((t) => t.type === 'sen').start, siteLead: term.url || null, formLead: term.contact_form || null,
    phone: term.phone || null, support: support.get(l.id.bioguide) || null,
  });
}
for (const w of senate2026.winners) {
  senate.push({
    id: senId(w.state, w.last), chamber: 'senate', state: w.state, district: null, role: 'Senator',
    name: w.name, first: w.first, last: w.last, bioguide: w.bioguide, party: w.party,
    sitting: false, replaces: w.replaces, siteLead: null, formLead: null, phone: null, support: null,
  });
}

// "kind" tells the contact search what sort of problem this member is.
// returning: has held this office since before the 2026 election, so a site should exist.
// new: everyone else, including members sworn in after special elections.
for (const m of [...house, ...senate]) {
  const established = m.chamber === 'house' ? m.sitting && m.priorCongress === 119 : m.sitting && m.termStart < '2026-11-01';
  m.kind = established && m.siteLead ? 'returning' : 'new';
}

const members = [...house, ...senate].sort((a, b) => a.id.localeCompare(b.id));

// ---- checks ---------------------------------------------------------------
const problems = [];
if (house.length !== 441) problems.push('House entries: ' + house.length + ' (expected 441)');
if (senate.length !== 100) problems.push('Senators: ' + senate.length + ' (expected 100)');
const perState = {};
senate.forEach((s) => (perState[s.state] = (perState[s.state] || 0) + 1));
Object.entries(perState).filter(([, n]) => n !== 2).forEach(([s, n]) => problems.push(s + ' has ' + n + ' senators'));
const ids = new Set();
members.forEach((m) => (ids.has(m.id) ? problems.push('duplicate id ' + m.id) : ids.add(m.id)));

fs.writeFileSync(path.join(out, 'members.json'), JSON.stringify({
  built: new Date().toISOString().slice(0, 10),
  housePublishDate: publishDate,
  bill: { houseUpdated: bill.house.updated, senateUpdated: bill.senate.updated },
  members,
}, null, 1) + '\n');

const count = (f) => members.filter(f).length;
console.log('House list published: ' + publishDate);
console.log('House ' + house.length + ' (returning ' + count((m) => m.chamber === 'house' && m.kind === 'returning') + ', new ' + count((m) => m.chamber === 'house' && m.kind === 'new') + ')');
console.log('Senate ' + senate.length + ' (returning ' + count((m) => m.chamber === 'senate' && m.kind === 'returning') + ', new ' + count((m) => m.chamber === 'senate' && m.kind === 'new') + ')');
console.log('Sponsors and cosponsors in the 120th: ' + members.filter((m) => m.support).map((m) => m.id + ' ' + m.last).join(', '));
console.log('Cosponsors not in the 120th Congress: ' + [...support.keys()].filter((b) => !members.some((m) => m.bioguide === b)).join(', '));
if (problems.length) { console.error('PROBLEMS:\n' + problems.join('\n')); process.exitCode = 1; }
