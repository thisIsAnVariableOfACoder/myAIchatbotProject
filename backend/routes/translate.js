const express = require('express');
const https = require('https');
const router = express.Router();

const ALLOWED_TARGETS = new Set(['vi', 'en', 'ja', 'ko', 'zh-CN', 'es', 'fr', 'de']);
const cache = new Map();
const MAX_TEXTS = 50;
const MAX_CHARS = 5000;
const SENTINEL = '@@@CGCBATCH@@@';
const SENTINEL_SPLIT = /@@@\s*CGCBATCH\s*@@@/i;
const GROUP_MAX_ITEMS = 20;
const GROUP_MAX_CHARS = 1800;
const PER_ITEM_CONCURRENCY = 6;
const CACHE_MAX_ENTRIES = 10000;

function cacheSet(key, value) {
  if (cache.size > CACHE_MAX_ENTRIES) {
    // Evict the oldest ~20% instead of flushing everything (Map keeps insertion order).
    let evicted = 0;
    for (const oldestKey of cache.keys()) {
      cache.delete(oldestKey);
      evicted += 1;
      if (evicted >= 2000) break;
    }
  }
  cache.set(key, value);
}

function hasVietnamese(text) {
  return /[àáảãạăâèéẻẽẹêìíỉĩịòóỏõọôơùúủũụưừứửữựỳýỷỹỵđ]/i.test(String(text || ''));
}

function detectSource(source, text) {
  if (source && source !== 'auto') return source;
  return hasVietnamese(text) ? 'vi' : 'en';
}

function httpsGetJsonWithStatus(url, timeoutMs = 6000) {
  return new Promise((resolve) => {
    const req = https.get(url, { headers: { 'User-Agent': 'myAIchatbotProject/1.0' } }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json = null; }
        resolve({ statusCode: res.statusCode, json });
      });
    });
    req.on('error', () => resolve({ statusCode: 0, json: null }));
    req.setTimeout(timeoutMs, () => { req.destroy(); resolve({ statusCode: 0, json: null }); });
  });
}

function httpsGetJson(url, timeoutMs = 6000) {
  return httpsGetJsonWithStatus(url, timeoutMs).then(({ statusCode, json }) => (statusCode === 200 ? json : null));
}

function httpsPostJson(url, payload, timeoutMs = 20000) {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const parsedUrl = new URL(url);
    const req = https.request({
      hostname: parsedUrl.hostname,
      path: `${parsedUrl.pathname}${parsedUrl.search}`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body),
        Authorization: `Bearer ${process.env.GROQ_API_KEY || ''}`
      }
    }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
      res.on('end', () => {
        let json = null;
        try { json = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { json = null; }
        resolve({ statusCode: res.statusCode, json });
      });
    });
    req.on('error', () => resolve({ statusCode: 0, json: null }));
    req.setTimeout(timeoutMs, () => { req.destroy(); resolve({ statusCode: 0, json: null }); });
    req.write(body);
    req.end();
  });
}

let googleCooldownUntil = 0;

function stripAddedNumbering(sourceText, translatedText) {
  const source = String(sourceText || '');
  const translated = String(translatedText || '');
  if (/^\s*\d+\.\s/.test(source)) return translated;
  return translated.replace(/^\s*\d+\.\s+/, '');
}

async function translateViaLLM(texts, source, target) {
  if (!process.env.GROQ_API_KEY || !texts.length) return null;
  const baseUrl = String(process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
  const system = 'You are a professional translation engine. Translate every string into the target language, keeping meaning, tone and punctuation natural. Names of careers may be translated naturally. Return ONLY a JSON array of translated strings with exactly the same length and order as the input texts. Do not add numbering, explanations, markdown or any other text.';
  const user = JSON.stringify({ source, target, texts });
  const { statusCode, json } = await httpsPostJson(`${baseUrl}/chat/completions`, {
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
    temperature: 0,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ]
  }, 15000);
  if (statusCode !== 200) return null;
  const content = json?.choices?.[0]?.message?.content;
  if (typeof content !== 'string') return null;
  const start = content.indexOf('[');
  const end = content.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  let parsed;
  try { parsed = JSON.parse(content.slice(start, end + 1)); } catch { return null; }
  if (!Array.isArray(parsed) || parsed.length !== texts.length) return null;
  return parsed.map((value, index) => stripAddedNumbering(texts[index], String(value ?? '')));
}

async function translateViaMyMemory(text, source, target) {
  const detected = detectSource(source, text);
  if (detected === target) return text;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(detected)}|${encodeURIComponent(target)}`;
  const data = await httpsGetJson(url, 5000);
  const translated = data?.responseData?.translatedText;
  const status = String(data?.responseStatus || '');
  if (!translated || status === '403' || status === '429' || /MYMEMORY WARNING/i.test(translated)) return null;
  return stripAddedNumbering(text, translated);
}

async function translateViaGoogle(text, source, target) {
  const detected = detectSource(source, text);
  if (detected === target) return text;
  if (Date.now() < googleCooldownUntil) return null;
  const sl = detected === 'zh-CN' ? 'zh-CN' : detected;
  const tl = target === 'zh-CN' ? 'zh-CN' : target;
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sl)}&tl=${encodeURIComponent(tl)}&dt=t&q=${encodeURIComponent(text)}`;
  const { statusCode, json: data } = await httpsGetJsonWithStatus(url, 6000);
  if (statusCode === 429) {
    // Short cooldown: a 60s block forced every request onto slower fallbacks.
    googleCooldownUntil = Date.now() + 15000;
    return null;
  }
  if (!Array.isArray(data) || !Array.isArray(data[0])) return null;
  const translated = data[0].map((part) => (Array.isArray(part) ? part[0] : '')).join('');
  return translated ? stripAddedNumbering(text, translated) : null;
}

async function translateOneViaProviders(text, source, target, detected) {
  let translated = await translateViaGoogle(text, source, target);
  if (!translated) translated = await translateViaMyMemory(text, source, target);
  if (!translated) return null;
  const key = `${detected}|${target}|${text}`;
  cacheSet(key, translated);
  return translated;
}

function chunkGroup(items) {
  const groups = [];
  let current = [];
  let chars = 0;
  for (const item of items) {
    const len = item.text.length + SENTINEL.length + 2;
    if (current.length > 0 && (current.length >= GROUP_MAX_ITEMS || chars + len > GROUP_MAX_CHARS)) {
      groups.push(current);
      current = [];
      chars = 0;
    }
    current.push(item);
    chars += len;
  }
  if (current.length) groups.push(current);
  return groups;
}

async function translateGroupViaSentinel(group, source, target) {
  if (group.length === 1) {
    const item = group[0];
    const translated = await translateOneViaProviders(item.text, source, target, item.detected);
    return translated ? [translated] : null;
  }
  const joined = group.map((item) => item.text.split(SENTINEL).join('')).join(`\n${SENTINEL}\n`);
  const translatedJoined = await translateViaGoogle(joined, source, target);
  if (!translatedJoined) return null;
  const parts = translatedJoined.split(SENTINEL_SPLIT);
  if (parts.length !== group.length) return null;
  return parts.map((part, index) => {
    const cleaned = stripAddedNumbering(group[index].text, part.trim());
    const key = `${group[index].detected}|${target}|${group[index].text}`;
    cacheSet(key, cleaned);
    return cleaned;
  });
}

async function translateItemsWithLimitedConcurrency(items, source, target) {
  const results = new Array(items.length).fill(null);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      const item = items[index];
      results[index] = await translateOneViaProviders(item.text, source, target, item.detected);
    }
  }
  const workers = [];
  const workerCount = Math.min(PER_ITEM_CONCURRENCY, items.length);
  for (let i = 0; i < workerCount; i += 1) workers.push(worker());
  await Promise.all(workers);
  return results;
}

router.post('/', async (req, res) => {
  try {
    const target = String(req.body?.target || '').trim();
    const source = String(req.body?.source || 'auto').trim() || 'auto';
    const texts = Array.isArray(req.body?.texts) ? req.body.texts.slice(0, MAX_TEXTS) : [];

    if (!ALLOWED_TARGETS.has(target)) {
      return res.status(400).json({ success: false, error: 'Unsupported target language' });
    }
    if (!texts.length) return res.json({ success: true, data: { translations: [] } });

    const translations = new Array(texts.length);
    const pending = [];

    texts.forEach((raw, index) => {
      const text = String(raw ?? '').slice(0, MAX_CHARS);
      const detected = detectSource(source, text);
      if (!text || detected === target) {
        translations[index] = text;
        return;
      }
      const key = `${detected}|${target}|${text}`;
      if (cache.has(key)) {
        translations[index] = cache.get(key);
        return;
      }
      pending.push({ index, text, detected });
    });

    if (pending.length) {
      const bySource = new Map();
      for (const item of pending) {
        if (!bySource.has(item.detected)) bySource.set(item.detected, []);
        bySource.get(item.detected).push(item);
      }

      await Promise.all(Array.from(bySource.entries()).map(async ([detectedSource, items]) => {
        const groups = chunkGroup(items);
        const groupResults = await Promise.all(groups.map((group) => translateGroupViaSentinel(group, detectedSource, target)));
        const unresolved = [];
        groupResults.forEach((groupResult, groupIndex) => {
          const group = groups[groupIndex];
          if (groupResult) {
            group.forEach((item, itemIndex) => {
              translations[item.index] = groupResult[itemIndex];
            });
          } else {
            unresolved.push(...group);
          }
        });
        if (unresolved.length) {
          let stillUnresolved = unresolved;
          const llmChunks = [];
          for (let i = 0; i < unresolved.length; i += 25) {
            llmChunks.push(unresolved.slice(i, i + 25));
          }
          const llmResults = await Promise.all(llmChunks.map((chunk) => translateViaLLM(chunk.map((item) => item.text), detectedSource, target)));
          stillUnresolved = [];
          llmResults.forEach((llmResult, chunkIndex) => {
            const chunk = llmChunks[chunkIndex];
            if (llmResult) {
              chunk.forEach((item, itemIndex) => {
                const cleaned = llmResult[itemIndex];
                translations[item.index] = cleaned;
                const key = `${item.detected}|${target}|${item.text}`;
                cacheSet(key, cleaned);
              });
            } else {
              stillUnresolved.push(...chunk);
            }
          });
          if (stillUnresolved.length) {
            const perItem = await translateItemsWithLimitedConcurrency(stillUnresolved, detectedSource, target);
            stillUnresolved.forEach((item, itemIndex) => {
              translations[item.index] = perItem[itemIndex] || item.text;
            });
          }
        }
      }));
    }

    return res.json({ success: true, data: { translations } });
  } catch (error) {
    return res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
