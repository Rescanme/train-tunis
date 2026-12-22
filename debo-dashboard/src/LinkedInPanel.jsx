import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  List,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { callEdgeFunction } from "./lib/supabase.js";

const BUFFER_MODES = [
  { value: "draft", label: "Brouillon Buffer (recommandé — rien n’est publié)" },
  { value: "addToQueue", label: "Ajouter à la file d’attente Buffer" },
  { value: "shareNext", label: "En tête de file Buffer" },
  { value: "customScheduled", label: "Programmer (date/heure UTC)" },
  { value: "shareNow", label: "Publier maintenant" },
];

export default function LinkedInPanel({ session, onRequireAuth }) {
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusData, setStatusData] = useState(null);
  const [statusErr, setStatusErr] = useState(null);

  const [channelsBusy, setChannelsBusy] = useState(false);
  const [orgs, setOrgs] = useState(null);
  const [channelsErr, setChannelsErr] = useState(null);

  const [channelId, setChannelId] = useState("");
  const [topic, setTopic] = useState(
    "Préparation de la saison festivals 2027 pour DEBO Booking et les artistes tunisiens",
  );
  const [draftBusy, setDraftBusy] = useState(false);
  const [postText, setPostText] = useState("");
  const [sendMode, setSendMode] = useState("draft");
  const [dueAtLocal, setDueAtLocal] = useState("");
  const [ownerGo, setOwnerGo] = useState(false);

  const [publishBusy, setPublishBusy] = useState(false);
  const [publishResult, setPublishResult] = useState(null);
  const [publishErr, setPublishErr] = useState(null);

  async function invokeJson(fnName, payload) {
    const { ok, status, data } = await callEdgeFunction(
      fnName,
      payload,
      session.access_token,
    );
    if (!ok) {
      const detail = data?.detail || data?.error || data?.raw || `HTTP ${status}`;
      throw new Error(`HTTP ${status} · ${detail}`);
    }
    return data;
  }

  async function handleCheckStatus() {
    if (!session) return onRequireAuth();
    setStatusBusy(true);
    setStatusErr(null);
    try {
      const data = await invokeJson("linkedin-publish", { action: "status" });
      setStatusData(data);
    } catch (err) {
      setStatusErr(err.message);
    } finally {
      setStatusBusy(false);
    }
  }

  async function handleListChannels() {
    if (!session) return onRequireAuth();
    setChannelsBusy(true);
    setChannelsErr(null);
    try {
      const data = await invokeJson("linkedin-publish", { action: "list_channels" });
      const list = Array.isArray(data?.organizations) ? data.organizations : [];
      setOrgs(list);
      // Auto-select the first LinkedIn channel if none selected yet
      if (!channelId) {
        for (const o of list) {
          const li = (o.channels || []).find((c) =>
            String(c.service || "").toLowerCase().includes("linkedin"),
          );
          if (li?.id) {
            setChannelId(li.id);
            break;
          }
        }
      }
    } catch (err) {
      setChannelsErr(err.message);
    } finally {
      setChannelsBusy(false);
    }
  }

  async function handleGenerateDraft() {
    if (!session) return onRequireAuth();
    if (!topic.trim()) return;
    setDraftBusy(true);
    setPublishErr(null);
    try {
      const data = await invokeJson("openrouter-proxy", {
        role: "linkedin_social",
        messages: [
          {
            role: "user",
            content: `Rédige un seul post LinkedIn B2B prêt à publier (1 200 à 1 600 caractères, hook dans les 2 premières lignes, 3-5 hashtags en fin de post, aucun lien dans le corps, ton humain sans AI-slop) sur ce sujet : ${topic.trim()}. Donne UNIQUEMENT le texte du post, sans titre ni commentaire autour.`,
          },
        ],
      });
      const txt = data?.choices?.[0]?.message?.content || "";
      if (txt) setPostText(txt.trim());
    } catch (err) {
      setPublishErr(err.message);
    } finally {
      setDraftBusy(false);
    }
  }

  async function handlePublish(dryRun) {
    if (!session) return onRequireAuth();
    setPublishBusy(true);
    setPublishErr(null);
    setPublishResult(null);
    try {
      const saveToDraft = sendMode === "draft";
      const mode = saveToDraft ? "addToQueue" : sendMode;
      const body = {
        action: "publish",
        provider: "buffer",
        text: postText.trim(),
        channel_id: channelId.trim() || undefined,
        save_to_draft: saveToDraft,
        mode,
        dry_run: dryRun,
        owner_go: !dryRun && ownerGo ? true : undefined,
      };
      if (mode === "customScheduled" && dueAtLocal) {
        body.due_at = new Date(dueAtLocal).toISOString();
      }
      const data = await invokeJson("linkedin-publish", body);
      setPublishResult(data);
    } catch (err) {
      setPublishErr(err.message);
    } finally {
      setPublishBusy(false);
    }
  }

  const charCount = postText.length;
  const overLimit = charCount > 3000;

  return (
    <div className="grid-2">
      <section className="card">
        <h2 className="card-title">
          <List size={18} /> Connexion LinkedIn / Buffer
        </h2>
        <p className="card-desc">
          Passe par l’Edge Function <span className="mono">linkedin-publish</span> (v3) avec ton secret{" "}
          <span className="mono">Buffer_api_key</span> (0 €).
        </p>

        <div className="row-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
          <button
            className="btn btn-secondary btn-sm"
            onClick={handleCheckStatus}
            disabled={statusBusy}
            type="button"
          >
            <RefreshCw size={14} /> {statusBusy ? "Vérification..." : "Vérifier la connexion"}
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={handleListChannels}
            disabled={channelsBusy}
            type="button"
          >
            <List size={14} /> {channelsBusy ? "Chargement..." : "Lister mes canaux Buffer"}
          </button>
        </div>

        {statusErr && (
          <div className="notice notice-err" style={{ marginBottom: 10 }}>
            <AlertTriangle size={16} /> <span>{statusErr}</span>
          </div>
        )}

        {statusData && (
          <div className="notice notice-ok" style={{ marginBottom: 12 }}>
            <CheckCircle2 size={16} />
            <span>
              <strong>Buffer :</strong> {statusData.buffer_configured ? "clé détectée" : "clé absente"} ·{" "}
              <strong>API LinkedIn directe :</strong>{" "}
              {statusData.linkedin_direct_configured ? "token détecté" : "non configuré"} ·{" "}
              <span className="mono">dry_run={String(statusData.r001_dry_run_default)}</span>
            </span>
          </div>
        )}

        {channelsErr && (
          <div className="notice notice-err" style={{ marginBottom: 10 }}>
            <AlertTriangle size={16} /> <span>{channelsErr}</span>
          </div>
        )}

        {orgs && (
          <div className="stack" style={{ gap: 10, marginBottom: 14 }}>
            {orgs.length === 0 && (
              <div className="notice notice-warn">
                <AlertTriangle size={16} />
                <span>Aucune organisation Buffer retournée par cette clé.</span>
              </div>
            )}
            {orgs.map((o) => (
              <div key={o.organization_id} className="notice" style={{ display: "block" }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>
                  {o.organization_name || "Organisation Buffer"}{" "}
                  <span className="mono" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    ({o.organization_id})
                  </span>
                </div>
                {(o.channels || []).length === 0 ? (
                  <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
                    Aucun canal connecté sur cette organisation.
                  </div>
                ) : (
                  <div className="stack" style={{ gap: 6 }}>
                    {(o.channels || []).map((c) => {
                      const active = channelId === c.id;
                      return (
                        <div
                          key={c.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                            padding: "8px 10px",
                            borderRadius: 8,
                            border: active ? "1px solid #f59e0b" : "1px solid rgba(255,255,255,0.1)",
                            background: active ? "rgba(245,158,11,0.12)" : "rgba(255,255,255,0.03)",
                          }}
                        >
                          <div>
                            <div style={{ fontSize: 14, fontWeight: 600 }}>
                              {c.displayName || c.name}
                            </div>
                            <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                              {c.service} · {c.id}
                            </div>
                          </div>
                          <button
                            className={`btn btn-sm ${active ? "btn-primary" : "btn-ghost"}`}
                            onClick={() => setChannelId(c.id)}
                            type="button"
                          >
                            {active ? "Sélectionné" : "Choisir"}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="field">
          <label>Channel ID Buffer sélectionné</label>
          <input
            type="text"
            className="mono"
            placeholder="Clique sur « Lister mes canaux Buffer » ou colle l'ID"
            value={channelId}
            onChange={(e) => setChannelId(e.target.value)}
          />
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">
          <Send size={18} /> Composer & Publier (R-001)
        </h2>
        <p className="card-desc">
          Par défaut rien ne part sans <strong>GO propriétaire</strong>. Chaque envoi réel est journalisé dans{" "}
          <span className="mono">public.debo_publications</span>.
        </p>

        <div className="stack">
          <div className="field">
            <label>Sujet rapide pour générer un brouillon IA (`linkedin_social`, 0 €)</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                style={{ flex: 1 }}
              />
              <button
                className="btn btn-secondary btn-sm"
                onClick={handleGenerateDraft}
                disabled={draftBusy}
                type="button"
              >
                <Sparkles size={14} /> {draftBusy ? "..." : "Générer"}
              </button>
            </div>
          </div>

          <div className="field">
            <label style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Texte du post LinkedIn</span>
              <span className="mono" style={{ color: overLimit ? "#f87171" : "var(--text-muted)" }}>
                {charCount} / 3000
              </span>
            </label>
            <textarea
              rows={8}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder="Colle ou génère ton post LinkedIn ici..."
            />
          </div>

          <div className="field">
            <label>Mode d’envoi Buffer</label>
            <select value={sendMode} onChange={(e) => setSendMode(e.target.value)}>
              {BUFFER_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {sendMode === "customScheduled" && (
            <div className="field">
              <label>Date / heure de publication</label>
              <input
                type="datetime-local"
                value={dueAtLocal}
                onChange={(e) => setDueAtLocal(e.target.value)}
              />
            </div>
          )}

          <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
            <input
              type="checkbox"
              checked={ownerGo}
              onChange={(e) => setOwnerGo(e.target.checked)}
            />
            <ShieldCheck size={15} />
            <span>
              <strong>GO propriétaire (R-001) :</strong> j’autorise l’envoi vers Buffer / LinkedIn.
            </span>
          </label>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              className="btn btn-secondary"
              disabled={publishBusy || !postText.trim() || overLimit}
              onClick={() => handlePublish(true)}
              type="button"
            >
              Tester (dry run)
            </button>
            <button
              className="btn btn-primary"
              disabled={
                publishBusy ||
                !postText.trim() ||
                overLimit ||
                !ownerGo ||
                !channelId.trim() ||
                (sendMode === "customScheduled" && !dueAtLocal)
              }
              onClick={() => handlePublish(false)}
              type="button"
            >
              <Send size={14} />{" "}
              {publishBusy
                ? "Envoi..."
                : sendMode === "draft"
                  ? "Envoyer en brouillon Buffer"
                  : "Envoyer vers Buffer"}
            </button>
          </div>

          {publishErr && (
            <div className="notice notice-err">
              <AlertTriangle size={16} /> <span>{publishErr}</span>
            </div>
          )}

          {publishResult && (
            <div className="notice notice-ok" style={{ display: "block" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                <CheckCircle2 size={16} />
                <strong>
                  {publishResult.dry_run
                    ? "Test dry-run OK (aucun post envoyé)"
                    : publishResult.save_to_draft
                      ? "Brouillon enregistré dans Buffer !"
                      : "Post envoyé vers Buffer !"}
                </strong>
              </div>
              <pre
                className="mono"
                style={{ fontSize: 11, margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}
              >
                {JSON.stringify(publishResult, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
