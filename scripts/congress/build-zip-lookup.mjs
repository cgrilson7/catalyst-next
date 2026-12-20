#!/usr/bin/env node
// Step 4: build the ZIP lookup from official files, with no lookup service.
//   120th Congress districts by 2020 census block (Census block equivalency file)
//   ZCTA by 2020 census block (Census relationship file)
//   Population by block (2020 Census PL 94-171 geographic headers)
//   ZIP to ZCTA for PO box and single-building ZIPs (HRSA crosswalk)
// Writes public/ai-letter/zip/<first three digits>.json so the browser only ever
// asks for a three-digit prefix. Downloads are kept in .cache/congress (about 2 GB).
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cache = path.join(root, '.cache/congress');
const tmp = path.join(cache, 'tmp');
const outDir = path.join(root, 'public/ai-letter/zip');
const UA = 'Mozilla/5.0 (compatible; research-script)';

const CENSUS = 'https://www2.census.gov/';
const URLS = {
  cd: CENSUS + 'programs-surveys/decennial/rdo/mapping-files/2027/120-congressional-district-befs/cd120.zip',
  zcta: CENSUS + 'geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_tabblock20_natl.txt',
  pl: CENSUS + 'programs-surveys/decennial/2020/data/01-Redistricting_File--PL_94-171/',
  xwalk: 'https://data.hrsa.gov/DataDownload/GeoCareNavigator/ZIPCodetoZCTACrosswalk2025UDS.xlsx',
};

// FIPS code, postal code, and the folder name used by the PL 94-171 site.
const STATES = [
  ['01','AL','Alabama'],['02','AK','Alaska'],['04','AZ','Arizona'],['05','AR','Arkansas'],['06','CA','California'],['08','CO','Colorado'],
  ['09','CT','Connecticut'],['10','DE','Delaware'],['11','DC','District_of_Columbia'],['12','FL','Florida'],['13','GA','Georgia'],['15','HI','Hawaii'],
  ['16','ID','Idaho'],['17','IL','Illinois'],['18','IN','Indiana'],['19','IA','Iowa'],['20','KS','Kansas'],['21','KY','Kentucky'],['22','LA','Louisiana'],
  ['23','ME','Maine'],['24','MD','Maryland'],['25','MA','Massachusetts'],['26','MI','Michigan'],['27','MN','Minnesota'],['28','MS','Mississippi'],
  ['29','MO','Missouri'],['30','MT','Montana'],['31','NE','Nebraska'],['32','NV','Nevada'],['33','NH','New_Hampshire'],['34','NJ','New_Jersey'],
  ['35','NM','New_Mexico'],['36','NY','New_York'],['37','NC','North_Carolina'],['38','ND','North_Dakota'],['39','OH','Ohio'],['40','OK','Oklahoma'],
  ['41','OR','Oregon'],['42','PA','Pennsylvania'],['44','RI','Rhode_Island'],['45','SC','South_Carolina'],['46','SD','South_Dakota'],['47','TN','Tennessee'],
  ['48','TX','Texas'],['49','UT','Utah'],['50','VT','Vermont'],['51','VA','Virginia'],['53','WA','Washington'],['54','WV','West_Virginia'],
  ['55','WI','Wisconsin'],['56','WY','Wyoming'],['72','PR','Puerto_Rico'],
  ['60','AS',null],['66','GU',null],['69','MP',null],['78','VI',null],
];
const TERRITORIES = new Set(['AS', 'GU', 'MP', 'VI', 'PR', 'DC']);

async function download(url, file) {
  if (fs.existsSync(file) && fs.statSync(file).size > 0) return file;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  console.log('downloading ' + url);
  execFileSync('curl', ['-sSL', '--fail', '--retry', '3', '-A', UA, '-o', file + '.part', url], { stdio: 'inherit' });
  fs.renameSync(file + '.part', file);
  return file;
}

async function lines(stream, onLine) {
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of rl) onLine(line);
}

// Split a big national file into one small file per state so memory stays low.
function splitter(prefix) {
  const buffers = new Map();
  const file = (st) => path.join(tmp, prefix + '_' + st + '.txt');
  const flush = (st) => { fs.appendFileSync(file(st), buffers.get(st).join('')); buffers.set(st, []); };
  return {
    add(st, row) {
      if (!buffers.has(st)) { buffers.set(st, []); fs.writeFileSync(file(st), ''); }
      const b = buffers.get(st);
      b.push(row + '\n');
      if (b.length >= 20000) flush(st);
    },
    end() { for (const st of buffers.keys()) flush(st); return [...buffers.keys()]; },
    file,
  };
}

// ---- downloads ------------------------------------------------------------
const cdZip = await download(URLS.cd, path.join(cache, 'cd120/cd120.zip'));
const cdFile = path.join(cache, 'cd120/NationalCD120.txt');
if (!fs.existsSync(cdFile)) execFileSync('unzip', ['-o', '-q', cdZip, 'NationalCD120.txt', '-d', path.dirname(cdFile)]);
const zctaFile = await download(URLS.zcta, path.join(cache, 'zcta/tab20_zcta520_tabblock20_natl.txt'));
const xwalkFile = await download(URLS.xwalk, path.join(cache, 'xwalk/zip-zcta-2025.xlsx'));
for (const [, postal, folder] of STATES) {
  if (!folder) continue;
  const name = postal.toLowerCase() + '2020.pl.zip';
  await download(URLS.pl + folder + '/' + name, path.join(cache, 'pl', name));
}

// ---- split by state -------------------------------------------------------
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });
const cdSplit = splitter('cd');
await lines(fs.createReadStream(cdFile), (line) => {
  const p = line.trim().split(',');
  if (p[0] === 'GEOID' || p.length < 6) return;
  cdSplit.add(p[1], p[0] + ',' + p[5]);
});
const cdStates = cdSplit.end();
const zbSplit = splitter('zb');
await lines(fs.createReadStream(zctaFile), (line) => {
  const p = line.split('|');
  if (!/^\d{5}$/.test(p[1])) return; // blocks outside any ZCTA, and the header
  zbSplit.add(p[9].slice(0, 2), p[1] + ',' + p[9] + ',' + p[15]);
});
const zbStates = zbSplit.end();

// ---- population, district and ZCTA joined per state -------------------------
// zcta -> district id -> { pop, land }
const zctas = new Map();
const totals = { blocks: 0, pop: 0, noDistrict: 0 };
for (const [fips, postal, folder] of STATES) {
  if (!zbStates.includes(fips)) { console.log(postal + ': no ZCTA blocks in the Census file'); continue; }
  const district = new Map();
  if (cdStates.includes(fips)) {
    for (const row of fs.readFileSync(cdSplit.file(fips), 'utf8').split('\n')) {
      if (row) district.set(row.slice(0, 15), row.slice(16));
    }
  }
  const pop = new Map();
  let statePop = null, blockPop = 0;
  if (folder) {
    const zip = path.join(cache, 'pl', postal.toLowerCase() + '2020.pl.zip');
    const child = spawn('unzip', ['-p', zip, postal.toLowerCase() + 'geo2020.pl']);
    child.stdout.setEncoding('latin1');
    await lines(child.stdout, (line) => {
      const p = line.split('|');
      if (p[2] === '040' && p[4] === '00') statePop = Number(p[90]);
      if (p[2] !== '750') return;
      pop.set(p[9], Number(p[90]));
      blockPop += Number(p[90]);
    });
    if (statePop !== blockPop) throw new Error(postal + ': block population ' + blockPop + ' does not add up to the state total ' + statePop);
  }
  for (const row of fs.readFileSync(zbSplit.file(fips), 'utf8').split('\n')) {
    if (!row) continue;
    const [zcta, block, land] = row.split(',');
    let cd = district.get(block);
    // Territories with a single delegate may be absent from the district file.
    if (cd === undefined && TERRITORIES.has(postal)) cd = '98';
    if (cd === undefined || cd === 'ZZ') { totals.noDistrict++; continue; }
    const id = postal + (cd === '98' ? '00' : cd);
    const people = folder ? pop.get(block) || 0 : 0;
    if (!zctas.has(zcta)) zctas.set(zcta, new Map());
    const parts = zctas.get(zcta);
    const part = parts.get(id) || { pop: 0, land: 0 };
    part.pop += people; part.land += Number(land) || 0;
    parts.set(id, part);
    totals.blocks++; totals.pop += people;
  }
  console.log(postal + ': ' + pop.size + ' blocks with population data, ' + district.size + ' with a district');
}

// Order each ZCTA's districts by people, and drop parts where nobody lives.
// Where the whole ZCTA is unpopulated, fall back to land area.
function choices(parts) {
  let list = [...parts].map(([id, v]) => ({ id, pop: v.pop, land: v.land }));
  const people = list.reduce((a, b) => a + b.pop, 0);
  if (people > 0) list = list.filter((x) => x.pop > 0);
  const weight = (x) => (people > 0 ? x.pop : x.land);
  const total = list.reduce((a, b) => a + weight(b), 0) || 1;
  return list.sort((a, b) => weight(b) - weight(a) || a.id.localeCompare(b.id))
    .map((x) => [x.id, Math.round((weight(x) / total) * 1000) / 10]);
}

// ---- ZIP to ZCTA crosswalk ---------------------------------------------------
function readXlsx(file) {
  const entry = (name) => execFileSync('unzip', ['-p', file, name], { maxBuffer: 1 << 28 }).toString('utf8');
  const strings = [...entry('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)]
    .map((m) => [...m[1].matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((t) => t[1]).join(''));
  return [...entry('xl/worksheets/sheet1.xml').matchAll(/<row [^>]*>([\s\S]*?)<\/row>/g)].map((r) => {
    const row = [];
    for (const c of r[1].matchAll(/<c r="([A-Z]+)\d+"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const v = (c[3] || '').match(/<v>([^<]*)<\/v>/);
      row[c[1].charCodeAt(0) - 65] = v ? (/t="s"/.test(c[2]) ? strings[Number(v[1])] : v[1]) : '';
    }
    return row;
  });
}
const rows = readXlsx(xwalkFile);
const head = rows[0].map((h) => String(h).toLowerCase());
const col = (name) => { const i = head.indexOf(name); if (i < 0) throw new Error('crosswalk has no ' + name + ' column: ' + head); return i; };
const [cZip, cState, cZcta] = [col('zip_code'), col('state'), col('zcta')];

// ---- write one file per three-digit prefix -----------------------------------
// Value formats, kept short because these are public downloads:
//   "ME01"               one district
//   "ME01:62.1,ME02:37.9"  several, most people first, with the share of residents
//   "=ME"                state known, district not (the browser shows senators only)
// A trailing "*" marks a ZIP with no area of its own (PO boxes, single buildings)
// that was matched to the surrounding ZCTA.
const DISTRICT_STATES = new Set(STATES.map((s) => s[1]));
const prefixes = new Map();
const put = (zip, value, state) => {
  const p = zip.slice(0, 3);
  if (!prefixes.has(p)) prefixes.set(p, { states: new Map(), zips: {} });
  const f = prefixes.get(p);
  f.zips[zip] = value;
  if (state) f.states.set(state, (f.states.get(state) || 0) + 1);
};
const encode = (list) => (list.length === 1 ? list[0][0] : list.map(([id, share]) => id + ':' + share).join(','));
const stats = { area: 0, split: 0, crossState: 0, mapped: 0, stateOnly: 0, skipped: 0 };
for (const [zcta, parts] of zctas) {
  const list = choices(parts);
  if (!list.length) continue;
  stats.area++;
  if (list.length > 1) stats.split++;
  if (new Set(list.map((x) => x[0].slice(0, 2))).size > 1) stats.crossState++;
  put(zcta, encode(list), list[0][0].slice(0, 2));
}
for (const r of rows.slice(1)) {
  const zip = String(r[cZip] || '').padStart(5, '0');
  const state = String(r[cState] || '').trim();
  const zcta = String(r[cZcta] || '').trim();
  if (!/^\d{5}$/.test(zip) || prefixes.get(zip.slice(0, 3))?.zips[zip]) continue;
  const parts = zctas.get(zcta);
  if (parts && choices(parts).length) {
    put(zip, encode(choices(parts)) + '*', state);
    stats.mapped++;
  } else if (['AS', 'GU', 'MP', 'VI'].includes(state)) {
    put(zip, state + '00', state);
    stats.mapped++;
  } else if (DISTRICT_STATES.has(state)) {
    put(zip, '=' + state, state);
    stats.stateOnly++;
  } else {
    stats.skipped++; // military and foreign-service ZIPs have no members of their own
  }
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const [p, f] of prefixes) {
  const states = [...f.states].sort((a, b) => b[1] - a[1]).map((s) => s[0]);
  const zips = Object.fromEntries(Object.entries(f.zips).sort());
  fs.writeFileSync(path.join(outDir, p + '.json'), JSON.stringify({ states, zips }));
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(JSON.stringify({ ...totals, zctas: zctas.size, prefixFiles: prefixes.size, ...stats }));
