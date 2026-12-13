const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const {
  createDatabaseAdapter,
  resolveMongoConnectionString,
  sanitizeConnectionString,
  getDatabaseName,
  closeDb
} = require('../services/dbAdapter');
const { initDbIfNeeded } = require('../services/dbInit');

const force = process.argv.includes('--force');

if (force) {
  console.warn('⚠️ --force is not supported in ONLINE-only mode. Drop/reset collections directly in the MongoDB dashboard (Atlas) if needed.');
}

async function main() {
  try {
    const connectionString = resolveMongoConnectionString();
    console.log('🌐 Initializing ONLINE MongoDB database:', sanitizeConnectionString(connectionString));
    console.log('🌐 Database:', getDatabaseName(connectionString));

    const db = await createDatabaseAdapter();
    await initDbIfNeeded(db);
    console.log('✅ MongoDB initialized (indexes, careers, jobs, admin account)');
  } catch (e) {
    console.error('DB init failed:', e.message);
    process.exitCode = 1;
  } finally {
    await closeDb().catch(() => {});
  }
}

main();
