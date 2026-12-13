const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { ObjectId } = require('mongodb');
const router = express.Router();
const { JWT_SECRET, ADMIN_EMAIL } = require('../config');
const { requireAuth } = require('../middleware/auth');
const { mirrorUserAccount } = require('../services/userDataStore');
const { COLLECTIONS, getDb, toObjectId, escapeRegExp } = require('../services/dbAdapter');
const { validateEmail, evaluatePassword } = require('../utils/authValidation');

async function usersCollection() {
  const db = await getDb();
  return db.collection(COLLECTIONS.users);
}

function serializeUser(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    email: doc.email,
    username: doc.username || null,
    password_hash: doc.password_hash || '',
    user_type: doc.user_type || 'high_school',
    created_at: doc.created_at,
    last_login: doc.last_login || null
  };
}

function updateLastLogin(userId) {
  const oid = toObjectId(userId);
  if (!oid) return;
  usersCollection()
    .then((collection) => collection.updateOne({ _id: oid }, { $set: { last_login: new Date() } }))
    .catch(() => {});
}

function getEmailLocalPart(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!email) return '';
  const atIndex = email.indexOf('@');
  if (atIndex <= 0) return email;
  return email.slice(0, atIndex);
}

async function getUserById(userId) {
  const oid = toObjectId(userId);
  if (!oid) return null;
  const collection = await usersCollection();
  return serializeUser(await collection.findOne({ _id: oid }));
}

async function getUserByEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized) return null;
  const collection = await usersCollection();
  return serializeUser(await collection.findOne({ email: normalized }));
}

async function syncUserMirror(userRow, source = 'auth_sync', options = {}) {
  if (!userRow?.id || !userRow?.email) return;
  const strict = Boolean(options?.strict);
  try {
    await mirrorUserAccount({
      appUserId: userRow.id,
      username: userRow.username || getEmailLocalPart(userRow.email) || userRow.email,
      email: userRow.email,
      passwordHash: userRow.password_hash || '',
      userType: userRow.user_type || 'high_school',
      source
    });
  } catch (mirrorError) {
    if (strict) throw mirrorError;
    console.warn(`[AUTH MIRROR] ${source} warning:`, mirrorError.message);
  }
}

async function findUserForLogin(identifier) {
  const collection = await usersCollection();
  let user = await collection.findOne({ email: identifier });

  if (!user) {
    user = await collection.findOne({
      username: { $regex: new RegExp(`^${escapeRegExp(identifier)}$`, 'i') }
    });
  }

  if (!user && !identifier.includes('@')) {
    user = await collection.findOne({
      email: { $regex: new RegExp(`^${escapeRegExp(identifier)}@`, 'i') }
    });
  }

  return serializeUser(user);
}

router.post('/register', async (req, res) => {
  try {
    const { username, email, password, user_type } = req.body;

    let primaryIdentifier = username || email;
    let normalizedEmail = email ? String(email).trim().toLowerCase() : null;

    if (!normalizedEmail) {
      normalizedEmail = String(primaryIdentifier).trim().toLowerCase();
    }

    const normalizedUsername = username ? String(username).trim() : null;

    if (!primaryIdentifier || typeof primaryIdentifier !== 'string' || primaryIdentifier.trim() === '') {
      console.log('Register failed: identifier missing');
      return res.status(400).json({ success: false, error: 'Username hoặc email là bắt buộc' });
    }

    if (!password || typeof password !== 'string' || password.trim() === '') {
      console.log('Register failed: password missing');
      return res.status(400).json({ success: false, error: 'Mật khẩu là bắt buộc' });
    }

    const emailValidation = validateEmail(normalizedEmail);
    if (!email || !emailValidation.valid) {
      return res.status(400).json({ success: false, error: emailValidation.error || 'Email chưa đúng định dạng' });
    }

    const passwordStrength = evaluatePassword(password);
    if (!passwordStrength.acceptable) {
      return res.status(400).json({
        success: false,
        error: 'Mật khẩu chưa đủ mạnh: cần tối thiểu 8 ký tự, gồm chữ thường, chữ hoa, số, ký tự đặc biệt và không chứa khoảng trắng'
      });
    }

    const confirmPassword = req.body.confirm_password ?? req.body.confirmPassword ?? req.body.retype_password;
    if (typeof confirmPassword !== 'undefined' && confirmPassword !== password) {
      return res.status(400).json({ success: false, error: 'Mật khẩu nhập lại không khớp' });
    }

    if (normalizedEmail === String(ADMIN_EMAIL || '').trim().toLowerCase()) {
      console.log('Register failed: admin email');
      return res.status(400).json({ success: false, error: 'Tài khoản admin là cố định, không thể tạo mới' });
    }

    if (user_type === 'admin') {
      console.log('Register failed: user_type is admin');
      return res.status(400).json({ success: false, error: 'Không thể tạo tài khoản admin' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const userType = user_type || 'high_school';

    let loginName = normalizedUsername || getEmailLocalPart(normalizedEmail) || normalizedEmail;
    if (!loginName) {
      loginName = normalizedEmail;
    }

    console.log('Registering user:', { email: normalizedEmail, username: normalizedUsername });

    const collection = await usersCollection();
    const existingUser = await collection.findOne({
      $or: [
        { email: normalizedEmail },
        { username: { $regex: new RegExp(`^${escapeRegExp(loginName)}$`, 'i') } }
      ]
    });

    if (existingUser) {
      console.log('Register failed: User already exists');
      return res.status(400).json({ success: false, error: 'Tài khoản đã tồn tại' });
    }

    const newId = new ObjectId();
    try {
      await collection.insertOne({
        _id: newId,
        email: normalizedEmail,
        username: loginName,
        password_hash: passwordHash,
        user_type: userType,
        created_at: new Date(),
        last_login: null
      });
    } catch (insertError) {
      if (insertError && insertError.code === 11000) {
        return res.status(400).json({ success: false, error: 'Tài khoản đã tồn tại' });
      }
      throw insertError;
    }

    const insertedUser = await getUserById(String(newId)) || await getUserByEmail(normalizedEmail);
    if (!insertedUser?.id) {
      throw new Error('Đăng ký thất bại: user chưa được lưu vào database');
    }

    if (String(insertedUser.email || '').toLowerCase() !== normalizedEmail) {
      throw new Error('Đăng ký thất bại: dữ liệu email lưu không khớp');
    }

    const resolvedUserType = insertedUser.user_type || userType;
    const resolvedUsername = insertedUser.username || loginName || getEmailLocalPart(normalizedEmail) || normalizedEmail;

    // The primary user is already persisted in `users`; the mirror copy in
    // the same MongoDB database is best-effort and must not turn a successful
    // registration into a 500 (which would make the account look uncreated).
    await syncUserMirror(
      {
        ...insertedUser,
        username: resolvedUsername,
        user_type: resolvedUserType,
        password_hash: insertedUser.password_hash || passwordHash
      },
      'auth_register'
    );

    const token = jwt.sign({
      user_id: insertedUser.id,
      username: resolvedUsername,
      email: normalizedEmail,
      user_type: resolvedUserType
    }, JWT_SECRET, { expiresIn: '7d' });

    console.log('User registered successfully:', insertedUser.id);

    res.json({
      success: true,
      data: {
        user_id: insertedUser.id,
        username: resolvedUsername,
        email: normalizedEmail,
        user_type: resolvedUserType,
        token
      }
    });
  } catch (error) {
    console.log('Register error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const identifier = (username || email || '').trim().toLowerCase();

    if (!identifier) {
      return res.status(400).json({ success: false, error: 'Username hoặc email là bắt buộc' });
    }

    if (!password || typeof password !== 'string' || password.trim() === '') {
      return res.status(400).json({ success: false, error: 'Mật khẩu là bắt buộc' });
    }

    const user = await findUserForLogin(identifier);
    if (!user) {
      return res.status(401).json({ success: false, error: 'Tài khoản không tồn tại. Vui lòng đăng ký trước.' });
    }

    const valid = await bcrypt.compare(password, user.password_hash || '');
    if (!valid) {
      return res.status(401).json({ success: false, error: 'Sai mật khẩu' });
    }

    updateLastLogin(user.id);

    const resolvedUsername = user.username || getEmailLocalPart(user.email) || user.email;
    await syncUserMirror(
      {
        ...user,
        username: resolvedUsername
      },
      'auth_login'
    );

    const token = jwt.sign({
      user_id: user.id,
      username: resolvedUsername,
      email: user.email,
      user_type: user.user_type
    }, JWT_SECRET, { expiresIn: '7d' });

    console.log('Login successful for user:', user.email);

    res.json({
      success: true,
      data: {
        user_id: user.id,
        username: resolvedUsername,
        email: user.email,
        user_type: user.user_type,
        token
      }
    });
  } catch (error) {
    console.log('Login error:', error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  try {
    const tokenUser = req.user || {};
    const dbUser = await getUserById(tokenUser.user_id);

    if (!dbUser?.id) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }

    const resolvedUsername = dbUser.username || getEmailLocalPart(dbUser.email) || dbUser.email;
    const resolvedType = dbUser.user_type || tokenUser.user_type || 'high_school';

    await syncUserMirror(
      {
        ...dbUser,
        username: resolvedUsername,
        user_type: resolvedType
      },
      'auth_me'
    );

    res.json({
      success: true,
      data: {
        user_id: dbUser.id,
        username: resolvedUsername,
        email: dbUser.email,
        user_type: resolvedType
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
