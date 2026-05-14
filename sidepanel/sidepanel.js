(function () {
  'use strict';

  // --- State ---
  let messages = [];
  let searchQuery = '';
  let sortMode = 'recent';
  let editorMode = null; // null | 'add' | 'edit'
  let editingId = null;
  let deleteConfirmId = null;
  let darkMode = false;

  // --- DOM refs ---
  const app = document.getElementById('app');
  const searchBox = document.getElementById('searchBox');
  const sortBtn = document.getElementById('sortBtn');
  const addBtn = document.getElementById('addBtn');
  const editor = document.getElementById('editor');
  const editorTitle = document.getElementById('editorTitle');
  const edTitle = document.getElementById('edTitle');
  const edBody = document.getElementById('edBody');
  const edCategory = document.getElementById('edCategory');
  const edSave = document.getElementById('edSave');
  const edCancel = document.getElementById('edCancel');
  const confirmBar = document.getElementById('confirmBar');
  const confirmText = document.getElementById('confirmText');
  const confirmYes = document.getElementById('confirmYes');
  const confirmNo = document.getElementById('confirmNo');
  const messageList = document.getElementById('messageList');
  const darkToggle = document.getElementById('darkToggle');
  const floatingToggle = document.getElementById('floatingToggle');
  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importFile = document.getElementById('importFile');

  // --- Init ---
  let floatingEnabled = true;

  async function init() {
    messages = await window.CannedStorage.loadMessages();
    const uiState = await window.CannedStorage.loadUIState();
    darkMode = uiState.darkMode || false;
    floatingEnabled = uiState.floatingEnabled !== false;
    applyDarkMode();
    applyFloatingToggle();
    renderList();
  }

  // --- Dark mode ---
  function applyDarkMode() {
    document.body.classList.toggle('dark', darkMode);
    darkToggle.textContent = darkMode ? '☀' : '🌙';
    darkToggle.title = darkMode ? 'Light mode' : 'Dark mode';
  }

  darkToggle.addEventListener('click', async () => {
    darkMode = !darkMode;
    applyDarkMode();
    const uiState = await window.CannedStorage.loadUIState();
    uiState.darkMode = darkMode;
    await window.CannedStorage.saveUIState(uiState);
  });

  // --- Floating panel toggle ---
  function applyFloatingToggle() {
    floatingToggle.textContent = floatingEnabled ? '💬' : '🚫';
    floatingToggle.title = floatingEnabled ? 'Hide floating panel on pages' : 'Show floating panel on pages';
    floatingToggle.style.opacity = floatingEnabled ? '1' : '0.5';
  }

  floatingToggle.addEventListener('click', async () => {
    floatingEnabled = !floatingEnabled;
    applyFloatingToggle();
    const uiState = await window.CannedStorage.loadUIState();
    uiState.floatingEnabled = floatingEnabled;
    await window.CannedStorage.saveUIState(uiState);
  });

  // --- Search ---
  searchBox.addEventListener('input', () => {
    searchQuery = searchBox.value;
    renderList();
  });

  // --- Sort ---
  sortBtn.addEventListener('click', () => {
    sortMode = sortMode === 'recent' ? 'alpha' : 'recent';
    sortBtn.textContent = sortMode === 'alpha' ? 'A→Z' : '↓ New';
    renderList();
  });

  // --- Add ---
  addBtn.addEventListener('click', () => {
    editorMode = 'add';
    editingId = null;
    showEditor();
  });

  // --- Export / Import ---
  exportBtn.addEventListener('click', async () => {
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

  importBtn.addEventListener('click', () => {
    importFile.click();
  });

  importFile.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const count = await window.CannedStorage.importMessages(text, 'merge');
      messages = await window.CannedStorage.loadMessages();
      renderList();
      showToast('Imported ' + count + ' message' + (count !== 1 ? 's' : ''));
    } catch (err) {
      showToast('Import failed: ' + err.message);
    }
    importFile.value = '';
  });

  function showToast(text) {
    let toast = document.querySelector('.sp-toast');
    if (toast) toast.remove();
    toast = document.createElement('div');
    toast.className = 'sp-toast';
    toast.textContent = text;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2500);
  }

  // --- Editor ---
  function showEditor() {
    const existing = editorMode === 'edit' ? messages.find((m) => m.id === editingId) : null;
    editorTitle.textContent = editorMode === 'add' ? 'New Message' : 'Edit Message';
    edTitle.value = existing ? existing.title : '';
    edBody.value = existing ? existing.body : '';
    edCategory.value = existing ? existing.category : '';
    edTitle.style.borderColor = '';
    editor.hidden = false;
    edTitle.focus();
  }

  function hideEditor() {
    editor.hidden = true;
    editorMode = null;
    editingId = null;
  }

  edCancel.addEventListener('click', hideEditor);

  edSave.addEventListener('click', async () => {
    const title = edTitle.value.trim();
    const body = edBody.value;
    const category = edCategory.value.trim();

    if (!title) {
      edTitle.style.borderColor = '#f87171';
      edTitle.focus();
      return;
    }

    try {
      if (editorMode === 'add') {
        await window.CannedStorage.addMessage({ title, body, category });
      } else {
        await window.CannedStorage.updateMessage(editingId, { title, body, category });
      }
      messages = await window.CannedStorage.loadMessages();
      hideEditor();
      renderList();
    } catch (err) {
      console.error('[Canned] Save failed:', err);
    }
  });

  // --- Delete confirmation ---
  function showConfirm(id) {
    deleteConfirmId = id;
    const msg = messages.find((m) => m.id === id);
    confirmText.textContent = msg ? 'Delete "' + msg.title + '"?' : 'Delete this message?';
    confirmBar.hidden = false;
  }

  function hideConfirm() {
    deleteConfirmId = null;
    confirmBar.hidden = true;
  }

  confirmNo.addEventListener('click', hideConfirm);

  confirmYes.addEventListener('click', async () => {
    if (!deleteConfirmId) return;
    try {
      await window.CannedStorage.deleteMessage(deleteConfirmId);
      messages = await window.CannedStorage.loadMessages();
    } catch (err) {
      console.error('[Canned] Delete failed:', err);
    }
    hideConfirm();
    renderList();
  });

  // --- Render list ---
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
    messageList.innerHTML = '';
    const filtered = getFilteredMessages();

    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'sp-empty';
      empty.textContent = messages.length === 0 ? 'No messages yet. Add one!' : 'No matches found.';
      messageList.appendChild(empty);
      return;
    }

    filtered.forEach((msg) => messageList.appendChild(renderCard(msg)));
  }

  function renderCard(msg) {
    const card = document.createElement('div');
    card.className = 'sp-card';

    const top = document.createElement('div');
    top.className = 'sp-card-top';

    const title = document.createElement('div');
    title.className = 'sp-card-title';
    title.textContent = msg.title;
    top.appendChild(title);

    if (msg.category) {
      const cat = document.createElement('span');
      cat.className = 'sp-card-category';
      cat.textContent = msg.category;
      top.appendChild(cat);
    }
    card.appendChild(top);

    if (msg.body) {
      const body = document.createElement('div');
      body.className = 'sp-card-body';
      body.textContent = msg.body;
      card.appendChild(body);
    }

    const actions = document.createElement('div');
    actions.className = 'sp-card-actions';

    // Copy
    const copyBtn = makeBtn('Copy', 'primary', async () => {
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

    // Insert (routes through background worker to reach content script)
    actions.appendChild(
      makeBtn('Insert', '', async () => {
        try {
          await chrome.runtime.sendMessage({ action: 'insert-message', body: msg.body });
        } catch (err) {
          console.warn('[Canned] Could not send insert message:', err);
        }
      })
    );

    // Edit
    actions.appendChild(
      makeBtn('Edit', '', () => {
        editorMode = 'edit';
        editingId = msg.id;
        showEditor();
      })
    );

    // Duplicate
    actions.appendChild(
      makeBtn('Dup', '', async () => {
        await window.CannedStorage.duplicateMessage(msg.id);
        messages = await window.CannedStorage.loadMessages();
        renderList();
      })
    );

    // Delete
    actions.appendChild(
      makeBtn('Del', 'danger', () => showConfirm(msg.id))
    );

    card.appendChild(actions);
    return card;
  }

  function makeBtn(label, extraClass, handler) {
    const btn = document.createElement('button');
    btn.className = 'sp-card-btn' + (extraClass ? ' ' + extraClass : '');
    btn.textContent = label;
    btn.addEventListener('click', handler);
    return btn;
  }

  // --- Listen for storage changes (sync between side panel and content script) ---
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.messages) {
      messages = changes.messages.newValue || [];
      renderList();
    }
    if (changes.uiState && changes.uiState.newValue) {
      const newState = changes.uiState.newValue;
      if (newState.darkMode !== undefined && newState.darkMode !== darkMode) {
        darkMode = newState.darkMode;
        applyDarkMode();
      }
      const newFloating = newState.floatingEnabled !== false;
      if (newFloating !== floatingEnabled) {
        floatingEnabled = newFloating;
        applyFloatingToggle();
      }
    }
  });

  init();
})();
