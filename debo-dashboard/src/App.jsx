import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  DEFAULT_ROLES,
  ROLE_PROMPTS,
  callEdgeFunction,
  supabase,
} from "./lib/supabase.js";
import LinkedInPanel from "./LinkedInPanel.jsx";

const IMAGE_PRESETS = [
  {
    label: "Affiche concert",
    prompt:
      "Minimalist hip-hop concert poster in Tunis, warm amber and deep obsidian stage lighting, silhouetted performer, clean negative space for typography, editorial photography, high contrast",
  },
  {
    label: "Pochette single",
    prompt:
      "Contemporary North African electronic music single cover art, geometric desert dusk shadows, glowing gold horizon line, analog film grain, square album artwork, no text",
  },
  {
    label: "Visuel Instagram",
    prompt:
      "Behind-the-scenes studio session photography, warm tungsten lamps, microphone and vintage synthesizer, moody documentary aesthetic, rich amber tones",
  },
];

export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  // Auth form
  const [authTab, setAuthTab] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);

  // App state
  const [tab, setTab] = useState("agents");
  const [roles, setRoles] = useState(DEFAULT_ROLES);
  const [rolesSource, setRolesSource] = useState("static");
  const [rolesError, setRolesError] = useState(null);

  // Live diagnostics
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagResults, setDiagResults] = useState(null);

  // Agents tab
  const [selectedRoleId, setSelectedRoleId] = useState("coordinateur");
  const [agentPrompt, setAgentPrompt] = useState(ROLE_PROMPTS.coordinateur);
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentResult, setAgentResult] = useState(null);
  const [agentError, setAgentError] = useState(null);

  // Web search tab
  const [searchQuery, setSearchQuery] = useState(
    "open call showcase music festival Europe 2027 deadline",
  );
  const [searchMax, setSearchMax] = useState(6);
  const [searchBusy, setSearchBusy] = useState(false);
  const [searchResult, setSearchResult] = useState(null);
  const [searchError, setSearchError] = useState(null);

  // Image generation tab
  const [imagePrompt, setImagePrompt] = useState(IMAGE_PRESETS[0].prompt);
  const [imageSteps, setImageSteps] = useState(4);
  const [imageBusy, setImageBusy] = useState(false);
  const [enhanceBusy, setEnhanceBusy] = useState(false);
  const [imageResult, setImageResult] = useState(null);
  const [imageError, setImageError] = useState(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_evt, s) => {
      setSession(s);
      if (s) setPreviewMode(false);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    setRolesError(null);
    supabase
      .from("debo_ai_role_models")
      .select("role_id, role_label, equipe, model_id, fallback_model_id, max_tokens, temperature, notes, enabled")
      .order("role_id")
      .then(({ data, error }) => {
        if (error) {
          setRolesError(error.message);
        } else if (Array.isArray(data) && data.length > 0) {
          setRoles(data);
          setRolesSource("live");
        }
      });
  }, [session]);

  const currentRole = useMemo(
    () => roles.find((r) => r.role_id === selectedRoleId) || roles[0],
    [roles, selectedRoleId],
  );

  async function handleAuth(e) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthMsg(null);
    try {
      if (authTab === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (!data.session) {
          setAuthMsg({
            type: "ok",
            text: "Compte créé ! Vérifiez votre boîte e-mail pour confirmer l’adresse puis connectez-vous.",
          });
        }
      }
    } catch (err) {
      setAuthMsg({ type: "err", text: err.message || "Erreur de connexion." });
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleRunAgent(e) {
    e.preventDefault();
    if (!session) {
      setAgentError("Connectez-vous avec votre compte Supabase pour exécuter les agents.");
      return;
    }
    setAgentBusy(true);
    setAgentError(null);
    setAgentResult(null);
    try {
      const { ok, status, data } = await callEdgeFunction(
        "openrouter-proxy",
        {
          role: selectedRoleId,
          messages: [{ role: "user", content: agentPrompt.trim() }],
        },
        session.access_token,
      );
      if (!ok) {
        const attemptsInfo = Array.isArray(data.attempts)
          ? ` [${data.attempts.map((a) => `${a.provider}:${a.status}`).join(", ")}]`
          : "";
        setAgentError(`HTTP ${status} — ${data.detail || data.error || data.raw || "Erreur inconnue"}${attemptsInfo}`);
        return;
      }
      setAgentResult(data);
    } catch (err) {
      setAgentError(
        err?.message === "Failed to fetch"
          ? "Erreur réseau / CORS : vérifiez votre connexion ou cliquez sur État & Quotas → Lancer le diagnostic."
          : (err.message || "Erreur réseau."),
      );
    } finally {
      setAgentBusy(false);
    }
  }

  async function handleRunDiagnostics() {
    if (!session) {
      setDiagResults([{ name: "Session", ok: false, detail: "Connectez-vous d’abord avec votre compte Supabase." }]);
      return;
    }
    setDiagBusy(true);
    const out = [];
    try {
      const { data, error } = await supabase.from("debo_ai_role_models").select("role_id");
      out.push(
        error
          ? { name: "Base Supabase (debo_ai_role_models)", ok: false, detail: error.message }
          : { name: "Base Supabase (debo_ai_role_models)", ok: true, detail: `${data?.length ?? 0} agents chargés` },
      );
    } catch (err) {
      out.push({ name: "Base Supabase (debo_ai_role_models)", ok: false, detail: String(err?.message || err) });
    }
    try {
      const r = await callEdgeFunction(
        "openrouter-proxy",
        { role: "pigeon", messages: [{ role: "user", content: "Réponds uniquement OK." }], max_tokens: 64 },
        session.access_token,
      );
      out.push(
        r.ok
          ? { name: "openrouter-proxy v19 (Texte IA)", ok: true, detail: `HTTP ${r.status} · fournisseur: ${r.data.provider_used} (${r.data.model_used})` }
          : { name: "openrouter-proxy v19 (Texte IA)", ok: false, detail: `HTTP ${r.status} · ${r.data.detail || r.data.error || r.data.raw || "Erreur"}` },
      );
    } catch (err) {
      out.push({ name: "openrouter-proxy v19 (Texte IA)", ok: false, detail: String(err?.message || err) });
    }
    try {
      const r = await callEdgeFunction(
        "openrouter-proxy",
        { provider: "nvidia", use_skills: false, messages: [{ role: "user", content: "Reply with OK only." }], max_tokens: 32 },
        session.access_token,
      );
      out.push(
        r.ok
          ? { name: "NVIDIA NIM (Nvidia_Api_Key — direct)", ok: true, detail: `HTTP ${r.status} · ${r.data.provider_used} (${r.data.model_used})` }
          : { name: "NVIDIA NIM (Nvidia_Api_Key — direct)", ok: false, detail: `HTTP ${r.status} · ${r.data.detail || r.data.error || r.data.raw || "Erreur"}` },
      );
    } catch (err) {
      out.push({ name: "NVIDIA NIM (Nvidia_Api_Key — direct)", ok: false, detail: String(err?.message || err) });
    }
    try {
      const r = await callEdgeFunction(
        "openrouter-proxy",
        { provider: "cloudflare", use_skills: false, messages: [{ role: "user", content: "Reply with OK only." }], max_tokens: 32 },
        session.access_token,
      );
      out.push(
        r.ok
          ? { name: "Cloudflare Workers AI (texte — direct)", ok: true, detail: `HTTP ${r.status} · ${r.data.provider_used} (${r.data.model_used})` }
          : { name: "Cloudflare Workers AI (texte — direct)", ok: false, detail: `HTTP ${r.status} · ${r.data.detail || r.data.error || r.data.raw || "Erreur"}` },
      );
    } catch (err) {
      out.push({ name: "Cloudflare Workers AI (texte — direct)", ok: false, detail: String(err?.message || err) });
    }
    try {
      const r = await callEdgeFunction(
        "openrouter-proxy",
        { provider: "gemini", use_skills: false, messages: [{ role: "user", content: "Reply with OK only." }], max_tokens: 32 },
        session.access_token,
      );
      out.push(
        r.ok
          ? { name: "Gemini (Gemini_api_key — direct)", ok: true, detail: `HTTP ${r.status} · ${r.data.provider_used} (${r.data.model_used})` }
          : { name: "Gemini (Gemini_api_key — direct)", ok: false, detail: `HTTP ${r.status} · ${r.data.detail || r.data.error || r.data.raw || "Erreur"}` },
      );
    } catch (err) {
      out.push({ name: "Gemini (Gemini_api_key — direct)", ok: false, detail: String(err?.message || err) });
    }
    try {
      const r = await callEdgeFunction(
        "web-search",
        { query: "DEBO music festival Europe", max_results: 1 },
        session.access_token,
      );
      out.push(
        r.ok
          ? { name: "web-search v9 (Recherche web — auto)", ok: true, detail: `HTTP ${r.status} · source: ${r.data.provider_used} (${r.data.results?.length ?? 0} résultat)` }
          : { name: "web-search v9 (Recherche web — auto)", ok: false, detail: `HTTP ${r.status} · ${r.data.detail || r.data.error || r.data.raw || "Erreur"}` },
      );
    } catch (err) {
      out.push({ name: "web-search v9 (Recherche web — auto)", ok: false, detail: String(err?.message || err) });
    }
    for (const [slug, label] of [
      ["exa", "Exa (Exa_api_key — direct)"],
      ["tavily", "Tavily (Tavily_api_key — direct)"],
      ["firecrawl", "Firecrawl v2 (FIRECRAWL_api_key — direct)"],
    ]) {
      try {
        const r = await callEdgeFunction(
          "web-search",
          { provider: slug, query: "world music festival Europe 2027", max_results: 1 },
          session.access_token,
        );
        out.push(
          r.ok
            ? { name: label, ok: true, detail: `HTTP ${r.status} · ${r.data.provider_used} (${r.data.results?.length ?? 0} résultat)` }
            : { name: label, ok: false, detail: `HTTP ${r.status} · ${r.data.detail || r.data.error || r.data.raw || "Erreur"}` },
        );
      } catch (err) {
        out.push({ name: label, ok: false, detail: String(err?.message || err) });
      }
    }
    try {
      const r = await callEdgeFunction(
        "generate-image",
        { prompt: "minimalist amber circle on dark background", steps: 1 },
        session.access_token,
      );
      out.push(
        r.ok
          ? { name: "generate-image v7 (Cloudflare FLUX.1)", ok: true, detail: `HTTP ${r.status} · ${r.data.mime_type} généré` }
          : { name: "generate-image v7 (Cloudflare FLUX.1)", ok: false, detail: `HTTP ${r.status} · ${r.data.detail || r.data.error || r.data.raw || "Erreur"}` },
      );
    } catch (err) {
      out.push({ name: "generate-image v7 (Cloudflare FLUX.1)", ok: false, detail: String(err?.message || err) });
    }
    setDiagResults(out);
    setDiagBusy(false);
  }

  async function handleSearch(e) {
    e.preventDefault();
    if (!session) {
      setSearchError("Connectez-vous avec votre compte Supabase pour lancer une recherche.");
      return;
    }
    setSearchBusy(true);
    setSearchError(null);
    setSearchResult(null);
    try {
      const { ok, status, data } = await callEdgeFunction(
        "web-search",
        { query: searchQuery.trim(), max_results: Number(searchMax) },
        session.access_token,
      );
      if (!ok) {
        const attemptsInfo = Array.isArray(data.attempts)
          ? ` [${data.attempts.map((a) => `${a.provider}:${a.status}`).join(", ")}]`
          : "";
        setSearchError(`HTTP ${status} — ${data.detail || data.error || data.raw || "Erreur inconnue"}${attemptsInfo}`);
        return;
      }
      setSearchResult(data);
    } catch (err) {
      setSearchError(
        err?.message === "Failed to fetch"
          ? "Erreur réseau / CORS : cliquez sur État & Quotas → Lancer le diagnostic."
          : (err.message || "Erreur réseau."),
      );
    } finally {
      setSearchBusy(false);
    }
  }

  async function handleEnhancePrompt() {
    if (!session) {
      setImageError("Connectez-vous avec votre compte Supabase pour utiliser l’agent graphisme.");
      return;
    }
    setEnhanceBusy(true);
    setImageError(null);
    try {
      const { ok, status, data } = await callEdgeFunction(
        "openrouter-proxy",
        {
          role: "graphisme",
          messages: [
            {
              role: "user",
              content:
                `Transforme cette idée en un seul prompt image détaillé et clair en anglais pour FLUX.1 (sans texte long à afficher, style photographique/éditorial). Réponds uniquement avec le prompt :\n\n${imagePrompt.trim()}`,
            },
          ],
        },
        session.access_token,
      );
      if (!ok) {
        setImageError(`HTTP ${status} — ${data.detail || data.error || "Erreur d’amélioration."}`);
        return;
      }
      const enhanced = data.choices?.[0]?.message?.content?.trim();
      if (enhanced) setImagePrompt(enhanced);
    } catch (err) {
      setImageError(err.message || "Erreur réseau.");
    } finally {
      setEnhanceBusy(false);
    }
  }

  async function handleGenerateImage(e) {
    e.preventDefault();
    if (!session) {
      setImageError("Connectez-vous avec votre compte Supabase pour générer une image.");
      return;
    }
    setImageBusy(true);
    setImageError(null);
    setImageResult(null);
    try {
      const { ok, status, data } = await callEdgeFunction(
        "generate-image",
        { prompt: imagePrompt.trim(), steps: Number(imageSteps) },
        session.access_token,
      );
      if (!ok) {
        setImageError(`HTTP ${status} — ${data.detail || data.error || data.raw || "Erreur de génération."}`);
        return;
      }
      setImageResult(data);
    } catch (err) {
      setImageError(
        err?.message === "Failed to fetch"
          ? "Erreur réseau / CORS : cliquez sur État & Quotas → Lancer le diagnostic."
          : (err.message || "Erreur réseau."),
      );
    } finally {
      setImageBusy(false);
    }
  }

  function sendSearchToAgent(targetRole) {
    if (!searchResult?.results?.length) return;
    const summaryLines = searchResult.results
      .map((r, i) => `${i + 1}. ${r.title}\n   URL: ${r.url}\n   Extrait: ${r.snippet}`)
      .join("\n\n");
    setSelectedRoleId(targetRole);
    setAgentPrompt(
      `Analyse MAX-RECALL v4 de ces résultats bruts pour « ${searchResult.query} » (date de référence : ${new Date().toISOString().slice(0, 10)}) — ne perds AUCUNE piste exploitable.\n` +
        `⚠️ Ce sont des extraits web, PAS des pages primaires vérifiées : mets source_primaire_consultee=false tant que la page officielle n’est pas ouverte, et écris « INCONNU » plutôt qu’inventer.\n\n` +
        `Zones prioritaires (hors Tunisie R-057) : 1) FRANCE & BELGIQUE (priorité max festivals/showcases/résidences) · 2) EUROPE · 3) MONDE ARABE (incl. requêtes arabes : مهرجان، دعوة مفتوحة، إقامة فنية، تمويل ثقافي) · 4) AMÉRIQUE DU SUD · 5) AFRIQUE.\n\n` +
        `Classe CHAQUE résultat dans l’un des 4 paniers (ne supprime jamais silencieusement une piste prometteuse) :\n` +
        `- Panier A · QUALIFIÉES : 0 € frais (R-060) + cachet/voyage confirmés (R-022) + ouvert/permanent.\n` +
        `- Panier B · À VÉRIFIER : fort potentiel mais frais/cachet/vols/échéance absents de l’extrait.\n` +
        `- Panier C · BOOKING DIRECT : festival/lieu/réseau récurrent sans appel ouvert (contact pro ≠ appel ouvert).\n` +
        `- Panier D · EXCLUES (motif exact) : R-057 (Tunisie) | R-060 (frais candidature, même avec waiver) | R-022 (non rémunéré / pay-to-play) | R-018 (doublon projet+org+édition+année) | ELIGIBILITE.\n` +
        `- Petit cachet (~100–150 $) : DEBO-0004 (Amine Dhouibi) SOLO uniquement.\n\n` +
        `Rapprochement factuel sur les 11 projets DEBO (sans présélectionner pour les managers) : DEBO-0001 ERKEZ HIP-HOP (rap/mezoued (Bagpipes)/électro, pas de danse, OBOS=Vipa solo ≠ ERKEZ), DEBO-0002 GULTRAH (reggae/dub), DEBO-0003 ITINERIS (danse contemp. solo), DEBO-0004 Amine Dhouibi/CROSSINGS (jazz/world trio ou solo), DEBO-0005 C9.H13.NO3 (électro), DEBO-0006 CONTRAST (jazz fusion, vérifier Quartet/Quintet), DEBO-0007 DENYA (fusion soufi/world), DEBO-0008 StreetMan (art urbain — jamais STMAN/SPIRALFOUND), DEBO-0009 TRANGIS (graffiti/muralisme), DEBO-0010 DENDRI (stambeli/transe), DEBO-0011 PHOSPHENES (art sonore/installation).\n\n` +
        `Format attendu :\n` +
        `1. Tableaux Paniers A / B / C / D : Nom | Organisateur | Zone | Pays | Édition | Type | État | Échéance (+TZ) | Frais (R-060) | Cachet/Vols (R-022) | Projets compatibles | Points à vérifier | URL\n` +
        `2. Requêtes complémentaires (FR/EN/ES/DE/PT/IT/AR + hubs)\n` +
        `3. JSON compact compatible validation_recherche.py (soumise: false) + SQL UPSERT public.debo_opportunities (dedupe_key = slug(nom)|slug(pays)|edition, avec festival_month & typical_call_window pour réutilisation future)\n\n` +
        `Résultats à analyser :\n\n${summaryLines}`,
    );
    setTab("agents");
  }

  function downloadGeneratedImage() {
    if (!imageResult?.image_base64) return;
    const ext = imageResult.mime_type === "image/png" ? "png" : "jpg";
    const a = document.createElement("a");
    a.href = `data:${imageResult.mime_type};base64,${imageResult.image_base64}`;
    a.download = `debo-graphisme-${Date.now()}.${ext}`;
    a.click();
  }

  if (!authReady) {
    return <div className="auth-shell">Chargement…</div>;
  }

  if (!session && !previewMode) {
    return (
      <div className="auth-shell">
        <div className="auth-card">
          <div className="brand-row">
            <div className="brand-mark">D</div>
            <div>
              <h1 className="brand-title">DEBO JumpOff System</h1>
              <p className="brand-sub">Tableau de bord IA 100 % gratuit · Supabase `debo-social`</p>
            </div>
          </div>

          <p className="auth-intro">
            Accès sécurisé par compte Supabase Auth. Aucune clé API n’est stockée ni exposée dans ce navigateur — tout passe par vos Edge Functions protégées (`verify_jwt`).
          </p>

          <div className="tabs" style={{ marginTop: 0 }}>
            <button
              className={`tab-btn ${authTab === "signin" ? "active" : ""}`}
              onClick={() => {
                setAuthTab("signin");
                setAuthMsg(null);
              }}
              type="button"
            >
              Connexion
            </button>
            <button
              className={`tab-btn ${authTab === "signup" ? "active" : ""}`}
              onClick={() => {
                setAuthTab("signup");
                setAuthMsg(null);
              }}
              type="button"
            >
              Créer un compte
            </button>
          </div>

          <form className="auth-form" onSubmit={handleAuth}>
            <div className="field">
              <label>Adresse e-mail</label>
              <input
                type="email"
                required
                placeholder="vous@exemple.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Mot de passe</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Minimum 6 caractères"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {authMsg && (
              <div className={`notice ${authMsg.type === "ok" ? "notice-ok" : "notice-err"}`}>
                {authMsg.type === "ok" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                <span>{authMsg.text}</span>
              </div>
            )}
            <button className="btn btn-primary" type="submit" disabled={authBusy}>
              {authBusy ? "Chargement…" : authTab === "signin" ? "Se connecter" : "Créer le compte"}
            </button>
          </form>

          <div className="auth-divider">
            <button
              className="btn btn-secondary"
              type="button"
              onClick={() => setPreviewMode(true)}
            >
              Explorer l’aperçu (sans connexion)
            </button>
            <span className="brand-sub" style={{ textAlign: "center" }}>
              0 € garanti · OpenRouter → Groq → Mistral · Cloudflare FLUX.1 · Recherche web
            </span>
          </div>
        </div>
      </div>
    );
  }

  const agentMsg = agentResult?.choices?.[0]?.message;
  const agentText =
    (typeof agentMsg?.content === "string" && agentMsg.content.trim()) ||
    (typeof agentMsg?.reasoning === "string" && agentMsg.reasoning.trim()) ||
    (typeof agentMsg?.reasoning_content === "string" && agentMsg.reasoning_content.trim()) ||
    "";

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-row">
          <div className="brand-mark">D</div>
          <div>
            <h1 className="brand-title">DEBO JumpOff System</h1>
            <p className="brand-sub">Tableau de bord IA gratuit · {roles.length} agents · Recherche web · Studio Graphisme</p>
          </div>
        </div>
        <div className="topbar-right">
          <span className="pill pill-green">
            <ShieldCheck size={14} /> 0 € verrouillé
          </span>
          {session ? (
            <>
              <span className="pill mono">{session.user.email}</span>
              <button
                className="btn btn-ghost"
                onClick={() => supabase.auth.signOut()}
                type="button"
              >
                <LogOut size={14} /> Déconnexion
              </button>
            </>
          ) : (
            <button
              className="btn btn-secondary btn-sm"
              onClick={() => setPreviewMode(false)}
              type="button"
            >
              Se connecter
            </button>
          )}
        </div>
      </header>

      {!session && (
        <div className="notice notice-warn preview-banner">
          <AlertTriangle size={16} />
          <span>
            <strong>Mode aperçu :</strong> vous pouvez explorer les 5 onglets et vos {roles.length} agents configurés. Pour exécuter des appels réels vers Supabase, cliquez sur <strong>Se connecter</strong>.
          </span>
        </div>
      )}

      <nav className="tabs">
        <button
          className={`tab-btn ${tab === "agents" ? "active" : ""}`}
          onClick={() => setTab("agents")}
          type="button"
        >
          <Bot size={16} /> Agents DEBO ({roles.length})
        </button>
        <button
          className={`tab-btn ${tab === "linkedin" ? "active" : ""}`}
          onClick={() => setTab("linkedin")}
          type="button"
        >
          <Send size={16} /> LinkedIn / Buffer
        </button>
        <button
          className={`tab-btn ${tab === "search" ? "active" : ""}`}
          onClick={() => setTab("search")}
          type="button"
        >
          <Search size={16} /> Recherche Web
        </button>
        <button
          className={`tab-btn ${tab === "graphisme" ? "active" : ""}`}
          onClick={() => setTab("graphisme")}
          type="button"
        >
          <ImageIcon size={16} /> Studio Graphisme
        </button>
        <button
          className={`tab-btn ${tab === "status" ? "active" : ""}`}
          onClick={() => setTab("status")}
          type="button"
        >
          <ShieldCheck size={16} /> État & Quotas
        </button>
        <a className="tab-btn" href="/forms" style={{ textDecoration: "none" }}>
          <Copy size={16} /> Formulaires 2027
        </a>
      </nav>

      {tab === "linkedin" && (
        <LinkedInPanel session={session} onRequireAuth={() => setPreviewMode(false)} />
      )}

      {tab === "agents" && (
        <div className="grid-2">
          <section className="card">
            <h2 className="card-title"><Bot size={18} /> Envoyer une tâche à un agent</h2>
            <p className="card-desc">
              Passe par <span className="mono">openrouter-proxy</span> v19 — bascule automatiquement en cas de quota ou d’erreur : <strong>OpenRouter → NVIDIA NIM (×2) → Groq (×2) → Gemini (×3) → Cloudflare → Mistral</strong> (et <em>Gemini → NVIDIA</em> en premier pour <code>recherche</code>).
            </p>
            <form className="stack" onSubmit={handleRunAgent}>
              <div className="field">
                <label>Agent DEBO</label>
                <select
                  value={selectedRoleId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedRoleId(id);
                    if (ROLE_PROMPTS[id]) setAgentPrompt(ROLE_PROMPTS[id]);
                  }}
                >
                  {roles.map((r) => (
                    <option key={r.role_id} value={r.role_id}>
                      {r.role_label} ({r.role_id})
                    </option>
                  ))}
                </select>
              </div>

              {currentRole && (
                <div className="role-meta">
                  <div className="role-meta-line">
                    <span className="text-muted">Modèle principal</span>
                    <span className="mono">{currentRole.model_id}</span>
                  </div>
                  <div className="role-meta-line">
                    <span>Secours OpenRouter</span>
                    <span className="mono">{currentRole.fallback_model_id}</span>
                  </div>
                  <div className="role-meta-line">
                    <span>Paramètres</span>
                    <span className="mono">temp {currentRole.temperature} · max {currentRole.max_tokens}</span>
                  </div>
                  {currentRole.notes && (
                    <span style={{ color: "var(--text-muted)", marginTop: 2 }}>{currentRole.notes}</span>
                  )}
                </div>
              )}

              <div className="field">
                <label>Votre demande</label>
                <textarea
                  value={agentPrompt}
                  onChange={(e) => setAgentPrompt(e.target.value)}
                  placeholder="Écrivez votre instruction en français…"
                  required
                />
              </div>

              <div className="row-actions">
                <button className="btn btn-primary" type="submit" disabled={agentBusy || !agentPrompt.trim()}>
                  <Send size={15} /> {agentBusy ? "Exécution en cours…" : "Lancer l’agent"}
                </button>
                <span className="pill">R-001 : brouillons uniquement</span>
              </div>
            </form>
          </section>

          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <h2 className="card-title" style={{ margin: 0 }}><Sparkles size={18} /> Réponse</h2>
              {agentText && (
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  onClick={() => navigator.clipboard.writeText(agentText)}
                >
                  <Copy size={13} /> Copier
                </button>
              )}
            </div>

            {agentError && (
              <div className="notice notice-err" style={{ marginBottom: 12 }}>
                <AlertTriangle size={16} /> <span>{agentError}</span>
              </div>
            )}

            {agentResult && (
              <div className="meta-strip">
                <span className="pill pill-green">free_only: true</span>
                <span className="pill pill-amber">fournisseur : {agentResult.provider_used}</span>
                <span className="pill mono">{agentResult.model_used}</span>
              </div>
            )}

            <div className="output-box">
              {agentBusy ? (
                <span className="output-empty">Appel sécurisé vers Supabase en cours…</span>
              ) : agentText ? (
                agentText
              ) : (
                <span className="output-empty">
                  La réponse de l’agent apparaîtra ici avec le nom exact du fournisseur gratuit qui a répondu (<span className="mono">openrouter</span>, <span className="mono">nvidia</span>, <span className="mono">groq</span>, <span className="mono">gemini</span>, <span className="mono">cloudflare</span> ou <span className="mono">mistral</span>).
                </span>
              )}
            </div>

            {agentResult?.attempts?.length > 0 && (
              <div className="role-meta" style={{ marginTop: 12 }}>
                <strong>Trace des tentatives :</strong>
                {agentResult.attempts.map((a, idx) => (
                  <div className="role-meta-line mono" key={`${a.provider}-${idx}`}>
                    <span>{idx + 1}. {a.provider} ({a.model})</span>
                    <span>HTTP {a.status}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "search" && (
        <div className="stack">
          <section className="card">
            <h2 className="card-title"><Search size={18} /> Recherche web gratuite (`web-search`)</h2>
            <p className="card-desc">
              Chaîne automatique sans carte : <strong>Exa → Tavily → Firecrawl → Tavily keyless</strong> (fonctionne même sans clé ajoutée).
            </p>
            <form className="row-actions" onSubmit={handleSearch} style={{ alignItems: "flex-end" }}>
              <div className="field" style={{ flex: 1, minWidth: 260 }}>
                <label>Requête de recherche</label>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Ex. open call showcase music festival Europe 2027"
                  required
                />
              </div>
              <div className="field" style={{ width: 110 }}>
                <label>Résultats</label>
                <select value={searchMax} onChange={(e) => setSearchMax(e.target.value)}>
                  {[3, 5, 6, 8, 10, 12, 15].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </div>
              <button className="btn btn-primary" type="submit" disabled={searchBusy || !searchQuery.trim()}>
                <Search size={15} /> {searchBusy ? "Recherche…" : "Rechercher"}
              </button>
            </form>
          </section>

          {searchError && (
            <div className="notice notice-err">
              <AlertTriangle size={16} /> <span>{searchError}</span>
            </div>
          )}

          {searchResult && (
            <section className="card">
              {searchResult.notice && (
                <div className="notice notice-warn" style={{ marginBottom: 12 }}>
                  <AlertTriangle size={16} /> <span>{searchResult.notice}</span>
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
                <div className="meta-strip" style={{ margin: 0 }}>
                  <span className="pill pill-green">free_only: true</span>
                  <span className="pill pill-blue">source : {searchResult.provider_used}</span>
                  <span className="pill">{searchResult.results?.length ?? 0} résultat(s)</span>
                </div>
                <div className="row-actions">
                  <button className="btn btn-secondary btn-sm" type="button" onClick={() => sendSearchToAgent("recherche")}>
                    Analyser avec `recherche`
                  </button>
                  <button className="btn btn-secondary btn-sm" type="button" onClick={() => sendSearchToAgent("redaction")}>
                    Envoyer à `redaction`
                  </button>
                </div>
              </div>

              <div className="result-list">
                {(searchResult.results || []).map((item, i) => (
                  <article className="result-item" key={`${item.url}-${i}`}>
                    <h4>
                      <a href={item.url} target="_blank" rel="noreferrer">
                        {item.title || item.url} <ExternalLink size={12} style={{ verticalAlign: "middle" }} />
                      </a>
                    </h4>
                    <div className="result-url">{item.url}</div>
                    <p className="result-snippet">{item.snippet}</p>
                  </article>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "graphisme" && (
        <div className="grid-2">
          <section className="card">
            <h2 className="card-title"><ImageIcon size={18} /> Studio Graphisme (`generate-image`)</h2>
            <p className="card-desc">
              Génération d’image finale gratuite via <strong>Cloudflare Workers AI (`FLUX.1 [schnell]`)</strong> — 10 000 Neurons/jour.
            </p>
            <div className="presets" style={{ marginBottom: 14 }}>
              {IMAGE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  className="chip"
                  type="button"
                  onClick={() => setImagePrompt(p.prompt)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <form className="stack" onSubmit={handleGenerateImage}>
              <div className="field">
                <label>Description de l’image (français ou anglais)</label>
                <textarea
                  value={imagePrompt}
                  onChange={(e) => setImagePrompt(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Qualité / étapes : <span className="mono">{imageSteps}</span> (4 = rapide & économe)</label>
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={imageSteps}
                  onChange={(e) => setImageSteps(e.target.value)}
                />
              </div>
              <div className="row-actions">
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={handleEnhancePrompt}
                  disabled={enhanceBusy || !imagePrompt.trim()}
                >
                  <Wand2 size={15} /> {enhanceBusy ? "Amélioration…" : "Optimiser avec `graphisme`"}
                </button>
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={imageBusy || !imagePrompt.trim()}
                >
                  <ImageIcon size={15} /> {imageBusy ? "Génération…" : "Générer l’image"}
                </button>
              </div>
            </form>
          </section>

          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <h2 className="card-title" style={{ margin: 0 }}>Aperçu généré</h2>
              {imageResult?.image_base64 && (
                <button className="btn btn-secondary btn-sm" type="button" onClick={downloadGeneratedImage}>
                  <Download size={14} /> Télécharger
                </button>
              )}
            </div>

            {imageError && (
              <div className="notice notice-err" style={{ marginBottom: 12 }}>
                <AlertTriangle size={16} /> <span>{imageError}</span>
              </div>
            )}

            {imageResult && (
              <div className="meta-strip">
                <span className="pill pill-green">free_only: true</span>
                <span className="pill pill-amber">{imageResult.provider_used}</span>
                <span className="pill mono">{imageResult.model_used}</span>
              </div>
            )}

            <div className="img-frame">
              {imageBusy ? (
                <span className="output-empty">Rendu FLUX.1 [schnell] en cours sur Cloudflare…</span>
              ) : imageResult?.image_base64 ? (
                <img
                  src={`data:${imageResult.mime_type};base64,${imageResult.image_base64}`}
                  alt="Visuel généré par DEBO Studio Graphisme"
                />
              ) : (
                <span className="output-empty">
                  Votre visuel final PNG/JPEG apparaîtra ici.
                </span>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === "status" && (
        <div className="stack">
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-label">Texte / Agents (`openrouter-proxy` v19)</div>
              <div className="stat-value">6 fournisseurs</div>
              <div className="stat-sub">OpenRouter → NVIDIA NIM → Groq×2 → Gemini×3 → Cloudflare → Mistral</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Images (`generate-image` v7)</div>
              <div className="stat-value">10 000 Neurons / j</div>
              <div className="stat-sub">Cloudflare FLUX.1 [schnell] (~170 images 1024²)</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Recherche (`web-search` v9)</div>
              <div className="stat-value">~4 000 / mois</div>
              <div className="stat-sub">Exa (~2 500) → Tavily (1 000) → Firecrawl v2 (~500) → Wikipedia</div>
            </div>
            <div className="stat-card">
              <div className="stat-label">Sécurité & budget</div>
              <div className="stat-value" style={{ color: "var(--green)" }}>0 € garanti</div>
              <div className="stat-sub">JWT ES256 vérifié + SQL CHECK + HTTP 403</div>
            </div>
          </div>

          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div>
                <h2 className="card-title" style={{ margin: 0 }}><ShieldCheck size={18} /> Diagnostic en direct</h2>
                <p className="card-desc" style={{ margin: "4px 0 0" }}>
                  Vérifie en 1 clic la base Supabase et les 3 fonctions Edge gratuites.
                </p>
              </div>
              <button
                className="btn btn-primary btn-sm"
                type="button"
                disabled={diagBusy}
                onClick={handleRunDiagnostics}
              >
                <RefreshCw size={13} /> {diagBusy ? "Test en cours…" : "Lancer le diagnostic"}
              </button>
            </div>
            {rolesError && (
              <div className="notice notice-err" style={{ marginBottom: 10 }}>
                <AlertTriangle size={16} /> <span>Erreur de lecture table : {rolesError}</span>
              </div>
            )}
            {diagResults && (
              <div className="stack" style={{ gap: 8 }}>
                {diagResults.map((d) => (
                  <div className={`notice ${d.ok ? "notice-ok" : "notice-err"}`} key={d.name}>
                    {d.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
                    <span><strong>{d.name} :</strong> {d.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
              <div>
                <h2 className="card-title" style={{ margin: 0 }}>Routage des {roles.length} agents DEBO</h2>
                <p className="card-desc" style={{ margin: "4px 0 0" }}>
                  Source : {rolesSource === "live" ? "Supabase live (public.debo_ai_role_models)" : "Référence embarquée (connectez-vous pour charger le live)"}.
                </p>
              </div>
              {session && (
                <button
                  className="btn btn-ghost btn-sm"
                  type="button"
                  onClick={() =>
                    supabase
                      .from("debo_ai_role_models")
                      .select("role_id, role_label, equipe, model_id, fallback_model_id, max_tokens, temperature, notes, enabled")
                      .order("role_id")
                      .then(({ data }) => {
                        if (Array.isArray(data) && data.length > 0) {
                          setRoles(data);
                          setRolesSource("live");
                        }
                      })
                  }
                >
                  <RefreshCw size={13} /> Actualiser
                </button>
              )}
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Agent (`role_id`)</th>
                    <th>Modèle principal (`:free`)</th>
                    <th>Secours</th>
                    <th>Temp. / Max</th>
                  </tr>
                </thead>
                <tbody>
                  {roles.map((r) => (
                    <tr key={r.role_id}>
                      <td>
                        <div className="mono" style={{ color: "#fde68a" }}>{r.role_id}</div>
                        <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{r.role_label}</div>
                      </td>
                      <td className="mono">{r.model_id}</td>
                      <td className="mono">{r.fallback_model_id}</td>
                      <td className="mono">{r.temperature} / {r.max_tokens}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
