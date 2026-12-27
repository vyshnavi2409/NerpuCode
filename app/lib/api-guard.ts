const WINDOW_MS = 60_000;
const MAX_REQUESTS_DEFAULT = 60;
type State = { count: number; expires: number; clients: Map<string, number> };
const root = globalThis as typeof globalThis & { __nerpuApiRateWindow?: State };

function configuredLimit(name: string, fallback: number): number {
  const n = Number(process.env[name]);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

// Best-effort per-instance protection; a distributed deployment must also
// configure its gateway/platform rate limit, which cannot be bypassed by
// restarting or switching instances.
export function guardApiRequest(req: Request, maxBytes = 32_768): Response | null {
  const size = Number(req.headers.get("content-length"));
  if (Number.isFinite(size) && size > maxBytes) {
    return Response.json({ error: "Request is too large." }, { status: 413 });
  }
  const now = Date.now();
  let state = root.__nerpuApiRateWindow;
  if (!state || state.expires <= now) {
    state = { count: 0, expires: now + WINDOW_MS, clients: new Map() };
    root.__nerpuApiRateWindow = state;
  }
  const max = configuredLimit("SARVAM_REQUESTS_PER_MINUTE", MAX_REQUESTS_DEFAULT);
  // Enable this only behind a proxy that overwrites the named header.
  const proxyHeader = process.env.TRUSTED_CLIENT_IP_HEADER;
  const client = proxyHeader ? req.headers.get(proxyHeader)?.split(",")[0].trim().slice(0, 128) : null;
  const clientCount = client ? state.clients.get(client) ?? 0 : 0;
  const clientMax = configuredLimit("SARVAM_CLIENT_REQUESTS_PER_MINUTE", 15);
  if (state.count >= max || (client && clientCount >= clientMax)) {
    return Response.json({ error: "Too many requests. Please wait a minute and retry." }, {
      status: 429,
      headers: { "Retry-After": String(Math.max(1, Math.ceil((state.expires - now) / 1000))) },
    });
  }
  state.count++;
  if (client) state.clients.set(client, clientCount + 1);
  return null;
}

export function timedSignal(req: Request): AbortSignal {
  return AbortSignal.any([req.signal, AbortSignal.timeout(30_000)]);
}
