import path from 'path';

export function assertWorkingFolder(config) {
  if (!config.workingFolder) {
    const error = new Error('Working folder is not configured.');
    error.statusCode = 412;
    throw error;
  }
}

export function normalizeFolderPath(folderPath) {
  const trimmed = (folderPath || '').trim();
  if (!trimmed) {
    const error = new Error('Folder path cannot be empty.');
    error.statusCode = 400;
    throw error;
  }

  const expanded = trimmed.startsWith('~')
    ? path.join(process.env.HOME || '', trimmed.slice(1).replace(/^\//, ''))
    : trimmed;

  return path.resolve(expanded);
}

export function resolveInsideWorkingFolder(workingFolder, relativePath) {
  if (!relativePath || typeof relativePath !== 'string') {
    const error = new Error('A relative path is required.');
    error.statusCode = 400;
    throw error;
  }

  if (path.isAbsolute(relativePath)) {
    const error = new Error('Absolute paths are not allowed.');
    error.statusCode = 400;
    throw error;
  }

  const safeRoot = path.resolve(workingFolder);
  const targetPath = path.resolve(safeRoot, relativePath);
  const relativeToRoot = path.relative(safeRoot, targetPath);

  if (relativeToRoot.startsWith('..') || path.isAbsolute(relativeToRoot)) {
    const error = new Error('Path traversal attempt blocked.');
    error.statusCode = 400;
    throw error;
  }

  return targetPath;
}

export function normalizeMarkdownFileName(name) {
  const trimmed = (name || '').trim();
  if (!trimmed) {
    const error = new Error('File name cannot be empty.');
    error.statusCode = 400;
    throw error;
  }

  const sanitized = trimmed.replace(/[\\/:*?"<>|]/g, '-').replace(/\s+/g, ' ');
  const withExtension = sanitized.toLowerCase().endsWith('.md') ? sanitized : `${sanitized}.md`;

  if (withExtension === '.md') {
    const error = new Error('Invalid file name.');
    error.statusCode = 400;
    throw error;
  }

  return withExtension;
}
