#!/usr/bin/env node
// Joins the member list with the verified contact data and writes the small
// per-state files the page loads: public/ai-letter/members/<STATE>.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const data = path.join(root, 'data/congress');
const outDir = path.join(root, 'public/ai-letter/members');

const NAMES = {
  AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware',
  DC: 'the District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa',
  KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota',
  MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico',
  NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island',
  SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington',
  WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico', GU: 'Guam', VI: 'the U.S. Virgin Islands', AS: 'American Samoa',
  MP: 'the Northern Mariana Islands',
};

const { members } = JSON.parse(fs.readFileSync(path.join(data, 'members.json'), 'utf8'));
const contactsFile = path.join(data, 'contacts.json');
const contacts = fs.existsSync(contactsFile) ? JSON.parse(fs.readFileSync(contactsFile, 'utf8')).contacts : {};

// A last line of defence: nothing but official hosts ever reaches the page.
const official = (u) => { try { const h = new URL(u); return h.protocol === 'https:' && /(^|\.)(house|senate)\.gov$/.test(h.hostname) ? u : null; } catch { return null; } };
const officialEmail = (e) => (e && /^[^@\s]+@([a-z0-9-]+\.)*(house|senate)\.gov$/i.test(e) ? e : null);

const byState = {};
const problems = [];
for (const m of members) {
  const c = contacts[m.id];
  if (!c) problems.push(m.id + ' has no contact entry');
  let status = c?.status ?? (m.kind === 'new' ? 'pending_new_member' : 'not_found');
  const url = official(c?.contact_url);
  const email = officialEmail(c?.contact_email);
  if (c?.contact_url && !url) problems.push(m.id + ' contact_url is not on house.gov or senate.gov: ' + c.contact_url);
  if (status === 'verified' && !url && !email) { problems.push(m.id + ' is verified but has no usable contact'); status = 'not_found'; }
  (byState[m.state] ||= []).push({
    id: m.id, chamber: m.chamber, role: m.role, name: m.name, last: m.last, party: m.party, state: m.state, district: m.district,
    sitting: m.sitting, support: m.support, ...(m.leaving ? { leaving: m.leaving } : {}),
    contact: {
      status, url, email, site: official(c?.official_site),
      zipGate: c?.zip_gate ?? null, limit: c?.message_limit ?? null, topic: c?.topic_option ?? null,
    },
  });
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const [state, list] of Object.entries(byState)) {
  list.sort((a, b) => (a.chamber === b.chamber ? a.id.localeCompare(b.id) : a.chamber === 'house' ? -1 : 1));
  fs.writeFileSync(path.join(outDir, state + '.json'), JSON.stringify({ state, name: NAMES[state] ?? state, members: list }));
}
const count = (s) => members.filter((m) => (contacts[m.id]?.status ?? '') === s).length;
console.log('Wrote ' + Object.keys(byState).length + ' state files for ' + members.length + ' members');
console.log('verified ' + count('verified') + ', pending_new_member ' + count('pending_new_member') + ', needs_browser ' + count('needs_browser') + ', not_found ' + count('not_found'));
if (problems.length) { console.error('PROBLEMS:\n' + problems.join('\n')); process.exitCode = 1; }
