#!/usr/bin/env node
// Step 2: the cheap part. For members who already have an official site, fetch the
// home page and the most likely contact pages, and record what is there (forms, topic
// lists, character limits, ZIP gates). It never submits anything.
//
// Polite by design: one request per second per host, a generic user agent, GET only.
// Usage: node scripts/congress/scan-sites.mjs [--only ID,ID] [--out file]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const outFile = arg('--out') || path.join(root, '.cache/congress/leads.json');
const only = arg('--only') ? new Set(arg('--only').split(',')) : null;
const extra = arg('--sites') ? JSON.parse(fs.readFileSync(arg('--sites'), 'utf8')) : {};
const UA = 'Mozilla/5.0 (compatible; research-script)';
const HOSTS_AT_ONCE = 12;
const GAP_MS = 1100;

const { members } = JSON.parse(fs.readFileSync(path.join(root, 'data/congress/members.json'), 'utf8'));
const targets = members
  .map((m) => ({ ...m, siteLead: extra[m.id] || m.siteLead }))
  .filter((m) => m.siteLead && (!only || only.has(m.id)));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const official = (u) => { try { return /(^|\.)(house|senate)\.gov$/.test(new URL(u).hostname); } catch { return false; } };
const text = (html) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;|&#8217;/g, "'").replace(/\s+/g, ' ').trim();
const attr = (tagHtml, name) => { const m = tagHtml.match(new RegExp('\\b' + name + '\\s*=\\s*("([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i')); return m ? (m[2] ?? m[3] ?? m[4]) : null; };

async function get(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const res = await fetch(url, { headers: { 'user-agent': UA, accept: 'text/html,*/*' }, redirect: 'follow', signal: ctrl.signal });
    const body = (res.headers.get('content-type') || '').includes('html') ? await res.text() : '';
    return { status: res.status, finalUrl: res.url, body };
  } catch (e) {
    return { status: 0, finalUrl: url, body: '', error: String(e.cause?.code || e.name || e) };
  } finally { clearTimeout(timer); }
}

const WANT = /(e-?mail|write|opinion|share[- _]your|message|contact|get[- _]in[- _]touch|comment)/i;
const STRONG = /(e-?mail[- _]?(me|us|your|rep|sen|congress|the)|write[- _]?(to|your|me|us)|share[- _]your[- _](opinion|thoughts|views)|send[- _](me|us)?[- _]?an?[- _]?(e-?mail|message)|contact[- _]?(form|me|us)$)/i;
const AVOID = /(casework|help[- _]with|federal[- _]agenc|flag|tour|intern|academy|schedul|meeting|press|media|newsletter|subscribe|sign[- _]?up|privacy|grant|passport|visit|ticket|art[- _]comp|app[- _]challenge|commendation|greeting|office[- _]locations?|facebook|twitter|instagram|youtube|x\.com|bsky|threads)/i;

function links(html, base) {
  const found = new Map();
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const href = attr(m[1], 'href');
    if (!href || /^(javascript|tel|#)/i.test(href)) continue;
    const label = text(m[2]).slice(0, 80);
    if (/^mailto:/i.test(href)) { found.set(href, { url: href, label, score: 1 }); continue; }
    let url; try { url = new URL(href, base); } catch { continue; }
    url.hash = '';
    const key = url.href;
    const hay = url.pathname + url.search + ' ' + label;
    if (!WANT.test(hay) || !official(key)) continue;
    let score = 1;
    if (STRONG.test(url.pathname) || STRONG.test(label)) score += 3;
    if (/^\/?contact\/?$/i.test(url.pathname.replace(/^\//, ''))) score += 2;
    if (AVOID.test(hay)) score -= 4;
    const prev = found.get(key);
    if (!prev || prev.score < score) found.set(key, { url: key, label, score });
  }
  return [...found.values()].sort((a, b) => b.score - a.score);
}

function describe(page) {
  const html = page.body;
  const plain = text(html);
  const forms = [...html.matchAll(/<form\b([^>]*)>([\s\S]*?)<\/form>/gi)]
    .filter((f) => !/search/i.test(f[1]) && !/type=["']?search/i.test(f[2]) && /<textarea|<select|type=["']?(text|email|tel)/i.test(f[2]))
    .map((f) => {
      const fields = [...f[2].matchAll(/<(input|select|textarea)\b([^>]*)>/gi)]
        .filter((x) => !/type=["']?(hidden|submit|button)/i.test(x[2]))
        .map((x) => (attr(x[2], 'name') || attr(x[2], 'id') || x[1]) + (x[1].toLowerCase() === 'textarea' && attr(x[2], 'maxlength') ? '[maxlength=' + attr(x[2], 'maxlength') + ']' : ''))
        .slice(0, 40);
      const selects = [...f[2].matchAll(/<select\b([^>]*)>([\s\S]*?)<\/select>/gi)]
        .map((s) => ({ name: attr(s[1], 'name') || attr(s[1], 'id') || '', options: [...s[2].matchAll(/<option\b[^>]*>([\s\S]*?)<\/option>/gi)].map((o) => text(o[1])).filter(Boolean) }))
        .filter((s) => /topic|issue|subject|regarding|categor/i.test(s.name) || s.options.some((o) => /technolog|artificial|science|telecom/i.test(o)))
        .map((s) => ({ name: s.name, options: s.options.slice(0, 80) }));
      return { action: attr(f[1], 'action'), fields, topicSelects: selects, hasTextarea: /<textarea/i.test(f[2]) };
    });
  const snippet = (re) => { const m = plain.match(re); return m ? plain.slice(Math.max(0, m.index - 100), m.index + 200) : null; };
  return {
    url: page.finalUrl,
    status: page.status,
    error: page.error,
    blocked: [401, 403, 429, 503].includes(page.status) || /captcha|access denied|just a moment|are you a robot|request unsuccessful/i.test(plain.slice(0, 600)),
    title: text((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || ['', ''])[1]).slice(0, 120),
    h1: [...html.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1])).filter(Boolean).slice(0, 2),
    forms,
    iframes: [...html.matchAll(/<iframe\b([^>]*)>/gi)].map((m) => attr(m[1], 'src')).filter(Boolean).filter((s) => !/youtube|google|facebook|twitter/.test(s)).slice(0, 5),
    zipHint: snippet(/(enter|verify|confirm)[^.]{0,40}zip|zip[^.]{0,30}(to (continue|verify|confirm|begin)|\+ ?4|authentication)|only[^.]{0,60}constituents/i),
    limitHint: snippet(/(\d[\d,]{2,}) ?(character|word)s?|(character|word) (limit|count|maximum)/i),
    purpose: snippet(/(share|send|e-?mail|write)[^.]{0,60}(opinion|thoughts|views|message|comment|concern|legislation|issue)/i),
    emails: [...new Set([...html.matchAll(/mailto:([^"'?>\s]+)/gi)].map((m) => m[1].toLowerCase()))].slice(0, 5),
    recaptcha: /recaptcha|hcaptcha|turnstile/i.test(html),
  };
}

async function scan(m) {
  const lead = { id: m.id, name: m.name, site: m.siteLead, home: null, links: [], pages: [] };
  const home = await get(m.siteLead);
  lead.home = { status: home.status, finalUrl: home.finalUrl, error: home.error, blocked: [401, 403, 429, 503].includes(home.status) };
  let candidates = [];
  if (home.body) {
    lead.links = links(home.body, home.finalUrl).slice(0, 10);
    candidates = lead.links.filter((l) => l.score > 0 && !l.url.startsWith('mailto:')).slice(0, 3).map((l) => l.url);
  }
  if (m.formLead && official(m.formLead) && !candidates.includes(m.formLead)) candidates.unshift(m.formLead);
  if (!candidates.length && !lead.home.blocked && home.status) candidates = [new URL('/contact', home.finalUrl).href];
  const seen = new Set();
  for (const url of candidates.slice(0, 4)) {
    await sleep(GAP_MS);
    const page = await get(url);
    if (seen.has(page.finalUrl)) continue;
    seen.add(page.finalUrl);
    const d = describe(page);
    d.requested = url;
    // One level deeper: a contact hub usually links to the real "email me" page.
    d.next = page.body ? links(page.body, page.finalUrl).filter((l) => l.score >= 3 && !candidates.includes(l.url)).slice(0, 4) : [];
    lead.pages.push(d);
  }
  const deeper = lead.pages.flatMap((p) => p.next).map((l) => l.url).filter((u) => !u.startsWith('mailto:') && !seen.has(u));
  for (const url of [...new Set(deeper)].slice(0, 2)) {
    if (lead.pages.some((p) => p.forms.some((f) => f.hasTextarea))) break;
    await sleep(GAP_MS);
    const page = await get(url);
    if (seen.has(page.finalUrl)) continue;
    seen.add(page.finalUrl);
    const d = describe(page); d.requested = url; d.next = [];
    lead.pages.push(d);
  }
  return lead;
}

const results = {};
let next = 0, done = 0;
await Promise.all(Array.from({ length: HOSTS_AT_ONCE }, async () => {
  while (next < targets.length) {
    const m = targets[next++];
    try { results[m.id] = await scan(m); } catch (e) { results[m.id] = { id: m.id, name: m.name, site: m.siteLead, failed: String(e) }; }
    if (++done % 25 === 0) { console.log(done + '/' + targets.length); fs.writeFileSync(outFile, JSON.stringify(results)); }
  }
}));
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(results));
const all = Object.values(results);
console.log('Scanned ' + all.length + ' sites');
console.log('Home page refused or failed: ' + all.filter((r) => r.failed || !r.home || r.home.blocked || !r.home.status).map((r) => r.id).join(' '));
console.log('Found a message form: ' + all.filter((r) => r.pages?.some((p) => p.forms.some((f) => f.hasTextarea))).length);
