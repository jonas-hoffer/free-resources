#!/usr/bin/env node
// Claude Wrapped: reads your local Claude Code history and builds a
// Wrapped-style story page. Everything stays on this computer.
//
//   node wrapped.mjs [--year 2026] [--name Alex] [--outro "Titel|Text"] [--chat <claude.ai export .zip or folder>] [--out <dir>] [--no-open]
//
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { execSync, spawn } from 'node:child_process';
import { scanChatExport } from './chat-export.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SKILL = path.resolve(HERE, '..');

// ---------- args ----------
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i === -1 ? def : (argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : true); };
const YEAR = Number(arg('year', new Date().getFullYear()));
const OPEN = !argv.includes('--no-open');
const CHAT = (v => (v && v !== true ? String(v) : null))(arg('chat', null));
const OUT_DIR = path.resolve(String(arg('out', path.join(os.homedir(), 'ki-wrapped'))));
// Deutsche Fassung: Standard ist Deutsch, --lang en schaltet auf das englische Original um.
const LANG = String(arg('lang', 'de')).toLowerCase().startsWith('en') ? 'en' : 'de';
const DE = LANG === 'de';
const tr = (en, de) => (DE ? de : en);
const CLAUDE_DIR = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
const CODEX_DIR = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
const log = (...a) => process.stderr.write(a.join(' ') + '\n');
// Marke: claude (Claude Code + claude.ai-Export) oder chatgpt (Codex + ChatGPT-Export).
// Ohne Angabe: claude, ausser es gibt nur Codex-Sitzungen und keine von Claude Code.
const BRAND = (() => {
  const b = String(arg('brand', '')).toLowerCase();
  if (/^(chatgpt|gpt|codex|openai)$/.test(b)) return 'chatgpt';
  if (b === 'claude') return 'claude';
  return !fs.existsSync(path.join(CLAUDE_DIR, 'projects')) && fs.existsSync(path.join(CODEX_DIR, 'sessions')) ? 'chatgpt' : 'claude';
})();
const GPT = BRAND === 'chatgpt';
const AI = GPT ? 'ChatGPT' : 'Claude', CODE = GPT ? 'Codex' : 'Claude Code';

// ---------- find transcripts ----------
const projectsDir = GPT ? path.join(CODEX_DIR, 'sessions') : path.join(CLAUDE_DIR, 'projects');
if (!fs.existsSync(projectsDir) && !CHAT) {
  log(`No Claude Code history found at ${projectsDir}. Run some Claude Code sessions first, or pass --chat <your claude.ai export zip>.`);
  process.exit(2);
}
function walk(dir, out) {
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.jsonl') && (!GPT || e.name.startsWith('rollout-'))) {
      try { const st = fs.statSync(p); if (new Date(st.mtimeMs).getFullYear() >= YEAR) out.push({ p, size: st.size }); } catch {}
    }
  }
  return out;
}
const groups = [];
for (const d of (fs.existsSync(projectsDir) ? fs.readdirSync(projectsDir, { withFileTypes: true }) : [])) {
  if (!d.isDirectory()) continue;
  const files = walk(path.join(projectsDir, d.name), []);
  if (files.length) groups.push({ files, size: files.reduce((a, f) => a + f.size, 0) });
}
// Codex legt archivierte Sitzungen getrennt ab; die gehoeren zum Jahr dazu.
if (GPT) { const arch = walk(path.join(CODEX_DIR, 'archived_sessions'), []); if (arch.length) groups.push({ files: arch, size: arch.reduce((a, f) => a + f.size, 0) }); }
const totalFiles = groups.reduce((a, g) => a + g.files.length, 0);
const totalBytes = groups.reduce((a, g) => a + g.size, 0);
if (totalFiles) log(`${AI} Wrapped ${YEAR}: reading ${totalFiles} session files (${(totalBytes / 1e9).toFixed(2)} GB) from ${projectsDir}`);
const noHistory = () => {
  log(`\nNo ${CODE} sessions from ${YEAR} were found on this computer, so there's nothing to wrap yet.`);
  log(`Use ${CODE} for a few days and run this again. Older years: add --year ${YEAR - 1}. ${GPT ? "ChatGPT user? Export your data (Settings > Data controls > Export data)" : "Claude app user? Export your data from claude.ai (Settings > Privacy > Export data)"} and add --chat <the zip>.`);
  process.exit(2);
};
if (!totalFiles && !CHAT) noHistory();

// Codex kann Sitzungen anderer Werkzeuge importieren; deren Kennungen stehen in dieser Datei.
let CODEX_IMPORTED = [];
if (GPT) try {
  const imp = JSON.parse(fs.readFileSync(path.join(CODEX_DIR, 'external_agent_session_imports.json'), 'utf8'));
  CODEX_IMPORTED = (imp.records || []).map(r => r.imported_thread_id).filter(Boolean);
} catch {}

// ---------- scan in parallel (one project folder never splits across workers) ----------
const nWorkers = Math.max(1, Math.min(8, (os.cpus()?.length || 2) - 1, groups.length));
const buckets = Array.from({ length: nWorkers }, () => ({ files: [], size: 0 }));
groups.sort((a, b) => b.size - a.size);
for (const g of groups) { const b = buckets.reduce((m, x) => (x.size < m.size ? x : m)); b.files.push(...g.files.map(f => f.p)); b.size += g.size; }

const t0 = Date.now();
let doneFiles = 0, lastPct = 0;
const wall = new Uint8Array(367 * 1440);
const parts = await Promise.all(buckets.filter(b => b.files.length).map(b => new Promise((resolve, reject) => {
  const w = new Worker(path.join(HERE, GPT ? 'scan-codex.mjs' : 'scan-worker.mjs'), { workerData: { files: b.files, year: YEAR, skip: CODEX_IMPORTED } });
  w.on('message', m => {
    if (m.progress) {
      doneFiles++;
      const pct = Math.floor((doneFiles / totalFiles) * 10) * 10;
      if (pct > lastPct) { lastPct = pct; log(`  ${pct}%`); }
    } else if (m.done) { for (let i = 0; i < wall.length; i++) wall[i] |= m.minuteMap[i]; resolve(m.done); }
  });
  w.on('error', reject);
})));
if (totalFiles) log(`  scanned in ${((Date.now() - t0) / 1000).toFixed(1)}s`);

// ---------- merge ----------
function mergeAgg(acc, p) {
  for (const [k, v] of Object.entries(p)) {
    if (typeof v === 'number') acc[k] = (acc[k] || 0) + v;
    else if (Array.isArray(v) && k === 'sessions') acc[k] = (acc[k] || []).concat(v);
    else if (Array.isArray(v)) acc[k] = (acc[k] || new Array(v.length).fill(0)).map((x, i) => x + v[i]);
    else if (k === 'firstPrompt') { if (v && (!acc[k] || v.ts < acc[k].ts)) acc[k] = v; }
    else if (k === 'longestPrompt') { if (v && (!acc[k] || v.words > acc[k].words)) acc[k] = v; }
    else if (v && typeof v === 'object') {
      acc[k] ||= {};
      for (const [kk, vv] of Object.entries(v)) {
        if (typeof vv === 'number') acc[k][kk] = (acc[k][kk] || 0) + vv;
        else { const t = (acc[k][kk] ||= {}); for (const [a, b] of Object.entries(vv)) t[a] = (t[a] || 0) + b; }
      }
    }
  }
  return acc;
}
const A = parts.reduce(mergeAgg, {});
A.hours ||= new Array(24).fill(0); A.weekdays ||= new Array(7).fill(0);
A.prompts ||= 0; A.sessions ||= []; A.days ||= {}; A.models ||= {};

// ---------- older activity Claude Code keeps outside transcripts ----------
// history.jsonl (typed prompts) and stats-cache.json (/stats daily totals) often reach further back.
const pad = n => (n < 10 ? '0' + n : '' + n);
const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const transcriptDays = new Set(Object.keys(A.days).filter(k => A.days[k].prompts || A.days[k].msgs));
let extraDays = 0, extraPrompts = 0;
if (!GPT) try {
  const lines = fs.readFileSync(path.join(CLAUDE_DIR, 'history.jsonl'), 'utf8').split('\n');
  for (const l of lines) {
    if (!l) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    const d = new Date(o.timestamp);
    if (d.getFullYear() !== YEAR) continue;
    const k = dayKey(d);
    if (transcriptDays.has(k)) continue;
    const t = String(o.display || '').trim();
    if (!t) continue;
    const dd = (A.days[k] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0, history: true });
    dd.prompts++; A.prompts++; extraPrompts++;
    A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
    if (!A.firstPrompt || d.getTime() < A.firstPrompt.ts) A.firstPrompt = { ts: d.getTime(), text: t.replace(/\s+/g, ' ').slice(0, 160), project: o.project ? path.basename(o.project) : null };
  }
} catch {}
if (!GPT) try {
  const sc = JSON.parse(fs.readFileSync(path.join(CLAUDE_DIR, 'stats-cache.json'), 'utf8'));
  for (const a of sc.dailyActivity || []) {
    if (!a.date?.startsWith(String(YEAR)) || transcriptDays.has(a.date)) continue;
    const dd = (A.days[a.date] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0, history: true });
    if (!dd.sessions && a.sessionCount) { dd.sessions = a.sessionCount; A.extraSessions = (A.extraSessions || 0) + a.sessionCount; }
    if (!dd.msgs && a.messageCount) dd.msgs = Math.round(a.messageCount / 2);
  }
} catch {}
for (const k of Object.keys(A.days)) if (!transcriptDays.has(k)) extraDays++;
// Claude Code coverage, before chats fill in the rest of the year.
const codeDayKeys = Object.keys(A.days).filter(k => A.days[k].prompts || A.days[k].msgs).sort();

// ---------- claude.ai chat export (optional) ----------
let chat = null;
if (CHAT) {
  try {
    const t1 = Date.now();
    const r = scanChatExport(CHAT, YEAR);
    if (!r.chat.conversations) {
      // The file was read but nothing in it was usable: say why instead of building an empty chat slide.
      const sn = r.seen, yrs = Object.keys(sn.years).sort().reverse();
      if (!sn.conversations) log(`\nThe chat export has no conversations in it.`);
      else if (!sn.inYear && yrs.length) log(`\nThe chat export has ${sn.conversations.toLocaleString()} chats, but none from ${YEAR}. It has chats from ${yrs.join(', ')}. Try --year ${yrs[0]}.`);
      else {
        log(`\nThe chat export has ${sn.conversations.toLocaleString()} chats and ${sn.messages.toLocaleString()} messages, but none could be read as your prompts. The export format may have changed.`);
        log(`  chat fields: ${(sn.convKeys || []).join(', ') || 'none'}`);
        log(`  message fields: ${(sn.msgKeys || []).join(', ') || 'none'}`);
      }
      throw new Error('nothing to add from it');
    }
    mergeAgg(A, r.agg);
    for (let i = 0; i < wall.length; i++) wall[i] |= r.minuteMap[i];
    chat = r.chat;
    log(`  chat export: ${chat.conversations.toLocaleString()} chats from ${YEAR} read in ${((Date.now() - t1) / 1000).toFixed(1)}s`);
  } catch (e) {
    log(`\nCouldn't read the chat export: ${e.message}`);
    if (!totalFiles) process.exit(2);
    log('Continuing with your Claude Code history only.');
  }
}
if (!A.prompts) noHistory();

// ---------- models & value ----------
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function prettyModel(id) {
  // OpenAI: gpt-6.2-sol -> GPT-6.2 Sol, gpt-5-codex -> GPT-5 Codex
  const g = id.match(/^gpt-([\d.]+)(?:-(.+))?$/i);
  if (g) return { family: 'gpt', ver: Number(g[1]) || 0, name: `GPT-${g[1]}${g[2] ? ' ' + g[2].split('-').map(cap).join(' ') : ''}` };
  const s = id.replace(/^claude-/, '').replace(/-\d{8}$/, '').replace(/\[.*\]$/, '');
  let m = s.match(/^(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2}))?(?:-|$)/);
  if (m) return { family: m[1], ver: Number(m[2] + '.' + (m[3] || 0)), name: `${cap(m[1])} ${m[2]}${m[3] ? '.' + m[3] : ''}` };
  m = s.match(/^(\d+)(?:-(\d))?-(opus|sonnet|haiku)/);
  if (m) return { family: m[3], ver: Number(m[1] + '.' + (m[2] || 0)), name: `${cap(m[3])} ${m[1]}${m[2] ? '.' + m[2] : ''}` };
  return { family: 'other', ver: 0, name: id };
}
// USD per million tokens: [input, output, cache read]. Cache writes are billed at 1.25x input.
function price(family, v) {
  switch (family) {
    case 'fable': case 'mythos': return v >= 5.2 ? [8, 40, 0.2] : v >= 5.1 ? [10, 50, 0.25] : [10, 50, 1];
    case 'opus': return v >= 5.5 ? [4, 20, 0.2] : v >= 4.5 ? [5, 25, 0.5] : [15, 75, 1.5];
    case 'sonnet': return v >= 5.5 ? [2, 10, 0.1] : v >= 5 ? [2, 10, 0.2] : [3, 15, 0.3];
    case 'haiku': return v >= 5.5 ? [0.1, 0.5, 0.01] : v >= 4.5 ? [1, 5, 0.1] : v >= 3.5 ? [0.8, 4, 0.08] : [0.25, 1.25, 0.03];
    default: return [3, 15, 0.3];
  }
}
const modelRows = {};
let usd = 0, tokIn = 0, tokOut = 0, tokCR = 0, tokCW = 0;
for (const [id, m] of Object.entries(A.models)) {
  const pm = prettyModel(id);
  const [pi, po, pr] = price(pm.family, pm.ver);
  const cost = (m.input * pi + m.output * po + m.cacheRead * pr + m.cacheWrite * pi * 1.25) / 1e6;
  usd += cost; tokIn += m.input; tokOut += m.output; tokCR += m.cacheRead; tokCW += m.cacheWrite;
  const r = (modelRows[pm.name] ||= { name: pm.name, family: pm.family, msgs: 0, tokens: 0, output: 0, usd: 0 });
  r.msgs += m.msgs; r.tokens += m.input + m.output + m.cacheRead + m.cacheWrite; r.output += m.output; r.usd += cost;
}
const totalMsgs = Object.values(modelRows).reduce((a, r) => a + r.msgs, 0) || 1;
const models = Object.values(modelRows).sort((a, b) => b.msgs - a.msgs)
  .map(r => ({ ...r, share: r.msgs / totalMsgs, usd: Math.round(r.usd) }));

// ---------- days, streaks, time ----------
const activeDayKeys = Object.keys(A.days).filter(k => A.days[k].prompts || A.days[k].msgs).sort();
let longest = 0, run = 0, prev = null, longestEnd = null;
for (const k of activeDayKeys) {
  const d = new Date(k + 'T12:00:00');
  run = prev && Math.round((d - prev) / 864e5) === 1 ? run + 1 : 1;
  if (run > longest) { longest = run; longestEnd = k; }
  prev = d;
}
const activeMinutes = A.sessions.reduce((a, s) => a + s.activeMin, 0); // Claude-time, parallel sessions add up
let wallMinutes = 0; const wallByDay = {};
const Y0 = new Date(YEAR, 0, 1).getTime();
for (let i = 0; i < wall.length; i++) if (wall[i]) { wallMinutes++; const k = dayKey(new Date(Y0 + i * 60000)); wallByDay[k] = (wallByDay[k] || 0) + 1; }
const tokenDays = activeDayKeys.filter(k => A.days[k].tokens > 0).length || 1;
const biggest = activeDayKeys.reduce((b, k) => (!b || A.days[k].prompts > A.days[b].prompts ? k : b), null);
const sessionsMain = A.sessions.filter(s => s.prompts > 0);
const longestSession = sessionsMain.reduce((b, s) => (!b || s.activeMin > b.activeMin ? s : b), null);
const sortedLens = sessionsMain.map(s => s.activeMin).sort((a, b) => a - b);
const medianSession = sortedLens.length ? sortedLens[Math.floor(sortedLens.length / 2)] : 0;

// ---------- projects, use cases, tools ----------
const projMap = {};
for (const s of sessionsMain) {
  const name = s.project || 'unknown';
  const p = (projMap[name] ||= { name, minutes: 0, sessions: 0, prompts: 0 });
  p.minutes += s.activeMin; p.sessions++; p.prompts += s.prompts;
}
const projects = Object.values(projMap).sort((a, b) => b.minutes - a.minutes || b.prompts - a.prompts);
const caseMap = {};
for (const s of sessionsMain) { const c = (caseMap[s.cat] ||= { name: s.cat, sessions: 0, prompts: 0 }); c.sessions++; c.prompts += s.prompts; }
const caseTotal = sessionsMain.reduce((a, s) => a + s.prompts, 0) || 1;
const useCases = Object.values(caseMap).sort((a, b) => b.prompts - a.prompts).map(c => ({ ...c, share: c.prompts / caseTotal }));
const top = (o, n = 10) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, count]) => ({ name, count }));
const toolTotal = Object.values(A.tools || {}).reduce((a, b) => a + b, 0);
const langTotal = Object.values(A.langs || {}).reduce((a, b) => a + b, 0) || 1;
const langs = top(A.langs, 8).map(l => ({ ...l, share: l.count / langTotal }));

// ---------- percentile (estimate) ----------
// Benchmark: Anthropic's Claude Code cost docs say the average is about $13 per developer per
// active day, under $30 for 90% of users. Modeled as a log-normal with median $8.33, sigma 1.0.
function phi(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)); const d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
const perDay = usd / tokenDays;
const topRaw = perDay > 0 ? (1 - phi((Math.log(perDay) - Math.log(8.33)) / 1.0)) * 100 : 100;
const BUCKETS = [0.01, 0.1, 0.5, 1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50];
const topPct = BUCKETS.find(b => topRaw <= b) ?? null;

// ---------- personality ----------
const T = A.tools || {};
const builds = (T.Edit || 0) + (T.Write || 0) + (T.MultiEdit || 0) + (T.NotebookEdit || 0);
const reads = (T.Read || 0) + (T.Grep || 0) + (T.Glob || 0) + (T.WebFetch || 0) + (T.WebSearch || 0) + (T.LS || 0);
const hoursTotal = A.hours.reduce((a, b) => a + b, 0) || 1;
const share = (from, to) => { let n = 0; for (let h = from; h !== to; h = (h + 1) % 24) n += A.hours[h]; return n / hoursTotal; };
const sessionsN = Math.max(1, sessionsMain.length);
const activeDaysN = Math.max(1, activeDayKeys.length);
const clamp = x => Math.max(0, Math.min(1, x));
const caseShare = name => (caseMap[name]?.prompts || 0) / caseTotal;
const traits = {
  build: builds / Math.max(1, builds + reads),
  night: share(21, 4),
  early: share(5, 10),
  delegate: clamp((A.subagentsSpawned || 0) / sessionsN / 3),
  marathon: clamp(medianSession / 90),
  polite: clamp(((A.please || 0) + (A.thanks || 0)) / Math.max(1, A.prompts) / 0.25),
  toolsmith: clamp((((T.Skill || 0) + (T.MCP || 0)) / Math.max(1, toolTotal)) / 0.08 + (A.slashPrompts || 0) / Math.max(1, A.prompts) * 2),
  shipper: clamp((A.gitCommits || 0) / activeDaysN / 3),
  research: reads / Math.max(1, builds + reads),
  variety: clamp(projects.length / 25),
  speed: clamp(sessionsN / activeDaysN / 8),
};
const ARCHETYPES = [
  { key: 'architect', name: 'The Architect', score: traits.build * 0.6 + traits.marathon * 0.4, colors: ['#FF6B35', '#FFD23F'],
    tagline: 'You came to build, and you built a lot.', desc: 'Most of your Claude time went into making things: new files, big edits, whole systems. You think in blueprints and let Claude lay the bricks.' },
  { key: 'owl', name: 'The Night Owl', score: traits.night * 1.6, colors: ['#5B2EFF', '#00E5FF'],
    tagline: 'Your best ideas show up after dark.', desc: 'A big share of your prompts landed after 9 PM. While everyone else slept, you and Claude were shipping.' },
  { key: 'lark', name: 'The Early Bird', score: traits.early * 1.4, colors: ['#FFB703', '#FF5D8F'],
    tagline: 'Coffee, then Claude.', desc: 'You get your best work done before most people open their laptops. Your mornings are where the magic happens.' },
  { key: 'delegator', name: 'The Delegator', score: traits.delegate * 1.1, colors: ['#00C2A8', '#B4FF39'],
    tagline: 'Why do it alone when you can run a team?', desc: 'You spun up subagents like a manager with an unlimited hiring budget. You run Claude like a team, not a chat.' },
  { key: 'shipper', name: 'The Shipper', score: traits.shipper, colors: ['#FF3D71', '#FFC93C'],
    tagline: 'If it is not committed, it did not happen.', desc: 'Your sessions end in commits. You treat Claude as a teammate who has to get things out the door.' },
  { key: 'toolsmith', name: 'The Toolsmith', score: traits.toolsmith * 0.9, colors: ['#7B2FF7', '#F72585'],
    tagline: 'You built the tools that build the things.', desc: 'Skills, slash commands, and connectors run your workflow. You have turned Claude into your own custom machine.' },
  { key: 'marathoner', name: 'The Marathoner', score: traits.marathon * 0.85, colors: ['#0EAD69', '#3BCEAC'],
    tagline: 'You do not start a session. You move in.', desc: 'Your sessions run long and deep. Once you pick up a problem, you stay with it until it is done.' },
  { key: 'speedrunner', name: 'The Speedrunner', score: (1 - traits.marathon) * 0.45 + traits.speed * 0.45, colors: ['#FF006E', '#3A86FF'],
    tagline: 'In, done, next.', desc: 'Lots of short, sharp sessions. You know exactly what you want, you ask for it, and you move on.' },
  { key: 'wordsmith', name: 'The Wordsmith', score: caseShare('Writing & content') * 1.8, colors: ['#E63946', '#F1FAEE'],
    tagline: 'Your keyboard has a voice.', desc: 'Scripts, posts, emails, and outlines. Claude was your writing partner more than your coding partner.' },
  { key: 'detective', name: 'The Detective', score: caseShare('Fixing bugs') * 1.8 + traits.research * 0.15, colors: ['#2EC4B6', '#CBF3F0'],
    tagline: 'No bug survives you.', desc: 'You spent the year hunting down what was broken and why. Error messages do not scare you. They tell you where to look.' },
  { key: 'explorer', name: 'The Explorer', score: traits.variety * 0.6 + traits.research * 0.3, colors: ['#FB8500', '#8ECAE6'],
    tagline: 'A new project every time you blink.', desc: 'You bounced across more projects than most people touch in a career. Curiosity is your operating system.' },
  { key: 'diplomat', name: 'The Diplomat', score: traits.polite * 0.8, colors: ['#FF8FAB', '#FFE5EC'],
    tagline: 'Manners, even with machines.', desc: 'You said please and thank you more than almost anyone. When the AI takes over, you are on the safe list.' },
];
// Deutsche Texte je Persoenlichkeit (Deutsche Fassung). Schluessel wie oben.
const ARCHETYPES_DE = {
  architect: ['Der Architekt', 'Du kamst zum Bauen. Und du hast viel gebaut.', 'Den Großteil deiner Claude-Zeit hast du ins Erschaffen gesteckt: neue Dateien, große Umbauten, ganze Systeme. Du denkst in Bauplänen und lässt Claude die Steine setzen.'],
  owl: ['Die Nachteule', 'Deine besten Ideen kommen, wenn es dunkel wird.', 'Ein großer Teil deiner Prompts kam nach 21 Uhr. Während alle anderen schliefen, habt ihr beide geliefert.'],
  lark: ['Der Frühaufsteher', 'Erst Kaffee, dann Claude.', 'Deine beste Arbeit ist erledigt, bevor die meisten ihren Laptop aufklappen. Morgens passiert bei dir die Magie.'],
  delegator: ['Der Delegator', 'Warum allein, wenn du ein Team führen kannst?', 'Du hast Subagenten gestartet wie ein Chef mit unbegrenztem Personalbudget. Du führst Claude wie ein Team, nicht wie einen Chat.'],
  shipper: ['Der Macher', 'Was nicht committet ist, ist nicht passiert.', 'Deine Sitzungen enden mit Commits. Für dich ist Claude ein Kollege, der Sachen fertig machen muss.'],
  toolsmith: ['Der Werkzeugschmied', 'Du baust die Werkzeuge, die die Dinge bauen.', 'Skills, Slash-Befehle und Connectoren tragen deinen Arbeitsalltag. Du hast Claude zu deiner eigenen Maschine umgebaut.'],
  marathoner: ['Der Marathonläufer', 'Du startest keine Sitzung. Du ziehst ein.', 'Deine Sitzungen laufen lang und tief. Wenn du ein Problem anpackst, bleibst du dran, bis es gelöst ist.'],
  speedrunner: ['Der Speedrunner', 'Rein, fertig, weiter.', 'Viele kurze, knackige Sitzungen. Du weißt genau, was du willst, fragst danach und machst weiter.'],
  wordsmith: ['Der Wortschmied', 'Deine Tastatur hat eine Stimme.', 'Skripte, Posts, Mails und Gliederungen. Claude war eher dein Schreibpartner als dein Programmierpartner.'],
  detective: ['Der Detektiv', 'Kein Bug überlebt dich.', 'Du hast das Jahr damit verbracht herauszufinden, was kaputt war und warum. Fehlermeldungen machen dir keine Angst. Sie zeigen dir, wo du suchen musst.'],
  explorer: ['Der Entdecker', 'Ein neues Projekt bei jedem Wimpernschlag.', 'Du bist durch mehr Projekte gesprungen, als andere in ihrer ganzen Laufbahn anfassen. Neugier ist dein Betriebssystem.'],
  diplomat: ['Der Diplomat', 'Manieren, sogar bei Maschinen.', 'Du hast öfter bitte und danke gesagt als fast alle anderen. Wenn die KI übernimmt, stehst du auf der sicheren Liste.'],
};
if (DE) for (const a of ARCHETYPES) { const d = ARCHETYPES_DE[a.key]; if (d) [a.name, a.tagline, a.desc] = d; }
// ChatGPT-Fassung: dieselben Typen, nur mit dem richtigen Namen im Text.
const rebrand = s => (GPT ? String(s).replace(/Claude Code/g, 'Codex').replace(/Claude/g, 'ChatGPT') : s);
if (GPT) for (const a of ARCHETYPES) { a.tagline = rebrand(a.tagline); a.desc = rebrand(a.desc); }
const persona = ARCHETYPES.reduce((b, a) => (a.score > b.score ? a : b));
const runnerUp = ARCHETYPES.filter(a => a !== persona).reduce((b, a) => (a.score > b.score ? a : b));
const meanHour = A.hours.reduce((a, n, h) => a + n * h, 0) / hoursTotal;
const code = [
  traits.build >= 0.3 ? 'B' : 'R',
  (A.subagentsSpawned || 0) / sessionsN >= 0.5 ? 'D' : 'S',
  traits.night > traits.early || meanHour >= 15 ? 'O' : 'L',
  medianSession >= 20 ? 'M' : 'Q',
].join('');
const codeLegend = {
  B: ['Builder', 'You write more than you read.'], R: ['Reader', 'You explore before you touch anything.'],
  D: ['Delegator', 'You hand work to subagents.'], S: ['Solo', 'You and Claude, one on one.'],
  O: ['Owl', 'You peak late.'], L: ['Lark', 'You peak early.'],
  M: ['Marathon', 'Long, deep sessions.'], Q: ['Quick', 'Short, sharp sessions.'],
};
if (DE) Object.assign(codeLegend, {
  B: ['Bauer', 'Du schreibst mehr, als du liest.'], R: ['Leser', 'Du schaust dich um, bevor du etwas anfasst.'],
  D: ['Delegator', 'Du gibst Arbeit an Subagenten ab.'], S: ['Solo', 'Du und Claude, unter vier Augen.'],
  O: ['Eule', 'Du läufst spät zur Hochform auf.'], L: ['Lerche', 'Du läufst früh zur Hochform auf.'],
  M: ['Marathon', 'Lange, tiefe Sitzungen.'], Q: ['Quick', 'Kurze, knackige Sitzungen.'],
});
// Anzeigenamen der Einsatz-Genres; intern bleiben die englischen Schluessel (sie steuern auch die Persoenlichkeit).
const CASE_DE = {
  'Building apps & sites': 'Apps & Websites bauen', 'Fixing bugs': 'Fehler beheben', 'Automation & agents': 'Automatisierung & Agenten',
  'Writing & content': 'Schreiben & Content', 'Data & analysis': 'Daten & Analyse', 'Research & learning': 'Recherche & Lernen',
  'Design & media': 'Design & Medien', 'DevOps & setup': 'Einrichtung & Deploy', 'Refactoring & cleanup': 'Umbauen & Aufräumen',
  'Testing & review': 'Testen & Prüfen', 'Everything else': 'Alles andere',
};

// ---------- name ----------
let name = arg('name', null);
if (!name || name === true) {
  try { name = execSync('git config --global user.name', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim().split(/[\s_-]+/)[0]; } catch {}
  if (!name) { try { name = os.userInfo().username; } catch { name = 'You'; } }
  name = cap(String(name));
}


// ---------- Extras fuer die neuen Folien (Deutsche Fassung) ----------
const nightPrompts = [22, 23, 0, 1, 2, 3].reduce((a, h) => a + (A.hours[h] || 0), 0);
const lateHour = [3, 2, 1, 0, 23, 22].find(h => (A.hours[h] || 0) > 0) ?? null;   // spaeteste Stunde mit Prompt
const weekendShare = ((A.weekdays[0] || 0) + (A.weekdays[6] || 0)) / Math.max(1, A.weekdays.reduce((a, b) => a + b, 0));
const ownName = String(arg('name', '') === true ? '' : arg('name', '') || '').toLowerCase();
const topWords = Object.entries(A.words || {}).filter(([w, n]) => n >= 3 && w !== ownName && w !== String(name || '').toLowerCase()).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([word, count]) => ({ word, count }));
const extras = {
  topWords,
  typos: Object.entries(A.typos || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, count]) => { const [typo, word] = k.split('>'); return { typo, word, count }; }),
  typoTotal: Object.values(A.typos || {}).reduce((a, b) => a + b, 0),
  longestPromptWords: A.longestPrompt?.words || 0,
  longestPromptPages: Math.round(((A.longestPrompt?.words || 0) / 250) * 10) / 10,   // 250 Woerter je Buchseite
  nightPrompts, nightShare: nightPrompts / Math.max(1, A.prompts), lateHour,
  weekendShare, weekdays: A.weekdays,
  workdays: Math.round((A.sessions.reduce((a, s) => a + s.activeMin, 0) / 60 / 8) * 10) / 10,   // KI-Arbeitszeit in 8-Stunden-Tagen
};

// Creator-Jahr: Themen je Prompt plus das, was in Claude Code / Codex messbar herauskam.
// Die Folien erscheinen nur, wenn genug Creator-Prompts da sind (sonst sehen Entwickler leere Folien).
const creatorPrompts = A.creatorPrompts || 0;
const creator = {
  prompts: creatorPrompts, share: creatorPrompts / Math.max(1, A.prompts || 0),
  topics: top(A.creator, 8).map(t => ({ key: t.name, count: t.count })),
  contentWords: A.contentWords || 0, contentPages: Math.round((A.contentWords || 0) / 250),   // 250 Woerter je Buchseite
  videos: Object.keys(A.videoNames || {}).length, browserActions: A.browserActions || 0,
};
creator.show = creatorPrompts >= 25 && creator.share >= 0.1;
// Eigene Schlussfolie: --outro "Ueberschrift|Text" (optional, z. B. fuer einen Hinweis auf das eigene Angebot)
const outro = (v => { if (!v || v === true) return null; const [title, ...rest] = String(v).split('|'); return { title: title.trim(), text: rest.join('|').trim() }; })(arg('outro', null));

// ---------- assemble ----------
const heat = {};
for (const k of activeDayKeys) heat[k] = A.days[k].prompts || Math.max(1, Math.round((A.days[k].msgs || 0) / 4));
const peakHour = A.hours.indexOf(Math.max(...A.hours));
const fmtHour = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const clockLabel = peakHour >= 21 || peakHour < 4 ? tr('Night Owl', 'Nachteule') : peakHour < 10 ? tr('Early Bird', 'Frühaufsteher') : peakHour < 13 ? tr('Morning Builder', 'Vormittags-Macher') : peakHour < 18 ? tr('Afternoon Grinder', 'Nachmittags-Ackerer') : tr('Evening Shipper', 'Feierabend-Lieferant');
const firstDay = activeDayKeys[0] || null;
const yearStart = `${YEAR}-01-01`;
const codeFirstDay = codeDayKeys[0] || null;
const coverageGap = codeFirstDay ? Math.round((new Date(codeFirstDay) - new Date(yearStart)) / 864e5) : 0;

const data = {
  version: 1, brand: BRAND, lang: LANG, year: YEAR, name, generatedAt: new Date().toISOString(),
  coverage: { firstDay, lastDay: activeDayKeys.at(-1) || null, codeFirstDay, partial: coverageGap > 20, fromHistoryDays: extraDays, files: totalFiles, chat: !!chat },
  totals: {
    sessions: sessionsMain.length + (A.extraSessions || 0), prompts: A.prompts || 0, replies: A.assistantTurns || 0,
    activeHours: Math.round(wallMinutes / 60), minutes: Math.round(wallMinutes), claudeHours: Math.round(activeMinutes / 60), activeDays: activeDayKeys.length, longestStreak: longest, streakEnd: longestEnd,
    tokens: tokIn + tokOut + tokCR + tokCW, input: tokIn, output: tokOut, cacheRead: tokCR, cacheWrite: tokCW,
    claudeWords: A.claudeWords || 0, promptWords: A.promptWords || 0, linesWritten: A.linesWritten || 0,
    filesTouched: A.filesTouched || 0, subagents: A.subagentsSpawned || 0, commits: A.gitCommits || 0, pushes: A.gitPushes || 0,
    webSearches: A.webSearches || 0, webFetches: A.webFetches || 0, toolCalls: toolTotal, projects: projects.length,
    versions: Object.keys(A.versions || {}).length, medianSessionMin: medianSession,
    chats: chat?.conversations || 0, codeSessions: sessionsMain.filter(s => s.entry !== 'claude.ai' && s.entry !== 'chatgpt.com').length,
  },
  chat,
  // Fuer OpenAI-Modelle fehlen verlaessliche Listenpreise je Modell: lieber keine Zahl als eine erfundene.
  value: GPT ? null : { usd: Math.round(usd), perActiveDay: Math.round(perDay * 100) / 100, topPct, benchmark: 'Anthropic: about $13 per developer per active day, under $30 for 90% of users' },
  models: models.slice(0, 6),
  projects: projects.slice(0, 5).map(p => ({ name: p.name, hours: Math.round(p.minutes / 6) / 10, sessions: p.sessions, prompts: p.prompts })),
  skills: top(A.skills, 5), slash: top(A.slash, 5), tools: top(A.tools, 8),
  mcp: top(Object.fromEntries(Object.entries(A.mcp || {}).filter(([k]) => !/^[0-9a-f]{8}-[0-9a-f]{4}/i.test(k))), 5), agentTypes: top(A.agentTypes, 5),
  langs, useCases: useCases.slice(0, 8).map(c => (DE ? { ...c, name: CASE_DE[c.name] || c.name } : c)),
  clock: { hours: A.hours, peakHour, peakLabel: fmtHour(peakHour), label: clockLabel }, weekdays: A.weekdays,
  heat,
  biggestDay: biggest ? { date: biggest, prompts: A.days[biggest].prompts, hours: Math.round((wallByDay[biggest] || 0) / 6) / 10, claudeHours: Math.round(A.days[biggest].minutes / 6) / 10, sessions: A.days[biggest].sessions } : null,
  longestSession: longestSession ? { project: longestSession.project, minutes: longestSession.activeMin, date: dayKey(new Date(longestSession.start)), prompts: longestSession.prompts } : null,
  receipts: {
    absolutelyRight: A.absolutelyRight || 0, greatQuestion: A.greatQuestion || 0, please: A.please || 0, thanks: A.thanks || 0,
    sorry: A.sorry || 0, swears: A.swears || 0, pushback: A.pushback || 0, interrupts: A.interrupts || 0, allCaps: A.allCaps || 0,
    questions: A.questions || 0, wow: A.wow || 0,
  },
  firstPrompt: A.firstPrompt ? { date: dayKey(new Date(A.firstPrompt.ts)), text: A.firstPrompt.text, project: A.firstPrompt.project } : null,
  entrypoints: A.entrypoints || {},
  extras,
  creator, outro,
  personality: { key: persona.key, name: persona.name, tagline: persona.tagline, desc: persona.desc, colors: persona.colors, runnerUp: runnerUp.name,
    code, legend: code.split('').map(c => ({ letter: c, word: codeLegend[c][0], line: codeLegend[c][1] })),
    traits: [
      { label: tr('Builder', 'Bauen'), value: traits.build }, { label: tr('Night owl', 'Nachteule'), value: traits.night },
      { label: tr('Delegator', 'Delegieren'), value: traits.delegate }, { label: tr('Marathoner', 'Ausdauer'), value: traits.marathon },
    ] },
};

// ---------- render ----------
// Verlaufsschutz: Steht cleanupPeriodDays nicht hoch genug, loescht Claude Code alte Sitzungen (Standard 30 Tage).
let cleanup = null;
try { cleanup = JSON.parse(fs.readFileSync(path.join(CLAUDE_DIR, 'settings.json'), 'utf8')).cleanupPeriodDays ?? null; } catch {}
data.coverage.cleanupPeriodDays = cleanup;
fs.mkdirSync(OUT_DIR, { recursive: true });
const jsonPath = path.join(OUT_DIR, `${BRAND}-wrapped-${YEAR}.json`);
fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2));
const tpl = fs.readFileSync(path.join(SKILL, 'assets', 'template.html'), 'utf8');
// Deutsche Fassung: kein Fremdlogo mehr (das AIS-Logo ist eine Marke und nicht von der MIT-Lizenz gedeckt).
const html = tpl.replace('/*__WRAPPED_DATA__*/null', JSON.stringify(data).replace(/</g, '\\u003c'));
const htmlPath = path.join(OUT_DIR, `${BRAND}-wrapped-${YEAR}.html`);
fs.writeFileSync(htmlPath, html);

const t = data.totals;
log('');
const nf = n => n.toLocaleString(DE ? 'de-DE' : 'en-US');
log(tr(`Done. ${nf(t.prompts)} prompts, ${nf(t.activeHours)} hours, ${t.activeDays} active days, top model ${models[0]?.name || 'n/a'}, personality ${persona.name}.`,
       `Fertig. ${nf(t.prompts)} Prompts, ${nf(t.activeHours)} Stunden, ${t.activeDays} aktive Tage, Top-Modell ${models[0]?.name || 'k. A.'}, Persönlichkeit ${persona.name}.`));
if (chat) {
  const app = chat.source === 'chatgpt' ? 'ChatGPT' : tr('Claude app', 'Claude-App');
  log(tr(`${app}: ${nf(chat.conversations)} chats, ${nf(chat.messages)} messages, ${chat.artifacts} artifacts.`,
         `${app}: ${nf(chat.conversations)} Chats, ${nf(chat.messages)} Nachrichten, ${chat.artifacts} Artefakte.`));
}
if (!GPT && data.coverage.partial) log(tr(`Note: your Claude Code history starts ${codeFirstDay}.`, `Hinweis: Dein Claude-Code-Verlauf beginnt erst am ${codeFirstDay}.`));
if (!GPT && (!cleanup || cleanup < 366)) log(tr(
  `Heads-up: cleanupPeriodDays is ${cleanup ?? 'not set (default 30)'}. Claude Code deletes older sessions. Add "cleanupPeriodDays": 400 to ${path.join(CLAUDE_DIR, 'settings.json')} so next year's Wrapped covers the whole year.`,
  `Achtung: cleanupPeriodDays steht auf ${cleanup ?? 'nicht gesetzt (Standard 30 Tage)'}. Claude Code löscht ältere Sitzungen. Trag "cleanupPeriodDays": 400 in ${path.join(CLAUDE_DIR, 'settings.json')} ein, damit dein Wrapped nächstes Jahr das ganze Jahr zeigt.`));
fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2));
console.log(htmlPath);

if (OPEN) {
  try {
    if (process.platform === 'win32') spawn('cmd', ['/c', 'start', '', htmlPath], { detached: true, stdio: 'ignore' }).unref();
    else if (process.platform === 'darwin') spawn('open', [htmlPath], { detached: true, stdio: 'ignore' }).unref();
    else spawn('xdg-open', [htmlPath], { detached: true, stdio: 'ignore' }).unref();
  } catch {}
}
