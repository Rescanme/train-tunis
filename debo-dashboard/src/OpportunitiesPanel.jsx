import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Mail,
  RefreshCw,
  Search,
  Target,
} from "lucide-react";
import { supabase } from "./lib/supabase.js";

const BUCKET_META = {
  A_QUALIFIEE: { label: "A · Qualifiée", cls: "pill-green" },
  B_A_VERIFIER: { label: "B · À vérifier", cls: "pill-amber" },
  C_BOOKING_DIRECT: { label: "C · Booking direct", cls: "pill-blue" },
  D_EXCLUE: { label: "D · Exclue", cls: "" },
};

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

function daysUntil(isoDate) {
  if (!isoDate) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  return Math.round((target.getTime() - now.getTime()) / 86_400_000);
}

export default function OpportunitiesPanel({ session, onRequireAuth, onScrapeUrl }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  // Filters
  const [q, setQ] = useState("");
  const [bucket, setBucket] = useState("ALL");
  const [zone, setZone] = useState("ALL");
  const [project, setProject] = useState("ALL");
  const [etat, setEtat] = useState("ALL");
  const [onlyEmail, setOnlyEmail] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);

  async function loadOpportunities() {
    if (!session) return;
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("debo_opportunities")
      .select(
        "id, dedupe_key, nom, organisateur, zone, pays, ville, type, edition, etat_appel, bucket, compatible_projects, echeance, echeance_tz, application_fee_status, application_fee_detail, cachet_travel_status, cachet_travel_detail, exclusion_code, exclusion_reason, contact_public, url_source, url_apply, source_primaire_consultee, soumise, notes, festival_month, typical_call_window",
      )
      .order("echeance", { ascending: true, nullsFirst: false });
    if (err) {
      setError(err.message);
    } else {
      setRows(Array.isArray(data) ? data : []);
    }
    setLoading(false);
  }

  useEffect(() => {
    if (session) loadOpportunities();
  }, [session]);

  const stats = useMemo(() => {
    const s = { total: rows.length, A: 0, B: 0, C: 0, D: 0, email: 0, open: 0 };
    for (const r of rows) {
      if (r.bucket === "A_QUALIFIEE") s.A += 1;
      else if (r.bucket === "B_A_VERIFIER") s.B += 1;
      else if (r.bucket === "C_BOOKING_DIRECT") s.C += 1;
      else if (r.bucket === "D_EXCLUE") s.D += 1;
      if (r.contact_public && r.contact_public.trim() && r.bucket !== "D_EXCLUE") s.email += 1;
      if (r.etat_appel === "OUVERT" && r.bucket !== "D_EXCLUE") s.open += 1;
    }
    return s;
  }, [rows]);

  const zones = useMemo(() => {
    const set = new Set();
    for (const r of rows) if (r.zone) set.add(r.zone);
    return Array.from(set).sort();
  }, [rows]);

  const etats = useMemo(() => {
    const set = new Set();
    for (const r of rows) if (r.etat_appel) set.add(r.etat_appel);
    return Array.from(set).sort();
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => {
      if (bucket !== "ALL" && r.bucket !== bucket) return false;
      if (zone !== "ALL" && r.zone !== zone) return false;
      if (etat !== "ALL" && r.etat_appel !== etat) return false;
      if (project !== "ALL" && !(Array.isArray(r.compatible_projects) && r.compatible_projects.includes(project))) return false;
      if (onlyEmail && !(r.contact_public && r.contact_public.trim())) return false;
      if (onlyPending && r.soumise) return false;
      if (needle) {
        const hay = `${r.nom ?? ""} ${r.organisateur ?? ""} ${r.pays ?? ""} ${r.ville ?? ""} ${r.contact_public ?? ""} ${r.notes ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [rows, q, bucket, zone, etat, project, onlyEmail, onlyPending]);

  async function toggleSoumise(row) {
    if (!session) return;
    setUpdatingId(row.id);
    const nextVal = !row.soumise;
    const { error: err } = await supabase
      .from("debo_opportunities")
      .update({ soumise: nextVal, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (!err) {
      setRows((prev) => prev.map((x) => (x.id === row.id ? { ...x, soumise: nextVal } : x)));
    } else {
      setError(err.message);
    }
    setUpdatingId(null);
  }

  function copyText(id, text) {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
  }

  if (!session) {
    return (
      <section className="card">
        <h2 className="card-title"><Target size={18} /> Opportunités DEBO</h2>
        <p className="card-desc">
          Connectez-vous avec votre compte Supabase pour consulter, filtrer et suivre les opportunités de booking et appels à projets (`public.debo_opportunities`).
        </p>
        <button className="btn btn-primary" type="button" onClick={onRequireAuth}>
          Se connecter
        </button>
      </section>
    );
  }

  return (
    <div className="stack">
      <div className="stats-grid">
        <div className="stat-card" style={{ cursor: "pointer" }} onClick={() => setBucket("ALL")}>
          <div className="stat-label">Base complète</div>
          <div className="stat-value">{stats.total}</div>
          <div className="stat-sub">{stats.open} appel(s) ouvert(s) actifs</div>
        </div>
        <div className="stat-card" style={{ cursor: "pointer" }} onClick={() => setBucket("A_QUALIFIEE")}>
          <div className="stat-label">Panier A · Qualifiées</div>
          <div className="stat-value" style={{ color: "var(--green)" }}>{stats.A}</div>
          <div className="stat-sub">0 € frais + cachet/voyage confirmés</div>
        </div>
        <div className="stat-card" style={{ cursor: "pointer" }} onClick={() => setBucket("B_A_VERIFIER")}>
          <div className="stat-label">Panier B · À vérifier</div>
          <div className="stat-value" style={{ color: "#fbbf24" }}>{stats.B}</div>
          <div className="stat-sub">Fort potentiel — page primaire à lire</div>
        </div>
        <div className="stat-card" style={{ cursor: "pointer" }} onClick={() => { setBucket("ALL"); setOnlyEmail(true); }}>
          <div className="stat-label">Avec email direct</div>
          <div className="stat-value">{stats.email}</div>
          <div className="stat-sub">Hors exclues · C direct : {stats.C} · D : {stats.D}</div>
        </div>
      </div>

      <section className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
          <div>
            <h2 className="card-title" style={{ margin: 0 }}><Target size={18} /> Opportunités DEBO ({filtered.length} / {rows.length})</h2>
            <p className="card-desc" style={{ margin: "4px 0 0" }}>
              Source live : <span className="mono">public.debo_opportunities</span> · aucune soumission externe automatique.
            </p>
          </div>
          <button className="btn btn-ghost btn-sm" type="button" onClick={loadOpportunities} disabled={loading}>
            <RefreshCw size={13} /> {loading ? "Chargement…" : "Actualiser"}
          </button>
        </div>

        <div className="stack" style={{ gap: 10 }}>
          <div className="row-actions" style={{ alignItems: "flex-end" }}>
            <div className="field" style={{ flex: 1, minWidth: 220 }}>
              <label>Rechercher</label>
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Nom, organisateur, pays, email, notes…"
              />
            </div>
            <div className="field" style={{ width: 165 }}>
              <label>Panier</label>
              <select value={bucket} onChange={(e) => setBucket(e.target.value)}>
                <option value="ALL">Tous</option>
                <option value="A_QUALIFIEE">A · Qualifiées</option>
                <option value="B_A_VERIFIER">B · À vérifier</option>
                <option value="C_BOOKING_DIRECT">C · Booking direct</option>
                <option value="D_EXCLUE">D · Exclues</option>
              </select>
            </div>
            <div className="field" style={{ width: 155 }}>
              <label>Zone</label>
              <select value={zone} onChange={(e) => setZone(e.target.value)}>
                <option value="ALL">Toutes</option>
                {zones.map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>
            </div>
            <div className="field" style={{ width: 135 }}>
              <label>Projet</label>
              <select value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="ALL">Tous</option>
                {PROJECTS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>
            <div className="field" style={{ width: 135 }}>
              <label>État</label>
              <select value={etat} onChange={(e) => setEtat(e.target.value)}>
                <option value="ALL">Tous</option>
                {etats.map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="row-actions" style={{ alignItems: "center", gap: 16 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)", cursor: "pointer" }}>
              <input type="checkbox" checked={onlyEmail} onChange={(e) => setOnlyEmail(e.target.checked)} />
              Email disponible uniquement
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)", cursor: "pointer" }}>
              <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />
              Non soumises uniquement
            </label>
            {(bucket !== "ALL" || zone !== "ALL" || project !== "ALL" || etat !== "ALL" || onlyEmail || onlyPending || q) && (
              <button
                className="btn btn-ghost btn-sm"
                type="button"
                onClick={() => {
                  setQ("");
                  setBucket("ALL");
                  setZone("ALL");
                  setProject("ALL");
                  setEtat("ALL");
                  setOnlyEmail(false);
                  setOnlyPending(false);
                }}
              >
                Réinitialiser
              </button>
            )}
          </div>
        </div>
      </section>

      {error && (
        <div className="notice notice-err">
          <AlertTriangle size={16} /> <span>{error}</span>
        </div>
      )}

      <div className="result-list">
        {loading && rows.length === 0 && (
          <section className="card">
            <span className="output-empty">Chargement de public.debo_opportunities…</span>
          </section>
        )}
        {!loading && filtered.length === 0 && (
          <section className="card">
            <span className="output-empty">
              <Search size={14} style={{ verticalAlign: "middle", marginRight: 6 }} />
              Aucune opportunité ne correspond à ces filtres.
            </span>
          </section>
        )}
        {filtered.map((r) => {
          const bm = BUCKET_META[r.bucket] || { label: r.bucket, cls: "" };
          const dLeft = daysUntil(r.echeance);
          const isUrgent = dLeft !== null && dLeft >= 0 && dLeft <= 20 && r.bucket !== "D_EXCLUE" && r.etat_appel === "OUVERT";
          return (
            <article className="card" key={r.id} style={{ padding: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, flexWrap: "wrap" }}>
                <div style={{ flex: 1, minWidth: 220 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", marginBottom: 4 }}>
                    <span className={`pill ${bm.cls}`} style={{ fontSize: 11 }}>{bm.label}</span>
                    <span className="pill" style={{ fontSize: 11 }}>{r.zone} · {r.pays}</span>
                    {r.type && <span className="pill" style={{ fontSize: 11 }}>{r.type}</span>}
                    {r.etat_appel && (
                      <span className={`pill ${r.etat_appel === "OUVERT" ? "pill-green" : ""}`} style={{ fontSize: 11 }}>
                        {r.etat_appel}
                      </span>
                    )}
                    {r.echeance && (
                      <span
                        className={`pill mono ${isUrgent ? "pill-amber" : ""}`}
                        style={{ fontSize: 11, fontWeight: isUrgent ? 700 : 500 }}
                      >
                        DL {r.echeance}{dLeft !== null && dLeft >= 0 ? ` (J-${dLeft})` : ""}
                      </span>
                    )}
                    {r.source_primaire_consultee && (
                      <span className="pill pill-green" style={{ fontSize: 10 }}>
                        <CheckCircle2 size={11} /> Page primaire
                      </span>
                    )}
                    {r.soumise && (
                      <span className="pill pill-blue" style={{ fontSize: 10 }}>Soumise ✓</span>
                    )}
                  </div>
                  <h4 style={{ margin: "2px 0", fontSize: 15 }}>
                    {r.url_source ? (
                      <a href={r.url_source} target="_blank" rel="noreferrer" style={{ color: "var(--text)", textDecoration: "none" }}>
                        {r.nom} <ExternalLink size={12} style={{ verticalAlign: "middle", opacity: 0.7 }} />
                      </a>
                    ) : (
                      r.nom
                    )}
                  </h4>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    {r.organisateur || "Organisateur non précisé"}
                    {r.ville ? ` · ${r.ville}` : ""}
                    {r.festival_month ? ` · Festival : ${r.festival_month}` : ""}
                  </div>
                </div>

                <div className="row-actions" style={{ gap: 6 }}>
                  {r.url_source && onScrapeUrl && (
                    <button
                      className="btn btn-ghost btn-sm"
                      type="button"
                      onClick={() => onScrapeUrl(r.url_source)}
                      title="Lire la page officielle en Markdown (r.jina.ai → Firecrawl)"
                    >
                      <FileText size={13} /> Lire
                    </button>
                  )}
                  {r.url_apply && (
                    <a className="btn btn-secondary btn-sm" href={r.url_apply} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>
                      Formulaire <ExternalLink size={12} />
                    </a>
                  )}
                  <button
                    className={`btn btn-sm ${r.soumise ? "btn-primary" : "btn-ghost"}`}
                    type="button"
                    disabled={updatingId === r.id}
                    onClick={() => toggleSoumise(r)}
                  >
                    {r.soumise ? "Soumise ✓" : "Marquer soumise"}
                  </button>
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 8, fontSize: 12, color: "var(--text-muted)" }}>
                <span><strong>R-060 frais :</strong> {r.application_fee_status || "INCONNU"}{r.application_fee_detail ? ` (${r.application_fee_detail})` : ""}</span>
                <span><strong>R-022 cachet/vols :</strong> {r.cachet_travel_status || "INCONNU"}{r.cachet_travel_detail ? ` (${r.cachet_travel_detail})` : ""}</span>
              </div>

              {r.exclusion_code && (
                <div style={{ marginTop: 6, fontSize: 12, color: "#fca5a5" }}>
                  <strong>Exclusion {r.exclusion_code} :</strong> {r.exclusion_reason}
                </div>
              )}

              {r.contact_public && (
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, flexWrap: "wrap", fontSize: 12 }}>
                  <Mail size={13} style={{ color: "#93c5fd" }} />
                  <span className="mono" style={{ color: "#bfdbfe" }}>{r.contact_public}</span>
                  <button
                    className="btn btn-ghost btn-sm"
                    type="button"
                    style={{ padding: "2px 8px", fontSize: 11 }}
                    onClick={() => copyText(r.id, r.contact_public)}
                  >
                    <Copy size={11} /> {copiedId === r.id ? "Copié !" : "Copier"}
                  </button>
                  <a
                    className="btn btn-ghost btn-sm"
                    href={`mailto:${r.contact_public.split(",")[0].trim()}`}
                    style={{ padding: "2px 8px", fontSize: 11, textDecoration: "none" }}
                  >
                    Ouvrir mail
                  </a>
                </div>
              )}

              {r.notes && (
                <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--text-muted)" }}>{r.notes}</p>
              )}

              {Array.isArray(r.compatible_projects) && r.compatible_projects.length > 0 && (
                <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 8 }}>
                  {r.compatible_projects.map((p) => (
                    <span className="pill mono" key={p} style={{ fontSize: 10, padding: "2px 6px" }}>{p}</span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
