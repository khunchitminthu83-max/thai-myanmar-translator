const STORAGE_KEYS = {
  engine: "th_mm_engine",
  apiKey: "th_mm_gemini_key",
  typoFix: "th_mm_typo_fix",
  autoTranslate: "th_mm_auto_translate",
  history: "th_mm_history"
};

function detectLanguage(text) {
  const thaiCount = (text.match(/[\u0E00-\u0E7F]/g) || []).length;
  const myanmarCount = (text.match(/[\u1000-\u109F]/g) || []).length;
  if (thaiCount === 0 && myanmarCount === 0) return null;
  return thaiCount >= myanmarCount ? "th" : "my";
}

function normalizeThaiChat(text) {
  let result = text;
  const changes = [];

  const rules = [
    {
      pattern: /ไม่ยาก(?=\s*(?:ให้|ไห้|คิด|คุย|รู้|ถาม|แน่ใจ|นอน|ไป|มา|ทำ|อยู่|เป็น|ได้|เจอ|เห็น|รัก|ชอบ|สน|ยุ่ง|หยุ้ง))/g,
      replace: "ไม่อยาก",
      label: "ไม่ยาก → ไม่อยาก"
    },
    {
      pattern: /(^|[\s\u0E00-\u0E7F])(?<!ไม่)(?<!อ)ยาก(?=\s*(?:ให้|ไห้|แน่ใจ|รู้|คุย|ถาม|จะ|ได้|นอน|เจอ))/g,
      replace: "$1อยาก",
      label: "ยาก → อยาก"
    },
    {
      pattern: /ก็ย่า/g,
      replace: "ก็อย่า",
      label: "ก็ย่า → ก็อย่า"
    },
    {
      pattern: /(?<!คุณ)(?<!ปู่)(?<!อ)ย่า(?=(?:นอน|คิด|ไป|มา|ทำ|คุย|ลืม|โกรธ|งอน|พึ่ง|เพิ่ง|หาย))/g,
      replace: "อย่า",
      label: "ย่า → อย่า"
    },
    {
      pattern: /(?<!ร้อง)ไห้/g,
      replace: "ให้",
      label: "ไห้ → ให้"
    },
    {
      pattern: /หยุ้ง/g,
      replace: "ยุ่ง",
      label: "หยุ้ง → ยุ่ง"
    },
    {
      pattern: /มั้ย/g,
      replace: "ไหม",
      label: "มั้ย → ไหม"
    },
    {
      pattern: /เทอ/g,
      replace: "เธอ",
      label: "เทอ → เธอ"
    },
    {
      pattern: /คุน/g,
      replace: "คุณ",
      label: "คุน → คุณ"
    },
    {
      pattern: /ก้อ/g,
      replace: "ก็",
      label: "ก้อ → ก็"
    },
    {
      pattern: /จิง/g,
      replace: "จริง",
      label: "จิง → จริง"
    },
    {
      pattern: /แร้ว/g,
      replace: "แล้ว",
      label: "แร้ว → แล้ว"
    },
    {
      pattern: /เรย/g,
      replace: "เลย",
      label: "เรย → เลย"
    },
    {
      pattern: /เปน/g,
      replace: "เป็น",
      label: "เปน → เป็น"
    },
    {
      pattern: /เด่ว/g,
      replace: "เดี๋ยว",
      label: "เด่ว → เดี๋ยว"
    },
    {
      pattern: /ม่าย/g,
      replace: "ไม่",
      label: "ม่าย → ไม่"
    },
    {
      pattern: /ป่าว/g,
      replace: "หรือเปล่า",
      label: "ป่าว → หรือเปล่า"
    }
  ];

  for (const rule of rules) {
    const next = result.replace(rule.pattern, rule.replace);
    if (next !== result) {
      result = next;
      changes.push(rule.label);
    }
  }

  return {
    normalized: result,
    changed: result !== text,
    changes
  };
}

async function translateViaGoogle(text, src, tgt) {
  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx" +
    `&sl=${encodeURIComponent(src)}&tl=${encodeURIComponent(tgt)}&dt=t&q=${encodeURIComponent(text)}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Google HTTP ${res.status}`);
  }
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
  if (!res.ok) {
    throw new Error(`MyMemory HTTP ${res.status}`);
  }
  const data = await res.json();
  const translated = data && data.responseData && data.responseData.translatedText;
  if (!translated) {
    throw new Error("Empty MyMemory response");
  }
  return translated.trim();
}

async function translateViaGemini(text, src, tgt, apiKey) {
  const srcName = src === "th" ? "Thai" : "Burmese (Myanmar)";
  const tgtName = tgt === "th" ? "Thai" : "Burmese (Myanmar)";

  const prompt =
    `Translate the following ${srcName} message into natural ${tgtName}. ` +
    "Understand casual chat slang, abbreviations, and common typing mistakes " +
    "(such as ย่า->อย่า, ยาก->อยาก, ไห้->ให้, หยุ้ง->ยุ่ง). " +
    "Output ONLY the translated text without quotes, pronunciation, or explanation.\n\n" +
    text;

  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastError = null;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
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
      lastError = new Error(msg);
      if (res.status === 404) continue;
      throw lastError;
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

    if (out) {
      return { text: out.trim(), model };
    }
    lastError = new Error("Gemini returned empty text");
  }

  throw lastError || new Error("Gemini request failed");
}

function initApp() {
  const els = {
    engineStatus: document.getElementById("engineStatus"),
    settingsToggleBtn: document.getElementById("settingsToggleBtn"),
    settingsPanel: document.getElementById("settingsPanel"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    engineSelector: document.getElementById("engineSelector"),
    geminiApiKey: document.getElementById("geminiApiKey"),
    toggleKeyVisBtn: document.getElementById("toggleKeyVisBtn"),
    saveSettingsBtn: document.getElementById("saveSettingsBtn"),
    typoFixToggle: document.getElementById("typoFixToggle"),
    autoTranslateToggle: document.getElementById("autoTranslateToggle"),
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
    apiKey: localStorage.getItem(STORAGE_KEYS.apiKey) || "",
    typoFix: localStorage.getItem(STORAGE_KEYS.typoFix) !== "false",
    autoTranslate: localStorage.getItem(STORAGE_KEYS.autoTranslate) !== "false",
    history: loadHistory(),
    lastOutput: "",
    lastTargetLang: "my",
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
    }, 2400);
  }

  function syncSettingsUI() {
    els.geminiApiKey.value = state.apiKey;
    els.typoFixToggle.checked = state.typoFix;
    els.autoTranslateToggle.checked = state.autoTranslate;

    els.engineSelector.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.engine === state.engine);
    });

    if (state.engine === "gemini") {
      els.engineStatus.textContent = state.apiKey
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
        setOutput(item.translated, item.tgt, "မှတ်တမ်းမှ ပြန်ဖော်ပြထားသည်");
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
    if (existingIdx !== -1) {
      state.history.splice(existingIdx, 1);
    }
    state.history.unshift({ src, tgt, source, translated, at: Date.now() });
    state.history = state.history.slice(0, 30);
    saveHistory();
    renderHistory();
  }

  function setOutput(text, targetLang, meta) {
    state.lastOutput = text;
    state.lastTargetLang = targetLang;
    els.outputText.textContent = text;
    els.resultMeta.textContent = meta || "";
  }

  function resetOutput() {
    state.lastOutput = "";
    els.outputText.innerHTML = '<span class="placeholder-text">ဘာသာပြန်ရလဒ် ဒီမှာ ပေါ်လာပါမယ်...</span>';
    els.resultMeta.textContent = "";
    els.typoNotice.classList.add("hidden");
    els.typoNotice.textContent = "";
  }

  function updateCharCount() {
    const len = els.sourceText.value.length;
    els.charCount.textContent = `${len} လုံး`;
  }

  function resolveDirection(text) {
    let src = els.sourceLang.value;
    let tgt = els.targetLang.value;

    if (src === "auto") {
      const detected = detectLanguage(text);
      src = detected || "th";
      tgt = src === "th" ? "my" : "th";
      els.targetLang.value = tgt;
    } else if (src === tgt) {
      tgt = src === "th" ? "my" : "th";
      els.targetLang.value = tgt;
    }
    return { src, tgt };
  }

  async function runTranslate() {
    const rawText = els.sourceText.value.trim();
    if (!rawText) {
      resetOutput();
      return;
    }

    const requestId = ++state.activeRequestId;
    const { src, tgt } = resolveDirection(rawText);

    let textToTranslate = rawText;
    els.typoNotice.classList.add("hidden");
    els.typoNotice.textContent = "";

    if (src === "th" && state.typoFix && state.engine === "free") {
      const norm = normalizeThaiChat(rawText);
      if (norm.changed) {
        textToTranslate = norm.normalized;
        els.typoNotice.textContent = `စာရိုက်မှား ပြင်ဆင်ပြီး: ${norm.changes.join(", ")}`;
        els.typoNotice.classList.remove("hidden");
      }
    }

    if (state.engine === "gemini" && !state.apiKey) {
      els.settingsPanel.classList.remove("hidden");
      showToast("Gemini API Key ထည့်ပေးပါ (သို့မဟုတ် Free Translate ကိုရွေးပါ)", true);
      return;
    }

    els.translateBtn.disabled = true;
    els.translateBtn.textContent = "ဘာသာပြန်နေသည်...";
    els.resultMeta.textContent = "ခဏစောင့်ပါ...";

    try {
      let translated = "";
      let meta = "";

      if (state.engine === "gemini") {
        const res = await translateViaGemini(rawText, src, tgt, state.apiKey);
        translated = res.text;
        meta = `Gemini AI (${res.model})`;
      } else {
        try {
          translated = await translateViaGoogle(textToTranslate, src, tgt);
          meta = "Free Translate (Google)";
        } catch (googleErr) {
          translated = await translateViaMyMemory(textToTranslate, src, tgt);
          meta = "Free Translate (MyMemory Backup)";
        }
      }

      if (requestId !== state.activeRequestId) return;

      if (!translated) {
        throw new Error("ဘာသာပြန်ရလဒ် မရရှိပါ");
      }

      setOutput(translated, tgt, `${src === "th" ? "ထိုင်း" : "မြန်မာ"} → ${tgt === "th" ? "ထိုင်း" : "မြန်မာ"} · ${meta}`);
      addHistoryItem(src, tgt, rawText, translated);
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

  // Event listeners
  els.settingsToggleBtn.addEventListener("click", () => {
    els.settingsPanel.classList.toggle("hidden");
  });

  els.closeSettingsBtn.addEventListener("click", () => {
    els.settingsPanel.classList.add("hidden");
  });

  els.engineSelector.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.engine = btn.dataset.engine;
      localStorage.setItem(STORAGE_KEYS.engine, state.engine);
      syncSettingsUI();
      showToast(state.engine === "gemini" ? "Gemini AI စနစ်သို့ ပြောင်းပြီးပါပြီ" : "Free Translate စနစ်သို့ ပြောင်းပြီးပါပြီ");
    });
  });

  els.toggleKeyVisBtn.addEventListener("click", () => {
    const isPwd = els.geminiApiKey.type === "password";
    els.geminiApiKey.type = isPwd ? "text" : "password";
    els.toggleKeyVisBtn.textContent = isPwd ? "ဖွက်" : "ပြ";
  });

  els.saveSettingsBtn.addEventListener("click", () => {
    state.apiKey = els.geminiApiKey.value.trim();
    localStorage.setItem(STORAGE_KEYS.apiKey, state.apiKey);
    if (state.apiKey) {
      state.engine = "gemini";
      localStorage.setItem(STORAGE_KEYS.engine, "gemini");
    }
    syncSettingsUI();
    showToast("ဆက်တင် သိမ်းဆည်းပြီးပါပြီ");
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
      const detected = detectLanguage(els.sourceText.value) || "th";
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
  module.exports = { detectLanguage, normalizeThaiChat };
}
