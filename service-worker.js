importScripts("services/prompts.js", "services/ollama.js");

const DEFAULT_SETTINGS = Object.freeze({
  enabled: true,
  language1: "pt",
  language2: "en",
  model: "qwen3.5:9b",
  endpoint: "http://localhost:11434"
});

chrome.runtime.onInstalled.addListener(async () => {
  const current = await chrome.storage.local.get(DEFAULT_SETTINGS);
  await chrome.storage.local.set({
    enabled: current.enabled,
    model: current.model,
    endpoint: current.endpoint
  });
});

chrome.runtime.onStartup.addListener(async () => {
  const settings = await chrome.storage.local.get(DEFAULT_SETTINGS);
  console.log("[Tradutor Local] Aguardando Ollama iniciar após o navegador carregar");
  await waitForOllama(normalizeEndpoint(settings.endpoint), 15, 1000);
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== "OLLAMA_DIAGNOSE") {
    return false;
  }

  chrome.storage.local
    .get(DEFAULT_SETTINGS)
    .then((settings) => diagnoseOllama(
      normalizeEndpoint(message.endpoint || settings.endpoint),
      message.model || settings.model
    ))
    .then(sendResponse)
    .catch((error) => sendResponse({
      ok: false,
      code: "OLLAMA_UNAVAILABLE",
      detail: error?.message || "Falha desconhecida"
    }));

  return true;
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "translate-selection") {
    return;
  }

  console.log("[Tradutor Local] Atalho de tradução acionado");
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    return;
  }

  const settings = await chrome.storage.local.get(DEFAULT_SETTINGS);
  if (!settings.enabled) {
    await showStatus(tab.id, "A extensão está desativada.", "error");
    return;
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["foreground.js"]
    });

    const capture = await chrome.tabs.sendMessage(tab.id, {
      type: "TRANSLATOR_CAPTURE_SELECTION"
    });

    if (!capture?.text) {
      console.log("[Tradutor Local] Nenhum texto selecionado");
      await showStatus(tab.id, "Selecione um texto antes de traduzir.", "error");
      return;
    }

    if (typeof capture.original === "string") {
      const response = await chrome.tabs.sendMessage(tab.id, {
        type: "TRANSLATOR_REPLACE_SELECTION",
        pendingId: capture.pendingId,
        text: capture.original,
        restore: true
      });
      await showStatus(tab.id, response?.replaced ? "Texto original restaurado." : "Não foi possível restaurar a seleção.", response?.replaced ? "success" : "error");
      return;
    }

    console.log("[Tradutor Local] Texto capturado para tradução:", capture.text);
    await showStatus(tab.id, "Traduzindo...", "loading");

    const result = await translateWithOllama(capture.text, {
      ...settings,
      endpoint: normalizeEndpoint(settings.endpoint)
    });

    const replacement = await chrome.tabs.sendMessage(tab.id, {
      type: "TRANSLATOR_REPLACE_SELECTION",
      pendingId: capture.pendingId,
      text: result
    });

    if (!replacement?.replaced) {
      await showStatus(tab.id, "A seleção mudou; tradução não aplicada.", "error");
      return;
    }

    console.log("[Tradutor Local] Tradução aplicada na seleção");
    await showStatus(tab.id, "Trecho traduzido.", "success");
  } catch (error) {
    console.error("[Tradutor Local] Falha no processo de tradução:", {
      code: error?.code,
      cause: error?.cause
    });
    await showStatus(tab.id, getUserFacingError(error), "error");
  }
});

function normalizeEndpoint(endpoint) {
  return String(endpoint || DEFAULT_SETTINGS.endpoint).trim().replace(/\/+$/, "");
}

async function waitForOllama(endpoint, attempts, retryDelayMs) {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    console.log(`[Tradutor Local] Aguardando Ollama: tentativa ${attempt}/${attempts}`);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000);

    try {
      const response = await fetch(`${endpoint}/api/tags`, {
        signal: controller.signal
      });
      if (response.ok) {
        console.log("[Tradutor Local] Ollama disponível após esperar");
        return true;
      }
    } catch {
      // Ollama may still be starting after Windows boot.
    } finally {
      clearTimeout(timeoutId);
    }

    if (attempt < attempts) {
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
    }
  }

  return false;
}

async function showStatus(tabId, message, type) {
  if (!tabId) {
    return;
  }

  try {
    await chrome.tabs.sendMessage(tabId, {
      type: "TRANSLATOR_STATUS",
      message,
      statusType: type
    });
  } catch {
    // The active page may not allow content scripts or message delivery.
  }
}

function getUserFacingError(error) {
  if (error?.code === "OLLAMA_FORBIDDEN") {
    return "O Ollama rejeitou a origem da extensão (403). Configure OLLAMA_ORIGINS.";
  }
  if (error?.code === "OLLAMA_UNAVAILABLE") {
    if (error?.cause?.likelyCorsIssue) {
      return "O navegador bloqueou a conexão ao Ollama. Verifique CORS e OLLAMA_ORIGINS.";
    }
    return "O Ollama não está disponível em localhost.";
  }
  if (error?.code === "OLLAMA_MODEL_MISSING") {
    return "O modelo selecionado não está instalado no Ollama.";
  }
  if (error?.code === "OLLAMA_TIMEOUT") {
    return "A tradução demorou demais (limite de 3 minutos) e foi cancelada.";
  }
  if (error?.code === "OLLAMA_INVALID_RESPONSE") {
    return "O Ollama retornou uma resposta inválida.";
  }
  if (error instanceof Error) {
    return `Não foi possível traduzir: ${error.message}`;
  }
  return "Não foi possível traduzir o trecho selecionado.";
}
