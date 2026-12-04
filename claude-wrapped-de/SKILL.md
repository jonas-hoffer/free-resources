---
name: claude-wrapped
description: Use when someone says "claude wrapped", "/claude-wrapped", "mein Claude Wrapped", "mein Jahr mit Claude", "my Claude Wrapped", "my year with Claude", or asks for a Spotify-Wrapped-style recap of how they used Claude or ChatGPT. Reads the local Claude Code history on this computer (sessions, prompts, models, skills, tools, projects, hours), plus a claude.ai or ChatGPT data export if they give one, then builds a Wrapped-style story page with music, a guess-the-number quiz, a personality and a shareable 1080x1920 card. German by default, English with --lang en. Nothing is uploaded.
argument-hint: [Pfad zum claude.ai- oder ChatGPT-Export (.zip)] [--year 2026] [--name Alex] [--lang de|en]
---

# Claude Wrapped (Deutsche Fassung)

Ein Befehl macht aus dem Claude-Verlauf eine Story im Stil von Spotify Wrapped: bis zu 23 Vollbild-Folien mit Musik, danach eine Karte zum Teilen. Alles läuft auf dem eigenen Rechner. Kein API-Schlüssel, keine Installation, kein Upload.

Diese Fassung basiert auf [claude-wrapped von Nate Herk](https://github.com/nateherkai/claude-wrapped) (MIT). Neu sind: deutsche Oberfläche (Englisch per `--lang en`), deutsche Prompts werden richtig erkannt (bitte, danke, Fehler, Beitrag ...), ChatGPT-Exporte werden gelesen, und der Verlaufsschutz wird geprüft.

Quellen:

- **Claude-Code-Sitzungen** auf diesem Rechner (`~/.claude/projects`). Immer gelesen, Hauptquelle. Dazu zählen Terminal und VS-Code-Erweiterung.
- **Ein claude.ai- oder ChatGPT-Export**, nur wenn der Nutzer einen angibt. Das Format wird automatisch erkannt.

Antworte dem Nutzer in seiner Sprache. Ohne andere Angabe ist die Seite deutsch; schreibt der Nutzer englisch, übergib `--lang en`.

## Ablauf

1. Node prüfen (18 oder neuer): `node --version`. Fehlt Node, auf nodejs.org (LTS) verweisen und anhalten.

2. **Verlaufsschutz prüfen, bevor gescannt wird.** Lies `cleanupPeriodDays` aus `~/.claude/settings.json`. Fehlt der Wert oder liegt er unter 366, sag in einem Satz: Claude Code löscht ältere Sitzungen (Standard 30 Tage), deshalb fehlt im Wrapped womöglich ein Teil des Jahres. Biete an, `"cleanupPeriodDays": 400` einzutragen. Nur nach Ja eintragen, die Datei vorher lesen, als JSON gültig lassen und danach prüfen. Verlorenes kommt dadurch nicht zurück, aber ab jetzt bleibt alles.

3. Export klären:
   - Gibt der Nutzer einen Pfad an (`.zip`, entpackter Ordner oder `conversations.json`), mit `--chat` übergeben.
   - Sagt er, er habe den Export heruntergeladen, nennt aber keinen Pfad: die neueste `data-*.zip` (claude.ai) bzw. die neueste ChatGPT-Export-Zip im Downloads-Ordner suchen, Dateinamen nennen und vor der Nutzung bestätigen lassen. Sie enthält private Chats.
   - Sonst ohne `--chat` laufen lassen. Nur nach einem Export fragen, wenn Schritt 4 keinen Claude-Code-Verlauf findet.

4. Wrapped bauen. Weitere Angaben (`--year`, `--name`, `--lang`) durchreichen. Fortschritt geht nach stderr, der Pfad der fertigen Seite nach stdout, danach öffnet sie sich im Browser.

   ```bash
   node "<Skill-Ordner>/scripts/wrapped.mjs" [--chat "<Exportpfad>"] [--lang de|en]
   ```

   - Große Verläufe brauchen ein bis zwei Minuten. Wenn möglich im Hintergrund starten und Bescheid sagen.
   - `--no-open` öffnet keinen Browser, `--out <Ordner>` ändert den Ablageort (Standard `~/claude-wrapped/`), `--year 2025` baut ein früheres Jahr.
   - Kein Verlauf gefunden: Export erklären. **claude.ai/Claude Desktop:** Settings > Privacy > Export data, Link kommt per Mail und gilt 24 Stunden. **ChatGPT:** Einstellungen > Datenkontrollen > Daten exportieren, Link kommt per Mail. Danach mit `--chat` erneut starten.
   - Kann der Export nicht gelesen werden, baut das Skript trotzdem aus den Claude-Code-Daten. Sag, was fehlschlug.

5. Lies die JSON neben der Seite (`claude-wrapped-<Jahr>.json`) und gib einen kurzen Vorgeschmack, ohne die Auflösungen zu verraten: Stunden, Top-Modell, und dass am Ende eine Persönlichkeit wartet. Dann Pfad nennen: Ton an und durchtippen.

6. Steht `coverage.partial` auf true, in einem Satz sagen, ab welchem Tag (`coverage.codeFirstDay`) die Claude-Code-Daten reichen und warum (siehe Schritt 2).

## Inhalt der Story

Titel, erster Prompt des Jahres, aktive Tage als zwölf Mini-Kalender mit längster Serie, Schätzquiz, Stunden mit Claude, Prompts und Wörter (als Romanregal), Top-Modell, Top-Projekte, Chat-App (Chats, Nachrichten, längster Chat; nur mit Export), meistgenutzte Skills, Werkzeugkasten, Einsatz-Genres, Sprachen, die Claude-Uhr, der größte Tag, die Belege (bitte, danke, „Du hast völlig recht“, Esc-Abbrüche), der API-Gegenwert, eine Top-Prozent-Schätzung, die Persönlichkeit (12 Typen plus Vier-Buchstaben-Code) und die Karte zum Teilen.

Folien ohne Daten fallen weg. Ein reiner Chat-Export hat keine Modell-, Skill-, Werkzeug-, Sprach-, Gegenwert- und Top-Prozent-Folien.

Steuerung: rechts tippen vor, links zurück, gedrückt halten pausiert. Pfeiltasten, Leertaste, `p` (Pause), `m` (stumm). URL-Zusätze: `?mute=1`, `?demo=1` (Beispieldaten), `?lang=en` bzw. `?lang=de`.

## Datenschutz

- Gelesen werden `~/.claude/projects/**.jsonl`, `~/.claude/history.jsonl`, `~/.claude/stats-cache.json` (oder `CLAUDE_CONFIG_DIR`) und die angegebene Exportdatei. Nichts verlässt den Rechner. Beim Öffnen lädt die Seite nur Schriften von Google Fonts.
- Die Seite zeigt den ersten Prompt des Jahres, Projektordner-Namen und den Titel des längsten Chats. Die Karte zum Teilen zeigt nichts davon und kann gepostet werden. Vor dem Posten anderer Folien prüfen, ob Prompt-Text oder Projektnamen sichtbar sind.

## Dateien

- `scripts/wrapped.mjs`: durchläuft den Verlauf, scannt in Worker-Threads, führt den Export dazu, rechnet die Werte, schreibt JSON und Seite. Sprache, deutsche Persönlichkeiten und Verlaufsschutz-Hinweis stehen hier.
- `scripts/scan-worker.mjs`: liest Claude-Code-Protokolle (Modelle, Werkzeuge, Skills, Slash-Befehle, MCP, Sprachen, Genres, Belege, aktive Zeit).
- `scripts/chat-export.mjs`: liest claude.ai- und ChatGPT-Exporte (zip, Ordner oder `conversations.json`, auch aufgeteilte `conversations-000.json`) in dieselbe Form.
- `scripts/common.mjs`: gemeinsame Regeln (Genres, Belege, Wortzählung), englische und deutsche Begriffe, Wortgrenzen mit Umlauten.
- `assets/template.html`: Story-Player, Musik und Karte, zweisprachig. Die Daten werden eingebettet, das Ergebnis ist eine einzige HTML-Datei.

## Schätzungen

- Stunden sind Echtzeit, in der Claude arbeitete oder gefragt wurde; Pausen über 10 Minuten zählen nicht. Parallele Sitzungen zählen einmal, die Zeile „Claude hat X Stunden gearbeitet“ zeigt die Summe.
- Der Gegenwert nutzt Anthropics Listenpreise je Modell auf die Claude-Code-Token. Chats zählen nicht mit. Es ist nicht, was ein Abonnent bezahlt hat, und die Folie sagt das.
- Die Top-Prozent-Zahl stammt aus einer Log-Normal-Anpassung an Anthropics veröffentlichte Claude-Code-Zahl (rund 13 $ je aktivem Tag im Schnitt, unter 30 $ für 90 % der Nutzer). Eine Schätzung, die Fußnote sagt das.
- Die Exportformate von claude.ai und ChatGPT sind nicht offiziell dokumentiert. Liest ein echter Export als null Chats, `conversations.json` gegen `chat-export.mjs` prüfen.
