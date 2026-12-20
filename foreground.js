(() => {
  if (globalThis.__localTranslatorInstalled) {
    return;
  }
  globalThis.__localTranslatorInstalled = true;

  const pendingSelections = new Map();
  let pendingStatus;
  let lastTranslation = null;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message.type === "TRANSLATOR_CAPTURE_SELECTION") {
      console.log("[Tradutor Local] Solicitada captura da seleção");
      sendResponse(captureSelection());
      return false;
    }
    if (message.type === "TRANSLATOR_REPLACE_SELECTION") {
      console.log("[Tradutor Local] Solicitada substituição da seleção traduzida");
      const pending = pendingSelections.get(message.pendingId);
      const replaced = replaceSelection(message.pendingId, message.text);
      if (replaced && pending) {
        if (message.restore) {
          lastTranslation = null;
        } else {
          lastTranslation = { original: pending.text, translated: message.text };
        }
      }
      sendResponse({ replaced });
      return false;
    }
    if (message.type === "TRANSLATOR_STATUS") {
      showStatus(message.message, message.statusType);
      sendResponse({ shown: true });
      return false;
    }
    return false;
  });

  function captureSelection() {
    const element = document.activeElement;

    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      if (typeof element.selectionStart !== "number" || typeof element.selectionEnd !== "number") {
        return { text: "" };
      }

      const start = element.selectionStart;
      const end = element.selectionEnd;
      if (start === end) {
        return { text: "" };
      }

      const pendingId = crypto.randomUUID();
      pendingSelections.set(pendingId, {
        kind: "field",
        element,
        start,
        end,
        value: element.value,
        text: element.value.slice(start, end)
      });
      return { pendingId, text: element.value.slice(start, end),
        original: lastTranslation?.translated === element.value.slice(start, end) ? lastTranslation.original : null };
    }

    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) {
      return { text: "" };
    }

    const range = selection.getRangeAt(0);
    const text = range.toString();
    if (!text) {
      return { text: "" };
    }

    const pendingId = crypto.randomUUID();
    pendingSelections.set(pendingId, {
      kind: "range",
      range: range.cloneRange(),
      text
    });
    return { pendingId, text,
      original: lastTranslation?.translated === text ? lastTranslation.original : null };
  }

  function replaceSelection(pendingId, translatedText) {
    if (typeof translatedText !== "string") {
      return false;
    }

    const pending = pendingSelections.get(pendingId);
    pendingSelections.delete(pendingId);
    if (!pending) {
      return false;
    }

    if (pending.kind === "field") {
      if (pending.element !== document.activeElement || pending.element.value !== pending.value) {
        return false;
      }

      const start = pending.element.selectionStart;
      const end = pending.element.selectionEnd;
      if (start !== pending.start || end !== pending.end) {
        return false;
      }

      const currentValue = pending.element.value;
      pending.element.setRangeText(translatedText, start, end, "end");
      pending.element.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        inputType: "insertText",
        data: translatedText
      }));
      pending.element.dispatchEvent(new Event("change", { bubbles: true }));
      return pending.element.value !== currentValue;
    }

    if (pending.kind === "range") {
      const selection = window.getSelection();
      if (!selection || pending.range.toString() !== pending.text) {
        return false;
      }

      pending.range.deleteContents();
      const textNode = document.createTextNode(translatedText);
      pending.range.insertNode(textNode);
      selection.removeAllRanges();
      const nextRange = document.createRange();
      nextRange.selectNodeContents(textNode);
      selection.addRange(nextRange);
      return true;
    }

    return false;
  }

  function showStatus(message, statusType) {
    if (!pendingStatus) {
      pendingStatus = document.createElement("div");
      pendingStatus.style.cssText =
        "position:fixed;right:16px;bottom:16px;z-index:2147483647;" +
        "max-width:min(360px,calc(100vw - 32px));padding:10px 14px;" +
        "border-radius:8px;color:#fff;background:#333;" +
        "box-shadow:0 4px 16px rgba(0,0,0,.25);font:14px sans-serif";
      document.documentElement.appendChild(pendingStatus);
    }

    const colors = {
      loading: "#3d67a5",
      success: "#287a42",
      error: "#b43b3b"
    };
    pendingStatus.style.background = colors[statusType] || "#333";
    pendingStatus.textContent = message;
    pendingStatus.hidden = false;

    clearTimeout(pendingStatus.hideTimer);
    if (statusType !== "loading") {
      pendingStatus.hideTimer = setTimeout(() => {
        pendingStatus.hidden = true;
      }, 4000);
    }
  }
})();
