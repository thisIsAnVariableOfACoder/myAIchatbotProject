import { API_BASE, IS_OFFLINE } from './config';

const STORAGE_KEY = 'cgc-translations-v1';
const MAX_CACHE_ENTRIES = 2000;
const FLUSH_DELAY_MS = 30;
const CHUNK_MAX_ITEMS = 30;
const CHUNK_MAX_CHARS = 1500;
const FALLBACK_CONCURRENCY = 6;

const memoryCache = new Map();
const inflight = new Map();
const pendingGroups = new Map();
let storageCache = null;
let flushTimer = null;
let persistTimer = null;

function loadStorageCache() {
  if (storageCache) return storageCache;
  try {
    storageCache = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    if (!storageCache || typeof storageCache !== 'object') storageCache = {};
  } catch {
    storageCache = {};
  }
  return storageCache;
}

function persistStorageCache() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      const store = loadStorageCache();
      const keys = Object.keys(store);
      if (keys.length > MAX_CACHE_ENTRIES) {
        for (let i = 0; i < keys.length - MAX_CACHE_ENTRIES; i += 1) delete store[keys[i]];
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
    }
  }, 400);
}

function cacheKey(source, target, text) {
  return `${source}|${target}|${text}`;
}

function getCached(source, target, text) {
  const key = cacheKey(source, target, text);
  if (memoryCache.has(key)) return memoryCache.get(key);
  const stored = loadStorageCache()[key];
  if (typeof stored === 'string') {
    memoryCache.set(key, stored);
    return stored;
  }
  return null;
}

function setCached(source, target, text, translated) {
  const key = cacheKey(source, target, text);
  memoryCache.set(key, translated);
  loadStorageCache()[key] = translated;
  persistStorageCache();
}

function hasVietnamese(text) {
  return /[àáảãạăâèéẻẽẹêìíỉĩịòóỏõọôơùúủũụưừứửữựỳýỷỹỵđ]/i.test(String(text || ''));
}

export function detectSource(source, text) {
  if (source && source !== 'auto') return source;
  return hasVietnamese(text) ? 'vi' : 'en';
}

function stripAddedNumbering(sourceText, translatedText) {
  const source = String(sourceText || '');
  const translated = String(translatedText || '');
  if (/^\s*\d+\.\s/.test(source)) return translated;
  return translated.replace(/^\s*\d+\.\s+/, '');
}

function splitIntoChunks(text, maxLength = 1200) {
  const value = String(text || '');
  if (value.length <= maxLength) return [value];
  const chunks = [];
  let current = '';
  const parts = value.split(/(\n+|(?<=[.!?。！？])\s+)/g).filter((p) => p !== undefined && p !== '');
  for (const part of parts) {
    if ((current + part).length > maxLength && current.trim()) {
      chunks.push(current);
      current = part;
    } else {
      current += part;
    }
    while (current.length > maxLength) {
      chunks.push(current.slice(0, maxLength));
      current = current.slice(maxLength);
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [value];
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, { ...options, ...(controller ? { signal: controller.signal } : {}) });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function translateViaBackend(texts, source, target) {
  const base = String(API_BASE || '').replace(/\/$/, '');
  const url = base ? `${base}/api/translate` : '/api/translate';
  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts, source, target })
  }, 20000);
  if (!res.ok) throw new Error(`translate backend ${res.status}`);
  const json = await res.json();
  const translations = json?.data?.translations;
  if (!Array.isArray(translations) || translations.length !== texts.length) throw new Error('translate backend bad payload');
  return translations;
}

async function translateViaMyMemory(text, detected, target) {
  if (detected === target) return text;
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${encodeURIComponent(detected)}|${encodeURIComponent(target)}`;
  const res = await fetchWithTimeout(url, {}, 8000);
  if (!res.ok) throw new Error(`mymemory ${res.status}`);
  const json = await res.json();
  const translated = json?.responseData?.translatedText;
  if (!translated || /MYMEMORY WARNING/i.test(translated) || String(json?.responseStatus || '') === '403') {
    throw new Error('mymemory unavailable');
  }
  return stripAddedNumbering(text, translated);
}

async function translateItemsDirect(items, target) {
  const results = new Array(items.length).fill(null);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      try {
        results[index] = await translateViaMyMemory(items[index].text, items[index].detected, target);
      } catch {
        results[index] = null;
      }
    }
  }
  const workers = [];
  const workerCount = Math.min(FALLBACK_CONCURRENCY, items.length);
  for (let i = 0; i < workerCount; i += 1) workers.push(worker());
  await Promise.all(workers);
  return results;
}

function chunkItems(items) {
  const chunks = [];
  let current = [];
  let chars = 0;
  for (const item of items) {
    if (current.length > 0 && (current.length >= CHUNK_MAX_ITEMS || chars + item.text.length > CHUNK_MAX_CHARS)) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(item);
    chars += item.text.length;
  }
  if (current.length) chunks.push(current);
  return chunks;
}

async function flushGroup(detected, target, entries) {
  const items = entries.map((entry) => ({ text: entry.text, detected }));
  let results = new Array(items.length).fill(null);

  if (!IS_OFFLINE) {
    try {
      const chunks = chunkItems(items);
      const chunkResults = await Promise.all(chunks.map(async (chunk) => {
        try {
          return await translateViaBackend(chunk.map((item) => item.text), detected, target);
        } catch {
          return null;
        }
      }));
      let offset = 0;
      chunks.forEach((chunk, chunkIndex) => {
        const chunkResult = chunkResults[chunkIndex];
        if (chunkResult) {
          chunkResult.forEach((value, i) => {
            results[offset + i] = value;
          });
        }
        offset += chunk.length;
      });
    } catch {
      results = new Array(items.length).fill(null);
    }
  }

  const missingIndexes = [];
  results.forEach((value, index) => {
    if (value === null || value === undefined || value === '') missingIndexes.push(index);
  });

  if (missingIndexes.length) {
    const missingItems = missingIndexes.map((index) => items[index]);
    const directResults = await translateItemsDirect(missingItems, target);
    directResults.forEach((value, i) => {
      if (value) results[missingIndexes[i]] = value;
    });
  }

  entries.forEach((entry, index) => {
    const raw = results[index];
    const value = raw ? stripAddedNumbering(entry.text, raw) : entry.text;
    if (raw && value !== entry.text) setCached(detected, target, entry.text, value);
    inflight.delete(cacheKey(detected, target, entry.text));
    entry.resolve(value);
  });
}

function flushPending() {
  flushTimer = null;
  const groups = Array.from(pendingGroups.entries());
  pendingGroups.clear();
  groups.forEach(([groupKey, entries]) => {
    const separatorIndex = groupKey.indexOf('|');
    const detected = groupKey.slice(0, separatorIndex);
    const target = groupKey.slice(separatorIndex + 1);
    flushGroup(detected, target, entries).catch(() => {
      entries.forEach((entry) => {
        inflight.delete(cacheKey(detected, target, entry.text));
        entry.resolve(entry.text);
      });
    });
  });
}

function enqueueTranslation(text, detected, target) {
  const key = cacheKey(detected, target, text);
  if (inflight.has(key)) return inflight.get(key);

  const cached = getCached(detected, target, text);
  if (cached !== null) return Promise.resolve(cached);

  const groupKey = `${detected}|${target}`;
  if (!pendingGroups.has(groupKey)) pendingGroups.set(groupKey, []);
  const promise = new Promise((resolve) => {
    pendingGroups.get(groupKey).push({ text, resolve });
  });
  inflight.set(key, promise);
  if (!flushTimer) flushTimer = setTimeout(flushPending, FLUSH_DELAY_MS);
  return promise;
}

export async function translateBatch(texts, { source = 'auto', target } = {}) {
  const list = (texts || []).map((t) => String(t ?? ''));
  if (!target) return list;

  const promises = list.map((text) => {
    const detected = detectSource(source, text);
    if (!text.trim() || detected === target) return Promise.resolve(text);
    return enqueueTranslation(text, detected, target);
  });
  return Promise.all(promises);
}

export async function translateText(text, { source = 'auto', target } = {}) {
  const value = String(text || '');
  if (!value.trim() || !target) return value;
  const detected = detectSource(source, value);
  if (detected === target) return value;
  const chunks = splitIntoChunks(value);
  const translatedChunks = await translateBatch(chunks, { source: detected, target });
  return translatedChunks.join('');
}
