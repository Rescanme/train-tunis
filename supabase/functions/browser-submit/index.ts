// Supabase Edge Function: browser-submit (v4 — ZERO-DEPENDENCY, ES256-safe auth, Steel.dev + Browserbase CDP runner, SPA field hydration wait + fuzzy matcher)
// Uses Supabase secrets: steel_api_key / STEEL_API_KEY and Browserbase_api_key / BROWSERBASE_API_KEY (+ optional BROWSERBASE_PROJECT_ID).
//
// Actions (POST JSON):
//   - "health" : verifies Steel.dev / Browserbase key presence & API reachability (no billable session opened)
//   - "open"   : starts a cloud browser session, navigates to `url`, inspects form fields, returns liveViewerUrl
//   - "fill"   : fills matched fields (selector / name / label / placeholder) + optional PDF DataTransfer upload, stays open for human review / Turnstile
//   - "submit" : REQUIRES confirm=true — clicks submit button, waits briefly, returns resulting URL/title/text snippet
//   - "close"  : releases a running Steel/Browserbase session immediately
//
// Safety:
//   - ES256-safe auth via /auth/v1/user (matches web-search v14)
//   - Blocks non-http(s) and localhost/private/metadata IP targets (SSRF guard)
//   - Never auto-submits during "open" or "fill"; "submit" requires explicit confirm: true

const STEEL_API = "https://api.steel.dev/v1";
const BROWSERBASE_API = "https://api.browserbase.com/v1";

const HTTP_TIMEOUT_MS = 25_000;
const CDP_TIMEOUT_MS = 20_000;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB cap (matches Musikfest Formstack limit)

type Provider = "steel" | "browserbase";

interface FieldInstruction {
  selector?: string;
  name?: string;
  label?: string;
  placeholder?: string;
  value: string;
  kind?: "text" | "select" | "radio" | "checkbox";
}

interface FileInstruction {
  selector?: string;
  url?: string;
  filename: string;
  mimeType?: string;
  base64?: string;
}

interface SessionInfo {
  provider: Provider;
  sessionId: string;
  wsUrl: string;
  liveViewerUrl: string | null;
}

function readEnvAny(names: string[]): string | undefined {
  for (const n of names) {
    const v = Deno.env.get(n)?.trim();
    if (v) return v;
  }
  return undefined;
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

function jsonResponse(body: Record<string, unknown>, status: number, extra: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extra },
  });
}

async function requireAuth(req: Request): Promise<{ ok: true; userId: string } | { ok: false; status: number; detail: string }> {
  const authHeader = req.headers.get("Authorization") ?? "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1].trim()) return { ok: false, status: 401, detail: "Session manquante. Veuillez vous connecter." };
  const jwt = match[1].trim();
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) return { ok: false, status: 500, detail: "Configuration SUPABASE_URL/SUPABASE_ANON_KEY absente." };
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      method: "GET",
      headers: { Authorization: `Bearer ${jwt}`, apikey: anonKey },
    });
    if (!res.ok) return { ok: false, status: 401, detail: `Jeton invalide ou expiré (HTTP ${res.status}).` };
    const user = (await res.json()) as { id?: string };
    if (!user?.id) return { ok: false, status: 401, detail: "Utilisateur introuvable." };
    return { ok: true, userId: user.id };
  } catch (err) {
    return { ok: false, status: 401, detail: err instanceof Error ? err.message : "Échec de vérification de la session." };
  }
}

function isSafeHttpUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "127.0.0.1" ||
      h === "0.0.0.0" ||
      h === "::1" ||
      h.endsWith(".local") ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = HTTP_TIMEOUT_MS): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

function getSteelKey(): string | undefined {
  return readEnvAny(["steel_api_key", "STEEL_API_KEY", "Steel_API_Key"]);
}

function getBrowserbaseKey(): string | undefined {
  return readEnvAny(["Browserbase_api_key", "BROWSERBASE_API_KEY", "browserbase_api_key"]);
}

async function createSteelSession(): Promise<SessionInfo> {
  const key = getSteelKey();
  if (!key) throw new Error("Secret steel_api_key absent.");
  const projectId = readEnvAny(["STEEL_PROJECT_ID", "steel_project_id"]);
  const bodyObj: Record<string, unknown> = projectId ? { projectId } : {};
  const res = await fetchWithTimeout(`${STEEL_API}/sessions`, {
    method: "POST",
    headers: { "Steel-Api-Key": key, "Content-Type": "application/json" },
    body: JSON.stringify(bodyObj),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Steel session HTTP ${res.status}: ${text.slice(0, 300)}`);
  const data = JSON.parse(text) as {
    id: string;
    websocketUrl?: string;
    debugUrl?: string;
    sessionViewerUrl?: string;
  };
  const wsUrl = data.websocketUrl || `wss://connect.steel.dev?apiKey=${encodeURIComponent(key)}&sessionId=${encodeURIComponent(data.id)}`;
  return {
    provider: "steel",
    sessionId: data.id,
    wsUrl,
    liveViewerUrl: data.sessionViewerUrl || data.debugUrl || null,
  };
}

async function getSteelSession(sessionId: string): Promise<SessionInfo> {
  const key = getSteelKey();
  if (!key) throw new Error("Secret steel_api_key absent.");
  const res = await fetchWithTimeout(`${STEEL_API}/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { "Steel-Api-Key": key },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Steel get session HTTP ${res.status}: ${text.slice(0, 200)}`);
  const data = JSON.parse(text) as { id: string; websocketUrl?: string; debugUrl?: string; sessionViewerUrl?: string };
  const wsUrl = data.websocketUrl || `wss://connect.steel.dev?apiKey=${encodeURIComponent(key)}&sessionId=${encodeURIComponent(data.id)}`;
  return {
    provider: "steel",
    sessionId: data.id,
    wsUrl,
    liveViewerUrl: data.sessionViewerUrl || data.debugUrl || null,
  };
}

async function releaseSteelSession(sessionId: string): Promise<void> {
  const key = getSteelKey();
  if (!key) return;
  await fetchWithTimeout(`${STEEL_API}/sessions/${encodeURIComponent(sessionId)}/release`, {
    method: "POST",
    headers: { "Steel-Api-Key": key },
  }).catch(() => {});
}

async function resolveBrowserbaseProjectId(key: string): Promise<string | undefined> {
  const configured = readEnvAny(["BROWSERBASE_PROJECT_ID", "Browserbase_project_id"]);
  if (configured) return configured;
  try {
    const res = await fetchWithTimeout(`${BROWSERBASE_API}/projects`, {
      headers: { "X-BB-API-Key": key },
    });
    if (!res.ok) return undefined;
    const data = (await res.json().catch(() => [])) as Array<{ id: string }>;
    return Array.isArray(data) && data[0]?.id ? data[0].id : undefined;
  } catch {
    return undefined;
  }
}

async function createBrowserbaseSession(): Promise<SessionInfo> {
  const key = getBrowserbaseKey();
  if (!key) throw new Error("Secret Browserbase_api_key absent.");
  const projectId = await resolveBrowserbaseProjectId(key);
  const attempts: Array<Record<string, unknown>> = projectId
    ? [{ projectId, keepAlive: true }, { projectId }, {}]
    : [{ keepAlive: true }, {}];
  let data: { id: string; connectUrl?: string } | null = null;
  let lastErr = "";
  for (const body of attempts) {
    const res = await fetchWithTimeout(`${BROWSERBASE_API}/sessions`, {
      method: "POST",
      headers: { "X-BB-API-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (res.ok) {
      data = JSON.parse(text) as { id: string; connectUrl?: string };
      break;
    }
    lastErr = `Browserbase session HTTP ${res.status}: ${text.slice(0, 300)}`;
    if (res.status !== 400 && res.status !== 402 && res.status !== 403 && res.status !== 422) {
      throw new Error(lastErr);
    }
  }
  if (!data) throw new Error(lastErr || "Browserbase session failed.");
  let liveViewerUrl: string | null = null;
  try {
    const dbg = await fetchWithTimeout(`${BROWSERBASE_API}/sessions/${encodeURIComponent(data.id)}/debug`, {
      headers: { "X-BB-API-Key": key },
    });
    if (dbg.ok) {
      const dj = (await dbg.json()) as { debuggerFullscreenUrl?: string; debuggerUrl?: string };
      liveViewerUrl = dj.debuggerFullscreenUrl || dj.debuggerUrl || null;
    }
  } catch { /* non-fatal */ }
  return {
    provider: "browserbase",
    sessionId: data.id,
    wsUrl: data.connectUrl || `wss://connect.browserbase.com?apiKey=${encodeURIComponent(key)}&sessionId=${encodeURIComponent(data.id)}`,
    liveViewerUrl,
  };
}

async function getBrowserbaseSession(sessionId: string): Promise<SessionInfo> {
  const key = getBrowserbaseKey();
  if (!key) throw new Error("Secret Browserbase_api_key absent.");
  const res = await fetchWithTimeout(`${BROWSERBASE_API}/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { "X-BB-API-Key": key },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Browserbase get session HTTP ${res.status}: ${text.slice(0, 200)}`);
  const data = JSON.parse(text) as { id: string; connectUrl?: string };
  let liveViewerUrl: string | null = null;
  try {
    const dbg = await fetchWithTimeout(`${BROWSERBASE_API}/sessions/${encodeURIComponent(sessionId)}/debug`, {
      headers: { "X-BB-API-Key": key },
    });
    if (dbg.ok) {
      const dj = (await dbg.json()) as { debuggerFullscreenUrl?: string; debuggerUrl?: string };
      liveViewerUrl = dj.debuggerFullscreenUrl || dj.debuggerUrl || null;
    }
  } catch { /* non-fatal */ }
  return {
    provider: "browserbase",
    sessionId: data.id,
    wsUrl: data.connectUrl || `wss://connect.browserbase.com?apiKey=${encodeURIComponent(key)}&sessionId=${encodeURIComponent(data.id)}`,
    liveViewerUrl,
  };
}

async function releaseBrowserbaseSession(sessionId: string): Promise<void> {
  const key = getBrowserbaseKey();
  if (!key) return;
  const projectId = await resolveBrowserbaseProjectId(key).catch(() => undefined);
  await fetchWithTimeout(`${BROWSERBASE_API}/sessions/${encodeURIComponent(sessionId)}`, {
    method: "POST",
    headers: { "X-BB-API-Key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ status: "REQUEST_RELEASE", ...(projectId ? { projectId } : {}) }),
  }).catch(() => {});
}

async function releaseSession(s: SessionInfo | null): Promise<void> {
  if (!s?.sessionId) return;
  if (s.provider === "steel") await releaseSteelSession(s.sessionId);
  else await releaseBrowserbaseSession(s.sessionId);
}

async function acquireConnectedSession(
  pref: "auto" | Provider,
  existingId?: string,
): Promise<{ session: SessionInfo; cdp: CdpClient; sid: string }> {
  if (existingId) {
    const s = await acquireSession(pref, existingId);
    try {
      const cdp = await CdpClient.connect(s.wsUrl);
      const sid = await cdp.attachToPage();
      return { session: s, cdp, sid };
    } catch (e) {
      throw new Error(`cdp_connect (${s.provider}): ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const errors: string[] = [];
  const order: Provider[] = pref === "browserbase"
    ? ["browserbase"]
    : pref === "steel"
      ? ["steel"]
      : ["steel", "browserbase"];
  for (const p of order) {
    let created: SessionInfo | null = null;
    try {
      created = p === "steel" ? await createSteelSession() : await createBrowserbaseSession();
      const cdp = await CdpClient.connect(created.wsUrl);
      const sid = await cdp.attachToPage();
      return { session: created, cdp, sid };
    } catch (e) {
      if (created) await releaseSession(created);
      errors.push(`${p}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(`Impossible de créer/connecter une session cloud (${errors.join(" | ")})`);
}

async function waitForPageReady(cdp: CdpClient, sid: string, maxWaitMs = 12000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    try {
      const info = await cdp.evalJson<{ state: string; fieldCount: number }>(
        sid,
        `({
          state: document.readyState,
          fieldCount: [...document.querySelectorAll('input, textarea, select')].filter((e) => e.type !== 'hidden').length
        })`,
      );
      if (info && info.fieldCount > 0) {
        await sleep(800);
        return;
      }
      if (info && info.state === "complete" && Date.now() - start > 6500) {
        return;
      }
    } catch { /* navigating or SPA hydrating */ }
    await sleep(600);
  }
}

async function acquireSession(pref: "auto" | Provider, existingId?: string): Promise<SessionInfo> {
  if (existingId) {
    if (pref === "browserbase") return await getBrowserbaseSession(existingId);
    if (pref === "steel") return await getSteelSession(existingId);
    try { return await getSteelSession(existingId); } catch { return await getBrowserbaseSession(existingId); }
  }
  const errors: string[] = [];
  const order: Provider[] = pref === "browserbase"
    ? ["browserbase"]
    : pref === "steel"
      ? ["steel"]
      : ["steel", "browserbase"];
  for (const p of order) {
    try {
      return p === "steel" ? await createSteelSession() : await createBrowserbaseSession();
    } catch (e) {
      errors.push(`${p}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  throw new Error(`Impossible de créer une session cloud browser (${errors.join(" | ")})`);
}

class CdpClient {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: Record<string, unknown>) => void; reject: (e: Error) => void }>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    this.ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { id?: number; result?: Record<string, unknown>; error?: { message?: string } };
        if (typeof msg.id === "number" && this.pending.has(msg.id)) {
          const p = this.pending.get(msg.id)!;
          this.pending.delete(msg.id);
          if (msg.error) p.reject(new Error(msg.error.message || "CDP error"));
          else p.resolve(msg.result ?? {});
        }
      } catch { /* ignore events */ }
    };
    this.ws.onerror = () => {
      for (const [, p] of this.pending) p.reject(new Error("CDP WebSocket error"));
      this.pending.clear();
    };
  }

  static async connect(wsUrl: string): Promise<CdpClient> {
    return await new Promise<CdpClient>((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try { ws.close(); } catch { /* ignore */ }
        reject(new Error("CDP connection timeout"));
      }, CDP_TIMEOUT_MS);
      ws.onopen = () => { clearTimeout(timer); resolve(new CdpClient(ws)); };
      ws.onerror = () => { clearTimeout(timer); reject(new Error("CDP WebSocket failed to open")); };
    });
  }

  send(method: string, params: Record<string, unknown> = {}, sessionId?: string): Promise<Record<string, unknown>> {
    const id = this.nextId++;
    const payload: Record<string, unknown> = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout on ${method}`));
      }, CDP_TIMEOUT_MS);
      this.pending.set(id, {
        resolve: (v) => { clearTimeout(timer); resolve(v); },
        reject: (e) => { clearTimeout(timer); reject(e); },
      });
      this.ws.send(JSON.stringify(payload));
    });
  }

  async attachToPage(): Promise<string> {
    const res = await this.send("Target.getTargets");
    const targets = (res.targetInfos as Array<{ targetId: string; type: string; url: string }>) ?? [];
    let page = targets.find((t) => t.type === "page");
    if (!page) {
      const created = await this.send("Target.createTarget", { url: "about:blank" });
      page = { targetId: String(created.targetId), type: "page", url: "about:blank" };
    }
    const attached = await this.send("Target.attachToTarget", { targetId: page.targetId, flatten: true });
    return String(attached.sessionId);
  }

  async evalJson<T = unknown>(pageSessionId: string, expression: string): Promise<T> {
    const res = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, pageSessionId);
    const exc = res.exceptionDetails as { text?: string; exception?: { description?: string } } | undefined;
    if (exc) throw new Error(exc.exception?.description || exc.text || "JS evaluation error");
    const result = res.result as { value?: T } | undefined;
    return result?.value as T;
  }

  close(): void {
    try { this.ws.close(); } catch { /* ignore */ }
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((r) => setTimeout(r, ms));
}

async function inspectPage(cdp: CdpClient, sid: string): Promise<Record<string, unknown>> {
  return await cdp.evalJson<Record<string, unknown>>(sid, `(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const labelOf = (el) => {
      if (el.id) {
        const l = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
        if (l) return l.innerText.trim().slice(0, 140);
      }
      const wrap = el.closest('label, [role="listitem"], .fsRow, .form-group, .field');
      if (wrap) {
        const txt = (wrap.querySelector('label, legend, [role="heading"]') || wrap).innerText || '';
        return txt.trim().replace(/\\s+/g, ' ').slice(0, 140);
      }
      return (el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || '').trim().slice(0, 140);
    };
    const fields = [...document.querySelectorAll('input, textarea, select')]
      .filter((el) => el.type !== 'hidden' && (el.type === 'file' || vis(el)))
      .slice(0, 80)
      .map((el) => ({
        tag: el.tagName.toLowerCase(),
        type: el.type || '',
        name: el.name || '',
        id: el.id || '',
        required: !!el.required,
        placeholder: (el.getAttribute('placeholder') || '').slice(0, 80),
        label: labelOf(el),
      }));
    const captchaDetected = !!(
      document.querySelector('[src*="turnstile"], .cf-turnstile, [src*="recaptcha"], .g-recaptcha, [src*="hcaptcha"]')
    );
    return {
      url: location.href,
      title: document.title,
      captchaDetected,
      fieldsCount: fields.length,
      fields,
    };
  })()`);
}

async function bytesToBase64(bytes: Uint8Array): Promise<string> {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return await Promise.resolve(btoa(binary));
}

Deno.serve(async (req: Request) => {
  const ch = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: ch });
  if (req.method !== "POST") return jsonResponse({ error: "Méthode non autorisée." }, 405, ch);

  const auth = await requireAuth(req);
  if (!auth.ok) return jsonResponse({ error: auth.detail }, auth.status, ch);

  let payload: Record<string, unknown>;
  try {
    payload = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "JSON invalide." }, 400, ch);
  }

  const action = String(payload.action || "health").toLowerCase();
  const providerPref = (["steel", "browserbase"].includes(String(payload.provider)) ? String(payload.provider) : "auto") as "auto" | Provider;

  if (action === "health") {
    const steelKey = getSteelKey();
    const bbKey = getBrowserbaseKey();
    const status: Record<string, unknown> = {
      steel: { configured: !!steelKey },
      browserbase: { configured: !!bbKey },
    };
    if (steelKey) {
      try {
        const r = await fetchWithTimeout(`${STEEL_API}/sessions`, { headers: { "Steel-Api-Key": steelKey } }, 10_000);
        status.steel = { configured: true, ok: r.ok, http: r.status };
      } catch (e) {
        status.steel = { configured: true, ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    }
    if (bbKey) {
      try {
        const r = await fetchWithTimeout(`${BROWSERBASE_API}/projects`, { headers: { "X-BB-API-Key": bbKey } }, 10_000);
        let projectCount = 0;
        if (r.ok) {
          const arr = await r.json().catch(() => []);
          projectCount = Array.isArray(arr) ? arr.length : 0;
        }
        status.browserbase = { configured: true, ok: r.ok, http: r.status, projectCount };
      } catch (e) {
        status.browserbase = { configured: true, ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    }
    return jsonResponse({ ok: true, status }, 200, ch);
  }

  if (action === "close") {
    const sessionId = String(payload.sessionId || "").trim();
    if (!sessionId) return jsonResponse({ error: "sessionId manquant." }, 400, ch);
    if (providerPref === "browserbase") await releaseBrowserbaseSession(sessionId);
    else if (providerPref === "steel") await releaseSteelSession(sessionId);
    else {
      await Promise.all([releaseSteelSession(sessionId), releaseBrowserbaseSession(sessionId)]);
    }
    return jsonResponse({ ok: true, closed: sessionId }, 200, ch);
  }

  let session: SessionInfo | null = null;
  let cdp: CdpClient | null = null;
  let step = "acquire_session";
  const createdFresh = !payload.sessionId;
  try {
    const existingSessionId = payload.sessionId ? String(payload.sessionId).trim() : undefined;
    const conn = await acquireConnectedSession(providerPref, existingSessionId);
    session = conn.session;
    cdp = conn.cdp;
    const sid = conn.sid;
    step = "cdp_enable";
    await cdp.send("Page.enable", {}, sid);
    await cdp.send("Runtime.enable", {}, sid);

    if (payload.url) {
      const safe = isSafeHttpUrl(String(payload.url));
      if (!safe) return jsonResponse({ error: "URL invalide ou bloquée (SSRF guard)." }, 400, ch);
      step = "page_navigate";
      await cdp.send("Page.navigate", { url: safe.toString() }, sid);
      await waitForPageReady(cdp, sid, Math.min(Math.max(Number(payload.waitMs || 12000), 2000), 20000));
    }

    if (action === "open") {
      const page = await inspectPage(cdp, sid);
      return jsonResponse({
        ok: true,
        provider: session.provider,
        sessionId: session.sessionId,
        liveViewerUrl: session.liveViewerUrl,
        ...page,
      }, 200, ch);
    }

    if (action === "fill") {
      const fields = Array.isArray(payload.fields) ? (payload.fields as FieldInstruction[]) : [];
      const files = Array.isArray(payload.files) ? (payload.files as FileInstruction[]) : [];

      const fillReport = await cdp.evalJson<Array<Record<string, unknown>>>(sid, `((items) => {
        const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
        const tokens = (s) => new Set(norm(s).split(' ').filter((w) => w.length >= 3 && !['the','and','for','with','des','les','une','pour','your','optional','required'].includes(w)));
        const SYNONYMS = [
          ['email', 'mail', 'correo', 'courriel', 'e-mail'],
          ['phone', 'tel', 'telephone', 'telefone', 'mobile', 'whatsapp', 'cell'],
          ['country', 'pais', 'pays', 'nation', 'nationality'],
          ['city', 'cidade', 'ville', 'town', 'hometown'],
          ['state', 'province', 'region', 'estado'],
          ['name', 'nome', 'nom', 'title', 'titulo', 'band', 'artist', 'performer', 'project', 'group', 'grupo', 'ensemble'],
          ['entity', 'organization', 'organisation', 'company', 'entidade', 'legal', 'collective', 'coletivo', 'applicant', 'candidato', 'association'],
          ['bio', 'biography', 'biografia', 'biographie', 'profile', 'perfil', 'about', 'sobre', 'synopsis', 'summary', 'description', 'descricao'],
          ['concept', 'proposal', 'proposta', 'idea', 'ideia', 'creation', 'criacao', 'project description', 'statement'],
          ['tech', 'technical', 'tecnica', 'rider', 'stage', 'palco', 'backline', 'equipment', 'feasibility'],
          ['team', 'equipa', 'equipe', 'members', 'lineup', 'roles', 'composition', 'collaborators'],
          ['link', 'url', 'website', 'site', 'web', 'portfolio', 'video', 'youtube', 'vimeo', 'press', 'epk', 'media', 'spotify', 'music', 'audio', 'social', 'instagram'],
          ['genre', 'genero', 'style', 'estilo', 'discipline', 'disciplina', 'category', 'categoria'],
          ['funding', 'cofunding', 'budget', 'orcamento', 'grant', 'financiamento', 'apoio'],
        ];
        const expand = (set) => {
          const out = new Set(set);
          for (const w of set) {
            for (const grp of SYNONYMS) {
              if (grp.some((g) => w.includes(g) || g.includes(w))) grp.forEach((g) => out.add(g));
            }
          }
          return out;
        };
        const setVal = (el, val) => {
          el.focus();
          const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
          const desc = Object.getOwnPropertyDescriptor(proto, 'value');
          if (desc && desc.set) desc.set.call(el, val);
          else el.value = val;
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          el.blur();
        };
        const labelOf = (el) => {
          if (el.id) {
            const l = document.querySelector('label[for="' + CSS.escape(el.id) + '"]');
            if (l) return l.innerText;
          }
          const wrap = el.closest('label, [role="listitem"], .fsRow, .form-group, .field, .mb-3, .mb-4, fieldset, td, div[class*="field"], div[class*="input"], div[class*="form"]');
          if (wrap) {
            const lbl = wrap.querySelector('label, legend, [role="heading"], h3, h4, .label, .control-label');
            if (lbl) return lbl.innerText || '';
          }
          return el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.name || el.id || '';
        };
        const isVis = (el) => {
          if (el.type === 'file') return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };
        const all = [...document.querySelectorAll('input, textarea, select')].filter((e) => e.type !== 'hidden' && isVis(e));
        const used = new Set();
        const scoreEl = (el, it) => {
          const rawHay = [labelOf(el), el.name || '', el.id || '', el.getAttribute('placeholder') || '', el.getAttribute('aria-label') || ''].join(' ');
          const hayNorm = norm(rawHay);
          const itLabel = norm(it.label || '');
          let score = 0;
          if (itLabel && hayNorm && hayNorm.includes(itLabel)) score += 100;
          if (itLabel && hayNorm && itLabel.includes(hayNorm) && hayNorm.length >= 4) score += 70;
          if (el.type === 'email' && /email|mail|courriel|correo/.test(itLabel)) score += 90;
          if (el.type === 'tel' && /phone|tel|telefone|mobile/.test(itLabel)) score += 90;
          if (el.type === 'url' && /url|link|website|site|portfolio|video|press|epk|spotify|social|instagram/.test(itLabel)) score += 80;
          const wantTok = expand(tokens(it.label || ''));
          const hayTok = tokens(rawHay);
          let overlap = 0;
          for (const w of wantTok) if (hayTok.has(w)) overlap++;
          score += overlap * 18;
          if (el.tagName === 'TEXTAREA' && String(it.value || '').length > 90 && overlap > 0) score += 25;
          if (el.tagName === 'INPUT' && String(it.value || '').length > 180) score -= 15;
          return score;
        };
        return items.map((it) => {
          let el = null;
          let matchedBy = 'exact';
          if (it.selector) el = document.querySelector(it.selector);
          if (!el && it.name) el = all.find((e) => !used.has(e) && (e.name || '').toLowerCase() === it.name.toLowerCase());
          if (!el && it.label) {
            const target = norm(it.label);
            el = all.find((e) => !used.has(e) && norm(labelOf(e)).includes(target));
          }
          if (!el && it.placeholder) {
            const target = norm(it.placeholder);
            el = all.find((e) => !used.has(e) && norm(e.getAttribute('placeholder') || '').includes(target));
          }
          if (!el && it.label) {
            matchedBy = 'fuzzy';
            let best = null;
            let bestScore = 35;
            for (const cand of all) {
              if (used.has(cand)) continue;
              const s = scoreEl(cand, it);
              if (s > bestScore) { bestScore = s; best = cand; }
            }
            el = best;
          }
          if (!el) return { target: it.selector || it.name || it.label || it.placeholder, ok: false, reason: 'not_found' };
          used.add(el);
          const matchedLabel = labelOf(el).replace(/\\s+/g, ' ').trim().slice(0, 60);
          if (it.kind === 'checkbox') {
            const want = it.value === 'true' || it.value === '1' || it.value === 'yes';
            if (!!el.checked !== want) el.click();
            return { target: it.label || it.name || it.selector, ok: true, kind: 'checkbox', checked: !!el.checked, matchedBy, matchedLabel };
          }
          if (it.kind === 'radio') {
            el.click();
            return { target: it.label || it.name || it.selector, ok: true, kind: 'radio', matchedBy, matchedLabel };
          }
          if (el.tagName === 'SELECT') {
            const v = norm(it.value);
            const opt = [...el.options].find((o) => norm(o.value) === v || norm(o.text) === v || norm(o.text).includes(v));
            if (!opt) return { target: it.label || it.name || it.selector, ok: false, reason: 'option_not_found', matchedLabel };
            el.value = opt.value;
            el.dispatchEvent(new Event('change', { bubbles: true }));
            return { target: it.label || it.name || it.selector, ok: true, kind: 'select', selected: opt.text, matchedBy, matchedLabel };
          }
          setVal(el, String(it.value ?? ''));
          return { target: it.label || it.name || it.selector, ok: true, kind: el.tagName.toLowerCase(), matchedBy, matchedLabel };
        });
      })(${JSON.stringify(fields)})`);

      step = "file_upload";
      const fileReport: Array<Record<string, unknown>> = [];
      for (const f of files) {
        try {
          const sel = f.selector || 'input[type="file"]';
          const hasInput = await cdp.evalJson<boolean>(sid, `!!document.querySelector(${JSON.stringify(sel)})`);
          if (!hasInput) {
            fileReport.push({ filename: f.filename, ok: false, reason: "no_file_input_on_page", selector: sel });
            continue;
          }
          let b64 = f.base64 || "";
          if (!b64 && f.url) {
            const safeFileUrl = isSafeHttpUrl(f.url);
            if (!safeFileUrl) {
              fileReport.push({ filename: f.filename, ok: false, reason: "blocked_file_url" });
              continue;
            }
            const fr = await fetchWithTimeout(safeFileUrl.toString(), {}, 15_000);
            if (!fr.ok) {
              fileReport.push({ filename: f.filename, ok: false, reason: `fetch_http_${fr.status}` });
              continue;
            }
            const ab = new Uint8Array(await fr.arrayBuffer());
            if (ab.byteLength > MAX_UPLOAD_BYTES) {
              fileReport.push({ filename: f.filename, ok: false, reason: "file_too_large" });
              continue;
            }
            b64 = await bytesToBase64(ab);
          }
          if (!b64) {
            fileReport.push({ filename: f.filename, ok: false, reason: "empty_file" });
            continue;
          }
          const mime = f.mimeType || "application/pdf";
          await cdp.evalJson<boolean>(sid, `(() => { window.__deboUploadB64 = ""; return true; })()`);
          const CHUNK = 180_000;
          for (let i = 0; i < b64.length; i += CHUNK) {
            const part = b64.slice(i, i + CHUNK);
            await cdp.evalJson<boolean>(sid, `(() => { window.__deboUploadB64 += ${JSON.stringify(part)}; return true; })()`);
          }
          const ok = await cdp.evalJson<boolean>(sid, `(() => {
            const inp = document.querySelector(${JSON.stringify(sel)});
            if (!inp) return false;
            const bin = atob(window.__deboUploadB64 || "");
            delete window.__deboUploadB64;
            const arr = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
            const file = new File([arr], ${JSON.stringify(f.filename)}, { type: ${JSON.stringify(mime)} });
            const dt = new DataTransfer();
            dt.items.add(file);
            inp.files = dt.files;
            inp.dispatchEvent(new Event('change', { bubbles: true }));
            return inp.files.length === 1;
          })()`);
          fileReport.push({ filename: f.filename, ok, selector: sel });
        } catch (e) {
          fileReport.push({ filename: f.filename, ok: false, reason: e instanceof Error ? e.message : String(e) });
        }
      }

      step = "inspect_page";
      const page = await inspectPage(cdp, sid);
      return jsonResponse({
        ok: true,
        provider: session.provider,
        sessionId: session.sessionId,
        liveViewerUrl: session.liveViewerUrl,
        filled: fillReport,
        files: fileReport,
        pageUrl: page.url,
        pageTitle: page.title,
        fieldsCount: page.fieldsCount,
        detectedFields: Array.isArray(page.fields) ? (page.fields as Array<unknown>).slice(0, 30) : [],
        captchaDetected: page.captchaDetected,
      }, 200, ch);
    }

    if (action === "submit") {
      if (payload.confirm !== true) {
        return jsonResponse({
          error: "Sécurité : confirm=true requis pour cliquer sur Submit.",
          sessionId: session.sessionId,
          liveViewerUrl: session.liveViewerUrl,
        }, 400, ch);
      }
      const btnSelector = payload.submitSelector ? String(payload.submitSelector) : "";
      const clicked = await cdp.evalJson<Record<string, unknown>>(sid, `(() => {
        let btn = null;
        const sel = ${JSON.stringify(btnSelector)};
        if (sel) btn = document.querySelector(sel);
        if (!btn) {
          const candidates = [...document.querySelectorAll('button[type="submit"], input[type="submit"], button, [role="button"]')];
          btn = candidates.find((b) => /^(submit|send|apply|register|envoyer|soumettre|valider)/i.test((b.innerText || b.value || '').trim()));
        }
        if (!btn) return { ok: false, reason: 'submit_button_not_found' };
        btn.scrollIntoView({ block: 'center' });
        btn.click();
        return { ok: true, label: (btn.innerText || btn.value || '').trim().slice(0, 80) };
      })()`);
      await sleep(4000);
      const after = await cdp.evalJson<Record<string, unknown>>(sid, `({
        url: location.href,
        title: document.title,
        snippet: (document.body?.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 800),
      })`);
      return jsonResponse({
        ok: !!clicked.ok,
        provider: session.provider,
        sessionId: session.sessionId,
        liveViewerUrl: session.liveViewerUrl,
        clicked,
        after,
      }, 200, ch);
    }

    return jsonResponse({ error: `Action inconnue : ${action}` }, 400, ch);
  } catch (err) {
    if (createdFresh && session) {
      await releaseSession(session);
    }
    return jsonResponse({
      error: err instanceof Error ? err.message : String(err),
      step,
      provider: session?.provider ?? null,
      sessionId: session?.sessionId ?? null,
      liveViewerUrl: session?.liveViewerUrl ?? null,
    }, 500, ch);
  } finally {
    cdp?.close();
  }
});
