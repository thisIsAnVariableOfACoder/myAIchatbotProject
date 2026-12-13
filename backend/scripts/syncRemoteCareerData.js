require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const {
  createDatabaseAdapter,
  sanitizeConnectionString,
  resolveMongoConnectionString,
  getDatabaseName,
  closeDb,
  COLLECTIONS,
  escapeRegExp
} = require('../services/dbAdapter');
const {
  syncCareersFromCareerLibrary,
  syncJobsFromCareerLibrary
} = require('../services/dbInit');

function parseArgs(argv) {
  const args = new Set(argv || []);
  return {
    force: args.has('--force'),
    careersOnly: args.has('--careers-only'),
    jobsOnly: args.has('--jobs-only')
  };
}

const SAMPLE_TITLES = [
  'sanitation worker',
  'cleaner',
  'waste management specialist',
  'real estate agent',
  'sales representative',
  'marketing specialist'
];

async function getSampleJobs(db) {
  const rows = await db.collection(COLLECTIONS.jobs).find({
    $or: SAMPLE_TITLES.map((title) => ({
      title: { $regex: new RegExp(`^${escapeRegExp(title)}$`, 'i') }
    }))
  }).sort({ title: 1 }).toArray();
  return rows.map((row) => ({ title: row.title, category: row.category, source: row.source }));
}

function logProgress(prefix) {
  let lastLogged = 0;
  return ({ processed, expected }) => {
    const pct = expected > 0 ? Math.floor((processed / expected) * 100) : 100;
    if (pct >= lastLogged + 5 || processed === expected) {
      lastLogged = pct;
      console.log(`${prefix}: ${processed}/${expected} (${pct}%)`);
    }
  };
}

async function main() {
  const { force, careersOnly, jobsOnly } = parseArgs(process.argv.slice(2));
  const shouldSyncCareers = !jobsOnly;
  const shouldSyncJobs = !careersOnly;

  if (!shouldSyncCareers && !shouldSyncJobs) {
    throw new Error('Invalid options: both --careers-only and --jobs-only provided');
  }

  const connection = resolveMongoConnectionString();
  console.log('🌐 MongoDB target:', sanitizeConnectionString(connection));
  console.log('🌐 Database:', getDatabaseName(connection));
  console.log(`⚙️  options: force=${force} careers=${shouldSyncCareers} jobs=${shouldSyncJobs}`);

  const db = await createDatabaseAdapter();
  try {
    const beforeCareers = await db.collection(COLLECTIONS.careers).countDocuments().catch(() => 0);
    const beforeJobs = await db.collection(COLLECTIONS.jobs).countDocuments().catch(() => 0);
    console.log(`📊 before: careers=${beforeCareers} jobs=${beforeJobs}`);

    if (shouldSyncCareers) {
      const careerResult = await syncCareersFromCareerLibrary(db, {
        force,
        batchSize: Number(process.env.CAREER_SYNC_BATCH_SIZE || 500),
        onProgress: logProgress('📌 careers sync')
      });
      console.log('📌 careers result:', careerResult);
    }

    if (shouldSyncJobs) {
      const jobsResult = await syncJobsFromCareerLibrary(db, {
        force,
        batchSize: Number(process.env.JOBS_SYNC_BATCH_SIZE || 500),
        onProgress: logProgress('📚 jobs sync')
      });
      console.log('📚 jobs result:', jobsResult);
    }

    const afterCareers = await db.collection(COLLECTIONS.careers).countDocuments().catch(() => 0);
    const afterJobs = await db.collection(COLLECTIONS.jobs).countDocuments().catch(() => 0);
    const sample = await getSampleJobs(db).catch(() => []);

    console.log(`✅ after: careers=${afterCareers} jobs=${afterJobs}`);
    console.log('🧪 sample jobs:', sample);
  } finally {
    await closeDb().catch(() => {});
  }
}

main().catch((err) => {
  console.error('❌ remote sync failed:', err.message || err);
  process.exit(1);
});
