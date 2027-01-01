// Supabase Edge Function: openrouter-proxy (v26 — ZERO-DEPENDENCY, ES256-safe auth, FREE-ONLY 6-PROVIDER FAILOVER, DEBO SKILLS + LIVE BRAIN, MAX_CONTEXT_CHARS=8000)
// No external imports (fixes Supabase BOOT_ERROR completely).
// Validates user JWT directly via GoTrue GET /auth/v1/user.
// Automatically injects:
//   1) Compact enabled skills from public.debo_agent_skills (capped for fast :free inference).
//   2) Live DEBO context brief from public.v_debo_context_brief (12 verified projects, active owner decisions,
//      upcoming deadlines, bucket counts, and drift alerts) — disable via payload.use_live_context=false or use_skills=false.
// Role priority: 'recherche' tries Gemini (3.8-flash -> 3.6-flash -> 3.5-flash-lite) FIRST, then NVIDIA NIM -> OpenRouter -> Groq -> Cloudflare Workers AI -> Mistral.
// Optional payload.provider ("openrouter" | "groq" | "gemini" | "mistral" | "nvidia" | "cloudflare") to test/pin one free provider.
// Default free failover: OpenRouter (role :free) -> OpenRouter (openrouter/free) -> NVIDIA NIM (x2) -> Groq (x2) -> Gemini (x3) -> Cloudflare Workers AI -> Mistral.

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const NVIDIA_URL = "https://integrate.api.nvidia.com/v1/chat/completions";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const MISTRAL_URL = "https://api.mistral.ai/v1/chat/completions";

const FREE_ROUTER = "openrouter/free";
const NVIDIA_FREE_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";
const NVIDIA_FREE_FALLBACK_MODEL = "nvidia/nemotron-3-ultra-550b-a55b";
const GROQ_FREE_MODEL = "openai/gpt-oss-120b";
const GROQ_FREE_FALLBACK_MODEL = "qwen/qwen3.8-27b";
const GEMINI_FREE_MODEL = "gemini-3.8-flash";
const GEMINI_FREE_MID_MODEL = "gemini-3.6-flash";
const GEMINI_FREE_FALLBACK_MODEL = "gemini-3.5-flash-lite";
const CF_TEXT_FREE_MODEL = "@cf/openai/gpt-oss-120b";
const MISTRAL_FREE_MODEL = "mistral-small-latest";

const GEMINI_FIRST_ROLES = new Set(["recherche"]);
const SKIP_LIVE_CONTEXT_ROLES = new Set(["graphisme"]);

const MAX_MESSAGES = 50;
const MAX_TOKENS_CAP = 4096;
const DEFAULT_MAX_TOKENS = 1024;
const REQUEST_TIMEOUT_MS = 25_000;
const CONTEXT_TIMEOUT_MS = 3_000;
const MAX_SKILLS_DEFAULT = 2;
const MAX_SKILLS_EXPLICIT = 3;
const MAX_SKILLS_CHARS = 2600;
const MAX_CONTEXT_CHARS = 8000;
const ALLOWED_ROLES = new Set(["system", "user", "assistant"]);
const ALLOWED_PROVIDERS = new Set(["openrouter", "nvidia", "groq", "gemini", "cloudflare", "mistral"]);

function readEnvAny(names: string[]): string | undefined {
  for (const n of names) {
    const v = Deno.env.get(n)?.trim();
    if (v) return v;
  }
  return undefined;
}

function isFreeOpenRouterModel(modelId: string): boolean {
  const m = modelId.trim();
  return m === FREE_ROUTER || m.endsWith(":free");
}

function shouldFailover(status: number): boolean {
  return (
    status === 400 ||
    status === 401 ||
    status === 402 ||
    status === 403 ||
    status === 404 ||
    status === 408 ||
    status === 410 ||
    status === 429 ||
    (status >= 500 && status <= 599)
  );
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") ?? "";
  const allowedList = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (allowedList.length > 0) {
    headers["Vary"] = "Origin";
    if (origin && allowedList.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  } else {
    headers["Access-Control-Allow-Origin"] = "*";
  }
  return headers;
}

function jsonResponse(body: Record<string, unknown>, status: number, extraHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
  });
}

async function requireAuth(req: Request): Promise<{ ok: true; userId: string; jwt: string } | { ok: false; status: number; detail: string }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1].trim()) {
    return { ok: false, status: 401, detail: "Session manquante. Veuillez vous connecter." };
  }
  const jwt = match[1].trim();
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) {
    return { ok: false, status: 500, detail: "Configuration SUPABASE_URL/SUPABASE_ANON_KEY absente." };
  }
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      method: "GET",
      headers: { Authorization: `Bearer ${jwt}`, apikey: anonKey },
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return { ok: false, status: 401, detail: `Jeton invalide ou expiré (HTTP ${res.status}). ${txt.slice(0, 120)}` };
    }
    const user = (await res.json()) as { id?: string };
    if (!user?.id) return { ok: false, status: 401, detail: "Utilisateur introuvable." };
    return { ok: true, userId: user.id, jwt };
  } catch (err) {
    return { ok: false, status: 401, detail: err instanceof Error ? err.message : "Échec de vérification de la session." };
  }
}

interface RoleConfig {
  role_id: string;
  model_id: string;
  fallback_model_id: string;
  max_tokens: number;
  temperature: number;
  enabled: boolean;
}

interface SkillRow {
  skill_id: string;
  instructions: string;
}

interface ContextBriefProject {
  project_id?: string;
  name?: string;
  discipline?: string;
  stage?: number | null;
  travel?: number | null;
  hard_constraints?: string[];
  open_gaps?: string[];
  verified_links?: Record<string, string>;
}

interface ContextBriefDecision {
  date?: string;
  category?: string;
  rule_code?: string | null;
  scope?: string;
  summary?: string;
}

interface ContextBriefOpp {
  nom?: string;
  bucket?: string;
  echeance?: string;
  compatible_projects?: string[];
  source_primaire_consultee?: boolean;
}

interface ContextBriefDrift {
  nom?: string;
  bucket?: string;
  note?: string;
}

interface ContextBriefRow {
  generated_at?: string;
  active_projects_count?: number;
  projects?: ContextBriefProject[] | null;
  active_decisions?: ContextBriefDecision[] | null;
  opportunity_bucket_counts?: Record<string, number> | null;
  upcoming_opportunities?: ContextBriefOpp[] | null;
  drift_alerts?: ContextBriefDrift[] | null;
}

interface LiveContextResult {
  text: string;
  injected: boolean;
  projectsLoaded: number;
  decisionsLoaded: number;
  driftAlertsCount: number;
}

interface ProviderAttempt {
  provider: string;
  model: string;
  status: number | string;
  detail?: string;
}

type ProviderGroup = "openrouter" | "nvidia" | "groq" | "gemini" | "cloudflare" | "mistral";

interface ProviderSpec {
  name: string;
  group: ProviderGroup;
  url: string;
  apiKey: string;
  model: string;
  extraHeaders?: Record<string, string>;
}

function restHeaders(userJwt: string): Record<string, string> | null {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (serviceKey) return { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  if (anonKey) return { apikey: anonKey, Authorization: `Bearer ${userJwt}` };
  return null;
}

async function loadRoleConfig(roleId: string, userJwt: string): Promise<RoleConfig | null> {
  const url = Deno.env.get("SUPABASE_URL");
  const headers = restHeaders(userJwt);
  if (!url || !headers) return null;

  const restUrl = `${url}/rest/v1/debo_ai_role_models?role_id=eq.${encodeURIComponent(roleId)}&select=role_id,model_id,fallback_model_id,max_tokens,temperature,enabled&limit=1`;
  const res = await fetch(restUrl, { method: "GET", headers });
  if (!res.ok) return null;
  const rows = (await res.json().catch(() => [])) as RoleConfig[];
  return Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
}

async function loadSkills(
  resolvedRole: string | null,
  explicitSkills: string[] | null,
  userJwt: string,
): Promise<SkillRow[]> {
  const url = Deno.env.get("SUPABASE_URL");
  const headers = restHeaders(userJwt);
  if (!url || !headers) return [];

  let restUrl = "";
  let cap = MAX_SKILLS_DEFAULT;

  if (explicitSkills && explicitSkills.length > 0) {
    const clean = explicitSkills
      .map((s) => s.trim())
      .filter((s) => /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(s))
      .slice(0, MAX_SKILLS_EXPLICIT);
    if (clean.length === 0) return [];
    cap = clean.length;
    restUrl = `${url}/rest/v1/debo_agent_skills?enabled=eq.true&skill_id=in.(${clean.map(encodeURIComponent).join(",")})&select=skill_id,instructions&limit=${cap}`;
  } else if (resolvedRole) {
    const encodedArr = encodeURIComponent(`{${resolvedRole}}`);
    restUrl = `${url}/rest/v1/debo_agent_skills?enabled=eq.true&is_default_for_roles=cs.${encodedArr}&select=skill_id,instructions&order=skill_id.asc&limit=${cap}`;
  } else {
    return [];
  }

  try {
    const res = await fetch(restUrl, { method: "GET", headers });
    if (!res.ok) return [];
    const rows = (await res.json().catch(() => [])) as SkillRow[];
    if (!Array.isArray(rows)) return [];
    const kept: SkillRow[] = [];
    let total = 0;
    for (const r of rows) {
      if (!r?.skill_id || !r?.instructions) continue;
      if (kept.length >= cap) break;
      const instr = String(r.instructions).trim();
      if (!instr) continue;
      if (total + instr.length > MAX_SKILLS_CHARS && kept.length > 0) break;
      kept.push({ skill_id: r.skill_id, instructions: instr.slice(0, MAX_SKILLS_CHARS) });
      total += instr.length;
    }
    return kept;
  } catch {
    return [];
  }
}

function formatContextBrief(row: ContextBriefRow): LiveContextResult {
  const projects = Array.isArray(row.projects) ? row.projects : [];
  const decisions = Array.isArray(row.active_decisions) ? row.active_decisions : [];
  const upcoming = Array.isArray(row.upcoming_opportunities) ? row.upcoming_opportunities : [];
  const drifts = Array.isArray(row.drift_alerts) ? row.drift_alerts : [];
  const buckets = row.opportunity_bucket_counts ?? {};

  const lines: string[] = [];
  lines.push("LIVE DEBO CONTEXT BRIEF (Supabase v_debo_context_brief — authoritative ground truth):");
  lines.push(`Projects: ${projects.length} active | Opportunities: A=${buckets.A_QUALIFIEE ?? 0}, B=${buckets.B_A_VERIFIER ?? 0}, C=${buckets.C_BOOKING_DIRECT ?? 0}, D=${buckets.D_EXCLUE ?? 0}`);

  if (drifts.length > 0) {
    lines.push("DRIFT ALERTS:");
    for (const a of drifts.slice(0, 3)) {
      lines.push(`- ${a.nom ?? "?"} (${a.bucket ?? "?"}): ${a.note ?? ""}`);
    }
  }

  if (projects.length > 0) {
    lines.push("ROSTER (always scan ALL 11 projects DEBO-0001..DEBO-0011 + DEBO-0000 when relevant):");
    for (const p of projects) {
      const size = (p.stage != null || p.travel != null) ? ` [stage:${p.stage ?? "?"}/travel:${p.travel ?? "?"}]` : "";
      const rules = Array.isArray(p.hard_constraints) && p.hard_constraints.length > 0
        ? ` | rules: ${p.hard_constraints.slice(0, 2).join("; ").slice(0, 150)}`
        : "";
      const gap = Array.isArray(p.open_gaps) && p.open_gaps.length > 0
        ? ` | gap: ${p.open_gaps[0].slice(0, 75)}`
        : "";
      lines.push(`- ${p.project_id} ${p.name} (${p.discipline})${size}${rules}${gap}`);
    }
  }

  if (decisions.length > 0) {
    lines.push("LATEST OWNER DECISIONS:");
    for (const d of decisions.slice(0, 10)) {
      const tag = d.rule_code ? `${d.rule_code} ` : "";
      lines.push(`- [${d.date ?? ""} ${tag}${d.scope ?? "global"}] ${(d.summary ?? "").slice(0, 130)}`);
    }
  }

  if (upcoming.length > 0) {
    lines.push("UPCOMING OPEN CALLS (non-submitted):");
    for (const o of upcoming.slice(0, 8)) {
      const src = o.source_primaire_consultee ? "primary-OK" : "unverified";
      lines.push(`- ${o.echeance ?? "?"} | ${o.nom ?? "?"} (${o.bucket ?? "?"}, ${src})`);
    }
  }

  const text = lines.join("\n").slice(0, MAX_CONTEXT_CHARS);
  return {
    text,
    injected: text.length > 0,
    projectsLoaded: projects.length,
    decisionsLoaded: decisions.length,
    driftAlertsCount: drifts.length,
  };
}

async function loadLiveContextBrief(userJwt: string): Promise<LiveContextResult> {
  const empty: LiveContextResult = { text: "", injected: false, projectsLoaded: 0, decisionsLoaded: 0, driftAlertsCount: 0 };
  const url = Deno.env.get("SUPABASE_URL");
  const headers = restHeaders(userJwt);
  if (!url || !headers) return empty;

  const restUrl = `${url}/rest/v1/v_debo_context_brief?select=generated_at,active_projects_count,projects,active_decisions,opportunity_bucket_counts,upcoming_opportunities,drift_alerts&limit=1`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONTEXT_TIMEOUT_MS);
  try {
    const res = await fetch(restUrl, { method: "GET", headers, signal: controller.signal });
    if (!res.ok) return empty;
    const rows = (await res.json().catch(() => [])) as ContextBriefRow[];
    if (!Array.isArray(rows) || rows.length === 0) return empty;
    return formatContextBrief(rows[0]);
  } catch {
    return empty;
  } finally {
    clearTimeout(timer);
  }
}

function buildProviderList(
  selectedOpenRouterModel: string,
  fallbackOpenRouterModel: string,
  hasExplicitModel: boolean,
  pinnedProvider: ProviderGroup | null,
  resolvedRole: string | null,
): ProviderSpec[] {
  const list: ProviderSpec[] = [];
  const seen = new Set<string>();
  const push = (spec: ProviderSpec) => {
    const key = `${spec.group}:${spec.model}`;
    if (!spec.apiKey || seen.has(key)) return;
    seen.add(key);
    list.push(spec);
  };

  const openRouterKey = readEnvAny(["OPENROUTER_API_KEY"]) ?? "";
  if (openRouterKey) {
    const orHeaders = { "HTTP-Referer": "https://debo-dashboard.vercel.app", "X-Title": "DEBO JumpOff Dashboard" };
    if (isFreeOpenRouterModel(selectedOpenRouterModel)) {
      push({ name: "openrouter", group: "openrouter", url: OPENROUTER_URL, apiKey: openRouterKey, model: selectedOpenRouterModel, extraHeaders: orHeaders });
    }
    if (!hasExplicitModel && isFreeOpenRouterModel(fallbackOpenRouterModel)) {
      push({ name: "openrouter-fallback", group: "openrouter", url: OPENROUTER_URL, apiKey: openRouterKey, model: fallbackOpenRouterModel, extraHeaders: orHeaders });
    }
    push({ name: "openrouter-router", group: "openrouter", url: OPENROUTER_URL, apiKey: openRouterKey, model: FREE_ROUTER, extraHeaders: orHeaders });
  }

  const nvidiaKey = readEnvAny(["Nvidia_Api_Key", "NVIDIA_API_KEY"]) ?? "";
  if (nvidiaKey) {
    push({ name: "nvidia", group: "nvidia", url: NVIDIA_URL, apiKey: nvidiaKey, model: NVIDIA_FREE_MODEL });
    push({ name: "nvidia-fallback", group: "nvidia", url: NVIDIA_URL, apiKey: nvidiaKey, model: NVIDIA_FREE_FALLBACK_MODEL });
  }

  const groqKey = readEnvAny(["GROQ_API_KEY", "Groq_Api_Key"]) ?? "";
  if (groqKey) {
    push({ name: "groq", group: "groq", url: GROQ_URL, apiKey: groqKey, model: GROQ_FREE_MODEL });
    push({ name: "groq-fallback", group: "groq", url: GROQ_URL, apiKey: groqKey, model: GROQ_FREE_FALLBACK_MODEL });
  }

  const geminiKey = readEnvAny(["Gemini_api_key", "GEMINI_API_KEY"]) ?? "";
  if (geminiKey) {
    push({ name: "gemini", group: "gemini", url: GEMINI_URL, apiKey: geminiKey, model: GEMINI_FREE_MODEL });
    push({ name: "gemini-mid", group: "gemini", url: GEMINI_URL, apiKey: geminiKey, model: GEMINI_FREE_MID_MODEL });
    push({ name: "gemini-fallback", group: "gemini", url: GEMINI_URL, apiKey: geminiKey, model: GEMINI_FREE_FALLBACK_MODEL });
  }

  const cfKey = readEnvAny(["cloudflare_API_KEY", "CLOUDFLARE_API_KEY"]) ?? "";
  const cfAccountId = readEnvAny(["CLOUDFLARE_ACCOUNT_ID", "cloudflare_account_id"]) ?? "";
  if (cfKey && cfAccountId) {
    push({
      name: "cloudflare",
      group: "cloudflare",
      url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAccountId)}/ai/v1/chat/completions`,
      apiKey: cfKey,
      model: CF_TEXT_FREE_MODEL,
    });
  }

  const mistralKey = readEnvAny(["Mistral_API_KEY", "MISTRAL_API_KEY"]) ?? "";
  if (mistralKey) {
    push({ name: "mistral", group: "mistral", url: MISTRAL_URL, apiKey: mistralKey, model: MISTRAL_FREE_MODEL });
  }

  if (pinnedProvider) {
    return list.filter((p) => p.group === pinnedProvider);
  }

  if (resolvedRole && GEMINI_FIRST_ROLES.has(resolvedRole)) {
    return [
      ...list.filter((p) => p.group === "gemini"),
      ...list.filter((p) => p.group === "nvidia"),
      ...list.filter((p) => p.group !== "gemini" && p.group !== "nvidia"),
    ];
  }

  return list;
}

function extractMessageText(data: Record<string, unknown>): string {
  const choices = Array.isArray(data.choices) ? data.choices : [];
  const first = choices[0] as Record<string, unknown> | undefined;
  const msg = (first?.message ?? {}) as Record<string, unknown>;
  if (typeof msg.content === "string" && msg.content.trim().length > 0) return msg.content;
  if (typeof msg.reasoning === "string" && msg.reasoning.trim().length > 0) return msg.reasoning;
  if (typeof msg.reasoning_content === "string" && msg.reasoning_content.trim().length > 0) return msg.reasoning_content;
  return "";
}

Deno.serve(async (req: Request): Promise<Response> => {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed", detail: "Utiliser POST." }, 405, cors);

  const auth = await requireAuth(req);
  if (!auth.ok) return jsonResponse({ error: "unauthorized", detail: auth.detail }, auth.status, cors);

  let payload: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid_object");
    payload = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "invalid_json", detail: "Corps JSON invalide." }, 400, cors);
  }

  const rawMessages = payload.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length === 0 || rawMessages.length > MAX_MESSAGES) {
    return jsonResponse({ error: "invalid_messages", detail: `'messages' doit être un tableau de 1 à ${MAX_MESSAGES} éléments.` }, 400, cors);
  }

  const messages: Array<{ role: string; content: string }> = [];
  for (const m of rawMessages) {
    if (!m || typeof m !== "object" || Array.isArray(m)) {
      return jsonResponse({ error: "invalid_message_item", detail: "Chaque message doit être un objet." }, 400, cors);
    }
    const role = (m as Record<string, unknown>).role;
    const content = (m as Record<string, unknown>).content;
    if (typeof role !== "string" || !ALLOWED_ROLES.has(role) || typeof content !== "string" || content.length === 0) {
      return jsonResponse({ error: "invalid_message_fields", detail: "Chaque message exige role (system|user|assistant) et content (texte non vide)." }, 400, cors);
    }
    messages.push({ role, content });
  }

  let selectedOpenRouterModel = FREE_ROUTER;
  let fallbackOpenRouterModel = FREE_ROUTER;
  let maxTokens = DEFAULT_MAX_TOKENS;
  let temperature: number | undefined = undefined;
  let resolvedRole: string | null = null;
  let hasExplicitModel = false;

  if (typeof payload.role === "string" && payload.role.trim().length > 0) {
    const roleId = payload.role.trim();
    const cfg = await loadRoleConfig(roleId, auth.jwt);
    if (!cfg) return jsonResponse({ error: "unknown_role", detail: `Rôle DEBO inconnu : ${roleId}` }, 404, cors);
    if (!cfg.enabled) return jsonResponse({ error: "role_disabled", detail: `Rôle désactivé : ${roleId}` }, 403, cors);
    resolvedRole = cfg.role_id;
    selectedOpenRouterModel = cfg.model_id;
    fallbackOpenRouterModel = cfg.fallback_model_id || FREE_ROUTER;
    maxTokens = Math.min(Math.max(Number(cfg.max_tokens) || DEFAULT_MAX_TOKENS, 1), MAX_TOKENS_CAP);
    if (Number.isFinite(Number(cfg.temperature))) temperature = Math.min(Math.max(Number(cfg.temperature), 0), 2);
  }

  if (payload.max_tokens !== undefined && Number.isFinite(Number(payload.max_tokens))) {
    maxTokens = Math.min(Math.max(Math.floor(Number(payload.max_tokens)), 1), MAX_TOKENS_CAP);
  }

  let pinnedProvider: ProviderGroup | null = null;
  if (typeof payload.provider === "string" && payload.provider.trim().length > 0) {
    const cand = payload.provider.trim().toLowerCase();
    if (!ALLOWED_PROVIDERS.has(cand)) {
      return jsonResponse({ error: "invalid_provider", detail: `Fournisseur inconnu : ${cand}` }, 400, cors);
    }
    pinnedProvider = cand as ProviderGroup;
  }

  const useSkills = payload.use_skills !== false;
  const explicitSkills: string[] | null = Array.isArray(payload.skills)
    ? payload.skills.filter((s): s is string => typeof s === "string")
    : null;
  const wantLiveContext =
    payload.use_live_context !== false &&
    useSkills &&
    !(resolvedRole && SKIP_LIVE_CONTEXT_ROLES.has(resolvedRole));

  const [activeSkills, liveContext] = await Promise.all([
    useSkills && !(explicitSkills && explicitSkills.length === 0)
      ? loadSkills(resolvedRole, explicitSkills, auth.jwt)
      : Promise.resolve([] as SkillRow[]),
    wantLiveContext
      ? loadLiveContextBrief(auth.jwt)
      : Promise.resolve({ text: "", injected: false, projectsLoaded: 0, decisionsLoaded: 0, driftAlertsCount: 0 } as LiveContextResult),
  ]);

  const skillsUsed = activeSkills.map((s) => s.skill_id);
  const systemParts: string[] = [];
  if (liveContext.injected) {
    systemParts.push(liveContext.text);
  }
  if (activeSkills.length > 0) {
    systemParts.push(
      "Active DEBO skill guidance (follow strictly; owner instructions and DEBO rules R-001/R-038/R-040/R-056 always prevail):\n" +
      activeSkills.map((s) => `[${s.skill_id}]\n${s.instructions}`).join("\n\n"),
    );
  }
  if (systemParts.length > 0) {
    const prefix = systemParts.join("\n\n");
    if (messages[0]?.role === "system") {
      messages[0] = { role: "system", content: `${prefix}\n\n${messages[0].content}` };
    } else {
      messages.unshift({ role: "system", content: prefix });
    }
  }

  if (typeof payload.model === "string" && payload.model.trim().length > 0) {
    const candidate = payload.model.trim();
    if (candidate.length > 120) return jsonResponse({ error: "invalid_model", detail: "Nom de modèle trop long." }, 400, cors);
    if (!isFreeOpenRouterModel(candidate)) {
      return jsonResponse({ error: "paid_model_blocked", detail: "Seuls les modèles gratuits (':free' ou 'openrouter/free') sont autorisés." }, 403, cors);
    }
    selectedOpenRouterModel = candidate;
    hasExplicitModel = true;
  }

  if (!isFreeOpenRouterModel(selectedOpenRouterModel) || !isFreeOpenRouterModel(fallbackOpenRouterModel)) {
    return jsonResponse({ error: "paid_model_blocked", detail: "Modèle de rôle non gratuit bloqué." }, 403, cors);
  }

  const providers = buildProviderList(selectedOpenRouterModel, fallbackOpenRouterModel, hasExplicitModel, pinnedProvider, resolvedRole);
  if (providers.length === 0) {
    return jsonResponse({ error: "missing_secrets", detail: "Aucun fournisseur gratuit configuré dans Supabase Secrets." }, 500, cors);
  }

  const attempts: ProviderAttempt[] = [];
  let lastStatus = 502;
  let lastDetail = "Aucun fournisseur gratuit disponible.";

  for (const p of providers) {
    const body: Record<string, unknown> = { model: p.model, messages, max_tokens: maxTokens };
    if (temperature !== undefined) body.temperature = temperature;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(p.url, {
        method: "POST",
        headers: { Authorization: `Bearer ${p.apiKey}`, "Content-Type": "application/json", ...(p.extraHeaders ?? {}) },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
      const text = await res.text();
      let data: Record<string, unknown> | null = null;
      try { data = JSON.parse(text) as Record<string, unknown>; } catch { data = null; }

      if (res.ok && data) {
        const msgText = extractMessageText(data);
        if (!msgText) {
          attempts.push({ provider: p.name, model: p.model, status: "empty_response", detail: "Réponse vide du modèle" });
          lastDetail = `${p.name} a renvoyé une réponse vide.`;
          continue;
        }
        attempts.push({ provider: p.name, model: p.model, status: res.status });
        return jsonResponse(
          {
            id: data.id ?? null,
            role: resolvedRole,
            skills_used: skillsUsed,
            context_injected: liveContext.injected,
            projects_loaded: liveContext.projectsLoaded,
            decisions_loaded: liveContext.decisionsLoaded,
            drift_alerts_count: liveContext.driftAlertsCount,
            provider_used: p.name,
            model_requested: p.model,
            model_used: data.model ?? p.model,
            free_only: true,
            attempts,
            choices: data.choices ?? [],
            usage: data.usage ?? null,
          },
          200,
          cors,
        );
      }

      lastStatus = res.status;
      lastDetail = data && typeof data.error === "object" && data.error !== null
        ? String((data.error as Record<string, unknown>).message ?? `Erreur HTTP ${res.status}`)
        : (data && typeof data.message === "string"
          ? data.message
          : `Erreur HTTP ${res.status}${text ? `: ${text.slice(0, 180)}` : ""}`);
      attempts.push({ provider: p.name, model: p.model, status: res.status, detail: lastDetail.slice(0, 180) });
      if (!shouldFailover(res.status)) {
        return jsonResponse({ error: "provider_error", provider: p.name, status: res.status, detail: lastDetail, attempts }, res.status >= 400 && res.status < 600 ? res.status : 502, cors);
      }
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === "AbortError";
      lastStatus = isAbort ? 504 : 502;
      lastDetail = isAbort ? "timeout" : (err instanceof Error ? err.message : "fetch_failed");
      attempts.push({ provider: p.name, model: p.model, status: lastDetail });
    } finally {
      clearTimeout(timer);
    }
  }

  return jsonResponse(
    {
      error: "all_free_providers_exhausted",
      detail: lastDetail || "Tous les fournisseurs gratuits configurés sont épuisés ou indisponibles.",
      last_status: lastStatus,
      attempts,
      free_only: true,
    },
    lastStatus === 429 || lastStatus === 402 ? 429 : lastStatus,
    cors,
  );
});
