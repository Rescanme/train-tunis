// Supabase Edge Function: linkedin-publish (v3 — ZERO-DEPENDENCY, ES256-safe auth, R-001 guarded, case-safe secrets)
// Supports BOTH free LinkedIn publishing paths:
//   1) Buffer Free GraphQL API (recommended — 0 EUR, works for Personal Profile AND Company Page, no LinkedIn review)
//      Secrets: BUFFER_API_KEY or Buffer_api_key (+ optional BUFFER_LINKEDIN_CHANNEL_ID)
//   2) Official LinkedIn Posts API (/rest/posts — 0 EUR, self-serve for Personal Profile w_member_social)
//      Secrets: LINKEDIN_ACCESS_TOKEN (+ optional LINKEDIN_AUTHOR_URN, LINKEDIN_VERSION default "202611")
//
// Safety (R-001): dry_run defaults to true. Real publishing requires dry_run: false AND explicit owner_go.
// Actions: "status" | "list_channels" | "publish" (default)

const BUFFER_GQL_URL = "https://api.buffer.com";
const LINKEDIN_POSTS_URL = "https://api.linkedin.com/rest/posts";
const LINKEDIN_USERINFO_URL = "https://api.linkedin.com/v2/userinfo";
const DEFAULT_LINKEDIN_VERSION = "202611";
const MAX_LINKEDIN_CHARS = 3000;
const REQUEST_TIMEOUT_MS = 20_000;
const ALLOWED_BUFFER_MODES = new Set(["addToQueue", "shareNext", "shareNow", "customScheduled"]);

function readEnvAny(...names: string[]): string {
  for (const n of names) {
    const v = Deno.env.get(n)?.trim();
    if (v) return v;
  }
  return "";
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
      return { ok: false, status: 401, detail: `Jeton invalide ou expiré (HTTP ${res.status}).` };
    }
    const user = (await res.json()) as { id?: string };
    if (!user?.id) return { ok: false, status: 401, detail: "Utilisateur introuvable." };
    return { ok: true, userId: user.id, jwt };
  } catch (err) {
    return { ok: false, status: 401, detail: err instanceof Error ? err.message : "Échec de vérification de la session." };
  }
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function escapeLinkedInLittleText(text: string): string {
  // LinkedIn Posts API "little text" reserves: ( ) [ ] { } < > @ | * _ ~ \
  return text.replace(/([\\()[\]{}<>@|*_~])/g, "\\$1");
}

function restHeaders(userJwt: string): Record<string, string> | null {
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (serviceKey) return { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  if (anonKey) return { apikey: anonKey, Authorization: `Bearer ${userJwt}` };
  return null;
}

async function logPublication(
  userJwt: string,
  entry: { canal: string; target: string; content: string; permalink: string | null; owner_go: string },
): Promise<boolean> {
  const url = Deno.env.get("SUPABASE_URL");
  const headers = restHeaders(userJwt);
  if (!url || !headers) return false;
  try {
    const res = await fetch(`${url}/rest/v1/debo_publications`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify({
        canal: entry.canal,
        target: entry.target,
        content: entry.content,
        permalink: entry.permalink,
        owner_go: entry.owner_go,
        published_at: new Date().toISOString(),
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

async function bufferGraphQL(apiKey: string, query: string, variables?: Record<string, unknown>) {
  const res = await fetchWithTimeout(BUFFER_GQL_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(variables ? { query, variables } : { query }),
  });
  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = null;
  }
  return { httpStatus: res.status, ok: res.ok, json, rawSnippet: text.slice(0, 300) };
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
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    payload = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "invalid_json", detail: "Corps JSON invalide." }, 400, cors);
  }

  const bufferKey = readEnvAny("BUFFER_API_KEY", "Buffer_api_key", "buffer_api_key", "Buffer_API_KEY");
  const defaultBufferChannel = readEnvAny("BUFFER_LINKEDIN_CHANNEL_ID", "Buffer_linkedin_channel_id");
  const linkedinToken = readEnvAny("LINKEDIN_ACCESS_TOKEN", "LinkedIn_access_token", "linkedin_access_token");
  const defaultLinkedinUrn = readEnvAny("LINKEDIN_AUTHOR_URN", "LinkedIn_author_urn");
  const linkedinVersion = readEnvAny("LINKEDIN_VERSION") || DEFAULT_LINKEDIN_VERSION;

  const action = typeof payload.action === "string" ? payload.action.trim() : "publish";

  if (action === "status") {
    return jsonResponse(
      {
        buffer_configured: Boolean(bufferKey),
        buffer_default_channel_set: Boolean(defaultBufferChannel),
        linkedin_direct_configured: Boolean(linkedinToken),
        linkedin_author_urn_set: Boolean(defaultLinkedinUrn),
        linkedin_version: linkedinVersion,
        recommended_provider: "buffer",
        free_only: true,
        r001_dry_run_default: true,
      },
      200,
      cors,
    );
  }

  if (action === "list_channels") {
    if (!bufferKey) {
      return jsonResponse({ error: "missing_secret", detail: "Ajoutez BUFFER_API_KEY (ou Buffer_api_key) dans Supabase Secrets." }, 400, cors);
    }
    const orgRes = await bufferGraphQL(bufferKey, `query { account { id organizations { id name } } }`);
    if (!orgRes.ok || !orgRes.json || Array.isArray(orgRes.json.errors)) {
      return jsonResponse({ error: "buffer_error", status: orgRes.httpStatus, detail: orgRes.json?.errors ?? orgRes.rawSnippet }, 502, cors);
    }
    const account = ((orgRes.json.data as Record<string, unknown> | undefined)?.account ?? {}) as Record<string, unknown>;
    const orgs = Array.isArray(account.organizations) ? account.organizations : [];
    const results: Array<Record<string, unknown>> = [];
    for (const org of orgs) {
      const o = (org ?? {}) as Record<string, unknown>;
      const orgId = typeof o.id === "string" ? o.id : "";
      if (!orgId) continue;
      const chRes = await bufferGraphQL(
        bufferKey,
        `query GetChannels($orgId: ID!) { channels(input: { organizationId: $orgId }) { id name displayName service isQueuePaused } }`,
        { orgId },
      );
      const channels = (((chRes.json?.data as Record<string, unknown> | undefined)?.channels) ?? []) as unknown[];
      results.push({ organization_id: orgId, organization_name: o.name ?? null, channels });
    }
    return jsonResponse({ provider: "buffer", organizations: results }, 200, cors);
  }

  if (action !== "publish") {
    return jsonResponse({ error: "invalid_action", detail: "Actions valides : status, list_channels, publish." }, 400, cors);
  }

  const text = typeof payload.text === "string" ? payload.text.trim() : "";
  if (!text) return jsonResponse({ error: "missing_text", detail: "Champ 'text' requis." }, 400, cors);
  if (text.length > MAX_LINKEDIN_CHARS) {
    return jsonResponse({ error: "text_too_long", detail: `LinkedIn limite les posts à ${MAX_LINKEDIN_CHARS} caractères (${text.length} reçus).` }, 400, cors);
  }

  const requestedProvider = typeof payload.provider === "string" ? payload.provider.trim().toLowerCase() : "";
  const provider =
    requestedProvider === "buffer" || requestedProvider === "linkedin"
      ? requestedProvider
      : (bufferKey ? "buffer" : (linkedinToken ? "linkedin" : "buffer"));

  const dryRun = payload.dry_run !== false;
  const rawOwnerGo = payload.owner_go;
  const ownerGoLabel =
    typeof rawOwnerGo === "string" && rawOwnerGo.trim().length > 0
      ? rawOwnerGo.trim()
      : (rawOwnerGo === true ? `approved_by:${auth.userId}` : "");

  if (dryRun) {
    return jsonResponse(
      {
        dry_run: true,
        r001_guard: "Aucune publication envoyée (dry_run=true). Passer dry_run: false et owner_go pour publier.",
        provider,
        configured: provider === "buffer" ? Boolean(bufferKey) : Boolean(linkedinToken),
        char_count: text.length,
        preview_escaped_linkedin: provider === "linkedin" ? escapeLinkedInLittleText(text) : undefined,
      },
      200,
      cors,
    );
  }

  if (!ownerGoLabel) {
    return jsonResponse(
      { error: "r001_owner_go_required", detail: "R-001 : publication bloquée sans validation explicite ('owner_go')." },
      403,
      cors,
    );
  }

  if (provider === "buffer") {
    if (!bufferKey) {
      return jsonResponse({ error: "missing_secret", detail: "Ajoutez BUFFER_API_KEY (ou Buffer_api_key) dans Supabase Secrets." }, 400, cors);
    }
    const channelId = (typeof payload.channel_id === "string" && payload.channel_id.trim()) || defaultBufferChannel;
    if (!channelId) {
      return jsonResponse(
        { error: "missing_channel_id", detail: "Fournissez 'channel_id' (ou le secret BUFFER_LINKEDIN_CHANNEL_ID). Appelez action='list_channels' pour le trouver." },
        400,
        cors,
      );
    }
    const saveToDraft = payload.save_to_draft === true;
    const rawMode = typeof payload.mode === "string" ? payload.mode.trim() : "addToQueue";
    const mode = ALLOWED_BUFFER_MODES.has(rawMode) ? rawMode : "addToQueue";
    const dueAt = typeof payload.due_at === "string" && payload.due_at.trim() ? payload.due_at.trim() : null;
    if (mode === "customScheduled" && !dueAt) {
      return jsonResponse({ error: "missing_due_at", detail: "Champ 'due_at' (ISO 8601 UTC) requis pour customScheduled." }, 400, cors);
    }

    const inputObj: Record<string, unknown> = {
      text,
      channelId,
      schedulingType: "automatic",
      mode,
    };
    if (saveToDraft) inputObj.saveToDraft = true;
    if (dueAt) inputObj.dueAt = dueAt;

    const mutation = `
      mutation CreateLinkedInPost($input: CreatePostInput!) {
        createPost(input: $input) {
          __typename
          ... on PostActionSuccess {
            post { id text status }
          }
          ... on MutationError {
            message
          }
        }
      }
    `;
    const gRes = await bufferGraphQL(bufferKey, mutation, { input: inputObj });
    if (!gRes.ok || !gRes.json || Array.isArray(gRes.json.errors)) {
      return jsonResponse({ error: "buffer_api_error", status: gRes.httpStatus, detail: gRes.json?.errors ?? gRes.rawSnippet }, 502, cors);
    }
    const createPost = ((gRes.json.data as Record<string, unknown> | undefined)?.createPost ?? {}) as Record<string, unknown>;
    if (createPost.__typename === "MutationError") {
      return jsonResponse({ error: "buffer_mutation_error", detail: createPost.message ?? "Refus Buffer." }, 400, cors);
    }
    const post = (createPost.post ?? {}) as Record<string, unknown>;
    const postId = typeof post.id === "string" ? post.id : null;
    const logged = await logPublication(auth.jwt, {
      canal: saveToDraft ? "linkedin_buffer_draft" : "linkedin_buffer",
      target: channelId,
      content: text,
      permalink: postId ? `buffer:${postId}` : null,
      owner_go: ownerGoLabel,
    });
    return jsonResponse(
      { ok: true, provider: "buffer", save_to_draft: saveToDraft, mode, post, logged_to_db: logged },
      200,
      cors,
    );
  }

  // Official LinkedIn Posts API path
  if (!linkedinToken) {
    return jsonResponse({ error: "missing_secret", detail: "Ajoutez LINKEDIN_ACCESS_TOKEN dans Supabase Secrets." }, 400, cors);
  }
  let authorUrn = (typeof payload.author_urn === "string" && payload.author_urn.trim()) || defaultLinkedinUrn;
  if (!authorUrn) {
    const uiRes = await fetchWithTimeout(LINKEDIN_USERINFO_URL, {
      method: "GET",
      headers: { Authorization: `Bearer ${linkedinToken}` },
    });
    if (!uiRes.ok) {
      return jsonResponse(
        { error: "linkedin_userinfo_failed", status: uiRes.status, detail: "Impossible de lire /v2/userinfo : ajoutez LINKEDIN_AUTHOR_URN (urn:li:person:... ou urn:li:organization:...)." },
        502,
        cors,
      );
    }
    const ui = (await uiRes.json()) as { sub?: string };
    if (!ui?.sub) {
      return jsonResponse({ error: "linkedin_sub_missing", detail: "Champ 'sub' absent de /v2/userinfo." }, 502, cors);
    }
    authorUrn = `urn:li:person:${ui.sub}`;
  }

  const body = {
    author: authorUrn,
    commentary: escapeLinkedInLittleText(text),
    visibility: "PUBLIC",
    distribution: {
      feedDistribution: "MAIN_FEED",
      targetEntities: [],
      thirdPartyDistributionChannels: [],
    },
    lifecycleState: "PUBLISHED",
    isReshareDisabledByAuthor: false,
  };

  const liRes = await fetchWithTimeout(LINKEDIN_POSTS_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${linkedinToken}`,
      "Linkedin-Version": linkedinVersion,
      "X-Restli-Protocol-Version": "2.0.0",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  if (!liRes.ok) {
    const errText = await liRes.text().catch(() => "");
    return jsonResponse({ error: "linkedin_api_error", status: liRes.status, detail: errText.slice(0, 400) }, liRes.status, cors);
  }
  const postUrn = liRes.headers.get("x-restli-id") ?? null;
  const permalink = postUrn ? `https://www.linkedin.com/feed/update/${postUrn}/` : null;
  const logged = await logPublication(auth.jwt, {
    canal: "linkedin_api",
    target: authorUrn,
    content: text,
    permalink,
    owner_go: ownerGoLabel,
  });
  return jsonResponse({ ok: true, provider: "linkedin", author_urn: authorUrn, post_urn: postUrn, permalink, logged_to_db: logged }, 201, cors);
});
