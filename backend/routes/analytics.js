const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');
const { COLLECTIONS, getDb } = require('../services/dbAdapter');

function dateRange(start, end) {
  const from = start ? new Date(start) : new Date('2020-01-01T00:00:00Z');
  const to = end ? new Date(end) : new Date('2030-12-31T23:59:59Z');
  return { created_at: { $gte: from, $lte: to } };
}

async function getCount(db, collectionName, start, end) {
  return db.collection(collectionName).countDocuments(dateRange(start, end));
}

async function getConversationCount(db, start, end) {
  const ids = await db.collection(COLLECTIONS.chatMessages).distinct(
    'conversation_id',
    dateRange(start, end)
  );
  return ids.length;
}

async function getTopCareers(db, start, end) {
  return db.collection(COLLECTIONS.recommendations).aggregate([
    { $match: dateRange(start, end) },
    { $group: { _id: '$career_name', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 5 },
    { $project: { _id: 0, career_name: '$_id', count: 1 } }
  ]).toArray();
}

router.get('/summary', requireAdmin, async (req, res) => {
  const { start_date, end_date } = req.query;

  try {
    const db = await getDb();
    const [totalUsers, totalConversations, topCareers] = await Promise.all([
      getCount(db, COLLECTIONS.users, start_date, end_date),
      getConversationCount(db, start_date, end_date),
      getTopCareers(db, start_date, end_date)
    ]);
    res.json({
      success: true,
      data: { total_users: totalUsers, total_conversations: totalConversations, top_careers: topCareers }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
