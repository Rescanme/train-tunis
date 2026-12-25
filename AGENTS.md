# DEBO JumpOff System — Agent Operating Rules (`AGENTS.md`)

> **#0 BIGGEST RULE — Communication style (`R-062`, 2026-12-24):** Always answer the owner **directly, briefly, and in plain language**. Skip heavy technical detail unless explicitly asked.
> **#0b Deletion safety (`R-063`, 2026-12-24):** **Never delete any file in Dropbox (or legacy master files such as `LIRE_EN_PREMIER.md` / `PILOTAGE.xlsx`) without explicit owner approval**, and always inspect & preserve any unique content first.
> **#0c Discipline-split research & `/find` (`R-068` / `R-069`, 2026-12-25):** **`/find`** runs all 6 discipline tracks (+ `DEBO-0000` collective) in one cycle — **one discipline at a time, broad → specific** (e.g. *Dance → Contemporary dance → Street performance*). Canonical spec: `debo_agent_skills` (`skill_id = 'find'`).
> **#0d No unilateral blocking (`R-066`, 2026-12-25):** **Never set `app_blocked = true` or block a project/submission without asking the owner first.**

**Read `START_HERE.md` (repo root / Dropbox `/DEBO JumpOff System/START_HERE.md`) and this file first before touching emails, EPKs/PDFs, opportunities, or project statuses.**
Canonical machine-readable rules live in Supabase `public.debo_agent_skills` (`project_ref: mkgchdikgoqsignweogp`, EU-west-3). Human mirrors live in `docs/` and Dropbox `/DEBO JumpOff System/01 Pilotage/`.

## 1. Mandatory Pre-Flight Read Order
0. **Single live brain boot (2026-12-24 — run FIRST in every session):**
   ```sql
   SELECT * FROM public.v_debo_context_brief;
   -- Full counts & system snapshot (service_role only):
   SELECT public.get_system_bootstrap();
   ```
   Returns all 12 verified project records (`public.debo_projects`: `DEBO-0000`..`DEBO-0011`), all active owner decisions (`public.debo_decisions_log`), live opportunity bucket counts, top upcoming deadlines, and automatic drift alerts (e.g. excluded-in-notes vs. DB bucket mismatch) in **one query**.
   - **Rule for recording new facts/decisions:** always insert/update `public.debo_projects` or `public.debo_decisions_log` (single live source of truth) — never rely on Markdown uploads alone.
1. **Before writing or updating ANY email draft:**
   - Query Supabase `public.debo_agent_skills` for `skill_id = 'booking-email-debo'` (and `humanizer` for external outreach).
   - Read the relevant verified project dossier in `docs/` (e.g. `docs/DEEP_RESEARCH_DEBO_0000_2026-12-23.md`, `docs/DEEP_RESEARCH_11_PROJETS_2026-12-23.md`, `docs/DEEP_RESEARCH_DEBO_0003_MARWEN_ERROUINE_2026-12-24.md`) to understand context — **do NOT dump internal history/bios into the email**.
   - Check `docs/DEBO_EMAIL_SIGNATURE_CHECKLIST.md` for the exact `R-040` HTML signature block.
2. **Before editing ANY PDF / EPK:**
   - Never hide old text with `draw_rect` — the old text stays inside the searchable/copyable text layer.
   - Always physically remove old text with PyMuPDF `add_redact_annot` + `apply_redactions`, then re-insert clean text.
3. **Before assuming or applying ANY restriction on a project:**
   - Restrictions from one open call (e.g. `PRISMA 2027`) apply to **that single call only** — never globally block/restrict any DEBO project without explicit owner confirmation.
4. **Before narrowing or recommending projects for ANY opportunity (2026-12-24):**
   - Always **scan ALL 11 DEBO projects** (`DEBO-0001` through `DEBO-0011`, plus `DEBO-0000` when relevant) against the **official primary call regulation** — never rely solely on DB `compatible_projects` tags.

## 2. Non-Negotiable Email Hard Stops (`R-001`, `R-040`, `R-054`–`R-061`)
- **`R-001` Draft-only, one at a time:** Review and handle Gmail drafts **strictly one email at a time**. Never call `send_draft` without explicit user `send` approval.
- **`R-057` No Tunisian opportunities:** Never pitch or apply to Tunisia-based festivals/venues/calls.
- **`R-058` One project, one opportunity per email:** Never bundle multiple projects or calls in one email.
- **`R-059` Zero copy-paste templates:** Every email body is written fresh and humanized. Only the `R-040` signature block is reused.
- **`R-060` No application fees:** Never apply to or request waivers for calls charging a submission fee.
- **`R-061` Mandatory HTML *mise en page*:** Always create/update drafts as `multipart/alternative` with clean `body_html` (`max-width:600px`, airy `line-height:1.6–1.7`) and **100% clickable `<a href="...">label</a>` links** (zero raw unclickable URLs).
- **`R-040` Mandatory signature & logo (external emails):**
  - Logo `<img src="https://debo-dashboard.vercel.app/debo-logo.png" alt="DEBO" width="98" ... />` (master file: `debo-dashboard/public/debo-logo.png` / Dropbox `/DEBO JumpOff System/04 Equipe/DEBO_LOGO.png`).
  - **NEVER** use `cid:`, `data:image/png;base64` (in Gmail), Dropbox share links, or separate logo attachments.
  - **NEVER** wrap the logo in a link to `debo-dashboard.vercel.app` (internal admin dashboard).
  - Exact name & phone: **`Mohamed Seddik KEKLI`** · **`+33 6 75 87 17 96`** · `seddik.kekli@gmail.com`
  - Exact title by context:
    - DEBO general: `Founder and President of DEBO`
    - ERKEZ Hiphop: `Founder / Producer / Project Manager`
    - Other booked projects: `Manager / Booking Agent`
- **`R-054` Internal team emails:** Concise, signed **`Pigeon — DEBO`**. Introduce yourself only on the very first email to a contact. Never ask artists for fees/cachets or written confirmation of the DEBO Booking mandate.
- **Content guardrails (2026-12-24):**
  - Stay **humble** externally: never write `"the largest"`, `"the oldest"`, or boastful superlatives.
  - Use **natural phrasing**: never write robotic wording like `"our updated general portfolio"`.
  - **Never include monetary amounts** unless the owner explicitly asks.
  - **Never mention `"Schengen visa"`** unless asked — ask for an **official support letter** instead.
  - When asking about international travel support, explicitly ask **for how many team members** it applies.
  - **Never leak internal IDs** (`DEBO-00xx`, `R-0xx`, `OPP-0xxx`) or internal eligibility doubts (`R-056`) into external emails.

## 3. Mandatory Mechanical Gatekeepers (Run Before Presenting Any Deliverable)
1. **Before presenting ANY email draft:**
   ```bash
   python3 tools/check_email_draft.py path/to/draft.html --mode gmail --kind debo
   # For ERKEZ: --kind erkez | For other booked projects: --kind booking | For internal team: --kind internal
   # For local HTML preview using embedded base64 logo: --mode preview
   # Only if owner explicitly asked to include amounts: --allow-amounts
   ```
   Render and visually show the preview via `present_file`, and confirm exit code `0`.
2. **Before uploading or presenting ANY edited PDF / EPK:**
   ```bash
   /tmp/debo_venv/bin/python tools/audit_pdf.py path/to/file.pdf
   # Add extra stale strings with: --forbid "old phrase 1" --forbid "old phrase 2"
   ```
   Also render changed pages to PNG with PyMuPDF and inspect them visually.
3. **After syncing rules, projects, or opportunities across Supabase / Git / Dropbox:**
   ```bash
   python3 tools/check_drift.py
   # With live Supabase JSON exports & downloaded Dropbox AGENTS.md:
   python3 tools/check_drift.py --brief /tmp/brief.json --skills /tmp/skills.json --dropbox-agents /tmp/dbx_AGENTS.md
   ```
   Flags `openrouter-proxy` context overflow (`> MAX_CONTEXT_CHARS`), missing projects, `bucket_drift` alerts, urgent unverified primary sources, stale skill markers, and Dropbox mirror hash mismatch.
4. **Spreadsheet snapshot export (read-only replacement for manual `PILOTAGE.xlsx` syncing):**
   ```bash
   /tmp/debo_venv/bin/python tools/export_pilotage_xlsx.py \
     --projects /tmp/projects.json --opportunities /tmp/opportunities.json \
     --decisions /tmp/decisions.json --out /tmp/DEBO_PILOTAGE_EXPORT.xlsx
   ```

## 4. Quick Environment Facts
- **Supabase:** `debo-social`, `project_ref: mkgchdikgoqsignweogp` (`eu-west-3`). Always pass `project_ref` to `execute_query`.
- **Live brain edge function:** `supabase/functions/openrouter-proxy/index.ts` (live `v25`, `MAX_CONTEXT_CHARS=6000`; raised locally to `v26` / `8000`, pending deploy; auto-injects `public.v_debo_context_brief` + `public.debo_agent_skills`; opt out with `use_live_context: false`).
- **Official logo asset:** `debo-dashboard/public/debo-logo.png` (`1647×881` RGBA transparent red stencil).
- **Python PDF tooling:** `/tmp/debo_venv/bin/python` has `pymupdf` (`fitz`) and `openpyxl`. No `weasyprint`, `playwright`, or `PIL`.
- **Git hygiene:** Stay on the assigned session branch. Never commit secrets, generated temp PDFs, or unrelated untracked assets.
