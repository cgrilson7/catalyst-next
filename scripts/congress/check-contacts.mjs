#!/usr/bin/env node
// Mechanical check of a contacts file: does each contact page load on an official
// host, does it name the member, and does the quoted evidence appear on the page?
// It reads only; it never submits anything.
// Usage: node scripts/congress/check-contacts.mjs <contacts.json> <out.json>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const input = JSON.parse(fs.readFileSync(process.argv[2] || path.join(root, 'data/congress/contacts.json'), 'utf8'));
const contacts = input.contacts || input;
const outFile = process.argv[3] || path.join(root, '.cache/congress/check.json');
const { members } = JSON.parse(fs.readFileSync(path.join(root, 'data/congress/members.json'), 'utf8'));
const UA = 'Mozilla/5.0 (compatible; research-script)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const squash = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/&[a-z#0-9]+;/gi, ' ').replace(/[^a-z0-9]+/gi, ' ').trim().toLowerCase();
const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ');
const official = (u) => { try { return /(^|\.)(house|senate)\.gov$/.test(new URL(u).hostname); } catch { return false; } };

async function get(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30000);
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,*/*' }, redirect: 'follow', signal: ctrl.signal });
    return { status: res.status, url: res.url, body: await res.text() };
  } catch (e) { return { status: 0, url, body: '', error: String(e.cause?.code || e.name) }; } finally { clearTimeout(timer); }
}

const todo = members.filter((m) => contacts[m.id]?.contact_url);
const results = {};
let i = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (i < todo.length) {
    const m = todo[i++];
    const c = contacts[m.id];
    const page = await get(c.contact_url);
    let evidence = page;
    if (c.evidence_url && c.evidence_url !== c.contact_url) { await sleep(1100); evidence = await get(c.evidence_url); }
    const body = squash(text(page.body));
    const raw = squash(page.body + ' ' + evidence.body);
    const quote = squash(c.evidence_quote || '');
    results[m.id] = {
      status: page.status, error: page.error, finalUrl: page.url, finalOfficial: official(page.url),
      namesMember: body.includes(squash(m.last)),
      quoteFound: quote ? raw.includes(quote) || raw.includes(quote.slice(0, 40)) : null,
      evidenceStatus: evidence.status,
      gate: /address_authentication|zip_authentication|zip-code-lookup/i.test(page.url) || /name="zip5"|id="zip5"/i.test(page.body),
      hasMessageBox: /<textarea/i.test(page.body),
      iframe: (page.body.match(/<iframe[^>]+src="([^"]+(?:house|senate)\.gov[^"]*)"/i) || [])[1] || null,
    };
  }
}));
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(results));
const bad = Object.entries(results).filter(([, r]) => r.status !== 200 || !r.finalOfficial || !r.namesMember || r.quoteFound === false);
console.log('Checked ' + todo.length + ' contact pages; ' + bad.length + ' need a look');
for (const [id, r] of bad) console.log(id, r.status, r.error || '', r.finalOfficial ? '' : 'LEFT OFFICIAL HOST ' + r.finalUrl, r.namesMember ? '' : 'name not on page', r.quoteFound === false ? 'quote not found' : '');
