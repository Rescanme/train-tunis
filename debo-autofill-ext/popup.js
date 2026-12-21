const LIVE_DATA_URL = "https://debo-dashboard.vercel.app/forms-data.json";
const STORAGE_STATUS = "debo_ext_status_v1";
const STORAGE_DATA = "debo_ext_data_v3";

function resolveArtistForOpp(artist, opp) {
  if (!artist) return null;
  if (opp?.formatOverride === "SOLO" && artist.solo_override) {
    return { ...artist, ...artist.solo_override };
  }
  return artist;
}

let appData = null;
let statusMap = {};
let activeTab = null;
let detectedOpp = null;
let lastArtistKey = null;

const el = (id) => document.getElementById(id);

async function getStorage(keys) {
  return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
}

async function setStorage(obj) {
  return new Promise((resolve) => chrome.storage.local.set(obj, resolve));
}

async function loadFallbackData() {
  const res = await fetch(chrome.runtime.getURL("data/fallback.json"));
  return res.json();
}

async function syncLiveData(silent = true) {
  try {
    const res = await fetch(`${LIVE_DATA_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const fresh = await res.json();
    if (!fresh?.artists || !fresh?.opportunities) throw new Error("Invalid payload");
    appData = fresh;
    await setStorage({ [STORAGE_DATA]: fresh });
    el("syncMeta").textContent = `Sync OK · ${fresh.updated_at || "live"}`;
    renderAll();
    if (!silent) showResult("ok", "Liste mise à jour depuis Vercel", `${fresh.opportunities.length} opportunités chargées.`);
  } catch (err) {
    if (!silent) showResult("warn", "Sync impossible (mode hors-ligne)", String(err.message || err));
  }
}

function taskKey(oppId, artistKey) {
  return `${oppId}::${artistKey}`;
}

function detectOpportunity(url) {
  if (!url || !appData?.opportunities) return null;
  try {
    const host = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
    const matchesUrl = (candidate) => {
      if (!candidate) return false;
      try {
        const oppHost = new URL(candidate).hostname.replace(/^www\./, "").toLowerCase();
        return host === oppHost || host.endsWith("." + oppHost) || oppHost.endsWith("." + host);
      } catch {
        return false;
      }
    };
    return (
      appData.opportunities.find((opp) => matchesUrl(opp.url) || matchesUrl(opp.faqUrl)) || null
    );
  } catch {
    return null;
  }
}

function showResult(kind, title, detail = "") {
  const box = el("resultBox");
  box.className = `result ${kind}`;
  box.innerHTML = "";
  const strong = document.createElement("strong");
  strong.textContent = title;
  box.appendChild(strong);
  if (detail) {
    const sm = document.createElement("small");
    sm.textContent = detail;
    box.appendChild(sm);
  }
}

function renderEpkHelper(artistKey) {
  const artist = appData?.artists?.[artistKey];
  const helper = el("epkHelper");
  const mp3Sec = el("mp3Section");
  if (!artist) {
    helper.classList.add("hidden");
    return;
  }
  helper.classList.remove("hidden");
  el("epkArtistName").textContent = artist.name;

  const epkLinkEl = el("epkOpenLink");
  const epkCopyEl = el("epkCopyBtn");
  if (artist.epk_url) {
    epkLinkEl.classList.remove("hidden");
    epkCopyEl.classList.remove("hidden");
    epkLinkEl.href = artist.epk_url;
    epkCopyEl.onclick = async () => {
      await navigator.clipboard.writeText(artist.epk_url);
      epkCopyEl.textContent = "Copié ✓";
      setTimeout(() => (epkCopyEl.textContent = "Copier lien"), 1200);
    };
  } else {
    epkLinkEl.classList.add("hidden");
    epkCopyEl.classList.add("hidden");
  }

  mp3Sec.innerHTML = "";
  const mp3s = Array.isArray(artist.mp3_files) ? artist.mp3_files : [];
  if (mp3s.length > 0) {
    mp3Sec.classList.remove("hidden");
    const head = document.createElement("div");
    head.className = "mp3-head";
    head.innerHTML = `<span>🎵 ${mp3s.length} MP3 disponibles</span>`;
    if (artist.mp3_folder_url) {
      const fLink = document.createElement("a");
      fLink.href = artist.mp3_folder_url;
      fLink.target = "_blank";
      fLink.rel = "noreferrer";
      fLink.textContent = "Dossier Drive ↗";
      head.appendChild(fLink);
    }
    mp3Sec.appendChild(head);

    const list = document.createElement("div");
    list.className = "mp3-list";
    mp3s.forEach((t) => {
      const row = document.createElement("div");
      row.className = "mp3-row";
      const nm = document.createElement("span");
      nm.className = "mp3-name";
      nm.textContent = t.name;
      if (t.label) {
        const sm = document.createElement("small");
        sm.textContent = t.label;
        nm.appendChild(sm);
      }
      const btns = document.createElement("div");
      btns.className = "mp3-btns";
      const dl = document.createElement("a");
      dl.className = "mp3-btn";
      dl.href = t.download_url || t.url;
      dl.target = "_blank";
      dl.rel = "noreferrer";
      dl.title = "Télécharger MP3";
      dl.textContent = "⬇";
      const cp = document.createElement("button");
      cp.className = "mp3-btn";
      cp.title = "Copier lien Drive";
      cp.textContent = "⧉";
      cp.onclick = async () => {
        await navigator.clipboard.writeText(t.url);
        cp.textContent = "✓";
        setTimeout(() => (cp.textContent = "⧉"), 1000);
      };
      btns.appendChild(dl);
      btns.appendChild(cp);
      row.appendChild(nm);
      row.appendChild(btns);
      list.appendChild(row);
    });
    mp3Sec.appendChild(list);
  } else {
    mp3Sec.classList.remove("hidden");
    const miss = document.createElement("div");
    miss.className = "mp3-missing";
    miss.textContent =
      (artist.missing_assets && artist.missing_assets[0]) ||
      "⚠ Aucun MP3 trouvé dans Drive/Dropbox — à fournir.";
    mp3Sec.appendChild(miss);
  }
}

async function fillWithArtist(artistKey) {
  const baseArtist = appData?.artists?.[artistKey];
  if (!baseArtist || !activeTab?.id) return;
  const artist = resolveArtistForOpp(baseArtist, detectedOpp);
  lastArtistKey = artistKey;
  renderEpkHelper(artistKey);

  const url = activeTab.url || "";
  if (url.startsWith("chrome://") || url.startsWith("brave://") || url.startsWith("chrome-extension://")) {
    showResult("err", "Page système protégée", "Ouvrez d'abord un formulaire festival dans cet onglet.");
    return;
  }

  if (detectedOpp?.feeStatus === "paid") {
    showResult(
      "err",
      "⚠ EXCLUSION R-060 — Formulaire payant",
      detectedOpp.feeNote || "Ne pas soumettre de candidature payante."
    );
    return;
  }

  showResult("warn", `Remplissage en cours (${artist.shortLabel})…`, "Analyse de la page et des iframes.");
  const overwrite = el("overwriteToggle").checked;

  try {
    // 1. Inject filler.js in all frames
    await chrome.scripting.executeScript({
      target: { tabId: activeTab.id, allFrames: true },
      files: ["filler.js"],
    });
    // 2. Run autofill in all frames
    const results = await chrome.scripting.executeScript({
      target: { tabId: activeTab.id, allFrames: true },
      func: (payload) => {
        if (typeof window.__deboRunAutofill !== "function") {
          return { filled: [], fileUploads: [], skipped: [] };
        }
        return window.__deboRunAutofill(payload);
      },
      args: [{ artist, contact: appData.contact, options: { overwrite } }],
    });

    const allFilled = [];
    const allFiles = [];
    const allSkipped = [];
    results.forEach((r) => {
      const res = r?.result;
      if (!res) return;
      if (Array.isArray(res.filled)) allFilled.push(...res.filled);
      if (Array.isArray(res.fileUploads)) allFiles.push(...res.fileUploads);
      if (Array.isArray(res.skipped)) allSkipped.push(...res.skipped);
    });

    if (allFilled.length > 0) {
      const keys = [...new Set(allFilled.map((x) => x.field))].join(", ");
      const fileMsg = allFiles.length > 0 ? ` · 📎 ${allFiles.length} upload fichier manuel` : "";
      showResult(
        "ok",
        `✓ ${allFilled.length} champ(s) rempli(s) — ${artist.shortLabel}`,
        `${keys}${fileMsg}. Vérifiez puis cliquez Envoyer.`
      );
    } else if (allSkipped.length > 0) {
      showResult(
        "warn",
        `Champs déjà remplis (${allSkipped.length})`,
        "Cochez « Écraser les champs déjà remplis » si vous voulez remplacer."
      );
    } else {
      showResult(
        "warn",
        "Aucun champ compatible trouvé",
        "Vérifiez que le formulaire est ouvert (ou passez à l'étape suivante du formulaire multi-pages)."
      );
    }
  } catch (err) {
    showResult("err", "Impossible d'injecter sur cette page", String(err.message || err));
  }
}

function renderAll() {
  if (!appData) return;

  // Detected opportunity banner
  detectedOpp = detectOpportunity(activeTab?.url);
  if (detectedOpp) {
    const detBox = el("detectedBox");
    detBox.classList.remove("hidden");
    detBox.classList.toggle("danger", detectedOpp.feeStatus === "paid");
    el("detectedName").textContent = detectedOpp.name;
    if (detectedOpp.feeStatus === "paid") {
      el("detectedMeta").textContent = `EXCLUSION R-060 : ${detectedOpp.excludedReason || "payant — ne pas envoyer"}`;
    } else if (!detectedOpp.artists.length && detectedOpp.alreadySubmitted?.length) {
      el("detectedMeta").textContent = `✓ Déjà envoyés : ${detectedOpp.alreadySubmitted.join(", ")}`;
    } else {
      const modeTxt = detectedOpp.formatOverride ? ` · ${detectedOpp.formatOverride} uniquement` : "";
      el("detectedMeta").textContent = `DL ${detectedOpp.deadlineLabel} · Projets: ${detectedOpp.artists.join(", ")}${modeTxt}`;
    }
  } else {
    el("detectedBox").classList.add("hidden");
  }

  // Artist 1-click buttons
  const grid = el("artistGrid");
  grid.innerHTML = "";
  Object.values(appData.artists).forEach((artist) => {
    const effective = resolveArtistForOpp(artist, detectedOpp);
    const btn = document.createElement("button");
    const isSuggested = detectedOpp?.artists?.includes(artist.key);
    const isDone = detectedOpp && statusMap[taskKey(detectedOpp.id, artist.key)] === "done";
    btn.className = `artist-btn${isSuggested ? " suggested" : ""}${isDone ? " done" : ""}`;
    btn.innerHTML = `<span>${effective.shortLabel}</span><small>${isDone ? "envoyé ✓" : isSuggested ? "à envoyer" : "remplir"}</small>`;
    btn.onclick = () => fillWithArtist(artist.key);
    grid.appendChild(btn);
  });

  // Queue stats + list
  const allTasks = [];
  appData.opportunities.forEach((opp) => {
    opp.artists.forEach((ak) => {
      allTasks.push({ opp, artistKey: ak, key: taskKey(opp.id, ak) });
    });
  });
  const doneCount = allTasks.filter((t) => statusMap[t.key] === "done").length;
  el("progressText").textContent = `${doneCount} / ${allTasks.length}`;
  el("progressFill").style.width = `${allTasks.length ? Math.round((doneCount / allTasks.length) * 100) : 0}%`;

  const qList = el("queueList");
  qList.innerHTML = "";
  appData.opportunities.forEach((opp) => {
    opp.artists.forEach((ak) => {
      const k = taskKey(opp.id, ak);
      const isDone = statusMap[k] === "done";
      const item = document.createElement("div");
      item.className = `q-item${opp.urgent && !isDone ? " urgent" : ""}`;

      const main = document.createElement("div");
      main.className = "q-main";
      const title = document.createElement("div");
      title.className = "q-title";
      const labelAk = opp.formatOverride === "SOLO" && appData.artists[ak]?.solo_override ? `${ak} (Solo)` : ak;
      title.textContent = `${labelAk} → ${opp.name}`;
      const meta = document.createElement("div");
      meta.className = "q-meta";
      meta.textContent = `DL ${opp.deadlineLabel}${opp.feeStatus === "verify" ? " · vérif 0€" : " · 0€"}${opp.formatOverride ? ` · ${opp.formatOverride}` : ""}`;
      main.appendChild(title);
      main.appendChild(meta);

      const actions = document.createElement("div");
      actions.className = "q-actions";
      const openA = document.createElement("a");
      openA.className = "q-open";
      openA.href = opp.url;
      openA.target = "_blank";
      openA.rel = "noreferrer";
      openA.textContent = "Ouvrir";

      const checkBtn = document.createElement("button");
      checkBtn.className = `q-check${isDone ? " done" : ""}`;
      checkBtn.title = isDone ? "Marquer à faire" : "Marquer envoyé";
      checkBtn.textContent = isDone ? "✓" : "○";
      checkBtn.onclick = async () => {
        if (statusMap[k] === "done") delete statusMap[k];
        else statusMap[k] = "done";
        await setStorage({ [STORAGE_STATUS]: statusMap });
        renderAll();
      };

      actions.appendChild(openA);
      actions.appendChild(checkBtn);
      item.appendChild(main);
      item.appendChild(actions);
      qList.appendChild(item);
    });
  });
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab || null;

  const stored = await getStorage([STORAGE_STATUS, STORAGE_DATA]);
  statusMap = stored[STORAGE_STATUS] || {};
  appData = stored[STORAGE_DATA] || (await loadFallbackData());

  el("syncBtn").onclick = () => syncLiveData(false);

  renderAll();
  // Silently refresh from Vercel so new artists/opps appear automatically
  syncLiveData(true);
}

init();
