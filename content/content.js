(function () {
  'use strict';

  // Prevent double-initialization
  if (document.querySelector('#canned-messages-host')) return;

  const host = document.createElement('div');
  host.id = 'canned-messages-host';
  host.style.cssText = 'all: initial !important; position: fixed !important; z-index: 2147483647 !important; top: 0 !important; left: 0 !important; width: 0 !important; height: 0 !important; overflow: visible !important; pointer-events: none !important;';
  document.body.appendChild(host);

  const shadow = host.attachShadow({ mode: 'open' });

  // Load Inter font from Google Fonts (works inside Shadow DOM via @import in page)
  const fontLink = document.createElement('link');
  fontLink.rel = 'stylesheet';
  fontLink.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
  document.head.appendChild(fontLink);

  // Load scoped CSS
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = chrome.runtime.getURL('content/panel.css');
  shadow.appendChild(link);

  // Wait for CSS to load then initialize panel
  link.addEventListener('load', () => {
    window.CannedPanel.init(shadow);
  });

  // Fallback in case load event doesn't fire
  setTimeout(() => {
    if (!shadow.querySelector('.canned-panel')) {
      window.CannedPanel.init(shadow);
    }
  }, 500);

  // Listen for messages from background service worker
  // 'toggle-panel' = toggle floating UI, 'activate-targeting' = enter insert mode
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.action === 'toggle-panel') {
      window.CannedPanel.toggle();
      sendResponse({ ok: true });
    }
    if (msg && msg.action === 'activate-targeting' && msg.body) {
      window.CannedTargeting.activate(msg.body, shadow, () => {});
      sendResponse({ ok: true });
    }
  });
})();
