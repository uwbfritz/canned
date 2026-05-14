(function () {
  'use strict';

  const STORAGE_KEY_MESSAGES = 'messages';
  const STORAGE_KEY_UI = 'uiState';

  const DEFAULT_UI_STATE = {
    collapsed: true,
    position: { x: -1, y: 100 },
    dockPosition: 'right', // 'right' | 'left' | 'bottom' | 'sidebar-right' | 'sidebar-left' | 'float'
    darkMode: false,
    floatingEnabled: true
  };

  function generateId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return 'msg-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function storageGet(keys) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(keys, (result) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve(result);
        }
      });
    });
  }

  function storageSet(data) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set(data, () => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
        } else {
          resolve();
        }
      });
    });
  }

  function validateMessage(msg) {
    if (!msg || typeof msg !== 'object') return false;
    if (typeof msg.title !== 'string' || msg.title.trim() === '') return false;
    if (typeof msg.body !== 'string') return false;
    return true;
  }

  async function loadMessages() {
    try {
      const result = await storageGet(STORAGE_KEY_MESSAGES);
      const messages = result[STORAGE_KEY_MESSAGES];
      return Array.isArray(messages) ? messages : [];
    } catch (err) {
      console.error('[Canned] Failed to load messages:', err);
      return [];
    }
  }

  async function saveMessages(messages) {
    try {
      await storageSet({ [STORAGE_KEY_MESSAGES]: messages });
      return true;
    } catch (err) {
      console.error('[Canned] Failed to save messages:', err);
      return false;
    }
  }

  async function addMessage({ title, body, category }) {
    if (!validateMessage({ title, body })) {
      throw new Error('Invalid message: title is required.');
    }
    const now = new Date().toISOString();
    const msg = {
      id: generateId(),
      title: title.trim(),
      body: body || '',
      category: (category || '').trim(),
      createdAt: now,
      updatedAt: now
    };
    const messages = await loadMessages();
    messages.unshift(msg);
    const ok = await saveMessages(messages);
    if (!ok) throw new Error('Failed to save new message.');
    return msg;
  }

  async function updateMessage(id, updates) {
    const messages = await loadMessages();
    const idx = messages.findIndex((m) => m.id === id);
    if (idx === -1) throw new Error('Message not found: ' + id);

    const existing = messages[idx];
    const updated = {
      ...existing,
      title: updates.title !== undefined ? updates.title.trim() : existing.title,
      body: updates.body !== undefined ? updates.body : existing.body,
      category: updates.category !== undefined ? updates.category.trim() : existing.category,
      updatedAt: new Date().toISOString()
    };

    if (!validateMessage(updated)) {
      throw new Error('Invalid message: title is required.');
    }

    messages[idx] = updated;
    const ok = await saveMessages(messages);
    if (!ok) throw new Error('Failed to save updated message.');
    return updated;
  }

  async function deleteMessage(id) {
    const messages = await loadMessages();
    const filtered = messages.filter((m) => m.id !== id);
    if (filtered.length === messages.length) {
      throw new Error('Message not found: ' + id);
    }
    const ok = await saveMessages(filtered);
    if (!ok) throw new Error('Failed to delete message.');
    return true;
  }

  async function duplicateMessage(id) {
    const messages = await loadMessages();
    const source = messages.find((m) => m.id === id);
    if (!source) throw new Error('Message not found: ' + id);

    const now = new Date().toISOString();
    const copy = {
      ...source,
      id: generateId(),
      title: source.title + ' (copy)',
      createdAt: now,
      updatedAt: now
    };

    const idx = messages.findIndex((m) => m.id === id);
    messages.splice(idx + 1, 0, copy);
    const ok = await saveMessages(messages);
    if (!ok) throw new Error('Failed to duplicate message.');
    return copy;
  }

  async function loadUIState() {
    try {
      const result = await storageGet(STORAGE_KEY_UI);
      const state = result[STORAGE_KEY_UI];
      if (state && typeof state === 'object') {
        return { ...DEFAULT_UI_STATE, ...state };
      }
      return { ...DEFAULT_UI_STATE };
    } catch (err) {
      console.error('[Canned] Failed to load UI state:', err);
      return { ...DEFAULT_UI_STATE };
    }
  }

  async function saveUIState(state) {
    try {
      await storageSet({ [STORAGE_KEY_UI]: state });
      return true;
    } catch (err) {
      console.error('[Canned] Failed to save UI state:', err);
      return false;
    }
  }

  function exportMessages(messageList) {
    const data = {
      exportVersion: 1,
      exportedAt: new Date().toISOString(),
      messages: messageList
    };
    return JSON.stringify(data, null, 2);
  }

  function parseImport(jsonString) {
    const data = JSON.parse(jsonString);
    let importedMessages;

    if (data.exportVersion && Array.isArray(data.messages)) {
      importedMessages = data.messages;
    } else if (Array.isArray(data)) {
      importedMessages = data;
    } else {
      throw new Error('Unrecognized import format.');
    }

    const now = new Date().toISOString();
    return importedMessages.map((m) => ({
      id: generateId(),
      title: (m.title || '').trim() || 'Untitled',
      body: m.body || '',
      category: (m.category || '').trim(),
      createdAt: m.createdAt || now,
      updatedAt: m.updatedAt || now
    }));
  }

  async function importMessages(jsonString, mode) {
    const parsed = parseImport(jsonString);
    if (mode === 'replace') {
      const ok = await saveMessages(parsed);
      if (!ok) throw new Error('Failed to save imported messages.');
      return parsed.length;
    }
    // Default: merge (append)
    const existing = await loadMessages();
    const merged = [...existing, ...parsed];
    const ok = await saveMessages(merged);
    if (!ok) throw new Error('Failed to save imported messages.');
    return parsed.length;
  }

  window.CannedStorage = {
    loadMessages,
    saveMessages,
    addMessage,
    updateMessage,
    deleteMessage,
    duplicateMessage,
    loadUIState,
    saveUIState,
    exportMessages,
    importMessages
  };
})();
