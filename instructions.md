You are a senior full-stack engineer specializing in React applications and AI integrations. Build a fully functional **localhost Markdown note-taking application** with an integrated Ollama AI assistant. Deliver complete, production-ready code with all files, folder structure, and setup instructions.

---

**Core Application Requirements**

Build a desktop/localhost web app with the following stack:
- **Frontend**: HTML/CSS/JS (or React if cleaner) rendered in a browser at `localhost:PORT`
- **Markdown rendering**: Use `comark` to render Markdown with live preview [https://github.com/comarkdown/comark] you can see the comark-readme.md.
- **File system**: Node.js/Express backend for reading and writing `.md` files to a user-chosen folder
- **AI integration**: Ollama running locally via its REST API (`http://localhost:11434`)

---

**Feature Specifications**

**1. Markdown Editor & Browser**
- Split-pane interface: raw Markdown editor on the left, live rendered preview on the right (using `comark`)
- Toolbar with visual Markdown formatting buttons (bold, italic, headers, code block, lists, links, images, tables) — clicking inserts the correct Markdown syntax
- File browser sidebar showing all `.md` files in the selected working folder
- Ability to create new notes, rename notes, and open existing notes
- Auto-save or explicit save button that writes to the filesystem

**2. Folder Management**
- On first launch, prompt the user to select a working folder (store this preference in a local config file, e.g., `config.json`)
- All notes are saved as `.md` files into that folder
- Folder path is changeable from settings

**3. Ollama AI Assistant**
- Dedicated chat/assistant panel within the UI
- User can type prompts and receive streamed responses from Ollama
- Model selector dropdown populated by calling `GET /api/tags` from Ollama
- **Write-to-note action**: AI responses can be inserted into the current note with one click
- **Context-aware prompting**: Option to send the current note's content as context to Ollama alongside the user's prompt

**4. Ollama → Claude Code Bridge (Agent Mode)**
- Implement an "Agent Mode" where Ollama can execute filesystem and shell operations via a controlled tool-use layer
- Ollama can call the following **permitted tools without confirmation**:
  - Read any file
  - Create new files
  - Append to existing files
  - Run read-only shell commands (e.g., `ls`, `cat`, `grep`)
- The following actions **require explicit user confirmation dialog** before executing:
  - Deleting any file or folder
  - Overwriting more than ~20% of an existing file's content (calculate line diff threshold)
  - Running any shell command that writes outside the working folder
- Implement a simple tool-call JSON schema that Ollama can respond with (e.g., `{"tool": "write_file", "path": "...", "content": "..."}`) and a backend parser that intercepts, validates, and executes these calls
- Display a live **Agent Action Log** panel showing every tool call attempted, its status (permitted/blocked/awaiting confirmation), and the result

**5. Test Interface**
- A dedicated `/test` route or tab in the UI with:
  - A freeform prompt input to test Ollama directly
  - Raw JSON response viewer
  - Tool call simulator to test the agent tool-use pipeline manually

---

**Technical Constraints**
- Backend: Node.js + Express
- No external cloud dependencies — everything runs locally
- All file operations must be sandboxed to the user-selected working folder (prevent path traversal)
- Use `fs.promises` for all async file operations
- Gracefully handle Ollama being offline (show connection status indicator, retry logic)
- Provide a `package.json` with all dependencies and start scripts

**Deliverable**: Complete file tree with all source files fully written out, plus a `README.md` with setup steps, dependency installation, and how to run the app.