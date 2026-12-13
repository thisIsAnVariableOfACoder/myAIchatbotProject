require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const {
  createDatabaseAdapter,
  resolveMongoConnectionString,
  sanitizeConnectionString,
  getDatabaseName
} = require('./services/dbAdapter');

const { initDbIfNeeded } = require('./services/dbInit');
const { initCatalogSchema } = require('./services/careerCatalog');
const { getUserDataDb } = require('./services/userDataStore');

const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const chatRoutes = require('./routes/chat');
const adminRoutes = require('./routes/admin');
const analyticsRoutes = require('./routes/analytics');
const exploreRoutes = require('./routes/explore');
const chatbotRoutes = require('./routes/chatbot');
const translateRoutes = require('./routes/translate');

const app = express();

/* =========================
   ENV + BASIC CONFIG
========================= */

const PORT = process.env.PORT || 3001;
const FRONTEND_URL = process.env.FRONTEND_URL || "*";

// FRONTEND_URL may contain one origin or a comma-separated list, e.g.
// http://localhost:5173,https://thisisanvariableofacoder.github.io
const configuredOrigins = String(FRONTEND_URL)
  .split(',')
  .map((value) => value.trim().replace(/\/+$/, ''))
  .filter(Boolean);
const allowAnyOrigin = configuredOrigins.includes('*');

function isLocalhostOrigin(origin) {
  try {
    return /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(new URL(origin).hostname);
  } catch {
    return false;
  }
}

function corsOrigin(origin, callback) {
  if (!origin) return callback(null, true);
  if (allowAnyOrigin) return callback(null, true);
  const normalizedOrigin = String(origin).trim().replace(/\/+$/, '');
  const isAllowed = configuredOrigins.includes(normalizedOrigin)
    || (process.env.NODE_ENV !== 'production' && isLocalhostOrigin(normalizedOrigin));
  return callback(null, isAllowed);
}

/* =========================
   MIDDLEWARE
========================= */

// CORS fix cho production
// Note: credentials=true cannot be used with Access-Control-Allow-Origin: '*'
const corsOptions = {
  origin: corsOrigin,
  credentials: !allowAnyOrigin
};
app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(express.json());

/* =========================
   DATABASE SETUP
========================= */

let maskedConnection = '';
try {
  const connection = resolveMongoConnectionString();
  maskedConnection = sanitizeConnectionString(connection);
  console.log('🌐 Using ONLINE database (MongoDB)');
  console.log('🌐 MONGODB_URI:', maskedConnection);
  console.log('🌐 Database:', getDatabaseName(connection));
} catch (error) {
  console.error('❌ MongoDB configuration missing/invalid:', error.message);
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error('❌ Thiếu JWT_SECRET trong backend/.env. Hãy đặt một chuỗi bí mật dài rồi khởi động lại backend.');
  process.exit(1);
}

initializeMainDb();

async function initializeMainDb() {
  try {
    global.db = await createDatabaseAdapter();
    console.log('✅ DB connected');

    const result = await initDbIfNeeded(global.db);
    if (result?.seeded) {
      console.log('🌱 DB seeded with sample data');
    }

    await initCatalogSchema();
    console.log('📚 Catalog schema ready');

    try {
      const userDataDb = await getUserDataDb();
      if (userDataDb) {
        console.log('🗂️ userDATA schema ready');
      }
    } catch (userDataErr) {
      console.warn('⚠️ userDATA initialization warning:', userDataErr.message);
    }

    startServer();
  } catch (e) {
    console.error('❌ DB init failed:', e.message);
    process.exit(1);
  }
}

/* =========================
   ROUTES
========================= */

app.get('/health', (req, res) => {
  res.json({
    status: "ok",
    database: "mongodb",
    database_name: getDatabaseName(),
    time: new Date().toISOString(),
    environment: process.env.NODE_ENV || "development"
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/explore', exploreRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/translate', translateRoutes);

/* =========================
   FRONTEND SERVE (OPTIONAL)
========================= */

const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');

const disableFrontendServe = String(process.env.DISABLE_FRONTEND_SERVE || '').trim().toLowerCase() === 'true';
const shouldServeFrontend = !disableFrontendServe;

if (shouldServeFrontend && fs.existsSync(frontendDist)) {
  console.log("🌐 Serving frontend build");

  app.use(express.static(frontendDist));

  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ success: false, error: 'API not found' });
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });

} else {
  console.log("ℹ️ Frontend build not served (use Vite dev server)");

  app.get('/', (_req, res) => {
    res.status(200).send(
      [
        'Backend is running.',
        '',
        'UI is not served from this port in dev mode.',
        'Open the Vite dev server at: http://localhost:5173/',
        'API health check: http://localhost:3001/health'
      ].join('\n')
    );
  });

  app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
      return res.status(404).json({ success: false, error: 'API not found' });
    }
    return res.status(404).send('Not found. In dev mode, open UI at http://localhost:5173/');
  });
}

/* =========================
   START SERVER
========================= */

function startServer() {
  const server = app.listen(PORT, () => {
    console.log('🚀 ===============================');
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🔗 Health check: /health`);
    console.log('🚀 ===============================');
  });
  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`❌ Cổng ${PORT} đã có một backend khác đang chạy (EADDRINUSE). Hãy tắt tiến trình cũ đang giữ cổng ${PORT} hoặc đổi biến PORT trong backend/.env rồi khởi động lại.`);
    } else {
      console.error('❌ Server error:', err.message);
    }
    process.exit(1);
  });
}

/* =========================
   ERROR HANDLER
========================= */

app.use((err, req, res, next) => {
  console.error("🔥 Server Error:", err);
  res.status(500).json({
    success: false,
    message: "Internal Server Error"
  });
});
