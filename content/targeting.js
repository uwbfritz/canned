(function () {
  'use strict';

  const HIGHLIGHT_STYLE = 'outline: 3px solid #6366f1 !important; outline-offset: 2px !important; cursor: crosshair !important;';
  const HIGHLIGHT_ATTR = 'data-canned-highlight';

  let active = false;
  let pendingText = '';
  let onComplete = null;
  let bannerEl = null;
  let highlighted = null;

  const VALID_SELECTOR = [
    'textarea',
    'input[type="text"]',
    'input[type="email"]',
    'input[type="search"]',
    'input:not([type])',
    '[contenteditable="true"]',
    '[contenteditable=""]',
    '[role="textbox"]'
  ].join(', ');

  function isEditableTarget(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.matches(VALID_SELECTOR)) return true;
    // Check for contenteditable inherited
    if (el.isContentEditable) return true;
    return false;
  }

  function findEditableAncestor(el) {
    let node = el;
    while (node && node !== document.body) {
      if (isEditableTarget(node)) return node;
      node = node.parentElement;
    }
    return null;
  }

  function addHighlight(el) {
    if (highlighted === el) return;
    removeHighlight();
    highlighted = el;
    el.setAttribute(HIGHLIGHT_ATTR, '');
    el.style.cssText += HIGHLIGHT_STYLE;
  }

  function removeHighlight() {
    if (highlighted) {
      highlighted.removeAttribute(HIGHLIGHT_ATTR);
      highlighted.style.outline = '';
      highlighted.style.outlineOffset = '';
      highlighted.style.cursor = '';
      highlighted = null;
    }
  }

  function showBanner(shadowRoot) {
    bannerEl = document.createElement('div');
    bannerEl.className = 'canned-targeting-banner';
    bannerEl.textContent = 'Click a field to insert. Press Esc to cancel.';
    shadowRoot.appendChild(bannerEl);
  }

  function removeBanner() {
    if (bannerEl && bannerEl.parentNode) {
      bannerEl.parentNode.removeChild(bannerEl);
    }
    bannerEl = null;
  }

  function insertIntoField(el, text) {
    if (el.matches('textarea, input')) {
      insertIntoInput(el, text);
    } else if (el.isContentEditable) {
      insertIntoContentEditable(el, text);
    }
  }

  function insertIntoInput(el, text) {
    el.focus();
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const before = el.value.slice(0, start);
    const after = el.value.slice(end);
    el.value = before + text + after;
    const newPos = start + text.length;
    el.setSelectionRange(newPos, newPos);

    // Fire events for framework compatibility
    dispatchInputEvents(el);
  }

  function insertIntoContentEditable(el, text) {
    el.focus();
    const sel = window.getSelection();

    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      // Only use the range if it's inside the target element
      if (el.contains(range.startContainer)) {
        range.deleteContents();
        const textNode = document.createTextNode(text);
        range.insertNode(textNode);
        range.setStartAfter(textNode);
        range.setEndAfter(textNode);
        sel.removeAllRanges();
        sel.addRange(range);
      } else {
        appendToElement(el, text);
      }
    } else {
      appendToElement(el, text);
    }

    dispatchInputEvents(el);
  }

  function appendToElement(el, text) {
    const textNode = document.createTextNode(text);
    el.appendChild(textNode);
    // Place cursor at end
    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.setStartAfter(textNode);
      range.setEndAfter(textNode);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  }

  function dispatchInputEvents(el) {
    // Comprehensive event dispatching for React, Vue, Angular etc.
    el.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
    el.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
    el.dispatchEvent(new InputEvent('input', {
      bubbles: true,
      cancelable: true,
      inputType: 'insertText',
      data: null
    }));

    // React 16+ uses its own internal value tracker — force update
    const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype, 'value'
    )?.set;
    const nativeTextareaValueSetter = Object.getOwnPropertyDescriptor(
      window.HTMLTextAreaElement.prototype, 'value'
    )?.set;

    if (el.matches('input') && nativeInputValueSetter) {
      nativeInputValueSetter.call(el, el.value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (el.matches('textarea') && nativeTextareaValueSetter) {
      nativeTextareaValueSetter.call(el, el.value);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  // --- Event handlers ---

  function onMouseOver(e) {
    if (!active) return;
    const target = findEditableAncestor(e.target);
    if (target) {
      addHighlight(target);
    } else {
      removeHighlight();
    }
  }

  function onMouseOut(e) {
    if (!active) return;
    // Only remove if we're leaving the highlighted element entirely
    if (highlighted && !highlighted.contains(e.relatedTarget)) {
      removeHighlight();
    }
  }

  function onClick(e) {
    if (!active) return;
    const target = findEditableAncestor(e.target);
    if (target) {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      removeHighlight();
      insertIntoField(target, pendingText);
      deactivate();
      if (onComplete) onComplete(true);
    }
  }

  function onKeyDown(e) {
    if (!active) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      deactivate();
      if (onComplete) onComplete(false);
    }
  }

  function activate(text, shadowRoot, callback) {
    if (active) deactivate();
    active = true;
    pendingText = text;
    onComplete = callback || null;

    showBanner(shadowRoot);

    document.addEventListener('mouseover', onMouseOver, true);
    document.addEventListener('mouseout', onMouseOut, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('keydown', onKeyDown, true);
  }

  function deactivate() {
    active = false;
    pendingText = '';
    removeHighlight();
    removeBanner();

    document.removeEventListener('mouseover', onMouseOver, true);
    document.removeEventListener('mouseout', onMouseOut, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKeyDown, true);
  }

  function isActive() {
    return active;
  }

  window.CannedTargeting = { activate, deactivate, isActive };
})();
