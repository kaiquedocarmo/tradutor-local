const modelNames = {
  "qwen3.5:9b": "Qwen 3.5 9B",
  "gemma4:12b": "Gemma 4 12B"
};

chrome.storage.local
  .get({ model: "qwen3.5:9b", enabled: true })
  .then((settings) => {
    const model = document.querySelector("#model");
    const state = settings.enabled ? "ativo" : "desativado";
    model.textContent = `${modelNames[settings.model] || settings.model} - ${state}`;
  });

document.querySelector("#open-settings").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
  window.close();
});
