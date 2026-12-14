const express = require('express');
const https = require('https');
const router = express.Router();
const { requireAuth } = require('../middleware/auth');
const {
  getConversationState,
  recordAnswer,
  getNextQuestion,
  getCareerRecommendations,
  serializeConversationState,
  hydrateConversationState
} = require('../services/questionEngine');
const llmScorer = require('../services/llmScorer');
const { detectLanguageFromTexts, getOpenersForLanguage } = require('../services/languageDetector');
const { isEnabled: isLlmEnabled, cleanBotReplyText, extractSuggestedQuestionsFromText } = llmScorer;
const { scoreAllCareersAsync } = require('../services/matcher');
const {
  mirrorChatMessage,
  mirrorCareerProbabilities,
  deleteMirroredConversationData,
  deleteMirroredUserHistory
} = require('../services/userDataStore');
const { COLLECTIONS, getDb, asArray } = require('../services/dbAdapter');

const MEMORY_MESSAGES = [];
const MIN_CONF_SCORE = 1;
const MIN_CONF_COUNT = 5;
const MAX_QUESTIONS = 50;
const MIN_REFINEMENT_QUESTIONS = 14;
const EXTRA_REFINEMENT_QUESTIONS_ON_REQUEST = 12;

function getRequiredRefinementQuestions(state, requestedMore) {
  const explicitlyRequested = Boolean(requestedMore || state?.forceDeeperRefinement);
  return explicitlyRequested
    ? MIN_REFINEMENT_QUESTIONS + EXTRA_REFINEMENT_QUESTIONS_ON_REQUEST
    : MIN_REFINEMENT_QUESTIONS;
}

function isPotentialQuestionText(message) {
  const text = String(message || '').trim();
  if (!text) return false;
  return text.includes('?');
}

// Nhận diện câu hỏi người dùng GỬI CHO AI bằng dấu hiệu xác định, dùng để hiệu chỉnh
// kết quả phân loại của LLM (LLM hay xếp cả câu phát biểu về bản thân thành "question"
// khi chưa có pending_question, khiến tín hiệu nghề nghiệp bị bỏ qua).
function looksLikeUserQuestionToBot(message) {
  const raw = String(message || '').trim();
  if (!raw) return false;
  if (raw.includes('?')) return true;
  const n = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (/^(cho toi hoi|cho minh hoi|toi muon hoi|minh muon hoi|toi co the hoi)\b/.test(n)) return true;
  if (/\b(lam sao|tai sao|the nao|bao nhieu|bang bao nhieu|o dau|khi nao|nghe nao|nganh nao|co phai khong|duoc khong|hoc gi|lam gi|can gi|ky nang gi|nghe gi|nganh gi|mon gi|dieu gi|ra sao|bao lau|nhu the nao|vi sao|cach nao)\b/.test(n)) return true;
  if (/^(ban|may) (co the|la ai|ten|bao nhieu|co phai)\b/.test(n)) return true;
  // English / Spanish / French / German / Portuguese question starts (normalized, no diacritics).
  // Anchored at message start; Vietnamese normalized text colliding with these is negligible
  // because the two-word EN forms (can you, do i, …) cannot occur in Vietnamese statements.
  if (/^(what|how|why|when|where|which|who|can you|could you|do i|should i|is there|are there|am i)\b/.test(n)) return true;
  if (/^(como|que|cual|cuan|cuando|donde|comment|pourquoi|quel|quelle|quels|quelles|quand|ou|wie|warum|wann|wo|was|quando|onde|qual|quais)\b/.test(n)) return true;
  return false;
}

// Phát biểu dài về bản thân/kinh nghiệm đi kèm câu hỏi thường mang ý "both"
 // (vừa trả lời vừa hỏi thêm) nên để LLM phân loại thay vì fast-path xác định.
function looksLikeStrongSelfStatement(message) {
  const raw = String(message || '');
  if (raw.trim().length > 160) return true;
  const n = raw.toLowerCase();
  return /(tôi (thích|giỏi|đang học|muốn|có kinh nghiệm)|toi (thich|gioi|dang hoc|muon)\b|i (like|love|am studying|have experience|want)|my (name|goal|major)|kinh nghiệm của (tôi|mình))/.test(n);
}

const BUSY_DEFLECTIONS = {
  vi: 'Xin lỗi bạn, hệ thống đang bận nên mình chưa trả lời chi tiết câu hỏi này được. Bạn gửi lại câu hỏi sau ít giây giúp mình nhé.',
  en: 'Sorry, the system is busy right now and I could not answer that in detail yet. Please resend your question in a few seconds.',
  es: 'Perdón, el sistema está ocupado y aún no puedo responder eso en detalle. Por favor envía tu pregunta de nuevo en unos segundos.',
  fr: 'Désolé, le système est occupé et je ne peux pas encore répondre en détail. Veuillez renvoyer votre question dans quelques secondes.',
  de: 'Tut mir leid, das System ist gerade beschäftigt und ich kann darauf noch nicht im Detail antworten. Bitte sende deine Frage in ein paar Sekunden erneut.',
  pt: 'Desculpe, o sistema está ocupado e ainda não consigo responder isso em detalhes. Envie sua pergunta de novo em alguns segundos.',
  it: 'Scusa, il sistema è occupato e non posso ancora rispondere nel dettaglio. Reiniva la tua domanda tra qualche secondo.',
  id: 'Maaf, sistem sedang sibuk dan saya belum bisa menjawab secara detail. Kirim lagi pertanyaanmu dalam beberapa detik.',
  nl: 'Sorry, het systeem is druk en ik kan daar nog niet in detail op antwoorden. Stuur je vraag over een paar seconden opnieuw.'
};

function busyDeflectionFor(language) {
  return BUSY_DEFLECTIONS[language?.code] || BUSY_DEFLECTIONS.en;
}

function safeParse(value, fallback) {
  if (Array.isArray(value) || (value && typeof value === 'object')) return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function normalizeUserType(value) {
  const normalized = String(value || '').trim().toLowerCase();
  if (normalized === 'high_school' || normalized === 'university' || normalized === 'professional') {
    return normalized;
  }
  return null;
}

async function loadProfileUserTypeFromDb(userId) {
  if (!userId) return null;
  try {
    const db = await getDb();
    const row = await db.collection(COLLECTIONS.profiles).findOne(
      { user_id: String(userId) },
      { projection: { education_level: 1 } }
    );
    return normalizeUserType(row?.education_level);
  } catch {
    return null;
  }
}

function makeConversationalQuestion(question, turnIndex = 0, language = null) {
  const text = String(question || '').trim();
  if (!text) return '';
  if (/^(cảm ơn|mình hiểu|mình ghi nhận|rất tốt|tuyệt vời|điều đó rất hữu ích)/i.test(text)) {
    return text;
  }

  // Opener phải cùng ngôn ngữ với tin nhắn người dùng; ngôn ngữ chưa có opener thì
  // giữ nguyên câu hỏi của LLM thay vì chèn opener sai ngôn ngữ.
  let openers = getOpenersForLanguage(language);
  if (openers.length === 0 && language && language.code) return text;
  if (openers.length === 0) {
    // Chưa detect được ngôn ngữ: suy ra từ chính câu hỏi (Việt có dấu / còn lại coi là Anh).
    const looksVietnamese = /[àáảãạăâèéẻẽẹêìíỉĩịòóỏõọôơùúủũụưừứửữựỳýỷỹỵđ]/i.test(text);
    openers = getOpenersForLanguage({ code: looksVietnamese ? 'vi' : 'en' });
  }
  const idx = Math.abs(Number(turnIndex || 0)) % openers.length;
  return `${openers[idx]} ${text}`;
}

const REMINDER_PREFIXES = {
  vi: 'Để tiếp tục tư vấn, mình nhắc lại câu hỏi trước đó: ',
  en: 'To continue, here is my previous question again: ',
  es: 'Para continuar, repito mi pregunta anterior: ',
  fr: 'Pour continuer, je répète ma question précédente : ',
  de: 'Um fortzufahren, hier ist meine vorherige Frage noch einmal: ',
  pt: 'Para continuar, repito minha pergunta anterior: ',
  it: 'Per continuare, ripeto la mia domanda precedente: ',
  id: 'Untuk melanjutkan, saya ulangi pertanyaan sebelumnya: ',
  nl: 'Om verder te gaan, hier is mijn vorige vraag nog eens: '
};

function reminderPrefix(language) {
  if (!language || !language.code) return REMINDER_PREFIXES.vi;
  return REMINDER_PREFIXES[language.code] || '';
}

const GENERIC_QUESTIONS_BY_LANGUAGE = {
  vi: [
    'Bạn có thể kể thêm về kỹ năng hoặc môn học/hoạt động mà bạn làm tốt nhất không?',
    'Điều gì khiến bạn hứng thú nhất khi nghĩ về công việc tương lai?',
    'Bạn thích làm việc với con người, số liệu, máy tính hay sáng tạo nội dung hơn? Vì sao?',
    'Bạn muốn ưu tiên điều gì nhất khi chọn nghề: thu nhập, sự ổn định, đam mê hay cân bằng thời gian?',
    'Bạn đã từng thử hoạt động hay dự án nào khiến bạn thấy hợp với mình chưa?'
  ],
  en: [
    'Can you tell me more about the skill, subject, or activity you do best?',
    'What excites you most when you think about your future job?',
    'Do you prefer working with people, numbers, computers, or creating content? Why?',
    'What matters most to you when choosing a career: income, stability, passion, or work-life balance?',
    'Have you tried any activity or project that felt like a good fit for you?'
  ],
  es: [
    '¿Puedes contarme más sobre la habilidad, asignatura o actividad en la que mejor te va?',
    '¿Qué te entusiasma más al pensar en tu futuro empleo?',
    '¿Prefieres trabajar con personas, números, computadoras o crear contenido? ¿Por qué?'
  ],
  fr: [
    'Pouvez-vous me dire davantage sur la matière ou l\'activité dans laquelle vous réussissez le mieux ?',
    'Qu\'est-ce qui vous enthousiasme le plus quand vous pensez à votre futur métier ?',
    'Préférez-vous travailler avec des personnes, des chiffres, des ordinateurs ou créer du contenu ? Pourquoi ?'
  ],
  de: [
    'Kannst du mir mehr über die Fähigkeit, das Fach oder die Aktivität erzählen, in der du am besten bist?',
    'Was begeistert dich am meisten, wenn du an deinen künftigen Beruf denkst?',
    'Arbeitest du lieber mit Menschen, Zahlen, Computern oder kreativen Inhalten? Warum?'
  ],
  pt: [
    'Você pode me contar mais sobre a habilidade, matéria ou atividade em que você vai melhor?',
    'O que mais te anima ao pensar no seu futuro trabalho?',
    'Você prefere trabalhar com pessoas, números, computador ou criar conteúdo? Por quê?'
  ],
  it: [
    'Puoi raccontarmi di più sulla materia o attività in cui riesci meglio?',
    'Cosa ti entusiasma di più pensando al tuo futuro lavoro?',
    'Preferisci lavorare con persone, numeri, computer o creare contenuti? Perché?'
  ],
  id: [
    'Bisakah kamu ceritakan lebih banyak tentang keterampilan, mata pelajaran, atau aktivitas yang paling kamu kuasai?',
    'Apa yang paling membuatmu bersemangat saat memikirkan pekerjaan masa depanmu?',
    'Kamu lebih suka bekerja dengan orang, angka, komputer, atau membuat konten? Mengapa?'
  ],
  nl: [
    'Kun je meer vertellen over het vak of de activiteit waarin je het beste bent?',
    'Wat enthousiasmeert je het meest als je aan je toekomstige baan denkt?',
    'Werk je liever met mensen, cijfers, computers of creatieve content? Waarom?'
  ]
};

function normalizeSuggestionText(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function isQuestionSuggestion(text) {
  const value = normalizeSuggestionText(text).toLowerCase();
  if (!value) return false;
  return value.includes('?');
}

// Câu hỏi phỏng vấn kiểu chatbot hỏi ngược lại người dùng ("Bạn giỏi môn gì?", "Bạn đang học ngành gì?")
// không bao giờ được hiện làm suggestion để người dùng bấm gửi ngược lại chatbot.
function isInterviewStyleQuestion(text) {
  const n = normalizeSuggestionText(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!n) return false;
  if (/^(ban|may|cau) co the\b/.test(n)) return false;
  if (/\btoi\b/.test(n) && /^(ban|may|cau)\b/.test(n) && /\b(nghi|goi y|tu van| danh gia|nhan xet)/.test(n)) return false;
  if (/\btoi\b/.test(n) && /\b(khong|co)\b.*\?$/.test(`${n} ?`)) {
    // Dạng "Bạn có nghĩ tôi hợp... không?" là user hỏi bot về chính mình -> cho phép.
    if (/\b(nghi|hop|phu hop)\b/.test(n)) return false;
  }
  return /^(ban|may|cau) (gioi|dang|thich|hoc|lam|muon|da|se|uoc|dinh|co|hay|ke|chia se|cho biet)\b/.test(n);
}

function isAnswerSuggestion(text) {
  const value = normalizeSuggestionText(text);
  if (!value) return false;
  if (isQuestionSuggestion(value)) return false;

  const simpleYesNo = /^(có|không|có thể|chưa chắc|đúng|sai)$/i;
  if (simpleYesNo.test(value)) return true;

  const wordCount = value.split(' ').filter(Boolean).length;
  return wordCount <= 6;
}

function stripInlineSuggestionText(text) {
  return cleanBotReplyText(text);
}

function extractInlineSuggestedQuestions(text) {
  return {
    text: cleanBotReplyText(text),
    questions: extractSuggestedQuestionsFromText(text)
  };
}

function normalizeSuggestionKey(text) {
  return normalizeSuggestionText(text).toLowerCase().replace(/[\s?!.]+$/u, '').trim();
}

// Suggestion là tập gợi ý gửi nhanh gồm CẢ câu trả lời sẵn cho câu hỏi bot vừa đặt
// LẪN câu hỏi người dùng có thể hỏi ngược lại chatbot. Điều kiện loại duy nhất:
// không được là câu phỏng vấn mà chatbot sẽ tự hỏi user, và không lặp lại câu bot vừa hỏi.
function mergeSuggestionItems(items, botQuestionText = null) {
  const botKey = botQuestionText ? normalizeSuggestionKey(botQuestionText) : '';
  const answers = [];
  const questions = [];
  const seen = new Set();
  for (const raw of items || []) {
    const text = normalizeSuggestionText(raw);
    if (!text) continue;
    const key = normalizeSuggestionKey(text);
    if (!key || seen.has(key)) continue;
    if (botKey && (botKey === key || (key.length >= 5 && botKey.includes(key)))) continue;
    if (isQuestionSuggestion(text)) {
      if (isInterviewStyleQuestion(text)) continue;
      questions.push(text);
    } else {
      answers.push(text);
    }
    seen.add(key);
  }
  return [...answers, ...questions].slice(0, 6);
}

function mergeSuggestionLists(answerItems, questionItems, botQuestionText = null) {
  return mergeSuggestionItems([...(answerItems || []), ...(questionItems || [])], botQuestionText);
}

function pickSuggestedQuestions(suggestions, mode = 'question', botQuestionText = null) {
  // mode chỉ còn mang tính tham khảo tương thích cũ: phân loại theo nội dung thực tế
  // để luôn trộn được cả gợi ý trả lời lẫn câu hỏi hỏi ngược chatbot.
  void mode;
  return mergeSuggestionItems(Array.isArray(suggestions) ? suggestions : [], botQuestionText);
}

function computeSuggestionType(suggestions) {
  const items = Array.isArray(suggestions) ? suggestions : [];
  const hasQuestion = items.some((s) => isQuestionSuggestion(s));
  const hasAnswer = items.some((s) => !isQuestionSuggestion(s));
  if (hasAnswer && hasQuestion) return 'mixed';
  if (hasQuestion) return 'question';
  return 'answer';
}

// Chọn số nghề hiển thị động theo ngưỡng tương đối với nghề dẫn đầu,
// thay vì luôn hiện đúng 10 nghề kể cả khi chỉ có 1-2 ứng viên thực sự mạnh.
function selectDisplayRecommendations(sortedRecommendations) {
  if (!Array.isArray(sortedRecommendations) || sortedRecommendations.length === 0) return [];
  const sorted = [...sortedRecommendations].sort((a, b) => Number(b.match_score || 0) - Number(a.match_score || 0));
  const topScore = Number(sorted[0].match_score || 0);
  const threshold = Math.max(20, topScore * 0.7);
  const picked = sorted.filter((r) => Number(r.match_score || 0) >= threshold);
  return (picked.length ? picked : sorted.slice(0, 1)).slice(0, 10);
}

function normalizeRecommendationsWithProbability(recommendations) {
  if (!Array.isArray(recommendations) || recommendations.length === 0) return [];

  const sanitized = recommendations
    .map((rec) => ({
      ...rec,
      career_name: String(rec?.career_name || '').trim(),
      match_score: Math.max(0, Math.min(100, Number(rec?.match_score || 0))),
      reasons: Array.isArray(rec?.reasons) ? rec.reasons : []
    }))
    .filter((rec) => rec.career_name && rec.match_score > 0)
    .sort((a, b) => b.match_score - a.match_score)
    .slice(0, 10);

  if (sanitized.length === 0) return [];

  const maxScore = Math.max(...sanitized.map((r) => r.match_score));
  const temperature = 12;
  const weights = sanitized.map((r) => Math.exp((r.match_score - maxScore) / temperature));
  const sumWeights = weights.reduce((sum, w) => sum + w, 0);

  return sanitized.map((r, idx) => ({
    ...r,
    probability: sumWeights > 0 ? (weights[idx] / sumWeights) : (1 / sanitized.length)
  }));
}

function getQuestionCount(state) {
  const all = [...(state?.answers || []), ...(state?.refinementAnswers || [])];
  return all.filter((a) => String(a?.questionId || '').startsWith('ai_question_')).length;
}

function getRefinementQuestionCount(state) {
  const all = [...(state?.answers || []), ...(state?.refinementAnswers || [])];
  return all.filter((a) => String(a?.questionId || '').startsWith('ai_refine_')).length;
}

function isAffirmativeRefinementRequest(message) {
  const text = String(message || '').trim().toLowerCase();
  if (!text) return false;
  return /(chua hai long|chưa hài lòng|hoi tiep|hỏi thêm|hoi them|muon them|muốn thêm|them cau hoi|thêm câu hỏi|tiep tuc|tiếp tục)/i.test(text);
}

function buildProfileFromState(profile, state, fallbackEducationLevel) {
  const safeProfile = { ...(state?.profile || {}), ...(profile || {}) };
  if (!state) {
    return {
      ...safeProfile,
      education_level: safeProfile.education_level || fallbackEducationLevel || 'high_school'
    };
  }
  const baseSkills = safeParse(safeProfile?.skills, []);
  const baseInterests = safeParse(safeProfile?.interests, []);
  const skillSet = new Set([...(baseSkills || []), ...(state.collectedSkills || [])]);
  const interestSet = new Set([...(baseInterests || []), ...(state.collectedInterests || [])]);
  return {
    ...safeProfile,
    skills: JSON.stringify(Array.from(skillSet)),
    interests: JSON.stringify(Array.from(interestSet)),
    education_level: safeProfile.education_level || fallbackEducationLevel || 'high_school'
  };
}

function buildAnswersText(state, latestMessage) {
  const parts = [];
  if (latestMessage) parts.push(latestMessage);
  if (Array.isArray(state?.answers)) {
    for (const item of state.answers) {
      if (item?.a) parts.push(item.a);
    }
  }
  return parts.join(' ');
}

async function loadConversationState(convId, userId, userTypeFallback) {
  if (!convId || !userId) return null;
  try {
    const db = await getDb();
    const row = await db.collection(COLLECTIONS.conversationState).findOne({
      conversation_id: convId,
      user_id: String(userId)
    });
    const parsed = row?.state || safeParse(row?.state_json, null);
    if (!parsed) return null;
    return hydrateConversationState(convId, parsed, userTypeFallback);
  } catch {
    return null;
  }
}

async function saveConversationState(convId, userId, state) {
  if (!convId || !userId || !state) return;
  const payload = serializeConversationState(state);
  if (!payload) return;
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.conversationState).updateOne(
      { conversation_id: convId },
      {
        $set: {
          conversation_id: convId,
          user_id: String(userId),
          state: payload,
          updated_at: new Date()
        },
        $setOnInsert: { created_at: new Date() }
      },
      { upsert: true }
    );
  } catch {
    // persistence is best-effort for conversation state
  }
}

function serializeMessage(doc) {
  if (!doc) return doc;
  const isBot = String(doc.sender || '').toLowerCase() === 'bot';
  return {
    id: String(doc._id),
    conversation_id: doc.conversation_id,
    user_id: doc.user_id ? String(doc.user_id) : null,
    sender: doc.sender,
    message: isBot ? (cleanBotReplyText(doc.message) || doc.message) : doc.message,
    node_id: doc.node_id || null,
    created_at: doc.created_at ? new Date(doc.created_at).toISOString() : undefined
  };
}


router.post('/message', requireAuth, async (req, res) => {
  try {
    const { conversation_id, message, current_node, user_type, request_more, profile: bodyProfile } = req.body;
    const authUser = req.user;
    const userId = authUser?.user_id || null;
    const tokenUserType = normalizeUserType(authUser?.user_type);
    const bodyUserType = normalizeUserType(user_type);

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: 'Bạn cần đăng nhập để sử dụng chatbot và lưu lịch sử.'
      });
    }

    // DEBUG: Log userType flow
    console.log('[CHAT DEBUG] /message - authUser.user_type:', authUser?.user_type);
    console.log('[CHAT DEBUG] /message - req.body.user_type:', user_type);
    console.log('[CHAT DEBUG] /message - userId:', userId);

    const convId = conversation_id || `conv_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

    if (userId) {
      await ensureConversation(convId, userId, message);
      await saveMessage(convId, userId, 'user', message || '', current_node || null);
    }

    let state = getConversationState(convId, tokenUserType || bodyUserType || 'high_school');
    if (userId) {
      const hydrated = await loadConversationState(convId, userId, tokenUserType || bodyUserType || 'high_school');
      if (hydrated) state = hydrated;
    }
    if (bodyProfile) {
      state.profile = bodyProfile;
    }

    const profileUserType = normalizeUserType(bodyProfile?.education_level || state?.profile?.education_level);
    const dbProfileUserType = profileUserType ? null : await loadProfileUserTypeFromDb(userId);
    const effectiveUserType = profileUserType || dbProfileUserType || bodyUserType || tokenUserType || 'high_school';

    if (!state.profile || typeof state.profile !== 'object') {
      state.profile = {};
    }

    if (state.userType && state.userType !== effectiveUserType) {
      // Khi đổi loại hồ sơ, reset câu hỏi đang chờ để bot chuyển ngữ cảnh đúng ngay lập tức.
      state.lastQuestionId = null;
      state.lastQuestionText = null;
      state.lastQuestionOptions = [];
    }

    state.userType = effectiveUserType;
    state.profile.education_level = effectiveUserType;

    console.log('[CHAT DEBUG] /message - resolved effectiveUserType:', effectiveUserType);

    const hasPendingQuestion =
      String(state.lastQuestionId || '').startsWith('ai_question_') ||
      String(state.lastQuestionId || '').startsWith('ai_refine_');

    const preAnswers = [...(state.answers || []), ...(state.refinementAnswers || [])];
    const historyForClassifier = preAnswers.map((a) => ({
      q: a?.question || '',
      a: a?.answer || ''
    }));

    // Fast-path xác định trước: câu hỏi rõ ràng (hoặc phát biểu rõ ràng) không cần
    // gọi LLM phân loại — tiết kiệm token Groq và tránh việc LLM xếp sai khiến
    // câu hỏi của user bị bỏ qua. Chỉ các trường hợp mơ hồ (câu hỏi kèm phát biểu
    // dài về bản thân) mới cần LLM để phân biệt question vs both.
    const deterministicQuestion = looksLikeUserQuestionToBot(message);
    const strongSelfStatement = looksLikeStrongSelfStatement(message);
    let turnIntent;
    if (deterministicQuestion && !strongSelfStatement) {
      turnIntent = { intent: 'question', confidence: 0.9, reason: 'deterministic_question_fastpath' };
    } else if (!deterministicQuestion) {
      turnIntent = { intent: 'answer', confidence: 0.9, reason: 'deterministic_answer_fastpath' };
    } else {
      turnIntent = await llmScorer.classifyUserTurnIntent({
        pendingQuestion: state.lastQuestionText || '',
        history: historyForClassifier,
        currentMessage: message
      });
    }

    let resolvedIntent = turnIntent?.intent || (isPotentialQuestionText(message) ? 'question' : 'answer');
// Hiệu chỉnh xác định: câu phát biểu về bản thân không có dấu hiệu hỏi AI thì không
// bị xếp thành "question" — trừ khi LLM kết luận độ tin cậy cao (>= 0.8).
if (resolvedIntent === 'question' && !looksLikeUserQuestionToBot(message) && Number(turnIntent?.confidence || 0) < 0.8) {
  resolvedIntent = 'answer';
}
    const userAskedQuestion = resolvedIntent === 'question' || resolvedIntent === 'both';
    const userAnsweredPending = resolvedIntent === 'answer' || resolvedIntent === 'both';

    // Ghi nhận vào bộ tính điểm khi user đang trình bày thông tin (trả lời câu hỏi của AI
    // hoặc phát biểu tín hiệu nghề nghiệp ngay từ tin nhắn đầu session).
    // Nếu user đang HỎI AI thì không cộng vào answers dùng để tính độ phù hợp nghề nghiệp.
    // Câu chào hỏi vẫn được ghi nhưng matcher sẽ lọc bỏ như tín hiệu vô giá trị.
    if (message && userAnsweredPending) {
      const questionId = state.lastQuestionId || current_node || 'ai_chat';
      recordAnswer(convId, questionId, message, state.lastQuestionText || '');
    }

    state.refinementMode = Boolean(state.refinementMode) || Boolean(request_more);
    state.refinementQuestionsAsked = Number(state.refinementQuestionsAsked || 0);
    state.forceDeeperRefinement = Boolean(state.forceDeeperRefinement) || Boolean(request_more);

    if (request_more || isAffirmativeRefinementRequest(message)) {
      state.refinementMode = true;
      state.forceDeeperRefinement = true;
    }

    // Combine all answers for AI analysis
    const allAnswers = [...(state.answers || []), ...(state.refinementAnswers || [])];
    const totalAnswers = allAnswers.length;
    const aiQuestionCount = getQuestionCount(state);
    const refinementQuestionCount = getRefinementQuestionCount(state);

    const historyForAgent = allAnswers.map((a) => ({
      q: a?.question || '',
      a: a?.answer || ''
    }));

    // Ngôn ngữ của tin nhắn hiện tại quyết định ngôn ngữ trả lời; tin nhắn mơ hồ thì lùi về lịch sử.
    const userLanguage = detectLanguageFromTexts([
      message || '',
      ...[...allAnswers].reverse().map((a) => a?.answer || '')
    ]);

    const requiredRefinementQuestions = getRequiredRefinementQuestions(state, request_more);

    let allScores = [];
    let recommendations = null;
    const completed = false;

    // Cách ly theo session: chỉ các câu trả lời trong conversation hiện tại (và kỹ năng/sở thích
    // hệ thống thu thập trong đúng session này) mới được dùng để chấm điểm.
    // Skills/interests lưu trong profile của các session trước bị loại khỏi quá trình chấm.
    const hasSessionSignals = Boolean(state.collectedSkills?.length || state.collectedInterests?.length);

    if (totalAnswers > 0 || hasSessionSignals) {
      try {
        const baseMatcherProfile = buildProfileFromState(state.profile || bodyProfile || null, state, effectiveUserType);
        const matcherProfile = {
          ...baseMatcherProfile,
          skills: JSON.stringify(Array.isArray(state.collectedSkills) ? state.collectedSkills : []),
          interests: JSON.stringify(Array.isArray(state.collectedInterests) ? state.collectedInterests : [])
        };
        const matcherAnswers = {
          answers: allAnswers.map((a) => ({ q: a?.question || a?.q || '', a: a?.answer || a?.a || '' })),
          skills: Array.isArray(state.collectedSkills) ? state.collectedSkills : [],
          interests: Array.isArray(state.collectedInterests) ? state.collectedInterests : []
        };
        allScores = await scoreAllCareersAsync(matcherProfile, matcherAnswers);
        if (allScores.length > 0) {
          recommendations = normalizeRecommendationsWithProbability(selectDisplayRecommendations(allScores));
        }
      } catch (error) {
        console.error('Deterministic career scoring error:', error);
        allScores = [];
        recommendations = null;
      }
    }

    // Hồ sơ gửi cho LLM cũng được cách ly theo session: bỏ skills/interests lưu từ các session trước,
    // chỉ giữ thông tin loại người dùng (education_level) và nội dung hội thoại của session hiện tại.
    const sessionProfileForLLM = (() => {
      const rawProfile = state.profile || bodyProfile || null;
      if (!rawProfile || typeof rawProfile !== 'object') return rawProfile;
      const sanitized = { ...rawProfile };
      delete sanitized.skills;
      delete sanitized.interests;
      return sanitized;
    })();

    let botReply = '';
    let nextNode = null;
    let suggestedQuestions = [];
    let suggestionMode = 'question';

    function applyFallbackQuestion() {
      // Bank câu hỏi tĩnh chỉ có tiếng Việt: khi user dùng ngôn ngữ khác, bỏ qua bank
      // để không trộn ngôn ngữ trong câu trả lời, dùng bộ câu hỏi generic đã localize.
      const useStaticBank = !userLanguage || !userLanguage.code || userLanguage.code === 'vi';
      const fallbackQ = useStaticBank ? getNextQuestion(convId, effectiveUserType) : null;
      if (fallbackQ && fallbackQ.text) {
        const conversationalQuestion = makeConversationalQuestion(
          fallbackQ.text,
          aiQuestionCount + refinementQuestionCount,
          userLanguage
        );
        state.lastQuestionId = fallbackQ.id || 'ai_chat';
        state.lastQuestionText = conversationalQuestion;
        state.lastQuestionOptions = Array.isArray(fallbackQ.options) ? fallbackQ.options : [];
        if (state.askedQuestions && fallbackQ.id) state.askedQuestions.add(fallbackQ.id);
        botReply = conversationalQuestion;
        nextNode = 'ai_chat';
        suggestionMode = 'answer';
        suggestedQuestions = mergeSuggestionLists(state.lastQuestionOptions, [], conversationalQuestion);
        return true;
      }
      const genericQuestions = GENERIC_QUESTIONS_BY_LANGUAGE[userLanguage?.code]
        || GENERIC_QUESTIONS_BY_LANGUAGE.en;
      const generic = genericQuestions[totalAnswers % genericQuestions.length];
      state.lastQuestionId = `ai_question_${aiQuestionCount + 1}`;
      state.lastQuestionText = generic;
      state.lastQuestionOptions = [];
      botReply = generic;
      nextNode = 'ai_chat';
      suggestionMode = 'question';
      suggestedQuestions = [];
      return true;
    }

    {
      if (!llmScorer.isEnabled()) {
        applyFallbackQuestion();
      } else if (userAskedQuestion) {
        const consultationReply = await llmScorer.generateCareerConsultationReply({
          history: historyForAgent,
          currentMessage: message,
          userType: effectiveUserType || 'high_school',
          profile: sessionProfileForLLM,
          language: userLanguage,
          careerScores: Array.isArray(recommendations)
            ? Object.fromEntries(recommendations.map((r) => [r.career_name, Number(r.match_score || 0)]))
            : {}
        });

        const aiReply = consultationReply || await llmScorer.generateAgentChatReply({
          history: historyForAgent,
          currentMessage: message,
          language: userLanguage
        });

        if (aiReply && aiReply.bot_reply) {
          const cleanedAiReplyExtract = extractInlineSuggestedQuestions(aiReply.bot_reply);
          const cleanedAiReply = cleanedAiReplyExtract.text || aiReply.bot_reply;
          const aiReplySuggestions = Array.from(new Set([
            ...(Array.isArray(aiReply.suggested_questions) ? aiReply.suggested_questions : []),
            ...(Array.isArray(aiReply.options) ? aiReply.options : []),
            ...cleanedAiReplyExtract.questions
          ]));
          if (hasPendingQuestion && state.lastQuestionText && !userAnsweredPending) {
            botReply = `${cleanedAiReply}\n\n${reminderPrefix(userLanguage)}${state.lastQuestionText}`;
            nextNode = state.lastQuestionId || 'ai_chat';
            suggestionMode = 'answer';
            suggestedQuestions = mergeSuggestionLists(state.lastQuestionOptions, aiReplySuggestions, state.lastQuestionText);
          } else {
            const aiQuestion = await llmScorer.generateCareerQuestion({
              userType: effectiveUserType || 'high_school',
              profile: sessionProfileForLLM,
              memoryAnswers: allAnswers,
              intent: { id: 'ai_chat', type: 'free_text' },
              language: userLanguage
            });

            const questionPrefix = state.refinementMode ? 'ai_refine_' : 'ai_question_';
            const nextQuestionIndex = (state.refinementMode ? refinementQuestionCount : aiQuestionCount) + 1;

            if (aiQuestion && aiQuestion.question) {
              const conversationalQuestion = makeConversationalQuestion(
                aiQuestion.question,
                aiQuestionCount + refinementQuestionCount,
                userLanguage
              );
              state.lastQuestionId = `${questionPrefix}${nextQuestionIndex}`;
              state.lastQuestionText = conversationalQuestion;
              state.lastQuestionOptions = Array.isArray(aiQuestion.options) ? aiQuestion.options : [];
              botReply = `${cleanedAiReply}\n\n${conversationalQuestion}`;
              nextNode = 'ai_chat';
              suggestionMode = 'answer';
              suggestedQuestions = mergeSuggestionLists(
                aiQuestion.options,
                [...aiReplySuggestions, ...(aiQuestion.followUps || [])],
                conversationalQuestion
              );
              if (state.refinementMode) {
                state.refinementQuestionsAsked = Number(state.refinementQuestionsAsked || 0) + 1;
              }
            } else {
              botReply = cleanedAiReply;
              nextNode = 'ai_answer';
              state.lastQuestionId = 'ai_answer';
              state.lastQuestionText = cleanedAiReply;
              state.lastQuestionOptions = [];
              suggestionMode = 'question';
              suggestedQuestions = mergeSuggestionItems(aiReplySuggestions, cleanedAiReply);
            }
          }
        }
      }

      if (!botReply && userAskedQuestion) {
        // Người dùng đang hỏi AI nhưng mọi đường LLM đều thất bại (kể cả sau retry):
        // trả lời lịch sự rằng hệ thống bận và gợi ý gửi lại, kèm nhắc câu hỏi phỏng
        // vấn đang chờ (nếu còn) — thay vì giả vờ không nghe thấy và hỏi câu khác.
        botReply = busyDeflectionFor(userLanguage);
        if (hasPendingQuestion && state.lastQuestionText && !userAnsweredPending) {
          botReply = `${botReply}\n\n${reminderPrefix(userLanguage)}${state.lastQuestionText}`;
          nextNode = state.lastQuestionId || 'ai_chat';
          suggestedQuestions = mergeSuggestionLists(state.lastQuestionOptions, [], state.lastQuestionText);
        } else {
          nextNode = 'ai_answer';
          suggestedQuestions = [];
        }
        suggestionMode = 'question';
      }

      if (!botReply) {
        const askAiQuestion = () => llmScorer.generateCareerQuestion({
          userType: effectiveUserType || 'high_school',
          profile: sessionProfileForLLM,
          memoryAnswers: allAnswers,
          intent: { id: 'ai_chat', type: 'free_text' },
          language: userLanguage
        });
        // LLM thỉnh thoảng trả null (timeout/parse/validation): thử lại một lần trước khi fallback.
        let aiQuestion = await askAiQuestion();
        if (!aiQuestion || !aiQuestion.question) {
          aiQuestion = await askAiQuestion();
        }

        if (aiQuestion && aiQuestion.question) {
          const conversationalQuestion = makeConversationalQuestion(
            aiQuestion.question,
            aiQuestionCount + refinementQuestionCount,
            userLanguage
          );
          const questionPrefix = state.refinementMode ? 'ai_refine_' : 'ai_question_';
          const nextQuestionIndex = (state.refinementMode ? refinementQuestionCount : aiQuestionCount) + 1;
          state.lastQuestionId = `${questionPrefix}${nextQuestionIndex}`;
          state.lastQuestionText = conversationalQuestion;
          state.lastQuestionOptions = Array.isArray(aiQuestion.options) ? aiQuestion.options : [];
          botReply = conversationalQuestion;
          nextNode = 'ai_chat';
          suggestionMode = 'answer';
          suggestedQuestions = mergeSuggestionLists(aiQuestion.options, aiQuestion.followUps || [], conversationalQuestion);
          if (state.refinementMode) {
            state.refinementQuestionsAsked = Number(state.refinementQuestionsAsked || 0) + 1;
          }
        } else {
          applyFallbackQuestion();
        }
      }
    }

    const inlineExtract = extractInlineSuggestedQuestions(botReply);
    botReply = inlineExtract.text || stripInlineSuggestionText(botReply);
    suggestionMode = nextNode === 'ai_chat' ? 'answer' : 'question';
    const mergedSuggestions = Array.from(new Set([
      ...(Array.isArray(suggestedQuestions) ? suggestedQuestions : []),
      ...inlineExtract.questions
    ]));
    // Trộn gợi ý trả lời + câu hỏi hỏi ngược chatbot; loại câu phỏng vấn của bot và
    // câu bot vừa hỏi. Không còn fallback cộng mọi thứ khi danh sách lọc rỗng.
    suggestedQuestions = mergeSuggestionItems(mergedSuggestions, botReply);
    const suggestedQuestion = suggestedQuestions[0] || '';

    if (userId) {
      await saveMessage(convId, userId, 'bot', botReply, nextNode);
      await saveConversationState(convId, userId, state);
      if (Array.isArray(allScores) && allScores.length) {
        await saveRecommendations(convId, userId, allScores);
      }
    }

    return res.json({
      success: true,
      data: {
        bot_reply: botReply,
        options: suggestedQuestions,
        suggested_questions: suggestedQuestions,
        suggested_question: suggestedQuestion,
        suggestion_type: computeSuggestionType(suggestedQuestions),
        user_type: effectiveUserType,
        turn_intent: resolvedIntent,
        next_node: nextNode,
        conversation_id: convId,
        recommendations: recommendations || undefined,
        scored_careers_count: allScores.length,
        completed,
        ai_question_count: aiQuestionCount,
        refinement_question_count: refinementQuestionCount,
        refinement_mode: Boolean(state.refinementMode),
        min_refinement_questions: requiredRefinementQuestions,
        force_deeper_refinement: Boolean(state.forceDeeperRefinement)
      }
    });

  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/history/:userId', requireAuth, async (req, res) => {
  const { userId } = req.params;
  console.log('[CHAT DEBUG] /history/:userId - userId:', userId, 'req.user.user_id:', req.user.user_id);

  if (req.user.user_type !== 'admin' && String(req.user.user_id) !== String(userId)) {
    console.log('[CHAT DEBUG] /history - Forbidden: user_id mismatch');
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }

  try {
    const db = await getDb();
    const rows = await db.collection(COLLECTIONS.chatMessages).aggregate([
      { $match: { user_id: String(userId) } },
      {
        $group: {
          _id: '$conversation_id',
          created_at: { $min: '$created_at' },
          last_message_at: { $max: '$created_at' },
          message_count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: COLLECTIONS.conversations,
          localField: '_id',
          foreignField: 'conversation_id',
          as: '_conversation'
        }
      },
      { $sort: { updated_at: -1, last_message_at: -1 } }
    ]).toArray();

    const data = rows.map((row) => {
      const conversation = Array.isArray(row._conversation) ? row._conversation[0] : null;
      const createdAt = row.created_at ? new Date(row.created_at) : new Date();
      const lastMessageAt = row.last_message_at ? new Date(row.last_message_at) : createdAt;
      const convUpdatedAt = conversation?.updated_at ? new Date(conversation.updated_at) : lastMessageAt;
      return {
        conversation_id: row._id,
        title: conversation?.title || row._id,
        created_at: createdAt.toISOString(),
        message_count: row.message_count,
        updated_at: (convUpdatedAt > lastMessageAt ? convUpdatedAt : lastMessageAt).toISOString()
      };
    });
    data.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));

    console.log('[CHAT DEBUG] /history SUCCESS - rows:', data.length, 'data:', data);
    res.json({ success: true, data });
  } catch (err) {
    console.log('[CHAT DEBUG] /history ERROR:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

router.put('/conversation/:conversationId', requireAuth, async (req, res) => {
  const { conversationId } = req.params;
  const title = String(req.body?.title || '').trim();
  if (!title) {
    return res.status(400).json({ success: false, error: 'Tên cuộc trò chuyện không hợp lệ' });
  }

  const isAdmin = req.user.user_type === 'admin';
  const userId = req.user.user_id;

  try {
    const db = await getDb();
    const conversations = db.collection(COLLECTIONS.conversations);
    const row = await conversations.findOne({ conversation_id: conversationId });

    if (row) {
      if (!isAdmin && String(row.user_id) !== String(userId)) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
      await conversations.updateOne(
        { conversation_id: conversationId },
        { $set: { title, updated_at: new Date() } }
      );
      return res.json({ success: true, data: { updated: true, title } });
    }

    const owner = await db.collection(COLLECTIONS.chatMessages).findOne(
      { conversation_id: conversationId },
      { projection: { user_id: 1 } }
    );

    if (!owner) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy cuộc trò chuyện' });
    }
    if (!isAdmin && String(owner.user_id) !== String(userId)) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }

    const now = new Date();
    await conversations.insertOne({
      conversation_id: conversationId,
      user_id: String(owner.user_id),
      title,
      created_at: now,
      updated_at: now
    });
    res.json({ success: true, data: { created: true, title } });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/history/:userId', requireAuth, async (req, res) => {
  const { userId } = req.params;
  if (req.user.user_type !== 'admin' && String(req.user.user_id) !== String(userId)) {
    return res.status(403).json({ success: false, error: 'Forbidden' });
  }
  try {
    const db = await getDb();
    const filter = { user_id: String(userId) };
    await db.collection(COLLECTIONS.chatMessages).deleteMany(filter);
    await db.collection(COLLECTIONS.recommendations).deleteMany(filter);
    await db.collection(COLLECTIONS.conversationState).deleteMany(filter);
    await db.collection(COLLECTIONS.conversations).deleteMany(filter);

    try {
      await deleteMirroredUserHistory({ appUserId: String(userId) });
    } catch (mirrorError) {
      console.warn('[CHAT DEBUG] deleteMirroredUserHistory warning:', mirrorError.message);
    }

    res.json({ success: true, data: { deleted: true } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.get('/messages/:conversationId', requireAuth, async (req, res) => {
  const { conversationId } = req.params;
  const isAdmin = req.user.user_type === 'admin';
  try {
    const db = await getDb();
    const filter = isAdmin
      ? { conversation_id: conversationId }
      : { conversation_id: conversationId, user_id: String(req.user.user_id) };
    const rows = await db.collection(COLLECTIONS.chatMessages)
      .find(filter)
      .sort({ created_at: 1 })
      .toArray();
    res.json({ success: true, data: rows.map(serializeMessage) });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.get('/recommendations/:conversationId', requireAuth, async (req, res) => {
  const { conversationId } = req.params;
  const isAdmin = req.user.user_type === 'admin';
  try {
    const db = await getDb();
    const row = await db.collection(COLLECTIONS.chatMessages).findOne(
      { conversation_id: conversationId },
      { projection: { user_id: 1 } }
    );
    if (!row) return res.json({ success: true, data: [] });
    if (!isAdmin && String(row.user_id) !== String(req.user.user_id)) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }
    const rows = await db.collection(COLLECTIONS.recommendations)
      .find({ conversation_id: conversationId })
      .sort({ match_score: -1 })
      .limit(50)
      .toArray();
    const mapped = rows.map((r) => ({
      career_name: r.career_name,
      match_score: r.match_score,
      reasons: asArray(r.reasons),
      learning_path: r.learning_path || null
    }));
    const data = normalizeRecommendationsWithProbability(selectDisplayRecommendations(mapped));
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

router.delete('/conversation/:conversationId', requireAuth, async (req, res) => {
  const { conversationId } = req.params;
  const isAdmin = req.user.user_type === 'admin';

  try {
    const db = await getDb();
    const row = await db.collection(COLLECTIONS.chatMessages).findOne(
      { conversation_id: conversationId },
      { projection: { user_id: 1 } }
    );
    if (!row) return res.json({ success: true, data: { deleted: false } });
    if (!isAdmin && String(row.user_id) !== String(req.user.user_id)) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }

    await db.collection(COLLECTIONS.chatMessages).deleteMany({ conversation_id: conversationId });
    await db.collection(COLLECTIONS.recommendations).deleteMany({ conversation_id: conversationId });
    await db.collection(COLLECTIONS.conversationState).deleteMany({ conversation_id: conversationId });
    await db.collection(COLLECTIONS.conversations).deleteMany({ conversation_id: conversationId });

    try {
      await deleteMirroredConversationData({
        appUserId: row?.user_id || null,
        conversationId
      });
    } catch (mirrorError) {
      console.warn('[CHAT DEBUG] deleteMirroredConversationData warning:', mirrorError.message);
    }

    return res.json({ success: true, data: { deleted: true } });
  } catch (err2) {
    return res.status(500).json({ success: false, error: err2.message });
  }
});

async function saveMessage(convId, userId, sender, message, nodeId) {
  console.log('[CHAT DEBUG] saveMessage called - convId:', convId, 'userId:', userId, 'sender:', sender, 'nodeId:', nodeId);

  let insertedId;
  try {
    const db = await getDb();
    const result = await db.collection(COLLECTIONS.chatMessages).insertOne({
      conversation_id: convId,
      user_id: String(userId),
      sender,
      message,
      node_id: nodeId || null,
      created_at: new Date()
    });
    insertedId = String(result.insertedId);
    console.log('[CHAT DEBUG] saveMessage SUCCESS - messageId:', insertedId);
  } catch (error) {
    console.log('[CHAT DEBUG] saveMessage ERROR:', error);
    console.log('[CHAT DEBUG] saveMessage - falling back to memory');
    MEMORY_MESSAGES.push({
      conversation_id: convId,
      user_id: userId,
      sender,
      message,
      node_id: nodeId,
      created_at: new Date().toISOString()
    });
    return null;
  }

  try {
    await mirrorChatMessage({
      appUserId: userId,
      conversationId: convId,
      messageId: insertedId,
      sender,
      message,
      nodeId,
      createdAt: new Date().toISOString()
    });
  } catch (mirrorError) {
    console.warn('[CHAT DEBUG] mirrorChatMessage warning:', mirrorError.message);
  }
  return insertedId;
}

function deriveTitleFromMessage(message) {
  const text = String(message || '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const maxLen = 48;
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

async function ensureConversation(convId, userId, message) {
  try {
    const db = await getDb();
    const conversations = db.collection(COLLECTIONS.conversations);
    const defaultTitle = `Cuộc trò chuyện ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`;
    const titleFromMessage = deriveTitleFromMessage(message);
    const existing = await conversations.findOne({ conversation_id: convId });
    const now = new Date();
    if (!existing) {
      await conversations.insertOne({
        conversation_id: convId,
        user_id: String(userId),
        title: titleFromMessage || defaultTitle,
        created_at: now,
        updated_at: now
      });
      return;
    }

    await conversations.updateOne(
      { conversation_id: convId },
      { $set: { updated_at: now } }
    );

    if (titleFromMessage && existing.title && existing.title.startsWith('Cuộc trò chuyện')) {
      const count = await db.collection(COLLECTIONS.chatMessages).countDocuments({ conversation_id: convId });
      if (count <= 1) {
        await conversations.updateOne(
          { conversation_id: convId },
          { $set: { title: titleFromMessage, updated_at: now } }
        );
      }
    }
  } catch {
    // conversation persistence is best-effort
  }
}

async function getProfile(userId) {
  if (!userId) {
    return { skills: '[]', interests: '[]', education_level: 'high_school' };
  }
  try {
    const db = await getDb();
    const row = await db.collection(COLLECTIONS.profiles).findOne({ user_id: String(userId) });
    if (!row) return { skills: '[]', interests: '[]', education_level: 'high_school' };
    return {
      ...row,
      skills: JSON.stringify(asArray(row.skills)),
      interests: JSON.stringify(asArray(row.interests))
    };
  } catch {
    return { skills: JSON.stringify(['coding']), interests: JSON.stringify(['technology']), education_level: 'high_school' };
  }
}

async function saveRecommendations(convId, userId, recommendations) {
  if (!Array.isArray(recommendations)) return;
  const db = await getDb();
  const collection = db.collection(COLLECTIONS.recommendations);

  const incoming = new Map();
  for (const rec of recommendations) {
    const careerName = String(rec?.career_name || '').trim();
    const matchScore = Number(rec?.match_score || 0);
    if (!careerName || !(matchScore > 0)) continue;
    incoming.set(careerName, {
      career_name: careerName,
      match_score: matchScore,
      probability: Number(rec?.probability || 0),
      reasons: asArray(rec.reasons),
      learning_path: rec.learning_path || null
    });
  }

  const existingRows = await collection
    .find({ conversation_id: convId }, { projection: { career_name: 1, match_score: 1 } })
    .toArray();
  const existingByName = new Map();
  for (const row of existingRows) {
    const name = String(row?.career_name || '').trim();
    if (name) existingByName.set(name, row);
  }

  const now = new Date();
  if (existingRows.length === 0 && incoming.size > 0) {
    const docs = Array.from(incoming.values()).map((rec) => ({
      conversation_id: convId,
      user_id: String(userId),
      career_name: rec.career_name,
      match_score: rec.match_score,
      reasons: rec.reasons,
      learning_path: rec.learning_path,
      created_at: now,
      updated_at: now
    }));
    const insertBatches = [];
    for (let i = 0; i < docs.length; i += 2000) {
      insertBatches.push(collection.insertMany(docs.slice(i, i + 2000), { ordered: false }));
    }
    try {
      await Promise.all(insertBatches);
    } catch (insertError) {
      console.warn('[CHAT DEBUG] fast-path insert failed, falling back to upserts:', insertError.message);
      await collection.bulkWrite(
        docs.map((doc) => ({
          updateOne: {
            filter: { conversation_id: convId, career_name: doc.career_name },
            update: { $set: doc, $setOnInsert: { created_at: now } },
            upsert: true
          }
        })),
        { ordered: false }
      );
    }
  } else {
  const insertDocs = [];
  const ops = [];
  for (const rec of incoming.values()) {
    const prev = existingByName.get(rec.career_name);
    if (!prev) {
      insertDocs.push({
        conversation_id: convId,
        user_id: String(userId),
        career_name: rec.career_name,
        match_score: rec.match_score,
        reasons: rec.reasons,
        learning_path: rec.learning_path,
        created_at: now,
        updated_at: now
      });
    } else if (Number(prev.match_score || 0) !== rec.match_score) {
      ops.push({
        updateOne: {
          filter: { conversation_id: convId, career_name: rec.career_name },
          update: {
            $set: {
              conversation_id: convId,
              user_id: String(userId),
              career_name: rec.career_name,
              match_score: rec.match_score,
              reasons: rec.reasons,
              learning_path: rec.learning_path,
              updated_at: now
            }
          },
          upsert: false
        }
      });
    }
  }

  const removedNames = Array.from(existingByName.keys()).filter((name) => !incoming.has(name));

  const tasks = [];
  for (let i = 0; i < insertDocs.length; i += 2000) {
    tasks.push(collection.insertMany(insertDocs.slice(i, i + 2000), { ordered: false }));
  }
  for (let i = 0; i < ops.length; i += 2000) {
    tasks.push(collection.bulkWrite(ops.slice(i, i + 2000), { ordered: false }));
  }
  if (removedNames.length) {
    tasks.push(collection.deleteMany({ conversation_id: convId, career_name: { $in: removedNames } }));
  }
  await Promise.all(tasks);
  }

  try {
    const topTen = Array.from(incoming.values())
      .sort((a, b) => b.match_score - a.match_score)
      .slice(0, 10);
    await mirrorCareerProbabilities({
      appUserId: userId,
      conversationId: convId,
      recommendations: topTen
    });
  } catch (mirrorError) {
    console.warn('[CHAT DEBUG] mirrorCareerProbabilities warning:', mirrorError.message);
  }
}

async function logEvent(eventType, userId, metadata) {
  try {
    const db = await getDb();
    await db.collection(COLLECTIONS.analytics).insertOne({
      event_type: eventType,
      user_id: userId ? String(userId) : null,
      metadata: metadata || {},
      created_at: new Date()
    });
  } catch {
    // analytics is best-effort
  }
}

function shouldAskMore(recommendations, state) {
  if (!Array.isArray(recommendations) || recommendations.length === 0) return true;
  const highCount = recommendations.filter((r) => Number(r.match_score || 0) >= MIN_CONF_SCORE).length;
  if (highCount >= MIN_CONF_COUNT) return false;
  return (state?.answers?.length || 0) < MAX_QUESTIONS;
}

async function explainConceptIfRequested(message) {
  const concept = extractConcept(message);
  if (!concept) return null;
  const summary = await fetchWikiSummary(concept);
  if (summary) {
    return `Giải thích về "${summary.title}": ${summary.extract} (Nguồn: Wikipedia)`;
  }
  return `Tôi chưa tìm thấy thông tin rõ ràng về "${concept}". Bạn có thể mô tả cụ thể hơn không?`;
}

function extractConcept(message) {
  const text = String(message || '').trim().toLowerCase();
  if (!text) return null;
  const triggers = ['giải thích', 'giai thich', 'khái niệm', 'khai niem', 'định nghĩa', 'dinh nghia', 'là gì', 'la gi'];
  if (!triggers.some(t => text.includes(t))) return null;
  let concept = text;
  for (const t of triggers) {
    concept = concept.replace(t, '');
  }
  concept = concept.replace(/[?!.]/g, ' ').replace(/\s+/g, ' ').trim();
  return concept || null;
}

async function fetchWikiSummary(concept) {
  const title = await searchWikiTitle(concept, 'vi');
  const summary = title ? await getWikiSummary(title, 'vi') : null;
  if (summary) return summary;
  const titleEn = await searchWikiTitle(concept, 'en');
  if (!titleEn) return null;
  return getWikiSummary(titleEn, 'en');
}

function searchWikiTitle(query, lang) {
  const url = `https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=1&namespace=0&format=json`;
  return fetchJson(url).then((data) => {
    const title = Array.isArray(data) && data[1] && data[1][0];
    return title || null;
  }).catch(() => null);
}

function getWikiSummary(title, lang) {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
  return fetchJson(url).then((data) => {
    if (data && data.extract) {
      return { title: data.title || title, extract: data.extract };
    }
    return null;
  }).catch(() => null);
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      let raw = '';
      res.on('data', (chunk) => { raw += chunk; });
      res.on('end', () => {
        try {
          resolve(JSON.parse(raw));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.setTimeout(4000, () => {
      req.destroy(new Error('timeout'));
    });
  });
}

module.exports = router;
