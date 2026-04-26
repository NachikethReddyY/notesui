import { promises as fs } from 'fs';
import path from 'path';
import {
  normalizeMarkdownFileName,
  resolveInsideWorkingFolder
} from './pathUtils.js';

async function walkMarkdownFiles(rootDir, currentDir, bucket) {
  const entries = await fs.readdir(currentDir, { withFileTypes: true });

  for (const entry of entries) {
    const absolutePath = path.join(currentDir, entry.name);
    const relativePath = path.relative(rootDir, absolutePath).split(path.sep).join('/');

    if (entry.isDirectory()) {
      await walkMarkdownFiles(rootDir, absolutePath, bucket);
      continue;
    }

    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) {
      const stats = await fs.stat(absolutePath);
      bucket.push({
        path: relativePath,
        name: entry.name,
        updatedAt: stats.mtime.toISOString(),
        size: stats.size
      });
    }
  }
}

export async function listNotes(workingFolder) {
  const folder = path.resolve(workingFolder);
  const output = [];

  await walkMarkdownFiles(folder, folder, output);
  output.sort((a, b) => a.path.localeCompare(b.path));
  return output;
}

export async function getNoteContent(workingFolder, relativePath) {
  const absolutePath = resolveInsideWorkingFolder(workingFolder, relativePath);
  const content = await fs.readFile(absolutePath, 'utf8');
  return {
    path: relativePath,
    content
  };
}

export async function saveNote(workingFolder, relativePath, content) {
  const absolutePath = resolveInsideWorkingFolder(workingFolder, relativePath);
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, content ?? '', 'utf8');
  return { path: relativePath };
}

export async function createNote(workingFolder, requestedName, directory = '') {
  const fileName = normalizeMarkdownFileName(requestedName);
  const relativePath = path.posix.join(directory, fileName);
  const absolutePath = resolveInsideWorkingFolder(workingFolder, relativePath);

  try {
    await fs.access(absolutePath);
    const error = new Error('A note with this name already exists.');
    error.statusCode = 409;
    throw error;
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  const title = fileName.replace(/\.md$/i, '');
  const template = `# ${title}\n\n`;
  await fs.mkdir(path.dirname(absolutePath), { recursive: true });
  await fs.writeFile(absolutePath, template, 'utf8');

  return {
    path: relativePath,
    content: template
  };
}

export async function renameNote(workingFolder, oldRelativePath, newName) {
  const oldAbsolutePath = resolveInsideWorkingFolder(workingFolder, oldRelativePath);
  const directory = path.posix.dirname(oldRelativePath);
  const nextFileName = normalizeMarkdownFileName(newName);
  const newRelativePath = directory === '.' ? nextFileName : path.posix.join(directory, nextFileName);
  const newAbsolutePath = resolveInsideWorkingFolder(workingFolder, newRelativePath);

  if (oldAbsolutePath === newAbsolutePath) {
    return {
      oldPath: oldRelativePath,
      newPath: newRelativePath
    };
  }

  try {
    await fs.access(newAbsolutePath);
    const error = new Error('Target file already exists.');
    error.statusCode = 409;
    throw error;
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw error;
    }
  }

  await fs.rename(oldAbsolutePath, newAbsolutePath);
  return {
    oldPath: oldRelativePath,
    newPath: newRelativePath
  };
}

export async function bootstrapWikiStructure(workingFolder) {
  const files = [
    {
      path: 'index.md',
      content: '# LLM Wiki Index\n\n- [Home](home.md)\n- [Log](log.md)\n\n## Notes\n\nAdd links to key topic pages here.\n'
    },
    {
      path: 'home.md',
      content: '# Home\n\nThis wiki is maintained by humans and LLMs together.\n\n## Purpose\n\n- Capture knowledge once and refine it over time.\n- Keep pages linked and up to date.\n- Store analysis as reusable notes, not chat-only output.\n'
    },
    {
      path: 'log.md',
      content: '# Log\n\n## [2026-04-26] init | Wiki Bootstrapped\n\n- Initialized base wiki structure.\n- Next: ingest sources and link pages from index.md.\n'
    }
  ];

  const results = [];
  for (const file of files) {
    const absolutePath = resolveInsideWorkingFolder(workingFolder, file.path);
    try {
      await fs.access(absolutePath);
      results.push({ path: file.path, created: false });
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.error(`Error accessing file ${file.path}:`, error);
        throw error;
      }
      await fs.writeFile(absolutePath, file.content, 'utf8');
      results.push({ path: file.path, created: true });
    }
  }

  return results;
}
