const { COLLECTIONS, getDb, escapeRegExp, asArray } = require('./dbAdapter');

let schemaReadyPromise = null;

async function getCatalogDb() {
  return getDb();
}

async function initCatalogSchema(passedDb) {
  const db = passedDb && typeof passedDb.collection === 'function' ? passedDb : await getDb();
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      const jobs = db.collection(COLLECTIONS.jobs);
      await jobs.createIndex({ title: 1 }, { unique: true, name: 'idx_jobs_title' });
      await jobs.createIndex({ category: 1 }, { name: 'idx_jobs_category' });
    })().catch((error) => {
      schemaReadyPromise = null;
      throw error;
    });
  }
  return schemaReadyPromise;
}

function serializeJob(doc) {
  if (!doc) return doc;
  return {
    id: String(doc._id),
    _id: String(doc._id),
    title: doc.title,
    category: doc.category,
    tags: JSON.stringify(asArray(doc.tags)),
    image_url: doc.image_url,
    source: doc.source,
    created_at: doc.created_at ? new Date(doc.created_at).toISOString() : undefined
  };
}

function buildJobsFilter({ q, category, tag }) {
  const filter = {};
  if (q) {
    const normalized = normalizeQuery(q);
    const tokens = normalized.split(/\s+/).filter(Boolean);
    const terms = Array.from(new Set([normalized, ...tokens])).filter(Boolean);
    if (terms.length > 0) {
      filter.title = { $in: terms.map((term) => new RegExp(escapeRegExp(term), 'i')) };
    }
  }
  if (category) {
    filter.category = category;
  }
  if (tag) {
    filter.tags = new RegExp(escapeRegExp(String(tag)), 'i');
  }
  return filter;
}

async function listJobs({ q, category, tag, limit = 24, offset = 0 } = {}) {
  await initCatalogSchema();
  const db = await getDb();
  const filter = buildJobsFilter({ q, category, tag });
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 24));
  const safeOffset = Math.max(0, Number(offset) || 0);

  const collection = db.collection(COLLECTIONS.jobs);
  const [total, rows] = await Promise.all([
    collection.countDocuments(filter),
    collection.find(filter).sort({ title: 1 }).skip(safeOffset).limit(safeLimit).toArray()
  ]);

  return { total, rows: rows.map(serializeJob) };
}

async function listJobsFuzzy({ q, limit = 24, offset = 0 } = {}) {
  await initCatalogSchema();
  const query = normalizeQuery(q);
  if (!query) return { total: 0, rows: [] };
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 24));
  const safeOffset = Math.max(0, Number(offset) || 0);

  const db = await getDb();
  const docs = await db.collection(COLLECTIONS.jobs).find({}).limit(3000).toArray();
  const scored = docs.map(serializeJob);
  const filtered = scored
    .map((row) => ({ ...row, _score: fuzzyScore(query, normalizeQuery(row.title)) }))
    .filter((r) => r._score >= 0.45);
  filtered.sort((a, b) => b._score - a._score);

  return {
    total: filtered.length,
    rows: filtered.slice(safeOffset, safeOffset + safeLimit)
  };
}

function normalizeQuery(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function fuzzyScore(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.includes(b) || b.includes(a)) return 0.9;
  const dist = levenshtein(a, b);
  const max = Math.max(a.length, b.length);
  if (!max) return 0;
  return 1 - dist / max;
}

function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;
  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

async function listFilters() {
  await initCatalogSchema();
  const db = await getDb();
  const jobs = db.collection(COLLECTIONS.jobs);
  const total = await jobs.countDocuments();

  if (total > 0) {
    const categories = (await jobs.distinct('category')).filter(Boolean).sort();
    const tagDocs = await jobs.find({ tags: { $exists: true, $ne: [] } }).limit(3000).toArray();
    const tags = new Set();
    for (const doc of tagDocs) {
      for (const tag of asArray(doc.tags)) tags.add(String(tag));
    }
    return { categories, tags: Array.from(tags).filter(Boolean).sort() };
  }

  if (global.db && typeof global.db.collection === 'function') {
    const careers = global.db.collection(COLLECTIONS.careers);
    const categories = (await careers.distinct('category')).filter(Boolean).sort();
    const skillDocs = await careers.find({ required_skills: { $exists: true, $ne: [] } }).limit(2000).toArray();
    const tags = new Set();
    for (const doc of skillDocs) {
      for (const tag of asArray(doc.required_skills)) tags.add(String(tag));
    }
    return { categories, tags: Array.from(tags).filter(Boolean).sort() };
  }

  return { categories: [], tags: [] };
}

module.exports = { getCatalogDb, initCatalogSchema, listJobs, listJobsFuzzy, listFilters, serializeJob };
