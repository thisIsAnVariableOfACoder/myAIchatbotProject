require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { getDb, closeDb, COLLECTIONS, getDatabaseName, sanitizeConnectionString, resolveMongoConnectionString } = require('../services/dbAdapter');

async function main() {
  console.log('📊 Checking MongoDB counts...\n');
  console.log(`🌐 ${sanitizeConnectionString(resolveMongoConnectionString())} (db: ${getDatabaseName()})`);

  const db = await getDb();
  const [jobs, careers, users] = await Promise.all([
    db.collection(COLLECTIONS.jobs).countDocuments(),
    db.collection(COLLECTIONS.careers).countDocuments(),
    db.collection(COLLECTIONS.users).countDocuments()
  ]);
  console.log(`✅ ${COLLECTIONS.jobs}: ${jobs} records`);
  console.log(`✅ ${COLLECTIONS.careers}: ${careers} records`);
  console.log(`✅ ${COLLECTIONS.users}: ${users} records`);

  const duplicates = await db.collection(COLLECTIONS.careers).aggregate([
    { $group: { _id: '$name', count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } }
  ]).toArray();
  if (duplicates.length > 0) {
    console.log(`\n⚠️  Found ${duplicates.length} duplicate careers`);
  } else {
    console.log('\n✅ No duplicates found');
  }

  await closeDb().catch(() => {});
}

main().catch((err) => {
  console.error('❌ Failed:', err.message);
  process.exit(1);
});
