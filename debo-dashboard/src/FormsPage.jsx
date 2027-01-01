import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import {
  EXCLUDED_SUMMARY,
  FORMS_ARTISTS,
  FORMS_CONTACT,
  FORMS_OPPORTUNITIES,
} from "./data/formsData.js";
import { callEdgeFunction, supabase } from "./lib/supabase.js";
import { deadlineBadge, deadlineState, todayISO, todayLabel } from "./lib/clock.js";

const STORAGE_KEY = "debo_forms_status_v1";

function loadStatusMap() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

function resolveArtistForOpp(artist, opp) {
  if (!artist) return null;
  if (opp?.formatOverride === "SOLO" && artist.solo_override) {
    return { ...artist, ...artist.solo_override, isSoloOverride: true };
  }
  return artist;
}

function buildScannedRows(opp, artist) {
  if (!opp?.formFields?.length || !artist) return [];
  return opp.formFields.map((ff, idx) => {
    const val = ff.value !== undefined ? ff.value : ff.field ? artist[ff.field] || "" : "";
    return {
      key: `ff_${idx}`,
      label: `${ff.label}${ff.required ? " *" : ""}`,
      value: val,
      note: ff.note || "",
      missing: !val,
      multiline: String(val).length > 90,
    };
  });
}

function buildRows(artist) {
  if (!artist) return [];
  return [
    { key: "name", label: "Nom du projet / groupe", value: artist.name },
    { key: "bio_short", label: "Bio courte (~40 mots)", value: artist.bio_short, multiline: true },
    { key: "bio_long", label: "Bio longue (~80 mots)", value: artist.bio_long, multiline: true },
    { key: "genre", label: "Genre / style", value: artist.genre },
    { key: "origin", label: "Origine / pays", value: artist.origin },
    { key: "lineup", label: "Formation / line-up", value: artist.lineup },
    { key: "duration", label: "Durée du set", value: artist.set_duration },
    { key: "stage_count", label: "Musiciens sur scène", value: artist.stage_count },
    { key: "touring_count", label: "Personnes en tournée", value: artist.touring_count },
    { key: "fee", label: "Cachet indicatif", value: artist.fee },
    { key: "tech", label: "Technique / backline", value: artist.tech },
    { key: "epk", label: "EPK PDF (URL)", value: artist.epk_url },
    { key: "epk_general", label: "EPK général DEBO (FR/EN, 13 p.)", value: artist.epk_general_url },
    { key: "rider_en", label: "Fiche technique / Rider EN", value: artist.rider_url },
    { key: "rider_fr", label: "Fiche technique / Rider FR", value: artist.rider_fr_url },
    { key: "video_1", label: "Vidéo live 1", value: artist.video_1 },
    { key: "video_2", label: "Vidéo live / clip 2", value: artist.video_2 },
    { key: "youtube", label: "YouTube (chaîne)", value: artist.youtube_url },
    { key: "spotify", label: "Spotify", value: artist.spotify_url },
    { key: "apple_music", label: "Apple Music", value: artist.apple_music_url },
    { key: "deezer", label: "Deezer", value: artist.deezer_url },
    { key: "bandcamp", label: "Bandcamp", value: artist.bandcamp_url },
    { key: "mp3_folder", label: "Dossier MP3 (Drive)", value: artist.mp3_folder_url },
    { key: "instagram", label: "Instagram", value: artist.instagram_url },
    { key: "additional_social", label: "Réseau secondaire", value: artist.additional_social },
    { key: "facebook", label: "Facebook", value: artist.facebook_url },
    { key: "photo", label: "Photo presse HD", value: artist.photo_url },
    { key: "press", label: "Presse (lien principal)", value: artist.press_url },
    { key: "press_coverage", label: "Presse / revues", value: artist.press_coverage, multiline: true },
    { key: "website", label: "Site web", value: artist.website_url },
    { key: "milestone", label: "Prix / distinction / jalon", value: artist.milestone, multiline: true },
    { key: "latest_release", label: "Dernières sorties", value: artist.latest_release, multiline: true },
    { key: "recent_shows", label: "Scènes récentes / à venir", value: artist.recent_shows, multiline: true },
    { key: "distinctive", label: "Ce qui distingue le projet", value: artist.distinctive, multiline: true },
    { key: "goals", label: "Objectifs 2027", value: artist.goals, multiline: true },
    { key: "imbizo_goals", label: "Objectifs Music Imbizo", value: artist.imbizo_goals, multiline: true },
    { key: "additional_comments", label: "Commentaires additionnels", value: artist.additional_comments, multiline: true },
    { key: "contact_name", label: "Contact (nom complet)", value: FORMS_CONTACT.full_name },
    { key: "role_title", label: "Titre / rôle (R-040)", value: artist.role_title },
    { key: "email", label: "Email booking", value: FORMS_CONTACT.email },
    { key: "phone", label: "Téléphone", value: FORMS_CONTACT.phone },
    { key: "org", label: "Organisation", value: FORMS_CONTACT.organization },
  ].filter((r) => Boolean(r.value));
}

function buildFullBrief(opp, artist) {
  const scanned = buildScannedRows(opp, artist);
  const lines = [
    `${opp.name} — ${artist.name}`,
    `Formulaire : ${opp.url}`,
    ...(opp.faqUrl ? [`Infos / FAQ : ${opp.faqUrl}`] : []),
    `Deadline : ${opp.deadlineLabel}`,
    `Frais : ${opp.feeNote}`,
    "",
    ...(scanned.length
      ? scanned.map((r) => `${r.label} : ${r.value || `[À CONFIRMER]${r.note ? " — " + r.note : ""}`}`)
      : buildRows(artist).map((r) => `${r.label} : ${r.value}`)),
  ];
  return lines.join("\n");
}

function CopyRow({ row, copiedId, onCopy, idPrefix }) {
  const id = `${idPrefix}_${row.key}`;
  const isCopied = copiedId === id;
  return (
    <button
      type="button"
      className={`f-copy-row ${isCopied ? "copied" : ""}`}
      onClick={() => onCopy(id, row.value)}
    >
      <div className="f-copy-meta">
        <span className="f-copy-label">{row.label}</span>
        <span className={`f-copy-val ${row.multiline ? "multiline" : ""}`}>{row.value}</span>
      </div>
      <span className="f-copy-badge">
        {isCopied ? (
          <>
            <Check size={14} /> Copié
          </>
        ) : (
          <>
            <Copy size={14} /> Copier
          </>
        )}
      </span>
    </button>
  );
}

export default function FormsPage() {
  const [statusMap, setStatusMap] = useState(loadStatusMap);
  const [filter, setFilter] = useState("todo"); // urgent | todo | done | all
  const [artistFilter, setArtistFilter] = useState("ALL");
  const [selectedArtistByOpp, setSelectedArtistByOpp] = useState({});
  const [copiedId, setCopiedId] = useState(null);
  const [smartIndex, setSmartIndex] = useState({});
  const [cloudByPair, setCloudByPair] = useState({});
  const [authUser, setAuthUser] = useState(undefined);
  const [healthState, setHealthState] = useState({ loading: false, data: null, error: null });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setAuthUser(data?.session?.user || null);
    }).catch(() => setAuthUser(null));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => {
      setAuthUser(session?.user || null);
    });
    return () => sub?.subscription?.unsubscribe?.();
  }, []);

  const handleCloudHealth = async () => {
    setHealthState({ loading: true, data: null, error: null });
    try {
      const res = await callEdgeFunction("browser-submit", { action: "health" });
      if (!res.ok) {
        setHealthState({
          loading: false,
          data: null,
          error:
            res.status === 401
              ? "Non connecté : ouvre le Dashboard (/) pour te connecter une fois."
              : res.data?.error || `HTTP ${res.status}`,
        });
        return;
      }
      setHealthState({ loading: false, data: res.data?.status || res.data, error: null });
    } catch (err) {
      setHealthState({ loading: false, data: null, error: err instanceof Error ? err.message : String(err) });
    }
  };

  const handleCloudFill = async (pairKey, opp, artist, scannedRows) => {
    if (!opp?.url) return;
    setCloudByPair((prev) => ({ ...prev, [pairKey]: { loading: true } }));
    const fields = [];
    for (const r of scannedRows) {
      if (r.missing || !r.value) continue;
      const lbl = r.label.replace(/\s*\*$/, "");
      const val = String(r.value);
      // Split combined contact rows into atomic inputs for reliable matching
      if (/contact/i.test(lbl) && /email/i.test(lbl) && /phone/i.test(lbl) && val.includes("·")) {
        const parts = val.split("·").map((s) => s.trim());
        if (parts[0]) fields.push({ label: "Contact Name", value: parts[0] });
        const em = parts.find((p) => /@/.test(p));
        if (em) fields.push({ label: "Email", value: em });
        const ph = parts.find((p) => /\+\d/.test(p));
        if (ph) fields.push({ label: "Phone", value: ph });
      } else {
        fields.push({ label: lbl, value: val });
      }
    }
    const files =
      artist?.epk_url && /^https?:\/\//i.test(artist.epk_url) && /\.pdf(\?|$)/i.test(artist.epk_url)
        ? [{ url: artist.epk_url, filename: `${(artist.id || artist.key || "epk").toLowerCase()}-epk.pdf`, mimeType: "application/pdf" }]
        : [];
    try {
      const action = fields.length > 0 ? "fill" : "open";
      const res = await callEdgeFunction("browser-submit", {
        action,
        provider: "auto",
        url: opp.url,
        ...(action === "fill" ? { fields, files } : {}),
      });
      if (!res.ok) {
        const stepTag = res.data?.step ? ` [étape: ${res.data.step}]` : "";
        const msg =
          res.status === 401
            ? "Non connecté : clique sur « Dashboard » en haut à droite pour te connecter puis reviens ici."
            : `${res.data?.error || `HTTP ${res.status}`}${stepTag}`;
        setCloudByPair((prev) => ({ ...prev, [pairKey]: { error: msg } }));
        return;
      }
      setCloudByPair((prev) => ({ ...prev, [pairKey]: { result: res.data } }));
    } catch (err) {
      setCloudByPair((prev) => ({
        ...prev,
        [pairKey]: { error: err instanceof Error ? err.message : String(err) },
      }));
    }
  };

  const handleCloudClose = async (pairKey, sessionId, provider) => {
    if (!sessionId) return;
    setCloudByPair((prev) => ({ ...prev, [pairKey]: { ...prev[pairKey], closing: true } }));
    try {
      await callEdgeFunction("browser-submit", { action: "close", sessionId, provider: provider || "auto" });
    } catch { /* ignore */ }
    setCloudByPair((prev) => {
      const next = { ...prev };
      delete next[pairKey];
      return next;
    });
  };

  useEffect(() => {
    fetch("/smart-matches.json", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.matches) return;
        const idx = {};
        for (const m of data.matches) {
          if (m.forms_slug && m.project_id) {
            idx[`${m.forms_slug}__${m.project_id}`] = m;
          }
        }
        setSmartIndex(idx);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(statusMap));
    } catch {}
  }, [statusMap]);

  const handleCopy = async (id, value) => {
    await copyText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1400);
  };

  const setPairStatus = (oppId, artistKey, status) => {
    const key = `${oppId}__${artistKey}`;
    setStatusMap((prev) => {
      const next = { ...prev };
      if (!status) delete next[key];
      else next[key] = { status, at: new Date().toISOString() };
      return next;
    });
  };

  const stats = useMemo(() => {
    let total = 0;
    let done = 0;
    let excluded = 0;
    for (const opp of FORMS_OPPORTUNITIES) {
      for (const a of opp.artists) {
        total++;
        const st = statusMap[`${opp.id}__${a}`]?.status;
        if (st === "done") done++;
        if (st === "excluded") excluded++;
      }
    }
    return { total, done, excluded, todo: total - done - excluded };
  }, [statusMap]);

  const visibleOpps = useMemo(() => {
    return FORMS_OPPORTUNITIES.filter((opp) => {
      if (artistFilter !== "ALL") {
        const inQueue = opp.artists.includes(artistFilter);
        const inDone = opp.alreadySubmitted.some((s) => s.startsWith(artistFilter));
        if (!inQueue && !inDone) return false;
      }
      if (filter === "urgent")
        return deadlineState(opp.deadline).state !== "closed" && opp.artists.length > 0;
      const statuses = opp.artists.map((a) => statusMap[`${opp.id}__${a}`]?.status || "todo");
      if (filter === "todo") return opp.artists.length > 0 && statuses.some((s) => s === "todo");
      if (filter === "done")
        return (
          opp.status === "done" ||
          statuses.some((s) => s === "done") ||
          (opp.artists.length === 0 && opp.alreadySubmitted.length > 0)
        );
      return true;
    });
  }, [filter, artistFilter, statusMap]);

  const pct = stats.total > 0 ? Math.round(((stats.done + stats.excluded) / stats.total) * 100) : 0;

  return (
    <div className="forms-shell">
      <header className="forms-header">
        <div className="forms-header-top">
          <div className="forms-brand">
            <img src="/debo-logo.png" alt="DEBO" className="forms-logo" />
            <div>
              <h1>Formulaires 2027</h1>
              <p className="forms-sub">
                Copier 1-clic sur mobile ou PC · 11 projets · Journée du {todayLabel()} ({todayISO()})
              </p>
            </div>
          </div>
          <a href="/" className="forms-back-btn">
            <ArrowLeft size={15} /> Dashboard
          </a>
        </div>

        <div className="forms-progress-wrap">
          <div className="forms-progress-text">
            <span>
              <strong>{stats.done}</strong> faits · <strong>{stats.todo}</strong> à faire
              {stats.excluded > 0 ? ` · ${stats.excluded} exclus` : ""}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="forms-progress-bar">
            <div className="forms-progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <div className="forms-filters">
          {[
            { id: "urgent", label: "Urgent ≤ 15 janv" },
            { id: "todo", label: "À faire" },
            { id: "done", label: "Faits" },
            { id: "all", label: "Tous" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              className={`f-pill ${filter === f.id ? "active" : ""}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="forms-filters artists">
          {["ALL", "ERKEZ", "GULTRAH", "ITINERIS", "AMINE", "C9H13NO3", "CONTRAST", "DENYA", "STREETMAN", "TRANGIS", "DENDRI", "PHOSPHENES"].map((ak) => (
            <button
              key={ak}
              type="button"
              className={`f-chip ${artistFilter === ak ? "active" : ""}`}
              onClick={() => setArtistFilter(ak)}
            >
              {ak === "ALL" ? "Tous les projets (11)" : ak}
            </button>
          ))}
        </div>
      </header>

      <main className="forms-list">
        <section className="forms-ext-banner" style={{ flexWrap: "wrap", gap: "10px" }}>
          <div>
            <strong>Cloud Browser (Steel.dev + Browserbase) — Extension v1.2.3</strong>
            <p>
              {authUser === null ? (
                <span style={{ color: "#fde68a" }}>
                  Session Supabase non connectée — <a href="/" style={{ color: "#fbbf24", textDecoration: "underline" }}>connecte-toi ici</a> pour activer <code>Remplir en cloud</code>.
                </span>
              ) : authUser ? (
                <span>
                  Connecté ({authUser.email || "session OK"}) · 0 auto-submit (R-001) · Vérifie les champs dans le navigateur live avant Submit.
                </span>
              ) : (
                <span>Vérification de session Supabase...</span>
              )}
            </p>
            {healthState.error && (
              <p style={{ color: "#fecaca", marginTop: "4px" }}>Test cloud échoué : {healthState.error}</p>
            )}
            {healthState.data && (
              <p style={{ color: "#bbf7d0", marginTop: "4px" }}>
                Steel : {healthState.data.steel?.ok ? `OK (HTTP ${healthState.data.steel.http})` : `ERR (${healthState.data.steel?.http || healthState.data.steel?.error || "absent"})`}
                {" · "}
                Browserbase : {healthState.data.browserbase?.ok ? `OK (HTTP ${healthState.data.browserbase.http}, ${healthState.data.browserbase.projectCount ?? 0} projet)` : `ERR (${healthState.data.browserbase?.http || healthState.data.browserbase?.error || "absent"})`}
              </p>
            )}
          </div>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button
              type="button"
              className="f-status-btn"
              disabled={healthState.loading}
              onClick={handleCloudHealth}
            >
              {healthState.loading ? <Loader2 size={14} className="spin" /> : <Globe size={14} />}
              {healthState.loading ? " Test..." : " Tester le cloud"}
            </button>
            <a href="/debo-autofill-ext.zip" download className="forms-open-btn">
              Télécharger v1.2.3
            </a>
          </div>
        </section>

        {visibleOpps.length === 0 && (
          <div className="forms-empty">
            <CheckCircle2 size={28} />
            <p>Rien à afficher dans ce filtre.</p>
          </div>
        )}

        {visibleOpps.map((opp) => {
          const hasArtists = opp.artists.length > 0;
          const fallbackArtist = hasArtists
            ? artistFilter !== "ALL" && opp.artists.includes(artistFilter)
              ? artistFilter
              : opp.artists.find((a) => !statusMap[`${opp.id}__${a}`]) || opp.artists[0]
            : null;
          const activeArtistKey = hasArtists ? selectedArtistByOpp[opp.id] || fallbackArtist : null;
          const artist = activeArtistKey ? resolveArtistForOpp(FORMS_ARTISTS[activeArtistKey], opp) : null;
          const pairKey = activeArtistKey ? `${opp.id}__${activeArtistKey}` : opp.id;
          const pairStatus = activeArtistKey ? statusMap[pairKey]?.status || "todo" : "done";
          const scannedRows = buildScannedRows(opp, artist);
          const rows = buildRows(artist);
          const dl = deadlineState(opp.deadline);
          const dlBadge = deadlineBadge(dl);
          const isClosed = dl.state === "closed";
          const isHot = dl.state === "today" || dl.state === "soon";

          return (
            <section
              key={opp.id}
              className={`forms-card ${isHot ? "urgent" : ""} ${isClosed ? "is-closed" : ""}`}
            >
              <div className="forms-card-head">
                <div>
                  <div className="forms-badges">
                    <span
                      className={`f-badge ${
                        dl.state === "today" ? "danger" : isHot ? "warn" : "neutral"
                      }`}
                    >
                      DL {opp.deadlineLabel}
                    </span>
                    {dlBadge && (
                      <span className={`f-badge ${isClosed ? "neutral" : "danger"}`}>
                        {dlBadge}
                      </span>
                    )}
                    <span
                      className={`f-badge ${
                        opp.feeStatus === "free"
                          ? "ok"
                          : opp.feeStatus === "paid" || opp.feeStatus === "closed"
                            ? "danger"
                            : "warn"
                      }`}
                    >
                      {opp.feeStatus === "free"
                        ? "0 € OK"
                        : opp.feeStatus === "paid"
                          ? "PAYANT · R-060"
                          : opp.feeStatus === "closed"
                            ? "FERMÉ"
                            : "VÉRIFIER 0 €"}
                    </span>
                    {opp.formatOverride && (
                      <span className="f-badge warn">{opp.formatOverride} UNIQUEMENT</span>
                    )}
                    {!hasArtists && opp.alreadySubmitted.length > 0 && (
                      <span className="f-badge ok">TERMINÉ ✓</span>
                    )}
                  </div>
                  <h2>{opp.name}</h2>
                  <p className="forms-meta">
                    {opp.location} · {opp.dates}
                  </p>
                  <p className="forms-note">{opp.feeNote}</p>
                  {opp.alreadySubmitted.length > 0 && (
                    <p className="forms-already">
                      Déjà envoyés (ne pas refaire) : {opp.alreadySubmitted.join(", ")}
                    </p>
                  )}
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "6px", flexShrink: 0 }}>
                  <a
                    href={opp.url}
                    target="_blank"
                    rel="noreferrer"
                    className="forms-open-btn"
                  >
                    Ouvrir form <ExternalLink size={15} />
                  </a>
                  {opp.faqUrl && (
                    <a
                      href={opp.faqUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: "11px", color: "#93c5fd", textAlign: "center", textDecoration: "none" }}
                    >
                      FAQ / règles ↗
                    </a>
                  )}
                </div>
              </div>

              {!hasArtists ? (
                <div className="forms-mp3-missing">
                  {opp.excludedReason ? (
                    <>
                      <XCircle size={14} /> <span>Exclu : {opp.excludedReason}</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} /> <span>Toutes les candidatures prévues sont déjà soumises ({opp.alreadySubmitted.join(", ")}).</span>
                    </>
                  )}
                </div>
              ) : (
                <>
              <div className="forms-artist-tabs">
                {opp.artists.map((ak) => {
                  const st = statusMap[`${opp.id}__${ak}`]?.status;
                  const sm = smartIndex[`${opp.id}__${FORMS_ARTISTS[ak]?.id}`];
                  return (
                    <button
                      key={ak}
                      type="button"
                      className={`f-atab ${activeArtistKey === ak ? "active" : ""} ${st || ""}`}
                      onClick={() =>
                        setSelectedArtistByOpp((prev) => ({ ...prev, [opp.id]: ak }))
                      }
                    >
                      {st === "done" && <Check size={13} />}
                      {st === "excluded" && <XCircle size={13} />}
                      {opp.formatOverride === "SOLO" && FORMS_ARTISTS[ak]?.solo_override ? `${ak} (Solo)` : ak}
                      {sm && (
                        <span style={{ marginLeft: 5, fontSize: 10, opacity: 0.9, fontWeight: 700, color: sm.tier === "PRIORITY" ? "#34d399" : sm.tier === "UNLOCKABLE" ? "#fbbf24" : sm.tier === "BLOCKED" ? "#f87171" : "#93c5fd" }}>
                          {sm.total_score}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const sm = smartIndex[`${opp.id}__${artist?.id}`];
                if (!sm) return null;
                return (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8, fontSize: 11, alignItems: "center" }}>
                    <span className={`f-badge ${sm.tier === "PRIORITY" ? "ok" : sm.tier === "BLOCKED" ? "danger" : "warn"}`}>
                      Smart Match {sm.total_score}/100 · {sm.tier}
                    </span>
                    <span style={{ color: "#9ca3af" }}>
                      Disc {sm.sd}/35 · Éco {sm.se}/25 · Ready {sm.sr}/20 · Zone {sm.sg}/10 · Urg {sm.su}/10
                    </span>
                    {sm.co_fund_pair && <span className="f-badge warn">Pair w/ {sm.co_fund_pair}</span>}
                    {Array.isArray(sm.missing_assets) && sm.missing_assets.length > 0 && (
                      <span style={{ color: "#fde68a" }}>Manque : {sm.missing_assets.join(", ")}</span>
                    )}
                    {Array.isArray(sm.blocked_reasons) && sm.blocked_reasons.length > 0 && (
                      <span style={{ color: "#fca5a5" }}>{sm.blocked_reasons.join(" | ")}</span>
                    )}
                  </div>
                );
              })()}

              <div className="forms-actions-row">
                <button
                  type="button"
                  className={`f-status-btn done ${pairStatus === "done" ? "active" : ""}`}
                  onClick={() =>
                    setPairStatus(opp.id, activeArtistKey, pairStatus === "done" ? null : "done")
                  }
                >
                  <CheckCircle2 size={15} />
                  {pairStatus === "done" ? "Envoyé ✓" : "Marquer envoyé"}
                </button>
                <button
                  type="button"
                  className={`f-status-btn exclude ${pairStatus === "excluded" ? "active" : ""}`}
                  onClick={() =>
                    setPairStatus(
                      opp.id,
                      activeArtistKey,
                      pairStatus === "excluded" ? null : "excluded",
                    )
                  }
                >
                  <XCircle size={15} />
                  {pairStatus === "excluded" ? "Exclu" : "Exclure"}
                </button>
                <button
                  type="button"
                  className={`f-status-btn brief ${copiedId === `brief_${pairKey}` ? "copied" : ""}`}
                  onClick={() => handleCopy(`brief_${pairKey}`, buildFullBrief(opp, artist))}
                >
                  {copiedId === `brief_${pairKey}` ? (
                    <>
                      <Check size={15} /> Copié !
                    </>
                  ) : (
                    <>
                      <ClipboardList size={15} /> Tout copier
                    </>
                  )}
                </button>
                {opp.url && (
                  <button
                    type="button"
                    className="f-status-btn"
                    disabled={Boolean(cloudByPair[pairKey]?.loading)}
                    onClick={() => handleCloudFill(pairKey, opp, artist, scannedRows)}
                    title="Ouvre Steel.dev / Browserbase, pré-remplit les champs + EPK et renvoie un lien de vérif avant Submit"
                  >
                    {cloudByPair[pairKey]?.loading ? (
                      <>
                        <Loader2 size={15} className="spin" /> Cloud...
                      </>
                    ) : (
                      <>
                        <Globe size={15} /> Remplir en cloud
                      </>
                    )}
                  </button>
                )}
              </div>

              {cloudByPair[pairKey]?.error && (
                <div className="forms-warn" style={{ borderColor: "rgba(239,68,68,0.45)", background: "rgba(239,68,68,0.1)", color: "#fecaca" }}>
                  <AlertTriangle size={15} /> <span>{cloudByPair[pairKey].error}</span>
                </div>
              )}

              {cloudByPair[pairKey]?.result && (() => {
                const cr = cloudByPair[pairKey].result;
                const filledOk = Array.isArray(cr.filled) ? cr.filled.filter((x) => x.ok).length : 0;
                const filledTotal = Array.isArray(cr.filled) ? cr.filled.length : 0;
                const filesOk = Array.isArray(cr.files) ? cr.files.filter((x) => x.ok).length : 0;
                const filesTotal = Array.isArray(cr.files) ? cr.files.length : 0;
                return (
                  <div
                    className="forms-warn"
                    style={{
                      borderColor: "rgba(59,130,246,0.45)",
                      background: "rgba(30,58,138,0.2)",
                      color: "#dbeafe",
                      flexWrap: "wrap",
                      gap: "10px",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ display: "flex", flexDirection: "column", gap: "3px", fontSize: "12px", flex: "1 1 260px" }}>
                      <strong>
                        Session {cr.provider} prête · {filledTotal > 0 ? `${filledOk}/${filledTotal} champs remplis` : `${cr.fieldsCount || 0} champs détectés`}
                        {filesTotal > 0 ? ` · EPK ${filesOk}/${filesTotal}` : ""}
                        {typeof cr.fieldsCount === "number" ? ` · ${cr.fieldsCount} champ(s) sur la page` : ""}
                      </strong>
                      {cr.pageTitle && (
                        <span style={{ opacity: 0.85, fontSize: "11px" }}>
                          Page : {cr.pageTitle}{cr.pageUrl && cr.pageUrl !== opp.url ? ` (${cr.pageUrl})` : ""}
                        </span>
                      )}
                      <span>
                        {cr.captchaDetected
                          ? "Captcha / Turnstile détecté — complète et clique Submit dans le navigateur live."
                          : filledTotal > 0 && filledOk === 0 && cr.fieldsCount === 0
                            ? "Aucun champ visible sur cette URL (page d'accueil, étape 1 à ouvrir, ou cookie wall) — clique Ouvrir live."
                            : "Relis les champs et clique Submit dans le navigateur live (aucun envoi auto)."}
                      </span>
                      {Array.isArray(cr.detectedFields) && cr.detectedFields.length > 0 && (
                        <details style={{ marginTop: "4px", fontSize: "11px", color: "#cbd5e1" }}>
                          <summary style={{ cursor: "pointer" }}>
                            Voir les {cr.detectedFields.length} champ(s) détecté(s) sur la page
                          </summary>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "4px" }}>
                            {cr.detectedFields.map((df, idx) => (
                              <span
                                key={`df_${idx}`}
                                style={{
                                  padding: "2px 6px",
                                  borderRadius: "6px",
                                  background: "rgba(15,23,42,0.7)",
                                  border: "1px solid rgba(148,163,184,0.25)",
                                }}
                              >
                                {df.label || df.placeholder || df.name || df.id || df.type || df.tag} ({df.tag}/{df.type || "text"})
                              </span>
                            ))}
                          </div>
                        </details>
                      )}
                      {(Array.isArray(cr.filled) && cr.filled.length > 0) || (Array.isArray(cr.files) && cr.files.length > 0) ? (
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "4px", marginTop: "4px" }}>
                          {(cr.filled || []).map((it, idx) => (
                            <span
                              key={`cf_${idx}`}
                              style={{
                                fontSize: "10.5px",
                                padding: "2px 6px",
                                borderRadius: "6px",
                                background: it.ok ? "rgba(16,185,129,0.2)" : "rgba(239,68,68,0.2)",
                                color: it.ok ? "#a7f3d0" : "#fecaca",
                              }}
                              title={it.reason || it.selected || it.kind || ""}
                            >
                              {it.ok ? "✓" : "✗"} {it.target}{!it.ok && it.reason ? ` (${it.reason})` : ""}
                            </span>
                          ))}
                          {(cr.files || []).map((f, idx) => (
                            <span
                              key={`cfile_${idx}`}
                              style={{
                                fontSize: "10.5px",
                                padding: "2px 6px",
                                borderRadius: "6px",
                                background: f.ok ? "rgba(16,185,129,0.2)" : "rgba(245,158,11,0.2)",
                                color: f.ok ? "#a7f3d0" : "#fde68a",
                              }}
                              title={f.reason || f.selector || ""}
                            >
                              {f.ok ? "✓ PDF" : "✗ PDF"} {f.filename}{!f.ok && f.reason ? ` (${f.reason})` : ""}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                      {cr.liveViewerUrl && (
                        <a
                          href={cr.liveViewerUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="f-mp3-btn primary"
                          style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
                        >
                          Ouvrir live <ExternalLink size={12} />
                        </a>
                      )}
                      <button
                        type="button"
                        className="f-mp3-btn"
                        disabled={Boolean(cloudByPair[pairKey]?.closing)}
                        onClick={() => handleCloudClose(pairKey, cr.sessionId, cr.provider)}
                      >
                        Fermer session
                      </button>
                    </div>
                  </div>
                );
              })()}

              {artist.warning && (
                <div className="forms-warn">
                  <AlertTriangle size={15} /> <span>{artist.warning}</span>
                </div>
              )}

              {scannedRows.length > 0 && (
                <div className="forms-rows" style={{ marginBottom: "10px" }}>
                  <div style={{ fontSize: "11px", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".4px", color: "#93c5fd", padding: "2px 0 4px" }}>
                    Réponses exactes dans l&apos;ordre du formulaire ({scannedRows.filter((r) => !r.missing).length}/{scannedRows.length} prêtes)
                  </div>
                  {scannedRows.map((row) =>
                    row.missing ? (
                      <div
                        key={row.key}
                        className="f-copy-row"
                        style={{ opacity: 0.9, borderColor: "rgba(245,158,11,0.4)", background: "rgba(245,158,11,0.08)", cursor: "default" }}
                      >
                        <div className="f-copy-meta">
                          <span className="f-copy-label">{row.label}</span>
                          <span className="f-copy-val" style={{ color: "#fde68a", fontSize: "12px" }}>
                            {row.note || "À confirmer avec l'artiste (ne pas inventer)"}
                          </span>
                        </div>
                        <span className="f-copy-badge" style={{ color: "#fbbf24" }}>
                          À fournir
                        </span>
                      </div>
                    ) : (
                      <CopyRow
                        key={row.key}
                        row={row}
                        idPrefix={`${pairKey}_s`}
                        copiedId={copiedId}
                        onCopy={handleCopy}
                      />
                    )
                  )}
                </div>
              )}

              <details style={{ marginBottom: "10px" }}>
                <summary style={{ cursor: "pointer", fontSize: "12px", color: "#9ca3af", marginBottom: "6px" }}>
                  Tous les champs bruts du profil ({rows.length})
                </summary>
                <div className="forms-rows">
                  {rows.map((row) => (
                    <CopyRow
                      key={row.key}
                      row={row}
                      idPrefix={pairKey}
                      copiedId={copiedId}
                      onCopy={handleCopy}
                    />
                  ))}
                </div>
              </details>

              {Array.isArray(artist.mp3_files) && artist.mp3_files.length > 0 ? (
                <div className="forms-mp3-box">
                  <div className="forms-mp3-head">
                    <strong>MP3 audio ({artist.mp3_files.length} pistes)</strong>
                    {artist.mp3_folder_url && (
                      <a href={artist.mp3_folder_url} target="_blank" rel="noreferrer">
                        Ouvrir dossier Drive ↗
                      </a>
                    )}
                  </div>
                  <div className="forms-mp3-grid">
                    {artist.mp3_files.map((t) => {
                      const tid = `${pairKey}_mp3_${t.name}`;
                      const copied = copiedId === tid;
                      return (
                        <div key={t.name} className="forms-mp3-item">
                          <div className="forms-mp3-name">
                            <span>{t.name}</span>
                            {t.label && <small>{t.label}</small>}
                          </div>
                          <div className="forms-mp3-actions">
                            <a
                              href={t.download_url || t.url}
                              target="_blank"
                              rel="noreferrer"
                              className="f-mp3-btn primary"
                            >
                              Télécharger
                            </a>
                            <button
                              type="button"
                              className="f-mp3-btn"
                              onClick={() => handleCopy(tid, t.url)}
                            >
                              {copied ? "Copié ✓" : "Lien"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="forms-mp3-missing">
                  <AlertTriangle size={14} />{" "}
                  <span>
                    {(artist.missing_assets || ["MP3 audio manquants"]).join(" · ")}
                  </span>
                </div>
              )}
                </>
              )}
            </section>
          );
        })}

        <details className="forms-excluded">
          <summary>Déjà envoyés / exclus ({EXCLUDED_SUMMARY.length})</summary>
          <ul>
            {EXCLUDED_SUMMARY.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </details>

        <div className="forms-footer-note">
          <span>Progression sauvegardée automatiquement sur cet appareil (localStorage).</span>
          <button
            type="button"
            className="f-reset-btn"
            onClick={() => {
              if (window.confirm("Réinitialiser tous les statuts cochés ?")) {
                setStatusMap({});
              }
            }}
          >
            <RotateCcw size={13} /> Réinitialiser
          </button>
        </div>
      </main>
    </div>
  );
}
