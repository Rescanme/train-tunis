-- DEBO Smart Match Engine (Layer 1 deterministic SQL scoring + Layer 3 outcome feedback loop)
-- Date: 2026-12-24
-- Grounded strictly in verified repository & Supabase facts (no hallucinated readiness or eligibility).

-- 1. Structured readiness & constraint columns on public.debo_projects
ALTER TABLE public.debo_projects
  ADD COLUMN IF NOT EXISTS primary_disciplines text[] DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS min_stage_count integer,
  ADD COLUMN IF NOT EXISTS max_stage_count integer,
  ADD COLUMN IF NOT EXISTS has_epk boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS has_rider_en boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS has_mp3 boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS has_public_video boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS has_hd_photos boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS played_last_12m boolean,
  ADD COLUMN IF NOT EXISTS has_major_award boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS spotify_monthly_listeners integer,
  ADD COLUMN IF NOT EXISTS app_blocked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS app_blocked_reason text,
  ADD COLUMN IF NOT EXISTS solo_allowed boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS gender_note text;

-- 2. Structured gate & pairing columns on public.debo_opportunities
ALTER TABLE public.debo_opportunities
  ADD COLUMN IF NOT EXISTS forms_slug text,
  ADD COLUMN IF NOT EXISTS max_stage_count integer,
  ADD COLUMN IF NOT EXISTS requires_mp3 boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS requires_public_video boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS requires_epk boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS requires_rider boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS requires_hd_photo boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS co_fund_pair text,
  ADD COLUMN IF NOT EXISTS solo_only boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS women_only boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS travel_covered boolean,
  ADD COLUMN IF NOT EXISTS fee_covered boolean,
  ADD COLUMN IF NOT EXISTS discipline_strict boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS fit_note text;

-- 3. Layer 3 outcome feedback table (RLS enabled)
CREATE TABLE IF NOT EXISTS public.debo_match_feedback (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  project_id text NOT NULL REFERENCES public.debo_projects(project_id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES public.debo_opportunities(id) ON DELETE CASCADE,
  outcome text NOT NULL CHECK (outcome IN ('SUBMITTED','SHORTLISTED','ACCEPTED','REJECTED','SKIPPED')),
  rejection_reason text CHECK (rejection_reason IN ('budget_no_travel','lineup_too_big','genre_mismatch','quota_full','missing_asset','eligibility','fee_paid','timing','other') OR rejection_reason IS NULL),
  notes text,
  recorded_by text NOT NULL DEFAULT 'owner',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.debo_match_feedback ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'debo_match_feedback' AND policyname = 'debo_match_feedback_auth_all'
  ) THEN
    CREATE POLICY debo_match_feedback_auth_all ON public.debo_match_feedback
      FOR ALL TO authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;

-- 4. Populate verified readiness profiles for DEBO-0001..DEBO-0011
UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['hip_hop','musiques_du_monde','electronique','musique','traditionnel'],
  min_stage_count = 6, max_stage_count = 6,
  has_epk = true, has_rider_en = true, has_mp3 = true, has_public_video = true, has_hd_photos = false,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = false, gender_note = 'mixed'
WHERE project_id = 'DEBO-0001';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['reggae','musiques_du_monde','musique','fusion'],
  min_stage_count = 6, max_stage_count = 8,
  has_epk = true, has_rider_en = false, has_mp3 = false, has_public_video = true, has_hd_photos = false,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = false, gender_note = 'mixed'
WHERE project_id = 'DEBO-0002';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['danse_contemporaine','performance','arts_de_rue','electronique','pluridisciplinaire'],
  min_stage_count = 1, max_stage_count = 2,
  has_epk = true, has_rider_en = true, has_mp3 = false, has_public_video = true, has_hd_photos = true,
  played_last_12m = true, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = true, gender_note = 'male_lead'
WHERE project_id = 'DEBO-0003';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['jazz','musiques_du_monde','musique','fusion'],
  min_stage_count = 1, max_stage_count = 3,
  has_epk = true, has_rider_en = false, has_mp3 = true, has_public_video = true, has_hd_photos = true,
  played_last_12m = true, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = true, gender_note = 'male_lead'
WHERE project_id = 'DEBO-0004';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['electronique','musique_experimentale','art_sonore','installation','musique'],
  min_stage_count = 1, max_stage_count = 1,
  has_epk = false, has_rider_en = false, has_mp3 = false, has_public_video = false, has_hd_photos = false,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = true, gender_note = 'unknown'
WHERE project_id = 'DEBO-0005';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['jazz','fusion','musique','musiques_du_monde'],
  min_stage_count = 4, max_stage_count = 5,
  has_epk = true, has_rider_en = false, has_mp3 = true, has_public_video = true, has_hd_photos = true,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = false, gender_note = 'mixed'
WHERE project_id = 'DEBO-0006';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['musiques_du_monde','traditionnel','musique','sufi','malouf'],
  min_stage_count = 2, max_stage_count = 8,
  has_epk = true, has_rider_en = false, has_mp3 = false, has_public_video = true, has_hd_photos = false,
  played_last_12m = true, has_major_award = true, spotify_monthly_listeners = 4400,
  app_blocked = false, app_blocked_reason = null, solo_allowed = false, gender_note = 'mixed'
WHERE project_id = 'DEBO-0007';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['art_urbain','graffiti','muralisme','arts_visuels','arts_de_rue','performance'],
  min_stage_count = 1, max_stage_count = 1,
  has_epk = false, has_rider_en = false, has_mp3 = false, has_public_video = false, has_hd_photos = false,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = true, app_blocked_reason = 'R-045 : email et candidature bloqués jusqu''à validation propriétaire (attribution StreetMan / jamais STMAN/SPIRALFOUND)',
  solo_allowed = true, gender_note = 'unknown'
WHERE project_id = 'DEBO-0008';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['art_urbain','graffiti','muralisme','arts_visuels','arts_de_rue'],
  min_stage_count = 1, max_stage_count = 1,
  has_epk = false, has_rider_en = false, has_mp3 = false, has_public_video = false, has_hd_photos = false,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = true, gender_note = 'unknown'
WHERE project_id = 'DEBO-0009';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['stambeli','musiques_du_monde','traditionnel','jazz','musique'],
  min_stage_count = 7, max_stage_count = 7,
  has_epk = true, has_rider_en = true, has_mp3 = true, has_public_video = true, has_hd_photos = true,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = false, gender_note = 'mixed'
WHERE project_id = 'DEBO-0010';

UPDATE public.debo_projects SET
  primary_disciplines = ARRAY['art_sonore','musique_experimentale','electronique','installation','performance','pluridisciplinaire'],
  min_stage_count = 1, max_stage_count = 1,
  has_epk = false, has_rider_en = false, has_mp3 = false, has_public_video = true, has_hd_photos = false,
  played_last_12m = null, has_major_award = false, spotify_monthly_listeners = null,
  app_blocked = false, app_blocked_reason = null, solo_allowed = true, gender_note = 'unknown'
WHERE project_id = 'DEBO-0011';

-- 5. Clean up verified false positives in public.debo_opportunities
-- 5a. ELLES 2027 -> D_EXCLUE (women/non-binary only; Marwen Errouine / ITINERIS ineligible)
UPDATE public.debo_opportunities SET
  bucket = 'D_EXCLUE',
  women_only = true,
  exclusion_code = 'ELIGIBILITE',
  exclusion_reason = 'Réservé aux femmes cis/trans et personnes non binaires (Marwen Errouine / ITINERIS non éligible)',
  compatible_projects = ARRAY[]::text[],
  updated_at = now()
WHERE nom ILIKE 'ELLES 2027%';

-- 5b. Chalon dans la rue & Aurillac: remove concert-only / non-street-theatre projects (R-043 ERKEZ, DENYA, DENDRI)
UPDATE public.debo_opportunities SET
  compatible_projects = ARRAY(
    SELECT p FROM unnest(compatible_projects) AS p
    WHERE p NOT IN ('DEBO-0001','DEBO-0007','DEBO-0010')
  ),
  fit_note = 'Nettoyé le 24/12 : retrait DEBO-0001 (R-043 concert uniquement), DEBO-0007 (DENYA) et DEBO-0010 (DENDRI) — festival arts de la rue / théâtre de rue.',
  updated_at = now()
WHERE nom ILIKE 'Chalon dans la rue%' OR nom ILIKE '%Aurillac%';

-- 5c. Nayad (street arts Ixelles): remove DENYA & ERKEZ
UPDATE public.debo_opportunities SET
  compatible_projects = ARRAY(
    SELECT p FROM unnest(compatible_projects) AS p
    WHERE p NOT IN ('DEBO-0001','DEBO-0007')
  ),
  fit_note = 'Nettoyé le 24/12 : retrait DEBO-0001 (R-043) et DEBO-0007 (DENYA) — festival arts de rue.',
  updated_at = now()
WHERE nom ILIKE 'Nayad%';

-- 5d. Fiesta Nacional del Chamamé: Argentine chamamé genre mismatch
UPDATE public.debo_opportunities SET
  bucket = 'D_EXCLUE',
  discipline_strict = true,
  exclusion_code = 'ELIGIBILITE',
  exclusion_reason = 'Genre spécifique chamamé (patrimoine argentin) — fit faible pour le répertoire tunisien DENYA / DENDRI',
  compatible_projects = ARRAY[]::text[],
  updated_at = now()
WHERE nom ILIKE 'Fiesta Nacional del Chamam%';

-- 6. Link forms_slug & structured gates on existing open calls
UPDATE public.debo_opportunities SET
  forms_slug = 'binario-2027', requires_epk = true, requires_public_video = true, travel_covered = true, fee_covered = true,
  url_apply = COALESCE(url_apply, 'https://binario.pt/')
WHERE nom ILIKE 'Binário Open Call 2027%';

UPDATE public.debo_opportunities SET
  forms_slug = 'mophradat-buda-next-2027', requires_epk = true, requires_public_video = true, travel_covered = true, fee_covered = true
WHERE nom ILIKE 'Mophradat x BUDA x NEXT%';

UPDATE public.debo_opportunities SET
  forms_slug = 'ligeti-center-2027', requires_epk = true, requires_public_video = true, travel_covered = true, fee_covered = true
WHERE nom ILIKE 'ligeti center Residence 2027%';

UPDATE public.debo_opportunities SET
  forms_slug = 'centro-canal-2027', requires_epk = true, requires_public_video = true, travel_covered = true, fee_covered = true
WHERE nom ILIKE 'Centro Coreográfico Canal%';

UPDATE public.debo_opportunities SET
  forms_slug = 'auteurs-despaces-2027', requires_epk = true, travel_covered = true, fee_covered = true
WHERE nom ILIKE 'Auteurs d''espaces 2027%';

UPDATE public.debo_opportunities SET
  forms_slug = 'latitude-50-2027', requires_epk = true, travel_covered = false, fee_covered = true, co_fund_pair = 'Wijhat 2027'
WHERE nom ILIKE 'Latitude 50%';

UPDATE public.debo_opportunities SET
  forms_slug = 'wijhat-2027', requires_epk = true, travel_covered = true, fee_covered = true
WHERE nom ILIKE 'Wijhat%';

UPDATE public.debo_opportunities SET
  forms_slug = 'fontevraud-murmures-2027', requires_public_video = true, travel_covered = true, fee_covered = true
WHERE nom ILIKE 'Fontevraud x Trempo%';

UPDATE public.debo_opportunities SET
  forms_slug = 'nastupiste-2027', requires_epk = true, travel_covered = false, fee_covered = true, co_fund_pair = 'Wijhat 2027'
WHERE nom ILIKE 'Nástupište 1-12%';

-- 7. Upsert the 8 live 2027 form calls missing from public.debo_opportunities
INSERT INTO public.debo_opportunities (
  dedupe_key, forms_slug, nom, organisateur, zone, pays, ville, type, edition, edition_year,
  etat_appel, bucket, booking_mode, disciplines, compatible_projects, is_recurring,
  echeance, echeance_tz, application_fee_status, application_fee_detail,
  cachet_travel_status, cachet_travel_detail, url_apply, source_primaire_consultee, soumise,
  max_stage_count, requires_mp3, requires_public_video, requires_epk, requires_rider, requires_hd_photo,
  solo_only, travel_covered, fee_covered, co_fund_pair, notes, last_verified_at
) VALUES
(
  'arab-arts-focus|egypte|2027', 'arab-arts-focus-2027',
  'Arab Arts Focus 2027 (10e édition — D-CAF)', 'Orient Productions / D-CAF', 'MONDE_ARABE', 'Égypte', 'Le Caire', 'SHOWCASE', '10e édition', 2027,
  'OUVERT', 'A_QUALIFIEE', 'OPEN_CALL', ARRAY['danse_contemporaine','performance'], ARRAY['DEBO-0003'], true,
  '2027-01-09', 'EET', 'FREE', '0 € vérifié (Google Form)',
  'CONFIRMED', 'Vols A/R + hôtel + technique + cachet symbolique',
  'https://docs.google.com/forms/d/e/1FAIpQLSeVnURRrDy8Htu3qGCdrRQS4tbIuCxDhqjamAHzZkG8JlLVlQ/viewform', true, false,
  null, false, true, true, true, false,
  false, true, true, null, 'Création 2025 ITINERIS confirmée éligible.', '2026-12-24'
),
(
  'kuopio-dance-festival-gala|finlande|2027', 'kuopio-gala-2027',
  'Kuopio Dance Festival Gala 2027', 'Kuopio Dance Festival', 'EUROPE', 'Finlande', 'Kuopio', 'FESTIVAL', '2027', 2027,
  'OUVERT', 'A_QUALIFIEE', 'OPEN_CALL', ARRAY['danse_contemporaine','performance'], ARRAY['DEBO-0003'], true,
  '2027-01-15', 'EET', 'FREE', '0 € vérifié (Microsoft Form)',
  'CONFIRMED', 'Voyages + hôtel + per diems couverts (3 shows ; offre 1 800 € net HT envoyée le 21/12)',
  'https://forms.cloud.microsoft/Pages/ResponsePage.aspx?id=LyFT0qqBOEuOUt5Wuat073ySb5BQIAZEi_4QaRvTsOFUM0ZMN0VNUjRJU0dRSVZJRkpWMUwzMElGTi4u', true, false,
  null, false, true, true, true, false,
  false, true, true, null, 'Email envoyé le 21/12 (1a299a3059db3391) ; soumettre aussi le MS Form avant le 15 janv.', '2026-12-24'
),
(
  'tu-jazz-fest|canada|2027', 'tu-jazz-2027',
  'T.U. Jazz Fest 2027', 'Toronto Undergraduate Jazz Festival', 'AUTRE', 'Canada', 'Toronto', 'FESTIVAL', '2027', 2027,
  'OUVERT', 'B_A_VERIFIER', 'OPEN_CALL', ARRAY['jazz','fusion','musique'], ARRAY['DEBO-0004','DEBO-0006'], true,
  '2026-12-31', 'America/Toronto', 'UNKNOWN', 'À vérifier sur le Google Form',
  'PARTIAL', 'Vol international non couvert (vérifier R-022)',
  'https://forms.gle/9LV4mXQphNSPfoKy6', true, false,
  null, true, false, false, false, true,
  false, false, null, 'Wijhat 2027', 'Upload .mp3 obligatoire (max 3 pistes ≤ 3 ans) + photo HD >1 MB.', '2026-12-24'
),
(
  'winnipeg-jazz-festival|canada|2027', 'winnipeg-jazz-2027',
  'Winnipeg International Jazz Festival 2027', 'Jazz Winnipeg', 'AUTRE', 'Canada', 'Winnipeg', 'FESTIVAL', '2027', 2027,
  'OUVERT', 'B_A_VERIFIER', 'OPEN_CALL', ARRAY['jazz','fusion','reggae','musiques_du_monde','musique'], ARRAY['DEBO-0002','DEBO-0006'], true,
  '2026-12-31', 'America/Winnipeg', 'UNKNOWN', 'Vérifier 0 € sur le formulaire Fillout (R-060)',
  'UNKNOWN', 'À vérifier',
  'https://forms.fillout.com/t/jD47B9fbNAus', true, false,
  null, false, true, false, false, true,
  false, null, null, null, 'ERKEZ et AMINE déjà soumis le 06/12/2026.', '2026-12-24'
),
(
  'departure-festival|canada|2027', 'departure-2027',
  'Departure Festival 2027', 'Departure (ex-CMW)', 'AUTRE', 'Canada', 'Toronto', 'SHOWCASE', '2027', 2027,
  'OUVERT', 'A_QUALIFIEE', 'OPEN_CALL', ARRAY['jazz','musiques_du_monde','musique'], ARRAY['DEBO-0004'], true,
  '2027-01-29', 'America/Toronto', 'FREE', '0 € vérifié (vFairs)',
  'PARTIAL', 'Cachet fixe $100 CAD solo / $150 CAD groupe — règle 21/12 : AMINE SOLO uniquement',
  'https://departure2027.vfairs.com/en/speaker-registration-form', true, false,
  1, false, true, true, false, true,
  true, false, true, 'Wijhat 2027', 'Règle 21/12 : Amine Dhouibi SOLO uniquement (1 musicien).', '2026-12-24'
),
(
  'musikfest-artsquest|usa|2027', 'musikfest-2027',
  'Musikfest 2027 (ArtsQuest)', 'ArtsQuest', 'AUTRE', 'USA', 'Bethlehem, PA', 'FESTIVAL', '2027', 2027,
  'OUVERT', 'A_QUALIFIEE', 'OPEN_CALL', ARRAY['musiques_du_monde','hip_hop','reggae','jazz','fusion','sufi','musique'], ARRAY['DEBO-0001','DEBO-0002','DEBO-0004','DEBO-0006','DEBO-0007'], true,
  '2027-01-31', 'America/New_York', 'FREE', '0 € vérifié (Formstack)',
  'UNKNOWN', 'Cachet négociable sur formulaire ; voyage à confirmer',
  'https://fest.formstack.com/forms/musikfest_performing_arts_submission_2027', true, false,
  null, false, true, false, false, false,
  false, null, true, 'Wijhat 2027', 'Scènes familiales — aucun juron (no profanity). DENYA ajouté le 24/12.', '2026-12-24'
),
(
  'the-great-escape|royaume-uni|2027', 'the-great-escape-2027',
  'The Great Escape 2027', 'MAMA Festivals', 'EUROPE', 'Royaume-Uni', 'Brighton', 'SHOWCASE', '2027', 2027,
  'OUVERT', 'A_QUALIFIEE', 'OPEN_CALL', ARRAY['musiques_du_monde','hip_hop','reggae','jazz','fusion','sufi','musique'], ARRAY['DEBO-0001','DEBO-0002','DEBO-0004','DEBO-0006','DEBO-0007'], true,
  '2027-02-15', 'Europe/London', 'FREE', '0 € vérifié',
  'PARTIAL', 'Showcase pro (visibilité / booking international)',
  'https://ems.greatescapefestival.com/artist-application/', true, false,
  null, false, false, false, false, false,
  false, false, true, 'Wijhat 2027', 'Bio max 100 mots + Releases max 100 mots. DENYA ajouté le 24/12.', '2026-12-24'
),
(
  'the-music-imbizo|afrique-du-sud|2027', 'music-imbizo-2027',
  'The Music Imbizo 2027', 'The Music Imbizo', 'AFRIQUE', 'Afrique du Sud', 'Johannesburg', 'SHOWCASE', '2027', 2027,
  'OUVERT', 'A_QUALIFIEE', 'OPEN_CALL', ARRAY['jazz','fusion','musiques_du_monde','sufi','musique'], ARRAY['DEBO-0004','DEBO-0006','DEBO-0007'], true,
  '2027-02-28', 'Africa/Johannesburg', 'FREE', '0 € vérifié (Google Form)',
  'PARTIAL', 'Hébergement + transport local + stipend R12,000 (~€600) — vols NON couverts (vérifier R-022)',
  'https://www.themusicimbizo.co.za/perform-at-the-music-imbizo-2027/', true, false,
  5, false, true, true, false, false,
  false, false, true, 'Wijhat 2027', 'Max 5 sur scène (AMINE=3, CONTRAST=4, DENYA duo=2 OK). CAND-0025 déjà suivi pour DENYA.', '2026-12-24'
)
ON CONFLICT (dedupe_key) DO UPDATE SET
  forms_slug = EXCLUDED.forms_slug,
  etat_appel = EXCLUDED.etat_appel,
  bucket = EXCLUDED.bucket,
  compatible_projects = EXCLUDED.compatible_projects,
  echeance = EXCLUDED.echeance,
  max_stage_count = EXCLUDED.max_stage_count,
  requires_mp3 = EXCLUDED.requires_mp3,
  requires_public_video = EXCLUDED.requires_public_video,
  requires_epk = EXCLUDED.requires_epk,
  requires_rider = EXCLUDED.requires_rider,
  requires_hd_photo = EXCLUDED.requires_hd_photo,
  solo_only = EXCLUDED.solo_only,
  travel_covered = EXCLUDED.travel_covered,
  fee_covered = EXCLUDED.fee_covered,
  co_fund_pair = EXCLUDED.co_fund_pair,
  url_apply = EXCLUDED.url_apply,
  notes = EXCLUDED.notes,
  last_verified_at = EXCLUDED.last_verified_at,
  updated_at = now();

-- 8. Layer 1 + Layer 3 feedback deterministic SQL view: public.v_debo_smart_matches
CREATE OR REPLACE VIEW public.v_debo_smart_matches AS
WITH pairs AS (
  SELECT
    o.id AS opportunity_id,
    o.forms_slug,
    o.nom AS opportunity_name,
    o.organisateur,
    o.zone,
    o.pays,
    o.ville,
    o.type AS opportunity_type,
    o.bucket,
    o.etat_appel,
    o.echeance,
    o.application_fee_status,
    o.cachet_travel_status,
    o.exclusion_code,
    o.exclusion_reason,
    o.url_apply,
    o.disciplines AS opp_disciplines,
    o.max_stage_count AS opp_max_stage,
    o.requires_mp3,
    o.requires_public_video,
    o.requires_epk,
    o.requires_rider,
    o.requires_hd_photo,
    o.solo_only,
    o.women_only,
    o.travel_covered,
    o.fee_covered,
    o.co_fund_pair,
    p.project_id,
    p.name AS project_name,
    p.primary_disciplines AS proj_disciplines,
    p.min_stage_count AS proj_min_stage,
    p.max_stage_count AS proj_max_stage,
    p.has_epk,
    p.has_rider_en,
    p.has_mp3,
    p.has_public_video,
    p.has_hd_photos,
    p.played_last_12m,
    p.has_major_award,
    p.spotify_monthly_listeners,
    p.app_blocked,
    p.app_blocked_reason,
    p.solo_allowed,
    p.gender_note,
    COALESCE((
      SELECT array_agg(d)
      FROM unnest(COALESCE(o.disciplines, '{}'::text[])) AS d
      WHERE d = ANY(COALESCE(p.primary_disciplines, '{}'::text[]))
    ), '{}'::text[]) AS shared_disciplines,
    (
      SELECT f.outcome
      FROM public.debo_match_feedback f
      WHERE f.opportunity_id = o.id AND f.project_id = p.project_id
      ORDER BY f.created_at DESC
      LIMIT 1
    ) AS last_feedback_outcome,
    (
      SELECT f.rejection_reason
      FROM public.debo_match_feedback f
      WHERE f.opportunity_id = o.id AND f.project_id = p.project_id
      ORDER BY f.created_at DESC
      LIMIT 1
    ) AS last_feedback_reason
  FROM public.debo_opportunities o
  JOIN public.debo_projects p
    ON p.project_id = ANY(COALESCE(o.compatible_projects, '{}'::text[]))
   AND p.project_id <> 'DEBO-0000'
   AND p.active = true
),
evaluated AS (
  SELECT
    *,
    -- Hard blocking gates (rules & eligibility)
    array_remove(ARRAY[
      CASE WHEN bucket = 'D_EXCLUE' THEN COALESCE('D_EXCLUE: ' || exclusion_reason, 'D_EXCLUE') END,
      CASE WHEN application_fee_status = 'PAID' THEN 'R-060: Frais de candidature payants' END,
      CASE WHEN cachet_travel_status = 'NONE' THEN 'R-022: Aucun cachet / voyage' END,
      CASE WHEN app_blocked THEN COALESCE(app_blocked_reason, 'Projet bloqué') END,
      CASE WHEN women_only AND gender_note = 'male_lead' THEN 'Éligibilité: réservé femmes / non-binaires' END,
      CASE WHEN solo_only AND NOT solo_allowed THEN 'Format: SOLO uniquement' END,
      CASE WHEN opp_max_stage IS NOT NULL AND proj_min_stage IS NOT NULL AND proj_min_stage > opp_max_stage
        THEN format('Lineup trop grand (%s min > %s max)', proj_min_stage, opp_max_stage) END,
      CASE WHEN last_feedback_outcome IN ('REJECTED','SKIPPED')
        THEN format('Feedback %s (%s)', last_feedback_outcome, COALESCE(last_feedback_reason, 'n/a')) END
    ], NULL) AS blocked_reasons,
    -- Missing assets that CAN be unlocked by collecting materials
    array_remove(ARRAY[
      CASE WHEN requires_mp3 AND NOT has_mp3 THEN 'MP3 audio' END,
      CASE WHEN requires_public_video AND NOT has_public_video THEN 'Vidéo live / teaser public HD' END,
      CASE WHEN requires_epk AND NOT has_epk THEN 'EPK PDF' END,
      CASE WHEN requires_rider AND NOT has_rider_en THEN 'Rider technique EN' END,
      CASE WHEN requires_hd_photo AND NOT has_hd_photos THEN 'Photo presse HD (>1 MB)' END
    ], NULL) AS missing_assets,
    -- 0-35 Discipline fit
    LEAST(35,
      CASE
        WHEN forms_slug = 'wijhat-2027' THEN 32
        WHEN array_length(shared_disciplines, 1) >= 3 THEN 35
        WHEN array_length(shared_disciplines, 1) = 2 THEN 29
        WHEN array_length(shared_disciplines, 1) = 1 THEN 22
        WHEN 'pluridisciplinaire' = ANY(COALESCE(opp_disciplines, '{}'::text[])) THEN 18
        ELSE 8
      END
    ) AS score_discipline,
    -- 0-25 Economics & mobility
    CASE
      WHEN cachet_travel_status = 'CONFIRMED' AND application_fee_status = 'FREE' THEN 25
      WHEN cachet_travel_status = 'PARTIAL' AND co_fund_pair IS NOT NULL AND application_fee_status = 'FREE' THEN 17
      WHEN cachet_travel_status = 'PARTIAL' AND application_fee_status = 'FREE' THEN 14
      WHEN cachet_travel_status = 'UNKNOWN' AND application_fee_status = 'FREE' THEN 10
      WHEN application_fee_status = 'UNKNOWN' THEN 6
      ELSE 0
    END AS score_economics,
    -- 0-20 Project readiness (assets + credits + award + Spotify)
    LEAST(20,
      (CASE WHEN has_epk THEN 5 ELSE 0 END) +
      (CASE WHEN has_public_video THEN 5 ELSE 0 END) +
      (CASE WHEN has_rider_en THEN 3 ELSE 0 END) +
      (CASE WHEN has_mp3 THEN 2 ELSE 0 END) +
      (CASE WHEN has_hd_photos THEN 2 ELSE 0 END) +
      (CASE WHEN has_major_award THEN 3 ELSE 0 END) +
      (CASE WHEN played_last_12m IS TRUE THEN 2 ELSE 0 END) +
      (CASE WHEN COALESCE(spotify_monthly_listeners, 0) >= 1000 THEN 2 ELSE 0 END)
    ) AS score_readiness,
    -- 0-10 Geographic priority
    CASE
      WHEN zone IN ('FRANCE','BELGIQUE','EUROPE') THEN 10
      WHEN zone IN ('MONDE_ARABE','AFRIQUE') THEN 9
      WHEN zone = 'AMERIQUE_DU_SUD' THEN 7
      ELSE 6
    END AS score_geo,
    -- 0-10 Deadline urgency & call clarity
    CASE
      WHEN etat_appel = 'OUVERT' AND echeance IS NOT NULL AND echeance >= CURRENT_DATE AND echeance <= CURRENT_DATE + 14 THEN 10
      WHEN etat_appel = 'OUVERT' AND echeance IS NOT NULL AND echeance <= CURRENT_DATE + 45 THEN 8
      WHEN etat_appel = 'OUVERT' AND echeance IS NOT NULL THEN 6
      WHEN etat_appel = 'PERMANENT' THEN 5
      WHEN etat_appel = 'INCONNU' THEN 2
      ELSE 0
    END AS score_urgency
  FROM pairs
)
SELECT
  opportunity_id,
  forms_slug,
  opportunity_name,
  organisateur,
  zone,
  pays,
  ville,
  opportunity_type,
  bucket,
  etat_appel,
  echeance,
  application_fee_status,
  cachet_travel_status,
  co_fund_pair,
  url_apply,
  project_id,
  project_name,
  shared_disciplines,
  opp_max_stage,
  proj_min_stage,
  blocked_reasons,
  missing_assets,
  last_feedback_outcome,
  last_feedback_reason,
  CASE
    WHEN array_length(blocked_reasons, 1) > 0 THEN 'BLOCKED'
    WHEN etat_appel = 'FERME' THEN 'CLOSED'
    WHEN array_length(missing_assets, 1) > 0 THEN 'NEEDS_ASSET'
    ELSE 'PASS'
  END AS gate_status,
  score_discipline,
  score_economics,
  score_readiness,
  score_geo,
  score_urgency,
  GREATEST(0, LEAST(100,
    score_discipline + score_economics + score_readiness + score_geo + score_urgency
    - CASE WHEN array_length(blocked_reasons, 1) > 0 THEN 40 ELSE 0 END
    - CASE WHEN array_length(missing_assets, 1) > 0 THEN 5 * array_length(missing_assets, 1) ELSE 0 END
    - CASE WHEN application_fee_status = 'UNKNOWN' THEN 8 ELSE 0 END
  )) AS total_score,
  CASE
    WHEN array_length(blocked_reasons, 1) > 0 THEN 'BLOCKED'
    WHEN etat_appel = 'FERME' THEN 'CLOSED'
    WHEN array_length(missing_assets, 1) > 0 THEN 'UNLOCKABLE'
    WHEN etat_appel = 'OUVERT' AND (score_discipline + score_economics + score_readiness + score_geo + score_urgency - CASE WHEN application_fee_status = 'UNKNOWN' THEN 8 ELSE 0 END) >= 75 THEN 'PRIORITY'
    WHEN etat_appel IN ('OUVERT','PERMANENT') THEN 'READY'
    ELSE 'CHECK'
  END AS tier
FROM evaluated;

-- 9. Asset Unlock ROI view: which 1 missing asset unlocks the most open opportunities?
CREATE OR REPLACE VIEW public.v_debo_asset_unlock_roi AS
SELECT
  project_id,
  project_name,
  asset_needed,
  count(DISTINCT opportunity_id) AS unlocked_calls,
  array_agg(DISTINCT opportunity_name ORDER BY opportunity_name) AS opportunity_names,
  min(echeance) AS earliest_deadline
FROM public.v_debo_smart_matches,
     LATERAL unnest(missing_assets) AS asset_needed
WHERE gate_status = 'NEEDS_ASSET'
  AND etat_appel IN ('OUVERT','PERMANENT')
GROUP BY project_id, project_name, asset_needed
ORDER BY unlocked_calls DESC, earliest_deadline NULLS LAST;
