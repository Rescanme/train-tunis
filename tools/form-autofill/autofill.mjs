#!/usr/bin/env node
/**
 * DEBO Form Autofill Assistant (Playwright + floating Copy HUD)
 *
 * Standing rules enforced:
 *  - R-001: NEVER clicks Submit automatically — pauses for human review & CAPTCHA.
 *  - R-022: Reminds operator to verify paid/travel conditions before submitting.
 *  - R-057: Only non-Tunisian opportunities are listed.
 *  - R-060: Flags any form whose fee status needs verification; never pays fees.
 *
 * Usage:
 *   node autofill.mjs --list
 *   node autofill.mjs --dry-run
 *   node autofill.mjs --urgent
 *   node autofill.mjs --opp musikfest-2027
 *   node autofill.mjs --opp musikfest-2027 --artist GULTRAH
 *   node autofill.mjs
 */

import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTISTS_PATH = path.join(__dirname, "data", "artists.json");
const OPPS_PATH = path.join(__dirname, "data", "opportunities.json");
const STATE_DIR = path.join(__dirname, "state");
const STATE_PATH = path.join(STATE_DIR, "submissions.json");
const SHOTS_DIR = path.join(STATE_DIR, "screenshots");
const PROFILE_DIR = path.join(__dirname, ".debo-profile");

function parseArgs(argv) {
  const args = { list: false, dryRun: false, urgent: false, opp: null, artist: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--list") args.list = true;
    else if (a === "--dry-run") args.dryRun = true;
    else if (a === "--urgent") args.urgent = true;
    else if (a === "--opp") args.opp = argv[++i];
    else if (a === "--artist") args.artist = argv[++i]?.toUpperCase();
    else if (a === "--help" || a === "-h") {
      console.log(`
DEBO Form Autofill Assistant
  --list                  List all pending 2027 form tasks
  --dry-run               Preview queue & payload without opening browser
  --urgent                Only run deadlines <= 2026-12-31
  --opp <id>              Run one opportunity (e.g. musikfest-2027)
  --artist <KEY>          Filter one artist (ERKEZ, GULTRAH, AMINE, CONTRAST, DENYA, DENDRI)
`);
      process.exit(0);
    }
  }
  return args;
}

function loadJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function saveState(state) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2) + "\n", "utf8");
}

function ask(rl, promptText) {
  return new Promise((resolve) => rl.question(promptText, resolve));
}

function buildFieldPack(contact, artist, opp) {
  const isLongBioNeeded = true;
  return [
    { key: "artist_name", label: "Artist / Band Name", value: artist.name },
    { key: "contact_name", label: "Contact Full Name", value: contact.full_name },
    { key: "first_name", label: "First Name", value: contact.first_name },
    { key: "last_name", label: "Last Name", value: contact.last_name },
    { key: "role_title", label: "Role / Title (R-040)", value: artist.role_title },
    { key: "email", label: "Email", value: contact.email },
    { key: "phone", label: "Phone", value: contact.phone },
    { key: "organization", label: "Organization / Agency", value: contact.organization },
    { key: "city", label: "City", value: artist.city },
    { key: "country", label: "Country", value: artist.country },
    { key: "origin", label: "Origin / Location", value: artist.origin },
    { key: "genre", label: "Genre / Style", value: artist.genre },
    { key: "languages", label: "Language(s)", value: artist.languages },
    { key: "set_duration", label: "Set Duration (min)", value: artist.set_duration_minutes ? String(artist.set_duration_minutes) : "" },
    { key: "stage_count", label: "Musicians on Stage", value: artist.stage_count ? String(artist.stage_count) : "" },
    { key: "touring_count", label: "Touring Party Size", value: artist.touring_count ? String(artist.touring_count) : "" },
    { key: "lineup", label: "Lineup / Format", value: artist.lineup_summary },
    { key: "fee", label: "Reference Fee", value: artist.fee_reference },
    { key: "tech", label: "Tech / Backline Summary", value: artist.tech_summary },
    { key: "bio_short", label: "Short Bio (~40 words)", value: artist.bio_short },
    { key: "bio_long", label: "Full Bio (~80 words)", value: isLongBioNeeded ? artist.bio_long : artist.bio_short },
    { key: "epk_url", label: "EPK (PDF URL)", value: artist.epk_url },
    { key: "video_primary", label: "Primary Live Video URL", value: artist.video_primary },
    { key: "video_secondary", label: "Secondary Video URL", value: artist.video_secondary },
    { key: "spotify_url", label: "Spotify URL", value: artist.spotify_url },
    { key: "bandcamp_url", label: "Bandcamp URL", value: artist.bandcamp_url || "" },
    { key: "instagram_url", label: "Instagram URL", value: artist.instagram_url },
    { key: "facebook_url", label: "Facebook URL", value: artist.facebook_url || "" },
    { key: "website_url", label: "Website URL", value: artist.website_url },
    { key: "press_photo_url", label: "Press Photo URL", value: artist.press_photo_url },
    { key: "opp_note", label: "Opportunity", value: `${opp.name} (DL ${opp.deadline})` }
  ].filter((f) => f.value && String(f.value).trim().length > 0);
}

/**
 * In-page smart autofill + floating copy HUD.
 * Conservative matching: fills text/email/tel/url/number inputs & textareas only.
 * Never clicks Submit, never checks fee/legal consent boxes blindly.
 */
async function fillAndInjectHud(page, pack, meta) {
  const result = await page.evaluate(({ pack, meta }) => {
    const normalize = (s) =>
      (s || "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

    const byKey = Object.fromEntries(pack.map((f) => [f.key, f.value]));

    const rules = [
      // Contact / Manager
      { key: "email", match: /\b(e ?mail|courriel)\b/ },
      { key: "phone", match: /\b(phone|tel|telephone|mobile|whatsapp|cell)\b/ },
      { key: "first_name", match: /\b(first ?name|given ?name|prenom)\b/ },
      { key: "last_name", match: /\b(last ?name|family ?name|surname|nom de famille)\b/ },
      { key: "contact_name", match: /\b(contact name|your name|full name|manager name|submitter|applicant name|representative)\b/ },
      { key: "organization", match: /\b(company|agency|management|label|organization|organisation|representing)\b/ },
      { key: "role_title", match: /\b(title|role|position|fonction)\b/ },

      // Artist identity
      { key: "artist_name", match: /\b(artist name|band name|act name|group name|project name|performer name|ensemble|nom de l artiste|nom du groupe)\b/ },
      { key: "genre", match: /\b(genre|style|music type|category|sound)\b/ },
      { key: "city", match: /\b(city|town|ville|hometown|based in)\b/ },
      { key: "country", match: /\b(country|pays|nation)\b/ },
      { key: "origin", match: /\b(where are you from|origin|location|provenance)\b/ },

      // Links
      { key: "spotify_url", match: /\bspotify\b/ },
      { key: "bandcamp_url", match: /\bbandcamp\b/ },
      { key: "instagram_url", match: /\binstagram\b/ },
      { key: "facebook_url", match: /\bfacebook\b/ },
      { key: "epk_url", match: /\b(epk|press ?kit|dossier)\b/ },
      { key: "video_primary", match: /\b(youtube|video|live link|performance link|watch|footage|reel)\b/ },
      { key: "press_photo_url", match: /\b(photo|image|press pic|headshot)\b/ },
      { key: "website_url", match: /\b(website|web ?site|homepage|site web|url)\b/ },

      // Details & Bios
      { key: "set_duration", match: /\b(duration|length of set|set length|minutes|runtime)\b/ },
      { key: "stage_count", match: /\b(how many musicians|number of musicians|band size|members on stage|performers|effectif)\b/ },
      { key: "touring_count", match: /\b(touring party|traveling|total people|crew)\b/ },
      { key: "fee", match: /\b(fee|rate|cachet|budget|guarantee|compensation)\b/ },
      { key: "tech", match: /\b(tech|rider|backline|equipment|instrumentation|stage plot)\b/ },
      { key: "lineup", match: /\b(line ?up|instruments|formation|personnel|members)\b/ },
      { key: "bio_long", match: /\b(bio|biography|about|description|tell us about|artist statement|summary|pitch|presentation)\b/ }
    ];

    function getFieldLabel(el) {
      const parts = [];
      if (el.id) {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl) parts.push(lbl.innerText);
      }
      const parentLabel = el.closest("label");
      if (parentLabel) parts.push(parentLabel.innerText);
      const aria = el.getAttribute("aria-label");
      if (aria) parts.push(aria);
      const ariaBy = el.getAttribute("aria-labelledby");
      if (ariaBy) {
        ariaBy.split(/\s+/).forEach((id) => {
          const ref = document.getElementById(id);
          if (ref) parts.push(ref.innerText);
        });
      }
      // Formstack / Google Forms / generic container heading
      const container = el.closest(".fsFieldCell, .fsRowBody, .Qr7Oae, .freebirdFormviewerComponentsQuestionBaseRoot, .form-group, .field, fieldset, .mb-3, .mb-4");
      if (container) {
        const h = container.querySelector(".fsLabel, [role='heading'], legend, .field-label, label");
        if (h) parts.push(h.innerText);
      }
      parts.push(el.getAttribute("placeholder") || "");
      parts.push(el.getAttribute("name") || "");
      parts.push(el.id || "");
      return normalize(parts.join(" | "));
    }

    function setNativeValue(el, value) {
      const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (setter) setter.call(el, value);
      else el.value = value;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.dispatchEvent(new Event("blur", { bubbles: true }));
    }

    const candidates = Array.from(document.querySelectorAll("input, textarea")).filter((el) => {
      if (el.disabled || el.readOnly) return false;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      const type = (el.getAttribute("type") || "text").toLowerCase();
      if (["hidden", "submit", "button", "checkbox", "radio", "file", "password", "search", "image", "reset"].includes(type)) return false;
      return true;
    });

    const filled = [];
    const usedKeys = new Set();

    for (const el of candidates) {
      if (el.value && el.value.trim().length > 0) continue; // never overwrite user input
      const label = getFieldLabel(el);
      if (!label) continue;

      let chosen = null;
      const isTextarea = el.tagName === "TEXTAREA";

      for (const rule of rules) {
        if (!byKey[rule.key]) continue;
        if (rule.match.test(label)) {
          // Use short bio if textarea has tight maxlength
          if (rule.key === "bio_long") {
            const maxLen = Number(el.getAttribute("maxlength") || 0);
            if (maxLen > 0 && maxLen < byKey.bio_long.length && byKey.bio_short) {
              chosen = { key: "bio_short", value: byKey.bio_short };
            } else {
              chosen = { key: "bio_long", value: byKey.bio_long };
            }
          } else {
            // Avoid stuffing URL fields into textareas matching "description"
            if (isTextarea && /_url$/.test(rule.key) && !/link|url|video|spotify|youtube|epk/.test(label)) continue;
            chosen = { key: rule.key, value: byKey[rule.key] };
          }
          break;
        }
      }

      if (!chosen) continue;

      // Avoid double-filling artist_name into contact_name-like generic inputs
      if (["bio_long", "bio_short", "video_primary", "epk_url", "spotify_url"].includes(chosen.key) && usedKeys.has(chosen.key)) {
        continue;
      }

      setNativeValue(el, chosen.value);
      el.style.outline = "2px solid #16a34a";
      el.style.backgroundColor = "#f0fdf4";
      usedKeys.add(chosen.key);
      filled.push({ key: chosen.key, label: label.slice(0, 48) });
    }

    // Remove previous HUD if re-injected
    const existing = document.getElementById("debo-autofill-hud");
    if (existing) existing.remove();

    const hud = document.createElement("div");
    hud.id = "debo-autofill-hud";
    hud.style.cssText = [
      "position:fixed", "top:12px", "right:12px", "width:290px", "max-height:88vh",
      "overflow-y:auto", "z-index:2147483647", "background:#111827", "color:#f9fafb",
      "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif",
      "font-size:12px", "line-height:1.4", "border-radius:10px",
      "box-shadow:0 12px 32px rgba(0,0,0,0.45)", "border:1px solid #374151", "padding:12px"
    ].join(";");

    const feeBadge =
      meta.fee_status === "verified_free"
        ? `<span style="background:#065f46;color:#d1fae5;padding:2px 6px;border-radius:4px;font-weight:600;">0 FEE OK</span>`
        : `<span style="background:#991b1b;color:#fee2e2;padding:2px 6px;border-radius:4px;font-weight:600;">VERIFY 0 FEE (R-060)</span>`;

    hud.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="color:#ef4444;letter-spacing:0.5px;">DEBO AUTOFILL</strong>
        <button id="debo-hud-min" style="background:#374151;color:#fff;border:0;border-radius:4px;padding:2px 6px;cursor:pointer;font-size:11px;">Hide</button>
      </div>
      <div style="margin-bottom:6px;font-weight:600;">${meta.opp_name}</div>
      <div style="margin-bottom:6px;color:#d1d5db;">${meta.artist_name} &middot; DL ${meta.deadline}</div>
      <div style="margin-bottom:8px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
        ${feeBadge}
        <span style="background:#1e3a8a;color:#dbeafe;padding:2px 6px;border-radius:4px;">${filled.length} auto-filled</span>
      </div>
      <div style="font-size:11px;color:#fca5a5;margin-bottom:8px;padding:6px;background:#1f2937;border-radius:6px;">
        R-001: Check every green field, solve CAPTCHA, verify 0 fee, then click Submit YOURSELF.
      </div>
      <div id="debo-hud-body" style="display:flex;flex-direction:column;gap:5px;"></div>
    `;

    const body = hud.querySelector("#debo-hud-body");
    for (const f of pack) {
      const btn = document.createElement("button");
      btn.type = "button";
      const preview = String(f.value).length > 34 ? String(f.value).slice(0, 34) + "…" : String(f.value);
      btn.style.cssText =
        "text-align:left;background:#1f2937;color:#f3f4f6;border:1px solid #374151;border-radius:6px;padding:5px 7px;cursor:pointer;font-size:11px;";
      btn.innerHTML = `<div style="color:#9ca3af;font-size:10px;">${f.label}</div><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${preview.replace(/</g, "&lt;")}</div>`;
      btn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(f.value);
        } catch {
          const ta = document.createElement("textarea");
          ta.value = f.value;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        const prevBg = btn.style.background;
        btn.style.background = "#065f46";
        btn.style.borderColor = "#10b981";
        setTimeout(() => {
          btn.style.background = prevBg;
          btn.style.borderColor = "#374151";
        }, 700);
      });
      body.appendChild(btn);
    }

    hud.querySelector("#debo-hud-min").addEventListener("click", () => {
      const isHidden = body.style.display === "none";
      body.style.display = isHidden ? "flex" : "none";
      hud.querySelector("#debo-hud-min").textContent = isHidden ? "Hide" : "Show";
    });

    document.body.appendChild(hud);
    return { filledCount: filled.length, filled };
  }, { pack, meta });

  return result;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const artistsData = loadJson(ARTISTS_PATH);
  const oppsData = loadJson(OPPS_PATH);
  const state = loadJson(STATE_PATH, { updated_at: null, entries: {} });

  if (!artistsData || !oppsData) {
    console.error("Missing data files in tools/form-autofill/data/");
    process.exit(1);
  }

  let queue = [];
  for (const opp of oppsData.opportunities) {
    if (args.opp && opp.id !== args.opp) continue;
    if (args.urgent && opp.deadline > "2026-12-31") continue;
    for (const artistKey of opp.artists) {
      if (args.artist && artistKey !== args.artist) continue;
      const artist = artistsData.artists[artistKey];
      if (!artist) continue;
      const taskKey = `${opp.id}__${artistKey}`;
      const status = state.entries[taskKey]?.status || "pending";
      queue.push({ taskKey, opp, artistKey, artist, status });
    }
  }

  if (args.list || args.dryRun) {
    console.log(`\nDEBO 2027 Form Queue (audited ${oppsData.audit_date}) — ${queue.length} task(s)\n`);
    for (const t of queue) {
      const flag = t.opp.fee_status === "verified_free" ? "0€ OK" : "VERIFY 0€";
      console.log(`- [${t.status.toUpperCase()}] ${t.opp.id} | ${t.artistKey} | DL ${t.opp.deadline} | ${flag} | ${t.opp.form_url}`);
    }
    if (args.dryRun && queue[0]) {
      console.log(`\nSample field pack for ${queue[0].taskKey}:`);
      const sample = buildFieldPack(artistsData.contact, queue[0].artist, queue[0].opp);
      console.log(sample.map((f) => `  • ${f.label}: ${String(f.value).slice(0, 72)}`).join("\n"));
    }
    console.log(`\nAlready done / excluded:\n` + oppsData.excluded_or_already_done.map((x) => `  - ${x}`).join("\n") + "\n");
    return;
  }

  const pending = queue.filter((t) => t.status !== "submitted" && t.status !== "excluded");
  if (pending.length === 0) {
    console.log("Nothing pending in selected queue!");
    return;
  }

  const { chromium } = await import("playwright");
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  fs.mkdirSync(PROFILE_DIR, { recursive: true });

  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    viewport: { width: 1400, height: 900 }
  });
  const mainPage = context.pages()[0] || (await context.newPage());
  let currentPack = [];
  let currentMeta = null;
  let activePage = mainPage;

  // Automatically attach autofill + Copy HUD to any new tab opened via "APPLY HERE"
  context.on("page", async (newPage) => {
    activePage = newPage;
    try {
      await newPage.waitForLoadState("domcontentloaded", { timeout: 30000 });
      await newPage.waitForTimeout(1500);
      if (currentMeta && currentPack.length > 0) {
        const res = await fillAndInjectHud(newPage, currentPack, currentMeta);
        console.log(`\n[New tab] ${newPage.url()}\nAuto-filled ${res.filledCount} field(s) + Copy HUD injected!`);
      }
    } catch {}
  });

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    for (let i = 0; i < pending.length; i++) {
      const task = pending[i];
      const pack = buildFieldPack(artistsData.contact, task.artist, task.opp);
      const meta = {
        opp_name: task.opp.name,
        artist_name: task.artist.name,
        deadline: task.opp.deadline,
        fee_status: task.opp.fee_status
      };
      currentPack = pack;
      currentMeta = meta;
      activePage = mainPage;

      console.log("\n" + "=".repeat(72));
      console.log(`[${i + 1}/${pending.length}] ${task.opp.name} — ${task.artist.name}`);
      console.log(`URL:      ${task.opp.form_url}`);
      console.log(`Deadline: ${task.opp.deadline_note}`);
      console.log(`Fee:      ${task.opp.fee_note}`);
      if (task.opp.already_submitted.length) {
        console.log(`Already submitted (skip!): ${task.opp.already_submitted.join(", ")}`);
      }
      if (task.artist.notes) console.log(`Artist note: ${task.artist.notes}`);
      console.log("=".repeat(72));

      await mainPage.goto(task.opp.form_url, { waitUntil: "domcontentloaded", timeout: 45000 });
      await mainPage.waitForTimeout(1500);

      let fillRes = await fillAndInjectHud(mainPage, pack, meta);
      console.log(`Auto-filled ${fillRes.filledCount} field(s) + injected Copy HUD (top-right).`);

      while (true) {
        const ans = (
          await ask(
            rl,
            `\nAction? [f]=re-fill active/latest tab | [s]=mark SUBMITTED | [x]=EXCLUDE (fee/ineligible) | [k]=skip for later | [q]=quit : `
          )
        )
          .trim()
          .toLowerCase();

        if (ans === "f") {
          const allPages = context.pages().filter((p) => !p.isClosed());
          const targetPage = allPages[allPages.length - 1] || activePage;
          activePage = targetPage;
          await targetPage.waitForLoadState("domcontentloaded", { timeout: 15000 }).catch(() => {});
          fillRes = await fillAndInjectHud(targetPage, pack, meta);
          console.log(`Re-ran autofill on ${targetPage.url()}: ${fillRes.filledCount} new field(s) filled + HUD refreshed.`);
        } else if (ans === "s" || ans === "x" || ans === "k") {
          const statusMap = { s: "submitted", x: "excluded", k: "skipped" };
          const allPages = context.pages().filter((p) => !p.isClosed());
          const targetPage = allPages[allPages.length - 1] || activePage;
          const shotPath = path.join(SHOTS_DIR, `${task.taskKey}_${statusMap[ans]}.png`);
          try {
            await targetPage.screenshot({ path: shotPath, fullPage: false });
          } catch {}
          state.updated_at = new Date().toISOString();
          state.entries[task.taskKey] = {
            status: statusMap[ans],
            at: state.updated_at,
            url: targetPage.url(),
            auto_filled: fillRes.filledCount,
            screenshot: fs.existsSync(shotPath) ? shotPath : null
          };
          saveState(state);
          console.log(`Saved status: ${statusMap[ans]} -> ${STATE_PATH}`);
          // Close extra tabs before moving to next opportunity
          for (const extra of allPages) {
            if (extra !== mainPage) await extra.close().catch(() => {});
          }
          break;
        } else if (ans === "q") {
          console.log("Stopping — progress saved.");
          return;
        }
      }
    }
  } finally {
    rl.close();
    await context.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
