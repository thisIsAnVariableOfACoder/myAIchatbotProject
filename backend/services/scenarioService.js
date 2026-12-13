const { COLLECTIONS, getDb, parseJsonField } = require('./dbAdapter');

function safeParse(json, fallback) {
  return parseJsonField(json, fallback);
}

async function getActiveScenario(userType) {
  try {
    const db = global.db && typeof global.db.collection === 'function' ? global.db : await getDb();
    const filter = {
      is_active: { $ne: false },
      $or: [
        { target_user_type: userType || null },
        { target_user_type: null },
        { target_user_type: { $exists: false } }
      ]
    };
    if (!userType) {
      delete filter.$or;
    }
    const row = await db.collection(COLLECTIONS.scenarios)
      .find(filter)
      .sort({ _id: -1 })
      .limit(1)
      .next();
    return row || null;
  } catch {
    return null;
  }
}

async function getFirstNodeId(userType) {
  const scenario = await getActiveScenario(userType);
  if (!scenario) return null;
  const nodes = safeParse(scenario.nodes, []);
  return Array.isArray(nodes) && nodes.length ? nodes[0].id : null;
}

async function getNextNodeId(userType, currentNodeId) {
  const scenario = await getActiveScenario(userType);
  if (!scenario) return null;
  const edges = safeParse(scenario.edges, []);
  const edge = Array.isArray(edges) ? edges.find(e => e.from === currentNodeId) : null;
  return edge ? edge.to : null;
}

async function getScenarioNode(userType, nodeId) {
  const scenario = await getActiveScenario(userType);
  if (!scenario) return null;
  const nodes = safeParse(scenario.nodes, []);
  const node = Array.isArray(nodes) ? nodes.find(n => n.id === nodeId) : null;
  if (!node) return null;
  return {
    question: node.question,
    options: node.options || [],
    answer_type: node.type || 'multiple_choice'
  };
}

module.exports = { getFirstNodeId, getNextNodeId, getScenarioNode, getActiveScenario };
