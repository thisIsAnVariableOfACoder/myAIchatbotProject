const { COLLECTIONS, getDb, toObjectId } = require('./dbAdapter');

async function resolveCareersDb(passedDb) {
  if (passedDb && typeof passedDb.collection === 'function') return passedDb;
  return getDb();
}

function careerFilter(careerId) {
  const oid = toObjectId(careerId);
  return oid ? { _id: oid } : { _id: careerId };
}

async function recordCareerMention(passedDb, careerId, type = 'answer') {
  const db = await resolveCareersDb(passedDb);
  if (!db) throw new Error('Database not initialized');
  const field = type === 'question' ? 'question_count' : 'answer_count';
  await db.collection(COLLECTIONS.careers).updateOne(
    careerFilter(careerId),
    { $inc: { [field]: 1 } }
  );
  await updateMentionFrequency(db, careerId);
}

async function updateMentionFrequency(passedDb, careerId) {
  const db = await resolveCareersDb(passedDb);
  if (!db) throw new Error('Database not initialized');
  const careers = db.collection(COLLECTIONS.careers);

  const [agg] = await careers.aggregate([
    {
      $group: {
        _id: null,
        total: { $sum: { $add: [{ $ifNull: ['$question_count', 0] }, { $multiply: [{ $ifNull: ['$answer_count', 0] }, 2] }] } }
      }
    }
  ]).toArray();
  const total = agg?.total || 0;
  if (total === 0) return;

  const career = await careers.findOne(careerFilter(careerId));
  if (!career) return;

  const score = (career.question_count || 0) + (career.answer_count || 0) * 2;
  const frequency = score / total;
  await careers.updateOne(careerFilter(careerId), {
    $set: { mention_frequency: frequency, weighted_score: score }
  });
}

async function getCareerPopularityScore(passedDb, careerId) {
  const db = await resolveCareersDb(passedDb);
  if (!db) throw new Error('Database not initialized');
  const career = await db.collection(COLLECTIONS.careers).findOne(
    careerFilter(careerId),
    { projection: { mention_frequency: 1, weighted_score: 1 } }
  );
  return career?.mention_frequency || 0;
}

async function getCareerIdByName(passedDb, careerName) {
  const db = await resolveCareersDb(passedDb);
  if (!db) throw new Error('Database not initialized');
  const career = await db.collection(COLLECTIONS.careers).findOne(
    { name: careerName },
    { projection: { _id: 1 } }
  );
  return career?._id ? String(career._id) : null;
}

async function batchRecordMentions(passedDb, mentions) {
  const db = await resolveCareersDb(passedDb);
  if (!Array.isArray(mentions) || mentions.length === 0) return;
  for (const mention of mentions) {
    try {
      const careerId = await getCareerIdByName(db, mention.careerName);
      if (careerId) {
        await recordCareerMention(db, careerId, mention.type || 'answer');
      }
    } catch (err) {
      console.error(`Error recording mention for ${mention.careerName}:`, err.message);
    }
  }
}

async function getTopPopularCareers(passedDb, limit = 10) {
  const db = await resolveCareersDb(passedDb);
  if (!db) throw new Error('Database not initialized');
  const rows = await db.collection(COLLECTIONS.careers)
    .find({ mention_frequency: { $gt: 0 } })
    .sort({ mention_frequency: -1 })
    .limit(limit)
    .toArray();
  return rows.map((row) => ({
    id: String(row._id),
    name: row.name,
    category: row.category,
    mention_frequency: row.mention_frequency,
    weighted_score: row.weighted_score
  }));
}

module.exports = {
  recordCareerMention,
  updateMentionFrequency,
  getCareerPopularityScore,
  getCareerIdByName,
  batchRecordMentions,
  getTopPopularCareers
};
