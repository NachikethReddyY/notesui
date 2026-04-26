import express from 'express';
import cors from 'cors';
import { promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { readConfig, writeConfig } from './configStore.js';
import { assertWorkingFolder, normalizeFolderPath } from './pathUtils.js';
import {
  bootstrapWikiStructure,
  createNote,
  getNoteContent,
  listNotes,
  renameNote,
  saveNote
} from './noteService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const app = express();
const PORT = Number(process.env.PORT || 5174);

app.use(cors());
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', async (_req, res) => {
  const config = await readConfig();
  res.json({
    ok: true,
    configured: Boolean(config.workingFolder),
    workingFolder: config.workingFolder || null
  });
});

app.get('/api/settings', async (_req, res) => {
  const config = await readConfig();
  res.json(config);
});

app.post('/api/settings/folder', async (req, res) => {
  const folderPath = req.body?.folderPath;
  if (!folderPath || typeof folderPath !== 'string') {
    return res.status(400).json({ error: 'folderPath is required.' });
  }

  const resolved = normalizeFolderPath(folderPath);
  const stats = await fs.stat(resolved).catch(() => null);
  if (stats && !stats.isDirectory()) {
    return res.status(400).json({ error: 'Provided folder path does not exist or is not a directory.' });
  }

  if (!stats) {
    await fs.mkdir(resolved, { recursive: true });
  }

  const nextConfig = await writeConfig({ workingFolder: resolved });
  res.json(nextConfig);
});

app.get('/api/notes', async (_req, res) => {
  const config = await readConfig();
  assertWorkingFolder(config);
  const notes = await listNotes(config.workingFolder);
  res.json({ notes });
});

app.get('/api/notes/content', async (req, res) => {
  const config = await readConfig();
  assertWorkingFolder(config);

  const relativePath = req.query.path;
  if (!relativePath || typeof relativePath !== 'string') {
    return res.status(400).json({ error: 'Query param path is required.' });
  }

  const payload = await getNoteContent(config.workingFolder, relativePath);
  res.json(payload);
});

app.post('/api/notes/create', async (req, res) => {
  const config = await readConfig();
  assertWorkingFolder(config);

  const { name, directory } = req.body || {};
  const created = await createNote(config.workingFolder, name, directory);
  res.status(201).json(created);
});

app.post('/api/notes/save', async (req, res) => {
  const config = await readConfig();
  assertWorkingFolder(config);

  const { path: relativePath, content } = req.body || {};
  if (!relativePath || typeof relativePath !== 'string') {
    return res.status(400).json({ error: 'path is required.' });
  }

  const saved = await saveNote(config.workingFolder, relativePath, content);
  res.json(saved);
});

app.post('/api/notes/rename', async (req, res) => {
  const config = await readConfig();
  assertWorkingFolder(config);

  const { oldPath, newName } = req.body || {};
  if (!oldPath || typeof oldPath !== 'string') {
    return res.status(400).json({ error: 'oldPath is required.' });
  }

  if (!newName || typeof newName !== 'string') {
    return res.status(400).json({ error: 'newName is required.' });
  }

  const payload = await renameNote(config.workingFolder, oldPath, newName);
  res.json(payload);
});

app.post('/api/wiki/bootstrap', async (_req, res) => {
  const config = await readConfig();
  assertWorkingFolder(config);
  const result = await bootstrapWikiStructure(config.workingFolder);
  res.json({ files: result });
});

app.post('/api/test/echo', async (req, res) => {
  res.json({
    timestamp: new Date().toISOString(),
    received: req.body ?? null
  });
});

if (process.env.NODE_ENV === 'production') {
  app.use(express.static(DIST_DIR));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.use((error, _req, res, _next) => {
  const statusCode = error.statusCode || 500;
  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({
    error: error.message || 'Unknown server error'
  });
});

app.listen(PORT, () => {
  console.log(`LLM Wiki notes backend running on http://localhost:${PORT}`);
});
