const DEFAULT_SETTINGS = {
  enabled: true,
  model: "qwen3.5:9b",
  endpoint: "http://localhost:11434"
};

const enabledInput = document.querySelector("#enabled");
const modelInput = document.querySelector("#model");
const endpointInput = document.querySelector("#endpoint");
const saveButton = document.querySelector("#save");
const testButton = document.querySelector("#test-ollama");
const status = document.querySelector("#status");

document.addEventListener("DOMContentLoaded", loadSettings);
saveButton.addEventListener("click", saveSettings);
testButton.addEventListener("click", testOllama);

async function loadSettings() {
  const settings = await chrome.storage.local.get(DEFAULT_SETTINGS);
  enabledInput.checked = settings.enabled;
  modelInput.value = settings.model;
  endpointInput.value = settings.endpoint;
}

async function saveSettings() {
  const endpoint = endpointInput.value.trim().replace(/\/+$/, "");

  if (!endpoint) {
    status.textContent = "Informe o endereço do Ollama.";
    return;
  }

  await chrome.storage.local.set({
    enabled: enabledInput.checked,
    model: modelInput.value,
    endpoint
  });

  endpointInput.value = endpoint;
  status.textContent = "Configurações salvas.";
}

async function testOllama() {
  console.log("[Tradutor Local] Testando Ollama pela página de configurações");
  status.textContent = "Testando Ollama...";

  const result = await chrome.runtime.sendMessage({
    type: "OLLAMA_DIAGNOSE",
    endpoint: endpointInput.value.trim(),
    model: modelInput.value
  });
  console.log("[Tradutor Local] Resultado do diagnóstico:", result);

  if (!result?.ok) {
    if (result?.code === "OLLAMA_FORBIDDEN") {
      status.textContent =
        "O Ollama rejeitou a origem da extensão (403). Configure OLLAMA_ORIGINS.";
      return;
    }
    if (result?.code === "OLLAMA_UNAVAILABLE") {
      status.textContent =
        `O navegador bloqueou ou não alcançou o Ollama: ${result.detail || "erro de rede"}.`;
      return;
    }
    status.textContent =
      `Falha no Ollama (${result?.code || "DESCONHECIDO"}). ` +
      `HTTP ${result?.httpStatus || "sem resposta"}.`;
    return;
  }

  if (!result.modelInstalled) {
    status.textContent =
      `O Ollama respondeu, mas o modelo "${result.modelConfigured}" não foi encontrado.`;
    return;
  }

  status.textContent =
    `O Ollama respondeu e o modelo "${result.modelConfigured}" está instalado.`;
}
