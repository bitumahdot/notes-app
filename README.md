# Folio — Notes App

A clean, fast, offline-first Notes web application built with HTML, CSS, and vanilla JavaScript. No build step or external backend required.

## Features

- **Instant local persistence** — notes auto-save to `localStorage` as you type.
- **Markdown Edit & Preview** — switch between writing and rendered preview (headings, bold/italic, code blocks, links, blockquotes, lists, checklists).
- **Tags & Pinning** — organize notes with custom tags, filter by tag, and pin favorites to the top.
- **Live Search** — quickly filter across titles, content, and tags.
- **Trash & Recovery** — deleted notes move to Trash where they can be restored or permanently removed.
- **Export & Backup** — download any note as `.md`, or export/import all notes as `.json`.
- **Light & Dark Themes** — warm paper light mode and charcoal dark mode with automatic preference persistence.
- **Responsive Layout** — works smoothly on desktop, tablet, and mobile.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + K` or `/` | Focus search |
| `Ctrl/Cmd + Alt + N` | Create a new note |
| `Ctrl/Cmd + E` | Toggle Edit / Preview mode |
| `Esc` | Close mobile sidebar |

## Running Locally

Open `index.html` directly in your browser, or serve the folder with any static server:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Project Structure

```text
notes-app/
├── index.html   # App layout and semantic markup
├── styles.css   # Warm paper-and-ink design system and responsive styles
├── app.js       # State management, storage, search, tags, and Markdown renderer
└── README.md
```
