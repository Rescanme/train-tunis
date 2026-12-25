// Supabase Edge Function: web-search (v14 — ZERO-DEPENDENCY, ES256-safe auth, 4-ENGINE FUSION: Serper + Exa + Tavily + Firecrawl v2 + SCRAPE + 24H CACHE)
// Actions:
//   - default / "search":
//       mode="auto": Serper (Google) -> Exa (lite) -> Tavily (keyed) -> Firecrawl v2 -> Tavily (keyless) -> Wikipedia (AR/FR/EN)
//       mode="deep": parallel fan-out Serper + Exa + Tavily + Firecrawl v2, RRF fusion + URL deduplication
//       filters: days (1..730), include_domains (string[] | csv, max 10), exa_type ("lite" | "auto"), gl, hl, no_cache
//       pin: payload.provider ("serper" | "exa" | "tavily" | "firecrawl") — bypasses cache for live diagnostics
//   - "scrape":
//       r.jina.ai (free keyless, HTML & PDF -> Markdown) -> Firecrawl /v2/scrape fallback

const SERPER_URL = "https://google.serper.dev/search";
const EXA_URL = "https://api.exa.ai/search";
const TAVILY_URL = "https://api.tavily.com/search";
const FIRECRAWL_SEARCH_URL = "https://api.firecrawl.dev/v2/search";
const FIRECRAWL_SCRAPE_URL = "https://api.firecrawl.dev/v2/scrape";
const JINA_READER_BASE = "https://r.jina.ai/";

const MAX_QUERY_LEN = 500;
const DEFAULT_MAX_RESULTS = 8;
const DEEP_DEFAULT_MAX_RESULTS = 15;
const MAX_RESULTS_CAP = 25;
const MAX_SCRAPE_CHARS = 25_000;
const REQUEST_TIMEOUT_MS = 22_000;
const CACHE_TIMEOUT_MS = 3_500;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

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

function jsonResponse(body: Record<string, unknown>, status: number, extraHeaders: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extraHeaders },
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
    const res = await fetch(`${url}/auth/v1/user`, { method: "GET", headers: { Authorization: `Bearer ${jwt}`, apikey: anonKey } });
    if (!res.ok) return { ok: false, status: 401, detail: `Jeton invalide ou expiré (HTTP ${res.status}).` };
    const user = (await res.json()) as { id?: string };
    if (!user?.id) return { ok: false, status: 401, detail: "Utilisateur introuvable." };
    return { ok: true, userId: user.id };
  } catch (err) {
    return { ok: false, status: 401, detail: err instanceof Error ? err.message : "Échec de vérification de la session." };
  }
}

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, "&").trim();
}

function detectWikiLang(query: string): "ar" | "fr" | "en" {
  if (/[\u0600-\u06FF]/.test(query)) return "ar";
  if (/\b(appel|résidence|candidature|programmation|fresque|danse|musique|tournée|subvention|aide)\b/i.test(query)) return "fr";
  return "en";
}

function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw.trim());
    u.hash = "";
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
    const dropParams = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "fbclid", "gclid", "mc_cid", "mc_eid"];
    for (const p of dropParams) u.searchParams.delete(p);
    let s = u.toString();
    if (s.endsWith("/") && u.pathname !== "/") s = s.slice(0, -1);
    return s;
  } catch {
    return raw.trim().toLowerCase().replace(/\/+$/, "");
  }
}

function isSafePublicHttpUrl(raw: string): { ok: true; url: string } | { ok: false; detail: string } {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return { ok: false, detail: "URL invalide." };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") {
    return { ok: false, detail: "Seuls les liens http:// et https:// sont autorisés." };
  }
  const h = u.hostname.toLowerCase();
  if (
    h === "localhost" ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h)
  ) {
    return { ok: false, detail: "Adresse interne ou privée interdite." };
  }
  return { ok: true, url: u.toString() };
}

function parseDomains(raw: unknown): string[] {
  let list: string[] = [];
  if (Array.isArray(raw)) list = raw.map((x) => String(x ?? ""));
  else if (typeof raw === "string") list = raw.split(/[\s,;]+/);
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    const d = item.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    if (!d || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d) || seen.has(d)) continue;
    seen.add(d);
    out.push(d);
    if (out.length >= 10) break;
  }
  return out;
}

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function readCache(cacheKey: string): Promise<Record<string, unknown> | null> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CACHE_TIMEOUT_MS);
  try {
    const nowIso = encodeURIComponent(new Date().toISOString());
    const url = `${supabaseUrl}/rest/v1/debo_search_cache?cache_key=eq.${encodeURIComponent(cacheKey)}&expires_at=gt.${nowIso}&select=response`;
    const res = await fetch(url, {
      method: "GET",
      headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as Array<{ response?: Record<string, unknown> }>;
    return rows?.[0]?.response && typeof rows[0].response === "object" ? rows[0].response : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function writeCache(cacheKey: string, providerUsed: string, payload: Record<string, unknown>): Promise<void> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CACHE_TIMEOUT_MS);
  try {
    await fetch(`${supabaseUrl}/rest/v1/debo_search_cache`, {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({
        cache_key: cacheKey,
        provider_used: providerUsed,
        response: payload,
        created_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + CACHE_TTL_MS).toISOString(),
      }),
      signal: controller.signal,
    });
  } catch {
    // Non-fatal
  } finally {
    clearTimeout(timer);
  }
}

interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  published_date: string | null;
  sources?: string[];
}
interface SearchAttempt { provider: string; status: number | string; detail?: string; count?: number; }
interface ProviderCallResult { ok: boolean; status: number; error?: string; detail?: string; provider: string; results: SearchResultItem[]; }

async function fetchJsonWithTimeout(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<{ ok: boolean; status: number; data: Record<string, unknown> | null; error?: string; snippet?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    let data: Record<string, unknown> | null = null;
    try { data = JSON.parse(text) as Record<string, unknown>; } catch { data = null; }
    return { ok: res.ok && data !== null, status: res.status, data, snippet: text.slice(0, 200) };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    return { ok: false, status: isAbort ? 504 : 502, data: null, error: isAbort ? "timeout" : "fetch_failed", snippet: err instanceof Error ? err.message : "" };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchTextWithTimeout(url: string, init: RequestInit, timeoutMs = REQUEST_TIMEOUT_MS): Promise<{ ok: boolean; status: number; text: string; error?: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch (err) {
    const isAbort = err instanceof DOMException && err.name === "AbortError";
    return { ok: false, status: isAbort ? 504 : 502, text: err instanceof Error ? err.message : "", error: isAbort ? "timeout" : "fetch_failed" };
  } finally {
    clearTimeout(timer);
  }
}

function daysToTbs(days: number | null): string | undefined {
  if (!days || days <= 0) return undefined;
  if (days <= 1) return "qdr:d";
  if (days <= 7) return "qdr:w";
  if (days <= 31) return "qdr:m";
  if (days <= 366) return "qdr:y";
  return undefined;
}

async function callSerper(apiKey: string, query: string, maxResults: number, days: number | null, domains: string[], gl?: string, hl?: string): Promise<ProviderCallResult> {
  const domainClause = domains.length > 0 ? ` (${domains.map((d) => `site:${d}`).join(" OR ")})` : "";
  const body: Record<string, unknown> = {
    q: `${query}${domainClause}`.slice(0, 800),
    num: Math.min(maxResults, 20),
  };
  const tbs = daysToTbs(days);
  if (tbs) body.tbs = tbs;
  if (gl && /^[a-z]{2}$/i.test(gl)) body.gl = gl.toLowerCase();
  if (hl && /^[a-z]{2}$/i.test(hl)) body.hl = hl.toLowerCase();

  const r = await fetchJsonWithTimeout(SERPER_URL, {
    method: "POST",
    headers: { "X-API-KEY": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (r.ok && r.data && Array.isArray(r.data.organic)) {
    const results: SearchResultItem[] = r.data.organic.map((item) => {
      const o = (item ?? {}) as Record<string, unknown>;
      return {
        title: String(o.title ?? ""),
        url: String(o.link ?? ""),
        snippet: String(o.snippet ?? "").slice(0, 700),
        published_date: typeof o.date === "string" ? o.date : null,
      };
    }).filter((x) => x.url);
    return { ok: true, status: r.status, provider: "serper", results };
  }
  return { ok: false, status: r.status, error: r.error, detail: r.snippet ?? "", provider: "serper", results: [] };
}

async function callExa(apiKey: string, query: string, maxResults: number, days: number | null, domains: string[], exaType: "lite" | "auto"): Promise<ProviderCallResult> {
  const body: Record<string, unknown> = {
    query,
    type: exaType,
    numResults: maxResults,
    contents: { highlights: { numSentences: 4 } },
  };
  if (days && days > 0) body.startPublishedDate = new Date(Date.now() - days * 86_400_000).toISOString();
  if (domains.length > 0) body.includeDomains = domains;

  const r = await fetchJsonWithTimeout(EXA_URL, {
    method: "POST",
    headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (r.ok && r.data && Array.isArray(r.data.results)) {
    const results: SearchResultItem[] = r.data.results.map((item) => {
      const o = (item ?? {}) as Record<string, unknown>;
      return {
        title: String(o.title ?? ""),
        url: String(o.url ?? ""),
        snippet: (Array.isArray(o.highlights) ? o.highlights.join(" ") : "") || String(o.text ?? "").slice(0, 700),
        published_date: typeof o.publishedDate === "string" ? o.publishedDate : null,
      };
    }).filter((x) => x.url);
    return { ok: true, status: r.status, provider: "exa", results };
  }
  return { ok: false, status: r.status, error: r.error, detail: r.snippet ?? "", provider: "exa", results: [] };
}

async function callTavily(apiKey: string | null, query: string, maxResults: number, days: number | null, domains: string[]): Promise<ProviderCallResult> {
  const body: Record<string, unknown> = { query, search_depth: "basic", max_results: maxResults };
  if (days && days > 0) body.days = days;
  if (domains.length > 0) body.include_domains = domains;
  const headers: Record<string, string> = apiKey
    ? { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" }
    : { "X-Tavily-Access-Mode": "keyless", "Content-Type": "application/json" };
  const providerName = apiKey ? "tavily" : "tavily_keyless";
  const r = await fetchJsonWithTimeout(TAVILY_URL, { method: "POST", headers, body: JSON.stringify(body) });
  if (r.ok && r.data && Array.isArray(r.data.results)) {
    const results: SearchResultItem[] = r.data.results.map((item) => {
      const o = (item ?? {}) as Record<string, unknown>;
      return {
        title: String(o.title ?? ""),
        url: String(o.url ?? ""),
        snippet: String(o.content ?? "").slice(0, 700),
        published_date: typeof o.published_date === "string" ? o.published_date : null,
      };
    }).filter((x) => x.url);
    return { ok: true, status: r.status, provider: providerName, results };
  }
  return { ok: false, status: r.status, error: r.error, detail: r.snippet ?? "", provider: providerName, results: [] };
}

async function callFirecrawlSearch(apiKey: string, query: string, maxResults: number, days: number | null, domains: string[]): Promise<ProviderCallResult> {
  const domainClause = domains.length > 0 ? ` (${domains.map((d) => `site:${d}`).join(" OR ")})` : "";
  const body: Record<string, unknown> = {
    query: `${query}${domainClause}`.slice(0, 800),
    limit: Math.min(maxResults, 20),
  };
  const tbs = daysToTbs(days);
  if (tbs) body.tbs = tbs;
  const r = await fetchJsonWithTimeout(FIRECRAWL_SEARCH_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const arr = (r.data?.data as { web?: unknown[] } | unknown[] | undefined);
  const items = Array.isArray(arr) ? arr : (Array.isArray(arr?.web) ? arr.web : null);
  if (r.ok && items) {
    const results: SearchResultItem[] = items.map((item) => {
      const o = (item ?? {}) as Record<string, unknown>;
      return {
        title: String(o.title ?? ""),
        url: String(o.url ?? ""),
        snippet: String(o.description ?? o.snippet ?? o.markdown ?? "").slice(0, 700),
        published_date: typeof o.publishedDate === "string" ? o.publishedDate : null,
      };
    }).filter((x) => x.url);
    return { ok: true, status: r.status, provider: "firecrawl", results };
  }
  return { ok: false, status: r.status, error: r.error, detail: r.snippet ?? "", provider: "firecrawl", results: [] };
}

function fuseRRF(lists: ProviderCallResult[], cap: number): SearchResultItem[] {
  const K = 60;
  const byUrl = new Map<string, { score: number; item: SearchResultItem; sources: Set<string> }>();
  for (const res of lists) {
    if (!res.ok) continue;
    res.results.forEach((it, idx) => {
      const nu = normalizeUrl(it.url);
      if (!nu) return;
      const contrib = 1 / (K + idx + 1);
      const existing = byUrl.get(nu);
      if (existing) {
        existing.score += contrib;
        existing.sources.add(res.provider);
        if (it.snippet.length > existing.item.snippet.length) existing.item.snippet = it.snippet;
        if (!existing.item.published_date && it.published_date) existing.item.published_date = it.published_date;
      } else {
        byUrl.set(nu, { score: contrib, item: { ...it }, sources: new Set([res.provider]) });
      }
    });
  }
  return Array.from(byUrl.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, cap)
    .map((x) => ({ ...x.item, sources: Array.from(x.sources) }));
}

Deno.serve(async (req: Request) => {
  const cors = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return jsonResponse({ error: "method_not_allowed" }, 405, cors);

  const auth = await requireAuth(req);
  if (!auth.ok) return jsonResponse({ error: "unauthorized", detail: auth.detail }, auth.status, cors);

  let payload: Record<string, unknown>;
  try { payload = (await req.json()) as Record<string, unknown>; } catch { return jsonResponse({ error: "invalid_json" }, 400, cors); }

  const action = String(payload.action ?? "search").trim().toLowerCase();
  const firecrawlKey = readEnvAny(["FIRECRAWL_api_key", "FIRECRAWL_API_KEY"]);
  const serperKey = readEnvAny(["Serper_api_key", "SERPER_API_KEY"]);
  const exaKey = readEnvAny(["Exa_api_key", "EXA_API_KEY"]);
  const tavilyKey = readEnvAny(["Tavily_api_key", "TAVILY_API_KEY"]);
  const noCache = payload.no_cache === true;

  // --- ACTION: SCRAPE (r.jina.ai -> Firecrawl /v2/scrape) ---
  if (action === "scrape") {
    const check = isSafePublicHttpUrl(String(payload.url ?? ""));
    if (!check.ok) return jsonResponse({ error: "invalid_url", detail: check.detail }, 400, cors);
    const cacheKey = await sha256Hex(`scrape:v14:${normalizeUrl(check.url)}`);
    if (!noCache) {
      const cached = await readCache(cacheKey);
      if (cached) return jsonResponse({ ...cached, cached: true }, 200, cors);
    }
    const attempts: SearchAttempt[] = [];
    const jina = await fetchTextWithTimeout(`${JINA_READER_BASE}${check.url}`, { method: "GET", headers: { "User-Agent": "DEBO-JumpOff/1.0" } });
    attempts.push({ provider: "jina", status: jina.error ?? jina.status, count: jina.text.length });
    if (jina.ok && jina.text.trim().length > 80) {
      const out = { action: "scrape", provider_used: "jina", url: check.url, cached: false, attempts, markdown: jina.text.slice(0, MAX_SCRAPE_CHARS) };
      await writeCache(cacheKey, "jina", out);
      return jsonResponse(out, 200, cors);
    }
    if (firecrawlKey) {
      const fc = await fetchJsonWithTimeout(FIRECRAWL_SCRAPE_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${firecrawlKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ url: check.url, formats: ["markdown"] }),
      });
      const md = String((fc.data?.data as { markdown?: string } | undefined)?.markdown ?? "");
      attempts.push({ provider: "firecrawl_scrape", status: fc.error ?? fc.status, count: md.length });
      if (fc.ok && md.trim()) {
        const out = { action: "scrape", provider_used: "firecrawl_scrape", url: check.url, cached: false, attempts, markdown: md.slice(0, MAX_SCRAPE_CHARS) };
        await writeCache(cacheKey, "firecrawl_scrape", out);
        return jsonResponse(out, 200, cors);
      }
    }
    return jsonResponse({ error: "scrape_failed", url: check.url, attempts }, 502, cors);
  }

  // --- ACTION: SEARCH ---
  const query = String(payload.query ?? "").trim().slice(0, MAX_QUERY_LEN);
  if (!query) return jsonResponse({ error: "missing_query" }, 400, cors);

  const mode = String(payload.mode ?? "auto").trim().toLowerCase() === "deep" ? "deep" : "auto";
  const maxResults = Math.min(Math.max(Number(payload.max_results ?? (mode === "deep" ? DEEP_DEFAULT_MAX_RESULTS : DEFAULT_MAX_RESULTS)) || DEFAULT_MAX_RESULTS, 1), MAX_RESULTS_CAP);
  const daysNum = Number(payload.days);
  const days = Number.isFinite(daysNum) && daysNum > 0 ? Math.min(Math.round(daysNum), 730) : null;
  const domains = parseDomains(payload.include_domains);
  const exaType = String(payload.exa_type ?? "lite").toLowerCase() === "auto" ? "auto" : "lite";
  const gl = typeof payload.gl === "string" ? payload.gl.trim() : undefined;
  const hl = typeof payload.hl === "string" ? payload.hl.trim() : undefined;
  const pinnedRaw = typeof payload.provider === "string" ? payload.provider.trim().toLowerCase() : "";
  const filtersMeta = { days, include_domains: domains, exa_type: exaType, gl: gl ?? null, hl: hl ?? null };

  const searchCacheKey = await sha256Hex(`search:v14:${mode}:${maxResults}:${JSON.stringify(filtersMeta)}:${query}`);
  if (!noCache && !pinnedRaw) {
    const cached = await readCache(searchCacheKey);
    if (cached) return jsonResponse({ ...cached, cached: true }, 200, cors);
  }

  const attempts: SearchAttempt[] = [];

  // DEEP MODE: parallel fan-out across ALL 4 engines + RRF fusion
  if (mode === "deep" && !pinnedRaw) {
    const jobs: Array<Promise<ProviderCallResult>> = [];
    if (serperKey) jobs.push(callSerper(serperKey, query, maxResults, days, domains, gl, hl));
    if (exaKey) jobs.push(callExa(exaKey, query, maxResults, days, domains, exaType));
    if (tavilyKey) jobs.push(callTavily(tavilyKey, query, maxResults, days, domains));
    if (firecrawlKey) jobs.push(callFirecrawlSearch(firecrawlKey, query, maxResults, days, domains));
    if (jobs.length === 0) jobs.push(callTavily(null, query, maxResults, days, domains));

    const settled = await Promise.all(jobs);
    for (const r of settled) {
      attempts.push({ provider: r.provider, status: r.error ?? r.status, count: r.results.length, detail: r.ok ? undefined : r.detail });
    }
    const fused = fuseRRF(settled, maxResults);
    const providersUsed = settled.filter((r) => r.ok && r.results.length > 0).map((r) => r.provider);
    if (fused.length > 0) {
      const bodyOut: Record<string, unknown> = {
        action: "search", mode: "deep", version: 14,
        provider_used: providersUsed.join("+"), providers_used: providersUsed,
        query, filters: filtersMeta, free_only: true, cached: false, attempts, results: fused,
      };
      await writeCache(searchCacheKey, bodyOut.provider_used as string, bodyOut);
      return jsonResponse(bodyOut, 200, cors);
    }
  }

  // AUTO / PINNED ORDER: Serper -> Exa -> Tavily -> Firecrawl v2 -> Tavily keyless -> Wikipedia
  const tryProvider = (p: string) => !pinnedRaw || pinnedRaw === p;
  let lastStatus = 0;
  let lastDetail = "";

  if (tryProvider("serper") && serperKey) {
    const r = await callSerper(serperKey, query, maxResults, days, domains, gl, hl);
    attempts.push({ provider: "serper", status: r.error ?? r.status, count: r.results.length, detail: r.ok ? undefined : r.detail });
    if (r.ok) {
      const out = { action: "search", mode, version: 14, provider_used: "serper", providers_used: ["serper"], query, filters: filtersMeta, free_only: true, cached: false, attempts, results: r.results.map((x) => ({ ...x, sources: ["serper"] })) };
      if (!pinnedRaw) await writeCache(searchCacheKey, "serper", out);
      return jsonResponse(out, 200, cors);
    }
    lastStatus = r.status; lastDetail = r.detail ?? "";
    if (pinnedRaw === "serper") return jsonResponse({ error: "search_error", provider: "serper", status: r.status, detail: lastDetail, attempts }, r.status >= 400 && r.status < 600 ? r.status : 502, cors);
  }

  if (tryProvider("exa") && exaKey) {
    const r = await callExa(exaKey, query, maxResults, days, domains, exaType);
    attempts.push({ provider: "exa", status: r.error ?? r.status, count: r.results.length, detail: r.ok ? undefined : r.detail });
    if (r.ok) {
      const out = { action: "search", mode, version: 14, provider_used: "exa", providers_used: ["exa"], query, filters: filtersMeta, free_only: true, cached: false, attempts, results: r.results.map((x) => ({ ...x, sources: ["exa"] })) };
      if (!pinnedRaw) await writeCache(searchCacheKey, "exa", out);
      return jsonResponse(out, 200, cors);
    }
    lastStatus = r.status; lastDetail = r.detail ?? "";
    if (pinnedRaw === "exa") return jsonResponse({ error: "search_error", provider: "exa", status: r.status, detail: lastDetail, attempts }, r.status >= 400 && r.status < 600 ? r.status : 502, cors);
  }

  if (tryProvider("tavily") && tavilyKey) {
    const r = await callTavily(tavilyKey, query, maxResults, days, domains);
    attempts.push({ provider: "tavily", status: r.error ?? r.status, count: r.results.length, detail: r.ok ? undefined : r.detail });
    if (r.ok) {
      const out = { action: "search", mode, version: 14, provider_used: "tavily", providers_used: ["tavily"], query, filters: filtersMeta, free_only: true, cached: false, attempts, results: r.results.map((x) => ({ ...x, sources: ["tavily"] })) };
      if (!pinnedRaw) await writeCache(searchCacheKey, "tavily", out);
      return jsonResponse(out, 200, cors);
    }
    lastStatus = r.status; lastDetail = r.detail ?? "";
    if (pinnedRaw === "tavily") return jsonResponse({ error: "search_error", provider: "tavily", status: r.status, detail: lastDetail, attempts }, r.status >= 400 && r.status < 600 ? r.status : 502, cors);
  }

  if (tryProvider("firecrawl") && firecrawlKey) {
    const r = await callFirecrawlSearch(firecrawlKey, query, maxResults, days, domains);
    attempts.push({ provider: "firecrawl", status: r.error ?? r.status, count: r.results.length, detail: r.ok ? undefined : r.detail });
    if (r.ok) {
      const out = { action: "search", mode, version: 14, provider_used: "firecrawl", providers_used: ["firecrawl"], query, filters: filtersMeta, free_only: true, cached: false, attempts, results: r.results.map((x) => ({ ...x, sources: ["firecrawl"] })) };
      if (!pinnedRaw) await writeCache(searchCacheKey, "firecrawl", out);
      return jsonResponse(out, 200, cors);
    }
    lastStatus = r.status; lastDetail = r.detail ?? "";
    if (pinnedRaw === "firecrawl") return jsonResponse({ error: "search_error", provider: "firecrawl", status: r.status, detail: lastDetail, attempts }, r.status >= 400 && r.status < 600 ? r.status : 502, cors);
  }

  const rk = await callTavily(null, query, maxResults, days, domains);
  attempts.push({ provider: "tavily_keyless", status: rk.error ?? rk.status, count: rk.results.length, detail: rk.ok ? undefined : rk.detail });
  if (rk.ok) {
    return jsonResponse({ action: "search", mode, version: 14, provider_used: "tavily_keyless", providers_used: ["tavily_keyless"], query, filters: filtersMeta, free_only: true, cached: false, attempts, results: rk.results.map((x) => ({ ...x, sources: ["tavily_keyless"] })) }, 200, cors);
  }

  const wikiLang = detectWikiLang(query);
  const wikiUrl = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=${maxResults}&format=json`;
  const rw = await fetchJsonWithTimeout(wikiUrl, { method: "GET", headers: { "User-Agent": "DEBO-JumpOff/1.0" } });
  const wikiQuery = rw.data?.query as { search?: Array<{ title?: string; pageid?: number; snippet?: string; timestamp?: string }> } | undefined;
  if (rw.ok && Array.isArray(wikiQuery?.search) && wikiQuery!.search!.length > 0) {
    attempts.push({ provider: `wikipedia_${wikiLang}`, status: rw.status, count: wikiQuery!.search!.length });
    const results: SearchResultItem[] = wikiQuery!.search!.map((item) => ({
      title: String(item.title ?? ""),
      url: `https://${wikiLang}.wikipedia.org/?curid=${item.pageid ?? ""}`,
      snippet: stripHtml(String(item.snippet ?? "")),
      published_date: typeof item.timestamp === "string" ? item.timestamp : null,
      sources: [`wikipedia_${wikiLang}`],
    }));
    return jsonResponse({ action: "search", mode, version: 14, provider_used: `wikipedia_${wikiLang}_fallback`, providers_used: [`wikipedia_${wikiLang}`], query, filters: filtersMeta, free_only: true, cached: false, attempts, results }, 200, cors);
  }
  attempts.push({ provider: `wikipedia_${wikiLang}`, status: rw.error ?? rw.status, detail: rw.snippet ?? "" });

  return jsonResponse(
    { error: "all_free_search_providers_exhausted", detail: lastDetail || rk.detail || "All search providers failed.", last_status: lastStatus || rk.status, attempts, free_only: true },
    lastStatus === 429 || lastStatus === 402 ? 429 : (lastStatus || 502),
    cors,
  );
});
