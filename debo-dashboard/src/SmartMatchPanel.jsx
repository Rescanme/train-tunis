import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ExternalLink,
  Layers,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Unlock,
  Zap,
} from "lucide-react";
import { supabase } from "./lib/supabase.js";

const TIER_META = {
  PRIORITY: { label: "PRIORITÉ ≥75", cls: "pill-green" },
  READY: { label: "PRÊT", cls: "pill-blue" },
  UNLOCKABLE: { label: "À DÉBLOQUER", cls: "pill-amber" },
  BLOCKED: { label: "BLOQUÉ", cls: "pill-red" },
};

const REJECTION_REASONS = [
  { id: "budget_no_travel", label: "Pas de voyage / budget" },
  { id: "lineup_too_big", label: "Line-up trop grand" },
  { id: "genre_mismatch", label: "Genre incompatible" },
  { id: "missing_asset", label: "Pièce manquante" },
  { id: "eligibility", label: "Éligibilité" },
  { id: "fee_paid", label: "Frais payants (R-060)" },
  { id: "quota_full", label: "Quota atteint" },
  { id: "timing", label: "Dates / dispo" },
  { id: "other", label: "Autre" },
];

const PROJECTS = [
  "DEBO-0001",
  "DEBO-0002",
  "DEBO-0003",
  "DEBO-0004",
  "DEBO-0005",
  "DEBO-0006",
  "DEBO-0007",
  "DEBO-0008",
  "DEBO-0009",
  "DEBO-0010",
  "DEBO-0011",
];

function scoreColor(score) {
  if (score >= 80) return "#34d399";
  if (score >= 65) return "#fbbf24";
  if (score >= 45) return "#60a5fa";
  return "#f87171";
}

function normalizeLiveRow(r) {
  return {
    ...r,
    fee: r.application_fee_status ?? r.fee,
    trv: r.cachet_travel_status ?? r.trv,
    sd: r.score_discipline ?? r.sd ?? 0,
    se: r.score_economics ?? r.se ?? 0,
    sr: r.score_readiness ?? r.sr ?? 0,
    sg: r.score_geo ?? r.sg ?? 0,
    su: r.score_urgency ?? r.su ?? 0,
  };
}

export default function SmartMatchPanel({ session }) {
  const [matches, setMatches] = useState([]);
  const [roi, setRoi] = useState([]);
  const [summary, setSummary] = useState(null);
  const [source, setSource] = useState("snapshot");
  const [generatedAt, setGeneratedAt] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const [tierFilter, setTierFilter] = useState("PRIORITY");
  const [projectFilter, setProjectFilter] = useState("ALL");
  const [q, setQ] = useState("");
  const [rejectingKey, setRejectingKey] = useState(null);
  const [rejectReason, setRejectReason] = useState("budget_no_travel");
  const [savingKey, setSavingKey] = useState(null);

  async function loadSnapshot() {
    const res = await fetch(`/smart-matches.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
    const data = await res.json();
    setMatches((data.matches || []).map(normalizeLiveRow));
    setRoi(data.asset_unlock_roi || []);
    setSummary(data.summary || null);
    setGeneratedAt(data.generated_at || null);
    setSource("snapshot");
  }

  async function loadLive() {
    setLoading(true);
    setError(null);
    try {
      if (!session) {
        await loadSnapshot();
        return;
      }
      const [mRes, rRes] = await Promise.all([
        supabase
          .from("v_debo_smart_matches")
          .select("*")
          .in("tier", ["PRIORITY", "READY", "UNLOCKABLE", "BLOCKED"])
          .order("total_score", { ascending: false }),
        supabase.from("v_debo_asset_unlock_roi").select("*"),
      ]);
      if (mRes.error) throw mRes.error;
      if (rRes.error) throw rRes.error;

      const normalized = (mRes.data || []).map(normalizeLiveRow);
      setMatches(normalized);
      setRoi(rRes.data || []);
      setSummary({
        total_pairs: normalized.length,
        priority: normalized.filter((x) => x.tier === "PRIORITY").length,
        ready: normalized.filter((x) => x.tier === "READY").length,
        unlockable: normalized.filter((x) => x.tier === "UNLOCKABLE").length,
        blocked: normalized.filter((x) => x.tier === "BLOCKED").length,
      });
      setGeneratedAt(new Date().toISOString());
      setSource("live");
    } catch (err) {
      setError(`Live Supabase indisponible (${err.message}) — fallback snapshot.`);
      try {
        await loadSnapshot();
      } catch (e2) {
        setError(String(e2.message || err.message));
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLive();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(session)]);

  async function recordFeedback(row, outcome, rejectionReason = null) {
    if (!session) {
      setToast("Connectez-vous pour enregistrer un feedback dans Supabase.");
      return;
    }
    const key = `${row.opportunity_id}__${row.project_id}`;
    setSavingKey(key);
    try {
      const { error: insErr } = await supabase.from("debo_match_feedback").insert({
        project_id: row.project_id,
        opportunity_id: row.opportunity_id,
        outcome,
        rejection_reason: rejectionReason,
        recorded_by: session.user?.email || "owner",
      });
      if (insErr) throw insErr;
      setRejectingKey(null);
      setToast(`Feedback « ${outcome} » enregistré pour ${row.project_name} × ${row.opportunity_name}.`);
      setTimeout(() => setToast(null), 3200);
      await loadLive();
    } catch (err) {
      setToast(`Erreur feedback : ${err.message}`);
    } finally {
      setSavingKey(null);
    }
  }

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return matches.filter((m) => {
      if (tierFilter !== "ALL" && m.tier !== tierFilter) return false;
      if (projectFilter !== "ALL" && m.project_id !== projectFilter) return false;
      if (query) {
        const hay = `${m.opportunity_name} ${m.project_name} ${m.project_id} ${m.pays || ""} ${m.zone || ""} ${(m.shared_disciplines || []).join(" ")} ${(m.missing_assets || []).join(" ")} ${(m.blocked_reasons || []).join(" ")}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [matches, tierFilter, projectFilter, q]);

  const counts = useMemo(() => {
    if (summary && source === "snapshot") return summary;
    return {
      total_pairs: matches.length,
      priority: matches.filter((m) => m.tier === "PRIORITY").length,
      ready: matches.filter((m) => m.tier === "READY").length,
      unlockable: matches.filter((m) => m.tier === "UNLOCKABLE").length,
      blocked: matches.filter((m) => m.tier === "BLOCKED").length,
    };
  }, [matches, summary, source]);

  return (
    <div className="stack">
      <section className="card">
        <div className="card-header-row">
          <div>
            <h2 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Sparkles size={18} style={{ color: "#fbbf24" }} />
              Smart Match Engine — Layer 1 (SQL) + Feedback Loop
            </h2>
            <p className="card-desc" style={{ margin: "4px 0 0" }}>
              Score déterministe 0–100 (Discipline /35 · Éco /25 · Préparation /20 · Zone /10 · Urgence /10) + barrières dures (R-060, R-022, R-045, line-up, genre). Source :{" "}
              <strong>{source === "live" ? "Supabase live" : "snapshot"}</strong>
              {generatedAt ? ` · ${String(generatedAt).slice(0, 16).replace("T", " ")} UTC` : ""}.
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={loadLive} disabled={loading}>
            <RefreshCw size={13} /> {loading ? "Actualisation…" : "Actualiser"}
          </button>
        </div>

        {error && (
          <div className="banner warn" style={{ marginTop: 10 }}>
            <AlertTriangle size={15} /> {error}
          </div>
        )}
        {toast && (
          <div className="banner ok" style={{ marginTop: 10 }}>
            <CheckCircle2 size={15} /> {toast}
          </div>
        )}

        <div className="stats-grid" style={{ marginTop: 14 }}>
          <div className="stat-card" onClick={() => setTierFilter("PRIORITY")} style={{ cursor: "pointer" }}>
            <div className="stat-label">Priorité (≥ 75)</div>
            <div className="stat-value" style={{ color: "#34d399" }}>{counts.priority ?? 0}</div>
            <div className="stat-sub">Pass · prêts à déposer</div>
          </div>
          <div className="stat-card" onClick={() => setTierFilter("UNLOCKABLE")} style={{ cursor: "pointer" }}>
            <div className="stat-label">À débloquer</div>
            <div className="stat-value" style={{ color: "#fbbf24" }}>{counts.unlockable ?? 0}</div>
            <div className="stat-sub">1–2 pièces manquantes</div>
          </div>
          <div className="stat-card" onClick={() => setTierFilter("READY")} style={{ cursor: "pointer" }}>
            <div className="stat-label">Prêts</div>
            <div className="stat-value" style={{ color: "#60a5fa" }}>{counts.ready ?? 0}</div>
            <div className="stat-sub">Pass · score &lt; 75</div>
          </div>
          <div className="stat-card" onClick={() => setTierFilter("BLOCKED")} style={{ cursor: "pointer" }}>
            <div className="stat-label">Bloqués (gates)</div>
            <div className="stat-value" style={{ color: "#f87171" }}>{counts.blocked ?? 0}</div>
            <div className="stat-sub">R-060 / R-022 / R-045 / genre</div>
          </div>
        </div>
      </section>

      {roi.length > 0 && (
        <section className="card">
          <h3 className="card-title" style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
            <Unlock size={16} style={{ color: "#fbbf24" }} />
            ROI Pièces Manquantes — 1 livrable débloque X appels ouverts
          </h3>
          <p className="card-desc" style={{ marginBottom: 12 }}>
            Priorise l&apos;équipe sur les livrables qui libèrent le plus de dossiers avant leur deadline.
          </p>
          <div className="grid-2" style={{ gap: 10 }}>
            {roi.map((r) => (
              <div
                key={`${r.project_id}-${r.asset_needed}`}
                style={{
                  border: "1px solid rgba(251,191,36,0.28)",
                  background: "rgba(251,191,36,0.06)",
                  borderRadius: 10,
                  padding: "10px 12px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ color: "#fde68a" }}>
                    {r.project_name} · {r.asset_needed}
                  </strong>
                  <span className="pill pill-amber">+{r.unlocked_calls} appel{r.unlocked_calls > 1 ? "s" : ""}</span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                  DL la plus proche : <strong>{r.earliest_deadline || "—"}</strong> · {(r.opportunity_names || []).slice(0, 3).join(", ")}
                  {(r.opportunity_names || []).length > 3 ? ` +${r.opportunity_names.length - 3}` : ""}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 10, alignItems: "center" }}>
          {[
            { id: "PRIORITY", label: `Priorité (${counts.priority ?? 0})` },
            { id: "UNLOCKABLE", label: `À débloquer (${counts.unlockable ?? 0})` },
            { id: "READY", label: `Prêts (${counts.ready ?? 0})` },
            { id: "BLOCKED", label: `Bloqués (${counts.blocked ?? 0})` },
            { id: "ALL", label: `Tous (${matches.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              className={`btn btn-sm ${tierFilter === t.id ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setTierFilter(t.id)}
            >
              {t.label}
            </button>
          ))}

          <div style={{ position: "relative", marginLeft: "auto", minWidth: 210 }}>
            <Search size={14} style={{ position: "absolute", left: 10, top: 10, color: "var(--text-muted)" }} />
            <input
              type="text"
              placeholder="Filtrer projet, appel, pays…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ paddingLeft: 30, width: "100%" }}
            />
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
          {["ALL", ...PROJECTS].map((pid) => (
            <button
              key={pid}
              type="button"
              className={`pill ${projectFilter === pid ? "pill-amber" : ""}`}
              style={{ cursor: "pointer", border: "1px solid rgba(255,255,255,0.12)" }}
              onClick={() => setProjectFilter(pid)}
            >
              {pid === "ALL" ? "Tous les projets (11)" : pid}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: 24, textAlign: "center", color: "var(--text-muted)" }}>
            Aucun match dans ce filtre.
          </div>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {filtered.map((m) => {
              const key = `${m.opportunity_id}__${m.project_id}`;
              const tm = TIER_META[m.tier] || { label: m.tier, cls: "" };
              const color = scoreColor(m.total_score);
              return (
                <article
                  key={key}
                  style={{
                    border: "1px solid rgba(255,255,255,0.1)",
                    background: "rgba(255,255,255,0.03)",
                    borderRadius: 12,
                    padding: "12px 14px",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                    <div style={{ flex: 1, minWidth: 240 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6, alignItems: "center" }}>
                        <span className={`pill ${tm.cls}`}>{tm.label}</span>
                        <span className="pill" style={{ fontFamily: "monospace" }}>{m.project_id} · {m.project_name}</span>
                        {m.echeance && <span className="pill">DL {m.echeance}</span>}
                        {m.co_fund_pair && (
                          <span className="pill pill-blue" style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                            <Layers size={11} /> Pair w/ {m.co_fund_pair}
                          </span>
                        )}
                      </div>
                      <h4 style={{ margin: 0, fontSize: 15 }}>
                        {m.opportunity_name}{" "}
                        <span style={{ color: "var(--text-muted)", fontWeight: 400, fontSize: 12 }}>
                          · {m.pays || m.zone}
                        </span>
                      </h4>
                      <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                        Disc <strong>{m.sd}/35</strong> · Éco <strong>{m.se}/25</strong> · Ready <strong>{m.sr}/20</strong> · Zone <strong>{m.sg}/10</strong> · Urg <strong>{m.su}/10</strong>
                        {Array.isArray(m.shared_disciplines) && m.shared_disciplines.length > 0 && (
                          <span> · Tags: {m.shared_disciplines.join(", ")}</span>
                        )}
                      </div>

                      {Array.isArray(m.missing_assets) && m.missing_assets.length > 0 && (
                        <div style={{ marginTop: 6, fontSize: 12, color: "#fde68a", display: "flex", gap: 6, alignItems: "center" }}>
                          <Lock size={13} /> Pièces manquantes : {m.missing_assets.join(" · ")}
                        </div>
                      )}
                      {Array.isArray(m.blocked_reasons) && m.blocked_reasons.length > 0 && (
                        <div style={{ marginTop: 6, fontSize: 12, color: "#fca5a5", display: "flex", gap: 6, alignItems: "center" }}>
                          <Ban size={13} /> {m.blocked_reasons.join(" | ")}
                        </div>
                      )}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 8, minWidth: 150 }}>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                        <span style={{ fontSize: 26, fontWeight: 800, color, lineHeight: 1 }}>{m.total_score}</span>
                        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>/100</span>
                      </div>
                      <div style={{ width: 130, height: 6, borderRadius: 99, background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
                        <div style={{ width: `${m.total_score}%`, height: "100%", background: color }} />
                      </div>

                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}>
                        {m.forms_slug && (
                          <a href="/forms" className="btn btn-primary btn-sm" style={{ textDecoration: "none" }}>
                            <Zap size={12} /> Formulaire
                          </a>
                        )}
                        {m.url_apply && (
                          <a href={m.url_apply} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm" style={{ textDecoration: "none" }}>
                            <ExternalLink size={12} /> Appel
                          </a>
                        )}
                      </div>

                      {session && m.tier !== "BLOCKED" && (
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={savingKey === key}
                            onClick={() => recordFeedback(m, "SHORTLISTED")}
                            title="Retenir (feedback positif)"
                          >
                            <ThumbsUp size={12} />
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm"
                            disabled={savingKey === key}
                            onClick={() => setRejectingKey(rejectingKey === key ? null : key)}
                            title="Écarter / noter un rejet (feedback loop)"
                          >
                            <ThumbsDown size={12} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {rejectingKey === key && (
                    <div style={{ marginTop: 10, paddingTop: 10, borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <select
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        style={{ minWidth: 200 }}
                      >
                        {REJECTION_REASONS.map((rr) => (
                          <option key={rr.id} value={rr.id}>{rr.label}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={savingKey === key}
                        onClick={() => recordFeedback(m, "REJECTED", rejectReason)}
                      >
                        Enregistrer le rejet
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setRejectingKey(null)}
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
