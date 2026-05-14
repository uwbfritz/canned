(function () {
  'use strict';

  let shadowRoot = null;
  let panelEl = null;
  let messages = [];
  let uiState = { collapsed: true, position: { x: -1, y: 100 }, dockPosition: 'right', darkMode: false, floatingEnabled: true };
  let searchQuery = '';
  let sortMode = 'recent'; // 'recent' | 'alpha'
  let editorMode = null; // null | 'add' | 'edit'
  let editingId = null;
  let deleteConfirmId = null;
  let dragState = null;

  function init(root) {
    shadowRoot = root;
    loadAndRender();
  }

  async function loadAndRender() {
    messages = await window.CannedStorage.loadMessages();
    uiState = await window.CannedStorage.loadUIState();
    render();
  }

  // ---------- Render ----------

  function render() {
    if (!shadowRoot) return;

    // Remove old panel
    const old = shadowRoot.querySelector('.canned-panel');
    if (old) old.remove();

    // If floating panel is disabled, clear sidebar margins and stop
    if (uiState.floatingEnabled === false) {
      applySidebarMargin('float'); // clears any sidebar margin
      panelEl = null;
      return;
    }

    panelEl = document.createElement('div');
    const classes = ['canned-panel'];
    if (uiState.collapsed) classes.push('collapsed');
    if (uiState.darkMode) classes.push('dark');
    const dock = uiState.dockPosition || 'right';
    if (dock !== 'float') classes.push('dock-' + dock);
    panelEl.className = classes.join(' ');

    // Position — only apply custom position when floating (undocked)
    if (dock === 'float') {
      const x = uiState.position.x;
      const y = uiState.position.y;
      if (x < 0) {
        panelEl.style.right = '16px';
        panelEl.style.top = Math.max(0, y) + 'px';
      } else {
        panelEl.style.left = x + 'px';
        panelEl.style.top = Math.max(0, y) + 'px';
      }
    }

    // Manage page body margin for sidebar modes
    applySidebarMargin(dock);

    panelEl.appendChild(renderHeader());

    if (!uiState.collapsed) {
      const body = document.createElement('div');
      body.className = 'canned-body';
      body.appendChild(renderToolbar());
      body.appendChild(renderAddBar());

      if (deleteConfirmId) {
        body.appendChild(renderDeleteConfirm());
      }

      if (editorMode) {
        body.appendChild(renderEditor());
      }

      body.appendChild(renderList());
      panelEl.appendChild(body);
    }

    shadowRoot.appendChild(panelEl);
    setupDrag();
  }

  // ---------- Header ----------

  function renderHeader() {
    const header = document.createElement('div');
    header.className = 'canned-header';

    const icon = document.createElement('img');
    icon.className = 'canned-header-icon';
    icon.src = chrome.runtime.getURL('icons/icon48.png');
    icon.alt = '';
    header.appendChild(icon);

    const title = document.createElement('span');
    title.className = 'canned-header-title';
    title.textContent = 'IT Response Messages';
    header.appendChild(title);

    const collapseBtn = document.createElement('button');
    collapseBtn.className = 'canned-collapse-btn';
    collapseBtn.textContent = uiState.collapsed ? '▶' : '▼';
    collapseBtn.title = uiState.collapsed ? 'Expand' : 'Collapse';
    collapseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleCollapse();
    });
    header.appendChild(collapseBtn);

    // Dark mode toggle
    const darkBtn = document.createElement('button');
    darkBtn.className = 'canned-collapse-btn';
    darkBtn.textContent = uiState.darkMode ? '☀' : '🌙';
    darkBtn.title = uiState.darkMode ? 'Light mode' : 'Dark mode';
    darkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDarkMode();
    });
    header.appendChild(darkBtn);

    // Dock position cycle button
    const dockBtn = document.createElement('button');
    dockBtn.className = 'canned-collapse-btn';
    const dockIcons = { right: '⊢', left: '⊣', bottom: '⊥', 'sidebar-right': '◫', 'sidebar-left': '◧', float: '❏' };
    const dockLabels = { right: 'Dock right', left: 'Dock left', bottom: 'Dock bottom', 'sidebar-right': 'Sidebar right', 'sidebar-left': 'Sidebar left', float: 'Float' };
    const dock2 = uiState.dockPosition || 'right';
    dockBtn.textContent = dockIcons[dock2] || '⊢';
    dockBtn.title = dockLabels[dock2] || 'Dock right';
    dockBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      cycleDock();
    });
    header.appendChild(dockBtn);

    return header;
  }

  async function toggleCollapse() {
    uiState.collapsed = !uiState.collapsed;
    editorMode = null;
    editingId = null;
    deleteConfirmId = null;
    await window.CannedStorage.saveUIState(uiState);
    render();
  }

  async function toggleDarkMode() {
    uiState.darkMode = !uiState.darkMode;
    await window.CannedStorage.saveUIState(uiState);
    render();
  }

  async function cycleDock() {
    const order = ['right', 'left', 'bottom', 'sidebar-right', 'sidebar-left', 'float'];
    const idx = order.indexOf(uiState.dockPosition || 'right');
    uiState.dockPosition = order[(idx + 1) % order.length];
    await window.CannedStorage.saveUIState(uiState);
    render();
  }

  const SIDEBAR_WIDTH = '340px';
  const SIDEBAR_MARGIN_ATTR = 'data-canned-sidebar';

  function applySidebarMargin(dock) {
    const body = document.body;
    // Clear any previous sidebar margin
    if (body.getAttribute(SIDEBAR_MARGIN_ATTR) === 'right') {
      body.style.marginRight = '';
    }
    if (body.getAttribute(SIDEBAR_MARGIN_ATTR) === 'left') {
      body.style.marginLeft = '';
    }
    body.removeAttribute(SIDEBAR_MARGIN_ATTR);

    if (uiState.collapsed) return;

    if (dock === 'sidebar-right') {
      body.setAttribute(SIDEBAR_MARGIN_ATTR, 'right');
      body.style.marginRight = SIDEBAR_WIDTH;
    } else if (dock === 'sidebar-left') {
      body.setAttribute(SIDEBAR_MARGIN_ATTR, 'left');
      body.style.marginLeft = SIDEBAR_WIDTH;
    }
  }

  // ---------- Toolbar ----------

  function renderToolbar() {
    const toolbar = document.createElement('div');
    toolbar.className = 'canned-toolbar';

    const search = document.createElement('input');
    search.type = 'text';
    search.className = 'canned-search';
    search.placeholder = 'Search messages…';
    search.value = searchQuery;
    search.addEventListener('input', (e) => {
      searchQuery = e.target.value;
      renderListOnly();
    });
    toolbar.appendChild(search);

    const sortBtn = document.createElement('button');
    sortBtn.className = 'canned-sort-btn';
    sortBtn.textContent = sortMode === 'alpha' ? 'A→Z' : '↓ New';
    sortBtn.title = 'Toggle sort: alphabetical / recently updated';
    sortBtn.addEventListener('click', () => {
      sortMode = sortMode === 'recent' ? 'alpha' : 'recent';
      renderListOnly();
    });
    toolbar.appendChild(sortBtn);

    return toolbar;
  }

  // ---------- Add bar ----------

  function renderAddBar() {
    const bar = document.createElement('div');
    bar.className = 'canned-add-bar';

    const btn = document.createElement('button');
    btn.className = 'canned-add-btn';
    btn.textContent = '+ Add Message';
    btn.addEventListener('click', () => {
      editorMode = 'add';
      editingId = null;
      deleteConfirmId = null;
      render();
    });
    bar.appendChild(btn);

    // Export / Import row
    const ioRow = document.createElement('div');
    ioRow.className = 'canned-io-row';

    const exportBtn = document.createElement('button');
    exportBtn.className = 'canned-io-btn';
    exportBtn.textContent = '⬇ Export';
    exportBtn.title = 'Export messages as JSON';
    exportBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const msgs = await window.CannedStorage.loadMessages();
      const json = window.CannedStorage.exportMessages(msgs);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'it-response-messages.json';
      a.click();
      URL.revokeObjectURL(url);
    });
    ioRow.appendChild(exportBtn);

    const importBtn = document.createElement('button');
    importBtn.className = 'canned-io-btn';
    importBtn.textContent = '⬆ Import';
    importBtn.title = 'Import messages from JSON';
    importBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.addEventListener('change', async () => {
        const file = input.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          await window.CannedStorage.importMessages(text, 'merge');
          messages = await window.CannedStorage.loadMessages();
          render();
        } catch (err) {
          console.error('[Canned] Import failed:', err);
        }
      });
      input.click();
    });
    ioRow.appendChild(importBtn);

    bar.appendChild(ioRow);
    return bar;
  }

  // ---------- Message list ----------

  function getFilteredMessages() {
    let list = [...messages];

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.body.toLowerCase().includes(q) ||
          (m.category && m.category.toLowerCase().includes(q))
      );
    }

    if (sortMode === 'alpha') {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else {
      list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    }

    return list;
  }

  function renderList() {
    const listEl = document.createElement('div');
    listEl.className = 'canned-list';

    const filtered = getFilteredMessages();

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'canned-empty';
      empty.textContent = messages.length === 0
        ? 'No messages yet. Add one!'
        : 'No matches found.';
      listEl.appendChild(empty);
    } else {
      filtered.forEach((msg) => {
        listEl.appendChild(renderCard(msg));
      });
    }

    return listEl;
  }

  function renderListOnly() {
    if (!panelEl) return;
    const body = panelEl.querySelector('.canned-body');
    if (!body) return;
    const oldList = body.querySelector('.canned-list');
    const newList = renderList();
    if (oldList) {
      body.replaceChild(newList, oldList);
    } else {
      body.appendChild(newList);
    }
  }

  // ---------- Message card ----------

  function renderCard(msg) {
    const card = document.createElement('div');
    card.className = 'canned-card';

    // Top row: title + category
    const top = document.createElement('div');
    top.className = 'canned-card-top';

    const title = document.createElement('div');
    title.className = 'canned-card-title';
    title.textContent = msg.title;
    top.appendChild(title);

    if (msg.category) {
      const cat = document.createElement('span');
      cat.className = 'canned-card-category';
      cat.textContent = msg.category;
      top.appendChild(cat);
    }

    card.appendChild(top);

    // Body preview
    if (msg.body) {
      const body = document.createElement('div');
      body.className = 'canned-card-body';
      body.textContent = msg.body;
      card.appendChild(body);
    }

    // Actions
    const actions = document.createElement('div');
    actions.className = 'canned-card-actions';

    // Copy
    const copyBtn = createActionBtn('Copy', 'primary', async () => {
      const ok = await window.CannedClipboard.copyToClipboard(msg.body);
      if (ok) {
        copyBtn.textContent = 'Copied!';
        copyBtn.classList.add('copied');
        setTimeout(() => {
          copyBtn.textContent = 'Copy';
          copyBtn.classList.remove('copied');
        }, 1500);
      }
    });
    actions.appendChild(copyBtn);

    // Insert
    actions.appendChild(
      createActionBtn('Insert', '', () => {
        uiState.collapsed = true;
        window.CannedStorage.saveUIState(uiState);
        render();
        // Small delay so the panel collapses before targeting mode starts
        setTimeout(() => {
          window.CannedTargeting.activate(msg.body, shadowRoot, (inserted) => {
            // Re-expand after insertion or cancel
            uiState.collapsed = false;
            window.CannedStorage.saveUIState(uiState);
            render();
          });
        }, 150);
      })
    );

    // Edit
    actions.appendChild(
      createActionBtn('Edit', '', () => {
        editorMode = 'edit';
        editingId = msg.id;
        deleteConfirmId = null;
        render();
      })
    );

    // Duplicate
    actions.appendChild(
      createActionBtn('Dup', '', async () => {
        await window.CannedStorage.duplicateMessage(msg.id);
        messages = await window.CannedStorage.loadMessages();
        render();
      })
    );

    // Delete
    actions.appendChild(
      createActionBtn('Del', 'danger', () => {
        deleteConfirmId = msg.id;
        render();
      })
    );

    card.appendChild(actions);
    return card;
  }

  function createActionBtn(label, extraClass, handler) {
    const btn = document.createElement('button');
    btn.className = 'canned-card-btn' + (extraClass ? ' ' + extraClass : '');
    btn.textContent = label;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      handler();
    });
    return btn;
  }

  // ---------- Editor ----------

  function renderEditor() {
    const editor = document.createElement('div');
    editor.className = 'canned-editor';

    const heading = document.createElement('div');
    heading.className = 'canned-editor-title';
    heading.textContent = editorMode === 'add' ? 'New Message' : 'Edit Message';
    editor.appendChild(heading);

    const existing = editorMode === 'edit' ? messages.find((m) => m.id === editingId) : null;

    // Title field
    editor.appendChild(makeLabel('Title'));
    const titleInput = document.createElement('input');
    titleInput.type = 'text';
    titleInput.value = existing ? existing.title : '';
    titleInput.placeholder = 'Message title';
    editor.appendChild(titleInput);

    // Body field
    editor.appendChild(makeLabel('Body'));
    const bodyInput = document.createElement('textarea');
    bodyInput.value = existing ? existing.body : '';
    bodyInput.placeholder = 'Message body text';
    editor.appendChild(bodyInput);

    // Category field
    editor.appendChild(makeLabel('Category (optional)'));
    const catInput = document.createElement('input');
    catInput.type = 'text';
    catInput.value = existing ? existing.category : '';
    catInput.placeholder = 'e.g. Support, Sales';
    editor.appendChild(catInput);

    // Buttons
    const buttons = document.createElement('div');
    buttons.className = 'canned-editor-buttons';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'canned-editor-btn cancel';
    cancelBtn.textContent = 'Cancel';
    cancelBtn.addEventListener('click', () => {
      editorMode = null;
      editingId = null;
      render();
    });
    buttons.appendChild(cancelBtn);

    const saveBtn = document.createElement('button');
    saveBtn.className = 'canned-editor-btn save';
    saveBtn.textContent = 'Save';
    saveBtn.addEventListener('click', async () => {
      const title = titleInput.value.trim();
      const body = bodyInput.value;
      const category = catInput.value.trim();

      if (!title) {
        titleInput.style.borderColor = '#f87171';
        titleInput.focus();
        return;
      }

      try {
        if (editorMode === 'add') {
          await window.CannedStorage.addMessage({ title, body, category });
        } else {
          await window.CannedStorage.updateMessage(editingId, { title, body, category });
        }
        messages = await window.CannedStorage.loadMessages();
        editorMode = null;
        editingId = null;
        render();
      } catch (err) {
        console.error('[Canned] Save failed:', err);
      }
    });
    buttons.appendChild(saveBtn);

    editor.appendChild(buttons);
    return editor;
  }

  function makeLabel(text) {
    const label = document.createElement('label');
    label.textContent = text;
    return label;
  }

  // ---------- Delete confirmation ----------

  function renderDeleteConfirm() {
    const bar = document.createElement('div');
    bar.className = 'canned-confirm';

    const msg = messages.find((m) => m.id === deleteConfirmId);
    const text = document.createElement('span');
    text.className = 'canned-confirm-text';
    text.textContent = msg ? 'Delete "' + msg.title + '"?' : 'Delete this message?';
    bar.appendChild(text);

    const noBtn = document.createElement('button');
    noBtn.className = 'canned-confirm-btn no';
    noBtn.textContent = 'No';
    noBtn.addEventListener('click', () => {
      deleteConfirmId = null;
      render();
    });
    bar.appendChild(noBtn);

    const yesBtn = document.createElement('button');
    yesBtn.className = 'canned-confirm-btn yes';
    yesBtn.textContent = 'Yes';
    yesBtn.addEventListener('click', async () => {
      try {
        await window.CannedStorage.deleteMessage(deleteConfirmId);
        messages = await window.CannedStorage.loadMessages();
      } catch (err) {
        console.error('[Canned] Delete failed:', err);
      }
      deleteConfirmId = null;
      render();
    });
    bar.appendChild(yesBtn);

    return bar;
  }

  // ---------- Dragging ----------

  function setupDrag() {
    if (!panelEl) return;
    const header = panelEl.querySelector('.canned-header');
    if (!header) return;

    // Dragging only available in float mode
    const dock = uiState.dockPosition || 'right';
    if (dock !== 'float') {
      header.style.cursor = 'default';
      return;
    }

    header.addEventListener('mousedown', (e) => {
      // Don't drag if clicking a button
      if (e.target.closest('button')) return;

      e.preventDefault();
      const rect = panelEl.getBoundingClientRect();
      dragState = {
        startX: e.clientX,
        startY: e.clientY,
        origLeft: rect.left,
        origTop: rect.top
      };

      // Switch to left/top positioning for dragging
      panelEl.style.right = 'auto';
      panelEl.style.left = rect.left + 'px';
      panelEl.style.top = rect.top + 'px';

      document.addEventListener('mousemove', onDragMove, true);
      document.addEventListener('mouseup', onDragEnd, true);
    });
  }

  function onDragMove(e) {
    if (!dragState || !panelEl) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const newLeft = dragState.origLeft + dx;
    const newTop = dragState.origTop + dy;
    panelEl.style.left = newLeft + 'px';
    panelEl.style.top = Math.max(0, newTop) + 'px';
  }

  async function onDragEnd(e) {
    document.removeEventListener('mousemove', onDragMove, true);
    document.removeEventListener('mouseup', onDragEnd, true);

    if (!panelEl) { dragState = null; return; }

    const rect = panelEl.getBoundingClientRect();
    uiState.position = { x: Math.round(rect.left), y: Math.round(rect.top) };
    dragState = null;

    await window.CannedStorage.saveUIState(uiState);
  }

  // ---------- External API ----------

  function toggle() {
    toggleCollapse();
  }

  function show() {
    if (uiState.collapsed) toggleCollapse();
  }

  function hide() {
    if (!uiState.collapsed) toggleCollapse();
  }

  async function setFloatingEnabled(enabled) {
    uiState.floatingEnabled = enabled;
    await window.CannedStorage.saveUIState(uiState);
    render();
  }

  function isFloatingEnabled() {
    return uiState.floatingEnabled !== false;
  }

  // Listen for storage changes (e.g. floatingEnabled toggled from side panel)
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.uiState && changes.uiState.newValue) {
      const newState = changes.uiState.newValue;
      const needsRerender =
        newState.floatingEnabled !== uiState.floatingEnabled ||
        newState.darkMode !== uiState.darkMode;
      uiState = { ...uiState, ...newState };
      if (needsRerender) render();
    }
  });

  window.CannedPanel = { init, toggle, show, hide, setFloatingEnabled, isFloatingEnabled };
})();
