---
name: ki-wrapped
description: Use when someone says "ki wrapped", "/ki-wrapped", "claude wrapped", "chatgpt wrapped", "mein Claude Wrapped", "mein ChatGPT Wrapped", "mein Jahr mit Claude/ChatGPT", "my year with Claude/ChatGPT", or asks for a Spotify-Wrapped-style recap of how they used Claude or ChatGPT. Claude edition reads the local Claude Code history (plus a claude.ai export if given); ChatGPT edition reads the local Codex history (plus a ChatGPT export if given). Builds a Wrapped-style story page with music, a quiz, a personality and a shareable 1080x1920 card. German by default, English with --lang en. Nothing is uploaded.
argument-hint: [--brand claude|chatgpt] [Pfad zum claude.ai- oder ChatGPT-Export (.zip)] [--year 2026] [--name Alex] [--lang de|en]
---

# KI Wrapped: Claude Wrapped und ChatGPT Wrapped (Deutsche Fassung)

Ein Befehl macht aus dem eigenen KI-Verlauf eine Story im Stil von Spotify Wrapped: bis zu 23 Vollbild-Folien mit Musik, danach eine Karte zum Teilen. Alles läuft auf dem eigenen Rechner. Kein API-Schlüssel, keine Installation, kein Upload.

Basiert auf [claude-wrapped von Nate Herk](https://github.com/nateherkai/claude-wrapped) (MIT). Neu in dieser Fassung: ChatGPT-Variante (Codex plus ChatGPT-Export), deutsche Oberfläche (Englisch per `--lang en`), deutsche Prompts werden erkannt, claude.ai- und ChatGPT-Exporte, Verlaufsschutz.

## Welche Fassung?

| Fassung | Quelle auf dem Rechner | Optionaler Export | Aufruf |
|---|---|---|---|
| Claude Wrapped | Claude Code: `~/.claude/projects` (Terminal, VS Code, Claude Desktop Code) | claude.ai-Export | `--brand claude` |
| ChatGPT Wrapped | Codex: `~/.codex/sessions` (CLI, IDE, Desktop) | ChatGPT-Export | `--brand chatgpt` |

Läuft dieser Skill in **Codex**, nimm `--brand chatgpt`. Läuft er in **Claude Code**, nimm `--brand claude`, außer der Nutzer will ausdrücklich sein ChatGPT Wrapped. Ohne Angabe wählt das Skript Claude, es sei denn, es gibt nur Codex-Verlauf.

Antworte dem Nutzer in seiner Sprache. Ohne andere Angabe ist die Seite deutsch; schreibt der Nutzer englisch, übergib `--lang en`.

## Ablauf

1. Node prüfen (18 oder neuer): `node --version`. Fehlt Node, auf nodejs.org (LTS) verweisen und anhalten.

2. **Nur Claude-Fassung: Verlaufsschutz prüfen, bevor gescannt wird.** Lies `cleanupPeriodDays` aus `~/.claude/settings.json`. Fehlt der Wert oder liegt er unter 366, sag in einem Satz: Claude Code löscht ältere Sitzungen (Standard 30 Tage), deshalb fehlt im Wrapped womöglich ein Teil des Jahres. Biete an, `"cleanupPeriodDays": 400` einzutragen. Nur nach Ja eintragen, die Datei vorher lesen, als JSON gültig lassen und danach prüfen. Verlorenes kommt dadurch nicht zurück, aber ab jetzt bleibt alles.

3. Export klären:
   - Gibt der Nutzer einen Pfad an (`.zip`, entpackter Ordner oder `conversations.json`), mit `--chat` übergeben. Das Format (claude.ai oder ChatGPT) wird automatisch erkannt.
   - Sagt er, er habe den Export heruntergeladen, nennt aber keinen Pfad: im Downloads-Ordner die neueste passende Zip suchen (claude.ai: `data-*.zip`; ChatGPT: Zip mit `conversations.json`), Dateinamen nennen und vor der Nutzung bestätigen lassen. Sie enthält private Chats.
   - Sonst ohne `--chat` laufen lassen. Nur nach einem Export fragen, wenn Schritt 4 keinen lokalen Verlauf findet.

4. Wrapped bauen. Weitere Angaben (`--year`, `--name`, `--lang`) durchreichen. Fortschritt geht nach stderr, der Pfad der fertigen Seite nach stdout, danach öffnet sie sich im Browser.

   ```bash
   node "<Skill-Ordner>/scripts/wrapped.mjs" --brand claude|chatgpt [--chat "<Exportpfad>"] [--lang de|en]
   ```

   - Große Verläufe brauchen ein bis zwei Minuten. Wenn möglich im Hintergrund starten und Bescheid sagen.
   - `--outro "Überschrift|Text"` fügt vor der Karte eine eigene Schlussfolie ein (nur auf Wunsch des Nutzers).
   - `--no-open` öffnet keinen Browser, `--out <Ordner>` ändert den Ablageort (Standard `~/ki-wrapped/`), `--year 2025` baut ein früheres Jahr.
   - Kein Verlauf gefunden: Export erklären. **claude.ai/Claude Desktop:** Settings > Privacy > Export data, Link kommt per Mail und gilt 24 Stunden. **ChatGPT:** Einstellungen > Datenkontrollen > Daten exportieren, Link kommt per Mail. Danach mit `--chat` erneut starten.
   - Kann der Export nicht gelesen werden, baut das Skript trotzdem aus dem lokalen Verlauf. Sag, was fehlschlug.

5. Lies die JSON neben der Seite (`<marke>-wrapped-<Jahr>.json`) und gib einen kurzen Vorgeschmack, ohne die Auflösungen zu verraten: Stunden, Top-Modell, und dass am Ende eine Persönlichkeit wartet. Dann Pfad nennen: Ton an und durchtippen.

6. Claude-Fassung: Steht `coverage.partial` auf true, in einem Satz sagen, ab welchem Tag (`coverage.codeFirstDay`) die Claude-Code-Daten reichen und warum (siehe Schritt 2).

7. **Für mehr Präzision: App-Chats anbieten.** Lief der Bau ohne `--chat`, erkläre zum Schluss in drei kurzen Schritten, wie die App-Chats dazukommen, und dass die Seite dann auch Chats, Nachrichten und den längsten Chat zeigt und die Zahlen über das ganze Jahr gehen:
   - Claude: claude.ai oder Claude Desktop > Settings > Privacy > Export data. Download-Link kommt per Mail und gilt 24 Stunden. Zip in Downloads lassen.
   - ChatGPT: Einstellungen > Datenkontrollen > Daten exportieren. Download-Link kommt per Mail. Zip in Downloads lassen.
   - Dann denselben Prompt noch einmal einfügen; der Export wird im Downloads-Ordner gefunden, und vor der Nutzung wird gefragt.

   Ohne Export zeigt auch das Cover einen kurzen Hinweis, dass die App-Chats fehlen. Mit Export verschwindet er von selbst.

## Inhalt der Story

Titel, erster Prompt des Jahres, aktive Tage als zwölf Mini-Kalender mit längster Serie, Schätzquiz, Stunden, Prompts und Wörter, Top-Modell, Top-Projekte, Chat-App (nur mit Export), meistgenutzte Skills (Claude), Werkzeugkasten, Einsatz-Genres, Creator-Jahr (Content-Themen je Prompt und was dabei herauskam, nur bei genug Content-Prompts), Sprachen, die Uhr, der größte Tag, die Belege (bitte, danke, „Du hast völlig recht“, Abbrüche), die Persönlichkeit (12 Typen plus Vier-Buchstaben-Code) und die Karte zum Teilen. Nur Claude: API-Gegenwert und Top-Prozent-Schätzung (für OpenAI-Modelle gibt es keine verlässliche Vergleichsbasis, deshalb fallen diese Folien in der ChatGPT-Fassung weg).

Folien ohne Daten fallen weg. Steuerung: rechts tippen vor, links zurück, gedrückt halten pausiert. Pfeiltasten, Leertaste, `p` (Pause), `m` (stumm). URL-Zusätze: `?mute=1`, `?demo=1`, `?lang=en`, `?brand=chatgpt`.

## Datenschutz

- Gelesen werden nur der lokale Verlauf (`~/.claude` bzw. `~/.codex`, oder `CLAUDE_CONFIG_DIR` / `CODEX_HOME`) und die angegebene Exportdatei. Nichts verlässt den Rechner. Beim Öffnen lädt die Seite nur Schriften von Google Fonts.
- Codex-Sitzungen, die Codex aus anderen Werkzeugen importiert hat (`external_agent_session_imports.json`), und Hilfs-Unteragenten werden nicht mitgezählt.
- Die Seite zeigt den ersten Prompt des Jahres, Projektordner-Namen und den Titel des längsten Chats. Die Karte zum Teilen zeigt nichts davon und kann gepostet werden. Vor dem Posten anderer Folien prüfen, ob Prompt-Text oder Projektnamen sichtbar sind.

## Dateien

- `scripts/wrapped.mjs`: findet den Verlauf, scannt in Worker-Threads, führt den Export dazu, rechnet die Werte, schreibt JSON und Seite. Marke, Sprache, deutsche Persönlichkeiten, Verlaufsschutz.
- `scripts/scan-worker.mjs`: liest Claude-Code-Protokolle.
- `scripts/scan-codex.mjs`: liest Codex-Protokolle in dieselbe Form (Format nicht offiziell dokumentiert; gelesen werden nur beobachtete Felder).
- `scripts/chat-export.mjs`: liest claude.ai- und ChatGPT-Exporte (zip, Ordner oder `conversations.json`, auch aufgeteilte `conversations-000.json`).
- `scripts/common.mjs`: gemeinsame Regeln (Genres, Belege, Wortzählung), englische und deutsche Begriffe, Wortgrenzen mit Umlauten.
- `assets/template.html`: Story-Player, Musik und Karte, zweisprachig, beide Marken.

## Schätzungen

- Stunden sind Echtzeit, in der die KI arbeitete oder gefragt wurde; Pausen über 10 Minuten zählen nicht. Parallele Sitzungen zählen einmal.
- Claude-Gegenwert: Anthropics Listenpreise je Modell auf die Claude-Code-Token. Nicht, was ein Abonnent bezahlt hat; die Folie sagt das.
- Top-Prozent (nur Claude): Log-Normal-Anpassung an Anthropics veröffentlichte Claude-Code-Zahl (rund 13 $ je aktivem Tag im Schnitt, unter 30 $ für 90 % der Nutzer). Eine Schätzung, die Fußnote sagt das.
- Creator-Themen: Stichwörter je Prompt, ein Prompt kann bei mehreren Themen zählen. Gezählt wird, worum es ging, nicht was entstand. Videos: eindeutige Zieldateien aus ffmpeg- und Render-Befehlen, ohne Test- und Zwischendateien, deshalb nur ungefähr.
- Export- und Codex-Formate sind nicht offiziell dokumentiert. Liest ein echter Export als null Chats, `conversations.json` gegen `chat-export.mjs` prüfen.
