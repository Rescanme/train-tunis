#!/usr/bin/env node
// DEBO Cloud Browser Form Runner (calls Supabase Edge Function `browser-submit` -> Steel.dev / Browserbase)
// Default mode is DRY-RUN (fills form + uploads EPK + prints liveViewerUrl for review / Turnstile).
// Final submission ONLY happens when you explicitly pass `--submit`.
//
// Usage:
//   DEBO_JWT="<your-supabase-user-jwt>" node tools/form-autofill/cloud_submit.mjs health
//   DEBO_JWT="<your-supabase-user-jwt>" node tools/form-autofill/cloud_submit.mjs denya-musikfest
//   DEBO_JWT="<your-supabase-user-jwt>" node tools/form-autofill/cloud_submit.mjs denya-musikfest --submit
//   DEBO_JWT="<your-supabase-user-jwt>" node tools/form-autofill/cloud_submit.mjs denya-great-escape
//   DEBO_JWT="<your-supabase-user-jwt>" node tools/form-autofill/cloud_submit.mjs denya-music-imbizo
//   DEBO_JWT="<your-supabase-user-jwt>" node tools/form-autofill/cloud_submit.mjs denya-folkest
//   DEBO_JWT="<your-supabase-user-jwt>" node tools/form-autofill/cloud_submit.mjs close <sessionId> [steel|browserbase]

const ENDPOINT = process.env.DEBO_BROWSER_SUBMIT_URL
  || "https://mkgchdikgoqsignweogp.supabase.co/functions/v1/browser-submit";
const JWT = process.env.DEBO_JWT || "";
const PROVIDER = process.env.DEBO_BROWSER_PROVIDER || "auto";

const DENYA_BIO_78 =
  'Formed in 2021 at CCIH Hammamet, DENYA unites Tunisian vocalist Mohamed Ali "Dali" Chebil ' +
  "(ISMT, La Rachidia, Al Ziara soloist since 2015) and composer-arranger Mohamed Ben Salha " +
  "(nay/kawala, ISMT professor). Blending Tunisian malouf, Sufi heritage, contemporary poetry, " +
  "and modern arrangements, their 8-track debut album DENYA (2023, Studio 8 Radio Nationale Tunisienne) " +
  'won 1st Prize "Micro d\'Or" (Nouveaux genres) at the 21st Festival de la Chanson Tunisienne for ' +
  '"Mreya," leading to Hammamet International Festival, 4e Art Tunis, and B7L9 (2026).';

const DENYA_EPK_URL = "https://debo-dashboard.vercel.app/epk/denya-epk.pdf";
const DENYA_YT_MREYA = "https://www.youtube.com/watch?v=JsBEnQfZ5s0";
const DENYA_YT_MALLA_RAHA = "https://www.youtube.com/watch?v=BR9M0wouxOk";
const DENYA_SPOTIFY = "https://open.spotify.com/intl-fr/artist/03BgaCpEKpepM1iykl4C5l";
const DENYA_IG = "https://www.instagram.com/dali.chebil/";

const PRESETS = {
  "denya-musikfest": {
    url: "https://fest.formstack.com/forms/musikfest_performing_arts_submission_2027",
    fields: [
      { label: "Performer/Group Name", value: "DENYA" },
      { label: "Genre", value: "Contemporary Sufi / Tunisian Heritage / World Music" },
      { label: "Home City", value: "Tunis, Tunisia" },
      { label: "previous or upcoming bookings", value: "57th Festival International de Hammamet (2023); Les Nuits du Musée de Sousse (2023); Théâtre Le 4e Art Tunis (2023); Institut Français de Tunisie (2022); Ramadan Nights at B7L9 Art Centre, La Marsa (2026); 1st Prize Micro d'Or, 21st Festival de la Chanson Tunisienne (2023)." },
      { label: "How many performers", value: "Duo core (2: vocals + ney/kawala), adaptable ensemble up to 7-8" },
      { label: "brief bio", value: DENYA_BIO_78 },
      { label: "How long have you been actively", value: "Since 2021 (5 years)" },
      { label: "YouTube link", value: DENYA_YT_MREYA },
      { label: "First Name", value: "Mohamed Seddik" },
      { label: "Last Name", value: "Kekli" },
      { label: "Phone", value: "+33 6 75 87 17 96" },
      { label: "Confirm Email", value: "seddik.kekli@gmail.com" },
      { label: "Email", value: "seddik.kekli@gmail.com" },
      { label: "relation to artist", value: "Manager / Booking Agent" },
      { label: "Additional Comments", value: `EPK PDF: ${DENYA_EPK_URL} | Spotify: ${DENYA_SPOTIFY} | Secondary live/video link: ${DENYA_YT_MALLA_RAHA}` },
    ],
    files: [
      { url: DENYA_EPK_URL, filename: "denya-epk.pdf", mimeType: "application/pdf" },
    ],
  },
  "denya-great-escape": {
    url: "https://ems.greatescapefestival.com/artist-application/",
    fields: [
      { label: "Artist Name", value: "DENYA" },
      { label: "links to your music", value: `${DENYA_YT_MREYA}\n${DENYA_SPOTIFY}` },
      { label: "Biography", value: DENYA_BIO_78 },
      { label: "nationality", value: "Tunisia" },
      { label: "City", value: "Tunis" },
      { label: "recent and upcoming live performances", value: "Ramadan Nights at B7L9 Art Centre, La Marsa, Tunis (14 Mar 2026); 57th Festival International de Hammamet (Aug 2023); Les Nuits du Musée de Sousse (Aug 2023); Théâtre Le 4e Art Tunis (Apr 2023)." },
      { label: "recent media coverage", value: "https://www.cmam.tn/activite/en/184/DENYA.html | https://www.arabnews.fr/mosaique/denya-de-dali-chebil-modernite-et-innovation-364491 | https://kapitalis.com/tunisie/2023/03/12/le-palmares-de-la-21e-edition-du-festival-de-la-chanson-tunisienne/" },
      { label: "Instagram", value: DENYA_IG },
      { label: "Spotify", value: DENYA_SPOTIFY },
      { label: "YouTube", value: "https://www.youtube.com/channel/UCQNiZbKTta_k2iLPkSUK5RA" },
      { label: "Role", value: "Manager / Booking Agent" },
      { label: "Email", value: "seddik.kekli@gmail.com" },
      { label: "Phone", value: "+33 6 75 87 17 96" },
      { label: "Company", value: "DEBO" },
    ],
    files: [],
    note: "Cloudflare Turnstile present — open liveViewerUrl to solve Turnstile + pick Yes/No radios + click Submit.",
  },
  "denya-music-imbizo": {
    url: "https://www.themusicimbizo.co.za/perform-at-the-music-imbizo-2027/",
    fields: [
      { label: "Artist or band name", value: "DENYA" },
      { label: "City or town", value: "Tunis" },
      { label: "Short artist biography", value: DENYA_BIO_78 },
      { label: "Contact Person", value: "Mohamed Seddik Kekli" },
      { label: "Email Address", value: "seddik.kekli@gmail.com" },
      { label: "WhatsApp", value: "+33 6 75 87 17 96" },
      { label: "Music Link 1", value: DENYA_SPOTIFY },
      { label: "Music link 2", value: DENYA_YT_MALLA_RAHA },
      { label: "Live Performance Video", value: DENYA_YT_MREYA },
      { label: "Website or Electronic Press Kit Link", value: DENYA_EPK_URL },
      { label: "Main Social Media", value: DENYA_IG },
      { label: "How many people would be on stage", value: "2" },
      { label: "notable technical requirements", value: "Vocal mic (Dali Chebil), traditional wind mics for nay & kawala (Mohamed Ben Salha); adaptable duo up to 5-piece acoustic/electro setup. Full rider available on request." },
    ],
    files: [],
    note: "Flights are NOT covered (R12,000 + hotel + local transport only). Verify dropdowns/radios + declaration checkboxes on liveViewerUrl before Submit.",
  },
  "denya-folkest": {
    url: "https://www.folkest.com/en/iscrizione-folkest-showcase-upbeat/",
    fields: [],
    files: [],
    note: "JS-rendered WordPress form — opens liveViewerUrl & prints detected fields so we can fill exact selectors.",
  },
};

async function callFn(body) {
  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${JWT}`,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ rawError: true, status: res.status }));
  if (!res.ok) {
    console.error(`HTTP ${res.status}:`, JSON.stringify(data, null, 2));
    process.exit(1);
  }
  return data;
}

const args = process.argv.slice(2);
const cmd = args[0] || "health";
const doSubmit = args.includes("--submit");

if (!JWT) {
  console.error("Missing DEBO_JWT env var (Supabase user JWT).");
  process.exit(2);
}

if (cmd === "health") {
  const r = await callFn({ action: "health" });
  console.log(JSON.stringify(r, null, 2));
} else if (cmd === "close") {
  const sessionId = args[1];
  const prov = args[2] || PROVIDER;
  const r = await callFn({ action: "close", sessionId, provider: prov });
  console.log(JSON.stringify(r, null, 2));
} else if (PRESETS[cmd]) {
  const preset = PRESETS[cmd];
  const action = preset.fields.length > 0 ? "fill" : "open";
  const r = await callFn({
    action,
    provider: PROVIDER,
    url: preset.url,
    fields: preset.fields,
    files: preset.files,
  });
  console.log(JSON.stringify(r, null, 2));
  if (preset.note) console.log("\nNOTE:", preset.note);
  if (r.liveViewerUrl) console.log("\nLIVE VIEWER:", r.liveViewerUrl);
  if (doSubmit && r.sessionId && !r.captchaDetected) {
    console.log("\n--submit passed -> clicking Submit...");
    const sr = await callFn({
      action: "submit",
      provider: r.provider || PROVIDER,
      sessionId: r.sessionId,
      confirm: true,
    });
    console.log(JSON.stringify(sr, null, 2));
  } else if (doSubmit && r.captchaDetected) {
    console.log("\nCAPTCHA detected — skipping auto-submit. Complete Turnstile + click Submit in LIVE VIEWER.");
  }
} else {
  console.error("Unknown command. Use: health | close <id> | " + Object.keys(PRESETS).join(" | "));
  process.exit(2);
}
