async function translateWithOllama(text, settings) {
  console.log("[Tradutor Local] Recebido texto para tradução:", text);
  const prompt = buildTranslationPrompt(text, settings);
  const body = {
    model: settings.model,
    think: false,
    messages: [
      { role: "system", content: prompt.system },
      { role: "user", content: prompt.user }
    ],
    stream: false,
    keep_alive: "2m",
    options: {
      temperature: 0.2,
      num_ctx: 4096,
      num_predict: 1024
    }
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 180000);

  let response;
  try {
    console.log("[Tradutor Local] Testando conexão e enviando tradução para o Ollama:", settings.endpoint);
    console.log("[Tradutor Local] Modelo solicitado:", settings.model);
    response = await fetchWithRetry(
      `${settings.endpoint}/api/chat`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      },
      5,
      1000
    );
    console.log("[Tradutor Local] Resposta HTTP recebida do Ollama:", response.status);
  } catch (error) {
    if (error?.name === "AbortError") {
      throw createOllamaError("OLLAMA_TIMEOUT");
    }
    throw createOllamaError("OLLAMA_UNAVAILABLE", {
      fetchErrorName: error?.name || "Unknown",
      fetchErrorMessage: error?.message || "Erro de rede sem detalhes",
      endpoint: settings.endpoint,
      likelyCorsIssue: true
    });
  } finally {
    clearTimeout(timeoutId);
  }

  let payload;
  try {
    payload = await response.json();
  } catch (error) {
    if (response.status === 403) {
      throw createOllamaError("OLLAMA_FORBIDDEN", {
        status: response.status,
        contentType: response.headers.get("content-type"),
        reason: "O Ollama rejeitou a origem da extensão"
      });
    }
    throw createOllamaError("OLLAMA_INVALID_RESPONSE", {
      status: response.status,
      contentType: response.headers.get("content-type"),
      reason: "JSON inválido"
    });
  }

  if (!response.ok) {
    if (response.status === 403) {
      throw createOllamaError("OLLAMA_FORBIDDEN", {
        status: response.status,
        topLevelKeys: getObjectKeys(payload)
      });
    }
    const errorMessage = typeof payload?.error === "string" ? payload.error : "";
    if (response.status === 404 || /model .* not found/i.test(errorMessage)) {
      throw createOllamaError("OLLAMA_MODEL_MISSING", {
        status: response.status,
        topLevelKeys: getObjectKeys(payload)
      });
    }
    throw createOllamaError("OLLAMA_UNAVAILABLE", {
      status: response.status,
      topLevelKeys: getObjectKeys(payload)
    });
  }

  const translated = payload?.message?.content;
  if (typeof translated !== "string" || !translated.trim()) {
    throw createOllamaError("OLLAMA_INVALID_RESPONSE", {
      status: response.status,
      contentType: response.headers.get("content-type"),
      topLevelKeys: getObjectKeys(payload),
      messageType: typeof payload?.message,
      messageKeys: getObjectKeys(payload?.message)
    });
  }

  const result = translated.trim();
  console.log("[Tradutor Local] Sucesso na tradução:", result);
  return result;
}

async function diagnoseOllama(endpoint, model) {
  console.log("[Tradutor Local] Testando conexão com o Ollama:", endpoint);
  const normalizedEndpoint = String(endpoint || "http://localhost:11434").trim().replace(/\/+$/, "");
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(`${normalizedEndpoint}/api/tags`, {
      signal: controller.signal
    });
    console.log("[Tradutor Local] Resposta do teste de conexão:", response.status);

    let payload;
    try {
      payload = await response.json();
    } catch {
      if (response.status === 403) {
        return {
          ok: false,
          code: "OLLAMA_FORBIDDEN",
          httpStatus: response.status,
          reason: "O Ollama rejeitou a origem da extensão"
        };
      }
      return {
        ok: false,
        code: "INVALID_TAGS_RESPONSE",
        httpStatus: response.status
      };
    }

    if (!response.ok) {
      if (response.status === 403) {
        return {
          ok: false,
          code: "OLLAMA_FORBIDDEN",
          httpStatus: response.status,
          topLevelKeys: getObjectKeys(payload)
        };
      }
      return {
        ok: false,
        code: "OLLAMA_HTTP_ERROR",
        httpStatus: response.status,
        topLevelKeys: getObjectKeys(payload)
      };
    }

    const models = Array.isArray(payload?.models)
      ? payload.models.map((item) => item?.name).filter(Boolean)
      : [];

    return {
      ok: true,
      httpStatus: response.status,
      modelConfigured: model,
      modelInstalled: models.includes(model),
      installedModels: models
    };
  } catch (error) {
    if (error?.name === "AbortError") {
      return { ok: false, code: "OLLAMA_TIMEOUT" };
    }
    return {
      ok: false,
      code: "OLLAMA_UNAVAILABLE",
      detail: error?.message || "Falha de rede",
      fetchErrorName: error?.name || "Unknown",
      endpoint: normalizedEndpoint,
      likelyCorsIssue: true
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

function getObjectKeys(value) {
  return value && typeof value === "object" && !Array.isArray(value)
    ? Object.keys(value)
    : [];
}

async function fetchWithRetry(url, options, attempts, retryDelayMs) {
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    console.log(`[Tradutor Local] Tentativa ${attempt}/${attempts} de conexão com o Ollama`);
    try {
      const response = await fetch(url, options);
      console.log("[Tradutor Local] Conexão estabelecida na tentativa:", attempt);
      return response;
    } catch (error) {
      lastError = error;
      if (attempt === attempts) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs * attempt));
    }
  }

  throw lastError;
}

function createOllamaError(code, cause) {
  const error = new Error(code);
  error.code = code;
  if (cause) {
    error.cause = cause;
  }
  return error;
}
