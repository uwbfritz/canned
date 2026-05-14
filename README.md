# IT Response Messages — Chrome Extension

A lightweight Chrome/Chromium extension for creating, managing, and quickly inserting canned IT response messages into any text field on the web.

**Author:** Bill Fritz (bfritz@uw.edu)

## Features

- **Floating panel** — always-available UI on every page, draggable (when floating) and collapsible
- **Chrome Side Panel** — native browser sidebar UI for managing messages; opens on extension icon click
- **Dockable** — dock the panel to the right edge, left edge, bottom, or let it float freely
- **Dark mode** — toggle between light and dark themes; preference is persisted
- **CRUD** — create, edit, duplicate, and delete canned messages
- **Search & sort** — filter by title, body, or category; sort alphabetically or by recent
- **Copy to clipboard** — one-click copy with visual feedback
- **Insert into fields** — targeting mode highlights editable fields; click to insert at cursor position
- **Framework-friendly** — dispatches proper input/change events for React, Vue, Angular, etc.
- **Persistent** — messages and UI state saved locally via `chrome.storage.local`
- **Style-isolated** — Shadow DOM prevents CSS conflicts with host pages
- **No backend** — everything runs locally, no accounts or cloud services

## File Structure

```
canned/
├── manifest.json                 # Manifest V3 configuration
├── README.md                     # This file
├── icons/
│   ├── icon16.png                # Toolbar icon
│   ├── icon48.png                # Extension management icon
│   └── icon128.png               # Chrome Web Store icon
├── background/
│   └── service-worker.js         # Handles extension icon click → toggle panel
├── content/
│   ├── content.js                # Entry point — bootstraps Shadow DOM
│   ├── panel.js                  # Panel UI rendering, events, drag, collapse
│   ├── targeting.js              # Insert-targeting mode (hover, click, insert)
│   └── panel.css                 # All panel styles (scoped in Shadow DOM)
└── lib/
    ├── storage.js                # chrome.storage.local CRUD helpers
    └── clipboard.js              # Copy-to-clipboard with fallback
```

## Installation

1. Clone or download this repository.
2. Open Chrome (or Edge, Brave, etc.) and navigate to `chrome://extensions/`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked**.
5. Select the `canned/` directory (the folder containing `manifest.json`).
6. The extension icon appears in the toolbar. Pin it for easy access.

## Usage

- **Toggle panel**: Click the extension icon in the toolbar, or use the collapse/expand button on the panel header.
- **Dock the panel**: Click the dock button in the header to cycle through: right → left → bottom → sidebar right → sidebar left → float. Sidebar modes push the page content aside; dock modes overlay on top.
- **Dark mode**: Click the 🌙/☀ button in the header to toggle dark mode.
- **Add a message**: Expand the panel → click "+ Add Message" → fill in title, body, and optional category → click "Save".
- **Edit a message**: Click "Edit" on a message card → modify fields → click "Save".
- **Delete a message**: Click "Del" → confirm in the confirmation bar.
- **Duplicate a message**: Click "Dup" to create a copy.
- **Copy to clipboard**: Click "Copy" — the button briefly shows "Copied!".
- **Insert into a field**: Click "Insert" → the panel collapses and enters targeting mode → hover over editable fields (they get highlighted) → click a field to insert the message → press `Esc` to cancel.
- **Search**: Type in the search box to filter by title, body, or category.
- **Sort**: Click the sort button to toggle between "recently updated" and "alphabetical".
- **Drag**: Click and drag the panel header to reposition.

## Testing Checklist

- [ ] Load unpacked extension — no errors in `chrome://extensions/`
- [ ] Panel appears on a webpage (e.g., `https://example.com`)
- [ ] Panel starts collapsed; click collapse button to expand
- [ ] Add a new message with title, body, and category
- [ ] Message appears in the list
- [ ] Edit the message — changes persist after page reload
- [ ] Duplicate the message — copy appears below original
- [ ] Delete the duplicate — confirmation prompt, then removal
- [ ] Search filters messages correctly
- [ ] Sort toggles between alphabetical and recent
- [ ] Copy button copies body text to clipboard (paste to verify)
- [ ] Insert button enters targeting mode with instruction banner
- [ ] Hover highlights `<textarea>`, `<input>`, and `contenteditable` elements
- [ ] Click a highlighted field — message text is inserted
- [ ] Press Esc during targeting mode — mode cancels cleanly
- [ ] Dock right — panel snaps to right viewport edge, full height
- [ ] Dock left — panel snaps to left viewport edge
- [ ] Dock bottom — panel snaps to bottom, full width
- [ ] Sidebar right — panel pushes page content left, sits in freed space
- [ ] Sidebar left — panel pushes page content right, sits in freed space
- [ ] Float mode — panel is freely draggable
- [ ] Dock position persists after page reload
- [ ] Dark mode toggle switches theme
- [ ] Dark mode preference persists after page reload
- [ ] Drag the panel (float mode) — new position persists after page reload
- [ ] Collapse state persists after page reload
- [ ] Click extension icon — Chrome side panel opens with full message management UI
- [ ] Side panel: add, edit, delete, duplicate, search, sort all work
- [ ] Side panel: Copy button copies to clipboard
- [ ] Side panel: Insert button activates targeting mode on the page
- [ ] Side panel: dark mode toggle syncs with floating panel preference
- [ ] Side panel: storage changes sync live between side panel and floating panel
- [ ] Click extension toolbar icon — toggles panel visibility (fallback)
- [ ] Test on multiple sites (Gmail compose, GitHub issue, Google search, etc.)

## Storage Schema

```json
{
  "messages": [
    {
      "id": "uuid-string",
      "title": "Greeting",
      "body": "Hello! Thanks for reaching out.",
      "category": "Support",
      "createdAt": "2025-01-01T00:00:00.000Z",
      "updatedAt": "2025-01-01T00:00:00.000Z"
    }
  ],
  "uiState": {
    "collapsed": true,
    "position": { "x": -1, "y": 100 },
    "dockPosition": "right",
    "darkMode": false
  }
}
```

## Permissions

| Permission       | Reason                                                  |
| ---------------- | ------------------------------------------------------- |
| `storage`        | Persist messages and UI state locally                   |
| `activeTab`      | Access the current tab for content script injection     |
| `clipboardWrite` | Copy message text to clipboard                        |
| `sidePanel`      | Show the extension in Chrome's native side panel      |

No host permissions or remote data access required.

## Known Limitations

- **Complex rich-text editors** (Google Docs, Notion, Figma) use custom rendering (Canvas, virtual DOM) that doesn't expose standard editable elements. Insertion may not work in these editors.
- **Cross-origin iframes**: Fields inside iframes from different origins cannot be targeted due to browser security restrictions.
- **Strict CSP sites**: A few sites with very strict Content Security Policies may block the content script or inline styles, though Shadow DOM mitigates most issues.
- **`chrome://` and `edge://` pages**: Extensions cannot inject content scripts into browser-internal pages.
- **PDF viewers and browser-native pages**: Same restriction as above.
- **Cursor position in contenteditable**: If no selection exists inside the target element, text is appended at the end rather than at a specific cursor position.

## Browser Compatibility

Built for Chrome/Chromium Manifest V3. Works in:
- Google Chrome 102+
- Microsoft Edge 102+
- Brave (latest)
- Other Chromium-based browsers supporting MV3

Firefox uses a different extension model and is not supported without modifications.

## License

MIT
