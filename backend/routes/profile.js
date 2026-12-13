const express = require('express');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const { mirrorUserAccount } = require('../services/userDataStore');
const { COLLECTIONS, getDb, toObjectId, asArray } = require('../services/dbAdapter');

function normalizeUserType(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'high_school' || normalized === 'university' || normalized === 'professional') {
    return normalized;
  }
  return null;
}

function parseNullableNumber(value) {
  if (value === null || typeof value === 'undefined') return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function normalizeWorkStyle(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'remote' || normalized === 'office' || normalized === 'hybrid') {
    return normalized;
  }
  return null;
}

function normalizeProfileByEducationLevel({
  educationLevel,
  currentGrade,
  workExperienceYears,
  preferredWorkStyle
}) {
  if (educationLevel === 'professional') {
    return {
      current_grade: null,
      work_experience_years: workExperienceYears,
      preferred_work_style: preferredWorkStyle
    };
  }

  if (educationLevel === 'high_school' || educationLevel === 'university') {
    return {
      current_grade: currentGrade,
      work_experience_years: null,
      preferred_work_style: null
    };
  }

  return {
    current_grade: currentGrade,
    work_experience_years: workExperienceYears,
    preferred_work_style: preferredWorkStyle
  };
}

function parseArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : value.split(',').map(v => v.trim()).filter(Boolean);
    } catch {
      return value.split(',').map(v => v.trim()).filter(Boolean);
    }
  }
  return [];
}

function serializeProfile(doc) {
  if (!doc) return null;
  return {
    id: String(doc._id),
    user_id: doc.user_id ? String(doc.user_id) : null,
    skills: JSON.stringify(asArray(doc.skills)),
    interests: JSON.stringify(asArray(doc.interests)),
    education_level: doc.education_level || null,
    current_grade: doc.current_grade ?? null,
    work_experience_years: doc.work_experience_years ?? null,
    preferred_work_style: doc.preferred_work_style || null,
    created_at: doc.created_at ? new Date(doc.created_at).toISOString() : undefined,
    updated_at: doc.updated_at ? new Date(doc.updated_at).toISOString() : undefined
  };
}

router.get('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    if (req.user.user_type !== 'admin' && String(req.user.user_id) !== String(id)) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }

    const db = await getDb();
    const row = await db.collection(COLLECTIONS.profiles).findOne({ user_id: String(id) });
    res.json({ success: true, data: serializeProfile(row) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/:id', requireAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const targetId = req.user.user_type === 'admin' ? id : req.user.user_id;
    const { skills, interests, education_level, current_grade, work_experience_years, preferred_work_style } = req.body;
    const normalizedEducationLevel = normalizeUserType(education_level);

    if (education_level && !normalizedEducationLevel) {
      return res.status(400).json({ success: false, error: 'Invalid education_level' });
    }

    const parsedCurrentGrade = parseNullableNumber(current_grade);
    const parsedWorkYears = parseNullableNumber(work_experience_years);
    const normalizedWorkStyle = normalizeWorkStyle(preferred_work_style);

    const normalizedByLevel = normalizeProfileByEducationLevel({
      educationLevel: normalizedEducationLevel,
      currentGrade: parsedCurrentGrade,
      workExperienceYears: parsedWorkYears,
      preferredWorkStyle: normalizedWorkStyle
    });

    const now = new Date();
    const db = await getDb();
    await db.collection(COLLECTIONS.profiles).updateOne(
      { user_id: String(targetId) },
      {
        $set: {
          user_id: String(targetId),
          skills: parseArray(skills),
          interests: parseArray(interests),
          education_level: normalizedEducationLevel,
          current_grade: normalizedByLevel.current_grade,
          work_experience_years: normalizedByLevel.work_experience_years,
          preferred_work_style: normalizedByLevel.preferred_work_style,
          updated_at: now
        },
        $setOnInsert: { created_at: now }
      },
      { upsert: true }
    );

    if (normalizedEducationLevel) {
      const userOid = toObjectId(targetId);
      if (userOid) {
        await db.collection(COLLECTIONS.users).updateOne(
          { _id: userOid },
          { $set: { user_type: normalizedEducationLevel } }
        );

        try {
          const userRow = await db.collection(COLLECTIONS.users).findOne({ _id: userOid });
          if (userRow?.email) {
            await mirrorUserAccount({
              appUserId: String(userRow._id),
              username: userRow.username || userRow.email,
              email: userRow.email,
              passwordHash: userRow.password_hash || '',
              userType: userRow.user_type || normalizedEducationLevel,
              source: 'profile_update'
            });
          }
        } catch (mirrorError) {
          console.warn('Profile mirror warning:', mirrorError.message);
        }
      }

      return res.json({ success: true, data: { updated: true, user_type: normalizedEducationLevel } });
    }

    res.json({ success: true, data: { updated: true } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
