// Open the side panel when the extension action icon is clicked
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// Handle messages from the side panel (e.g. insert-message)
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.action === 'insert-message' && msg.body) {
    handleInsert(msg.body).then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true; // keep channel open for async response
  }
});

async function handleInsert(body) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) throw new Error('No active tab');

  // Try sending to existing content script first
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'activate-targeting', body });
    return;
  } catch (_) {
    // Content script not ready — inject it
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [
        'lib/storage.js',
        'lib/clipboard.js',
        'content/targeting.js',
        'content/panel.js',
        'content/content.js'
      ]
    });
    // Small delay for content script to initialize
    await new Promise((r) => setTimeout(r, 300));
    await chrome.tabs.sendMessage(tab.id, { action: 'activate-targeting', body });
  } catch (err) {
    console.warn('[Canned] Cannot inject/insert into this tab:', err.message);
    throw err;
  }
}

// Fallback: also listen for action click to toggle content script panel
// (only fires if openPanelOnActionClick is not supported)
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'toggle-panel' });
  } catch (_) {
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: [
          'lib/storage.js',
          'lib/clipboard.js',
          'content/targeting.js',
          'content/panel.js',
          'content/content.js'
        ]
      });
    } catch (err) {
      console.warn('[Canned] Cannot inject into this tab:', err.message);
    }
  }
});
