#!/usr/bin/env node
// Refresh the data behind /ai-letter. Run it after January 3, when new members get
// official sites, and whenever the member list changes.
//
//   npm run congress:refresh                 rebuild the member list, look for new sites, check links
//   npm run congress:refresh -- --accept ID,ID   accept reviewed candidates into contacts.json
//   npm run congress:refresh -- --accept all
//   npm run congress:refresh -- --zip        also rebuild the ZIP lookup (slow, about 2 GB of downloads)
//
// Nothing is marked verified automatically. The script proposes candidates in
// data/congress/refresh-report.json; a person (or a second agent) opens each page and
// then accepts it.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const data = path.join(root, 'data/congress');
const cache = path.join(root, '.cache/congress');
const UA = 'Mozilla/5.0 (compatible; research-script)';
const today = new Date().toISOString().slice(0, 10);
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] ?? '' : null; };
const run = (script, args = []) => execFileSync('node', [path.join(here, script), ...args], { stdio: 'inherit' });
const read = (f, fallback) => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : fallback);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ascii = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const contactsFile = path.join(data, 'contacts.json');
const reportFile = path.join(data, 'refresh-report.json');
const store = read(contactsFile, { contacts: {} });

// ---- accept reviewed candidates ---------------------------------------------
if (arg('--accept') !== null) {
  const report = read(reportFile, { candidates: [] });
  const want = arg('--accept');
  const picked = report.candidates.filter((c) => want === 'all' || want.split(',').includes(c.id));
  for (const c of picked) {
    store.contacts[c.id] = { ...c, status: 'verified', checked: today, verified_by: 'accepted by hand from refresh-report.json', notes: c.notes };
  }
  fs.writeFileSync(contactsFile, JSON.stringify(store, null, 1) + '\n');
  console.log('Accepted ' + picked.length + ': ' + picked.map((c) => c.id).join(' '));
  run('build-public.mjs');
  process.exit(0);
}

// ---- 1. member list -----------------------------------------------------------
const before = read(path.join(data, 'members.json'), { members: [] }).members;
run('build-members.mjs');
const { members } = read(path.join(data, 'members.json'));
const beforeById = new Map(before.map((m) => [m.id, m]));
const changes = {
  added: members.filter((m) => !beforeById.has(m.id)).map((m) => m.id + ' ' + m.name),
  removed: before.filter((m) => !members.some((x) => x.id === m.id)).map((m) => m.id + ' ' + m.name),
  renamed: members.filter((m) => beforeById.has(m.id) && beforeById.get(m.id).name !== m.name).map((m) => m.id + ' ' + beforeById.get(m.id).name + ' -> ' + m.name),
};
// A seat whose occupant changed must not keep the old occupant's contact.
for (const m of members) {
  const old = beforeById.get(m.id);
  if (old && old.bioguide !== m.bioguide && store.contacts[m.id]) {
    console.log('Occupant of ' + m.id + ' changed: dropping the old contact entry');
    delete store.contacts[m.id];
  }
}
for (const id of Object.keys(store.contacts)) if (!members.some((m) => m.id === id)) delete store.contacts[id];
fs.writeFileSync(contactsFile, JSON.stringify(store, null, 1) + '\n');

// ---- 2. official directories ----------------------------------------------------
async function get(url) {
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA }, redirect: 'follow' });
    return { status: res.status, url: res.url, body: res.ok ? await res.text() : '' };
  } catch (e) { return { status: 0, url, body: '', error: String(e.cause?.code || e) }; }
}
const senateXml = (await get('https://www.senate.gov/general/contact_information/senators_cfm.xml')).body;
const senateDir = new Map();
for (const [, x] of senateXml.matchAll(/<member>([\s\S]*?)<\/member>/g)) {
  const t = (n) => (x.match(new RegExp('<' + n + '>([^<]*)</' + n + '>')) || [, ''])[1].trim();
  senateDir.set(t('state') + '|' + ascii(t('last_name')), { site: t('website'), form: t('email'), bioguide: t('bioguide_id') });
}
const houseHtml = (await get('https://www.house.gov/representatives')).body;
const houseDir = [];
for (const [, href, label] of houseHtml.matchAll(/<a href="(https?:\/\/[a-z0-9-]+\.house\.gov\/?)"[^>]*>([^<]+)<\/a>/g)) {
  const [last, first = ''] = label.split(',').map((s) => ascii(s.trim()));
  houseDir.push({ site: href, last, first });
}

const leads = {};
for (const m of members) {
  if (store.contacts[m.id]?.status === 'verified') continue;
  if (m.chamber === 'senate') {
    const d = senateDir.get(m.state + '|' + ascii(m.last));
    // The Senate list is keyed by seat during a handover, so insist on the same person.
    if (d && (!m.bioguide || !d.bioguide || d.bioguide === m.bioguide)) leads[m.id] = { site: d.site, form: d.form, from: 'senate.gov contact list' };
  } else {
    const hits = houseDir.filter((d) => d.last === ascii(m.last) && d.first.startsWith(ascii(m.first).slice(0, 3)));
    if (new Set(hits.map((h) => h.site)).size === 1) leads[m.id] = { site: hits[0].site, from: 'house.gov member directory' };
  }
}
console.log(Object.keys(leads).length + ' unverified members now appear in an official directory');

// ---- 3. look at those sites ------------------------------------------------------
const candidates = [];
if (Object.keys(leads).length) {
  const sites = path.join(cache, 'refresh-sites.json');
  const out = path.join(cache, 'refresh-leads.json');
  fs.mkdirSync(cache, { recursive: true });
  fs.writeFileSync(sites, JSON.stringify(Object.fromEntries(Object.entries(leads).map(([id, l]) => [id, l.site]))));
  run('scan-sites.mjs', ['--only', Object.keys(leads).join(','), '--sites', sites, '--out', out]);
  const scan = read(out, {});
  for (const [id, lead] of Object.entries(leads)) {
    const m = members.find((x) => x.id === id);
    const pages = scan[id]?.pages ?? [];
    const named = (p) => ascii(p.title + ' ' + p.h1.join(' ')).includes(ascii(m.last));
    const page = pages.find((p) => p.status === 200 && p.forms.some((f) => f.hasTextarea))
      ?? pages.find((p) => p.status === 200 && (p.forms.some((f) => f.fields.some((x) => /zip|address_lookup/i.test(x))) || p.iframes.length));
    if (!page) continue;
    const form = page.forms.find((f) => f.hasTextarea);
    const limit = form?.fields.map((f) => (f.match(/maxlength=(\d+)/) || [])[1]).find(Boolean);
    const topics = form?.topicSelects.flatMap((s) => s.options) ?? [];
    const topic = [/^artificial intelligence/i, /^technology$/i, /science.*technology|technology.*science/i, /technolog/i, /science/i, /telecom/i]
      .map((re) => topics.find((o) => re.test(o))).find(Boolean) ?? null;
    candidates.push({
      id, name: m.name, status: 'candidate', official_site: lead.site, contact_url: page.requested ?? page.url, contact_email: null,
      evidence_url: page.url, evidence_quote: page.purpose ?? page.title, zip_gate: form ? false : true,
      message_limit: limit ? Number(limit) : null, topic_option: topic,
      notes: 'Proposed by refresh on ' + today + ' from the ' + lead.from + '. ' + (named(page) ? '' : 'CHECK: the page title does not show the member\'s last name. ') + 'Open the page and confirm it is this member\'s constituent message form before accepting.',
    });
  }
}

// ---- 4. do the verified links still work? -----------------------------------------
const broken = [];
const verified = Object.values(store.contacts).filter((c) => c.status === 'verified' && c.contact_url);
let i = 0;
await Promise.all(Array.from({ length: 10 }, async () => {
  while (i < verified.length) {
    const c = verified[i++];
    const res = await get(c.contact_url);
    if (res.status !== 200) broken.push({ id: c.id, url: c.contact_url, status: res.status || res.error });
    await sleep(300);
  }
}));

fs.writeFileSync(reportFile, JSON.stringify({ date: today, changes, candidates, broken }, null, 1) + '\n');
run('build-public.mjs');
if (process.argv.includes('--zip')) run('build-zip-lookup.mjs');

console.log('\nMember list: ' + changes.added.length + ' added, ' + changes.removed.length + ' removed, ' + changes.renamed.length + ' renamed');
console.log('Candidates to review: ' + candidates.length + ' (see data/congress/refresh-report.json)');
console.log('Verified links that no longer return 200: ' + broken.length + (broken.length ? ' -> ' + broken.map((b) => b.id + ' (' + b.status + ')').join(', ') : ''));
console.log('Review each candidate page, then run: npm run congress:refresh -- --accept ID,ID');
