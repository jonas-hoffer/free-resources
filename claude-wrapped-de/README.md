# Claude Wrapped auf Deutsch

Dein Jahr mit Claude, erzählt wie Spotify Wrapped. Tipp in Claude Code `/claude-wrapped` ein, und aus dem Verlauf, der ohnehin auf deinem Rechner liegt, wird eine Story: deine Stunden, dein Top-Modell, deine meistgenutzten Skills, dein größter Tag, die Belege und deine Claude-Persönlichkeit. Mit eigener Musik und einer Karte zum Teilen am Ende.

**Ehrlich gesagt:** Das hier ist nicht von Grund auf von mir. Es ist eine überarbeitete Fassung von [claude-wrapped von Nate Herk](https://github.com/nateherkai/claude-wrapped) (MIT-Lizenz). Die Idee und der Großteil des Codes stammen von ihm. Ich habe es für den deutschsprachigen Raum umgebaut und ein paar Dinge ergänzt. Inoffizielles Fanprojekt, keine Verbindung zu Anthropic, OpenAI oder Spotify.

## Was in dieser Fassung neu ist

- **Deutsch, umschaltbar auf Englisch.** Alle Folien, die Karte, die zwölf Persönlichkeiten, Daten im Format „1. Dezember“, Zahlen mit Tausenderpunkt. Englisch mit `--lang en` oder `?lang=en` an der Adresse.
- **Deutsche Prompts werden erkannt.** Das Original zählt nur „please“ und „thanks“. Wer „bitte“ und „danke“ schreibt, kam dort auf fast null. Jetzt zählen auch bitte, danke, „Du hast völlig recht“, Fehler, Beitrag, Auswertung usw. Die Wortgrenzen kommen mit Umlauten klar.
- **ChatGPT-Export.** Neben dem claude.ai-Export liest das Skript jetzt auch den ChatGPT-Datenexport. Das Format wird automatisch erkannt.
- **Verlaufsschutz.** Claude Code löscht ältere Sitzungen, Standard sind 30 Tage. Der Skill prüft das vor dem Scan, sagt dir, ab wann deine Daten reichen, und bietet an, die Einstellung hochzusetzen.

## Installieren

Du brauchst [Claude Code](https://claude.com/claude-code) und Node 18 oder neuer (`node --version`, sonst [nodejs.org](https://nodejs.org)).

**Am einfachsten:** Claude Code öffnen und das hier einfügen:

```
Installiere den Skill aus dem Ordner claude-wrapped-de von https://github.com/jonas-hoffer/free-resources in meinen Ordner ~/.claude/skills/claude-wrapped
```

**Oder selbst:**

Mac oder Linux:

```bash
git clone --depth 1 https://github.com/jonas-hoffer/free-resources /tmp/free-resources
cp -r /tmp/free-resources/claude-wrapped-de ~/.claude/skills/claude-wrapped
```

Windows (PowerShell):

```powershell
git clone --depth 1 https://github.com/jonas-hoffer/free-resources "$env:TEMP\free-resources"
Copy-Item -Recurse "$env:TEMP\free-resources\claude-wrapped-de" "$env:USERPROFILE\.claude\skills\claude-wrapped"
```

## Starten

Neuen Claude-Code-Chat öffnen und eintippen:

```
/claude-wrapped
```

Claude scannt deinen Verlauf, baut die Seite und öffnet sie im Browser. Ton an und durchtippen. Am Ende eine Farbe wählen und die Karte speichern.

Ohne Claude geht es auch:

```bash
node ~/.claude/skills/claude-wrapped/scripts/wrapped.mjs
```

Optionen: `--year 2025`, `--name Alex`, `--lang en`, `--chat <Export-Zip>`, `--out <Ordner>`, `--no-open`.

Die Seite liegt danach unter `~/claude-wrapped/claude-wrapped-<Jahr>.html`. Eine einzige Datei, jederzeit wieder zu öffnen.

## Chats aus der Claude-App oder aus ChatGPT dazunehmen

Dein Claude-Code-Verlauf liegt auf deinem Rechner, deine App-Chats liegen beim Anbieter. So kommen sie dazu:

- **Claude (claude.ai oder Claude Desktop):** Settings > Privacy > „Export data“. Nicht aus der Handy-App.
- **ChatGPT:** Einstellungen > Datenkontrollen > „Daten exportieren“.

In beiden Fällen kommt ein Download-Link per Mail. Die Zip-Datei gleich herunterladen, der Claude-Link gilt nur 24 Stunden. Dann `/claude-wrapped` starten und Claude sagen, wo die Zip liegt, zum Beispiel „nimm meinen Export unter ~/Downloads/data-2026-12-04.zip“. Entpacken ist nicht nötig. Auch ohne eigene Claude-Code-Sitzungen läuft es dann, aber gestartet wird es aus Claude Code.

Die Exportformate sind nicht offiziell dokumentiert. Liest dein Export als null Chats, gibt das Skript aus, was es gefunden hat. Bitte ein Issue mit dieser Ausgabe öffnen, nicht mit deinen Chats.

## Datenschutz

Alles läuft auf deinem Rechner, nichts wird hochgeladen. Die Seite zeigt deinen ersten Prompt des Jahres, deine Projektordner-Namen und den Titel deines längsten Chats. Die Karte zum Teilen lässt all das weg und kann gepostet werden. Bevor du andere Folien als Screenshot teilst: kurz prüfen, ob Prompt-Text oder Projektnamen zu sehen sind.

## Nächstes Jahr das ganze Jahr?

Trag das in `~/.claude/settings.json` ein:

```json
{ "cleanupPeriodDays": 400 }
```

## Lizenz und Herkunft

MIT, siehe `LICENSE`. Ursprünglicher Code: Copyright (c) 2026 Nate Herk, [github.com/nateherkai/claude-wrapped](https://github.com/nateherkai/claude-wrapped). Deutsche Fassung und Ergänzungen: Jonas Hoffer. Das AIS-Logo des Originals ist eine Marke von AI Automation Society, nicht von der Lizenz gedeckt und deshalb hier entfernt.
