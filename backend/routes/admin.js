const express = require('express');
const router = express.Router();
const { requireAdmin } = require('../middleware/auth');
const { COLLECTIONS, getDb, toObjectId, asArray } = require('../services/dbAdapter');

router.use(requireAdmin);

function serializeScenario(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    _id: String(doc._id),
    name: doc.name,
    target_user_type: doc.target_user_type || null,
    nodes: JSON.stringify(doc.nodes ?? []),
    edges: JSON.stringify(doc.edges ?? []),
    is_active: doc.is_active === false || doc.is_active === 0 ? 0 : 1,
    created_at: doc.created_at ? new Date(doc.created_at).toISOString() : undefined
  };
}

router.post('/scenario', async (req, res) => {
  try {
    const { name, target_user_type, nodes, edges, is_active } = req.body;
    if (!name || !nodes || !edges) {
      return res.status(400).json({ success: false, error: 'name, nodes, edges are required' });
    }

    const db = await getDb();
    const result = await db.collection(COLLECTIONS.scenarios).insertOne({
      name,
      target_user_type: target_user_type || null,
      nodes: asArray(nodes),
      edges: asArray(edges),
      is_active: is_active ?? 1 ? true : false,
      created_at: new Date()
    });
    res.json({ success: true, data: { scenario_id: String(result.insertedId) } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/scenarios', async (req, res) => {
  try {
    const db = await getDb();
    const rows = await db.collection(COLLECTIONS.scenarios)
      .find({ is_active: { $ne: false } })
      .toArray();
    res.json({ success: true, data: rows.map(serializeScenario) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/scenario/:id', async (req, res) => {
  try {
    const oid = toObjectId(req.params.id);
    if (!oid) return res.json({ success: true, data: null });
    const db = await getDb();
    const row = await db.collection(COLLECTIONS.scenarios).findOne({ _id: oid });
    res.json({ success: true, data: serializeScenario(row) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/scenario/:id', async (req, res) => {
  try {
    const { name, target_user_type, nodes, edges, is_active } = req.body;
    if (!name || !nodes || !edges) {
      return res.status(400).json({ success: false, error: 'name, nodes, edges are required' });
    }
    const oid = toObjectId(req.params.id);
    if (!oid) return res.json({ success: true, data: { updated: false } });

    const db = await getDb();
    const result = await db.collection(COLLECTIONS.scenarios).updateOne(
      { _id: oid },
      {
        $set: {
          name,
          target_user_type: target_user_type || null,
          nodes: asArray(nodes),
          edges: asArray(edges),
          is_active: is_active ?? 1 ? true : false
        }
      }
    );
    res.json({ success: true, data: { updated: result.matchedCount > 0 } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/scenario/:id', async (req, res) => {
  try {
    const oid = toObjectId(req.params.id);
    if (!oid) return res.json({ success: true, data: { deleted: false } });
    const db = await getDb();
    const result = await db.collection(COLLECTIONS.scenarios).deleteOne({ _id: oid });
    res.json({ success: true, data: { deleted: result.deletedCount > 0 } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
