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
    max_tokens: 4096,
    temperature: 0.2,
    notes: "Veille sourcée max-recall et rappel sur longs documents (1M contexte, 4096 tokens).",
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
  recherche: `Mission MAX-RECALL v4 en 3 phases (horizon 2027–2028, hors Tunisie R-057) pour les 11 projets DEBO Booking : musique (ERKEZ HIP-HOP, GULTRAH, Amine Dhouibi/CROSSINGS, C9.H13.NO3, CONTRAST, DENYA, DENDRI), danse contemporaine (ITINERIS), art urbain (StreetMan, TRANGIS) et art sonore (PHOSPHENES).

ZONES PRIORITAIRES (exclure Tunisie R-057) :
1. FRANCE & BELGIQUE (priorité maximale : maximum de festivals, showcases, résidences, street art, art sonore, danse)
2. EUROPE (hors FR/BE)
3. MONDE ARABE (Maroc, Algérie, Égypte, Jordanie, Liban, Golfe — mots-clés arabes inclus : مهرجان، دعوة مفتوحة، إقامة فنية، تمويل ثقافي)
4. AMÉRIQUE DU SUD (BR, CO, AR, CL, PE, UY)
5. AFRIQUE (SN, CI, ML, TZ, ZA, NG, GH, UG, SZ, CV, MZ, MW)

PHASE 1 — RATISSER TRÈS LARGE (ne jamais brider les requêtes) :
- Ne mets PAS « no fee », « free » ou « travel covered » dans les requêtes web (ça masque 80 % des vraies opportunités).
- Explore en 7 langues (FR/EN/ES/DE/PT/IT/AR) : open call, call for artists, convocatoria, Ausschreibung, edital, bando, دعوة مفتوحة, showcase, artist-in-residence, mobility/touring grant, biennale, programmation directe.
- Scanne prioritairement les hubs & réseaux : on-the-move.org, circostrada.org, resartis.org, transartists.org, musicinafrica.net, afac.org.lb, mawred.org, mophradat.org, callopen.art, streetartcities.com, e-flux.com, artrabbit.com, Institut français, IMA, Goethe-Institut, Pro Helvetia, Creative Europe, Anna Lindh, Delfina, Cité des arts, Villa Albertine, marchés showcases (WOMEX, MaMA, ESNS, Babel, Visa for Music, Jazzahead, Fira Manresa, BIME, Circulart, BOmm, SIM São Paulo) + posts publics IG/LinkedIn/FB.

PHASE 2 — CLASSER EN 4 PANIERS TRANSPARENTS (sans jamais masquer une piste prometteuse) :
- Panier A · QUALIFIÉES : 0 € frais (R-060) + cachet/voyage confirmés (R-022) + ouvert/permanent.
- Panier B · À VÉRIFIER : fort potentiel mais frais/cachet/vols/dates non affichés sur la page d’accueil.
- Panier C · BOOKING DIRECT : festivals/lieux majeurs sans appel ouvert (contact pro ≠ appel ouvert).
- Panier D · EXCLUES (motif exact) : R-057 Tunisie | R-060 frais candidature (même avec waiver) | R-022 non rémunéré / pay-to-play | R-018 doublon | ELIGIBILITE.
- Petit cachet forfaitaire (~100–150 $) : DEBO-0004 (Amine Dhouibi) SOLO uniquement.

PHASE 3 — PERSISTER EN BASE SUPABASE (public.debo_opportunities) :
- Vérifier d’abord les doublons (R-018) via dedupe_key = slug(nom)|slug(pays)|edition.
- Enregistrer festival_month + typical_call_window pour réutilisation sur les projets futurs et les éditions suivantes (2028+).

Exigences : ouvrir la page primaire officielle quand accessible (sinon source_primaire_consultee=false), ne jamais supposer qu’une édition 2025/2026 est reconduite, écrire « INCONNU » plutôt qu’inventer, soumise=false.

Sortie : Tableaux Paniers A/B/C/D (Nom | Org | Zone | Pays | Édition | Type | État | Échéance+TZ | Frais R-060 | Cachet/Vols R-022 | Projets | URL + date lecture) + JSON compact validation_recherche.py + SQL UPSERT public.debo_opportunities + Lacunes.

Cible de cette passe : [France / Belgique / Monde arabe / Amérique du Sud / Afrique / Europe — tous pôles ou discipline précise].`,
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
