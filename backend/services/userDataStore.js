const { COLLECTIONS, getDb, resolveMongoConnectionString } = require('./dbAdapter');

let schemaReadyPromise = null;

function resolveUserDataConnectionString() {
  return resolveMongoConnectionString();
}

async function ensureUserDataSchema(passedDb) {
  const db = passedDb && typeof passedDb.collection === 'function' ? passedDb : await getDb();
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await db.collection(COLLECTIONS.userAccounts).createIndex({ email: 1 }, { unique: true, name: 'idx_user_accounts_email' });
      await db.collection(COLLECTIONS.userAccounts).createIndex({ app_user_id: 1 }, { name: 'idx_user_accounts_app_user_id' });
      await db.collection(COLLECTIONS.userChatHistory).createIndex({ app_user_id: 1 }, { name: 'idx_user_chat_history_user' });
      await db.collection(COLLECTIONS.userChatHistory).createIndex({ conversation_id: 1 }, { name: 'idx_user_chat_history_conv' });
      await db.collection(COLLECTIONS.userCareerProbabilities).createIndex({ app_user_id: 1 }, { name: 'idx_user_career_probabilities_user' });
      await db.collection(COLLECTIONS.userCareerProbabilities).createIndex({ conversation_id: 1 }, { name: 'idx_user_career_probabilities_conv' });
    })().catch((error) => {
      schemaReadyPromise = null;
      throw error;
    });
  }
  return schemaReadyPromise;
}

async function getUserDataDb() {
  const db = await getDb();
  await ensureUserDataSchema(db);
  return db;
}

async function mirrorUserAccount({ appUserId, username, email, passwordHash, userType, source = 'auth_sync' }) {
  const db = await getUserDataDb();
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) return;

  const now = new Date();
  await db.collection(COLLECTIONS.userAccounts).updateOne(
    { email: normalizedEmail },
    {
      $set: {
        app_user_id: appUserId ? String(appUserId) : null,
        username: username ? String(username).trim() : null,
        password_hash: passwordHash || '',
        user_type: String(userType || 'high_school').trim().toLowerCase(),
        source: String(source || 'auth_sync').trim().toLowerCase() || 'auth_sync',
        updated_at: now
      },
      $setOnInsert: { created_at: now }
    },
    { upsert: true }
  );

  const persisted = await db.collection(COLLECTIONS.userAccounts).findOne({ email: normalizedEmail });
  if (!persisted?._id) {
    throw new Error('Mirror user_accounts failed for MongoDB database');
  }
}

async function mirrorChatMessage({ appUserId, conversationId, messageId, sender, message, nodeId, createdAt }) {
  if (!conversationId || !sender || typeof message === 'undefined' || message === null) return;
  const db = await getUserDataDb();
  await db.collection(COLLECTIONS.userChatHistory).insertOne({
    app_user_id: appUserId ? String(appUserId) : null,
    conversation_id: String(conversationId),
    message_id: messageId ? String(messageId) : null,
    sender: String(sender),
    message: String(message),
    node_id: nodeId || null,
    created_at: createdAt ? new Date(createdAt) : new Date()
  });
}

async function mirrorCareerProbabilities({ appUserId, conversationId, recommendations }) {
  const normalizedConversationId = String(conversationId || '').trim();
  if (!normalizedConversationId) return;
  const db = await getUserDataDb();
  const collection = db.collection(COLLECTIONS.userCareerProbabilities);

  if (appUserId) {
    await collection.deleteMany({
      conversation_id: normalizedConversationId,
      app_user_id: String(appUserId)
    });
  } else {
    await collection.deleteMany({ conversation_id: normalizedConversationId });
  }

  if (!Array.isArray(recommendations) || recommendations.length === 0) return;

  const docs = [];
  recommendations.forEach((rec, idx) => {
    const careerName = String(rec?.career_name || '').trim();
    if (!careerName) return;
    const matchScore = Number(rec.match_score);
    const probability = Number(rec.probability);
    docs.push({
      app_user_id: appUserId ? String(appUserId) : null,
      conversation_id: normalizedConversationId,
      career_name: careerName,
      match_score: Number.isFinite(matchScore) ? matchScore : 0,
      probability: Number.isFinite(probability) ? probability : 0,
      reasons: Array.isArray(rec.reasons) ? rec.reasons : [],
      learning_path: rec.learning_path || null,
      rank_order: idx + 1,
      created_at: new Date()
    });
  });

  if (docs.length) {
    await collection.insertMany(docs);
  }
}

async function deleteMirroredConversationData({ appUserId, conversationId }) {
  const normalizedConversationId = String(conversationId || '').trim();
  if (!normalizedConversationId) return;
  const db = await getUserDataDb();
  const filter = appUserId
    ? { conversation_id: normalizedConversationId, app_user_id: String(appUserId) }
    : { conversation_id: normalizedConversationId };
  await db.collection(COLLECTIONS.userChatHistory).deleteMany(filter);
  await db.collection(COLLECTIONS.userCareerProbabilities).deleteMany(filter);
}

async function deleteMirroredUserHistory({ appUserId }) {
  if (!appUserId) return;
  const db = await getUserDataDb();
  const filter = { app_user_id: String(appUserId) };
  await db.collection(COLLECTIONS.userChatHistory).deleteMany(filter);
  await db.collection(COLLECTIONS.userCareerProbabilities).deleteMany(filter);
}

module.exports = {
  resolveUserDataConnectionString,
  ensureUserDataSchema,
  getUserDataDb,
  mirrorUserAccount,
  mirrorChatMessage,
  mirrorCareerProbabilities,
  deleteMirroredConversationData,
  deleteMirroredUserHistory
};
