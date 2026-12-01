import http from 'node:http';
import crypto from 'node:crypto';

const PORT = Number(process.env.PORT || 8787);
const ORIGIN_RAW = process.env.ALLOWED_ORIGIN || '';
const ORIGIN = ORIGIN_RAW.endsWith('/') ? ORIGIN_RAW.slice(0, -1) : ORIGIN_RAW;
const ACCESS = process.env.MRAI_ACCESS_TOKEN || '';
const API_KEY = process.env.LLM_API_KEY || '';
const API_BASE_RAW = process.env.LLM_API_BASE_URL || 'https://api.openai.com/v1';
const API_BASE = API_BASE_RAW.endsWith('/') ? API_BASE_RAW.slice(0, -1) : API_BASE_RAW;
const MODEL = process.env.LLM_MODEL || 'gpt-4o-mini';
const WINDOW = 60000, LIMIT = Number(process.env.RATE_LIMIT_PER_MINUTE || 20);
const hits = new Map();

function equalToken(header) {
  if (!ACCESS || ACCESS.length < 32 || !header?.startsWith('Bearer ')) return false;
  const a = Buffer.from(header.slice(7)), b = Buffer.from(ACCESS);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const cors = {};
  if (ORIGIN && origin === ORIGIN) {
    cors['Access-Control-Allow-Origin'] = ORIGIN;
    cors['Access-Control-Allow-Headers'] = 'Content-Type, Authorization';
    cors['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    cors.Vary = 'Origin';
  }
  const send = (code, data) => {
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...cors });
    res.end(JSON.stringify(data));
  };
  if (ORIGIN && origin && origin !== ORIGIN) return send(403, { error: 'Origin not allowed.' });
  if (req.method === 'OPTIONS') {
    if (!ORIGIN || origin !== ORIGIN) return send(403, { error: 'Origin not allowed.' });
    res.writeHead(204, cors); return res.end();
  }
  if (req.method === 'GET' && req.url === '/health') {
    return send(200, { ok: true, service: 'mrai-secure-chat-proxy', accessControlConfigured: Boolean(ORIGIN && ACCESS.length >= 32), chatProviderConfigured: Boolean(API_KEY) });
  }
  if (!req.url.startsWith('/api/')) return send(404, { error: 'Not found.' });
  if (!ORIGIN) return send(503, { error: 'Set ALLOWED_ORIGIN in server environment.' });
  if (!equalToken(req.headers.authorization)) return send(401, { error: 'Access denied. Check the M.R AI access token.' });

  const ip = req.socket.remoteAddress || 'unknown';
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < WINDOW);
  if (recent.length >= LIMIT) return send(429, { error: 'Rate limit exceeded.' });
  recent.push(now); hits.set(ip, recent);

  if (req.method === 'GET' && req.url === '/api/local-media/status') {
    return send(200, { configured: false, connected: false, message: 'Local media engine will be reconnected in the media phase.' });
  }
  if (req.method !== 'POST' || req.url !== '/api/chat') {
    return send(503, { error: 'This endpoint will be enabled in a later M.R AI media phase.' });
  }
  if (!API_KEY) return send(503, { error: 'Chat provider is not configured. No paid API has been activated.' });
  if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) return send(415, { error: 'Content-Type must be application/json.' });

  let raw = '';
  try {
    for await (const chunk of req) {
      raw += chunk;
      if (Buffer.byteLength(raw) > 32 * 1024) return send(413, { error: 'Request too large.' });
    }
    const input = JSON.parse(raw || '{}');
    if (typeof input.message !== 'string' || !input.message.trim() || input.message.length > 12000) {
      return send(400, { error: 'A message between 1 and 12000 characters is required.' });
    }
    const history = Array.isArray(input.history) ? input.history.slice(-8)
      .filter(x => x && ['user','ai','assistant'].includes(x.role) && typeof x.text === 'string')
      .map(x => ({ role: x.role === 'ai' ? 'assistant' : x.role, content: x.text.slice(0, 1800) })) : [];
    const upstream = await fetch(`${API_BASE}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, messages: [
        { role: 'system', content: `You are M.R AI. Respond in language code ${String(input.language || 'en').slice(0, 12)} unless the user requests otherwise. Be accurate and distinguish uncertainty.` },
        ...history, { role: 'user', content: input.message }
      ], temperature: 0.4 }),
      signal: AbortSignal.timeout(40000)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return send(502, { error: data?.error?.message || 'Model provider request failed.' });
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) return send(502, { error: 'Model provider returned no text.' });
    return send(200, { reply: reply.trim(), model: MODEL });
  } catch (e) {
    return send(400, { error: e.name === 'TimeoutError' ? 'Model request timed out.' : 'Invalid request or model service unavailable.' });
  }
});
server.listen(PORT, () => console.log(`M.R AI secure proxy listening on ${PORT}`));
