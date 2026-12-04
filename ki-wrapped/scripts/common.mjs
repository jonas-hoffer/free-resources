// Claude Wrapped: helpers shared by the Claude Code scanner and the claude.ai chat export reader.

export const GAP_CAP_MS = 10 * 60 * 1000; // idle gaps longer than this do not count as active time

// Wortgrenze, die auch Umlaute kennt (\b in JavaScript tut das nicht: "überarbeite" wuerde nie getroffen).
// L = ein Buchstabe beliebiger Sprache. Deutsche Stammformen enden auf L* fuer Beugungen.
const L = '\\p{L}';
export const W = (alt, flags = 'gu') => new RegExp(`(?<![${L}\\p{N}])(?:${alt})(?![${L}\\p{N}])`, flags);

// Use-case "genres", scored from the first prompts of each session or chat.
// Englische Begriffe aus dem Original, ergaenzt um deutsche (Deutsche Fassung).
export const CATEGORIES = [
  ['Building apps & sites', W(`build|app|website|site|landing page|component|frontend|front-end|react|next\\.?js|ui|page|feature|implement|dashboard|game|prototype|mvp|extension|bau${L}*|baue|webseite${L}*|seite|seiten|funktion${L}*|umsetz${L}*|programmier${L}*|spiel|prototyp${L}*|oberfläche${L}*|anwendung${L}*`)],
  ['Fixing bugs', W(`bug|bugs|error|errors|fix|fixing|broken|crash|crashing|failing|fails|doesn'?t work|not working|issue|traceback|exception|stack trace|debug|fehler${L}*|kaputt|geht nicht|funktioniert nicht|klappt nicht|absturz|stürzt${L}*|repari${L}*|behebe${L}*|hängt`)],
  ['Automation & agents', W(`automate|automation|workflow|n8n|zapier|make\\.com|agent|agents|cron|schedule|scheduled|webhook|integration|mcp|pipeline|bot|scrape|scraper|automati${L}*|agenten|ablauf|abläufe|routine${L}*|zeitplan${L}*|anbindung${L}*`)],
  ['Writing & content', W(`write|writing|rewrite|script|post|linkedin|email|copy|blog|article|caption|newsletter|youtube|outline|tweet|thread|hook|title|description|proposal|schreib${L}*|text${L}*|mail${L}*|beitrag${L}*|artikel|skript${L}*|reel${L}*|instagram|tiktok|überschrift${L}*|titel|beschreibung${L}*|entwurf|entwürfe|angebot${L}*|formulier${L}*`)],
  ['Data & analysis', W(`data|analy[sz]e|analysis|csv|spreadsheet|sheet|excel|chart|report|metrics|sql|database|numbers|stats|dashboard|forecast|daten|analys${L}*|auswert${L}*|tabelle${L}*|diagramm${L}*|bericht${L}*|kennzahl${L}*|zahlen|statistik${L}*|datenbank${L}*|prognose${L}*`)],
  ['Research & learning', W(`research|explain|what is|how does|how do|learn|compare|summari[sz]e|understand|teach|why does|find out|recherch${L}*|erklär${L}*|was ist|wie funktioniert|wie geht|lern${L}*|vergleich${L}*|zusammenfass${L}*|versteh${L}*|warum|finde heraus`)],
  ['Design & media', W(`design|logo|thumbnail|image|images|video|animation|animate|color|font|style|brand|branding|figma|render|edit|photo|music|bild${L}*|grafik${L}*|farbe${L}*|schrift${L}*|marke|schnitt|schneid${L}*|foto${L}*|musik|vorschaubild${L}*|folie${L}*`)],
  ['DevOps & setup', W(`deploy|deployment|install|setup|set up|config|configure|server|docker|git|github|vercel|netlify|env|ssh|vps|aws|domain|dns|ci|installier${L}*|einricht${L}*|richte${L}*|konfigur${L}*|hochlad${L}*|lade hoch|live schalten`)],
  ['Refactoring & cleanup', W(`refactor|clean ?up|organi[sz]e|rename|simplify|restructure|reorgani[sz]e|migrate|migration|tidy|aufräum${L}*|räum${L}*|umbenenn${L}*|vereinfach${L}*|umbau${L}*|umstrukturier${L}*|sortier${L}*`)],
  ['Testing & review', W(`test|tests|testing|review|audit|verify|check|qa|lint|coverage|teste${L}*|prüf${L}*|überprüf${L}*|kontrollier${L}*|gegenprob${L}*`)],
];

export function categorize(text) {
  if (!text) return 'Everything else';
  const t = text.toLowerCase();
  let cat = null, best = 0;
  for (const [name, re] of CATEGORIES) { const m = t.match(re); if (m && m.length > best) { best = m.length; cat = name; } }
  return cat || 'Everything else';
}

export const pad = n => (n < 10 ? '0' + n : '' + n);
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const inc = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };

export function wordCount(s) {
  let n = 0, inWord = false;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const ws = c === 32 || c === 10 || c === 9 || c === 13;
    if (!ws && !inWord) { n++; inWord = true; } else if (ws) inWord = false;
  }
  return n;
}

export function newAgg() {
  return {
    files: 0, bytes: 0, subagentFiles: 0,
    models: {},               // model -> { msgs, input, output, cacheRead, cacheWrite }
    tools: {}, skills: {}, slash: {}, mcp: {}, agentTypes: {}, langs: {},
    hours: new Array(24).fill(0), weekdays: new Array(7).fill(0),
    days: {},                 // YYYY-MM-DD -> { prompts, msgs, minutes, tokens, sessions }
    sessions: [],
    prompts: 0, promptWords: 0, slashPrompts: 0,
    please: 0, thanks: 0, sorry: 0, swears: 0, pushback: 0, allCaps: 0, questions: 0, wow: 0,
    interrupts: 0, absolutelyRight: 0, greatQuestion: 0, claudeWords: 0, assistantTurns: 0,
    gitCommits: 0, gitPushes: 0, webSearches: 0, webFetches: 0, subagentsSpawned: 0, todoUpdates: 0,
    linesWritten: 0, filesTouched: 0, words: {}, typos: {},
    entrypoints: {}, versions: {},
    creator: {}, creatorPrompts: 0,          // Creator-Themen je Prompt (Mehrfachtreffer erlaubt)
    browserActions: 0, contentWords: 0, videoNames: {},   // nur Claude Code / Codex: was dabei herauskam
    firstPrompt: null, longestPrompt: null,
  };
}

// Die "Belege" (receipts). Ohne g-Flag, weil .test() mit g den Suchstand zwischen Aufrufen behaelt.
const RX = {
  please: W(`please|pls|plz|bitte|bitteschön|bitte schön`, 'u'),
  thanks: W(`thank you|thanks|thx|ty|appreciate it|danke|dankeschön|vielen dank|danke dir|merci`, 'u'),
  sorry: W(`sorry|my bad|apologies|entschuldigung|tut mir leid|mein fehler|sorri`, 'u'),
  swears: W(`wtf|wth|ffs|fuck\\w*|shit\\w*|damn\\w*|goddamn|ugh+|bruh|scheiße|scheisse|scheiß${L}*|mist|verdammt${L}*|kacke|boah`, 'u'),
  pushback: W(`that'?s wrong|still (?:not|broken|doesn'?t|isn'?t)|not what i (?:asked|wanted)|doesn'?t work|try again|you broke|nope|das stimmt nicht|stimmt nicht|falsch|immer noch nicht|geht immer noch nicht|nicht das,? was ich|versuch es nochmal|nein`, 'u'),
  wow: W(`wow|amazing|incredible|perfect|beautiful|love it|nailed it|awesome|insane|perfekt|mega|geil|krass|super|wunderbar|großartig|genial|sehr gut`, 'u'),
};


// Lieblingswoerter (Deutsche Fassung): Fuellwoerter und Technik-Rauschen zaehlen nicht.
const STOP = new Set(`aber alle allem allen aller alles also auch auf aus bei beim bin bis bist dann damit dann darf das dass dein deine dem den denn der des dich die dies diese diesem diesen dieser dir doch dort durch eine einem einen einer eines etwas euch für gibt habe haben hast hat hatte hier ihr ihre ihm ihn immer ist jetzt kann kannst keine kein mach mache machen mal man mehr mein meine mich mir mit muss nach nicht noch nur oder ohne schon sehr sein seine sich sie sind soll sollen sollte über und uns unter viel vom von vor wann war waren warum was weil wenn wer werden wie wieder will wir wird wo zum zur zwei drei bitte danke okay ganz gerne geht also einfach
about after again also because been before being both could does doing done each even from have here into just like make more most much need only other over please same should some such than that their them then there these they thing this those through very want were what when where which while will with would your yours thanks okay sure yeah
https http www com html json file files folder code line lines true false null`.split(/\s+/).filter(Boolean));
const WORD = /[\p{L}][\p{L}\-]{2,}/gu;
// Haeufige Woerter, deren Buchstabendreher als Tippfehler zaehlen. Bewusst kurz gehalten: nur Woerter,
// deren Anagramme praktisch nie selbst ein echtes Wort sind.
const TYPO_TARGETS = `nicht und auch noch mache machen bitte danke einfach jetzt schon kannst nochmal eigentlich vielleicht natürlich wirklich sollen sollte
  genau richtig gerade wichtig zuerst danach mittlerweile überall please thanks that with just what`.split(/\s+/).filter(Boolean);
const sortLetters = w => [...w].sort().join('');
const TYPO_MAP = new Map(TYPO_TARGETS.map(w => [sortLetters(w), w]));
export function countWords(A, prompt) {
  // Pfade, Adressen und Code-Schnipsel vorher entfernen, sonst gewinnen "users" und "documents".
  const clean = prompt.replace(/`[^`]*`/g, ' ').replace(/\S*[\\/]\S*/g, ' ').replace(/\S+@\S+/g, ' ').toLowerCase();
  const w = (A.words ||= {});
  const ty = (A.typos ||= {});
  for (const m of clean.matchAll(WORD)) {
    const t = m[0].replace(/-+$/, '');
    const target = TYPO_MAP.get(sortLetters(t));
    if (target && target !== t) { const k = t + '>' + target; ty[k] = (ty[k] || 0) + 1; continue; }   // Buchstabendreher
    if (t.length >= 4 && !STOP.has(t)) w[t] = (w[t] || 0) + 1;
  }
}

// Creator-Themen: worum es in einem Prompt ging (nicht, was dabei herauskam). Bewusst eng gefasst,
// damit Entwickler-Prompts nicht mitzaehlen: "Skript" allein ist oft Code und zaehlt nur mit Video-Bezug,
// "Titel" allein ist zu allgemein und fehlt deshalb.
const VIDEOISH = W(`videos?|reels?|shorts|youtube|tiktok|clips?|podcast${L}*`, 'u');
export const CREATOR = [
  ['posts', W(`posts?|captions?|beitr${L}*|linkedin|instagram|tiktok|karussell${L}*|carousel|newsletter${L}*|blog${L}*|tweets?`, 'u')],
  ['video', W(`videos?|reels?|shorts|schnitt|schneid${L}*|cutt${L}*|untertitel${L}*|subtitles?|thumbnails?|vorschaubild${L}*|youtube`, 'u')],
  ['comments', W(`kommentar${L}*|comments?|dms?|direktnachricht${L}*|community`, 'u')],
  ['mails', W(`kooperation${L}*|sponsor${L}*|brand ?deals?|media ?kit|collab${L}*|partnerschaft${L}*|e-?mails?|mails?`, 'u')],
  ['ideas', W(`ideen?|ideas?|brainstorm${L}*|redaktionsplan${L}*|content-?plan${L}*|posting-?plan${L}*|themenliste|content-?kalender|content calendar`, 'u')],
  ['research', W(`recherch${L}*|research|quellen?|studien?|studie|trends?|wettbewerber${L}*|konkurrenz${L}*|competitors?`, 'u')],
  ['scripts', W(`drehbuch${L}*|sprechtext${L}*|voice-?over|talking-?head|teleprompter|video-?skript${L}*|reel-?skript${L}*`, 'u')],
  ['hooks', W(`hooks?|aufhänger|headlines?|überschrift${L}*|videotitel${L}*|clickbait`, 'u')],
];
const SKRIPT = W(`skripte?|skripts|scripts?`, 'u');

export function scoreCreator(A, low) {
  let hit = false;
  const c = (A.creator ||= {});
  for (const [key, re] of CREATOR) {
    if (re.test(low) || (key === 'scripts' && SKRIPT.test(low) && VIDEOISH.test(low))) { c[key] = (c[key] || 0) + 1; hit = true; }
  }
  if (hit) A.creatorPrompts = (A.creatorPrompts || 0) + 1;
}

// Counts one human prompt into the aggregate: words, the receipts, questions, and ALL CAPS.
// Returns the prompt's word count.
export function scorePrompt(A, prompt) {
  const words = wordCount(prompt);
  A.promptWords += words;
  const low = prompt.toLowerCase();
  // Je Zeile: englische Originalbegriffe | deutsche Ergaenzung
  if (RX.please.test(low)) A.please++;
  if (RX.thanks.test(low)) A.thanks++;
  if (RX.sorry.test(low)) A.sorry++;
  if (RX.swears.test(low)) A.swears++;
  if (RX.pushback.test(low)) A.pushback++;
  if (RX.wow.test(low)) A.wow++;
  if (prompt.includes('?')) A.questions++;
  countWords(A, prompt);
  scoreCreator(A, low.slice(0, 4000));   // lange Einfuegungen (Transkripte, Logs) nicht voll werten
  const letters = prompt.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 12 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.75) A.allCaps++;
  return words;
}

// Counts one Claude reply's text: words and the catchphrases.
export function scoreReply(A, text) {
  A.claudeWords += wordCount(text);
  if (/absolutely right|du hast (?:völlig|absolut|vollkommen|komplett|total) recht|sie haben (?:völlig|absolut|vollkommen) recht/i.test(text)) A.absolutelyRight++;
  if (/great question|gute frage|sehr gute frage|tolle frage/i.test(text)) A.greatQuestion++;
}
