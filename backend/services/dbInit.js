const bcrypt = require('bcrypt');
const { ObjectId } = require('mongodb');
const { buildCareerRecords } = require('../data/careerLibrary');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = require('../config');
const { COLLECTIONS, getDb, toObjectId } = require('./dbAdapter');

const CATEGORY_ICON_MAP = {
  Technology: '/career-icons/tech.svg',
  Data: '/career-icons/tech.svg',
  Business: '/career-icons/business.svg',
  Marketing: '/career-icons/business.svg',
  Finance: '/career-icons/business.svg',
  Banking: '/career-icons/business.svg',
  Insurance: '/career-icons/business.svg',
  HumanResources: '/career-icons/business.svg',
  CustomerService: '/career-icons/service.svg',
  Design: '/career-icons/creative.svg',
  Media: '/career-icons/creative.svg',
  Education: '/career-icons/education.svg',
  Healthcare: '/career-icons/health.svg',
  Engineering: '/career-icons/engineering.svg',
  Legal: '/career-icons/legal.svg',
  Hospitality: '/career-icons/hospitality.svg',
  Logistics: '/career-icons/transport.svg',
  Government: '/career-icons/admin.svg',
  PublicService: '/career-icons/community.svg',
  CivilService: '/career-icons/admin.svg',
  Science: '/career-icons/science.svg',
  Trades: '/career-icons/industry.svg',
  Agriculture: '/career-icons/agri.svg',
  RealEstate: '/career-icons/business.svg',
  Retail: '/career-icons/business.svg',
  Beauty: '/career-icons/creative.svg',
  Sports: '/career-icons/health.svg',
  Transportation: '/career-icons/transport.svg',
  Construction: '/career-icons/construction.svg',
  Manufacturing: '/career-icons/industry.svg',
  Environment: '/career-icons/community.svg',
  Administration: '/career-icons/admin.svg',
  SecurityDefense: '/career-icons/security.svg',
  ECommerce: '/career-icons/business.svg',
  Product: '/career-icons/management.svg',
  Consulting: '/career-icons/management.svg',
  InternationalBusiness: '/career-icons/business.svg'
};

function getIconForCategory(category) {
  return CATEGORY_ICON_MAP[String(category || '').trim()] || '/career-icons/default.svg';
}

function clampBatchSize(value, fallback = 500) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(50, Math.min(2000, Math.floor(n)));
}

async function ensureIndexes(db) {
  const users = db.collection(COLLECTIONS.users);
  await users.createIndex({ email: 1 }, { unique: true, name: 'idx_users_email' });
  await users.createIndex(
    { username: 1 },
    { unique: true, sparse: true, name: 'idx_users_username' }
  );

  await db.collection(COLLECTIONS.profiles).createIndex({ user_id: 1 }, { unique: true, name: 'idx_profiles_user' });
  await db.collection(COLLECTIONS.chatMessages).createIndex({ conversation_id: 1 }, { name: 'idx_messages_conv' });
  await db.collection(COLLECTIONS.chatMessages).createIndex({ user_id: 1 }, { name: 'idx_messages_user' });
  await db.collection(COLLECTIONS.chatMessages).createIndex({ conversation_id: 1, user_id: 1, created_at: 1 }, { name: 'idx_messages_conv_user_created' });
  await db.collection(COLLECTIONS.conversations).createIndex({ user_id: 1 }, { name: 'idx_conversations_user' });
  await db.collection(COLLECTIONS.conversations).createIndex({ conversation_id: 1 }, { unique: true, name: 'idx_conversations_conv' });
  await db.collection(COLLECTIONS.conversationState).createIndex({ conversation_id: 1 }, { unique: true, name: 'idx_conversation_state_conv' });
  await db.collection(COLLECTIONS.conversationState).createIndex({ user_id: 1 }, { name: 'idx_conversation_state_user' });
  await db.collection(COLLECTIONS.scenarioNodes).createIndex({ scenario_id: 1 }, { name: 'idx_nodes_scenario' });
  await db.collection(COLLECTIONS.careers).createIndex({ name: 1 }, { unique: true, name: 'idx_careers_name' });
  await db.collection(COLLECTIONS.careers).createIndex({ category: 1 }, { name: 'idx_careers_category' });
  await db.collection(COLLECTIONS.careers).createIndex({ mention_frequency: -1 }, { name: 'idx_careers_frequency' });
  await db.collection(COLLECTIONS.jobs).createIndex({ title: 1 }, { unique: true, name: 'idx_jobs_title' });
  await db.collection(COLLECTIONS.jobs).createIndex({ category: 1 }, { name: 'idx_jobs_category' });
  await db.collection(COLLECTIONS.recommendations).createIndex({ conversation_id: 1 }, { name: 'idx_recommendations_conv' });
  await db.collection(COLLECTIONS.recommendations).createIndex({ user_id: 1 }, { name: 'idx_recommendations_user' });
  await db.collection(COLLECTIONS.recommendations).createIndex(
    { conversation_id: 1, career_name: 1 },
    { unique: true, name: 'idx_recommendations_conv_career' }
  ).catch((err) => {
    console.warn('⚠️ Không tạo được unique index recommendations (có thể còn bản ghi trùng của dữ liệu cũ):', err.message);
  });
  await db.collection(COLLECTIONS.analytics).createIndex({ user_id: 1 }, { name: 'idx_analytics_user' });
}

async function bulkUpsert({ db, collectionName, rows, buildUpdate, batchSize, onProgress, tableName }) {
  if (!rows.length) return;
  const collection = db.collection(collectionName);
  for (let index = 0; index < rows.length; index += batchSize) {
    const batch = rows.slice(index, index + batchSize);
    const ops = batch.map((row) => buildUpdate(row)).filter(Boolean);
    if (ops.length) {
      await collection.bulkWrite(ops, { ordered: false });
    }
    if (typeof onProgress === 'function') {
      onProgress({
        table: tableName,
        processed: Math.min(rows.length, index + batch.length),
        expected: rows.length
      });
    }
  }
}

async function resolveDb(passedDb) {
  if (passedDb && typeof passedDb.collection === 'function') return passedDb;
  return getDb();
}

async function initDbIfNeeded(passedDb) {
  const db = await resolveDb(passedDb);
  await ensureIndexes(db);

  const careerSyncResult = await seedCareerLibrary(db);
  if (careerSyncResult?.synced) {
    console.log(`📌 Synced careers: ${careerSyncResult.total}/${careerSyncResult.expected}`);
  }

  const jobsSyncResult = await syncJobsFromCareerLibrary(db);
  if (jobsSyncResult?.synced) {
    console.log(`📚 Synced jobs catalog: ${jobsSyncResult.total}/${jobsSyncResult.expected}`);
  }

  const userCount = await db.collection(COLLECTIONS.users).countDocuments();
  await ensureAdminAccount(db);
  return { seeded: false, userCount };
}

async function seedCareerLibrary(passedDb, options = {}) {
  const db = await resolveDb(passedDb);
  const force = Boolean(options.force);
  const batchSize = clampBatchSize(options.batchSize, 500);
  const careers = buildCareerRecords();
  const collection = db.collection(COLLECTIONS.careers);
  const currentCount = await collection.countDocuments().catch(() => 0);
  const expected = careers.length;

  if (!force && currentCount >= Math.floor(expected * 0.98)) {
    return { synced: false, total: currentCount, expected };
  }

  await bulkUpsert({
    db,
    collectionName: COLLECTIONS.careers,
    rows: careers,
    batchSize,
    onProgress: options.onProgress,
    tableName: 'careers',
    buildUpdate: (c) => ({
      updateOne: {
        filter: { name: c.name },
        update: {
          $set: {
            category: c.category,
            required_skills: Array.isArray(c.required_skills) ? c.required_skills : [],
            salary_range: c.salary_range,
            job_outlook: c.job_outlook,
            description: c.description
          },
          $setOnInsert: {
            name: c.name,
            question_count: 0,
            answer_count: 0,
            mention_frequency: 0,
            weighted_score: 0,
            created_at: new Date()
          }
        },
        upsert: true
      }
    })
  });

  const total = await collection.countDocuments().catch(() => expected);
  return { synced: true, total, expected };
}

async function syncJobsFromCareerLibrary(passedDb, options = {}) {
  const db = await resolveDb(passedDb);
  const force = Boolean(options.force);
  const batchSize = clampBatchSize(options.batchSize, 500);

  const careers = buildCareerRecords();
  const expected = careers.length;
  const collection = db.collection(COLLECTIONS.jobs);
  const currentCount = await collection.countDocuments().catch(() => 0);

  if (!force && currentCount >= Math.floor(expected * 0.98)) {
    return { synced: false, total: currentCount, expected };
  }

  await bulkUpsert({
    db,
    collectionName: COLLECTIONS.jobs,
    rows: careers,
    batchSize,
    onProgress: options.onProgress,
    tableName: 'jobs',
    buildUpdate: (c) => ({
      updateOne: {
        filter: { title: c.name },
        update: {
          $set: {
            title: c.name,
            category: c.category,
            tags: Array.isArray(c.required_skills) ? c.required_skills : [],
            image_url: getIconForCategory(c.category),
            source: 'careerLibrary'
          },
          $setOnInsert: { created_at: new Date() }
        },
        upsert: true
      }
    })
  });

  const total = await collection.countDocuments().catch(() => expected);
  return { synced: true, total, expected };
}

async function syncCareersFromCareerLibrary(db, options = {}) {
  return seedCareerLibrary(db, options);
}

async function ensureAdminAccount(passedDb) {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) return;
  const db = await resolveDb(passedDb);
  const users = db.collection(COLLECTIONS.users);
  const normalizedEmail = String(ADMIN_EMAIL).trim().toLowerCase();

  await users.updateMany(
    { user_type: 'admin', email: { $ne: normalizedEmail } },
    { $set: { user_type: 'professional' } }
  );

  let admin = await users.findOne({ email: normalizedEmail });
  if (!admin) {
    admin = await users.findOne({ username: 'admin' });
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);
  const now = new Date();

  if (!admin) {
    await users.insertOne({
      _id: new ObjectId(),
      email: normalizedEmail,
      username: 'admin',
      password_hash: passwordHash,
      user_type: 'admin',
      created_at: now,
      last_login: null
    });
    return;
  }

  const filter = admin._id ? { _id: admin._id } : { _id: toObjectId(admin._id) };
  await users.updateOne(filter || { _id: admin._id }, {
    $set: {
      email: normalizedEmail,
      username: 'admin',
      password_hash: passwordHash,
      user_type: 'admin'
    }
  });
}

module.exports = {
  initDbIfNeeded,
  ensureIndexes,
  ensureAdminAccount,
  seedCareerLibrary,
  syncJobsFromCareerLibrary,
  syncCareersFromCareerLibrary
};
