// Open the side panel when the extension action icon is clicked
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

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
