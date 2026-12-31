# DEBO JumpOff System — START HERE (AI Handoff)

> **Updated:** `2026-12-31` (UTC) — projet `DEBO-0012` THE FINAL STAGE exposé sur `/booking/`, EPK 6 pages publié (Dropbox + `debo-dashboard.vercel.app/epk/`), horloge système recalée · **Live Source of Truth:** Supabase `debo-social` (`project_ref: mkgchdikgoqsignweogp`, `eu-west-3`).
> **Dropbox** holds binary files (PDFs, riders, EPKs, photos, historical archives). **GitHub** (`Rescanme/train-tunis`) holds code, scripts, and docs.
> **Prompt de passation prêt à coller à une nouvelle IA :** `docs/PROMPT_PASSATION_IA_2027-01.md`.
> **Legacy note:** `/DEBO JumpOff System/01 Pilotage/PILOTAGE.xlsx` and `/DEBO JumpOff System/LIRE_EN_PREMIER.md` are kept intact as historical archives (`R-063`) — do NOT treat them as the live database and do NOT delete them.

---

## 1. First Action in Every AI Session (Boot in 1 Query)

Run **one** of these against Supabase `mkgchdikgoqsignweogp` before touching anything:

```sql
-- Compact system bootstrap (RPC, service_role only): counts, 12 projects, rules, last 10 decisions
SELECT public.get_system_bootstrap();

-- Full live operational brief (view): 12 projects, active decisions, opportunity buckets, upcoming deadlines, drift alerts
SELECT * FROM public.v_debo_context_brief;
```

Always record new verified facts, rules, or decisions in **Supabase first** (`debo_projects`, `debo_decisions_log`, `debo_opportunities`, etc.), never only in Markdown files.

---

## 2. Non-Negotiable Rules

- **`R-062` Communication (BIGGEST RULE):** Direct, short answers in plain language. No heavy technical detail unless explicitly asked.
- **`R-063` Zero data loss:** Never delete any file unless its unique data is verified preserved elsewhere (exact duplicate or verified superseded). Unverified historical files stay untouched.
- **`R-001` Draft-only, one at a time:** Review Gmail drafts strictly one at a time. Explicit owner approval is required before calling `send_draft`.
- **`R-057` No Tunisian opportunities:** Never pitch or apply to festivals, venues, residencies, or calls based in Tunisia.
- **`R-058` One project, one opportunity per email:** Never bundle multiple projects or calls in one email.
- **`R-059` Zero copy-paste templates:** Every email is written fresh and humanized (only the signature block is reused).
- **`R-060` No application fees:** Never apply to calls with a submission fee, even when a waiver exists.
- **`R-061` Mandatory HTML email layout:** Use `multipart/alternative` HTML (`max-width:600px`, clean line-height) with 100% clickable labeled `<a href="...">label</a>` links (no raw URLs).
- **`R-040` Signature & logo (external emails):**
  - Logo URL: `https://debo-dashboard.vercel.app/debo-logo.png` (master: `debo-dashboard/public/debo-logo.png` / Dropbox `/DEBO JumpOff System/04 Equipe/DEBO_LOGO.png`). Never use `cid:`, base64 in Gmail, Dropbox share links, or wrap the logo in a dashboard link.
  - Contact: **Mohamed Seddik KEKLI** · **+33 6 75 87 17 96** · `seddik.kekli@gmail.com`.
  - Title: `Founder and President of DEBO` (DEBO general) · `Founder / Producer / Project Manager` (ERKEZ) · `Manager / Booking Agent` (other projects).
- **`R-054` Internal emails:** Short, signed `Pigeon — DEBO`. Introduce self only on the first email. Never ask artists for fees/cachets or written booking mandate confirmation.
- **External copy guardrails:** Stay humble (no superlatives like "the largest"/"the oldest"), no monetary amounts unless asked, ask for an "official support letter" (not "Schengen visa"), ask how many team members travel support covers, and never leak internal IDs (`DEBO-00xx`, `R-0xx`, `OPP-0xxx`).
- **Project scanning:** When evaluating any call, scan **all 12 booked projects** (`DEBO-0001`..`DEBO-0012`) against the official primary regulation — never rely only on `compatible_projects` tags.
- **Call-specific blocks:** A restriction from one open call (e.g. `PRISMA 2027`) applies to that call only — never globally block a project without owner approval.
- **PDF editing:** Always remove old text via PyMuPDF redactions (`add_redact_annot` + `apply_redactions`) — never cover it with rectangles.

---

## 3. Supabase Database Map (`mkgchdikgoqsignweogp`, 15 tables + 1 view + 1 RPC)

| Object | Rows (2026-12-31) | Purpose |
|---|---:|---|
| `debo_projects` | 13 | `DEBO-0000`..`DEBO-0012`: lineup, headcounts, constraints, gaps, verified links |
| `debo_opportunities` | 175 | Active & archived calls (`A_QUALIFIEE: 26`, `B_A_VERIFIER: 40`, `C_BOOKING_DIRECT: 90`, `D_EXCLUE: 19`) |
| `debo_decisions_log` | 54 | Owner rules & chronological decision log (`R-001`..`R-0xx`, asset, migration & drift updates) |
| `debo_people` | 86 | People directory (`84` active, `2` excluded) migrated from `PILOTAGE.xlsx` |
| `debo_contacts` | 33 | Verified contact channels linked to people/projects |
| `debo_participations` | 90 | Person ↔ project role links and historical context |
| `debo_applications` | 189 | Application pipeline & `events` JSONB history |
| `debo_communications` | 9 | Tracked communication threads & approvals |
| `debo_assets` | 537 | Full file/Dropbox asset registry (`F-001`..`F-532`, `O-001`..`O-006`) |
| `debo_agent_skills` | 26 | Machine-readable agent skills (e.g. `booking-email-debo`, `humanizer`, `orchestrateur-debo`) |
| `debo_ai_role_models` | 14 | Role-to-model routing config |
| `debo_social_accounts` | 4 | Connected social media accounts |
| `debo_meta_credentials` | 15 | Meta API credentials (**never print/expose values**) |
| `debo_publications` | 0 | Scheduled/published social posts |
| `debo_search_cache` | 0 | Web search cache |
| `v_debo_context_brief` | view | Single-query live brief for agents (`openrouter-proxy v25`) |
| `get_system_bootstrap()` | RPC | `service_role`-only compact JSON boot snapshot |

All 6 migrated tables (`debo_people`, `debo_contacts`, `debo_participations`, `debo_applications`, `debo_communications`, `debo_assets`) have RLS enabled.

---

## 4. The 12 Active Projects (`debo_projects`)

| ID | Project | Discipline | Stage / Travel | Key Watchout |
|---|---|---|---|---|
| `DEBO-0000` | DEBO (Association / Collectif) | Collective | — | Do not confuse with Debo Band/Deb/DEBO TRAVAUX; omit `thedebo.org/en/home-en/` (HTTP 500) |
| `DEBO-0001` | ERKEZ HIP-HOP | Rap / mezoued fusion | 6 / 7 (opt. +1 darbouka → 7/9) | Never mention dance; credit Vipa, Massi, Tiga Black'na + **Montassar Jebali**; `mezoued (Bagpipes)`; OBOS is Vipa solo |
| `DEBO-0002` | GULTRAH SOUND SYSTEM | Reggae / dub | 8 / 8 | Signature: `Manager / Booking Agent` |
| `DEBO-0003` | ITINERIS | Contemporary dance solo | 1 / 3 | Spelling: `Marwen Errouine`; piece: `Ala Kifi`; Binário AD rule (`14+` creations) |
| `DEBO-0004` | CROSSINGS | Jazz guitar | 3 / 3 | Small-fee rule: submit Amine Dhouibi SOLO only |
| `DEBO-0005` | C9.H13.NO3 | Electronic / performance | TBD | Needs press kit, HD photos, teaser, credits from Ali Elhajjej |
| `DEBO-0006` | CONTRAST | Jazz | 5 / 5 | Confirm quartet vs. quintet before each pitch |
| `DEBO-0007` | DENYA | Sufi / world | 8 / 8 | Confirm keyboardist & lyricist spelling gaps |
| `DEBO-0008` | STREETMAN | Urban visual art | 1 / 1 | Only `StreetMan` (never STMAN/SPIRALFOUND); no US homonyms; P97 private only |
| `DEBO-0009` | TRANG STYLE | Graffiti / mural | 1 / 1 | Signature: `Manager / Booking Agent` |
| `DEBO-0010` | DENDRI STAMBELI MOVEMENT | Stambeli fusion | 7 / 7 | Spotify is verified — never ask them for it |
| `DEBO-0011` | PHOSPHENES | Sound / scenography / tech | 1 / 1 | Waiting on press kit & HD videos from Marwen Abouda |
| `DEBO-0012` | THE FINAL STAGE (Staj El Wahch) | Live fusion (jazz → R&B → afrobeat → hip-hop) | 6 / 8 | 90 min en continu, sans setlist ; EPK prêt (PDF 6 p., FR/EN) ; pas de vidéo publique ; rider & photos HD sur demande via Trappa |

### Key Verified Public Dropbox Links
- **DEBO General EPK (FR/EN):** `https://www.dropbox.com/scl/fi/cb151ohl9676cinvmfk5d/DEBO_GENERAL_EPK_FINAL_FR_EN.pdf?rlkey=vopsud7merfq6ex1xi2fpjfqm&dl=0`
- **ERKEZ Traveling Team Rider EN v1.4:** `https://www.dropbox.com/scl/fi/mumilba6iyvu7m8kthltu/ERKEZ_HIP_HOP_TRAVELING_TEAM_RIDER_EN_2026.pdf?rlkey=cxzyzor0e9r9qsjxyeeo5xyfl&dl=0`
- **ERKEZ Traveling Team Rider FR v1.4:** `https://www.dropbox.com/scl/fi/wa8j9mm3izq96ffs2st3a/ERKEZ_HIP_HOP_TRAVELING_TEAM_RIDER_FR_2026.pdf?rlkey=fn5nmk2sufjerw1dtps3wwugr&dl=0`
- **The Final Stage (DEBO-0012) EPK 2027 (FR/EN):** `https://www.dropbox.com/scl/fi/p3l7vkru5ip417blge3st/EPK_THE_FINAL_STAGE_2027.pdf?rlkey=c1k0ok43zoftw7m3gb5jj3b3c&dl=0` — miroir Vercel : `https://debo-dashboard.vercel.app/epk/the-final-stage-epk.pdf`

---

## 5. Dropbox Folder Map (`/DEBO JumpOff System/`)

- `START_HERE.md` — this AI handoff doc
- `LIRE_EN_PREMIER.md` — legacy French overview (`2026-12-21`, kept as archive)
- `00 Depot a classer/` — incoming unsorted drops
- `01 Pilotage/` — pilotage docs, deep-research reports, `EPK_GENERAL/`, `Fiches personnes/`, `Logos Festivals 2027/`, archived `PILOTAGE.xlsx`
- `02 Projets/` — per-project folders (`DEBO-0001_ERKEZ_HIP_HOP/Documents/`, `FICHE_PROJET_*.md`, riders, press kits)
- `03 Opportunites/` — opportunity briefs & matrices
- `04 Equipe/` — `DEBO_LOGO.png`, `skills/`, team guides
- `05 Communication/` — comms assets

---

## 6. Repo Tools & Mechanical Gatekeepers (`Rescanme/train-tunis`)

- `AGENTS.md` — detailed agent operating rules (mirror of core constraints)
- `tools/check_email_draft.py` — validate email HTML, `R-040` logo/signature, links, forbidden strings (`--mode gmail|preview`, `--kind debo|erkez|booking|internal`)
- `tools/audit_pdf.py` — audit edited PDFs for leftover redacted text
- `tools/check_drift.py` — detect context overflow, missing projects, `bucket_drift`, stale skill markers, mirror mismatch
- `tools/export_pilotage_xlsx.py` — generate read-only Excel snapshots from Supabase JSON exports
- `tools/build_erkez_traveling_rider.py` — generator for ERKEZ EN/FR traveling team riders (`v1.4`)
- `supabase/functions/openrouter-proxy/index.ts` — live-context Edge Function (`v25` live / `MAX_CONTEXT_CHARS=6000`; `v26` / `8000` in Git, pending CLI/dashboard deploy)
- `supabase/functions/generate-image/index.ts` — Cloudflare FLUX.1 image Edge Function (`v11` mirror)
- `supabase/functions/linkedin-publish/index.ts` — Buffer / LinkedIn Posts Edge Function (`v8` mirror; `web-search v13` still Supabase-only)

---

## 7. Current Priorities & Pending Owner Decisions (as of `2026-12-24`)

### Upcoming Non-Excluded Deadlines (`2026-12-24` → `2027-01-31`)
| Deadline | Opportunity | Bucket | Primary Source Verified |
|---|---|---|---|
| `2026-12-29` | Binário Open Call 2027 (art & tech) | `A_QUALIFIEE` | Yes |
| `2027-01-04` | Mophradat x BUDA x NEXT Festival Residency 2027 | `A_QUALIFIEE` | Yes |
| `2027-01-10` | ligeti center Residence 2027 | `B_A_VERIFIER` | Yes |
| `2027-01-11` | Auteurs d'espaces 2027 (SACD) | `B_A_VERIFIER` | Yes |
| `2027-01-11` | Centro Coreográfico Canal — 19th Dance Residencies 2027 | `B_A_VERIFIER` | Yes |
| `2027-01-12` | Latitude 50 — Résidence cirque & arts de la rue 2027/28 | `B_A_VERIFIER` | Yes |
| `2027-01-15` | ELLES 2027 — Festival international de danse solo | `A_QUALIFIEE` | Yes |
| `2027-01-16` | Wijhat — International Mobility Grants | `A_QUALIFIEE` | Yes |
| `2027-01-20` | CHC Santa Casa New Shows Incentive 2027 | `B_A_VERIFIER` | **No** |
| `2027-01-22` | Fontevraud x Trempo « Murmures » 2027 | `A_QUALIFIEE` | Yes |
| `2027-01-24` | La Scénothèque (Édition 3) — Carte Blanche danse | `B_A_VERIFIER` | **No** |

### Completed Hygiene (`2026-12-24`)
- `R-063` synced to `AGENTS.md` (repo + Dropbox `/DEBO JumpOff System/04 Equipe/AGENTS.md`).
- Audited ERKEZ PDFs trashed in Dropbox (`F-179` corrupted 8.8 MB + `F-175` 5.9 MB with 3 unique notes saved in `FICHE_PROJET_DEBO-0001.md`); usage now `611.0 MB / 2.15 GB (28.5%)`; `debo_assets` has `0` null statuses.
- `ARMC 2027` (`R-022`) and `PRISMA 16.2027` (`APPEL_FERME`) moved to `D_EXCLUE` (`0` active `drift_alerts`).

### Awaiting Owner Decisions / Tech Backlog
- **Binário Open Call 2027 (`2026-12-29`):** Final project pick (`DEBO-0011`, `DEBO-0005`, or `DEBO-0009`).
- **Remaining:** `PERS-N0056` spelling (`Jaoua`/`Joua`) & welcome email; optional darbouka note inside ERKEZ rider PDFs; Group 2 big files review (`mido_docdigital_compressed.pdf` 149.3 MB, etc.).
- **Tech:** Deploy `openrouter-proxy v26` (`8000` chars) & back up `web-search v13` to Git via Supabase CLI/dashboard; `META_APP_SECRET` rotation; `META_LONG_USER_TOKEN` renewal (before `2027-02-09`).
