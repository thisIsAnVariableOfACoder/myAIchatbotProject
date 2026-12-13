// Nhận diện ngôn ngữ của từng tin nhắn người dùng để bot trả lời bằng đúng ngôn ngữ đó.
// Chiến lược: hệ chữ viết (Han/kana/Hangul/Cyrillic/Arabic/...) -> dấu tiếng Việt -> stopword
// scoring cho các ngôn ngữ Latin phổ biến -> token đơn nghĩa (chào hỏi/có-không).
// Tin nhắn ngắn/mơ hồ không nhận diện được sẽ trả null để caller fallback sang tin nhắn trước đó.

const SCRIPT_LANGUAGES = [
  { code: 'ja', name: 'tiếng Nhật', test: (ch) => (ch >= '\u3040' && ch <= '\u30ff'), priority: 0 },
  { code: 'ko', name: 'tiếng Hàn', test: (ch) => (ch >= '\uac00' && ch <= '\ud7a3'), priority: 1 },
  { code: 'zh', name: 'tiếng Trung', test: (ch) => (ch >= '\u4e00' && ch <= '\u9fff'), priority: 2 },
  { code: 'ru', name: 'tiếng Nga (hệ chữ Cyrillic)', test: (ch) => (ch >= '\u0400' && ch <= '\u04ff'), priority: 3 },
  { code: 'ar', name: 'tiếng Ả Rập', test: (ch) => (ch >= '\u0600' && ch <= '\u06ff'), priority: 4 },
  { code: 'he', name: 'tiếng Hebrew', test: (ch) => (ch >= '\u0590' && ch <= '\u05ff'), priority: 5 },
  { code: 'th', name: 'tiếng Thái', test: (ch) => (ch >= '\u0e00' && ch <= '\u0e7f'), priority: 6 },
  { code: 'hi', name: 'tiếng Hindi', test: (ch) => (ch >= '\u0900' && ch <= '\u097f'), priority: 7 },
  { code: 'el', name: 'tiếng Hy Lạp', test: (ch) => (ch >= '\u0370' && ch <= '\u03ff'), priority: 8 }
];

// Ký tự chỉ tiếng Việt mới có (âm đôi/breve/horn + dấu, đ). Một ký tự là đủ để kết luận tiếng Việt.
const VIETNAMESE_STRONG = new Set(
  'ăâđêôơư' +
  'ấầẩẫậắằẳẵặếềểễệốồổỗộớờỡợờứừửữự' +
  'ĂÂĐÊÔƠƯ' +
  'ẤẦẨẪẬẮẰẲẴẶẾỀỂỄỆỐỒỔỖỘỚỜỞỠỢỢỨỪỬỮỰ'
);

function stripDiacritics(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

const STOPWORDS = {
  en: ['the', 'is', 'are', 'was', 'were', 'i', 'you', 'we', 'they', 'am', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'what', 'how', 'why', 'when', 'where', 'can', 'could', 'would', 'should', 'do', 'does', 'have', 'has', 'my', 'your', 'this', 'that', 'about', 'want', 'like', 'need', 'think', 'hello', 'thanks', 'please', 'me', 'it', 'im', 'dont'],
  vi: ['toi', 'minh', 'ban', 'la', 'va', 'cua', 'khong', 'duoc', 'nao', 'sao', 'nhung', 'voi', 'cho', 'nay', 'rat', 'qua', 'cung', 'se', 'da', 'dang', 'muon', 'thich', 'gioi', 'hoc', 'lam', 'nghe', 'truong', 'xin', 'chao', 'cam', 'on', 'co', 'hay', 'khi', 'tung', 'con', 'nguoi', 'viet', 'nam'],
  es: ['yo', 'tu', 'el', 'ella', 'nosotros', 'es', 'son', 'hay', 'los', 'las', 'un', 'una', 'y', 'o', 'de', 'en', 'con', 'por', 'para', 'que', 'como', 'porque', 'hola', 'gracias', 'quiero', 'me', 'mi', 'su', 'tambien', 'muy', 'cuando', 'donde'],
  fr: ['je', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles', 'est', 'sont', 'ai', 'le', 'la', 'les', 'un', 'une', 'et', 'ou', 'de', 'en', 'avec', 'pour', 'par', 'que', 'quoi', 'comment', 'pourquoi', 'bonjour', 'merci', 'veux', 'mon', 'ton', 'son', 'aussi', 'tres', 'quand', 'ou'],
  de: ['ich', 'du', 'er', 'sie', 'wir', 'ihr', 'ist', 'sind', 'war', 'ein', 'eine', 'und', 'oder', 'von', 'zu', 'in', 'mit', 'fur', 'durch', 'was', 'wie', 'warum', 'wann', 'wo', 'hallo', 'danke', 'will', 'mochte', 'mein', 'dein', 'auch', 'sehr', 'nicht', 'konnte', 'sollte'],
  pt: ['eu', 'voce', 'ele', 'ela', 'nos', 'sao', 'e', 'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'e', 'ou', 'de', 'em', 'com', 'por', 'para', 'que', 'como', 'porque', 'quando', 'onde', 'ola', 'obrigado', 'obrigada', 'quero', 'meu', 'seu', 'tambem', 'muito'],
  it: ['io', 'tu', 'lui', 'lei', 'noi', 'voi', 'loro', 'sono', 'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una', 'e', 'o', 'di', 'in', 'con', 'per', 'che', 'come', 'perche', 'quando', 'dove', 'ciao', 'grazie', 'voglio', 'mio', 'tuo', 'anche', 'molto'],
  id: ['saya', 'kamu', 'dia', 'kami', 'kita', 'anda', 'adalah', 'yang', 'dan', 'atau', 'di', 'ke', 'dari', 'dengan', 'untuk', 'apa', 'bagaimana', 'mengapa', 'kapan', 'dimana', 'halo', 'terima', 'kasih', 'mau', 'suka', 'juga', 'sangat', 'tidak', 'bisakah', 'tolong'],
  nl: ['ik', 'jij', 'je', 'hij', 'zij', 'wij', 'jullie', 'is', 'zijn', 'was', 'waren', 'een', 'en', 'of', 'van', 'naar', 'met', 'voor', 'door', 'wat', 'hoe', 'waarom', 'wanneer', 'waar', 'hallo', 'bedankt', 'wil', 'mijn', 'jouw', 'ook', 'zeer', 'niet', 'kunnen', 'zou']
};

const LANGUAGE_NAMES = {
  en: 'tiếng Anh',
  vi: 'tiếng Việt',
  es: 'tiếng Tây Ban Nha',
  fr: 'tiếng Pháp',
  de: 'tiếng Đức',
  pt: 'tiếng Bồ Đào Nha',
  it: 'tiếng Ý',
  id: 'tiếng Indonesia',
  nl: 'tiếng Hà Lan'
};

for (const [code, words] of Object.entries(STOPWORDS)) {
  STOPWORDS[code] = new Set(words.map((w) => stripDiacritics(w)));
}

// Token đơn độc không mơ hồ (chào hỏi / khẳng định-phủ định ngắn).
const SINGLE_TOKEN_LANGUAGES = {
  hello: 'en', hi: 'en', hey: 'en', yes: 'en', yeah: 'en', thanks: 'en', thank: 'en', please: 'en',
  'xin chao': 'vi', chao: 'vi', 'cam on': 'vi', co: 'vi', khong: 'vi', dung: 'vi', sai: 'vi', vang: 'vi', da: 'vi',
  hola: 'es', gracias: 'es', 'si': 'es',
  bonjour: 'fr', salut: 'fr', merci: 'fr', oui: 'fr',
  hallo: 'de', danke: 'de', ja: 'de', nein: 'de',
  ciao: 'it', grazie: 'it',
  ola: 'pt', obrigado: 'pt', obrigada: 'pt', sim: 'pt',
  halo: 'id', makasih: 'id'
};

function detectByScript(text) {
  const counts = new Map();
  let letterCount = 0;
  for (const ch of text) {
    if (!/\p{L}/u.test(ch)) continue;
    letterCount += 1;
    for (const lang of SCRIPT_LANGUAGES) {
      if (lang.test(ch)) counts.set(lang.code, (counts.get(lang.code) || 0) + 1);
    }
  }
  if (letterCount === 0) return null;
  let best = null;
  for (const lang of SCRIPT_LANGUAGES) {
    const count = counts.get(lang.code) || 0;
    if (count === 0) continue;
    if (!best || count > best.count || (count === best.count && lang.priority < best.lang.priority)) {
      best = { lang, count };
    }
  }
  if (!best) return null;
  // Ưu tiên kana cho tiếng Nhật dù có lẫn Kanji.
  const jaCount = counts.get('ja') || 0;
  if (jaCount > 0) {
    const ja = SCRIPT_LANGUAGES.find((l) => l.code === 'ja');
    return { code: 'ja', name: ja.name, confidence: 'high', source: 'script' };
  }
  const ratio = best.count / letterCount;
  if (best.count >= 2 && ratio >= 0.3) {
    return { code: best.lang.code, name: best.lang.name, confidence: 'high', source: 'script' };
  }
  if (best.count >= 1 && ratio >= 0.6) {
    return { code: best.lang.code, name: best.lang.name, confidence: 'medium', source: 'script' };
  }
  return null;
}

function detectUserLanguage(text) {
  const raw = String(text || '').trim();
  if (!raw) return null;

  const byScript = detectByScript(raw);
  if (byScript && byScript.confidence === 'high') return byScript;

  for (const ch of raw) {
    if (VIETNAMESE_STRONG.has(ch)) {
      return { code: 'vi', name: LANGUAGE_NAMES.vi, confidence: 'high', source: 'vietnamese-diacritics' };
    }
  }
  if (raw.includes('ß')) return { code: 'de', name: LANGUAGE_NAMES.de, confidence: 'high', source: 'stopwords' };
  if (/ñ/i.test(raw)) return { code: 'es', name: LANGUAGE_NAMES.es, confidence: 'high', source: 'stopwords' };

  const stripped = stripDiacritics(raw);
  const tokens = stripped.split(/[^a-z]+/).filter(Boolean);
  if (tokens.length === 0) return byScript;

  const tokenSet = new Set(tokens);
  let bestCode = null;
  let bestScore = 0;
  let secondScore = 0;
  for (const [code, words] of Object.entries(STOPWORDS)) {
    let score = 0;
    for (const token of tokenSet) {
      if (words.has(token)) score += 1;
    }
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestCode = code;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  if (bestCode && bestScore >= 2 && bestScore > secondScore) {
    return {
      code: bestCode,
      name: LANGUAGE_NAMES[bestCode],
      confidence: bestScore - secondScore >= 2 ? 'high' : 'medium',
      source: 'stopwords'
    };
  }

  const joined = tokens.join(' ');
  if (SINGLE_TOKEN_LANGUAGES[joined]) {
    const code = SINGLE_TOKEN_LANGUAGES[joined];
    return { code, name: LANGUAGE_NAMES[code], confidence: 'medium', source: 'single-token' };
  }
  if (tokens.length === 1 && SINGLE_TOKEN_LANGUAGES[tokens[0]]) {
    const code = SINGLE_TOKEN_LANGUAGES[tokens[0]];
    return { code, name: LANGUAGE_NAMES[code], confidence: 'medium', source: 'single-token' };
  }

  return byScript;
}

// textsNewestFirst: thử tin nhắn hiện tại trước; chỉ khi không nhận diện được mới lùi về các tin trước.
function detectLanguageFromTexts(textsNewestFirst) {
  for (const text of textsNewestFirst || []) {
    const detected = detectUserLanguage(text);
    if (detected) return detected;
  }
  return null;
}

function languageReplyInstruction(detected) {
  if (!detected || !detected.name) {
    return 'NGÔN NGỮ: bot_reply và suggested_questions phải bằng đúng ngôn ngữ người dùng đang dùng trong tin nhắn gần nhất của họ (bất kỳ ngôn ngữ nào), không mặc định tiếng Việt.';
  }
  return `NGÔN NGỮ BẮT BUỘC: ${detected.name} (mã ${detected.code}). Toàn bộ bot_reply, suggested_questions và follow_up_questions PHẢI viết bằng ${detected.name} — kể cả khi tin nhắn gần nhất của người dùng rất ngắn hoặc mơ hồ; chỉ thị này ghi đè mọi suy diễn trước đó. Không dùng tiếng Việt trừ khi ngôn ngữ bắt buộc là tiếng Việt.`;
}

const OPENERS_BY_LANGUAGE = {
  vi: [
    'Cảm ơn bạn đã chia sẻ.',
    'Mình hiểu hơn về bạn rồi.',
    'Thông tin này rất hữu ích cho tư vấn.'
  ],
  en: [
    'Thanks for sharing that.',
    'Got it — that helps.',
    'Useful info for advising you.'
  ],
  es: [
    'Gracias por compartir eso.',
    'Entendido, eso me ayuda.',
    'Información útil para orientarte.'
  ],
  fr: [
    'Merci pour ce partage.',
    "C'est noté, cela m'aide.",
    'Informations utiles pour vous conseiller.'
  ],
  de: [
    'Danke fürs Teilen.',
    'Verstanden, das hilft mir.',
    'Nützliche Informationen für die Beratung.'
  ],
  pt: [
    'Obrigado por compartilhar.',
    'Entendi, isso me ajuda.',
    'Informações úteis para te orientar.'
  ],
  it: [
    'Grazie per aver condiviso.',
    'Capito, mi aiuta.',
    'Informazioni utili per consigliarti.'
  ],
  id: [
    'Terima kasih sudah berbagi.',
    'Dimengerti, itu membantu.',
    'Info bermanfaat untuk membimbingmu.'
  ],
  nl: [
    'Bedankt voor het delen.',
    'Begrepen, dat helpt.',
    'Handige informatie voor advies.'
  ]
};

function getOpenersForLanguage(detected) {
  if (!detected || !detected.code) return [];
  return OPENERS_BY_LANGUAGE[detected.code] || [];
}

module.exports = {
  detectUserLanguage,
  detectLanguageFromTexts,
  languageReplyInstruction,
  getOpenersForLanguage,
  OPENERS_BY_LANGUAGE
};
