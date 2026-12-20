const modelNames = {
  "qwen3.5:9b": "Qwen 3.5 9B",
  "gemma4:12b": "Gemma 4 12B"
};

const first = document.querySelector("#language1");
const second = document.querySelector("#language2");
const status = document.querySelector("#language-status");
const defaults = { model: "qwen3.5:9b", enabled: true, language1: "pt", language2: "en" };

function updateOptions() {
  for (const option of second.options) {
    option.disabled = option.value === first.value;
  }
}

chrome.storage.local.get(defaults).then((settings) => {
  const state = settings.enabled ? "ativo" : "desativado";
  document.querySelector("#model").textContent =
    `${modelNames[settings.model] || settings.model} - ${state}`;
  first.value = settings.language1;
  second.value = settings.language2;
  updateOptions();
}).catch(() => { status.textContent = "Não foi possível carregar os idiomas."; });

async function saveLanguages() {
  updateOptions();
  if (first.value === second.value) {
    status.textContent = "Selecione idiomas diferentes.";
    return;
  }
  try {
    await chrome.storage.local.set({ language1: first.value, language2: second.value });
    status.textContent = "Idiomas salvos.";
  } catch {
    status.textContent = "Não foi possível salvar os idiomas.";
  }
}

first.addEventListener("change", saveLanguages);
second.addEventListener("change", saveLanguages);

document.querySelector("#open-settings").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
  window.close();
});
