import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FORMS_CONTACT,
  FORMS_ARTISTS,
  FORMS_OPPORTUNITIES,
  EXCLUDED_SUMMARY,
} from "../src/data/formsData.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(rootDir, "..");

const today = new Date().toISOString().slice(0, 10);

const payload = {
  version: 3,
  updated_at: today,
  contact: FORMS_CONTACT,
  artists: FORMS_ARTISTS,
  opportunities: FORMS_OPPORTUNITIES,
  excluded: EXCLUDED_SUMMARY,
};

const json = JSON.stringify(payload, null, 2) + "\n";

const publicOut = path.join(rootDir, "public", "forms-data.json");
fs.mkdirSync(path.dirname(publicOut), { recursive: true });
fs.writeFileSync(publicOut, json, "utf8");
console.log("Wrote", publicOut);

const extOut = path.join(repoRoot, "debo-autofill-ext", "data", "fallback.json");
if (fs.existsSync(path.dirname(extOut))) {
  fs.writeFileSync(extOut, json, "utf8");
  console.log("Wrote", extOut);
}

// Keep CLI autofill data (tools/form-autofill/data/*.json) synchronized from the single source of truth.
const cliDataDir = path.join(repoRoot, "tools", "form-autofill", "data");
if (fs.existsSync(cliDataDir)) {
  const cliArtists = {
    contact: FORMS_CONTACT,
    artists: Object.fromEntries(
      Object.entries(FORMS_ARTISTS).map(([key, a]) => {
        const durMatch = String(a.set_duration || "").match(/\d+/);
        return [
          key,
          {
            id: a.id || key,
            name: a.name,
            role_title: a.role_title || "",
            role_title_fr: a.role_title_fr || "",
            city: a.city || "",
            country: a.country || "",
            origin: a.origin || "",
            genre: a.genre || "",
            languages: a.languages || "",
            set_duration_minutes: durMatch ? Number(durMatch[0]) : null,
            stage_count: a.stage_count ?? null,
            touring_count: a.touring_count ?? null,
            lineup_summary: a.lineup || "",
            fee_reference: a.fee || "",
            tech_summary: a.tech || "",
            ...(a.shows_last_year !== undefined ? { shows_last_year: a.shows_last_year } : {}),
            ...(a.avg_venue_capacity !== undefined ? { avg_venue_capacity: a.avg_venue_capacity } : {}),
            ...(a.street_address ? { street_address: a.street_address } : {}),
            bio_short: a.bio_short || "",
            bio_long: a.bio_long || "",
            epk_url: a.epk_url || "",
            ...(a.rider_url ? { rider_url: a.rider_url } : {}),
            video_primary: a.video_1 || "",
            video_secondary: a.video_2 || "",
            ...(a.spotify_url ? { spotify_url: a.spotify_url } : {}),
            ...(a.apple_music_url ? { apple_music_url: a.apple_music_url } : {}),
            ...(a.deezer_url ? { deezer_url: a.deezer_url } : {}),
            ...(a.bandcamp_url ? { bandcamp_url: a.bandcamp_url } : {}),
            ...(a.instagram_url ? { instagram_url: a.instagram_url } : {}),
            ...(a.facebook_url ? { facebook_url: a.facebook_url } : {}),
            ...(a.press_url ? { press_url: a.press_url } : {}),
            ...(a.mp3_folder_url ? { mp3_folder_url: a.mp3_folder_url } : {}),
            website_url: a.website_url || "",
            press_photo_url: a.photo_url || "",
            ...(Array.isArray(a.hd_photos_verified) && a.hd_photos_verified.length
              ? { hd_photos_verified: a.hd_photos_verified }
              : {}),
            ...(a.solo_override ? { solo_override: a.solo_override } : {}),
            ...(Array.isArray(a.missing_assets) ? { missing_assets: a.missing_assets } : {}),
            notes: a.additional_comments || "",
          },
        ];
      }),
    ),
  };

  const feeStatusMap = {
    free: "verified_free",
    verify: "verify_zero_fee",
    paid: "paid",
    closed: "closed",
  };

  const cliOpps = {
    audit_date: today,
    rules: [
      "Small fee rule (2026-12-21): when a festival pays a small fee (e.g., Departure $100/$150 CAD), submit ONLY Amine Dhouibi in SOLO format (drop bands).",
      "External mandate rule (2026-12-21): asking to submit a group that already sent its dossier confirms the DEBO booking mandate.",
      "Mandatory questions only (2026-12-21): only ask artists for fields strictly required by 2027 festival forms.",
      "R-060: never submit paid applications (Nelsonville $20 USD excluded).",
    ],
    opportunities: FORMS_OPPORTUNITIES.map((o) => {
      const status = o.status || (o.artists?.length ? "todo" : o.alreadySubmitted?.length ? "done" : o.feeStatus === "closed" ? "closed" : "excluded");
      const priority =
        status === "done"
          ? "done"
          : status === "excluded"
            ? "excluded"
            : status === "closed"
              ? "closed"
              : o.urgent
                ? "urgent"
                : "normal";
      return {
        id: o.id,
        status,
        name: o.name,
        city_country: o.location,
        event_dates: o.dates,
        deadline: o.deadline,
        deadline_note: o.deadlineLabel,
        priority,
        fee_status: feeStatusMap[o.feeStatus] || o.feeStatus || "verify_zero_fee",
        fee_note: o.feeNote || "",
        form_url: o.url,
        ...(o.faqUrl ? { faq_url: o.faqUrl } : {}),
        artists: o.artists || [],
        ...(o.formatOverride ? { format_override: o.formatOverride } : {}),
        already_submitted: o.alreadySubmitted || [],
        ...(o.excludedReason ? { excluded_reason: o.excludedReason } : {}),
      };
    }),
    excluded_or_already_done: EXCLUDED_SUMMARY,
  };

  const cliArtistsOut = path.join(cliDataDir, "artists.json");
  const cliOppsOut = path.join(cliDataDir, "opportunities.json");
  fs.writeFileSync(cliArtistsOut, JSON.stringify(cliArtists, null, 2) + "\n", "utf8");
  fs.writeFileSync(cliOppsOut, JSON.stringify(cliOpps, null, 2) + "\n", "utf8");
  console.log("Wrote", cliArtistsOut);
  console.log("Wrote", cliOppsOut);
}
