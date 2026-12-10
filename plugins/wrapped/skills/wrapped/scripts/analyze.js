#!/usr/bin/env node
// Claude Wrapped analyzer. Reads the local Claude Code data folder and writes a stats JSON.
// Usage: node analyze.js <out.json> [year] [claudeDir]
// Reads only; never writes inside the Claude folder. Nothing leaves the machine.
const fs = require('fs'), path = require('path'), os = require('os'), readline = require('readline');
const outFile = process.argv[2];
const YEAR = +(process.argv[3] || new Date().getFullYear());
const root = process.argv[4] || process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
if (!outFile) { console.error('usage: node analyze.js <out.json> [year] [claudeDir]'); process.exit(2); }
if (!fs.existsSync(root)) { console.error('Claude folder not found: ' + root); process.exit(1); }

const pad = n => String(n).padStart(2, '0');
const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
const top = (o, n = 25) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
const out = { year: YEAR, generated: new Date().toISOString() };

// Commands that ship with Claude Code; everything else typed with a slash counts as a skill.
const BUILTIN = new Set(('add-dir agents bashes bug clear compact config context cost doctor effort exit export fast feedback help hooks ide init ' +
  'install-github-app install-slack-app login logout mcp memory model output-style permissions plugin pr-comments privacy-settings quit ' +
  'rate-limit-options release-notes reload-plugins remote-control resume rewind sandbox security-review status statusline terminal-setup ' +
  'todo todos upgrade usage vim auto-mode-setup workflows tasks loop schedule code-review simplify ship steward run btw copy color rename theme voice-mode').split(' '));
const STOP = new Set(('the a an to of in on for and or is it this that i we you be with as at by from are was can do if so not but my me our us have has ' +
  'what how will would should there then them they their its').split(' '));
const GENRES = {
  'Build': /\b(implement|create|add|build|generate|scaffold|write)\b/,
  'Debug': /\b(error|fail|failing|bug|fix|broken|exception|issue|not working|why)\b/,
  'Review and verify': /\b(review|verify|check|validate|confirm|audit)\b/,
  'Plan': /\b(plan|approach|option|recommend|design|strategy|should we|proposal)\b/,
  'Research': /\b(investigate|research|find out|look into|analy[sz]e|compare|root cause)\b/,
  'Messages and meetings': /\b(message|slack|email|draft|reply|meeting|notes|announce)\b/,
  'Test': /\b(test|tests|testing|playwright|qa)\b/,
};
const LANG = { '.md': 'Markdown', '.cs': 'C#', '.ps1': 'PowerShell', '.psm1': 'PowerShell', '.py': 'Python', '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript',
  '.ts': 'TypeScript', '.tsx': 'TypeScript', '.html': 'HTML', '.css': 'CSS', '.scss': 'CSS', '.yml': 'YAML', '.yaml': 'YAML', '.json': 'JSON', '.sql': 'SQL', '.sh': 'Shell',
  '.go': 'Go', '.rs': 'Rust', '.java': 'Java', '.kt': 'Kotlin', '.rb': 'Ruby', '.php': 'PHP', '.swift': 'Swift', '.c': 'C', '.h': 'C', '.cpp': 'C++', '.hpp': 'C++',
  '.cshtml': 'Razor', '.razor': 'Razor', '.vue': 'Vue', '.svelte': 'Svelte', '.tf': 'Terraform', '.bicep': 'Bicep', '.xml': 'XML', '.toml': 'TOML', '.ipynb': 'Notebooks',
  '.r': 'R', '.dart': 'Dart', '.lua': 'Lua', '.ex': 'Elixir', '.scala': 'Scala' };

// ---------- prompt history (covers the whole year) ----------
let H = [];
try {
  H = fs.readFileSync(path.join(root, 'history.jsonl'), 'utf8').split('\n').filter(Boolean)
    .map(l => { try { return JSON.parse(l); } catch { return null; } })
    .filter(o => o && o.timestamp && new Date(o.timestamp).getFullYear() === YEAR)
    .sort((a, b) => a.timestamp - b.timestamp);
} catch { /* no history file */ }
const h = { hour: Array(24).fill(0), dow: Array(7).fill(0), month: Array(12).fill(0), day: {}, slash: {}, sessions: {}, projects: {} };
const lens = [], first = {}, grams = {}, genres = {}, natural = [];
let please = 0, thanks = 0, corrections = 0, spanish = 0, questions = 0, pasted = 0, approvals = 0;
for (const o of H) {
  const d = new Date(o.timestamp);
  const raw = (o.display || '').trim();
  h.hour[d.getHours()]++; h.dow[d.getDay()]++; h.month[d.getMonth()]++; inc(h.day, dkey(d));
  if (o.sessionId) inc(h.sessions, o.sessionId);
  if (o.project) inc(h.projects, o.project);
  const hasPaste = /\[Pasted text[^\]]*\]|\[Image[^\]]*\]/.test(raw) || (o.pastedContents && Object.keys(o.pastedContents).length > 0);
  if (hasPaste) pasted++;
  if (raw.startsWith('/')) { inc(h.slash, raw.split(/\s+/)[0].toLowerCase()); continue; }
  const t = raw.replace(/\[Pasted text[^\]]*\]|\[Image[^\]]*\]/g, ' ').trim();
  if (!t || raw.startsWith('!')) continue;
  natural.push({ date: dkey(d), text: t.slice(0, 160) });
  lens.push(t.split(/\s+/).length);
  const low = t.toLowerCase();
  if (/\bplease\b|\bpor favor\b|\bpls\b/.test(low)) please++;
  if (/\bthanks\b|\bthank you\b|\bgracias\b|\bthx\b/.test(low)) thanks++;
  if (/^(no[,. ]|nope|not that|that's not|thats not|actually|wait|hmm|stop)/.test(low)) corrections++;
  if (/^(yes|yep|yeah|approved|ok|okay|go with|proceed|continue|do it|go ahead|sounds good|lgtm)\b/.test(low)) approvals++;
  if (/[¿¡ñ]|\b(que|para|pero|como|esto|esta|tengo|quiero|puedes|hacer|necesito)\b/.test(low)) spanish++;
  if (t.includes('?')) questions++;
  for (const g in GENRES) if (GENRES[g].test(low)) inc(genres, g);
  const w = low.replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);
  for (const n of [1, 2, 3]) if (w.length >= n) inc(first, w.slice(0, n).join(' '));
  for (let i = 0; i < w.length; i++) for (const n of [2, 3, 4]) if (i + n <= w.length) inc(grams, w.slice(i, i + n).join(' '));
}
lens.sort((a, b) => a - b);

// ---------- stats cache (older daily activity, kept after transcripts are cleaned up) ----------
const cacheModels = [];
const dayAll = { ...h.day }; // positive = prompt count; -1 = active, count not kept
try {
  const sc = JSON.parse(fs.readFileSync(path.join(root, 'stats-cache.json'), 'utf8'));
  for (const d of sc.dailyActivity || []) if (d.date && d.date.startsWith(String(YEAR)) && !dayAll[d.date]) dayAll[d.date] = -1;
  for (const m of Object.keys(sc.modelUsage || {})) cacheModels.push(m);
} catch { /* optional */ }

// ---------- transcripts (usually only the most recent weeks) ----------
function walk(dir, acc = []) {
  let list = []; try { list = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of list) { const p = path.join(dir, e.name); if (e.isDirectory()) walk(p, acc); else if (e.name.endsWith('.jsonl')) acc.push(p); }
  return acc;
}
const files = walk(path.join(root, 'projects'));
const T = { tools: {}, mcp: {}, models: {}, lang: {}, cmds: {}, day: {}, outTok: 0, userMsgs: 0, toolCalls: 0, agentCalls: 0, subagentRuns: 0, linesWritten: 0, errors: 0, interrupts: 0, sessions: [], minTs: null, maxTs: null };

const seenRow = new Set(), seenTool = new Set(), msgTok = new Map();
(async () => {
  for (const f of files) {
    const isSub = /[\\/]subagents[\\/]/.test(f);
    const ts = []; let turns = 0, tools = 0, counted = false;
    const rl = readline.createInterface({ input: fs.createReadStream(f), crlfDelay: Infinity });
    for await (const line of rl) {
      if (!line) continue;
      if (!line.includes('"type":"assistant"') && !line.includes('"type":"user"')) continue;
      let o; try { o = JSON.parse(line); } catch { continue; }
      if (o.type !== 'assistant' && o.type !== 'user') continue;
      const t = o.timestamp ? Date.parse(o.timestamp) : null;
      if (!t || new Date(t).getFullYear() !== YEAR) continue;
      if (o.uuid) { if (seenRow.has(o.uuid)) continue; seenRow.add(o.uuid); }
      ts.push(t); if (!T.minTs || t < T.minTs) T.minTs = t; if (!T.maxTs || t > T.maxTs) T.maxTs = t;
      if (isSub && !counted) { T.subagentRuns++; counted = true; }
      const m = o.message || {}; const c = Array.isArray(m.content) ? m.content : [];
      if (o.type === 'user') {
        if (c.some(x => x.type === 'tool_result' && x.is_error)) T.errors++;
        if (!c.some(x => x.type === 'tool_result') && !o.isMeta && !o.isSidechain && !isSub) {
          T.userMsgs++; turns++; inc(T.day, dkey(new Date(t)));
          const txt = typeof m.content === 'string' ? m.content : c.map(x => x.text || '').join('');
          if (/Request interrupted by user/.test(txt)) T.interrupts++;
        }
        continue;
      }
      if (m.model && !m.model.startsWith('<')) inc(T.models, m.model);
      const ot = (m.usage && m.usage.output_tokens) || 0; // streamed rows repeat the same message: keep the largest figure once
      if (m.id) { const prev = msgTok.get(m.id) || 0; if (ot > prev) { T.outTok += ot - prev; msgTok.set(m.id, ot); } } else T.outTok += ot;
      for (const x of c) {
        if (x.type !== 'tool_use') continue;
        if (x.id) { if (seenTool.has(x.id)) continue; seenTool.add(x.id); }
        T.toolCalls++; tools++;
        const n = x.name || '?', inp = x.input || {};
        if (n.startsWith('mcp__')) inc(T.mcp, n.split('__')[1]); else inc(T.tools, n);
        if (n === 'Agent' || n === 'Task') T.agentCalls++;
        if ((n === 'Edit' || n === 'Write' || n === 'Read' || n === 'NotebookEdit') && typeof inp.file_path === 'string') { const L = LANG[path.extname(inp.file_path).toLowerCase()]; if (L) inc(T.lang, L); }
        if (n === 'Write' && typeof inp.content === 'string') T.linesWritten += inp.content.split('\n').length;
        if (n === 'Edit' && typeof inp.new_string === 'string') T.linesWritten += inp.new_string.split('\n').length;
        if ((n === 'Bash' || n === 'PowerShell') && typeof inp.command === 'string') { const cmd = inp.command.trim().split(/[\s|;&]+/)[0]; if (/^[a-zA-Z][\w.-]{0,20}$/.test(cmd)) inc(T.cmds, cmd); }
      }
    }
    if (ts.length && !isSub) {
      ts.sort((a, b) => a - b); let active = 0;
      for (let i = 1; i < ts.length; i++) { const g = ts[i] - ts[i - 1]; if (g < 5 * 60e3) active += g; }
      T.sessions.push({ start: ts[0], end: ts[ts.length - 1], active, turns, tools });
    }
  }

  // ---------- derived: days, streaks ----------
  // Transcript rows include automated turns, so they only stand in for activity when there is no prompt history at all.
  if (!H.length) for (const k of Object.keys(T.day)) if (!dayAll[k]) dayAll[k] = -1;
  const days = Object.keys(dayAll).sort();
  let wb = 0, wc = 0, wp = null, ws = null, bs = null, be = null; // working-day streak (weekends do not break it)
  for (const k of days) {
    const d = new Date(k + 'T12:00'); if (d.getDay() === 0 || d.getDay() === 6) continue;
    if (wp) { const g = Math.round((d - wp) / 864e5); if (g === 1 || (g === 3 && d.getDay() === 1)) wc++; else { wc = 1; ws = k; } } else { wc = 1; ws = k; }
    if (wc > wb) { wb = wc; bs = ws; be = k; } wp = d;
  }
  let cb = 0, cc = 0, cp = null; // calendar-day streak
  for (const k of days) { const d = new Date(k + 'T12:00'); cc = cp && Math.round((d - cp) / 864e5) === 1 ? cc + 1 : 1; cb = Math.max(cb, cc); cp = d; }

  const slash = top(h.slash, 60).map(([name, count]) => ({ name, count, builtin: BUILTIN.has(name.slice(1)) }));
  const S = T.sessions;
  const fmtS = s => s && ({ date: dkey(new Date(s.start)), weekday: new Date(s.start).getDay(), startHour: new Date(s.start).getHours(), activeHours: +(s.active / 36e5).toFixed(1), activeMinutes: Math.max(1, Math.round(s.active / 6e4)), spanDays: Math.round((s.end - s.start) / 864e5), turns: s.turns, tools: s.tools });
  const longest = [...S].sort((a, b) => b.active - a.active)[0];
  const fastest = S.filter(s => s.turns >= 1 && s.turns <= 2 && s.tools >= 3).sort((a, b) => a.active - b.active)[0];

  out.history = {
    prompts: H.length, typed: natural.length,
    firstDate: H.length ? dkey(new Date(H[0].timestamp)) : null, lastDate: H.length ? dkey(new Date(H[H.length - 1].timestamp)) : null,
    promptDays: Object.keys(h.day).length, sessions: Object.keys(h.sessions).length, folders: Object.keys(h.projects).length,
    hour: h.hour, dow: h.dow, month: h.month, busiestDays: top(h.day, 3),
    slash, slashTotal: Object.values(h.slash).reduce((a, b) => a + b, 0),
    lenMedian: lens[lens.length >> 1] || 0, lenMax: lens[lens.length - 1] || 0, shortPct: lens.length ? Math.round(lens.filter(x => x <= 5).length / lens.length * 100) : 0,
    please, thanks, corrections, approvals, spanish, questions, pasted,
    genres: top(genres, 10),
    // Raw material for the copywriter. These can contain project or people names: curate before using.
    openers: top(first, 40),
    phrases: Object.entries(grams).filter(([k, v]) => v >= Math.max(5, natural.length / 400) && k.split(' ').some(x => !STOP.has(x))).sort((a, b) => b[1] - a[1]).slice(0, 100),
    firstPrompts: natural.slice(0, 15), latestPrompts: natural.slice(-15),
  };
  out.days = dayAll;
  out.activeDays = days.length;
  out.streak = { workingDays: wb, start: bs, end: be, calendarDays: cb };
  out.transcripts = S.length ? {
    from: dkey(new Date(T.minTs)), to: dkey(new Date(T.maxTs)), sessions: S.length,
    promptsInWindow: H.filter(o => o.timestamp >= T.minTs).length, activeHours: Math.round(S.reduce((a, s) => a + s.active, 0) / 36e5), userMsgs: T.userMsgs, toolCalls: T.toolCalls, outputTokens: T.outTok,
    linesWritten: T.linesWritten, toolErrors: T.errors, interrupts: T.interrupts, subagentRuns: T.subagentRuns, agentCalls: T.agentCalls,
    tools: top(T.tools, 12), connectors: top(T.mcp, 12), languages: top(T.lang, 10), commands: top(T.cmds, 5),
    longest: fmtS(longest), fastest: fmtS(fastest),
  } : null;
  out.models = [...new Set([...cacheModels, ...Object.keys(T.models)])];
  out.modelTurns = top(T.models, 10);

  // ---------- what the person built ----------
  let memories = 0;
  try { for (const p of fs.readdirSync(path.join(root, 'projects'))) { const md = path.join(root, 'projects', p, 'memory'); if (fs.existsSync(md)) memories += fs.readdirSync(md).filter(f => f.endsWith('.md') && f !== 'MEMORY.md').length; } } catch {}
  const skills = [];
  try {
    for (const e of fs.readdirSync(path.join(root, 'skills'), { withFileTypes: true })) {
      if (!e.isDirectory() || e.name.startsWith('_') || e.name === 'wrapped') continue;
      const dir = path.join(root, 'skills', e.name); const f = fs.readdirSync(dir).find(x => x.toLowerCase() === 'skill.md'); if (!f) continue;
      const st = fs.statSync(path.join(dir, f));
      skills.push({ name: e.name, born: dkey(st.birthtime), lines: fs.readFileSync(path.join(dir, f), 'utf8').split('\n').length });
    }
  } catch {}
  let agents = 0; try { agents = fs.readdirSync(path.join(root, 'agents')).filter(f => f.endsWith('.md')).length; } catch {}
  out.built = { skills: skills.length, skillLines: skills.reduce((a, b) => a + b.lines, 0), biggestSkillLines: Math.max(0, ...skills.map(s => s.lines)), firstSkillDate: skills.map(s => s.born).sort()[0] || null, agents, memories };

  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  console.log(`Wrote ${outFile}: ${H.length} prompts, ${days.length} active days, ${S.length} sessions with transcripts (${files.length} files read).`);
})();
