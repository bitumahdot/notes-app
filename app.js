(() => {
  "use strict";

  const STORAGE_KEY = "folio.notes.v1";
  const THEME_KEY = "folio.theme.v1";

  const DEFAULT_NOTES = [
    {
      id: createId(),
      title: "Welcome to Folio",
      body: [
        "Folio is a fast, distraction-free notes app that stores everything right in your browser.",
        "",
        "## Highlights",
        "- **Instant saving** to `localStorage` as you type",
        "- **Live Markdown preview** — toggle Edit / Preview or press `Ctrl/Cmd + E`",
        "- **Tags & pinning** to keep important notes close",
        "- **Trash recovery** so accidental deletes are never permanent",
        "- **Export** individual notes as `.md` or back up everything as `.json`",
        "",
        "## Quick checklist",
        "- [x] Open Folio",
        "- [ ] Write your first note",
        "- [ ] Try dark mode in the top-left corner",
        "",
        "> \"Good writing is clear thinking made visible.\"",
      ].join("\n"),
      tags: ["welcome", "guide"],
      pinned: true,
      trashed: false,
      createdAt: Date.now() - 1000 * 60 * 60 * 24,
      updatedAt: Date.now() - 1000 * 60 * 45,
    },
    {
      id: createId(),
      title: "Weekend Reading List",
      body: [
        "A few books and essays I want to spend time with:",
        "",
        "- *The Timeless Way of Building* — Christopher Alexander",
        "- *Grid Systems in Graphic Design* — Josef Müller-Brockmann",
        "- *Draft No. 4* — John McPhee",
        "",
        "### Notes to keep in mind",
        "1. Read slowly with a pencil nearby",
        "2. Summarize key takeaways in your own words",
      ].join("\n"),
      tags: ["reading", "personal"],
      pinned: false,
      trashed: false,
      createdAt: Date.now() - 1000 * 60 * 60 * 12,
      updatedAt: Date.now() - 1000 * 60 * 60 * 3,
    },
  ];

  // State
  let notes = loadNotes();
  let activeNoteId = notes.length > 0 ? getSortedNotes(notes.filter((n) => !n.trashed))[0]?.id ?? null : null;
  let currentView = "all"; // "all" | "pinned" | "trash"
  let activeTag = null;
  let searchQuery = "";
  let editorMode = "edit"; // "edit" | "preview"
  let saveTimer = null;
  let toastTimer = null;

  // DOM References
  const appShell = document.getElementById("app-shell");
  const sidebarBackdrop = document.getElementById("sidebar-backdrop");
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const themeToggleBtn = document.getElementById("theme-toggle-btn");
  const newNoteBtn = document.getElementById("new-note-btn");
  const emptyNewNoteBtn = document.getElementById("empty-new-note-btn");
  const searchInput = document.getElementById("search-input");

  const viewButtons = Array.from(document.querySelectorAll(".filter-btn"));
  const countAll = document.getElementById("count-all");
  const countPinned = document.getElementById("count-pinned");
  const countTrash = document.getElementById("count-trash");

  const tagsSection = document.getElementById("tags-section");
  const tagFilterList = document.getElementById("tag-filter-list");
  const listHeading = document.getElementById("list-heading");
  const emptyTrashBtn = document.getElementById("empty-trash-btn");
  const noteList = document.getElementById("note-list");

  const exportJsonBtn = document.getElementById("export-json-btn");
  const importJsonBtn = document.getElementById("import-json-btn");
  const importFileInput = document.getElementById("import-file-input");

  const saveStatus = document.getElementById("save-status");
  const editorActions = document.getElementById("editor-actions");
  const modeEditBtn = document.getElementById("mode-edit-btn");
  const modePreviewBtn = document.getElementById("mode-preview-btn");
  const pinNoteBtn = document.getElementById("pin-note-btn");
  const exportMdBtn = document.getElementById("export-md-btn");
  const restoreNoteBtn = document.getElementById("restore-note-btn");
  const deleteNoteBtn = document.getElementById("delete-note-btn");

  const trashBanner = document.getElementById("trash-banner");
  const bannerRestoreBtn = document.getElementById("banner-restore-btn");

  const editorContainer = document.getElementById("editor-container");
  const noteTagsEditor = document.getElementById("note-tags-editor");
  const addTagInput = document.getElementById("add-tag-input");
  const noteTitleInput = document.getElementById("note-title-input");
  const noteBodyInput = document.getElementById("note-body-input");
  const notePreview = document.getElementById("note-preview");

  const emptyState = document.getElementById("empty-state");
  const emptyTitle = document.getElementById("empty-title");
  const emptySubtitle = document.getElementById("empty-subtitle");

  const editorFooter = document.getElementById("editor-footer");
  const footerStats = document.getElementById("footer-stats");
  const footerUpdated = document.getElementById("footer-updated");
  const toastEl = document.getElementById("toast");

  // Initialization
  initTheme();
  renderAll();
  bindEvents();

  function createId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "note-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
  }

  function loadNotes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_NOTES));
        return structuredClone ? structuredClone(DEFAULT_NOTES) : JSON.parse(JSON.stringify(DEFAULT_NOTES));
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persistNotes() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
      saveStatus.textContent = "Saved locally";
    } catch {
      saveStatus.textContent = "Storage full";
    }
  }

  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "light" || saved === "dark") {
      document.documentElement.setAttribute("data-theme", saved);
      return;
    }
    const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.setAttribute("data-theme", prefersDark ? "dark" : "light");
  }

  function toggleTheme() {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem(THEME_KEY, next);
  }

  function getActiveNote() {
    return notes.find((n) => n.id === activeNoteId) ?? null;
  }

  function getSortedNotes(list) {
    return [...list].sort((a, b) => {
      if (currentView !== "trash" && a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }
      return b.updatedAt - a.updatedAt;
    });
  }

  function getFilteredNotes() {
    let list = notes.filter((note) => {
      if (currentView === "trash") return note.trashed;
      if (note.trashed) return false;
      if (currentView === "pinned") return note.pinned;
      return true;
    });

    if (activeTag && currentView !== "trash") {
      list = list.filter((note) => Array.isArray(note.tags) && note.tags.includes(activeTag));
    }

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((note) => {
        const hay = `${note.title}\n${note.body}\n${(note.tags || []).join(" ")}`.toLowerCase();
        return hay.includes(q);
      });
    }

    return getSortedNotes(list);
  }

  function getAllTags() {
    const tagSet = new Set();
    for (const note of notes) {
      if (note.trashed || !Array.isArray(note.tags)) continue;
      for (const tag of note.tags) {
        if (tag) tagSet.add(tag);
      }
    }
    return [...tagSet].sort((a, b) => a.localeCompare(b));
  }

  function renderAll() {
    renderCounts();
    renderTags();
    renderList();
    renderEditor();
  }

  function renderCounts() {
    const live = notes.filter((n) => !n.trashed);
    countAll.textContent = String(live.length);
    countPinned.textContent = String(live.filter((n) => n.pinned).length);
    countTrash.textContent = String(notes.filter((n) => n.trashed).length);
  }

  function renderTags() {
    const tags = getAllTags();
    if (activeTag && !tags.includes(activeTag)) {
      activeTag = null;
    }
    tagsSection.hidden = tags.length === 0 || currentView === "trash";
    tagFilterList.innerHTML = "";

    for (const tag of tags) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tag-chip" + (activeTag === tag ? " is-active" : "");
      btn.textContent = `#${tag}`;
      btn.addEventListener("click", () => {
        activeTag = activeTag === tag ? null : tag;
        renderTags();
        renderList();
      });
      tagFilterList.appendChild(btn);
    }
  }

  function renderList() {
    const filtered = getFilteredNotes();
    const headingMap = {
      all: activeTag ? `#${activeTag}` : "All Notes",
      pinned: "Pinned",
      trash: "Trash",
    };
    listHeading.textContent = headingMap[currentView] || "Notes";
    emptyTrashBtn.hidden = currentView !== "trash" || notes.every((n) => !n.trashed);

    noteList.innerHTML = "";
    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "list-empty";
      empty.textContent = searchQuery.trim()
        ? "No matching notes."
        : currentView === "trash"
          ? "Trash is empty."
          : currentView === "pinned"
            ? "No pinned notes yet."
            : "No notes yet.";
      noteList.appendChild(empty);
      return;
    }

    for (const note of filtered) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "note-item" + (note.id === activeNoteId ? " is-active" : "");
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(note.id === activeNoteId));

      const top = document.createElement("div");
      top.className = "note-item-top";

      const title = document.createElement("span");
      title.className = "note-item-title";
      title.textContent = note.title.trim() || "Untitled note";
      top.appendChild(title);

      if (note.pinned && !note.trashed) {
        const pin = document.createElement("span");
        pin.className = "pin-indicator";
        pin.title = "Pinned";
        pin.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>`;
        top.appendChild(pin);
      }

      const excerpt = document.createElement("div");
      excerpt.className = "note-item-excerpt";
      excerpt.textContent = getExcerpt(note.body);

      const meta = document.createElement("div");
      meta.className = "note-item-meta";
      const time = document.createElement("span");
      time.textContent = formatRelativeTime(note.updatedAt);
      meta.appendChild(time);

      if (Array.isArray(note.tags) && note.tags.length > 0) {
        const tag = document.createElement("span");
        tag.className = "note-item-tag";
        tag.textContent = `#${note.tags[0]}`;
        meta.appendChild(tag);
      }

      btn.append(top, excerpt, meta);
      btn.addEventListener("click", () => {
        activeNoteId = note.id;
        renderList();
        renderEditor();
        closeMobileSidebar();
      });

      noteList.appendChild(btn);
    }
  }

  function renderEditor() {
    const note = getActiveNote();
    if (!note) {
      editorContainer.hidden = true;
      editorActions.hidden = true;
      editorFooter.hidden = true;
      trashBanner.hidden = true;
      emptyState.hidden = false;
      if (currentView === "trash") {
        emptyTitle.textContent = "Trash is empty";
        emptySubtitle.textContent = "Deleted notes stay here until you restore or remove them permanently.";
        emptyNewNoteBtn.hidden = true;
      } else {
        emptyTitle.textContent = "No note selected";
        emptySubtitle.textContent = "Create a new note or select one from the sidebar.";
        emptyNewNoteBtn.hidden = false;
      }
      return;
    }

    emptyState.hidden = true;
    editorContainer.hidden = false;
    editorActions.hidden = false;
    editorFooter.hidden = false;

    const isTrashed = Boolean(note.trashed);
    trashBanner.hidden = !isTrashed;
    restoreNoteBtn.hidden = !isTrashed;
    pinNoteBtn.hidden = isTrashed;
    addTagInput.hidden = isTrashed;
    deleteNoteBtn.title = isTrashed ? "Delete permanently" : "Move note to trash";
    deleteNoteBtn.setAttribute("aria-label", isTrashed ? "Delete note permanently" : "Move note to trash");

    pinNoteBtn.classList.toggle("is-active", Boolean(note.pinned));
    pinNoteBtn.setAttribute("aria-pressed", String(Boolean(note.pinned)));
    pinNoteBtn.title = note.pinned ? "Unpin note" : "Pin note";

    noteTitleInput.value = note.title;
    noteBodyInput.value = note.body;
    noteTitleInput.disabled = isTrashed;
    noteBodyInput.disabled = isTrashed;

    renderNoteTags(note);
    applyEditorMode(note);
    updateStats(note);
  }

  function renderNoteTags(note) {
    noteTagsEditor.innerHTML = "";
    const tags = Array.isArray(note.tags) ? note.tags : [];
    for (const tag of tags) {
      const chip = document.createElement("span");
      chip.className = "editable-tag";
      chip.textContent = `#${tag}`;
      if (!note.trashed) {
        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.textContent = "×";
        removeBtn.setAttribute("aria-label", `Remove tag ${tag}`);
        removeBtn.addEventListener("click", () => {
          note.tags = note.tags.filter((t) => t !== tag);
          note.updatedAt = Date.now();
          persistNotes();
          renderTags();
          renderNoteTags(note);
          renderList();
        });
        chip.appendChild(removeBtn);
      }
      noteTagsEditor.appendChild(chip);
    }
  }

  function applyEditorMode(note) {
    const isPreview = editorMode === "preview" || note.trashed;
    modeEditBtn.classList.toggle("is-active", !isPreview);
    modeEditBtn.setAttribute("aria-pressed", String(!isPreview));
    modePreviewBtn.classList.toggle("is-active", isPreview);
    modePreviewBtn.setAttribute("aria-pressed", String(isPreview));

    noteBodyInput.hidden = isPreview;
    notePreview.hidden = !isPreview;

    if (isPreview) {
      notePreview.innerHTML = renderMarkdown(note.body || "*Nothing here yet.*");
    }
  }

  function updateStats(note) {
    const text = (note.body || "").trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = (note.body || "").length;
    const mins = Math.max(1, Math.ceil(words / 200));
    footerStats.textContent = `${words} ${words === 1 ? "word" : "words"} · ${chars} chars · ${mins} min read`;
    footerUpdated.textContent = `Updated ${formatRelativeTime(note.updatedAt)}`;
  }

  function createNewNote() {
    if (currentView === "trash") {
      setView("all");
    }
    const now = Date.now();
    const note = {
      id: createId(),
      title: "",
      body: "",
      tags: activeTag ? [activeTag] : [],
      pinned: currentView === "pinned",
      trashed: false,
      createdAt: now,
      updatedAt: now,
    };
    notes.unshift(note);
    activeNoteId = note.id;
    editorMode = "edit";
    persistNotes();
    renderAll();
    closeMobileSidebar();
    noteTitleInput.focus();
  }

  function setView(view) {
    currentView = view;
    if (view === "trash") {
      activeTag = null;
    }
    for (const btn of viewButtons) {
      btn.classList.toggle("is-active", btn.dataset.view === view);
    }
    const filtered = getFilteredNotes();
    if (!filtered.some((n) => n.id === activeNoteId)) {
      activeNoteId = filtered[0]?.id ?? null;
    }
    renderAll();
  }

  function scheduleSave() {
    const note = getActiveNote();
    if (!note || note.trashed) return;
    note.title = noteTitleInput.value;
    note.body = noteBodyInput.value;
    note.updatedAt = Date.now();
    saveStatus.textContent = "Saving...";
    updateStats(note);
    renderList();

    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      persistNotes();
    }, 260);
  }

  function handleDeleteNote() {
    const note = getActiveNote();
    if (!note) return;

    if (note.trashed) {
      notes = notes.filter((n) => n.id !== note.id);
      showToast("Note deleted permanently");
    } else {
      note.trashed = true;
      note.pinned = false;
      note.updatedAt = Date.now();
      showToast("Moved to Trash");
    }

    persistNotes();
    const remaining = getFilteredNotes();
    activeNoteId = remaining[0]?.id ?? null;
    renderAll();
  }

  function handleRestoreNote() {
    const note = getActiveNote();
    if (!note) return;
    note.trashed = false;
    note.updatedAt = Date.now();
    persistNotes();
    showToast("Note restored");
    setView("all");
    activeNoteId = note.id;
    renderAll();
  }

  function handleExportMarkdown() {
    const note = getActiveNote();
    if (!note) return;
    const slug = (note.title.trim() || "untitled-note")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const content = `# ${note.title.trim() || "Untitled note"}\n\n${note.body}`;
    downloadFile(`${slug || "note"}.md`, content, "text/markdown;charset=utf-8");
    showToast("Exported as Markdown");
  }

  function handleExportJson() {
    downloadFile(
      `folio-notes-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(notes, null, 2),
      "application/json;charset=utf-8"
    );
    showToast("Backup downloaded");
  }

  function handleImportJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!Array.isArray(parsed)) throw new Error("Invalid backup format");
        const existingIds = new Set(notes.map((n) => n.id));
        let added = 0;
        for (const item of parsed) {
          if (!item || typeof item !== "object") continue;
          const id = typeof item.id === "string" && !existingIds.has(item.id) ? item.id : createId();
          notes.push({
            id,
            title: typeof item.title === "string" ? item.title : "",
            body: typeof item.body === "string" ? item.body : "",
            tags: Array.isArray(item.tags) ? item.tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean) : [],
            pinned: Boolean(item.pinned),
            trashed: Boolean(item.trashed),
            createdAt: Number(item.createdAt) || Date.now(),
            updatedAt: Number(item.updatedAt) || Date.now(),
          });
          added++;
        }
        persistNotes();
        renderAll();
        showToast(`Imported ${added} ${added === 1 ? "note" : "notes"}`);
      } catch {
        showToast("Could not import JSON file");
      }
    };
    reader.readAsText(file);
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function openMobileSidebar() {
    appShell.classList.add("is-sidebar-open");
    mobileMenuBtn.setAttribute("aria-expanded", "true");
  }

  function closeMobileSidebar() {
    appShell.classList.remove("is-sidebar-open");
    mobileMenuBtn.setAttribute("aria-expanded", "false");
  }

  function getExcerpt(body) {
    const clean = (body || "")
      .replace(/^#+\s+/gm, "")
      .replace(/[*_`>~]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    return clean || "No additional text";
  }

  function formatRelativeTime(timestamp) {
    const diff = Date.now() - Number(timestamp || Date.now());
    const sec = Math.floor(diff / 1000);
    if (sec < 45) return "Just now";
    const min = Math.floor(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const days = Math.floor(hr / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(timestamp).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  }

  // Lightweight, XSS-safe Markdown renderer
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatInline(text) {
    return text
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>")
      .replace(
        /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
        '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
      );
  }

  function renderMarkdown(raw) {
    const lines = escapeHtml(raw).split("\n");
    const out = [];
    let inCode = false;
    let inList = null; // "ul" | "ol"

    const closeList = () => {
      if (inList) {
        out.push(`</${inList}>`);
        inList = null;
      }
    };

    for (const line of lines) {
      if (line.trim().startsWith("```")) {
        closeList();
        if (!inCode) {
          out.push("<pre><code>");
          inCode = true;
        } else {
          out.push("</code></pre>");
          inCode = false;
        }
        continue;
      }

      if (inCode) {
        out.push(line + "\n");
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        continue;
      }

      if (/^---+$/.test(trimmed)) {
        closeList();
        out.push("<hr />");
        continue;
      }

      const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (headingMatch) {
        closeList();
        const level = Math.min(4, Math.max(2, headingMatch[1].length + 1));
        out.push(`<h${level}>${formatInline(headingMatch[2])}</h${level}>`);
        continue;
      }

      const quoteMatch = trimmed.match(/^&gt;\s+(.+)$/);
      if (quoteMatch) {
        closeList();
        out.push(`<blockquote>${formatInline(quoteMatch[1])}</blockquote>`);
        continue;
      }

      const taskMatch = trimmed.match(/^[-*]\s+\[( |x|X)\]\s+(.+)$/);
      if (taskMatch) {
        if (inList !== "ul") {
          closeList();
          out.push("<ul>");
          inList = "ul";
        }
        const checked = taskMatch[1].toLowerCase() === "x" ? "checked" : "";
        out.push(`<li class="task-item"><input type="checkbox" disabled ${checked} /><span>${formatInline(taskMatch[2])}</span></li>`);
        continue;
      }

      const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        if (inList !== "ul") {
          closeList();
          out.push("<ul>");
          inList = "ul";
        }
        out.push(`<li>${formatInline(ulMatch[1])}</li>`);
        continue;
      }

      const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
      if (olMatch) {
        if (inList !== "ol") {
          closeList();
          out.push("<ol>");
          inList = "ol";
        }
        out.push(`<li>${formatInline(olMatch[1])}</li>`);
        continue;
      }

      closeList();
      out.push(`<p>${formatInline(trimmed)}</p>`);
    }

    closeList();
    if (inCode) out.push("</code></pre>");
    return out.join("\n");
  }

  function bindEvents() {
    themeToggleBtn.addEventListener("click", toggleTheme);
    newNoteBtn.addEventListener("click", createNewNote);
    emptyNewNoteBtn.addEventListener("click", createNewNote);

    mobileMenuBtn.addEventListener("click", openMobileSidebar);
    sidebarBackdrop.addEventListener("click", closeMobileSidebar);

    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      renderList();
    });

    for (const btn of viewButtons) {
      btn.addEventListener("click", () => setView(btn.dataset.view));
    }

    emptyTrashBtn.addEventListener("click", () => {
      notes = notes.filter((n) => !n.trashed);
      if (!notes.some((n) => n.id === activeNoteId)) activeNoteId = null;
      persistNotes();
      renderAll();
      showToast("Trash emptied");
    });

    noteTitleInput.addEventListener("input", scheduleSave);
    noteBodyInput.addEventListener("input", scheduleSave);

    addTagInput.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== ",") return;
      e.preventDefault();
      const note = getActiveNote();
      if (!note || note.trashed) return;
      const value = addTagInput.value.replace(/^#/, "").trim().toLowerCase();
      if (!value) return;
      if (!Array.isArray(note.tags)) note.tags = [];
      if (!note.tags.includes(value)) {
        note.tags.push(value);
        note.updatedAt = Date.now();
        persistNotes();
        renderTags();
        renderNoteTags(note);
        renderList();
      }
      addTagInput.value = "";
    });

    modeEditBtn.addEventListener("click", () => {
      editorMode = "edit";
      const note = getActiveNote();
      if (note) applyEditorMode(note);
    });

    modePreviewBtn.addEventListener("click", () => {
      editorMode = "preview";
      const note = getActiveNote();
      if (note) applyEditorMode(note);
    });

    pinNoteBtn.addEventListener("click", () => {
      const note = getActiveNote();
      if (!note || note.trashed) return;
      note.pinned = !note.pinned;
      note.updatedAt = Date.now();
      persistNotes();
      renderAll();
      showToast(note.pinned ? "Note pinned" : "Note unpinned");
    });

    exportMdBtn.addEventListener("click", handleExportMarkdown);
    restoreNoteBtn.addEventListener("click", handleRestoreNote);
    bannerRestoreBtn.addEventListener("click", handleRestoreNote);
    deleteNoteBtn.addEventListener("click", handleDeleteNote);

    exportJsonBtn.addEventListener("click", handleExportJson);
    importJsonBtn.addEventListener("click", () => importFileInput.click());
    importFileInput.addEventListener("change", () => {
      const file = importFileInput.files?.[0];
      if (file) handleImportJson(file);
      importFileInput.value = "";
    });

    // Global keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      const mod = e.metaKey || e.ctrlKey;
      const target = e.target;
      const isTyping = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

      if (e.key === "Escape") {
        closeMobileSidebar();
        return;
      }

      if ((mod && e.key.toLowerCase() === "k") || (e.key === "/" && !isTyping)) {
        e.preventDefault();
        openMobileSidebar();
        searchInput.focus();
        searchInput.select();
        return;
      }

      if (mod && e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        createNewNote();
        return;
      }

      if (mod && e.key.toLowerCase() === "e") {
        const note = getActiveNote();
        if (note && !note.trashed) {
          e.preventDefault();
          editorMode = editorMode === "edit" ? "preview" : "edit";
          applyEditorMode(note);
        }
      }
    });
  }
})();
