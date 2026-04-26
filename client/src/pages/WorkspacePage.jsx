import { render } from '@comark/html';
import { useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../lib/api.js';

const TOOLBAR_ACTIONS = [
  { label: 'H1', run: (ctx) => ctx.wrapSelection('# ', '', 'Heading') },
  { label: 'Bold', run: (ctx) => ctx.wrapSelection('**', '**', 'bold text') },
  { label: 'Italic', run: (ctx) => ctx.wrapSelection('*', '*', 'italic text') },
  { label: 'Code', run: (ctx) => ctx.wrapSelection('```\n', '\n```', 'code block') },
  { label: 'List', run: (ctx) => ctx.wrapSelection('- ', '', 'list item') },
  { label: 'Link', run: (ctx) => ctx.wrapSelection('[', '](https://example.com)', 'link text') },
  { label: 'Image', run: (ctx) => ctx.wrapSelection('![', '](https://example.com/image.png)', 'alt text') },
  {
    label: 'Table',
    run: (ctx) =>
      ctx.wrapSelection(
        '| Column A | Column B |\n| --- | --- |\n| Value A | Value B |',
        '',
        ''
      )
  }
];

function buildNoteTree(notes) {
  const root = { type: 'folder', name: 'root', path: '', children: [] };

  for (const note of notes) {
    const parts = note.path.split('/');
    let current = root;

    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const nextPath = parts.slice(0, index + 1).join('/');

      if (isFile) {
        current.children.push({
          type: 'file',
          name: part,
          path: nextPath,
          updatedAt: note.updatedAt
        });
        return;
      }

      let nextFolder = current.children.find((child) => child.type === 'folder' && child.name === part);
      if (!nextFolder) {
        nextFolder = { type: 'folder', name: part, path: nextPath, children: [] };
        current.children.push(nextFolder);
      }
      current = nextFolder;
    });
  }

  const sortNodes = (nodes) =>
    nodes.sort((left, right) => {
      if (left.type !== right.type) {
        return left.type === 'folder' ? -1 : 1;
      }
      return left.name.localeCompare(right.name);
    });

  const walk = (node) => {
    if (node.children) {
      sortNodes(node.children);
      node.children.forEach(walk);
    }
  };

  walk(root);
  return root.children;
}

function FileTree({ nodes, selectedPath, onOpen }) {
  if (!nodes.length) {
    return <p className="muted">No markdown files yet.</p>;
  }

  return (
    <ul className="file-tree">
      {nodes.map((node) => (
        <li key={node.path}>
          {node.type === 'folder' ? (
            <details open>
              <summary>{node.name}</summary>
              <FileTree nodes={node.children} selectedPath={selectedPath} onOpen={onOpen} />
            </details>
          ) : (
            <button
              type="button"
              className={node.path === selectedPath ? 'note-item active' : 'note-item'}
              onClick={() => onOpen(node.path)}
            >
              {node.name}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function MarkdownPreview({ markdown }) {
  const [html, setHtml] = useState('');
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function updatePreview() {
      try {
        const nextHtml = await render(markdown || '');
        if (!cancelled) {
          setHtml(nextHtml);
          setPreviewError('');
        }
      } catch (error) {
        if (!cancelled) {
          setHtml('');
          setPreviewError(error.message || 'Failed to render preview.');
        }
      }
    }

    updatePreview();

    return () => {
      cancelled = true;
    };
  }, [markdown]);

  if (previewError) {
    return <p className="muted">{previewError}</p>;
  }

  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}

function WorkspacePage() {
  const [notes, setNotes] = useState([]);
  const [selectedPath, setSelectedPath] = useState('');
  const [fileNameInput, setFileNameInput] = useState('');
  const [content, setContent] = useState('');
  const [lastSavedContent, setLastSavedContent] = useState('');
  const [status, setStatus] = useState('Loading settings...');
  const [error, setError] = useState('');
  const [settings, setSettings] = useState(null);
  const [folderInput, setFolderInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);
  const textareaRef = useRef(null);

  const isConfigured = Boolean(settings?.workingFolder);
  const noteTree = useMemo(() => buildNoteTree(notes), [notes]);
  const currentFileName = useMemo(() => (selectedPath ? selectedPath.split('/').pop() : ''), [selectedPath]);
  const currentDirectory = useMemo(() => {
    if (!selectedPath) {
      return '';
    }

    const index = selectedPath.lastIndexOf('/');
    return index === -1 ? '' : selectedPath.slice(0, index);
  }, [selectedPath]);
  const hasUnsavedChanges = useMemo(() => content !== lastSavedContent, [content, lastSavedContent]);

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    setFileNameInput(currentFileName);
  }, [currentFileName]);

  useEffect(() => {
    if (!isConfigured || !selectedPath || !hasUnsavedChanges) {
      return undefined;
    }

    const timeout = setTimeout(() => {
      saveCurrentNote();
    }, settings.autosaveMs || 1200);

    return () => clearTimeout(timeout);
  }, [content, selectedPath, hasUnsavedChanges, isConfigured]);

  async function loadSettings() {
    setError('');
    try {
      const payload = await apiRequest('/api/settings');
      setSettings(payload);
      setFolderInput(payload.workingFolder || '');

      console.log('Settings loaded:', payload);
      console.log('Error state updated:', error);

      if (payload.workingFolder) {
        setStatus(`Working folder: ${payload.workingFolder}`);
        await refreshNotes(true);
      } else {
        setStatus('Set your working folder to start building the wiki.');
      }
    } catch (loadError) {
      setError(loadError.message);
      setStatus('Failed to load settings.');
    }
  }

  async function saveFolder(event) {
    event.preventDefault();
    setError('');

    try {
      const payload = await apiRequest('/api/settings/folder', {
        method: 'POST',
        body: JSON.stringify({ folderPath: folderInput })
      });
      setSettings(payload);
      setStatus(`Working folder: ${payload.workingFolder}`);
      await refreshNotes(true);
    } catch (folderError) {
      setError(folderError.message);
    }
  }

  async function refreshNotes(selectFirst = false) {
    try {
      const payload = await apiRequest('/api/notes');
      setNotes(payload.notes);

      if (!payload.notes.length) {
        setSelectedPath('');
        setContent('');
        setLastSavedContent('');
        return;
      }

      const shouldSelectFirst = selectFirst || !payload.notes.some((note) => note.path === selectedPath);
      if (shouldSelectFirst) {
        await openNote(payload.notes[0].path);
      }
    } catch (refreshError) {
      if (refreshError.message.includes('Working folder is not configured')) {
        return;
      }
      setError(refreshError.message);
    }
  }

  async function openNote(path) {
    if (!path) {
      return;
    }

    if (hasUnsavedChanges) {
      await saveCurrentNote();
    }

    try {
      const payload = await apiRequest(`/api/notes/content?path=${encodeURIComponent(path)}`);
      setSelectedPath(path);
      setFileNameInput(path.split('/').pop());
      setContent(payload.content);
      setLastSavedContent(payload.content);
      setStatus(`Editing: ${path}`);
    } catch (openError) {
      setError(openError.message);
    }
  }

  async function createNewNote() {
    const name = window.prompt('New note name (.md optional):', 'new-note.md');
    if (!name) {
      return;
    }

    try {
      const created = await apiRequest('/api/notes/create', {
        method: 'POST',
        body: JSON.stringify({ name })
      });
      await refreshNotes();
      await openNote(created.path);
    } catch (createError) {
      setError(createError.message);
    }
  }

  async function renameCurrentNote() {
    if (!selectedPath) {
      return;
    }

    const newName = window.prompt('Rename note:', fileNameInput || currentFileName);
    if (!newName) {
      return;
    }

    try {
      const payload = await apiRequest('/api/notes/rename', {
        method: 'POST',
        body: JSON.stringify({ oldPath: selectedPath, newName })
      });
      setSelectedPath(payload.newPath);
      setFileNameInput(payload.newPath.split('/').pop());
      await refreshNotes();
    } catch (renameError) {
      setError(renameError.message);
    }
  }

  async function renameCurrentNoteToFileBar() {
    if (!selectedPath) {
      return selectedPath;
    }

    const desiredName = (fileNameInput || '').trim();
    if (!desiredName || desiredName === currentFileName) {
      return selectedPath;
    }

    const payload = await apiRequest('/api/notes/rename', {
      method: 'POST',
      body: JSON.stringify({ oldPath: selectedPath, newName: desiredName })
    });
    setSelectedPath(payload.newPath);
    setFileNameInput(payload.newPath.split('/').pop());
    await refreshNotes();
    return payload.newPath;
  }

  async function saveCurrentNote() {
    if (!selectedPath || !isConfigured) {
      return;
    }

    setSaving(true);
    try {
      const targetPath = await renameCurrentNoteToFileBar();
      await apiRequest('/api/notes/save', {
        method: 'POST',
        body: JSON.stringify({ path: targetPath, content })
      });
      setLastSavedContent(content);
      setStatus(`Saved: ${targetPath}`);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function bootstrapWiki() {
    setBootstrapping(true);
    setError('');

    console.log('Bootstrap Wiki initiated');
    try {
      const payload = await apiRequest('/api/wiki/bootstrap', {
        method: 'POST'
      });
      console.log('Bootstrap Wiki response:', payload);
      const createdCount = payload.files.filter((file) => file.created).length;
      setStatus(`Wiki bootstrap complete (${createdCount} new files).`);
      await refreshNotes(true);
    } catch (bootstrapError) {
      console.error('Bootstrap Wiki Error:', bootstrapError);
      setError('Failed to initialize wiki. Please try again.');
    } finally {
      console.log('Bootstrap Wiki process completed');
      setBootstrapping(false);
    }
  }

  function applyToolbarSyntax(action) {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    const controller = {
      wrapSelection: (beforeText, afterText, fallbackText) => {
        const selected = content.slice(start, end);
        const insertion = selected || fallbackText;
        const next = `${content.slice(0, start)}${beforeText}${insertion}${afterText}${content.slice(end)}`;
        setContent(next);

        requestAnimationFrame(() => {
          textarea.focus();
          const cursor = start + beforeText.length + insertion.length + afterText.length;
          textarea.setSelectionRange(cursor, cursor);
        });
      }
    };

    action.run(controller);
  }

  return (
    <section className="workspace-grid">
      <aside className="sidebar card">
        <div className="sidebar-header">
          <h2>Notes</h2>
          <button type="button" className="btn" onClick={() => refreshNotes()}>
            Refresh
          </button>
        </div>

        {!isConfigured ? (
          <form className="setup-form" onSubmit={saveFolder}>
            <p className="muted">Choose a local folder where all .md wiki files live.</p>
            <input
              value={folderInput}
              onChange={(event) => setFolderInput(event.target.value)}
              placeholder="/absolute/path/to/wiki"
              required
            />
            <button type="submit" className="btn btn-primary">
              Save Folder
            </button>
          </form>
        ) : (
          <>
            <div className="sidebar-actions">
              <button type="button" className="btn" onClick={createNewNote}>
                New Note
              </button>
              <button type="button" className="btn" onClick={renameCurrentNote} disabled={!selectedPath}>
                Rename
              </button>
              <button type="button" className="btn" onClick={bootstrapWiki} disabled={bootstrapping}>
                {bootstrapping ? 'Initializing...' : 'Init Wiki'}
              </button>
            </div>

            <div className="file-structure">
              <FileTree nodes={noteTree} selectedPath={selectedPath} onOpen={openNote} />
            </div>
          </>
        )}
      </aside>

      <div className="editor-preview card">
        <div className="file-bar">
          <div className="file-bar-left">
            <label className="file-name-label" htmlFor="file-name-input">
              File name
            </label>
            <input
              id="file-name-input"
              value={fileNameInput}
              onChange={(event) => setFileNameInput(event.target.value)}
              placeholder="note.md"
              disabled={!selectedPath}
            />
            <span className="file-path">{currentDirectory || 'Root'}</span>
          </div>

          <div className="header-actions">
            <button type="button" className="btn" onClick={saveCurrentNote} disabled={!selectedPath || saving}>
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        <div className="workspace-header">
          <div className="status-line">{status}</div>
        </div>

        <div className="toolbar">
          {TOOLBAR_ACTIONS.map((action) => (
            <button
              key={action.label}
              type="button"
              className="btn btn-small"
              onClick={() => applyToolbarSyntax(action)}
              disabled={!selectedPath}
            >
              {action.label}
            </button>
          ))}
        </div>

        <div className="split-view">
          <div className="editor-pane">
            <label className="pane-label">Markdown</label>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="Start writing your wiki page..."
              disabled={!selectedPath}
            />
          </div>

          <div className="preview-pane">
            <label className="pane-label">Preview (Comark)</label>
            <div className="preview-content">
              {selectedPath ? <MarkdownPreview markdown={content} /> : <p className="muted">Select or create a note to preview it.</p>}
            </div>
          </div>
        </div>
      </div>

      <aside className="assistant-panel card">
        <h2>Assistant Surface</h2>
        <p className="muted">AI chat and agent tools are intentionally stubbed for now.</p>
        <div className="agent-log">
          <h3>Agent Action Log</h3>
          <ul>
            <li>Main note workflow enabled.</li>
            <li>AI tool execution pending implementation.</li>
          </ul>
        </div>
      </aside>

      {error && (
        <div className="error-banner">
          <p>{error}</p>
          <button type="button" onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
    </section>
  );
}

export default WorkspacePage;
