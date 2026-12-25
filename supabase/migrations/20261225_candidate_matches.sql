-- DEBO Smart Match Engine — Auto-discovery view for NEW & existing projects
-- Date: 2026-12-25
-- Purpose: Automatically surface high-fit opportunities for ANY active project
--          (including newly onboarded projects with empty compatible_projects[])
--          without mutating the curated o.compatible_projects list.

-- 1. Live auto-discovery view: pairs NOT yet curated in o.compatible_projects
CREATE OR REPLACE VIEW public.v_debo_candidate_matches AS
WITH candidates AS (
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
    o.co_fund_pair,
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
    o.discipline_strict,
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
      SELECT array_agg(d ORDER BY d)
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
  CROSS JOIN public.debo_projects p
  WHERE p.project_id <> 'DEBO-0000'
    AND p.active = true
    AND o.bucket <> 'D_EXCLUE'
    AND o.etat_appel IN ('OUVERT', 'PERMANENT')
    AND NOT (p.project_id = ANY(COALESCE(o.compatible_projects, '{}'::text[])))
    AND (
      COALESCE(o.disciplines, '{}'::text[]) && COALESCE(p.primary_disciplines, '{}'::text[])
      OR 'pluridisciplinaire' = ANY(COALESCE(o.disciplines, '{}'::text[]))
    )
),
evaluated AS (
  SELECT
    *,
    array_remove(ARRAY[
      CASE WHEN application_fee_status = 'PAID' THEN 'R-060: Frais de candidature payants' END,
      CASE WHEN cachet_travel_status = 'NONE' THEN 'R-022: Aucun cachet / voyage' END,
      CASE WHEN app_blocked THEN COALESCE(app_blocked_reason, 'Projet bloqué') END,
      CASE WHEN women_only AND gender_note = 'male_lead' THEN 'Éligibilité: réservé femmes / non-binaires' END,
      CASE WHEN solo_only AND NOT solo_allowed THEN 'Format: SOLO uniquement' END,
      CASE WHEN opp_max_stage IS NOT NULL AND proj_min_stage IS NOT NULL AND proj_min_stage > opp_max_stage
        THEN format('Lineup trop grand (%s min > %s max)', proj_min_stage, opp_max_stage) END,
      CASE WHEN last_feedback_outcome IN ('REJECTED', 'SKIPPED')
        THEN format('Feedback %s (%s)', last_feedback_outcome, COALESCE(last_feedback_reason, 'n/a')) END
    ], NULL) AS blocked_reasons,
    array_remove(ARRAY[
      CASE WHEN requires_mp3 AND NOT has_mp3 THEN 'MP3 audio' END,
      CASE WHEN requires_public_video AND NOT has_public_video THEN 'Vidéo live / teaser public HD' END,
      CASE WHEN requires_epk AND NOT has_epk THEN 'EPK PDF' END,
      CASE WHEN requires_rider AND NOT has_rider_en THEN 'Rider technique EN' END,
      CASE WHEN requires_hd_photo AND NOT has_hd_photos THEN 'Photo presse HD (>1 MB)' END
    ], NULL) AS missing_assets,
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
    CASE
      WHEN cachet_travel_status = 'CONFIRMED' AND application_fee_status = 'FREE' THEN 25
      WHEN cachet_travel_status = 'PARTIAL' AND co_fund_pair IS NOT NULL AND application_fee_status = 'FREE' THEN 17
      WHEN cachet_travel_status = 'PARTIAL' AND application_fee_status = 'FREE' THEN 14
      WHEN cachet_travel_status = 'UNKNOWN' AND application_fee_status = 'FREE' THEN 10
      WHEN application_fee_status = 'UNKNOWN' THEN 6
      ELSE 0
    END AS score_economics,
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
    CASE
      WHEN zone IN ('FRANCE', 'BELGIQUE', 'EUROPE') THEN 10
      WHEN zone IN ('MONDE_ARABE', 'AFRIQUE') THEN 9
      WHEN zone = 'AMERIQUE_DU_SUD' THEN 7
      ELSE 6
    END AS score_geo,
    CASE
      WHEN etat_appel = 'OUVERT' AND echeance IS NOT NULL AND echeance >= CURRENT_DATE AND echeance <= CURRENT_DATE + 14 THEN 10
      WHEN etat_appel = 'OUVERT' AND echeance IS NOT NULL AND echeance <= CURRENT_DATE + 45 THEN 8
      WHEN etat_appel = 'OUVERT' AND echeance IS NOT NULL THEN 6
      WHEN etat_appel = 'PERMANENT' THEN 5
      ELSE 2
    END AS score_urgency
  FROM candidates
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
    WHEN array_length(missing_assets, 1) > 0 AND (score_discipline + score_economics + score_readiness + score_geo + score_urgency) >= 65 THEN 'PROMOTE_UNLOCKABLE'
    WHEN (score_discipline + score_economics + score_readiness + score_geo + score_urgency - CASE WHEN application_fee_status = 'UNKNOWN' THEN 8 ELSE 0 END) >= 75
         AND array_length(shared_disciplines, 1) >= 2 THEN 'PROMOTE_PRIORITY'
    ELSE 'REVIEW'
  END AS candidate_tier,
  format(
    'Tags communs (%s): %s',
    COALESCE(array_length(shared_disciplines, 1), 0),
    COALESCE(NULLIF(array_to_string(shared_disciplines, ', '), ''), 'pluridisciplinaire')
  ) AS why_candidate
FROM evaluated
WHERE array_length(blocked_reasons, 1) IS NULL
   OR array_length(blocked_reasons, 1) = 0
ORDER BY total_score DESC, echeance NULLS LAST;

-- 2. RPC helper to preview matches for a brand-new UNSAVED project (dry-run before INSERT)
CREATE OR REPLACE FUNCTION public.debo_preview_project_matches(
  p_disciplines text[],
  p_min_stage integer DEFAULT 1,
  p_solo_allowed boolean DEFAULT true,
  p_gender_note text DEFAULT 'unknown',
  p_has_epk boolean DEFAULT false,
  p_has_rider_en boolean DEFAULT false,
  p_has_mp3 boolean DEFAULT false,
  p_has_public_video boolean DEFAULT false,
  p_has_hd_photos boolean DEFAULT false,
  p_played_last_12m boolean DEFAULT null,
  p_has_major_award boolean DEFAULT false,
  p_spotify_listeners integer DEFAULT null
)
RETURNS TABLE (
  opportunity_id uuid,
  forms_slug text,
  opportunity_name text,
  pays text,
  echeance date,
  total_score integer,
  tier text,
  shared_disciplines text[],
  missing_assets text[],
  co_fund_pair text,
  url_apply text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
  WITH matched AS (
    SELECT
      o.id AS opportunity_id,
      o.forms_slug,
      o.nom AS opportunity_name,
      o.pays,
      o.echeance,
      o.co_fund_pair,
      o.url_apply,
      o.zone,
      o.etat_appel,
      o.application_fee_status,
      o.cachet_travel_status,
      o.max_stage_count,
      o.solo_only,
      o.women_only,
      o.disciplines AS opp_disciplines,
      COALESCE((
        SELECT array_agg(d ORDER BY d)
        FROM unnest(COALESCE(o.disciplines, '{}'::text[])) AS d
        WHERE d = ANY(COALESCE(p_disciplines, '{}'::text[]))
      ), '{}'::text[]) AS shared_disciplines,
      array_remove(ARRAY[
        CASE WHEN o.requires_mp3 AND NOT p_has_mp3 THEN 'MP3 audio' END,
        CASE WHEN o.requires_public_video AND NOT p_has_public_video THEN 'Vidéo live / teaser public HD' END,
        CASE WHEN o.requires_epk AND NOT p_has_epk THEN 'EPK PDF' END,
        CASE WHEN o.requires_rider AND NOT p_has_rider_en THEN 'Rider technique EN' END,
        CASE WHEN o.requires_hd_photo AND NOT p_has_hd_photos THEN 'Photo presse HD (>1 MB)' END
      ], NULL) AS missing_assets,
      LEAST(35,
        CASE
          WHEN o.forms_slug = 'wijhat-2027' THEN 32
          WHEN array_length(COALESCE((
            SELECT array_agg(d) FROM unnest(COALESCE(o.disciplines, '{}'::text[])) AS d
            WHERE d = ANY(COALESCE(p_disciplines, '{}'::text[]))
          ), '{}'::text[]), 1) >= 3 THEN 35
          WHEN array_length(COALESCE((
            SELECT array_agg(d) FROM unnest(COALESCE(o.disciplines, '{}'::text[])) AS d
            WHERE d = ANY(COALESCE(p_disciplines, '{}'::text[]))
          ), '{}'::text[]), 1) = 2 THEN 29
          WHEN array_length(COALESCE((
            SELECT array_agg(d) FROM unnest(COALESCE(o.disciplines, '{}'::text[])) AS d
            WHERE d = ANY(COALESCE(p_disciplines, '{}'::text[]))
          ), '{}'::text[]), 1) = 1 THEN 22
          ELSE 18
        END
      ) AS sd,
      CASE
        WHEN o.cachet_travel_status = 'CONFIRMED' AND o.application_fee_status = 'FREE' THEN 25
        WHEN o.cachet_travel_status = 'PARTIAL' AND o.co_fund_pair IS NOT NULL AND o.application_fee_status = 'FREE' THEN 17
        WHEN o.cachet_travel_status = 'PARTIAL' AND o.application_fee_status = 'FREE' THEN 14
        WHEN o.cachet_travel_status = 'UNKNOWN' AND o.application_fee_status = 'FREE' THEN 10
        WHEN o.application_fee_status = 'UNKNOWN' THEN 6
        ELSE 0
      END AS se,
      LEAST(20,
        (CASE WHEN p_has_epk THEN 5 ELSE 0 END) +
        (CASE WHEN p_has_public_video THEN 5 ELSE 0 END) +
        (CASE WHEN p_has_rider_en THEN 3 ELSE 0 END) +
        (CASE WHEN p_has_mp3 THEN 2 ELSE 0 END) +
        (CASE WHEN p_has_hd_photos THEN 2 ELSE 0 END) +
        (CASE WHEN p_has_major_award THEN 3 ELSE 0 END) +
        (CASE WHEN p_played_last_12m IS TRUE THEN 2 ELSE 0 END) +
        (CASE WHEN COALESCE(p_spotify_listeners, 0) >= 1000 THEN 2 ELSE 0 END)
      ) AS sr,
      CASE
        WHEN o.zone IN ('FRANCE', 'BELGIQUE', 'EUROPE') THEN 10
        WHEN o.zone IN ('MONDE_ARABE', 'AFRIQUE') THEN 9
        WHEN o.zone = 'AMERIQUE_DU_SUD' THEN 7
        ELSE 6
      END AS sg,
      CASE
        WHEN o.etat_appel = 'OUVERT' AND o.echeance IS NOT NULL AND o.echeance >= CURRENT_DATE AND o.echeance <= CURRENT_DATE + 14 THEN 10
        WHEN o.etat_appel = 'OUVERT' AND o.echeance IS NOT NULL AND o.echeance <= CURRENT_DATE + 45 THEN 8
        WHEN o.etat_appel = 'OUVERT' AND o.echeance IS NOT NULL THEN 6
        WHEN o.etat_appel = 'PERMANENT' THEN 5
        ELSE 2
      END AS su
    FROM public.debo_opportunities o
    WHERE o.bucket <> 'D_EXCLUE'
      AND o.etat_appel IN ('OUVERT', 'PERMANENT')
      AND o.application_fee_status <> 'PAID'
      AND o.cachet_travel_status <> 'NONE'
      AND NOT (o.women_only AND p_gender_note = 'male_lead')
      AND NOT (o.solo_only AND NOT p_solo_allowed)
      AND NOT (o.max_stage_count IS NOT NULL AND p_min_stage IS NOT NULL AND p_min_stage > o.max_stage_count)
      AND (
        COALESCE(o.disciplines, '{}'::text[]) && COALESCE(p_disciplines, '{}'::text[])
        OR 'pluridisciplinaire' = ANY(COALESCE(o.disciplines, '{}'::text[]))
      )
  )
  SELECT
    m.opportunity_id,
    m.forms_slug,
    m.opportunity_name,
    m.pays,
    m.echeance,
    GREATEST(0, LEAST(100,
      m.sd + m.se + m.sr + m.sg + m.su
      - CASE WHEN array_length(m.missing_assets, 1) > 0 THEN 5 * array_length(m.missing_assets, 1) ELSE 0 END
      - CASE WHEN m.application_fee_status = 'UNKNOWN' THEN 8 ELSE 0 END
    ))::integer AS total_score,
    CASE
      WHEN array_length(m.missing_assets, 1) > 0 THEN 'UNLOCKABLE'
      WHEN m.etat_appel = 'OUVERT' AND (m.sd + m.se + m.sr + m.sg + m.su - CASE WHEN m.application_fee_status = 'UNKNOWN' THEN 8 ELSE 0 END) >= 75 THEN 'PRIORITY'
      ELSE 'READY'
    END AS tier,
    m.shared_disciplines,
    m.missing_assets,
    m.co_fund_pair,
    m.url_apply
  FROM matched m
  ORDER BY total_score DESC, m.echeance NULLS LAST;
$$;
