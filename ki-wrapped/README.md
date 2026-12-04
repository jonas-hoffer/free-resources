# KI Wrapped: Claude Wrapped und ChatGPT Wrapped auf Deutsch

Dein Jahr mit Claude oder ChatGPT, erzählt wie Spotify Wrapped. Aus dem Verlauf, der ohnehin auf deinem Rechner liegt, wird eine Story: deine Stunden, dein Top-Modell, dein größter Tag, wie oft du bitte und danke gesagt hast, und deine KI-Persönlichkeit. Mit eigener Musik und einer Karte zum Teilen am Ende.

![Fünf Folien aus einem Claude Wrapped](assets/vorschau.jpg)

**Ehrlich gesagt:** Das hier ist nicht von Grund auf von mir. Es ist eine überarbeitete Fassung von [claude-wrapped von Nate Herk](https://github.com/nateherkai/claude-wrapped) (MIT-Lizenz). Idee und Großteil des Codes stammen von ihm. Ich habe es für den deutschsprachigen Raum umgebaut, eine ChatGPT-Fassung ergänzt und ein paar Dinge verbessert. Inoffizielles Fanprojekt, keine Verbindung zu Anthropic, OpenAI oder Spotify.

## Schnellstart: Prompt kopieren, einfügen, fertig

Klick rechts oben im Kasten auf das Kopier-Symbol und füg den Text ein.

**Claude Wrapped**: in **Claude Code** einfügen (Terminal, VS Code oder der Code-Bereich von Claude Desktop):

```
Hol dir https://github.com/jonas-hoffer/free-resources (git clone --depth 1 in einen temporären Ordner) und führe darin "node ki-wrapped/scripts/wrapped.mjs --brand claude" aus. Prüf vorher, ob in ~/.claude/settings.json "cleanupPeriodDays" auf mindestens 400 steht, und biete mir sonst an, es einzutragen. Liegt in meinem Downloads-Ordner ein Claude-Datenexport (data-*.zip), frag mich, ob er mit --chat dazu soll. Zeig mir am Ende die fertige Seite und erklär mir in drei Schritten, wie ich meine App-Chats per Export dazunehme, falls noch keiner dabei war.
```

**ChatGPT Wrapped**: in **Codex** einfügen (CLI, IDE-Erweiterung oder Codex-App):

```
Hol dir https://github.com/jonas-hoffer/free-resources (git clone --depth 1 in einen temporären Ordner) und führe darin "node ki-wrapped/scripts/wrapped.mjs --brand chatgpt" aus. Liegt in meinem Downloads-Ordner ein ChatGPT-Datenexport (Zip mit conversations.json), frag mich, ob er mit --chat dazu soll. Zeig mir am Ende die fertige Seite und erklär mir in drei Schritten, wie ich meine App-Chats per Export dazunehme, falls noch keiner dabei war.
```

Du brauchst nur [Node](https://nodejs.org) 18 oder neuer. Fehlt es, sagt dir Claude bzw. Codex Bescheid.

**Warum nicht direkt in der Claude-App oder in ChatGPT?** Der Chat im Browser kommt nicht an deine Festplatte. Claude Code und Codex schon. Deine App-Chats kommen über den Export dazu (siehe unten).

## Was in dieser Fassung neu ist

- **Eigener Look.** Neue Farbwelt (Nachtblau, Gold, Koralle, Papier) und neue Schriften. Man sieht auf den ersten Blick, welche Fassung es ist.
- **Dein Lieblings-Tippfehler.** Erkennt Buchstabendreher bei häufigen Wörtern („nciht“ statt „nicht“, „udn“ statt „und“) und zählt sie. Kommt auch auf die Karte zum Teilen.
- **Dein Wortschatz.** Die Wörter, die du der KI am häufigsten schreibst, und dein längster Prompt in Buchseiten.
- **In Arbeitstagen.** Wie viele 8-Stunden-Tage die KI für dich gearbeitet hat.
- **Wochenrhythmus und Nachtschicht.** Deine Woche als Balken, Prompts nach 22 Uhr, dein spätester Prompt, der Wochenend-Anteil.
- **Dein Creator-Jahr.** Für alle, die mit der KI Content machen: Worum ging es in deinen Prompts, also Posts, Video, Kommentare, Mails, Ideen, Recherche, Skripte und Hooks? Welche Aufgabe gibst du am häufigsten ab? Funktioniert auch mit den Chats aus der App. Wer Claude Code oder Codex nutzt, sieht zusätzlich, was dabei herauskam: Wörter für Posts und Skripte, exportierte Videos (ungefähr) und Klicks im Browser. Die Folien erscheinen nur, wenn mindestens 25 Prompts und ein Zehntel deiner Prompts von Content handeln.
- **Eigene Schlussfolie.** `--outro "Überschrift|Text"` hängt vor der Karte eine eigene Folie an, etwa für einen Hinweis auf dein Angebot.
- **ChatGPT Wrapped.** Liest den Codex-Verlauf (`~/.codex`) und den ChatGPT-Datenexport. Eigene Farbe, überall ChatGPT statt Claude. Sitzungen, die Codex aus Claude Code importiert hat, werden nicht doppelt gezählt.
- **Deutsch, umschaltbar auf Englisch.** Alle Folien, die Karte, die zwölf Persönlichkeiten, Daten im Format „1. Dezember“, Zahlen mit Tausenderpunkt. Englisch mit `--lang en`.
- **Deutsche Prompts werden erkannt.** Das Original zählt nur „please“ und „thanks“. Wer „bitte“ und „danke“ schreibt, kam dort auf fast null. Jetzt zählen auch bitte, danke, „Du hast völlig recht“, Fehler, Beitrag, Auswertung usw.
- **Chats aus der App.** Claude-Export und ChatGPT-Export werden gelesen, das Format wird automatisch erkannt.
- **Verlaufsschutz.** Claude Code löscht ältere Sitzungen, Standard sind 30 Tage. Der Skill prüft das und bietet an, die Einstellung hochzusetzen.

## Als Skill installieren (statt Schnellstart)

Dann reicht künftig `/ki-wrapped`.

```
Installiere den Skill aus dem Ordner ki-wrapped von https://github.com/jonas-hoffer/free-resources in meinen Skills-Ordner (Claude Code: ~/.claude/skills/ki-wrapped, Codex: ~/.codex/skills/ki-wrapped)
```

Von Hand (Mac/Linux, für Codex `~/.codex/skills` statt `~/.claude/skills`):

```bash
git clone --depth 1 https://github.com/jonas-hoffer/free-resources /tmp/free-resources
cp -r /tmp/free-resources/ki-wrapped ~/.claude/skills/ki-wrapped
```

Windows (PowerShell):

```powershell
git clone --depth 1 https://github.com/jonas-hoffer/free-resources "$env:TEMP\free-resources"
Copy-Item -Recurse "$env:TEMP\free-resources\ki-wrapped" "$env:USERPROFILE\.claude\skills\ki-wrapped"
```

Optionen beim Start ohne KI (`node ki-wrapped/scripts/wrapped.mjs`): `--brand claude|chatgpt`, `--year 2025`, `--name Alex`, `--lang en`, `--chat <Export-Zip>`, `--out <Ordner>`, `--no-open`. Die Seite liegt danach unter `~/ki-wrapped/`.

## Chats aus der Claude-App oder aus ChatGPT dazunehmen

- **Claude (claude.ai oder Claude Desktop):** Settings > Privacy > „Export data“. Nicht aus der Handy-App.
- **ChatGPT:** Einstellungen > Datenkontrollen > „Daten exportieren“.

In beiden Fällen kommt ein Download-Link per Mail, beim Claude-Link nur 24 Stunden gültig. Zip herunterladen, nicht entpacken, dann den Schnellstart-Prompt nutzen. Er findet die Datei im Downloads-Ordner und fragt dich vorher.

Die Formate sind nicht offiziell dokumentiert. Liest dein Export als null Chats, gibt das Skript aus, was es gefunden hat. Bitte ein Issue mit dieser Ausgabe öffnen, nicht mit deinen Chats.

## Datenschutz

Alles läuft auf deinem Rechner, nichts wird hochgeladen. Die Seite zeigt deinen ersten Prompt des Jahres, deine Projektordner-Namen und den Titel deines längsten Chats. Die Karte zum Teilen lässt all das weg und kann gepostet werden. Bevor du andere Folien als Screenshot teilst: kurz prüfen, ob Prompt-Text oder Projektnamen zu sehen sind.

## Lizenz und Herkunft

MIT, siehe `LICENSE`. Ursprünglicher Code: Copyright (c) 2026 Nate Herk, [github.com/nateherkai/claude-wrapped](https://github.com/nateherkai/claude-wrapped). Deutsche Fassung, ChatGPT-Fassung und Ergänzungen: Jonas Hoffer. Das AIS-Logo des Originals ist eine Marke von AI Automation Society, nicht von der Lizenz gedeckt und deshalb hier entfernt.
