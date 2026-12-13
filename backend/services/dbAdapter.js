const { MongoClient, ObjectId } = require('mongodb');

const DEFAULT_DATABASE_NAME = 'career_advisor';

const COLLECTIONS = {
  users: 'users',
  profiles: 'profiles',
  chatMessages: 'chat_messages',
  conversations: 'conversations',
  conversationState: 'conversation_state',
  scenarios: 'scenarios',
  scenarioNodes: 'scenario_nodes',
  careers: 'careers',
  jobs: 'jobs',
  recommendations: 'recommendations',
  analytics: 'analytics',
  userAccounts: 'user_accounts',
  userChatHistory: 'user_chat_history',
  userCareerProbabilities: 'user_career_probabilities'
};

function readEnv(...keys) {
  for (const key of keys) {
    const value = process.env[key];
    if (typeof value === 'string' && value.trim() !== '') {
      return value.trim();
    }
  }
  return '';
}

function normalizeHost(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  return raw
    .replace(/^mongodb\+srv:\/\//i, '')
    .replace(/^mongodb:\/\//i, '')
    .split('/')[0]
    .replace(/\?.*$/, '')
    .trim();
}

function isMongoUri(value) {
  return /^mongodb(\+srv)?:\/\//i.test(String(value || '').trim());
}

function buildConnectionStringFromParts() {
  const hostRaw = readEnv('MONGODB_HOST', 'MONGO_HOST');
  const host = normalizeHost(hostRaw);
  if (!host) return '';

  const database = readEnv('MONGODB_DB_NAME', 'MONGODB_DATABASE', 'MONGO_DB_NAME', 'MONGO_DB')
    || DEFAULT_DATABASE_NAME;
  const username = readEnv('MONGODB_USERNAME', 'MONGODB_USER', 'MONGO_USERNAME', 'MONGO_USER');
  const password = readEnv('MONGODB_PASSWORD', 'MONGO_PASSWORD');
  const srv = ['1', 'true', 'yes'].includes(
    String(readEnv('MONGODB_SRV') || '').trim().toLowerCase()
  );

  const userInfo = username
    ? `${encodeURIComponent(username)}${password ? `:${encodeURIComponent(password)}` : ''}@`
    : '';

  let hostPort = host;
  if (!srv && !host.includes(':')) {
    const port = readEnv('MONGODB_PORT', 'MONGO_PORT') || '27017';
    hostPort = `${host}:${port}`;
  }

  const params = [];
  const authSource = readEnv('MONGODB_AUTH_SOURCE', 'MONGO_AUTH_SOURCE');
  if (authSource) params.push(`authSource=${encodeURIComponent(authSource)}`);
  const query = params.length ? `?${params.join('&')}` : '';

  return `mongodb${srv ? '+srv' : ''}://${userInfo}${hostPort}/${encodeURIComponent(database)}${query}`;
}

function resolveMongoConnectionString() {
  const direct = readEnv('MONGODB_URI', 'MONGO_URI', 'MONGODB_URL', 'MONGO_URL');
  if (direct) {
    if (!isMongoUri(direct)) {
      throw new Error(
        'MONGODB_URI must start with "mongodb://" or "mongodb+srv://". '
        + 'Atlas dashboard links (https://cloud.mongodb.com/...) are not connection strings: '
        + 'use Connect -> Drivers to copy the connection string (it already contains username/password).'
      );
    }
    return direct;
  }

  const fromParts = buildConnectionStringFromParts();
  if (fromParts) return fromParts;

  throw new Error(
    'MongoDB is required. Paste the full connection string into MONGODB_URI '
    + '(mongodb+srv://<username>:<password>@<cluster>/<database>?retryWrites=true&w=majority), '
    + 'or set MONGODB_HOST + MONGODB_PORT + MONGODB_USERNAME + MONGODB_PASSWORD + MONGODB_DB_NAME.'
  );
}

function getDatabaseName(connectionString) {
  const override = readEnv('MONGODB_DB_NAME', 'MONGODB_DATABASE', 'MONGO_DB_NAME', 'MONGO_DB');
  if (override) return override;

  try {
    const uri = connectionString || resolveMongoConnectionString();
    const parsed = new URL(uri);
    const fromPath = parsed.pathname.replace(/^\//, '').trim();
    if (fromPath) return decodeURIComponent(fromPath);
  } catch {
    return DEFAULT_DATABASE_NAME;
  }
  return DEFAULT_DATABASE_NAME;
}

function isMongoEnabled() {
  return Boolean(
    readEnv('MONGODB_URI', 'MONGO_URI', 'MONGODB_URL', 'MONGO_URL')
    || readEnv('MONGODB_HOST', 'MONGO_HOST')
  );
}

function sanitizeConnectionString(connectionString) {
  if (!connectionString) return '';
  let masked = String(connectionString);
  masked = masked.replace(/(mongodb(?:\+srv)?:\/\/[^:\/@]+):[^@\/]+@/i, '$1:***@');
  masked = masked.replace(/(password=)[^&]+/gi, '$1***');
  return masked;
}

let cachedClient = null;
let clientPromise = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isAtlasTlsAlertError(error) {
  const text = `${error?.code || ''} ${error?.message || ''} ${error?.cause?.message || ''}`;
  return /ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR|alert number 80|tlsv1 alert internal error/i.test(text);
}

// Atlas terminates TLS at its proxy. When the caller's IP is not in the cluster's
// IP Access List, the proxy aborts the handshake with TLS alert 80
// ("tlsv1 alert internal error"), which looks like an SSL bug but is really a
// network-access rejection. On PaaS hosts (Render, …) egress IPs are dynamic and
// rotate between deploys, so a whitelist entry for a developer's home IP never
// covers the deployed service. Surface that explicitly instead of a raw SSL error.
function describeMongoConnectFailure(error, connectionString) {
  if (isAtlasTlsAlertError(error)) {
    return new Error(
      'MongoDB Atlas rejected the TLS handshake (SSL alert 80: tlsv1 alert internal error). '
      + 'This is the signature of an IP NOT in the Atlas IP Access List: the Atlas proxy aborts '
      + `the handshake, so it masquerades as an SSL failure. Target: ${sanitizeConnectionString(connectionString)}. `
      + 'FIX: Atlas dashboard -> Security -> Network Access -> Add IP Address -> 0.0.0.0/0 '
      + '(required on Render/PaaS because egress IPs are dynamic), then restart/redeploy the service. '
      + `Original error: ${error.message}`
    );
  }
  return error;
}

async function getMongoClient() {
  if (cachedClient) return cachedClient;
  if (!clientPromise) {
    clientPromise = (async () => {
      const connectionString = resolveMongoConnectionString();
      const maxAttempts = 3;
      let lastError = null;
      for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
        const client = new MongoClient(connectionString, {
          serverSelectionTimeoutMS: 15000,
          connectTimeoutMS: 15000,
          maxPoolSize: 50,
          minPoolSize: 5
        });
        try {
          await client.connect();
          await client.db(getDatabaseName(connectionString)).command({ ping: 1 });
          cachedClient = client;
          return client;
        } catch (error) {
          lastError = error;
          await client.close().catch(() => {});
          if (attempt < maxAttempts) {
            const delay = Math.min(8000, 1000 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 500);
            console.warn(`⚠️ MongoDB connect attempt ${attempt}/${maxAttempts} failed (${error.message}); retrying in ${delay}ms...`);
            await sleep(delay);
          }
        }
      }
      throw describeMongoConnectFailure(lastError, connectionString);
    })().catch((error) => {
      clientPromise = null;
      cachedClient = null;
      throw error;
    });
  }
  return clientPromise;
}

async function getDb() {
  const client = await getMongoClient();
  return client.db(getDatabaseName());
}

async function createDatabaseAdapter() {
  return getDb();
}

async function closeDb() {
  clientPromise = null;
  if (cachedClient) {
    const client = cachedClient;
    cachedClient = null;
    await client.close().catch(() => {});
  }
}

function toObjectId(value) {
  const raw = String(value || '').trim();
  if (!/^[0-9a-fA-F]{24}$/.test(raw)) return null;
  try {
    return new ObjectId(raw);
  } catch {
    return null;
  }
}

function escapeRegExp(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseJsonField(value, fallback) {
  if (Array.isArray(value) || (value && typeof value === 'object')) return value;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function asArray(value) {
  const parsed = parseJsonField(value, []);
  return Array.isArray(parsed) ? parsed : [];
}

module.exports = {
  COLLECTIONS,
  DEFAULT_DATABASE_NAME,
  isMongoUri,
  isMongoEnabled,
  resolveMongoConnectionString,
  getDatabaseName,
  sanitizeConnectionString,
  getMongoClient,
  getDb,
  createDatabaseAdapter,
  closeDb,
  toObjectId,
  escapeRegExp,
  parseJsonField,
  asArray
};
