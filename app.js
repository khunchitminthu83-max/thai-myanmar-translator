const STORAGE_KEYS = {
  engine: "th_mm_engine",
  claudeKey: "th_mm_claude_key",
  claudeModel: "th_mm_claude_model",
  geminiKey: "th_mm_gemini_key",
  tone: "th_mm_tone",
  typoFix: "th_mm_typo_fix",
  autoTranslate: "th_mm_auto_translate",
  autoVerify: "th_mm_auto_verify",
  history: "th_mm_history"
};

function detectLanguage(text) {
  const thaiCount = (text.match(/[\u0E00-\u0E7F]/g) || []).length;
  const myanmarCount = (text.match(/[\u1000-\u109F]/g) || []).length;
  if (thaiCount === 0 && myanmarCount === 0) return null;
  return thaiCount >= myanmarCount ? "th" : "my";
}

function applyRegexRules(text, rules) {
  let result = text;
  const changes = [];
  for (const rule of rules) {
    const next = result.replace(rule.pattern, rule.replace);
    if (next !== result) {
      result = next;
      changes.push(rule.label);
    }
  }
  return { normalized: result, changed: result !== text, changes };
}

function normalizeThaiChat(text) {
  const rules = [
    {
      pattern: /ไม่ยาก(?=\s*(?:ให้|ไห้|คิด|คุย|รู้|ถาม|แน่ใจ|นอน|ไป|มา|ทำ|อยู่|เป็น|ได้|เจอ|เห็น|รัก|ชอบ|สน|ยุ่ง|หยุ้ง))/g,
      replace: "ไม่อยาก",
      label: "ไม่ยาก→ไม่อยาก"
    },
    {
      pattern: /(^|[\s\u0E00-\u0E7F])(?<!ไม่)(?<!อ)ยาก(?=\s*(?:ให้|ไห้|แน่ใจ|รู้|คุย|ถาม|จะ|ได้|นอน|เจอ))/g,
      replace: "$1อยาก",
      label: "ยาก→อยาก"
    },
    { pattern: /ก็ย่า/g, replace: "ก็อย่า", label: "ก็ย่า→ก็อย่า" },
    {
      pattern: /(?<!คุณ)(?<!ปู่)(?<!อ)ย่า(?=(?:นอน|คิด|ไป|มา|ทำ|คุย|ลืม|โกรธ|งอน|พึ่ง|เพิ่ง|หาย))/g,
      replace: "อย่า",
      label: "ย่า→อย่า"
    },
    { pattern: /(?<!ร้อง)ไห้/g, replace: "ให้", label: "ไห้→ให้" },
    { pattern: /หยุ้ง/g, replace: "ยุ่ง", label: "หยุ้ง→ยุ่ง" },
    { pattern: /มั้ย/g, replace: "ไหม", label: "มั้ย→ไหม" },
    { pattern: /เทอ/g, replace: "เธอ", label: "เทอ→เธอ" },
    { pattern: /คุน/g, replace: "คุณ", label: "คุน→คุณ" },
    { pattern: /ก้อ/g, replace: "ก็", label: "ก้อ→ก็" },
    { pattern: /จิง/g, replace: "จริง", label: "จิง→จริง" },
    { pattern: /แร้ว/g, replace: "แล้ว", label: "แร้ว→แล้ว" },
    { pattern: /เรย/g, replace: "เลย", label: "เรย→เลย" },
    { pattern: /เปน/g, replace: "เป็น", label: "เปน→เป็น" },
    { pattern: /เด่ว/g, replace: "เดี๋ยว", label: "เด่ว→เดี๋ยว" },
    { pattern: /ม่าย/g, replace: "ไม่", label: "ม่าย→ไม่" },
    { pattern: /ป่าว/g, replace: "หรือเปล่า", label: "ป่าว→หรือเปล่า" }
  ];
  return applyRegexRules(text, rules);
}

function normalizeBurmeseChat(text) {
  const rules = [
    { pattern: /ထိုင်(စာ|ဘာသာ|စကား|လို|လူ)/g, replace: "ထိုင်း$1", label: "ထိုင်→ထိုင်း" },
    { pattern: /ပြီတော့/g, replace: "ပြီးတော့", label: "ပြီတော့→ပြီးတော့" },
    { pattern: /ပြီရင်/g, replace: "ပြီးရင်", label: "ပြီရင်→ပြီးရင်" },
    { pattern: /ပြီပြီ/g, replace: "ပြီးပြီ", label: "ပြီပြီ→ပြီးပြီ" },
    {
      pattern: /(ပြောပြ|ပြော|လုပ်|ပြန်|ထုတ်|ပို့|ရေး|ရှင်းပြ|ကူညီ|ဝယ်|ယူ|ဖတ်|ကြည့်|စစ်|ပြင်|ဖွင့်|ပိတ်|ချစ်|မေး)ပေ(?=\s|$|[။၊?!]|ပါ|မယ်|နော်|လို့|လို|တယ်|ပြီ|ဦး)/g,
      replace: "$1ပေး",
      label: "ပေ→ပေး"
    },
    { pattern: /ပေးလို(?=ရ|ဖြစ်)/g, replace: "ပေးလို့", label: "လို→လို့" },
    {
      pattern: /(မ[\u1000-\u109F]{1,12})ဘူ(?=\s|$|[။၊?!]|နော်|လား|လို့)/g,
      replace: "$1ဘူး",
      label: "ဘူ→ဘူး"
    },
    {
      pattern: /(ရနိုင်မ|ရမ|ဟုတ်|သိ|ရှိ|လာမ|သွားမ|စားမ|အိပ်မ|ချစ်|ပြောမ|လုပ်မ|ဖြစ်မ|ပြီးပြီ|နားလည်)လာ(?=\s|$|[။၊?!])/g,
      replace: "$1လား",
      label: "လာ→လား"
    },
    { pattern: /ဘာလို(?=\s|လဲ|လုပ်|ဖြစ်|နေ|ပြော|မ|ငို|ရယ်|သွား|လာ)/g, replace: "ဘာလို့", label: "ဘာလို→ဘာလို့" },
    { pattern: /အရေကြီး/g, replace: "အရေးကြီး", label: "အရေကြီး→အရေးကြီး" },
    { pattern: /အတိုင်(?=\s|ပဲ|ဘဲ)/g, replace: "အတိုင်း", label: "အတိုင်→အတိုင်း" },
    { pattern: /(^|\s)နိ(?=\s|က|ကို|နဲ့|မှာ|ရဲ့|လည်း)/g, replace: "$1နင်", label: "နိ→နင်" }
  ];
  return applyRegexRules(text, rules);
}

function buildAiPrompts(src, tgt, tone) {
  const toneGuides = {
    romantic:
      tgt === "th"
        ? "Use warm, natural romantic/close partner spoken Thai (e.g. เธอ/เรา or เค้า/ตัวเอง, soft particles like นะ/นะที่รัก/สิ). Match the intimacy of the Burmese message."
        : "Use warm, natural close/partner spoken Burmese (e.g. နင်/ငါ or မင်း/ကိုယ် depending on context).",
    casual:
      tgt === "th"
        ? "Use natural everyday spoken chat Thai between friends/peers (informal, smooth, never robotic textbook phrasing)."
        : "Use natural everyday spoken Burmese (စကားပြောပုံစံ).",
    polite:
      tgt === "th"
        ? "Use polite, respectful spoken Thai (e.g. คุณ/ผม/ฉัน with ครับ/ค่ะ appropriately)."
        : "Use polite, respectful Burmese (ကျွန်တော်/ကျွန်မ/ရှင်/ခင်ဗျာ)."
  };

  const systemPrompt =
    "You are an expert bilingual translator specializing in colloquial spoken and chat Thai and Burmese (Myanmar). " +
    "Always translate meaning, emotion, and intent accurately rather than translating word-by-word.\n" +
    "- When source is Burmese: understand spoken Burmese SOV grammar, sentence-final particles (တယ်/ပြီ/လား/မလား/နော်/ပါ/ပေး/ဦး/ဘူး/လို့), dropped subjects, and common mobile typing omissions/typos " +
    "(such as ပေ→ပေး, ပြီ→ပြီး, ဘူ→ဘူး, ထိုင်→ထိုင်း, နိ→နင်, မလာ→မလား, ဘာလို→ဘာလို့, အရေကြီး→အရေးကြီး, ဖုန်→ဖုန်း). " +
    "Produce natural idiomatic Thai that a real Thai native speaker would text.\n" +
    "- When source is Thai: understand Thai chat slang and typos (such as ย่า→อย่า, ยาก→อยาก, ไห้→ให้, หยุ้ง→ยุ่ง, มั้ย→ไหม, จิง→จริง, แร้ว→แล้ว, เรย→เลย, เทอ→เธอ, ป่าว→หรือเปล่า) and relationship context.\n" +
    `- Style requirement: ${toneGuides[tone] || toneGuides.romantic}\n` +
    "- Output ONLY the translated text. Do not include quotes, romanization, explanations, or notes.";

  const srcName = src === "th" ? "Thai" : "Burmese (Myanmar)";
  const tgtName = tgt === "th" ? "Thai" : "Burmese (Myanmar)";
  const userPrompt = `Translate from ${srcName} to ${tgtName}:\n\n${"{{TEXT}}"}`;

  return { systemPrompt, userPrompt };
}

async function translateViaGoogle(text, src, tgt) {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx" +
    `&sl=${encodeURIComponent(src)}&tl=${encodeURIComponent(tgt)}&dt=t&q=${encodeURIComponent(text)}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`Google HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error("Unexpected Google response");
  }
  return data[0].map((chunk) => (chunk && chunk[0] ? chunk[0] : "")).join("").trim();
}

async function translateViaMyMemory(text, src, tgt) {
  const url =
    `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}` +
    `&langpair=${encodeURIComponent(`${src}|${tgt}`)}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`MyMemory HTTP ${res.status}`);
  const data = await res.json();
  const translated = data && data.responseData && data.responseData.translatedText;
  if (!translated) throw new Error("Empty MyMemory response");
  return translated.trim();
}

async function translateViaClaude(text, src, tgt, tone, apiKey, preferredModel) {
  const { systemPrompt, userPrompt } = buildAiPrompts(src, tgt, tone);
  const contentText = userPrompt.replace("{{TEXT}}", text);

  const candidates = [
    preferredModel,
    "claude-sonnet-4-5-20250929",
    "claude-haiku-4-5-20251001",
    "claude-sonnet-4-20250514"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastError = null;
  for (const model of candidates) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        temperature: 0.2,
        system: systemPrompt,
        messages: [{ role: "user", content: contentText }]
      })
    });

    if (!res.ok) {
      let msg = `Claude HTTP ${res.status}`;
      try {
        const errData = await res.json();
        if (errData && errData.error && errData.error.message) {
          msg = errData.error.message;
        }
      } catch (_) {}
      lastError = new Error(msg);
      if (res.status === 404) continue;
      throw lastError;
    }

    const data = await res.json();
    const out =
      data &&
      Array.isArray(data.content) &&
      data.content.find((b) => b && b.type === "text" && b.text);

    if (out && out.text) {
      return { text: out.text.trim(), model };
    }
    lastError = new Error("Claude returned empty text");
  }

  throw lastError || new Error("Claude request failed");
}

let cachedGeminiModel = null;

async function callGeminiModel(model, fullPrompt, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: fullPrompt }] }],
      generationConfig: { temperature: 0.2 }
    })
  });

  if (!res.ok) {
    let msg = `Gemini HTTP ${res.status}`;
    try {
      const errData = await res.json();
      if (errData && errData.error && errData.error.message) {
        msg = errData.error.message;
      }
    } catch (_) {}
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }

  const data = await res.json();
  const out =
    data &&
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts &&
    data.candidates[0].content.parts[0] &&
    data.candidates[0].content.parts[0].text;

  if (!out) {
    throw new Error("Gemini returned empty text");
  }
  return out.trim();
}

async function discoverGeminiFlashModels(apiKey) {
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
    headers: { "x-goog-api-key": apiKey }
  });
  if (!res.ok) return [];
  const data = await res.json();
  if (!data || !Array.isArray(data.models)) return [];
  const supported = data.models
    .filter(
      (m) =>
        m &&
        m.name &&
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes("generateContent") &&
        /gemini/i.test(m.name)
    )
    .map((m) => m.name.replace(/^models\//, ""));

  const flashModels = supported.filter((name) => /flash/i.test(name)).reverse();
  const otherModels = supported.filter((name) => !/flash/i.test(name)).reverse();
  return [...flashModels, ...otherModels];
}

async function translateViaGemini(text, src, tgt, tone, apiKey) {
  const { systemPrompt, userPrompt } = buildAiPrompts(src, tgt, tone);
  const fullPrompt = `${systemPrompt}\n\n${userPrompt.replace("{{TEXT}}", text)}`;
  const initialModels = [
    cachedGeminiModel,
    "gemini-3.8-flash",
    "gemini-3.5-flash",
    "gemini-3.0-flash",
    "gemini-2.5-flash"
  ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

  let lastError = null;
  const isModelIssue = (err) =>
    err.status === 404 || /no longer available|not found|deprecated|not supported/i.test(err.message);

  for (const model of initialModels) {
    try {
      const out = await callGeminiModel(model, fullPrompt, apiKey);
      cachedGeminiModel = model;
      return { text: out, model };
    } catch (err) {
      lastError = err;
      if (isModelIssue(err)) continue;
      throw err;
    }
  }

  const discovered = await discoverGeminiFlashModels(apiKey).catch(() => []);
  for (const model of discovered) {
    if (initialModels.includes(model)) continue;
    try {
      const out = await callGeminiModel(model, fullPrompt, apiKey);
      cachedGeminiModel = model;
      return { text: out, model };
    } catch (err) {
      lastError = err;
      if (isModelIssue(err)) continue;
      throw err;
    }
  }

  throw lastError || new Error("Gemini request failed");
}

function initApp() {
  const els = {
    engineStatus: document.getElementById("engineStatus"),
    aiTipBanner: document.getElementById("aiTipBanner"),
    openSettingsQuickBtn: document.getElementById("openSettingsQuickBtn"),
    settingsToggleBtn: document.getElementById("settingsToggleBtn"),
    settingsPanel: document.getElementById("settingsPanel"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    engineSelector: document.getElementById("engineSelector"),
    claudeApiKey: document.getElementById("claudeApiKey"),
    claudeModel: document.getElementById("claudeModel"),
    toggleClaudeKeyBtn: document.getElementById("toggleClaudeKeyBtn"),
    saveClaudeKeyBtn: document.getElementById("saveClaudeKeyBtn"),
    geminiApiKey: document.getElementById("geminiApiKey"),
    toggleGeminiKeyBtn: document.getElementById("toggleGeminiKeyBtn"),
    saveGeminiKeyBtn: document.getElementById("saveGeminiKeyBtn"),
    typoFixToggle: document.getElementById("typoFixToggle"),
    autoTranslateToggle: document.getElementById("autoTranslateToggle"),
    autoVerifyToggle: document.getElementById("autoVerifyToggle"),
    toneSelector: document.getElementById("toneSelector"),
    sourceLang: document.getElementById("sourceLang"),
    targetLang: document.getElementById("targetLang"),
    swapBtn: document.getElementById("swapBtn"),
    sourceText: document.getElementById("sourceText"),
    typoNotice: document.getElementById("typoNotice"),
    charCount: document.getElementById("charCount"),
    pasteBtn: document.getElementById("pasteBtn"),
    clearBtn: document.getElementById("clearBtn"),
    translateBtn: document.getElementById("translateBtn"),
    outputText: document.getElementById("outputText"),
    verifyBox: document.getElementById("verifyBox"),
    verifyText: document.getElementById("verifyText"),
    verifyBtn: document.getElementById("verifyBtn"),
    resultMeta: document.getElementById("resultMeta"),
    speakBtn: document.getElementById("speakBtn"),
    copyBtn: document.getElementById("copyBtn"),
    historyList: document.getElementById("historyList"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),
    confirmClearHistoryBtn: document.getElementById("confirmClearHistoryBtn"),
    cancelClearHistoryBtn: document.getElementById("cancelClearHistoryBtn"),
    toast: document.getElementById("toast")
  };

  let state = {
    engine: localStorage.getItem(STORAGE_KEYS.engine) || "free",
    claudeKey: localStorage.getItem(STORAGE_KEYS.claudeKey) || "",
    claudeModel: localStorage.getItem(STORAGE_KEYS.claudeModel) || "claude-sonnet-4-5-20250929",
    geminiKey: localStorage.getItem(STORAGE_KEYS.geminiKey) || "",
    tone: localStorage.getItem(STORAGE_KEYS.tone) || "romantic",
    typoFix: localStorage.getItem(STORAGE_KEYS.typoFix) !== "false",
    autoTranslate: localStorage.getItem(STORAGE_KEYS.autoTranslate) !== "false",
    autoVerify: localStorage.getItem(STORAGE_KEYS.autoVerify) === "true",
    history: loadHistory(),
    lastOutput: "",
    lastSourceLang: "my",
    lastTargetLang: "th",
    debounceTimer: null,
    toastTimer: null,
    activeRequestId: 0
  };

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory() {
    localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history.slice(0, 30)));
  }

  function showToast(message, isError = false) {
    clearTimeout(state.toastTimer);
    els.toast.textContent = message;
    els.toast.classList.toggle("error", isError);
    els.toast.classList.add("show");
    state.toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, 2600);
  }

  function syncSettingsUI() {
    els.claudeApiKey.value = state.claudeKey;
    els.claudeModel.value = state.claudeModel;
    els.geminiApiKey.value = state.geminiKey;
    els.typoFixToggle.checked = state.typoFix;
    els.autoTranslateToggle.checked = state.autoTranslate;
    els.autoVerifyToggle.checked = state.autoVerify;

    els.engineSelector.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.engine === state.engine);
    });
    els.toneSelector.querySelectorAll(".tone-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tone === state.tone);
    });

    const activeEngineHasKey =
      (state.engine === "claude" && Boolean(state.claudeKey)) ||
      (state.engine === "gemini" && Boolean(state.geminiKey));
    els.aiTipBanner.classList.toggle("hidden", activeEngineHasKey);

    if (state.engine === "claude") {
      els.engineStatus.textContent = state.claudeKey
        ? "Claude AI (အတိအကျဆုံး စနစ်)"
        : "Claude AI (API Key ထည့်ရန်လို)";
    } else if (state.engine === "gemini") {
      els.engineStatus.textContent = state.geminiKey
        ? "Gemini AI (တိကျစနစ်)"
        : "Gemini AI (API Key ထည့်ရန်လို)";
    } else {
      els.engineStatus.textContent = "Free Translate (Key မလို)";
    }
  }

  function renderHistory() {
    if (state.history.length === 0) {
      els.historyList.innerHTML = '<p class="empty-history">မှတ်တမ်း မရှိသေးပါ။</p>';
      return;
    }

    els.historyList.innerHTML = "";
    state.history.forEach((item, index) => {
      const card = document.createElement("div");
      card.className = "history-item";

      const content = document.createElement("div");
      content.className = "history-content";

      const lang = document.createElement("div");
      lang.className = "history-lang";
      lang.textContent = `${item.src === "th" ? "ထိုင်း" : "မြန်မာ"} → ${item.tgt === "th" ? "ထိုင်း" : "မြန်မာ"}`;

      const srcEl = document.createElement("div");
      srcEl.className = "history-src";
      srcEl.textContent = item.source;

      const dstEl = document.createElement("div");
      dstEl.className = "history-dst";
      dstEl.textContent = item.translated;

      content.append(lang, srcEl, dstEl);
      content.addEventListener("click", () => {
        els.sourceLang.value = item.src;
        els.targetLang.value = item.tgt;
        els.sourceText.value = item.source;
        updateCharCount();
        setOutput(item.translated, item.src, item.tgt, "မှတ်တမ်းမှ ပြန်ဖော်ပြထားသည်");
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "history-del";
      delBtn.title = "ဖျက်မယ်";
      delBtn.textContent = "✕";
      delBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.history.splice(index, 1);
        saveHistory();
        renderHistory();
      });

      card.append(content, delBtn);
      els.historyList.appendChild(card);
    });
  }

  function addHistoryItem(src, tgt, source, translated) {
    const existingIdx = state.history.findIndex(
      (h) => h.source === source && h.src === src && h.tgt === tgt
    );
    if (existingIdx !== -1) state.history.splice(existingIdx, 1);
    state.history.unshift({ src, tgt, source, translated, at: Date.now() });
    state.history = state.history.slice(0, 30);
    saveHistory();
    renderHistory();
  }

  function setOutput(text, srcLang, targetLang, meta) {
    state.lastOutput = text;
    state.lastSourceLang = srcLang;
    state.lastTargetLang = targetLang;
    els.outputText.textContent = text;
    els.resultMeta.textContent = meta || "";
    els.verifyBox.classList.add("hidden");
    els.verifyText.textContent = "";
  }

  function resetOutput() {
    state.lastOutput = "";
    els.outputText.innerHTML = '<span class="placeholder-text">ဘာသာပြန်ရလဒ် ဒီမှာ ပေါ်လာပါမယ်...</span>';
    els.resultMeta.textContent = "";
    els.typoNotice.classList.add("hidden");
    els.typoNotice.textContent = "";
    els.verifyBox.classList.add("hidden");
    els.verifyText.textContent = "";
  }

  function updateCharCount() {
    els.charCount.textContent = `${els.sourceText.value.length} လုံး`;
  }

  function resolveDirection(text) {
    let src = els.sourceLang.value;
    let tgt = els.targetLang.value;

    if (src === "auto") {
      const detected = detectLanguage(text);
      src = detected || "my";
      tgt = src === "th" ? "my" : "th";
      els.targetLang.value = tgt;
    } else if (src === tgt) {
      tgt = src === "th" ? "my" : "th";
      els.targetLang.value = tgt;
    }
    return { src, tgt };
  }

  async function callActiveEngine(rawText, src, tgt) {
    if (state.engine === "claude") {
      const res = await translateViaClaude(rawText, src, tgt, state.tone, state.claudeKey, state.claudeModel);
      return { text: res.text, meta: `Claude AI (${res.model})` };
    }
    if (state.engine === "gemini") {
      const res = await translateViaGemini(rawText, src, tgt, state.tone, state.geminiKey);
      return { text: res.text, meta: `Gemini AI (${res.model})` };
    }

    let textToSend = rawText;
    if (state.typoFix) {
      const norm = src === "th" ? normalizeThaiChat(rawText) : normalizeBurmeseChat(rawText);
      if (norm.changed) textToSend = norm.normalized;
    }

    try {
      const text = await translateViaGoogle(textToSend, src, tgt);
      return { text, meta: "Free Translate (Google)" };
    } catch (_) {
      const text = await translateViaMyMemory(textToSend, src, tgt);
      return { text, meta: "Free Translate (MyMemory Backup)" };
    }
  }

  async function runVerify() {
    if (!state.lastOutput) {
      showToast("ပြန်စစ်စရာ ဘာသာပြန်ရလဒ် မရှိသေးပါ", true);
      return;
    }
    els.verifyBtn.disabled = true;
    els.verifyBtn.textContent = "စစ်နေသည်...";
    els.verifyBox.classList.remove("hidden");
    els.verifyText.textContent = "ပြန်စစ်နေပါသည်...";

    try {
      const back = await callActiveEngine(state.lastOutput, state.lastTargetLang, state.lastSourceLang);
      els.verifyText.textContent = back.text;
    } catch (err) {
      els.verifyText.textContent = `ပြန်စစ်မရပါ (${err.message})`;
    } finally {
      els.verifyBtn.disabled = false;
      els.verifyBtn.textContent = "🔍 ပြန်စစ်";
    }
  }

  async function runTranslate() {
    const rawText = els.sourceText.value.trim();
    if (!rawText) {
      resetOutput();
      return;
    }

    const requestId = ++state.activeRequestId;
    const { src, tgt } = resolveDirection(rawText);

    els.typoNotice.classList.add("hidden");
    els.typoNotice.textContent = "";

    if (state.engine === "free" && state.typoFix) {
      const norm = src === "th" ? normalizeThaiChat(rawText) : normalizeBurmeseChat(rawText);
      if (norm.changed) {
        els.typoNotice.textContent = `စာရိုက်မှား ပြင်ဆင်ပြီး: ${norm.changes.join(", ")}`;
        els.typoNotice.classList.remove("hidden");
      }
    }

    if (state.engine === "claude" && !state.claudeKey) {
      els.settingsPanel.classList.remove("hidden");
      showToast("Claude API Key ထည့်ပေးပါ (သို့မဟုတ် Gemini/Free ကိုရွေးပါ)", true);
      return;
    }
    if (state.engine === "gemini" && !state.geminiKey) {
      els.settingsPanel.classList.remove("hidden");
      showToast("Gemini API Key ထည့်ပေးပါ (သို့မဟုတ် Claude/Free ကိုရွေးပါ)", true);
      return;
    }

    els.translateBtn.disabled = true;
    els.translateBtn.textContent = "ဘာသာပြန်နေသည်...";
    els.resultMeta.textContent = "ခဏစောင့်ပါ...";

    try {
      const res = await callActiveEngine(rawText, src, tgt);
      if (requestId !== state.activeRequestId) return;
      if (!res.text) throw new Error("ဘာသာပြန်ရလဒ် မရရှိပါ");

      setOutput(
        res.text,
        src,
        tgt,
        `${src === "th" ? "ထိုင်း" : "မြန်မာ"} → ${tgt === "th" ? "ထိုင်း" : "မြန်မာ"} · ${res.meta}`
      );
      addHistoryItem(src, tgt, rawText, res.text);

      if (state.autoVerify) {
        await runVerify();
      }
    } catch (err) {
      if (requestId !== state.activeRequestId) return;
      showToast(`အမှားဖြစ်နေပါသည်: ${err.message}`, true);
      els.resultMeta.textContent = `မအောင်မြင်ပါ (${err.message})`;
    } finally {
      if (requestId === state.activeRequestId) {
        els.translateBtn.disabled = false;
        els.translateBtn.textContent = "ဘာသာပြန်မယ်";
      }
    }
  }

  function wireSecretToggle(btn, input) {
    btn.addEventListener("click", () => {
      const isPwd = input.type === "password";
      input.type = isPwd ? "text" : "password";
      btn.textContent = isPwd ? "ဖွက်" : "ပြ";
    });
  }

  els.settingsToggleBtn.addEventListener("click", () => {
    els.settingsPanel.classList.toggle("hidden");
  });

  els.openSettingsQuickBtn.addEventListener("click", () => {
    els.settingsPanel.classList.remove("hidden");
    els.settingsPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });

  els.closeSettingsBtn.addEventListener("click", () => {
    els.settingsPanel.classList.add("hidden");
  });

  els.engineSelector.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.engine = btn.dataset.engine;
      localStorage.setItem(STORAGE_KEYS.engine, state.engine);
      syncSettingsUI();
      const labels = {
        claude: "Claude AI စနစ်သို့ ပြောင်းပြီးပါပြီ",
        gemini: "Gemini AI စနစ်သို့ ပြောင်းပြီးပါပြီ",
        free: "Free Translate စနစ်သို့ ပြောင်းပြီးပါပြီ"
      };
      showToast(labels[state.engine] || "ပြောင်းပြီးပါပြီ");
      if (els.sourceText.value.trim()) runTranslate();
    });
  });

  els.toneSelector.querySelectorAll(".tone-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.tone = btn.dataset.tone;
      localStorage.setItem(STORAGE_KEYS.tone, state.tone);
      syncSettingsUI();
      if (els.sourceText.value.trim()) runTranslate();
    });
  });

  wireSecretToggle(els.toggleClaudeKeyBtn, els.claudeApiKey);
  wireSecretToggle(els.toggleGeminiKeyBtn, els.geminiApiKey);

  els.claudeModel.addEventListener("change", () => {
    state.claudeModel = els.claudeModel.value;
    localStorage.setItem(STORAGE_KEYS.claudeModel, state.claudeModel);
  });

  els.saveClaudeKeyBtn.addEventListener("click", () => {
    state.claudeKey = els.claudeApiKey.value.trim();
    state.claudeModel = els.claudeModel.value;
    localStorage.setItem(STORAGE_KEYS.claudeKey, state.claudeKey);
    localStorage.setItem(STORAGE_KEYS.claudeModel, state.claudeModel);
    if (state.claudeKey) {
      state.engine = "claude";
      localStorage.setItem(STORAGE_KEYS.engine, "claude");
    }
    syncSettingsUI();
    showToast("Claude API Key သိမ်းဆည်းပြီးပါပြီ");
  });

  els.saveGeminiKeyBtn.addEventListener("click", () => {
    state.geminiKey = els.geminiApiKey.value.trim();
    localStorage.setItem(STORAGE_KEYS.geminiKey, state.geminiKey);
    if (state.geminiKey) {
      state.engine = "gemini";
      localStorage.setItem(STORAGE_KEYS.engine, "gemini");
    }
    syncSettingsUI();
    showToast("Gemini API Key သိမ်းဆည်းပြီးပါပြီ");
  });

  els.typoFixToggle.addEventListener("change", () => {
    state.typoFix = els.typoFixToggle.checked;
    localStorage.setItem(STORAGE_KEYS.typoFix, String(state.typoFix));
    if (els.sourceText.value.trim()) runTranslate();
  });

  els.autoTranslateToggle.addEventListener("change", () => {
    state.autoTranslate = els.autoTranslateToggle.checked;
    localStorage.setItem(STORAGE_KEYS.autoTranslate, String(state.autoTranslate));
  });

  els.autoVerifyToggle.addEventListener("change", () => {
    state.autoVerify = els.autoVerifyToggle.checked;
    localStorage.setItem(STORAGE_KEYS.autoVerify, String(state.autoVerify));
  });

  els.sourceLang.addEventListener("change", () => {
    if (els.sourceLang.value === "th") els.targetLang.value = "my";
    if (els.sourceLang.value === "my") els.targetLang.value = "th";
    if (els.sourceText.value.trim()) runTranslate();
  });

  els.targetLang.addEventListener("change", () => {
    if (els.sourceLang.value !== "auto" && els.sourceLang.value === els.targetLang.value) {
      els.sourceLang.value = els.targetLang.value === "th" ? "my" : "th";
    }
    if (els.sourceText.value.trim()) runTranslate();
  });

  els.swapBtn.addEventListener("click", () => {
    const currentOut = state.lastOutput;
    const prevTarget = els.targetLang.value;
    const prevSource = els.sourceLang.value;

    if (prevSource === "auto") {
      const detected = detectLanguage(els.sourceText.value) || "my";
      els.sourceLang.value = detected === "th" ? "my" : "th";
      els.targetLang.value = detected;
    } else {
      els.sourceLang.value = prevTarget;
      els.targetLang.value = prevSource;
    }

    if (currentOut) {
      els.sourceText.value = currentOut;
      updateCharCount();
      runTranslate();
    }
  });

  els.sourceText.addEventListener("input", () => {
    updateCharCount();
    clearTimeout(state.debounceTimer);
    if (!els.sourceText.value.trim()) {
      resetOutput();
      return;
    }
    if (state.autoTranslate) {
      state.debounceTimer = setTimeout(runTranslate, 650);
    }
  });

  els.sourceText.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      runTranslate();
    }
  });

  els.translateBtn.addEventListener("click", () => {
    clearTimeout(state.debounceTimer);
    runTranslate();
  });

  els.verifyBtn.addEventListener("click", runVerify);

  els.pasteBtn.addEventListener("click", async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        throw new Error("Clipboard unavailable");
      }
      const clip = await navigator.clipboard.readText();
      if (!clip) {
        showToast("Clipboard ထဲမှာ စာမရှိပါ", true);
        return;
      }
      els.sourceText.value = clip;
      updateCharCount();
      runTranslate();
    } catch (_) {
      els.sourceText.focus();
      showToast("စာကွက်ထဲ ဖိနှိပ်ပြီး Paste ချပေးပါ", true);
    }
  });

  els.clearBtn.addEventListener("click", () => {
    clearTimeout(state.debounceTimer);
    els.sourceText.value = "";
    updateCharCount();
    resetOutput();
    els.sourceText.focus();
  });

  els.copyBtn.addEventListener("click", async () => {
    if (!state.lastOutput) {
      showToast("Copy ကူးစရာ စာမရှိသေးပါ", true);
      return;
    }
    try {
      await navigator.clipboard.writeText(state.lastOutput);
      showToast("Copy ကူးပြီးပါပြီ!");
    } catch (_) {
      const temp = document.createElement("textarea");
      temp.value = state.lastOutput;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand("copy");
      document.body.removeChild(temp);
      showToast("Copy ကူးပြီးပါပြီ!");
    }
  });

  els.speakBtn.addEventListener("click", () => {
    if (!state.lastOutput) {
      showToast("နားထောင်စရာ စာမရှိသေးပါ", true);
      return;
    }
    if (!("speechSynthesis" in window)) {
      showToast("ဒီ Browser မှာ အသံထွက်စနစ် မပါဝင်ပါ", true);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(state.lastOutput);
    utter.lang = state.lastTargetLang === "th" ? "th-TH" : "my-MM";
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  });

  els.clearHistoryBtn.addEventListener("click", () => {
    if (state.history.length === 0) return;
    els.clearHistoryBtn.classList.add("hidden");
    els.confirmClearHistoryBtn.classList.remove("hidden");
    els.cancelClearHistoryBtn.classList.remove("hidden");
  });

  els.cancelClearHistoryBtn.addEventListener("click", () => {
    els.clearHistoryBtn.classList.remove("hidden");
    els.confirmClearHistoryBtn.classList.add("hidden");
    els.cancelClearHistoryBtn.classList.add("hidden");
  });

  els.confirmClearHistoryBtn.addEventListener("click", () => {
    state.history = [];
    saveHistory();
    renderHistory();
    els.clearHistoryBtn.classList.remove("hidden");
    els.confirmClearHistoryBtn.classList.add("hidden");
    els.cancelClearHistoryBtn.classList.add("hidden");
    showToast("မှတ်တမ်းအားလုံး ဖျက်ပြီးပါပြီ");
  });

  syncSettingsUI();
  updateCharCount();
  renderHistory();
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", initApp);
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    detectLanguage,
    normalizeThaiChat,
    normalizeBurmeseChat,
    buildAiPrompts
  };
}
