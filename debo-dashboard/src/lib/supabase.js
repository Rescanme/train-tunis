import { createClient } from "@supabase/supabase-js";

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://mkgchdikgoqsignweogp.supabase.co";

// Safe public anon key only (NEVER service_role).
// Note: Edge Functions use verify_jwt: false at gateway for ES256 JWT compatibility
// and enforce authenticated user sessions inside requireAuth() via GET /auth/v1/user.
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1rZ2NoZGlrZ29xc2lnbndlb2dwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcxMDMzNDUsImV4cCI6MjExMjY3OTM0NX0.6ZbYApakqJCRNTTNyW9zaLxOthUqBfdevWVVZQX9pYw";

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export const DEFAULT_ROLES = [
  {
    role_id: "coordinateur",
    role_label: "Coordinateur DEBO",
    equipe: null,
    model_id: "nvidia/nemotron-3.5-super-vl:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 1536,
    temperature: 0.25,
    notes: "Décompose la demande, dispatch et synthèse multi-rôles.",
  },
  {
    role_id: "manager_projet",
    role_label: "Manager de projet — modèle",
    equipe: null,
    model_id: "nvidia/nemotron-3.5-super-vl:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 1536,
    temperature: 0.3,
    notes: "Arbitre priorités, blocages et risques (R-001 conservé).",
  },
  {
    role_id: "redaction",
    role_label: "Équipe de rédaction — candidatures",
    equipe: null,
    model_id: "recursive/flint-v1.1:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 2048,
    temperature: 0.45,
    notes: "Dossiers, bios et argumentaires fidèles aux consignes.",
  },
  {
    role_id: "recherche",
    role_label: "Recherche d’opportunités",
    equipe: null,
    model_id: "nvidia/nemotron-3.5-super-vl:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 1536,
    temperature: 0.2,
    notes: "Veille sourcée et rappel sur longs documents (1M contexte).",
  },
  {
    role_id: "emails",
    role_label: "Équipe Email, Messaging & Mailing",
    equipe: "email_messaging_mailing",
    model_id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 1024,
    temperature: 0.35,
    notes: "Tri et brouillons externes uniquement (aucun envoi auto, R-001).",
  },
  {
    role_id: "humanizer",
    role_label: "Humanizer — passe éditoriale",
    equipe: "email_messaging_mailing",
    model_id: "recursive/flint-v1.1:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 1536,
    temperature: 0.65,
    notes: "Rend les messages et textes naturels avant validation.",
  },
  {
    role_id: "communication",
    role_label: "Cellule Réseaux Sociaux — Lead & Stratégie (Meta + LinkedIn)",
    equipe: "reseaux_sociaux",
    model_id: "nvidia/nemotron-3.5-super-vl:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 3072,
    temperature: 0.45,
    notes: "Stratégie éditoriale Meta+LinkedIn, piliers, content atoms et calendrier (R-001).",
  },
  {
    role_id: "meta_social",
    role_label: "Spécialiste Meta — Instagram & Facebook",
    equipe: "reseaux_sociaux",
    model_id: "nvidia/nemotron-3.5-super-vl:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 2560,
    temperature: 0.65,
    notes: "Comptes @debotunis, @debo.moov, @erkez.hiphop, @trappa_kekli : Reels, carrousels, Stories, FB (R-001).",
  },
  {
    role_id: "linkedin_social",
    role_label: "Spécialiste LinkedIn — Éditorial B2B & Réseau Pro",
    equipe: "reseaux_sociaux",
    model_id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 2560,
    temperature: 0.55,
    notes: "Posts B2B DEBO Booking & Trappa, carrousels PDF, lien en 1er commentaire, anti-slop (R-001).",
  },
  {
    role_id: "social_community_analytics",
    role_label: "Community Management, Veille & Analytics Social",
    equipe: "reseaux_sociaux",
    model_id: "nvidia/nemotron-3.5-lightning:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 2048,
    temperature: 0.25,
    notes: "Triage commentaires/DMs (brouillons R-001), Golden Hour LinkedIn et KPIs hebdo (R-025).",
  },
  {
    role_id: "pigeon",
    role_label: "Pigeon — courriels internes équipe projet",
    equipe: "email_messaging_mailing",
    model_id: "nvidia/nemotron-3.5-lightning:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 768,
    temperature: 0.3,
    notes: "Courriels internes concis (signature/logo R-054).",
  },
  {
    role_id: "gestionnaire_mise_a_jour",
    role_label: "Gestionnaire de mise à jour (R-025)",
    equipe: null,
    model_id: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 1024,
    temperature: 0.1,
    notes: "Checkpoints PILOTAGE.xlsx, vérifications et cohérence.",
  },
  {
    role_id: "integrateur_nouveau_projet",
    role_label: "Intégrateur de nouveau projet DEBO",
    equipe: null,
    model_id: "nvidia/nemotron-3.5-super-vl:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 2048,
    temperature: 0.15,
    notes: "Structure fiches projet et JSON à partir des sources.",
  },
  {
    role_id: "graphisme",
    role_label: "Graphisme (briefs, prompts & images)",
    equipe: null,
    model_id: "nvidia/nemotron-3.5-super-vl:free",
    fallback_model_id: "openrouter/free",
    max_tokens: 1024,
    temperature: 0.55,
    notes: "Rédige les briefs/prompts puis génère l’image via Cloudflare FLUX.1.",
  },
];

export const ROLE_PROMPTS = {
  coordinateur: "Décompose en étapes claires la préparation des candidatures avant le 31 décembre 2026.",
  manager_projet: "Liste les risques principaux avant de candidater à un festival international payé.",
  redaction: "Rédige une présentation courte (120 mots) pour un projet hip-hop tunisien destiné à un showcase européen.",
  recherche: `Recherche commune d’opportunités internationales (horizon 2027–2028, hors Tunisie R-057) pour les 11 projets DEBO Booking : musique (ERKEZ HIP-HOP, GULTRAH, Amine Dhouibi/CROSSINGS, C9.H13.NO3, CONTRAST, DENYA, DENDRI), danse contemporaine (ITINERIS), art urbain (StreetMan, TRANGIS) et art sonore (PHOSPHENES).

Filtres éliminatoires stricts :
- R-057 : exclure tout dispositif basé en Tunisie.
- R-060 : exclure tout appel avec frais de candidature (même avec waiver).
- R-022 : exclure non rémunéré / pay-to-play ; signaler « À vérifier R-022 » si cachet ou prise en charge voyage/vols non confirmés.
- R-018 : signaler tout doublon potentiel (projet + organisateur + édition + année).
- Petit cachet forfaitaire (~100–150 $) : cibler uniquement DEBO-0004 (Amine Dhouibi) en SOLO.

Exigences : sources primaires officielles uniquement (ne jamais supposer qu’une édition 2025/2026 est reconduite), distinguer extrait de recherche vs page vérifiée, inscrire « INCONNU » plutôt qu’inventer. Ne pas présélectionner à la place des managers.

Format de sortie :
1) Tableau : Nom | Organisateur | Pays | Édition | Type | État | Échéance (+TZ) | Frais (R-060) | Cachet/Vols (R-022) | Projets compatibles | URL primaire + date de lecture
2) Bloc JSON compatible validation_recherche.py (soumise: false)
3) Liste « Exclues » (motif R-057/R-060/R-022/R-018) et « Inconnues / Lacunes »

Cible de cette passe : [préciser territoire, discipline ou réseau — ex. festivals/showcases Europe & Amériques, IMA/Institut français, résidences art urbain/sonore, bourses mobilité 2027].`,
  emails: "Rédige un brouillon d’e-mail professionnel de relance (poli, concis, en français) pour un festival.",
  humanizer: "Rends ce message plus chaleureux et naturel : Bonjour, nous souhaitons candidater à votre festival.",
  communication: "Construis un plan éditorial d’une semaine (Meta + LinkedIn) autour des 5 piliers DEBO Booking pour préparer la saison festivals 2027.",
  meta_social: "Prépare un Reel Instagram 9:16 (<=5 hashtags) et une version Facebook courte (60 mots) pour @erkez.hiphop annonçant une date live.",
  linkedin_social: "Rédige un post LinkedIn B2B (1 400 car., 2 hooks alternatifs, lien en 1er commentaire) pour DEBO Booking présentant la tournée 2027 aux programmateurs.",
  social_community_analytics: "Classe ces commentaires/DMs (lead booking, fan, presse, spam), rédige des réponses courtes (brouillons) et propose le bilan KPIs de la semaine.",
  pigeon: "Rédige un court message interne à l’équipe pour demander la validation de l’EPK avant vendredi.",
  gestionnaire_mise_a_jour: "Prépare la checklist R-025 des éléments à tracer dans PILOTAGE.xlsx après une mise à jour.",
  integrateur_nouveau_projet: "Liste les informations indispensables à extraire du dossier d’un nouveau projet admis.",
  graphisme: "Transforme cette idée en prompt visuel détaillé en anglais : affiche concert hip-hop Tunis, lumière ambre chaude, style éditorial minimaliste.",
};

export async function getFreshAccessToken(fallbackToken) {
  try {
    const { data, error } = await supabase.auth.getSession();
    if (!error && data?.session?.access_token) {
      return data.session.access_token;
    }
  } catch {
    // Fallback below
  }
  return fallbackToken || "";
}

export async function callEdgeFunction(slug, body, accessToken) {
  const token = await getFreshAccessToken(accessToken);
  const res = await fetch(`${SUPABASE_URL}/functions/v1/${slug}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  return { ok: res.ok, status: res.status, data };
}
