/**
 * Example backend for AI prompt suggestions (Service Buddy — AI Marketing)
 *
 * Uses MODAL_API_KEY with an OpenAI-compatible Modal Model API / Endpoint.
 *
 * Env:
 *   MODAL_API_KEY          - Bearer token (or "tokenId.tokenSecret" proxy style)
 *   MODAL_BASE_URL         - e.g. https://YOUR-ENDPOINT.modal.run/v1
 *   MODAL_MODEL            - model name on the endpoint (default: muse / gpt-ish)
 *
 * Mount in Express:
 *   app.post('/api/ai-suggest', require('./api-ai-suggest.example'))
 *
 * Or deploy this as a Modal web endpoint that reads the same env.
 */

const MODAL_API_KEY = process.env.MODAL_API_KEY || '';
const MODAL_BASE_URL = (process.env.MODAL_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const MODAL_MODEL = process.env.MODAL_MODEL || 'gpt-4o-mini';

async function handler(req, res) {
  // Express-style; adapt for your framework
  if (req.method && req.method !== 'POST') {
    res.statusCode = 405;
    return res.end('Method Not Allowed');
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (_) { body = {}; }
  }
  body = body || {};

  const service = String(body.service || 'Carpentry').slice(0, 60);
  const business = String(body.business || 'Kap Carpentry').slice(0, 60);
  const count = Math.min(Math.max(Number(body.count) || 4, 2), 6);
  const maxLen = Math.min(Math.max(Number(body.maxLen) || 140, 60), 200);

  if (!MODAL_API_KEY) {
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    return res.end(JSON.stringify({
      error: 'MODAL_API_KEY not configured',
      suggestions: fallback(service, business, count)
    }));
  }

  const system = [
    'You write short promotional ad lines for local service businesses.',
    'Return ONLY a JSON array of objects: [{"label":"short chip text","prompt":"full ad under ' + maxLen + ' chars"}].',
    'Every prompt MUST include the exact service name and the business name.',
    'Tone: friendly, clear, action-oriented. No hashtags. No quotes around the whole array.'
  ].join(' ');

  const user = [
    'Business: ' + business,
    'Service: ' + service,
    'Write ' + count + ' different ad prompts for a "Text to Poster" marketing tool.',
    'Each prompt must mention "' + service + '" and "' + business + '".'
  ].join('\n');

  try {
    const r = await fetch(MODAL_BASE_URL + '/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + MODAL_API_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: MODAL_MODEL,
        temperature: 0.8,
        max_tokens: 500,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user }
        ]
      })
    });

    if (!r.ok) {
      const errText = await r.text();
      console.error('Modal/Muse API error', r.status, errText);
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({
        error: 'Upstream AI error',
        suggestions: fallback(service, business, count)
      }));
    }

    const data = await r.json();
    const content = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) || '';
    let suggestions = parseSuggestions(content, service, business, maxLen);

    if (!suggestions.length) {
      suggestions = fallback(service, business, count);
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ suggestions, source: 'modal' }));
  } catch (err) {
    console.error(err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({
      error: String(err && err.message || err),
      suggestions: fallback(service, business, count)
    }));
  }
}

function parseSuggestions(content, service, business, maxLen) {
  const out = [];
  const trimmed = String(content || '').trim();
  // Try raw JSON array
  try {
    const start = trimmed.indexOf('[');
    const end = trimmed.lastIndexOf(']');
    if (start >= 0 && end > start) {
      const arr = JSON.parse(trimmed.slice(start, end + 1));
      if (Array.isArray(arr)) {
        arr.forEach(function (item) {
          let prompt = '';
          let label = '';
          if (typeof item === 'string') {
            prompt = item.trim();
            label = prompt;
          } else if (item && typeof item === 'object') {
            prompt = String(item.prompt || item.text || '').trim();
            label = String(item.label || prompt).trim();
          }
          if (!prompt) return;
          if (prompt.toLowerCase().indexOf(service.toLowerCase()) === -1) {
            prompt = service + ': ' + prompt;
          }
          if (prompt.toLowerCase().indexOf(business.toLowerCase()) === -1) {
            prompt = business + ' — ' + prompt;
          }
          prompt = prompt.slice(0, maxLen);
          label = (label || prompt).slice(0, 48);
          out.push({ label: label, prompt: prompt });
        });
      }
    }
  } catch (_) { /* ignore */ }

  // Line fallback
  if (!out.length) {
    trimmed.split(/\n+/).forEach(function (line) {
      line = line.replace(/^[\d\-\*\.]+\s*/, '').replace(/^["']|["']$/g, '').trim();
      if (line.length < 20) return;
      if (line.toLowerCase().indexOf(service.toLowerCase()) === -1) {
        line = service + ': ' + line;
      }
      if (line.toLowerCase().indexOf(business.toLowerCase()) === -1) {
        line = business + ' — ' + line;
      }
      out.push({
        label: line.slice(0, 42) + (line.length > 42 ? '…' : ''),
        prompt: line.slice(0, maxLen)
      });
    });
  }
  return out.slice(0, 6);
}

function fallback(service, business, count) {
  const list = [
    { label: service + ' · free estimate', prompt: business + ' — expert ' + service.toLowerCase() + '. Free estimates. Message us today!' },
    { label: 'Quality ' + service, prompt: 'Quality ' + service.toLowerCase() + ' by ' + business + '. On time, fair prices. Book a free consult.' },
    { label: 'Transform your space', prompt: business + ' ' + service + ': transform your space this week. Message for a quote.' },
    { label: 'Book ' + business, prompt: 'Need ' + service.toLowerCase() + '? Book ' + business + ' today — free on-site estimate.' }
  ];
  return list.slice(0, count);
}

// CommonJS export for Express / Node
if (typeof module !== 'undefined' && module.exports) {
  module.exports = handler;
  module.exports.fallback = fallback;
}

// Optional: bare Node HTTP server for quick test
// node api-ai-suggest.example.js
if (require.main === module) {
  const http = require('http');
  const server = http.createServer(async (req, res) => {
    if (req.url === '/api/ai-suggest' && req.method === 'POST') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      try { req.body = JSON.parse(raw || '{}'); } catch (_) { req.body = {}; }
      return handler(req, res);
    }
    res.statusCode = 404;
    res.end('Not found');
  });
  const port = process.env.PORT || 3456;
  server.listen(port, () => console.log('AI suggest listening on http://localhost:' + port + '/api/ai-suggest'));
}
