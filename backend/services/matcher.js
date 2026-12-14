const SKILL_WEIGHTS = {
  coding: { 'Software Engineer': 25, 'Frontend Developer': 20, 'Backend Developer': 20, 'Full Stack Developer': 20, 'Data Engineer': 10 },
  javascript: { 'Frontend Developer': 20, 'Full Stack Developer': 15, 'Software Engineer': 10 },
  python: { 'Data Scientist': 20, 'Data Engineer': 20, 'AI Engineer': 20, 'Software Engineer': 10 },
  sql: { 'Data Analyst': 20, 'Data Engineer': 20, 'Backend Developer': 10 },
  math: { 'Data Analyst': 20, 'Data Scientist': 20, 'Software Engineer': 15 },
  design: { 'UI/UX Designer': 25, 'Graphic Designer': 25, 'Digital Product Designer': 20 },
  communication: { 'Marketing Specialist': 20, 'Teacher': 25, 'HR Specialist': 20, 'Sales Representative': 20 },
  writing: { 'Marketing Specialist': 15, 'Copywriter': 20, 'Content Creator': 15 },
  research: { 'UX Researcher': 20, 'Data Scientist': 10, 'Research Assistant': 20 },
  testing: { 'QA Engineer': 25 },
  cloud: { 'Cloud Engineer': 25, 'DevOps Engineer': 20 },
  security: { 'Cybersecurity Analyst': 25 },
  finance: { 'Financial Analyst': 20, 'Accountant': 20 },
  management: { 'Project Manager': 20, 'Product Manager': 20, 'Operations Manager': 20 },
  healthcare: { 'Nurse': 20, 'Pharmacist': 20 },
  teaching: { 'Teacher': 20, 'English Teacher': 20 }
};

const INTEREST_WEIGHTS = {
  technology: { 'Software Engineer': 20, 'Data Analyst': 15, 'AI Engineer': 15 },
  data: { 'Data Analyst': 20, 'Data Engineer': 20, 'Data Scientist': 20 },
  arts: { 'UI/UX Designer': 20, 'Graphic Designer': 20, 'Content Creator': 10 },
  business: { 'Marketing Specialist': 20, 'Business Analyst': 20, 'Product Manager': 15 },
  education: { 'Teacher': 25, 'English Teacher': 20 },
  healthcare: { 'Nurse': 20, 'Pharmacist': 15 },
  marketing: { 'Marketing Specialist': 20, 'SEO Specialist': 15, 'Social Media Manager': 15 },
  finance: { 'Financial Analyst': 20, 'Accountant': 15 }
};

const EDUCATION_BONUS = {
  high_school: { 'Software Engineer': 5, 'UI/UX Designer': 10, 'Content Creator': 5 },
  university: { 'Data Analyst': 10, 'Marketing Specialist': 10, 'Business Analyst': 10 },
  bachelor: { 'Teacher': 15, 'Data Analyst': 10, 'Project Manager': 10 },
  professional: { 'Software Engineer': 15, 'Project Manager': 10, 'Sales Representative': 10 }
};

const SKILL_ALIASES = {
  coding: ['coding', 'code', 'dev', 'programming', 'lập trình', 'lap trinh', 'lập trình web', 'lap trinh web', 'tin học', 'tin hoc', 'phần mềm', 'phan mem'],
  javascript: ['javascript', 'js', 'node', 'nodejs', 'react'],
  python: ['python', 'py'],
  sql: ['sql', 'database', 'cơ sở dữ liệu', 'co so du lieu'],
  math: ['toán', 'math'],
  design: ['thiết kế', 'thiet ke', 'design', 'ui', 'ux', 'đồ họa', 'do hoa'],
  creativity: ['sáng tạo', 'sang tao', 'creative'],
  communication: ['giao tiếp', 'giao tiep', 'thuyết trình', 'thuyet trinh', 'trình bày', 'trinh bay'],
  writing: ['viết', 'viet', 'viết lách', 'viet lach', 'content', 'copywriting'],
  research: ['nghiên cứu', 'nghien cuu', 'research'],
  analysis: ['phân tích', 'phan tich', 'analysis', 'analytics', 'data'],
  management: ['quản lý', 'quan ly', 'management', 'leadership', 'lãnh đạo', 'lanh dao'],
  finance: ['tài chính', 'tai chinh', 'kế toán', 'ke toan', 'finance', 'accounting'],
  healthcare: ['y tế', 'y te', 'điều dưỡng', 'dieu duong', 'chăm sóc sức khỏe', 'cham soc suc khoe'],
  care: ['chăm sóc', 'cham soc', 'care'],
  medical: ['medical', 'bệnh viện', 'benh vie', 'bác sĩ', 'bac si'],
  statistics: ['thống kê', 'thong ke', 'statistics'],
  lab: ['phòng lab', 'phong lab', 'phòng thí nghiệm', 'phong thi nghiem', 'lab'],
  biology: ['sinh học', 'sinh hoc', 'biology'],
  cooking: ['nấu ăn', 'nau an', 'nấu nướng', 'đầu bếp', 'dau bep', 'chef', 'cook', 'cooking', 'ẩm thực', 'am thuc', 'chế biến', 'che bien', 'bếp trưởng'],
  physics: ['vật lý', 'vat ly', 'physics'],
  excel: ['excel', 'bảng tính', 'bang tinh'],
  teamwork: ['làm nhóm', 'lam nhom', 'teamwork', 'cộng tác', 'cong tac'],
  documentation: ['tài liệu', 'tai lieu', 'documentation'],
  teaching: ['giảng dạy', 'giang day', 'dạy học', 'day hoc', 'sư phạm', 'su pham'],
  testing: ['kiểm thử', 'kiem thu', 'qa', 'test'],
  cloud: ['cloud', 'đám mây', 'dam may'],
  security: ['bảo mật', 'bao mat', 'an ninh', 'security'],
  problem_solving: ['giải quyết vấn đề', 'giai quyet van de', 'problem solving'],
  user_research: ['nghiên cứu người dùng', 'nghien cuu nguoi dung', 'user research'],
  organization: ['tổ chức', 'to chuc', 'organization'],
  service: ['dịch vụ', 'dich vu', 'customer service', 'chăm sóc khách hàng', 'cham soc khach hang'],
  sales: ['bán hàng', 'ban hang', 'sales'],
  negotiation: ['đàm phán', 'thương lượng', 'thuyet phuc', 'thuyết phục', 'negotiation'],
  operations: ['vận hành', 'van hanh', 'operations'],
  policy: ['chính sách', 'chinh sach', 'policy'],
  logistics: ['logistics', 'chuỗi cung ứng', 'chuoi cung ung'],
  safety: ['an toàn', 'an toan', 'safety'],
  hands_on: ['thực hành', 'thuc hanh', 'hands on', 'hands-on'],
  discipline: ['kỷ luật', 'ky luat', 'discipline'],
  training: ['huấn luyện', 'huan luyen', 'training'],
  navigation: ['định hướng', 'dinh huong', 'navigation'],
  execution: ['thực thi', 'thuc thi', 'execution'],
  planning: ['lập kế hoạch', 'lap ke hoach', 'planning']
};

const INTEREST_ALIASES = {
  technology: ['công nghệ', 'cong nghe', 'tech', 'it', 'phần mềm', 'phan mem'],
  data: ['dữ liệu', 'du lieu', 'data', 'analytics'],
  arts: ['nghệ thuật', 'nghe thuat', 'sáng tạo', 'sang tao', 'thiết kế', 'thiet ke'],
  business: ['kinh doanh', 'business', 'quản trị', 'quan tri', 'khởi nghiệp', 'khoi nghiep'],
  education: ['giáo dục', 'giao duc', 'dạy học', 'day hoc'],
  healthcare: ['y tế', 'y te', 'sức khỏe', 'suc khoe'],
  marketing: ['marketing', 'truyền thông', 'truyen thong', 'nội dung', 'noi dung'],
  finance: ['tài chính', 'tai chinh', 'kế toán', 'ke toan']
};

const SKILL_LABELS = {
  coding: 'lập trình',
  javascript: 'JavaScript',
  python: 'Python',
  sql: 'SQL',
  math: 'toán',
  design: 'thiết kế',
  creativity: 'sáng tạo',
  communication: 'giao tiếp',
  writing: 'viết lách',
  research: 'nghiên cứu',
  analysis: 'phân tích',
  management: 'quản lý',
  finance: 'tài chính',
  healthcare: 'y tế',
  care: 'chăm sóc',
  medical: 'y khoa',
  statistics: 'thống kê',
  lab: 'thí nghiệm',
  biology: 'sinh học',
  cooking: 'nấu ăn',
  physics: 'vật lý',
  excel: 'Excel',
  teamwork: 'làm việc nhóm',
  documentation: 'tài liệu',
  teaching: 'giảng dạy',
  testing: 'kiểm thử',
  cloud: 'điện toán đám mây',
  security: 'an ninh/bảo mật',
  problem_solving: 'giải quyết vấn đề',
  user_research: 'nghiên cứu người dùng',
  organization: 'tổ chức',
  service: 'dịch vụ',
  sales: 'bán hàng',
  negotiation: 'đàm phán',
  operations: 'vận hành',
  policy: 'chính sách',
  logistics: 'logistics',
  safety: 'an toàn',
  hands_on: 'thực hành',
  discipline: 'kỷ luật',
  training: 'huấn luyện',
  navigation: 'định hướng',
  execution: 'thực thi',
  planning: 'lập kế hoạch'
};

const INTEREST_LABELS = {
  technology: 'công nghệ',
  data: 'dữ liệu',
  arts: 'sáng tạo/thiết kế',
  business: 'kinh doanh',
  education: 'giáo dục',
  healthcare: 'y tế',
  marketing: 'marketing',
  finance: 'tài chính'
};

const SKILL_ALIAS_MAP = buildAliasMap(SKILL_ALIASES);
const INTEREST_ALIAS_MAP = buildAliasMap(INTEREST_ALIASES);

function safeParse(json, fallback) {
  if (Array.isArray(json) || (json && typeof json === 'object')) return json;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildAliasMap(defs) {
  const map = {};
  for (const [key, aliases] of Object.entries(defs)) {
    const items = [key, ...(aliases || [])];
    for (const alias of items) {
      const normalized = normalizeText(alias);
      if (normalized) map[normalized] = key;
    }
  }
  return map;
}

function normalizeList(list, aliasMap) {
  const out = new Set();
  for (const item of list || []) {
    const normalized = normalizeText(item);
    if (!normalized) continue;
    const canonical = aliasMap[normalized];
    out.add(canonical || normalized);
  }
  return Array.from(out);
}

function formatLabels(list, labelMap) {
  return list.map((item) => labelMap[item] || item).join(', ');
}

async function matchCareerAsync(profile, answers) {
  try {
    const { getDb, COLLECTIONS } = require('./dbAdapter');
    const db = global.db && typeof global.db.collection === 'function' ? global.db : await getDb();
    const rows = await db.collection(COLLECTIONS.careers).find({}).toArray();
    if (rows.length > 0) {
      return rankCareers(profile, answers, rows.map(c => ({
        id: String(c._id),
        name: c.name,
        required_skills: safeParse(c.required_skills, []),
        category: c.category || 'Other',
        mention_frequency: c.mention_frequency || 0,
        weighted_score: c.weighted_score || 0
      })));
    }
  } catch {
    // fall through to the built-in list when MongoDB is unavailable
  }
  return matchCareer(profile, answers);
}

function matchCareer(profile, answers) {
  const careers = [
    { name: 'Software Engineer', category: 'Technology' },
    { name: 'Frontend Developer', category: 'Technology' },
    { name: 'Backend Developer', category: 'Technology' },
    { name: 'Full Stack Developer', category: 'Technology' },
    { name: 'Data Analyst', category: 'Technology' },
    { name: 'Data Engineer', category: 'Technology' },
    { name: 'Data Scientist', category: 'Technology' },
    { name: 'AI Engineer', category: 'Technology' },
    { name: 'UI/UX Designer', category: 'Design' },
    { name: 'Graphic Designer', category: 'Design' },
    { name: 'Digital Product Designer', category: 'Design' },
    { name: 'UX Researcher', category: 'Design' },
    { name: 'Marketing Specialist', category: 'Marketing' },
    { name: 'SEO Specialist', category: 'Marketing' },
    { name: 'Social Media Manager', category: 'Marketing' },
    { name: 'Content Creator', category: 'Media' },
    { name: 'Copywriter', category: 'Marketing' },
    { name: 'Business Analyst', category: 'Business' },
    { name: 'Product Manager', category: 'Business' },
    { name: 'Project Manager', category: 'Business' },
    { name: 'QA Engineer', category: 'Technology' },
    { name: 'DevOps Engineer', category: 'Technology' },
    { name: 'Cloud Engineer', category: 'Technology' },
    { name: 'Cybersecurity Analyst', category: 'Technology' },
    { name: 'Financial Analyst', category: 'Finance' },
    { name: 'Accountant', category: 'Finance' },
    { name: 'HR Specialist', category: 'Business' },
    { name: 'Sales Representative', category: 'Business' },
    { name: 'Teacher', category: 'Education' },
    { name: 'English Teacher', category: 'Education' },
    { name: 'Nurse', category: 'Healthcare' },
    { name: 'Pharmacist', category: 'Healthcare' }
  ];
  const scores = {};
  const signals = buildSignals(profile, answers);
  const skills = signals.skills;
  const interests = signals.interests;

  careers.forEach((career) => {
    let score = 0;

    skills.forEach((skill) => { score += (SKILL_WEIGHTS[skill]?.[career.name] || 0); });

    interests.forEach((interest) => { score += (INTEREST_WEIGHTS[interest]?.[career.name] || 0); });

    if (answers?.likes_computers && ['Software Engineer', 'Data Analyst', 'Frontend Developer', 'Backend Developer'].includes(career.name)) {
      score += 5;
    }

    if (signals.text) {
      score += keywordBoost(career.name, signals.text);
    }

    score += tagBoost(career.category, signals.tags);

    // Chỉ cộng điểm học vấn khi đã có tín hiệu nghề nghiệp thực sự khác.
    if (score > 0 && profile.education_level) {
      score += (EDUCATION_BONUS[profile.education_level]?.[career.name] || 0);
    }

    // Trừ điểm theo tín hiệu âm (phủ định/chán/ghét).
    (signals.negSkills || []).forEach((skill) => { score -= (SKILL_WEIGHTS[skill]?.[career.name] || 0); });
    (signals.negInterests || []).forEach((interest) => { score -= (INTEREST_WEIGHTS[interest]?.[career.name] || 0); });
    score -= tagBoost(career.category, signals.negTags);
    if (signals.negText) score -= keywordBoost(career.name, signals.negText);
    if (score < 0) score = 0;
    scores[career.name] = Math.min(score, 100);
  });

  // Cải thiện: Normalize probability dựa trên top-k thay vì tất cả
  const topK = 10;
  const sortedEntries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topEntries = sortedEntries.slice(0, topK);
  const topScoresSum = topEntries.reduce((sum, [, score]) => sum + score, 0);

  const recs = topEntries.map(([name, score]) => ({
    career_name: name,
    match_score: score,
    probability: topScoresSum > 0 ? (score / topScoresSum) : (1 / topK),
    confidence: score > 50 ? 'high' : score > 30 ? 'medium' : 'low',
    reasons: generateReasons(name, profile)
  }));

  return boostRecommendations(recs);
}

function rankCareers(profile, answers, careers) {
  const scores = {};
  const signals = buildSignals(profile, answers);
  const skills = signals.skills;
  const interests = signals.interests;
  const edu = profile.education_level || '';

  for (const c of careers) {
    let score = 0;
    const required = c.required_skills || [];

    // 1. Skill matching với dynamic weights
    for (const s of skills) {
      if (required.includes(s)) {
        score += 20; // Exact match bonus
      }
      // Fallback to hardcoded weights if available
      score += (SKILL_WEIGHTS[s]?.[c.name] || 0);
    }

    // 2. Interest matching
    for (const i of interests) {
      score += (INTEREST_WEIGHTS[i]?.[c.name] || 0);
    }

    // 4. Keyword boost
    if (signals.text) score += keywordBoost(c.name, signals.text);

    // 5. Category tag boost
    score += tagBoost(c.category, signals.tags);

    // 6. Education bonus — chỉ khi đã có tín hiệu nghề nghiệp thực sự
    if (edu && score > 0) score += (EDUCATION_BONUS[edu]?.[c.name] || 0);

    // 7. Trừ điểm theo tín hiệu âm (phủ định/chán/ghét)
    for (const skill of (signals.negSkills || [])) score -= (SKILL_WEIGHTS[skill]?.[c.name] || 0);
    for (const interest of (signals.negInterests || [])) score -= (INTEREST_WEIGHTS[interest]?.[c.name] || 0);
    score -= tagBoost(c.category, signals.negTags);
    if (signals.negText) score -= keywordBoost(c.name, signals.negText);
    if (score < 0) score = 0;

    // 6. NEW: Frequency-based popularity boost
    const frequencyBoost = calculateFrequencyBoost(c.mention_frequency || 0);
    score += frequencyBoost;

    scores[c.name] = Math.min(score, 100);
  }

  // Improved probability calculation with top-k normalization
  const topK = 10;
  const sortedEntries = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const topEntries = sortedEntries.slice(0, topK);
  const topScoresSum = topEntries.reduce((sum, [, score]) => sum + score, 0);

  const recs = topEntries.map(([name, score]) => ({
    career_name: name,
    match_score: score,
    probability: topScoresSum > 0 ? (score / topScoresSum) : (1 / topK),
    confidence: score > 50 ? 'high' : score > 30 ? 'medium' : 'low',
    reasons: generateReasons(name, profile)
  }));

  return boostRecommendations(recs);
}

const INTEREST_CATEGORY_BOOST = {
  technology: ['Technology', 'Data'],
  data: ['Data', 'Technology'],
  arts: ['Design', 'Media'],
  business: ['Business', 'Marketing', 'Finance'],
  education: ['Education'],
  healthcare: ['Healthcare'],
  marketing: ['Marketing', 'Media'],
  finance: ['Finance', 'Banking']
};

const NAME_TOKEN_STOPWORDS = new Set(['and', 'of', 'the', 'for', 'voi', 'va', 'cac', 'chuyen', 'vien']);

function normalizeSkillKey(value) {
  return normalizeText(value).replace(/\s+/g, '_');
}

// Đồng nghĩa tên nghề Anh-Việt: user nói "bán hàng" thì coi như khớp token "sales" trong tên nghề.
// Dùng cho cả tín hiệu dương (khớp tên nghề) lẫn tín hiệu âm (phạt tên nghề bị phủ định).
const NAME_TOKEN_SYNONYMS = {
  'ban hang': ['sales'],
  'giao tiep': ['communication'],
  'ke toan': ['accountant'],
  'bac si': ['doctor', 'physician'],
  'dieu duong': ['nurse'],
  'giao vien': ['teacher'],
  'lap trinh': ['developer', 'engineer', 'programmer'],
  'thiet ke': ['designer'],
  'tu van': ['consultant', 'advisor'],
  'quan ly': ['manager'],
  'ky su': ['engineer'],
  'chuyen gia': ['specialist', 'expert'],
  'tro ly': ['assistant'],
  'thu ky': ['secretary'],
  'phi cong': ['pilot'],
  'luat su': ['lawyer', 'attorney'],
  'nha bao': ['journalist'],
  'nghe si': ['artist'],
  'ca si': ['singer'],
  'dien vien': ['actor'],
  'dau bep': ['chef', 'cook'],
  'nau an': ['cook', 'chef', 'cooking'],
  'am thuc': ['culinary', 'chef', 'cook'],
  'nha hang': ['restaurant'],
  'tai xe': ['driver'],
  'luat': ['lawyer', 'attorney', 'legal'],
  'y ta': ['nurse'],
  'nha thuoc': ['pharmacist'],
  'phan mem': ['software'],
  'phan cung': ['hardware', 'embedded'],
  'chip ban dan': ['chip', 'semiconductor', 'microchip'],
  'ban dan': ['semiconductor', 'microchip'],
  'vi mach': ['microchip', 'circuit'],
  'vi xu ly': ['processor', 'microprocessor'],
  'mach dien': ['circuit']
};

const scoringIndexCache = new WeakMap();

const SCORING_STOPWORDS = new Set([
  'va', 'cua', 'la', 'trong', 'voi', 'cho', 'mot', 'nhung', 'duoc', 'se', 'co', 'khong', 'nguoi', 'cac', 'khi', 'nay', 'do', 'da', 'dang', 'phan', 'lam', 'viec', 'nghe', 'nghiep', 'ban', 'toi', 'minh', 'the', 'nhu', 'hoac', 'vi', 'de', 'tu', 'tren', 'duoi', 'nen', 'chi',
  'and', 'of', 'the', 'for', 'with', 'your', 'you', 'will', 'are', 'this', 'that', 'from', 'have', 'has', 'their', 'they', 'them', 'then', 'than', 'also', 'such', 'into', 'about'
]);

function tokenizeScoringText(text, minLength) {
  return normalizeText(text).split(' ').filter((t) => t.length >= minLength && !SCORING_STOPWORDS.has(t));
}

function buildScoringIndex(careersInput) {
  let inferRequiredSkills = null;
  try {
    ({ inferRequiredSkills } = require('../data/careerLibrary'));
  } catch {
    inferRequiredSkills = null;
  }
  const normalizedCareers = [];
  const seenCareerNames = new Set();
  for (const c of careersInput || []) {
    const name = String(c?.name || c?.career_name || '').trim();
    if (!name) continue;
    const dedupeKey = name.toLowerCase();
    if (seenCareerNames.has(dedupeKey)) continue;
    seenCareerNames.add(dedupeKey);
    // Kỹ năng yêu cầu suy từ tên nghề (chuẩn O*NET-style) được ưu tiên hơn mẫu kỹ năng lưu trong DB
    // để độ phù hợp phản ánh đúng bản chất nghề; chỉ dùng kỹ năng lưu trữ khi không suy được.
    let inferred = [];
    try {
      inferred = inferRequiredSkills ? (inferRequiredSkills(name, String(c?.category || '')) || []) : [];
    } catch {
      inferred = [];
    }
    const skillSource = inferred.length > 0 ? inferred : (safeParse(c?.required_skills, []) || []);
    const required = [];
    const seenSkill = new Set();
    for (const rawSkill of skillSource) {
      const key = normalizeSkillKey(rawSkill);
      if (!key || seenSkill.has(key)) continue;
      seenSkill.add(key);
      required.push(key);
    }
    // Một số nghề trong catalog bị xếp sai nhóm (vd Biologist -> Data); khi kỹ năng suy ra
    // chứa biology thì nhóm hiệu lực cho scoring là Science để tag/category boost không bị lệch.
    const effectiveCategory = required.includes('biology') ? 'Science' : String(c?.category || 'Other');
    normalizedCareers.push({
      name,
      category: effectiveCategory,
      required_skills: required,
      description: String(c?.description || ''),
      mention_frequency: Number(c?.mention_frequency || 0)
    });
  }

  const total = Math.max(1, normalizedCareers.length);
  const skillDF = new Map();
  const descDF = new Map();
  const nameTokenDF = new Map();
  let maxMention = 0;
  const descSets = normalizedCareers.map((career) => {
    for (const req of career.required_skills) {
      skillDF.set(req, (skillDF.get(req) || 0) + 1);
    }
    if (career.mention_frequency > maxMention) maxMention = career.mention_frequency;
    const set = new Set(tokenizeScoringText(career.description, 3));
    for (const token of set) {
      descDF.set(token, (descDF.get(token) || 0) + 1);
    }
    career.nameTokens = tokenizeScoringText(career.name, 2).filter((t) => !NAME_TOKEN_STOPWORDS.has(t));
    for (const token of new Set(career.nameTokens)) {
      nameTokenDF.set(token, (nameTokenDF.get(token) || 0) + 1);
    }
    career.normalizedName = normalizeText(career.name);
    return set;
  });

  const skillSpec = new Map();
  for (const [skill, df] of skillDF.entries()) {
    skillSpec.set(skill, 1 - df / total);
  }
  const descIdf = new Map();
  for (const [token, df] of descDF.entries()) {
    descIdf.set(token, Math.log(1 + total / (1 + df)));
  }
  const nameTokenIdf = new Map();
  for (const [token, df] of nameTokenDF.entries()) {
    nameTokenIdf.set(token, Math.log(1 + total / (1 + df)));
  }
  for (const career of normalizedCareers) {
    career.nameIdfSum = career.nameTokens.reduce((sum, token) => sum + (nameTokenIdf.get(token) || 0), 0);
  }

  return { normalizedCareers, skillSpec, knownSkills: Array.from(skillDF.keys()), descSets, descIdf, nameTokenIdf, maxMention };
}

function scoreAllCareers(profile, answers, careers) {
  const safeProfile = profile && typeof profile === 'object' ? profile : {};
  const signals = buildSignals(safeProfile, answers);
  const edu = safeProfile.education_level || '';
  const normalizedText = normalizeText(signals.text);

  let index = careers && typeof careers === 'object' ? scoringIndexCache.get(careers) : null;
  if (!index) {
    index = buildScoringIndex(careers);
    if (careers && typeof careers === 'object') scoringIndexCache.set(careers, index);
  }
  const { normalizedCareers, skillSpec, knownSkills, descSets, descIdf, nameTokenIdf, maxMention } = index;

  const userSkills = new Set(signals.skills.map((s) => normalizeSkillKey(s)));
  for (const known of knownSkills) {
    const spaced = known.replace(/_/g, ' ');
    if (normalizedText && (containsPhrase(normalizedText, spaced) || containsPhrase(normalizedText, known))) {
      userSkills.add(known);
    }
  }
  const userInterests = new Set(signals.interests.map((s) => normalizeSkillKey(s)));
  const userTokens = new Set(tokenizeScoringText(signals.text, 3));
  // Acronym 2 ký tự chỉ được tính khi user thực sự viết tắt hoa (VD: "AI", "UI")
  // hoặc thuộc whitelist kỹ thuật; tránh token tiếng Việt 2 ký tự như "gi" (gì), "an" (tên riêng) khớp tên nghề.
  const userAcronyms = new Set();
  const rawAnswerParts = [];
  if (answers && typeof answers === 'object') {
    if (answers.message) rawAnswerParts.push(String(answers.message));
    if (Array.isArray(answers.answers)) {
      for (const item of answers.answers) rawAnswerParts.push(String(item?.a || item?.answer || ''));
    }
  } else if (typeof answers === 'string') {
    rawAnswerParts.push(answers);
  }
  for (const rawToken of rawAnswerParts.join(' ').split(/[^A-Za-z0-9]+/)) {
    if (/^[A-Z]{2,5}$/.test(rawToken)) userAcronyms.add(rawToken.toLowerCase());
  }
  const ACRONYM_WHITELIST = new Set(['ai', 'ml', 'ui', 'ux', 'it', 'hr', 'qa', 'qc', 'seo', 'pr', 'ceo', 'ar', 'vr', 'iot', 'nlp', 'api']);
  if (normalizedText) {
    for (const t of normalizedText.split(' ')) {
      if (ACRONYM_WHITELIST.has(t)) userAcronyms.add(t);
    }
  }
  const nameTokenSet = new Set([...userTokens, ...userAcronyms]);
  const synonymTokens = new Set();
  if (normalizedText) {
    for (const [phrase, synonyms] of Object.entries(NAME_TOKEN_SYNONYMS)) {
      if (containsPhrase(normalizedText, phrase)) {
        for (const synonym of synonyms) { nameTokenSet.add(synonym); synonymTokens.add(synonym); }
      }
    }
  }
  const descUserTokens = new Set([...userTokens, ...synonymTokens]);
  // Cụm "thực tập" (internship) không phải từ mang nghĩa nghề nghiệp theo từng chữ:
  // loại token thuc/tap khỏi tập token tên nghề/mô tả để tránh va chạm kiểu tập->TAP, thuc->Thực phẩm.
  if (normalizedText && containsPhrase(normalizedText, 'thuc tap')) {
    userTokens.delete('thuc');
    userTokens.delete('tap');
    descUserTokens.delete('thuc');
    descUserTokens.delete('tap');
    nameTokenSet.delete('thuc');
    nameTokenSet.delete('tap');
  }
  // Cụm "nhà hàng" (restaurant) cũng không lấy nghĩa từng chữ: loại token "hang"
  // đơn lẻ để tránh nghề bán hàng/cửa hàng chiếm top3 chỉ vì chữ "hàng".
  if (normalizedText && containsPhrase(normalizedText, 'nha hang')) {
    userTokens.delete('hang');
    descUserTokens.delete('hang');
    nameTokenSet.delete('hang');
  }

  // Tập tín hiệu âm dùng để trừ điểm các nghề bị user phủ định/chán/ghét.
  const negNormalizedText = normalizeText(signals.negText || '');
  const negNameTokenSet = new Set(tokenizeScoringText(signals.negText || '', 3));
  if (negNormalizedText) {
    for (const t of negNormalizedText.split(' ')) {
      if (ACRONYM_WHITELIST.has(t)) negNameTokenSet.add(t);
    }
    for (const [phrase, synonyms] of Object.entries(NAME_TOKEN_SYNONYMS)) {
      if (containsPhrase(negNormalizedText, phrase)) {
        for (const synonym of synonyms) negNameTokenSet.add(synonym);
      }
    }
  }
  const negUserSkills = new Set((signals.negSkills || []).map((s) => normalizeSkillKey(s)));
  const negUserInterests = new Set((signals.negInterests || []).map((s) => normalizeSkillKey(s)));
  const userLongTokens = Array.from(new Set([...userTokens, ...userAcronyms])).filter((t) => t.length >= 5);

  function nameTokenMatched(token) {
    if (nameTokenSet.has(token)) return true;
    if (token.length < 5) return false;
    // Khớp mờ theo tiền tố chung dài nhất (LCP): yêu cầu LCP >= 5 và chiếm >= 60% độ dài
    // token nghề. Tránh va chạm kiểu "intern" khớp mọi nghề Inter* (Interlocker,
    // Interventionist, Interviewer...) trong khi vẫn khớp biến thể thật sự
    // (restaurant <-> restaurateur, biology <-> biologist).
    for (const userToken of userLongTokens) {
      if (userToken[0] !== token[0]) continue;
      if (userToken === token) return true;
      const maxLcp = Math.min(userToken.length, token.length);
      let lcp = 0;
      while (lcp < maxLcp && userToken[lcp] === token[lcp]) lcp += 1;
      if (lcp >= 5 && lcp >= 0.6 * token.length) return true;
    }
    return false;
  }

  // Ngưỡng điểm tối thiểu: nghề dưới ngưỡng này coi như không có tín hiệu đủ mạnh và bị loại khỏi kết quả.
  const MIN_MATCH_SCORE = 12;
  const GENERIC_SKILLS = new Set(['communication', 'teamwork', 'analysis', 'problem_solving']);

  const scored = [];
  for (let careerIndex = 0; careerIndex < normalizedCareers.length; careerIndex += 1) {
    const career = normalizedCareers[careerIndex];
    let score = 0;

    const required = career.required_skills;
    let matchedSkills = 0;
    let skillPoints = 0;
    const matchedSkillList = [];
    for (const req of required) {
      if (userSkills.has(req)) {
        matchedSkills += 1;
        matchedSkillList.push(req);
        skillPoints += 4 + 16 * (skillSpec.get(req) ?? 0.5);
      }
    }
    let skillComponentScore = 0;
    if (required.length > 0 && matchedSkills > 0) {
      skillComponentScore = Math.min(55, skillPoints + (matchedSkills / required.length) * 14);
      score += skillComponentScore;
    }

    // Evidence: nghề chỉ được chấm khi có ít nhất một tín hiệu nghề nghiệp thực sự
    // (khớp kỹ năng yêu cầu, trọng số kỹ năng/sở thích, category boost, keyword, hoặc tên nghề khớp rõ).
    // Điểm học vấn một mình không tạo bằng chứng.
    let hasEvidence = matchedSkills > 0;
    let interestEvidence = false;
    let keywordEvidence = false;
    let weightHit = false;
    for (const skill of userSkills) {
      const w = SKILL_WEIGHTS[skill]?.[career.name] || 0;
      if (w > 0) { hasEvidence = true; weightHit = true; }
      skillComponentScore += w;
      score += w;
    }
    for (const interest of userInterests) {
      const w = INTEREST_WEIGHTS[interest]?.[career.name] || 0;
      if (w > 0) { hasEvidence = true; interestEvidence = true; }
      score += w;
      const boostedCategories = INTEREST_CATEGORY_BOOST[interest] || [];
      if (boostedCategories.includes(career.category)) { score += 12; hasEvidence = true; interestEvidence = true; }
      if (normalizeSkillKey(career.category) === interest) { score += 5; hasEvidence = true; interestEvidence = true; }
    }

    const tagBoostValue = tagBoost(career.category, signals.tags);
    score += tagBoostValue;
    if (signals.text) {
      const kw = keywordBoost(career.name, signals.text);
      if (kw > 0) { hasEvidence = true; keywordEvidence = true; }
      score += kw;
    }
    if (edu && hasEvidence) score += (EDUCATION_BONUS[edu]?.[career.name] || 0);

    let nameComponent = 0;
    let nameEvidenceFlag = false;
    let namePartAdded = 0;
    let fullNameBonusApplied = false;
    if (career.nameTokens.length) {
      let matchedIdf = 0;
      let nameEvidence = false;
      for (const token of career.nameTokens) {
        if (nameTokenMatched(token)) {
          // Token ngắn <=3 ký tự chỉ tính vào thành phần tên nghề khi là acronym thật
          // (whitelist hoặc user viết hoa), tránh va chạm kiểu "tập"->TAP, "cảm"->CAM.
          if (token.length >= 4 || userAcronyms.has(token)) {
            matchedIdf += (nameTokenIdf.get(token) || 0);
            nameEvidence = true;
          }
        }
      }
      const totalIdf = career.nameIdfSum || 0;
      nameComponent = totalIdf > 0 ? 38 * (matchedIdf / totalIdf) : 0;
      const allTokensEligibleForFullMatch = career.nameTokens.every((t) => t.length >= 4 || userAcronyms.has(t));
      if (normalizedText && career.normalizedName && allTokensEligibleForFullMatch && containsPhrase(normalizedText, career.normalizedName)) {
        nameComponent += 18;
        fullNameBonusApplied = true;
        nameEvidence = true;
      }
      if (nameEvidence) { hasEvidence = true; nameEvidenceFlag = true; }
      const unmatchedIdf = Math.max(0, totalIdf - matchedIdf);
      nameComponent -= Math.min(5, unmatchedIdf * 0.25);
      namePartAdded = Math.max(-5, Math.min(50, nameComponent));
      score += namePartAdded;
    }

    let descComponent = 0;
    const descSet = descSets[careerIndex];
    if (descSet && descSet.size) {
      let descSum = 0;
      for (const token of descUserTokens) {
        if (token.length < 4 && !userAcronyms.has(token)) continue;
        if (descSet.has(token)) descSum += descIdf.get(token) || 0;
      }
      descComponent = Math.min(15, descSum * 0.9);
      score += descComponent;
    }

    // Chỉ có tín hiệu theo lĩnh vực (khớp tên nghề, chưa có kỹ năng/sở thích/keyword cụ thể):
    // làm phẳng điểm để các nghề cùng lĩnh vực gần bằng nhau thay vì chênh lệch do số token tên,
    // đồng thời vô hiệu hoá tagBoost và giới hạn đóng góp của mô tả.
    const isFieldOnlyEvidence = matchedSkills === 0
      && !weightHit
      && !interestEvidence
      && !keywordEvidence
      && nameEvidenceFlag;
    if (isFieldOnlyEvidence) {
      // Dịch chuyển một nửa về mốc 30: thu hẹp chênh lệch trong cùng lĩnh vực
      // nhưng vẫn giữ thứ tự tương quan theo độ khớp tên/mô tả thực tế.
      score += 0.5 * (30 - namePartAdded);
      if (tagBoostValue) score -= tagBoostValue;
      if (descComponent > 6) score -= (descComponent - 6);
    }

    // Kỹ năng generic (communication...): nếu chỉ khớp đúng 1 kỹ năng generic trong khi nghề
    // yêu cầu từ 3 kỹ năng và không có thêm bằng chứng tên nghề/sở thích/keyword thì giới hạn
    // đóng góp của thành phần kỹ năng để các nghề template không bị thổi phồng điểm.
    if (
      matchedSkills === 1
      && matchedSkillList.length === 1
      && GENERIC_SKILLS.has(matchedSkillList[0])
      && required.length >= 3
      && !nameEvidenceFlag
      && !interestEvidence
      && !keywordEvidence
      && skillComponentScore > 18
    ) {
      score -= (skillComponentScore - 18);
    }

    // Trừ điểm theo bằng chứng âm: nghề càng bám vào thứ user phủ định/chán/ghét càng bị trừ mạnh.
    let penalty = 0;
    for (const req of required) {
      if (negUserSkills.has(req)) penalty += 12;
    }
    for (const skill of negUserSkills) {
      penalty += (SKILL_WEIGHTS[skill]?.[career.name] || 0);
    }
    for (const interest of negUserInterests) {
      penalty += (INTEREST_WEIGHTS[interest]?.[career.name] || 0);
      const boostedCategories = INTEREST_CATEGORY_BOOST[interest] || [];
      if (boostedCategories.includes(career.category)) penalty += 12;
      if (normalizeSkillKey(career.category) === interest) penalty += 5;
    }
    penalty += tagBoost(career.category, signals.negTags);
    if (signals.negText) penalty += keywordBoost(career.name, signals.negText);
    if (career.nameTokens.length) {
      let negNameHits = 0;
      for (const token of career.nameTokens) {
        if (token.length >= 4 && negNameTokenSet.has(token)) negNameHits += 1;
      }
      penalty += negNameHits * 9;
    }
    if (penalty > 0) score -= Math.min(60, penalty);

    if (score > 0 && maxMention > 0 && career.mention_frequency > 0) {
      score += 1.5 * (Math.log1p(career.mention_frequency) / Math.log1p(maxMention));
    }

    let finalScore = score;
    if (finalScore > 85) finalScore = 85 + (finalScore - 85) * 0.12;
    const matchScore = Math.round(Math.max(0, Math.min(100, finalScore)) * 100) / 100;
    if (matchScore >= MIN_MATCH_SCORE && hasEvidence) {
      scored.push({
        career_name: career.name,
        category: career.category,
        match_score: matchScore,
        probability: 0,
        confidence: matchScore >= 70 ? 'high' : matchScore >= 50 ? 'medium' : 'low',
        reasons: [],
        _mentionFrequency: career.mention_frequency
      });
    }
  }

  scored.sort((a, b) => b.match_score - a.match_score || b._mentionFrequency - a._mentionFrequency || a.career_name.localeCompare(b.career_name));
  scored.forEach((item) => { delete item._mentionFrequency; });

  const topCount = scored.length > 0 ? Math.min(10, scored.length) : 0;
  if (topCount > 0) {
    const maxScore = scored[0].match_score;
    const weights = scored.slice(0, topCount).map((r) => Math.exp((r.match_score - maxScore) / 12));
    const sumWeights = weights.reduce((sum, w) => sum + w, 0);
    for (let i = 0; i < topCount; i += 1) {
      scored[i].probability = sumWeights > 0 ? weights[i] / sumWeights : 1 / topCount;
    }
  }

  for (let i = 0; i < scored.length; i += 1) {
    scored[i].reasons = i < 50 ? generateReasons(scored[i].career_name, safeProfile) : ['Phù hợp tổng quan với hồ sơ của bạn'];
  }

  return scored;
}

let careersCatalogCache = null;
let careersCatalogCacheAt = 0;
let careersCatalogPromise = null;
const CAREERS_CACHE_TTL_MS = 10 * 60 * 1000;

async function loadAllCareersForScoring() {
  if (careersCatalogCache && Date.now() - careersCatalogCacheAt < CAREERS_CACHE_TTL_MS) {
    return careersCatalogCache;
  }
  if (careersCatalogPromise) return careersCatalogPromise;
  careersCatalogPromise = (async () => {
    try {
      const { getDb, COLLECTIONS } = require('./dbAdapter');
      const db = global.db && typeof global.db.collection === 'function' ? global.db : await getDb();
      let rows = await db.collection(COLLECTIONS.careers).find({}).toArray();
      if (!rows || rows.length === 0) {
        rows = await db.collection(COLLECTIONS.jobs).find({}).toArray();
      }
      if (rows && rows.length > 0) {
        careersCatalogCache = rows.map((c) => ({
          name: c.name || c.title,
          category: c.category || 'Other',
          required_skills: safeParse(c.required_skills, []),
          description: c.description || '',
          mention_frequency: c.mention_frequency || 0
        }));
        careersCatalogCacheAt = Date.now();
        return careersCatalogCache;
      }
    } catch {
    }
    const { buildCareerRecords } = require('../data/careerLibrary');
    careersCatalogCache = buildCareerRecords();
    careersCatalogCacheAt = Date.now();
    return careersCatalogCache;
  })().finally(() => {
    careersCatalogPromise = null;
  });
  return careersCatalogPromise;
}

async function scoreAllCareersAsync(profile, answers) {
  const careers = await loadAllCareersForScoring();
  return scoreAllCareers(profile, answers, careers);
}

function generateReasons(career, profile) {
  const reasons = [];
  const skills = normalizeList(profile.skills ? safeParse(profile.skills, []) : [], SKILL_ALIAS_MAP);
  const interests = normalizeList(profile.interests ? safeParse(profile.interests, []) : [], INTEREST_ALIAS_MAP);

  const matchedSkills = skills.filter(s => SKILL_WEIGHTS[s]?.[career] > 15);
  if (matchedSkills.length > 0) {
    reasons.push(`Kỹ năng phù hợp: ${formatLabels(matchedSkills, SKILL_LABELS)}`);
  }
  const matchedInterests = interests.filter(i => INTEREST_WEIGHTS[i]?.[career] > 15);
  if (matchedInterests.length > 0) {
    reasons.push(`Sở thích phù hợp: ${formatLabels(matchedInterests, INTEREST_LABELS)}`);
  }
  if (EDUCATION_BONUS[profile.education_level]?.[career] > 10) {
    reasons.push('Trình độ học vấn phù hợp');
  }

  return reasons.length ? reasons : ['Phù hợp tổng quan với hồ sơ của bạn'];
}

function keywordBoost(career, text) {
  const t = normalizeText(text);
  const rules = [
    { keywords: ['data', 'so lieu', 'phan tich'], careers: ['Data Analyst', 'Data Engineer', 'Data Scientist'] },
    { keywords: ['thiet ke', 'design', 'ui', 'ux'], careers: ['UI/UX Designer', 'Graphic Designer', 'Digital Product Designer'] },
    { keywords: ['marketing', 'seo', 'social', 'noi dung', 'content'], careers: ['Marketing Specialist', 'SEO Specialist', 'Social Media Manager', 'Content Creator'] },
    { keywords: ['tai chinh', 'ke toan', 'finance'], careers: ['Financial Analyst', 'Accountant'] },
    { keywords: ['giang day', 'day hoc', 'giao duc'], careers: ['Teacher', 'English Teacher'] },
    { keywords: ['y te', 'dieu duong', 'nha thuoc'], careers: ['Nurse', 'Pharmacist'] },
    { keywords: ['bao mat', 'security', 'an ninh'], careers: ['Cybersecurity Analyst'] }
  ];
  for (const rule of rules) {
    if (rule.keywords.some(k => containsPhrase(t, normalizeText(k))) && rule.careers.includes(career)) {
      return 8;
    }
  }
  return 0;
}

function buildSignals(profile, answers) {
  const baseSkills = normalizeList(profile.skills ? safeParse(profile.skills, []) : [], SKILL_ALIAS_MAP);
  const baseInterests = normalizeList(profile.interests ? safeParse(profile.interests, []) : [], INTEREST_ALIAS_MAP);
  const text = buildAnswerText(answers);
  const skillsFromText = detectAliasesInText(text, SKILL_ALIAS_MAP);
  const interestsFromText = detectAliasesInText(text, INTEREST_ALIAS_MAP);
  const skills = uniqueArray([...baseSkills, ...skillsFromText, ...(answers?.skills || [])]);
  const interests = uniqueArray([...baseInterests, ...interestsFromText, ...(answers?.interests || [])]);
  const tags = detectTags(text);
  if (answers?.tags) {
    if (Array.isArray(answers.tags)) {
      for (const t of answers.tags) tags.add(t);
    } else if (typeof answers.tags === 'object') {
      for (const [key, value] of Object.entries(answers.tags)) {
        if (value) tags.add(key);
      }
    }
  }
  // Tín hiệu âm: những gì user phủ định/chán/ghét. Tín hiệu dương cùng khái niệm sẽ thắng và loại khỏi tập âm.
  const negText = buildNegativeAnswerText(answers);
  const negSkills = new Set(detectAliasesInText(negText, SKILL_ALIAS_MAP));
  for (const skill of skills) negSkills.delete(skill);
  const negInterests = new Set(detectAliasesInText(negText, INTEREST_ALIAS_MAP));
  for (const interest of interests) negInterests.delete(interest);
  const negTags = detectTags(negText);
  for (const tag of tags) negTags.delete(tag);
  return { skills, interests, tags, text, negText, negSkills: Array.from(negSkills), negInterests: Array.from(negInterests), negTags };
}

const AFFIRMATION_TOKENS = new Set(['co', 'thich', 'muon', 'yeu', 'dung', 'ruoi', 'gioi', 'chac', 'yes', 'ok', 'u', 'um']);

function normalizedTokens(normalized) {
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

function isNegatedClause(normalizedClause) {
  if (!normalizedClause) return false;
  const tokens = normalizedTokens(normalizedClause);
  if (!tokens.length) return false;
  if (tokens[0] === 'no' && tokens.length <= 6) return true;
  const tokenSet = new Set(tokens);
  if (tokenSet.has('khong') || tokenSet.has('chang') || tokenSet.has('chan') || tokenSet.has('ghet') || tokenSet.has('ngan') || tokenSet.has('never') || tokenSet.has('hate') || tokenSet.has('dislike')) return true;
  // "chua" chỉ là phủ định khi đứng đầu câu hoặc đi kèm động từ kiểu "chưa biết/chưa thích...";
  // tránh hiểu nhầm "chữa bệnh" (chua benh) thành phủ định.
  const CHUA_NEGATION_NEXT = new Set(['biet', 'ro', 'co', 'thich', 'muon', 'gap', 'di', 'lam', 'xong', 'quen', 'tung', 'dinh']);
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i] === 'chua' && (i === 0 || CHUA_NEGATION_NEXT.has(tokens[i + 1]))) return true;
    if (tokens[i] === 'do' && tokens[i + 1] === 'not') return true;
  }
  return false;
}

const SMALLTALK_PHRASES = [
  'xin chao', 'chao cac ban', 'chao ban', 'chao mung ban', 'chao mung',
  'good morning', 'good afternoon', 'good evening', 'cam on ban', 'cam on', 'thank you', 'thanks',
  'tam biet ban', 'tam biet', 'goodbye', 'bye bye', 'bye'
];

const BOT_DIRECTED_PATTERNS = [
  /\b(ban|may|chatbot|bot|cau) ten( la gi| gi|cua ban| cua may| la)?\b/,
  /\bten cua (ban|may)\b/,
  /\b(ban|may) bao nhieu tuoi\b/,
  /\b(ban|may) la ai\b/,
  /\b(ban|may) lam nghe gi\b/,
  /\bwho are you\b/,
  /\byour name\b/,
  /\bhow old are you\b/
];

const SELF_INTRO_PATTERNS = [
  /\b(toi|minh|em) ten la [a-z]+\b/,
  /\bten (toi|minh|em) la [a-z]+\b/,
  /\bmy name is [a-z]+\b/
];

const UNCERTAINTY_PHRASES = [
  'chua biet', 'khong biet', 'chua ro', 'khong ro', 'chua chac', 'khong chac',
  'chua co dinh huong', 'van chua biet', 'khong co y dinh'
];

const FILLER_ONLY_TOKENS = new Set([
  'xin', 'chao', 'ban', 'cac', 'hello', 'hi', 'hey', 'alo', 'minh', 'toi', 'em', 'la', 'gi', 'ten', 'cua',
  'may', 'cau', 'rat', 'nhieu', 'a', 'nha', 'roi', 'vang', 'da', 'u', 'um', 'ok', 'co', 'the', 'nay', 'kia',
  'do', 'mai', 'gio', 'bye', 'tam', 'biet', 'cam', 'on', 'thank', 'you', 'thanks', 'good', 'morning',
  'afternoon', 'evening', 'please', 'lai', 'nua', 'nha', 'oi', 'troi'
]);

function stripSmalltalkPhrases(normalized) {
  let cleaned = normalized;
  for (const phrase of SMALLTALK_PHRASES) {
    cleaned = cleaned.replace(new RegExp(`(^|\\s)${phrase}(?=\\s|$)`, 'g'), ' ');
  }
  return cleaned.replace(/\s+/g, ' ').trim();
}

function positiveClausesOf(text) {
  const rawClauses = String(text || '')
    .split(/[,;\n]+|\s+nhưng\s+|\s+nhung\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const kept = [];
  for (const clause of rawClauses) {
    const normalizedClause = normalizeText(clause);
    if (!normalizedClause || isNegatedClause(normalizedClause)) continue;

    const cleaned = stripSmalltalkPhrases(normalizedClause);
    if (!cleaned) continue;

    const hasSignal = detectAliasesInText(cleaned, SKILL_ALIAS_MAP).length > 0
      || detectAliasesInText(cleaned, INTEREST_ALIAS_MAP).length > 0
      || detectTags(cleaned).size > 0;
    const isBotDirected = BOT_DIRECTED_PATTERNS.some((re) => re.test(cleaned));
    const isSelfIntro = SELF_INTRO_PATTERNS.some((re) => re.test(cleaned));
    const isUncertain = UNCERTAINTY_PHRASES.some((p) => containsPhrase(cleaned, p));
    if ((isBotDirected || isSelfIntro || isUncertain) && !hasSignal) continue;

    const tokens = normalizedTokens(cleaned);
    if (tokens.length === 0) continue;
    const substantiveTokens = tokens.filter((t) => !FILLER_ONLY_TOKENS.has(t));
    // Clause chỉ gồm từ chào hỏi/filler thì bỏ qua, trừ câu khẳng định ngắn ("có", "ok")
    // để cơ chế cộng câu hỏi gốc cho câu trả lời ngắn vẫn hoạt động.
    if (substantiveTokens.length === 0 && !tokens.some((t) => AFFIRMATION_TOKENS.has(t))) continue;

    kept.push(cleaned);
  }
  return kept;
}

function negativeClausesOf(text) {
  const rawClauses = String(text || '')
    .split(/[,;\n]+|\s+nhưng\s+|\s+nhung\s+/i)
    .map((s) => s.trim())
    .filter(Boolean);
  const kept = [];
  for (const clause of rawClauses) {
    const normalizedClause = normalizeText(clause);
    if (!normalizedClause || !isNegatedClause(normalizedClause)) continue;
    const cleaned = stripSmalltalkPhrases(normalizedClause);
    if (cleaned) kept.push(cleaned);
  }
  return kept;
}

function buildNegativeAnswerText(answers) {
  if (!answers) return '';
  if (typeof answers === 'string') return negativeClausesOf(answers).join(' ');
  const parts = [];
  if (answers.message) parts.push(...negativeClausesOf(answers.message));
  if (answers.answersText) parts.push(...negativeClausesOf(answers.answersText));
  if (Array.isArray(answers.answers)) {
    for (const item of answers.answers) {
      if (!item) continue;
      const answerText = item.a || item.answer || '';
      const questionText = item.q || item.question || '';
      const before = parts.length;
      parts.push(...negativeClausesOf(answerText));
      // Câu trả lời ngắn mang tính phủ định ("Không", "Chán lắm") cho câu hỏi của AI:
      // ngữ cảnh phủ định nằm ở câu hỏi, nên đưa câu hỏi vào văn bản âm.
      const normalizedAnswer = normalizeText(answerText);
      const answerTokens = normalizedTokens(normalizedAnswer);
      const isShortNegative = answerTokens.length > 0
        && answerTokens.length <= 6
        && isNegatedClause(normalizedAnswer);
      if (isShortNegative && questionText && parts.length > before) {
        parts.push(normalizeText(questionText));
      }
    }
  }
  return parts.join(' ');
}

function buildAnswerText(answers) {
  if (!answers) return '';
  if (typeof answers === 'string') return positiveClausesOf(answers).join(' ');
  const parts = [];
  if (answers.message) parts.push(...positiveClausesOf(answers.message));
  if (answers.answersText) parts.push(...positiveClausesOf(answers.answersText));
  if (Array.isArray(answers.answers)) {
    for (const item of answers.answers) {
      if (!item) continue;
      const answerText = item.a || item.answer || '';
      const questionText = item.q || item.question || '';
      const before = parts.length;
      parts.push(...positiveClausesOf(answerText));
      const normalizedAnswer = normalizeText(answerText);
      const answerTokens = normalizedTokens(normalizedAnswer);
      const isShortAffirmative = answerTokens.length > 0
        && answerTokens.length <= 6
        && !isNegatedClause(normalizedAnswer)
        && answerTokens.some((t) => AFFIRMATION_TOKENS.has(t));
      if (isShortAffirmative && questionText && parts.length > before) {
        parts.push(questionText);
      }
    }
  }
  return parts.join(' ');
}

const phraseRegexCache = new Map();

function containsPhrase(normalizedText, phrase) {
  if (!normalizedText || !phrase) return false;
  let regex = phraseRegexCache.get(phrase);
  if (!regex) {
    const escaped = String(phrase).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    regex = new RegExp(`(^|[^a-z0-9_])${escaped}([^a-z0-9_]|$)`);
    phraseRegexCache.set(phrase, regex);
  }
  return regex.test(normalizedText);
}

function detectAliasesInText(text, aliasMap) {
  const normalized = normalizeText(text);
  if (!normalized) return [];
  const found = new Set();
  for (const [alias, canonical] of Object.entries(aliasMap)) {
    if (alias && containsPhrase(normalized, alias)) found.add(canonical);
  }
  return Array.from(found);
}

function uniqueArray(list) {
  return Array.from(new Set(list.filter(Boolean)));
}

const TAG_KEYWORDS = {
  tech: ['cong nghe', 'it', 'lap trinh', 'coding', 'tin hoc', 'phan mem', 'data', 'ai', 'ml', 'cloud', 'devops', 'an ninh mang', 'cyber'],
  design: ['thiet ke', 'design', 'ui', 'ux', 'do hoa', 'sang tao'],
  business: ['kinh doanh', 'marketing', 'sales', 'ban hang', 'quan tri', 'tai chinh', 'ke toan', 'finance'],
  health: ['y te', 'suc khoe', 'dieu duong', 'duoc', 'benh vien'],
  education: ['giao duc', 'day hoc', 'su pham', 'teacher', 'giang day'],
  engineering: ['co khi', 'ky su', 'dien', 'dien tu', 'xay dung', 'kien truc', 'tu dong hoa', 'ban dan', 'bán dẫn', 'vi mach', 'vi mạch', 'chip', 'mach dien', 'dien tu'],
  media: ['noi dung', 'content', 'truyen thong', 'bao chi', 'media', 'video', 'film', 'am nhac'],
  law: ['phap ly', 'luat', 'legal'],
  agriculture: ['nong nghiep', 'chan nuoi', 'trong trot', 'agri'],
  energy: ['nang luong', 'energy', 'renewable', 'solar', 'wind', 'power'],
  logistics: ['logistics', 'supply chain', 'kho van', 'transport', 'kho bai'],
  construction: ['construction', 'xay dung', 'ha tang', 'cong trinh'],
  science: ['nghien cuu', 'science', 'research', 'lab', 'hoa hoc', 'vat ly', 'sinh hoc'],
  research: ['research', 'nghien cuu', 'hoc thuat', 'phong thi nghiem']
};

const CATEGORY_TAG_BOOST = {
  Technology: ['tech'],
  Design: ['design'],
  Business: ['business'],
  Marketing: ['business', 'media'],
  Finance: ['business'],
  Education: ['education'],
  Healthcare: ['health'],
  Engineering: ['engineering'],
  Media: ['media'],
  Legal: ['law'],
  Agriculture: ['agriculture'],
  Energy: ['energy'],
  Logistics: ['logistics'],
  Construction: ['construction'],
  Science: ['science'],
  Research: ['research']
};

function detectTags(text) {
  const normalized = normalizeText(text);
  const tags = new Set();
  if (!normalized) return tags;
  for (const [tag, keys] of Object.entries(TAG_KEYWORDS)) {
    if (keys.some((k) => containsPhrase(normalized, normalizeText(k)))) tags.add(tag);
  }
  return tags;
}

function tagBoost(category, tags) {
  if (!category || !tags || tags.size === 0) return 0;
  const keys = CATEGORY_TAG_BOOST[category] || [];
  if (!keys.length) return 0;
  let boost = 0;
  for (const k of keys) {
    if (tags.has(k)) boost += 10;
  }
  return boost;
}

function boostRecommendations(recs) {
  if (!Array.isArray(recs) || recs.length === 0) return recs;
  const byName = new Map();
  for (const r of recs) {
    const name = String(r.career_name || '').trim();
    if (!name) continue;
    const score = Number(r.match_score || 0);
    const existing = byName.get(name);
    if (!existing || score > existing.match_score) {
      byName.set(name, { ...r, career_name: name, match_score: score });
    }
  }
  const unique = Array.from(byName.values()).filter((r) => Number(r.match_score || 0) > 0);
  // Không có tín hiệu nghề nghiệp thực sự thì trả rỗng, tuyệt đối không bịa điểm mặc định.
  if (unique.length === 0) return [];
  const scaled = unique.map((r) => ({
    ...r,
    confidence: Number(r.match_score || 0) >= 70 ? 'high' : Number(r.match_score || 0) >= 50 ? 'medium' : 'low'
  })).sort((a, b) => b.match_score - a.match_score);

  for (let i = 1; i < scaled.length; i += 1) {
    if (scaled[i].match_score >= scaled[i - 1].match_score) {
      scaled[i].match_score = Math.max(0, scaled[i - 1].match_score - 0.4);
    }
  }
  return scaled;
}

/**
 * Tính toán frequency boost dựa trên mention_frequency
 * Careers được mention nhiều sẽ nhận thêm điểm nhỏ (bias nhẹ)
 * @param {number} frequency - mention_frequency từ 0.0 đến 1.0
 * @returns {number} boost score (0-5)
 */
function calculateFrequencyBoost(frequency) {
  if (!frequency || frequency <= 0) return 0;
  // Linear scale: frequency 0.1 = +1 point, max +5 points
  return Math.min(5, frequency * 50);
}

module.exports = { matchCareer, matchCareerAsync, scoreAllCareers, scoreAllCareersAsync, generateReasons, calculateFrequencyBoost };
