// KI Wrapped (Deutsche Fassung): liest Codex-Sitzungen (~/.codex/sessions/**/rollout-*.jsonl)
// und liefert dieselbe Sammelform wie scan-worker.mjs fuer Claude Code. Laeuft als Worker-Thread, nur lesend.
// Das Codex-Format ist nicht offiziell dokumentiert; gelesen werden nur Felder, die in echten Dateien
// beobachtet wurden (session_meta, turn_context, event_msg user_message/agent_message/token_count/turn_aborted,
// response_item message/function_call/custom_tool_call). Unbekannte Zeilen werden uebersprungen.
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { GAP_CAP_MS, categorize, dayKey, inc, newAgg, scorePrompt, scoreReply } from './common.mjs';

const { files, year } = workerData;
// Sitzungen, die Codex aus anderen Werkzeugen (z. B. Claude Code) importiert hat: keine Codex-Arbeit, nicht zaehlen.
const SKIP = new Set(workerData.skip || []);
const A = newAgg();
const YEAR_START = new Date(year, 0, 1).getTime();
const minuteMap = new Uint8Array(367 * 1440);
const markMinutes = (from, to) => {
  const a = Math.max(0, Math.floor((from - YEAR_START) / 60000)), b = Math.min(minuteMap.length - 1, Math.floor((to - YEAR_START) / 60000));
  for (let i = a; i <= b; i++) minuteMap[i] = 1;
};
const day = k => (A.days[k] ||= { prompts: 0, msgs: 0, minutes: 0, tokens: 0, sessions: 0 });
const LANGS = { ts: 'TypeScript', tsx: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', py: 'Python', go: 'Go', rs: 'Rust',
  java: 'Java', rb: 'Ruby', php: 'PHP', cs: 'C#', cpp: 'C++', c: 'C', swift: 'Swift', kt: 'Kotlin', html: 'HTML', css: 'CSS', scss: 'CSS',
  md: 'Markdown', json: 'JSON', yaml: 'YAML', yml: 'YAML', toml: 'TOML', sql: 'SQL', sh: 'Shell', ps1: 'PowerShell', txt: 'Plain text', csv: 'CSV' };

// Hilfsmodelle (z. B. "codex-auto-review") pruefen nur Freigaben und sind nicht das Arbeitsmodell.
const isHelperModel = m => /auto-review|review-only|guardian/i.test(m || '');

function textOf(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content.filter(b => b && typeof b.text === 'string' && /text/.test(b.type || 'text')).map(b => b.text).join('\n');
}

// Werkzeugaufruf zaehlen. Codex arbeitet fast alles ueber die Shell; Dateiaenderungen laufen ueber apply_patch.
function countTool(name, ns, input) {
  const raw = typeof input === 'string' ? input : JSON.stringify(input || '');
  if (ns && /^mcp__/.test(ns)) { inc(A.mcp, ns.split('__')[1] || 'mcp'); inc(A.tools, 'MCP'); return; }
  if (name === 'apply_patch' || /\*\*\* (Begin|Update|Add) (Patch|File)/.test(raw)) {
    inc(A.tools, 'Edit');
    for (const m of raw.matchAll(/\*\*\* (?:Update|Add) File: ([^\n\\"]+)/g)) {
      const ext = path.basename(m[1]).toLowerCase().split('.').pop();
      if (LANGS[ext]) inc(A.langs, LANGS[ext], 3);
      A.filesTouched++;
    }
    A.linesWritten += (raw.match(/\n\+(?!\+\+)/g) || []).length;
    return;
  }
  if (name === 'exec' || name === 'shell' || name === 'local_shell' || name === 'exec_command') {
    inc(A.tools, 'Shell');
    if (/\bgit\b[^\n]*\bcommit\b/.test(raw)) A.gitCommits++;
    if (/\bgit\b[^\n]*\bpush\b/.test(raw)) A.gitPushes++;
    if (/\b(cat|rg|grep|sed -n|head|tail|Get-Content|ls|dir)\b/.test(raw)) inc(A.tools, 'Read');
    return;
  }
  if (/web_search|search/i.test(name)) { A.webSearches++; inc(A.tools, 'WebSearch'); return; }
  inc(A.tools, name || 'unknown');
}

function processFile(file) {
  let txt;
  try { txt = fs.readFileSync(file, 'utf8'); } catch { return; }
  A.files++; A.bytes += txt.length;
  const S = { cwd: null, start: 0, end: 0, last: 0, activeMs: 0, prompts: 0, msgs: 0, tokens: 0, text: '', textPrompts: 0, days: new Set() };
  let model = null, prevTotal = { inp: 0, cached: 0, out: 0 }, sawUserEvent = false;
  const fallbackPrompts = [];

  const touch = ts => {
    if (!ts || new Date(ts).getFullYear() !== year) return false;
    if (!S.start || ts < S.start) S.start = ts;
    if (ts > S.end) S.end = ts;
    if (S.last && ts > S.last) { const add = Math.min(ts - S.last, GAP_CAP_MS); S.activeMs += add; day(dayKey(new Date(ts))).minutes += add / 60000; markMinutes(ts - add, ts); }
    if (ts > S.last) S.last = ts;
    return true;
  };
  const prompt = (t, ts) => {
    const text = String(t || '').trim();
    // Automatische Laeufe und Systemhuellen (<scheduled-task ...>, <environment_context> ...) sind keine getippten Prompts.
    if (!text || text.startsWith('<')) return;
    const d = new Date(ts), dk = dayKey(d);
    S.days.add(dk);
    A.prompts++; S.prompts++; day(dk).prompts++;
    A.hours[d.getHours()]++; A.weekdays[d.getDay()]++;
    inc(A.entrypoints, 'codex');
    const words = scorePrompt(A, text);
    if (S.textPrompts < 3) { S.text += ' ' + text.slice(0, 1500); S.textPrompts++; }
    const snippet = text.replace(/\s+/g, ' ').slice(0, 160);
    if (!A.firstPrompt || ts < A.firstPrompt.ts) A.firstPrompt = { ts, text: snippet, project: S.cwd ? path.basename(S.cwd) : null };
    if (!A.longestPrompt || words > A.longestPrompt.words) A.longestPrompt = { ts, words };
  };

  for (const line of txt.split('\n')) {
    if (!line) continue;
    let o; try { o = JSON.parse(line); } catch { continue; }
    const p = (o.payload && typeof o.payload === 'object') ? o.payload : {};
    if (o.type === 'session_meta') {
      // Importierte Fremd-Sitzungen und Hilfs-Unteragenten (Freigabe-Pruefer "guardian" u. a.) auslassen.
      if (SKIP.has(p.id) || SKIP.has(p.session_id) || p.parent_thread_id || (p.source && typeof p.source === 'object' && p.source.subagent)) return;
      S.cwd ||= p.cwd || null; if (p.cli_version) A.versions[p.cli_version] = 1;
    }
    // Das Arbeitsmodell steht je nach Codex-Fassung in turn_context, thread_settings oder session_meta.
    const mdl = p.model || p.thread_settings?.model;
    if (typeof mdl === 'string' && !isHelperModel(mdl)) model = mdl;
    const ts = Date.parse(o.timestamp);
    if (!touch(ts)) continue;
    if (o.type === 'session_meta') continue;
    if (o.type === 'turn_context') { S.cwd ||= p.cwd || null; continue; }
    if (o.type === 'event_msg') {
      if (p.type === 'user_message') { sawUserEvent = true; prompt(p.message, ts); }
      else if (p.type === 'agent_message') {
        const dk = dayKey(new Date(ts));
        A.assistantTurns++; S.msgs++; day(dk).msgs++;
        if (typeof p.message === 'string') scoreReply(A, p.message);
        if (model) (A.models[model] ||= { msgs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 }).msgs++;
      } else if (p.type === 'turn_aborted') A.interrupts++;
      else if (p.type === 'token_count' && p.info?.total_token_usage) {
        // Zaehlerstand ist kumulativ je Sitzung: nur den Zuwachs seit dem letzten Stand verbuchen.
        const t = p.info.total_token_usage;
        const cur = { inp: t.input_tokens || 0, cached: t.cached_input_tokens || 0, out: t.output_tokens || 0 };
        {
          const dIn = Math.max(0, cur.inp - prevTotal.inp), dCached = Math.max(0, cur.cached - prevTotal.cached), dOut = Math.max(0, cur.out - prevTotal.out);
          const tok = dIn + dOut;
          if (tok > 0) {
            const mm = (A.models[model || 'unknown'] ||= { msgs: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0 });
            mm.input += Math.max(0, dIn - dCached); mm.cacheRead += dCached; mm.output += dOut;
            S.tokens += tok; day(dayKey(new Date(ts))).tokens += tok;
          }
        }
        prevTotal = cur;
      }
      continue;
    }
    if (o.type === 'response_item') {
      if (p.type === 'function_call') countTool(p.name, p.namespace, p.arguments);
      else if (p.type === 'custom_tool_call' || p.type === 'local_shell_call') countTool(p.name || 'exec', p.namespace, p.input ?? p.action);
      else if (p.type === 'message' && p.role === 'user') fallbackPrompts.push({ ts, text: textOf(p.content) });
    }
  }
  // Aeltere Codex-Fassungen ohne user_message-Ereignis: getippte Prompts aus den Nachrichten nehmen.
  if (!sawUserEvent) for (const f of fallbackPrompts) prompt(f.text, f.ts);
  if (!S.start || !S.prompts) return;
  for (const k of S.days) day(k).sessions++;
  A.sessions.push({
    project: S.cwd ? path.basename(S.cwd.replace(/[\\/]+$/, '')) : 'codex', cwd: S.cwd, start: S.start, end: S.end,
    activeMin: Math.round(S.activeMs / 60000), prompts: S.prompts, msgs: S.msgs, tokens: S.tokens,
    entry: 'codex', cat: categorize(S.text), weekday: new Date(S.start).getDay(),
  });
}

for (const f of files) {
  try { processFile(f); } catch { /* unlesbare Datei ueberspringen */ }
  parentPort.postMessage({ progress: 1 });
}
parentPort.postMessage({ done: A, minuteMap });
