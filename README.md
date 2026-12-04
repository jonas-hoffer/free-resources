# Free Resources

Kostenlose Werkzeuge, Skills und Vorlagen rund um KI im Arbeitsalltag, auf Deutsch. Alles hier läuft auf deinem eigenen Rechner und kostet nichts.

Von Jonas Hoffer. Ich baue [Sistenta](https://sistenta.de), einen KI-Assistenten für Content Creator, und lege hier ab, was dabei nebenbei entsteht und anderen helfen kann.

## Neu: Dein Claude Wrapped

![KI Wrapped: fünf Folien aus einem Claude Wrapped](ki-wrapped/assets/vorschau.jpg)

Dein Jahr mit Claude als Story im Stil von Spotify Wrapped, auf Deutsch. Die Idee und den Großteil des Codes hat [Nate Herk](https://github.com/nateherkai/claude-wrapped) gebaut, das hier ist meine überarbeitete deutsche Fassung. Kopier den Text im Kasten (Kopier-Symbol rechts oben) und füg ihn in **Claude Code** ein, also ins Terminal, in VS Code oder in den Code-Bereich von Claude Desktop:

```
Hol dir https://github.com/jonas-hoffer/free-resources (git clone --depth 1 in einen temporären Ordner) und führe darin "node ki-wrapped/scripts/wrapped.mjs --brand claude" aus. Prüf vorher, ob in ~/.claude/settings.json "cleanupPeriodDays" auf mindestens 400 steht, und biete mir sonst an, es einzutragen. Liegt in meinem Downloads-Ordner ein Claude-Datenexport (data-*.zip), frag mich, ob er mit --chat dazu soll. Zeig mir am Ende die fertige Seite und erklär mir in drei Schritten, wie ich meine App-Chats per Export dazunehme, falls noch keiner dabei war.
```

Am Ende öffnet sich deine Seite im Browser. Du brauchst nur [Node](https://nodejs.org) 18 oder neuer. Für **ChatGPT** (über Codex), für die Chats aus der Claude-App und alle Einzelheiten: [Anleitung im Ordner ki-wrapped](ki-wrapped/).

**Tipp:** Claude Code hebt deinen Verlauf von Haus aus nur 30 Tage auf. Der Prompt fragt dich deshalb, ob er die Grenze auf 400 Tage setzen soll. Dann ist nächstes Jahr das ganze Jahr drin.

## Was es gibt

| | Was | Wofür |
|---|---|---|
| 1 | [KI Wrapped: Claude Wrapped und ChatGPT Wrapped](ki-wrapped/) | Dein Jahr mit Claude oder ChatGPT als Story im Stil von Spotify Wrapped. Ein Prompt in Claude Code oder Codex, fertig. App-Chats per Export. Überarbeitete Fassung von [Nate Herks claude-wrapped](https://github.com/nateherkai/claude-wrapped). |
| 2 | Creator-Wrapped | In Arbeit. |

Jeder Ordner hat eine eigene Anleitung.

## Herkunft

Wo etwas auf fremder Arbeit aufbaut, steht das im jeweiligen Ordner, samt Lizenz und Link zum Original.
