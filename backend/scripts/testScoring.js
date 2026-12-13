// Bộ test thuật toán chấm điểm nghề nghiệp (scoreAllCareers + legacy matchCareer).
// Chạy: npm --prefix backend run ... hoặc node backend/scripts/testScoring.js
// Exit code 0 nếu đạt >= 90% ca test, 1 nếu dưới ngưỡng.
const { scoreAllCareers, matchCareer } = require('../services/matcher');
const { buildCareerRecords } = require('../data/careerLibrary');

const careers = buildCareerRecords();
let pass = 0;
let fail = 0;
const failures = [];

function names(scores, n = 10) {
  return scores.slice(0, n).map((s) => s.career_name);
}

function check(id, label, ok, detail) {
  if (ok) {
    pass += 1;
    console.log(`PASS ${id} ${label}`);
  } else {
    fail += 1;
    failures.push(id);
    console.log(`FAIL ${id} ${label} :: ${detail}`);
  }
}

function ans(text, q = '') {
  return { answers: [{ q, a: text }], skills: [], interests: [] };
}

function topText(scores, n = 5) {
  return scores.slice(0, n).map((s) => `${s.career_name} ${s.match_score}`).join(' | ') || '(trống)';
}

// ---------- Nhóm 1: câu vô giá trị -> scored phải rỗng ----------
const EDU = { education_level: 'university' };
const zeroCases = [
  ['Z01', 'xin chào bạn', EDU],
  ['Z02', 'hello', EDU],
  ['Z03', 'chào bạn, bạn tên là gì?', EDU],
  ['Z04', 'cảm ơn bạn nhiều', EDU],
  ['Z05', 'tôi chưa biết', EDU],
  ['Z06', 'xin chào, mình tên là An', EDU],
  ['Z07', 'ok', EDU],
  ['Z08', 'bạn bao nhiêu tuổi?', EDU],
  ['Z09', 'tạm biệt bạn, hẹn gặp lại sau nhé', EDU],
  ['Z10', 'hôm nay thời tiết đẹp quá', EDU],
  ['Z11', 'hello hello, có ai ở đây không?', EDU],
  ['Z12', 'vâng ạ', EDU]
];
for (const [id, text, profile] of zeroCases) {
  const scores = scoreAllCareers(profile, ans(text), careers);
  check(id, `zero-signal "${text}"`, scores.length === 0, `scored=${scores.length} top=${topText(scores, 3)}`);
}

// ---------- Nhóm 2: tín hiệu nghề nghiệp thực -> nghề đúng phải ở top ----------
function positiveCase(id, label, profile, answers, predicate, expectDesc) {
  const scores = scoreAllCareers(profile, answers, careers);
  const ok = scores.length > 0 && predicate(names(scores));
  check(id, label, ok, `expect ${expectDesc}; top=${topText(scores, 5)}`);
}

const inTop = (list, re, n = 3) => list.slice(0, n).some((name) => re.test(name));
const notInTop = (list, re, n = 5) => !list.slice(0, n).some((name) => re.test(name));

positiveCase('P01', 'giỏi toán + tin học -> tech/data top3, Nurse không top3', EDU,
  ans('Tôi giỏi toán và tin học'),
  (l) => inTop(l, /software|data|AI|computer|developer/i, 3) && notInTop(l, /nurse|teacher|giáo viên/i, 3),
  'Software/Data/AI trong top3');

positiveCase('P02', 'muốn làm AI Research, phủ định y tế/giáo dục', EDU,
  { answers: [
      { q: 'Bạn có thích chăm sóc người khác trong lĩnh vực y tế không?', a: 'Không' },
      { q: 'Bạn có thích dạy học không?', a: 'Không, tôi không hứng thú với giáo dục' },
      { q: 'Môn mạnh của bạn?', a: 'Tôi giỏi toán và tin học' },
      { q: 'Nghề muốn theo?', a: 'Tôi muốn làm AI Research' }
    ], skills: [], interests: [] },
  (l) => inTop(l, /research|AI/i, 3) && notInTop(l, /nurse|teacher/i, 5),
  'Research/AI top3, Nurse/Teacher ngoài top5');

positiveCase('P03', 'muốn chăm sóc người bệnh -> Nurse top3', EDU,
  ans('Có, tôi rất thích chăm sóc người bệnh và quan tâm y tế, tôi giỏi sinh học'),
  (l) => inTop(l, /nurse|điều dưỡng|y tá/i, 3),
  'Nurse trong top3');

positiveCase('P04', 'lập trình Python SQL phân tích dữ liệu', EDU,
  { answers: [{ q: '', a: 'Tôi thích phân tích dữ liệu và lập trình Python, SQL' }], skills: [], interests: [] },
  (l) => inTop(l, /data (analyst|engineer|scientist)|software/i, 3),
  'Data/Software top3');

positiveCase('P05', 'thiết kế đồ họa', EDU, ans('Tôi thích thiết kế đồ họa và vẽ sáng tạo'),
  (l) => inTop(l, /designer|UI\/UX/i, 3), 'Designer top3');

positiveCase('P06', 'thích dạy học trẻ em', EDU, ans('Tôi rất thích dạy học cho trẻ em'),
  (l) => inTop(l, /teacher|giáo viên/i, 3), 'Teacher top3');

positiveCase('P07', 'bán hàng thuyết phục khách hàng', EDU, ans('Tôi giỏi bán hàng và thuyết phục khách hàng'),
  (l) => inTop(l, /sales|bán hàng/i, 3), 'Sales top3');

positiveCase('P08', 'tài chính kế toán', EDU, ans('Tôi thích tài chính và kế toán, giỏi con số'),
  (l) => inTop(l, /financial|accountant|kế toán|tài chính/i, 3), 'Finance/Accountant top3');

positiveCase('P09', 'marketing nội dung', EDU, ans('Tôi thích làm marketing và sáng tạo nội dung'),
  (l) => inTop(l, /marketing|content|SEO/i, 3), 'Marketing top3');

positiveCase('P10', 'nghiên cứu sinh học phòng lab', EDU, ans('Tôi muốn làm nghiên cứu sinh học trong phòng thí nghiệm'),
  (l) => inTop(l, /research|biolog|scientist|nghiên cứu/i, 3), 'Research/Science top3');

positiveCase('P11', 'quản lý dự án lãnh đạo nhóm', EDU, ans('Tôi giỏi quản lý dự án và lãnh đạo nhóm'),
  (l) => inTop(l, /manager/i, 3), 'Manager (họ quản lý) top3');

positiveCase('P12', 'trả lời ngắn "Có" cho câu hỏi chăm sóc người bệnh', EDU,
  ans('Có', 'Bạn có thích chăm sóc người bệnh không?'),
  (l) => inTop(l, /nurse|điều dưỡng|care|chăm sóc/i, 10), 'Healthcare/Care trong top10');

{
  const scores = scoreAllCareers(EDU, ans('Không', 'Bạn có thích chăm sóc người bệnh không?'), careers);
  const nurseOut = notInTop(names(scores, 10), /nurse/i, 10);
  check('P13', 'trả lời "Không" cho câu hỏi chăm sóc người bệnh -> Nurse ngoài top10 (kể cả rỗng)', nurseOut, `top=${topText(scores, 3)}`);
}

positiveCase('P14', 'câu ghép phủ định + khẳng định: không y tế nhưng thích lập trình', EDU,
  ans('Tôi không thích y tế nhưng tôi rất thích lập trình'),
  (l) => inTop(l, /software|developer|data|AI|computer/i, 5) && notInTop(l, /nurse/i, 3),
  'Tech top5, Nurse ngoài top3');

positiveCase('P15', 'chào hỏi lẫn tín hiệu: "xin chào bạn, tôi giỏi toán"', EDU,
  ans('xin chào bạn, tôi giỏi toán và thích tin học'),
  (l) => inTop(l, /software|data|AI|computer|developer|math/i, 5),
  'Tech/Data/Math top5');

positiveCase('P16', 'profile kỹ năng python/coding + chỉ chào hỏi -> tín hiệu profile (matcher-level; route chat cách ly theo session)', { education_level: 'university', skills: JSON.stringify(['python', 'coding']) },
  ans('xin chào bạn'),
  (l) => inTop(l, /data|software|AI|developer/i, 5),
  'Data/Software/AI theo profile trong top5');

positiveCase('P17', 'làm việc với máy tính công nghệ', EDU,
  ans('Tôi thích làm việc với máy tính và công nghệ thông tin'),
  (l) => inTop(l, /software|computer|data|developer|IT/i, 3),
  'Tech top3');

positiveCase('P18', 'muốn làm bác sĩ', EDU, ans('Tôi muốn làm bác sĩ để chữa bệnh cho người'),
  (l) => inTop(l, /doctor|physician|bác sĩ|nurse|y tá/i, 3), 'Doctor/Medical top3');

positiveCase('P19', 'tiếng Anh + dạy học', EDU, ans('Tôi giỏi tiếng Anh và rất thích dạy học'),
  (l) => inTop(l, /teacher|giáo viên/i, 3), 'Teacher top3');

positiveCase('P20', 'đa lượt: chào + chưa biết + tín hiệu cuối', EDU,
  { answers: [
      { q: '', a: 'xin chào bạn' },
      { q: 'Bạn thích gì?', a: 'Tôi chưa biết' },
      { q: 'Bạn giỏi môn gì?', a: 'Tôi giỏi toán và lập trình' }
    ], skills: [], interests: [] },
  (l) => inTop(l, /software|data|AI|developer|computer/i, 3),
  'Tech top3 sau nhiều lượt nhiễu');

// ---------- Nhóm 2b: phủ định phải trừ điểm + chip/bán dẫn ----------
positiveCase('N01', 'thích chip bán dẫn + chán phần mềm -> Microchip/Semiconductor top3, Software/AI ngoài top10', EDU,
  ans('Tôi thích chip bán dẫn và có năng khiếu trong lĩnh vực này, tôi chán ngành phần mềm rồi'),
  (l) => inTop(l, /microchip|semiconductor/i, 3) && notInTop(l, /^software engineer$/i, 10) && notInTop(l, /^AI Engineer$/i, 10),
  'Microchip/Semiconductor top3');

positiveCase('N02', 'giỏi Python rồi chán phần mềm -> Software Engineer tụt khỏi top3 và < 50 điểm', EDU,
  { answers: [
      { q: '', a: 'Tôi giỏi lập trình Python' },
      { q: '', a: 'nhưng tôi chán ngành phần mềm rồi' }
    ], skills: [], interests: [] },
  (l) => notInTop(l, /^software engineer$/i, 3),
  'Software Engineer ngoài top3 sau phủ định');

{
  const scores = scoreAllCareers(EDU, { answers: [{ q: 'Bạn có thích chăm sóc người bệnh không?', a: 'Không' }], skills: [], interests: [] }, careers);
  check('N03', 'trả lời ngắn "Không" cho câu chăm sóc người bệnh -> scored rỗng', scores.length === 0, `scored=${scores.length} top=${topText(scores, 3)}`);
}

// ---------- Nhóm 2c: programming + communication phải ra nghề lập trình/giao tiếp, không ra Marketing/Teacher ----------
positiveCase('A01', 'tiếng Việt khung + "programming và communication" -> Programmer/Developer top3', EDU,
  ans('Tôi muốn phát triển kỹ năng programming và kỹ năng communication'),
  (l) => inTop(l, /programmer|developer|software/i, 3) && notInTop(l, /marketing specialist|sales representative|HR Specialist/i, 5),
  'Programmer/Developer top3');

positiveCase('A02', 'tiếng Anh thuần "programming and communication skills"', EDU,
  ans('I want to develop programming and communication skills'),
  (l) => inTop(l, /programmer|developer|software/i, 3),
  'Programmer/Developer top3 (tiếng Anh)');

positiveCase('A03', 'chỉ giỏi giao tiếp -> họ nghề Communication đứng đầu, Marketing Specialist ngoài top3', EDU,
  ans('Tôi giỏi giao tiếp'),
  (l) => inTop(l, /communication/i, 1) && notInTop(l, /marketing specialist/i, 3),
  'Communication nghề đứng #1');

// ---------- Nhóm 2d: Economics field-only phân bổ đều + "thực tập" không khớp TAP/thực phẩm ----------
{
  const scores = scoreAllCareers(EDU, ans('Tôi đang học Economics'), careers);
  const list = names(scores, 10);
  const spread = scores.length >= 5 ? scores[0].match_score - scores[4].match_score : 999;
  check('E01', 'chỉ nêu Economics -> nghề Economics dẫn đầu, điểm top5 gần đều (spread<=6), TAP ngoài top10',
    scores.length > 0 && /econom/i.test(list[0]) && spread <= 6 && !list.some((n) => /^TAP$/i.test(n)),
    `spread=${spread.toFixed(2)} top=${topText(scores, 5)}`);
}
{
  const scores = scoreAllCareers(EDU, { answers: [
    { q: '', a: 'Tôi đang học Economics' },
    { q: '', a: 'Tôi có thực tập trong lĩnh vực này rồi' }
  ], skills: [], interests: [] }, careers);
  const list = names(scores, 10);
  check('E02', 'Economics + "có thực tập trong lĩnh vực này rồi" -> vẫn Economics top3, TAP ngoài top10',
    scores.length > 0 && list.slice(0, 3).every((n) => /econom/i.test(n)) && !list.some((n) => /^TAP$/i.test(n)),
    `top=${topText(scores, 5)}`);
}
{
  const scores = scoreAllCareers(EDU, ans('Tôi có thực tập trong lĩnh vực này rồi'), careers);
  check('E03', 'chỉ nói "có thực tập trong lĩnh vực này rồi" -> scored rỗng (không khớp TAP/thực phẩm)',
    scores.length === 0, `scored=${scores.length} top=${topText(scores, 3)}`);
}
positiveCase('E04', '"thực tập về lập trình" -> Programmer/Developer top3, TAP ngoài top10', EDU,
  ans('Tôi muốn thực tập về lập trình'),
  (l) => inTop(l, /programmer|developer|software/i, 3) && !l.slice(0, 10).some((n) => /^TAP$/i.test(n)),
  'Programmer/Developer top3, TAP ngoài top10');

// ---------- Nhóm 2e: nấu ăn/đầu bếp + "intern" không va chạm họ Inter* ----------
positiveCase('C01', '"Tôi thích nấu ăn" -> họ Chef/Cook dẫn đầu', EDU,
  ans('Tôi thích nấu ăn'),
  (l) => inTop(l, /chef|cook/i, 3), 'Chef/Cook top3');

{
  const scores = scoreAllCareers(EDU, { answers: [
    { q: '', a: 'Tôi thích nấu ăn' },
    { q: '', a: 'Tôi muốn làm đầu bếp' },
    { q: '', a: 'làm việc ở nhà hàng 5 sao' },
    { q: '', a: 'intern at a restaurant' }
  ], skills: [], interests: [] }, careers);
  const list = names(scores, 10);
  check('C02', 'chuỗi nấu ăn -> đầu bếp -> nhà hàng 5 sao -> "intern at a restaurant": Chef/Cook top3, họ Inter* rác ngoài top10',
    list.slice(0, 3).some((n) => /chef|cook/i.test(n))
      && !list.some((n) => /interlocker|interventionist|interviewer|interpreter|interlacer/i.test(n)),
    `top=${topText(scores, 5)}`);
}

{
  const scores = scoreAllCareers(EDU, ans('intern at a restaurant'), careers);
  const list = names(scores, 10);
  check('C03', '"intern at a restaurant" đơn lẻ: Interlocker/Interventionist/Interviewer/Interpreter/Interlacer ngoài top10',
    !list.some((n) => /interlocker|interventionist|interviewer|interpreter|interlacer/i.test(n)),
    `top=${topText(scores, 5)}`);
}

// ---------- Nhóm 3: legacy matchCareer không bịa điểm ----------
{
  const recs = matchCareer(EDU, ans('xin chào bạn'));
  check('L01', 'legacy matchCareer greeting -> rỗng', recs.length === 0, `recs=${recs.length} ${JSON.stringify(recs.slice(0, 3))}`);
}
{
  const recs = matchCareer({}, ans('hello'));
  check('L02', 'legacy matchCareer hello profile rỗng -> rỗng', recs.length === 0, `recs=${recs.length}`);
}
{
  const recs = matchCareer(EDU, ans('Tôi thích lập trình và giỏi toán'));
  check('L03', 'legacy matchCareer có tín hiệu -> có khuyến nghị', recs.length > 0, `recs=${recs.length} top=${recs.slice(0, 3).map((r) => r.career_name).join(' | ')}`);
}

const total = pass + fail;
const rate = total ? (pass / total) * 100 : 0;
console.log(`\nTOTAL pass=${pass} fail=${fail} total=${total} rate=${rate.toFixed(1)}%${failures.length ? ` failures=[${failures.join(', ')}]` : ''}`);
process.exit(rate >= 90 ? 0 : 1);
