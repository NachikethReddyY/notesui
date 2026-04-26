# LLM Wiki Notes

Localhost markdown note-taking app designed as a wiki that both humans and LLMs can maintain.

This iteration implements the main note-management structure first (no Ollama AI execution yet):
- Secure local markdown file browser/editor
- Live markdown preview using Comark
- Folder-based workspace config persisted in `config.json`
- Create, rename, open, edit, save, and autosave notes
- Wiki bootstrap to initialize `index.md`, `home.md`, and `log.md`
- `/test` route for local API payload/JSON testing

## Tech Stack

- Frontend: React + Vite
- Markdown rendering: `@comark/react`
- Backend: Node.js + Express
- Filesystem: `fs.promises` with sandboxing to configured working folder

## Project Structure

```
.
├── client/
│   └── src/
│       ├── lib/
│       │   └── api.js
│       ├── pages/
│       │   ├── TestPage.jsx
│       │   └── WorkspacePage.jsx
│       ├── App.jsx
│       ├── main.jsx
│       └── styles.css
├── server/
│   ├── configStore.js
│   ├── index.js
│   ├── noteService.js
│   └── pathUtils.js
├── index.html
├── package.json
└── vite.config.js
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Start both backend and frontend in dev mode:

```bash
npm run dev
```

3. Open:

- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:5174/api/health`

4. In the app, set a working folder path (absolute path).

5. Click `Init Wiki` to scaffold starter wiki files in that folder.

## Production Build

Build frontend and run Express server:

```bash
npm run build
npm start
```

Then open `http://localhost:5174`.

## API Endpoints (Current)

- `GET /api/health`
- `GET /api/settings`
- `POST /api/settings/folder`
- `GET /api/notes`
- `GET /api/notes/content?path=...`
- `POST /api/notes/create`
- `POST /api/notes/save`
- `POST /api/notes/rename`
- `POST /api/wiki/bootstrap`
- `POST /api/test/echo`

## Security Notes

- All note operations are constrained to the configured working folder.
- Absolute paths are blocked for note-level APIs.
- Path traversal attempts (`..`) are rejected.

## Next Phase

The structure now supports adding:
- Ollama chat streaming panel
- Model selector and health indicator
- Agent mode tool-calling pipeline with action log and confirmation gates
