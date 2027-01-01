// Supabase Edge Function: generate-image (v5 — ZERO-DEPENDENCY, ES256-safe auth, FREE Cloudflare FLUX.1)
// No external imports (fixes Supabase BOOT_ERROR completely).
// Validates user JWT directly via GoTrue GET /auth/v1/user.

const CF_MODEL = "@cf/black-forest-labs/flux-1-schnell";
const MAX_PROMPT_LEN = 2000;
const DEFAULT_STEPS = 4;
const MAX_STEPS = 8;
const REQUEST_TIMEOUT_MS = 35_000;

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

async function requireAuth(req: Request): Promise<{ ok: true; userId: string } | { ok: false; status: number; detail: string }> {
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
    return { ok: true, userId: user.id };
  } catch (err) {
    return { ok: false, status: 401, detail: err instanceof Error ? err.message : "Échec de vérification de la session." };
  }
}

Deno.serve(async (req: Request): Promise<Response> => {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed", detail: "Utiliser POST." }, 405, cors);

  const auth = await requireAuth(req);
  if (!auth.ok) return jsonResponse({ error: "unauthorized", detail: auth.detail }, auth.status, cors);

  const apiToken = (
    Deno.env.get("CLOUDFLARE_API_TOKEN") ??
    Deno.env.get("cloudflare_API_KEY") ??
    Deno.env.get("CLOUDFLARE_API_KEY")
  )?.trim();
  const accountId = (
    Deno.env.get("CLOUDFLARE_ACCOUNT_ID") ??
    Deno.env.get("cloudflare_account_id")
  )?.trim();

  if (!apiToken) return jsonResponse({ error: "missing_secret", detail: "Secret cloudflare_API_KEY absent dans Supabase Secrets." }, 500, cors);
  if (!accountId || !/^[a-f0-9]{16,64}$/i.test(accountId)) {
    return jsonResponse({ error: "missing_account_id", detail: "Secret CLOUDFLARE_ACCOUNT_ID absent ou invalide (hexadécimal 32 caractères)." }, 500, cors);
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    payload = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "invalid_json", detail: "Corps JSON invalide." }, 400, cors);
  }

  if (typeof payload.prompt !== "string" || payload.prompt.trim().length === 0) {
    return jsonResponse({ error: "invalid_prompt", detail: "Champ 'prompt' requis." }, 400, cors);
  }
  const prompt = payload.prompt.trim();
  if (prompt.length > MAX_PROMPT_LEN) return jsonResponse({ error: "prompt_too_long", detail: `Maximum ${MAX_PROMPT_LEN} caractères.` }, 400, cors);
  if (typeof payload.model === "string" && payload.model.trim() !== "" && payload.model.trim() !== CF_MODEL) {
    return jsonResponse({ error: "paid_model_blocked", detail: `Seul '${CF_MODEL}' est autorisé.` }, 403, cors);
  }

  let steps = DEFAULT_STEPS;
  if (typeof payload.steps === "number" && Number.isFinite(payload.steps)) {
    steps = Math.min(Math.max(Math.floor(payload.steps), 1), MAX_STEPS);
  }

  const cfUrl = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${CF_MODEL}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(cfUrl, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, steps }),
      signal: controller.signal,
    });
    const text = await res.text();
    let data: Record<string, unknown> | null = null;
    try { data = JSON.parse(text) as Record<string, unknown>; } catch { data = null; }
    if (!res.ok || !data || data.success === false) {
      const errs = data && Array.isArray(data.errors) ? data.errors : [];
      const firstErr = errs.length > 0 && typeof errs[0] === "object" && errs[0] !== null
        ? String((errs[0] as Record<string, unknown>).message ?? `Erreur HTTP ${res.status}`)
        : `Erreur HTTP ${res.status}${text ? `: ${text.slice(0, 180)}` : ""}`;
      return jsonResponse({ error: res.status === 429 ? "cloudflare_quota_exhausted" : "cloudflare_error", status: res.status, detail: firstErr, free_only: true }, res.status >= 400 && res.status < 600 ? res.status : 502, cors);
    }
    const resultObj = (data.result ?? {}) as Record<string, unknown>;
    const imageB64 = typeof resultObj.image === "string" ? resultObj.image : null;
    if (!imageB64) return jsonResponse({ error: "empty_image_response", detail: "Cloudflare n'a renvoyé aucune image.", free_only: true }, 502, cors);
    return jsonResponse({
      provider_used: "cloudflare",
      model_used: CF_MODEL,
      free_only: true,
      steps,
      mime_type: imageB64.startsWith("iVBOR") ? "image/png" : "image/jpeg",
      image_base64: imageB64,
    }, 200, cors);
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    return jsonResponse({ error: isAbort ? "upstream_timeout" : "upstream_fetch_failed", detail: isAbort ? "Délai dépassé (35s)." : (err instanceof Error ? err.message : "Échec de connexion à Cloudflare."), free_only: true }, isAbort ? 504 : 502, cors);
  } finally {
    clearTimeout(timer);
  }
});
