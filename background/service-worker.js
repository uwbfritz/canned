chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { action: 'toggle-panel' });
  } catch (_) {
    // Content script may not be injected yet — inject it first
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
