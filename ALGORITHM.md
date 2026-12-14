# 🧮 Thuật Toán Cốt Lõi — Career Guidance Chatbot (CGC)

> Tài liệu kỹ thuật mô tả toàn bộ thuật toán vận hành hệ thống: cách trích xuất tín hiệu từ hội thoại,
> cách tính điểm và “xác suất” nghề nghiệp cho từng nghề trong danh mục 52.680 nghề, cơ chế trả lời
> câu hỏi ngược, hệ thống gợi ý, nhận diện ngôn ngữ từng tin nhắn và pipeline dịch thuật.
> Mọi hằng số trong tài liệu đều khớp với code hiện tại (`backend/services/matcher.js`,
> `backend/services/llmScorer.js`, `backend/routes/chat.js`, `backend/services/languageDetector.js`,
> `backend/routes/translate.js`, `frontend/src/translation.js`).

---

## 1. Tổng quan kiến trúc tính điểm

```mermaid
flowchart TD
    A["👤 Tin nhắn người dùng"] --> B["Phân loại intent của lượt<br/>answer / question / both"]
    B --> C{"Intent?"}
    C -- "Câu hỏi gửi AI" --> D["Không ghi vào answers tính điểm<br/>Gọi LLM tư vấn (consultation/agent)"]
    C -- "Trả lời / phát biểu" --> E["Ghi answer thô vào session state"]
    E --> F["Trích xuất tín hiệu của SESSION hiện tại<br/>kỹ năng · sở thích · tag · bằng chứng âm"]
    F --> G["Chấm điểm toàn bộ 52.680 nghề<br/>skill + name + description + boost − penalty"]
    G --> H{"Cổng bằng chứng<br/>score ≥ 12 VÀ hasEvidence"}
    H -- "Không" --> X["Loại khỏi kết quả"]
    H -- "Có" --> I["Nén điểm &gt;85 · sắp xếp · softmax top-10"]
    I --> J["Tập hiển thị động<br/>score ≥ max(20, 0.7 × topScore)"]
    D --> K["Trả lời bằng ngôn ngữ của tin nhắn<br/>+ chips gợi ý hỗn hợp"]
    J --> K
```

Nguyên tắc thiết kế xuyên suốt:

1. **Không có bằng chứng thì không có khuyến nghị** — nghề chỉ xuất hiện khi có tín hiệu thật (khớp kỹ năng/sở thích/tên/mô tả), không bao giờ bịa điểm.
2. **Cách ly theo session** — điểm chỉ tính từ các câu trả lời trong chính conversation hiện tại; profile các session trước không được dùng.
3. **Bằng chứng âm đối xứng bằng chứng dương** — thứ user phủ định/chán/ghét bị trừ điểm tường minh, không chỉ bị bỏ qua.
4. **Mọi điểm đều suy ra được từ công thức** — không có ML huấn luyện; toàn bộ trọng số là hằng số có thể kiểm chứng và tái lặp (deterministic).

---

## 2. Dữ liệu nghề nghiệp (catalog)

| Hạng mục | Giá trị |
| --- | --- |
| Số nghề trong catalog (`careers`) | **52.680** |
| Số bản ghi việc làm (`jobs`) | 52.680 |
| Nguồn | Dataset nghề nghiệp sinh tự động theo mẫu O\*NET (tên nghề, nhóm nghề, mô tả, tần suất nhắc) |
| Trường dùng để chấm điểm | `name`, `category`, `description`, `required_skills`, `mention_frequency` |
| Chuẩn hóa kỹ năng yêu cầu | **Ưu tiên kỹ năng suy ra từ tên nghề** (`inferRequiredSkills`); chỉ khi không suy được mới dùng `required_skills` lưu trong DB |

### 2.1 Suy diễn kỹ năng yêu cầu từ tên nghề (`inferRequiredSkills`)

Tên nghề chứa từ khóa → gán bộ kỹ năng chuẩn O\*NET-style. Ví dụ (rút từ `CAREER_SKILL_RULES` trong `careerLibrary.js`):

| Mẫu tên nghề | Kỹ năng yêu cầu suy ra |
| --- | --- |
| `biolog…` | biology, research, lab |
| `chemist` | lab, research, analysis |
| `physicist` (kể cả trong `astrophysicist`, `geophysicist`) | physics, research, math |
| `chef`, `cook`, `culinary`, `đầu bếp` | cooking, hands_on, service |
| `data …` | sql, python, statistics |
| `software`, `developer`, `programmer` | coding, problem_solving |
| `teacher`, `instructor`, `professor` | teaching, communication |
| `nurse`, `physician`, `doctor` | healthcare, care |
| `analyst` | analysis, sql |

Lý do: nếu dùng kỹ năng mẫu lưu trong DB, nhiều nghề cùng nhóm (vd cả nhóm Science) có
`required_skills` giống hệt nhau → điểm bị san phẳng và mất khả năng phân biệt.
Nhóm hiệu lực cũng được hiệu chỉnh: nghề có kỹ năng suy ra chứa `biology` được xếp vào
nhóm `Science` khi tính điểm (catalog gốc xếp `Biologist` vào nhóm `Data`).

---

## 3. Trích xuất tín hiệu từ hội thoại

Tín hiệu chỉ lấy từ **các answer của session hiện tại** (`state.answers` + `state.refinementAnswers`
+ kỹ năng/sở thích hệ thống thu thập trong session), gộp thành một khối text (`signals.text`).

### 3.1 Kỹ năng (skills)

Nhận diện theo **từ điển alias** trên text đã chuẩn hóa (bỏ dấu, thường hóa). Một số cặp tiêu biểu:

| Tín hiệu trong text | Kỹ năng chuẩn |
| --- | --- |
| lập trình, coding, programming, code | `coding` |
| giao tiếp, communication | `communication` |
| nấu ăn, đầu bếp, chef, cook, ẩm thực | `cooking` |
| nghiên cứu, research | `research` |
| thống kê, dữ liệu, data | `analysis` / `sql` / `statistics` (theo alias cụ thể) |
| thí nghiệm, phòng lab | `lab` |
| sinh học, biology | `biology` |
| chăm sóc khách hàng, dịch vụ | `service` |

Ngoài alias, hệ thống cũng khớp trực tiếp tên kỹ năng trong catalog (known skills) dưới dạng cụm từ.

### 3.2 Sở thích (interests), tag chủ đề

- **Interests**: từ điển alias (`kinh tế → finance`, `y tế → healthcare`, `sáng tạo → design`, …) và trọng số theo tên nghề chuẩn (`INTEREST_WEIGHTS`), kèm boost theo nhóm nghề (`INTEREST_CATEGORY_BOOST`).
- **Tags**: từ khóa chủ đề (`research`, `sinh học`, `finance`, `hóa học`, …) → kích hoạt tag-boost theo nhóm nghề (`CATEGORY_TAG_BOOST`), ví dụ nhóm `Science` ăn `science` khi text có “nghiên cứu/sinh học/lab”.

### 3.3 Token tên nghề, mô tả, IDF

- Text được token hóa sau khi chuẩn hóa (bỏ dấu, lowercase, và map tường minh `đ → d` vì NFD không phân rã `đ` — thiếu bước này “đang” thành “ang”, “được” thành “uoc”, làm hỏng mọi pattern viết tay kiểu `dang/duoc khong/dau bep`) và loại **stopword** (danh sách gồm tiếng Việt — `va, cua, la, trong, voi, cho, mot, nhung, duoc, se, co, khong, …` — và tiếng Anh — `and, of, the, for, with, your, you, …`).
- **Độ dài tối thiểu**: token tên nghề ≥ 2 ký tự (nhưng token ≤ 3 ký tự chỉ tính điểm khi là **acronym thật**: thuộc whitelist `ai, ml, ui, ux, it, hr, qa, qc, seo, pr, ceo, ar, vr, iot, nlp, api` hoặc user viết hoa nguyên từ); token mô tả khi tính chồng lấp ≥ 3 ký tự lúc lập chỉ mục và ≥ 4 ký tự (hoặc acronym) lúc tính điểm.
- **IDF** của token tên/mô tả:

$$
idf(t) = \ln\!\left(1 + \frac{N}{1 + df(t)}\right), \qquad N = 52.680
$$

Token càng hiếm trong catalog → IDF càng lớn → đóng góp càng cao. Đây là cơ chế khiến `microchip` (hiếm) nặng hơn `engineer` (xuất hiện ở hàng nghìn nghề).

- **Độ đặc hiệu kỹ năng (specificity)**:

$$
spec(s) = 1 - \frac{df(s)}{N}
$$

Kỹ năng xuất hiện trong ít nghề (vd `cooking`, `biology`) có `spec ≈ 1`; kỹ năng phổ biến kiểu mẫu (`analysis`) có spec thấp hơn.

### 3.4 Loại bỏ token gây nhiễu theo cụm từ (idiom removal)

Một số cụm tiếng Việt bị hiểu sai nếu tách từng token:

| Cụm trong text | Token bị loại | Tránh lỗi |
| --- | --- | --- |
| `thuc tap` (thực tập) | `thuc`, `tap` | `tap → TAP`, `thuc → thực phẩm` |
| `nha hang` (nhà hàng) | `hang` | nghề “bán hàng” chiếm top chỉ vì chữ “hàng” |

### 3.5 Từ đồng nghĩa cụm (phrase synonyms)

Cụm tiếng Việt được bổ sung token tên nghề tiếng Anh tương ứng vào tập token khớp tên:

| Cụm user | Token được thêm |
| --- | --- |
| lập trình | developer, engineer, programmer |
| chip bán dẫn / bán dẫn | chip, semiconductor, microchip |
| vi xử lý | processor, microprocessor |
| mạch điện / vi mạch | circuit, microchip |
| đầu bếp / nấu ăn / ẩm thực | chef, cook, cooking, culinary |
| nhà hàng | restaurant |
| phần mềm (khi phủ định) | software, coding |
| phần cứng (khi phủ định) | hardware, embedded |

Token synonym chỉ khớp **chính xác** (không qua khớp mờ tiền tố), nên `chip` không bao giờ khớp `Microfilmer`/`Microscopist`.

### 3.6 Bằng chứng âm (negative signals)

Các mệnh đề sau từ khóa phủ định (`chán, ghét, ngán, không, chẳng, never, hate, dislike, do not, …`)
được tách riêng thành khối `negText`, từ đó suy ra tập kỹ năng/sở thích/tag/token phủ định
(áp dụng cùng từ điển alias và synonym như tín hiệu dương). Từ `chua` (chưa) chỉ tính phủ định
theo ngữ cảnh để tránh nhầm “chữa bệnh”.

---

## 4. Công thức tính điểm chi tiết

Điểm của một nghề là tổng các thành phần sau (trước khi nén và làm tròn), bị kẹp trong `[−5, 50]` ở thành phần tên và ≤ 55 ở thành phần kỹ năng, tổng cuối ≤ 100.

### 4.1 Thành phần kỹ năng (tối đa 55)

Với mỗi kỹ năng yêu cầu khớp với kỹ năng của user:

$$
skillComponent = \min\Big(55,\ \sum_{s \in matched}\big(4 + 16\cdot spec(s)\big) + \frac{|matched|}{|required|}\cdot 14\Big)
$$

- `4 + 16·spec(s)`: điểm cơ bản + điểm theo độ hiếm của kỹ năng.
- `(|matched|/|required|) × 14`: **thưởng độ phủ** — khớp càng trọn bộ kỹ năng yêu cầu càng nhiều điểm.
- Cộng thêm trọng số tay theo (kỹ năng × tên nghề chuẩn) trong `SKILL_WEIGHTS` nếu có.

**Giới hạn chống thổi phồng:** nếu chỉ khớp đúng **1 kỹ năng generic** (vd `communication`) trong khi nghề yêu cầu ≥ 3 kỹ năng và không có bằng chứng tên/sở thích/keyword nào khác, thành phần kỹ năng bị kéo xuống tối đa **18** — tránh việc hàng trăm nghề mẫu cùng “mở điểm” chỉ vì user nói một kỹ năng chung chung.

### 4.2 Thành phần sở thích & học vấn

| Thành phần | Giá trị |
| --- | --- |
| Trọng số sở thích theo nghề (`INTEREST_WEIGHTS[kỹ năng sở thích][tên nghề]`) | theo bảng, đồng thời đánh dấu `interestEvidence` |
| Nhóm nghề thuộc nhóm sở thích yêu thích (`INTEREST_CATEGORY_BOOST`) | **+12** |
| Tên nhóm nghề trùng khóa sở thích (vd category `finance`) | **+5** |
| Thưởng học vấn (`EDUCATION_BONUS[education_level][tên nghề]`) | +10 cho một số nghề chuẩn (Data Analyst, Business Analyst, Marketing khi `university`) — **chỉ cộng khi đã có bằng chứng khác**, học vấn một mình không tạo bằng chứng |

### 4.3 Thành phần tên nghề (tối đa 38 + 18)

$$
nameComponent = 38 \cdot \frac{\sum_{t \in matched} idf(t)}{\sum_{t \in nameTokens} idf(t)} \;-\; \min\big(5,\ unmatchedIdf \cdot 0.25\big)
$$

- Token khớp được trọng số theo IDF — khớp token hiếm đóng góp nhiều hơn token phổ biến.
- **Phạt token không khớp**: mỗi phần IDF còn thiếu bị trừ `0.25`, tổng phạt chặn ở **−5** (nghề có tên dài mà user không nhắc gì gần như không bao giờ thắng).
- **Thưởng khớp toàn bộ tên: +18** nếu text đã chuẩn hóa chứa trọn tên nghề (mọi token đủ điều kiện) dưới dạng cụm.
- Thành phần tên sau cùng kẹp trong `[−5, 50]`.

**Quy tắc khớp mờ token (LCP)** — token nghề ≥ 5 ký tự khớp với token của user nếu
tiền tố chung dài nhất (longest common prefix) **≥ 5 ký tự và ≥ 60% độ dài token nghề**:

| User token | Career token | LCP | Tỉ lệ LCP/token nghề | Kết quả |
| --- | --- | --- | --- | --- |
| intern | intern | 6 | — (exact) | ✅ khớp |
| intern | interlocker | 5 | 5/11 = 45% | ❌ |
| intern | interventionist | 5 | 5/16 = 31% | ❌ |
| intern | interviewer | 5 | 5/11 = 45% | ❌ |
| intern | internist | 6 | 6/9 = 67% | ✅ |
| restaurant | restaurateur | 8 | 8/12 = 67% | ✅ |
| biology | biologist | 6 | 6/9 = 67% | ✅ |

Quy tắc cũ (khớp 5 chữ đầu) từng khiến `intern` “ăn” mọi nghề họ `Inter*` và bị làm phẳng thành hàng loạt điểm 34.0% giống hệt nhau — bảng trên là regression test cốt lõi của hệ thống.

### 4.4 Thành phần mô tả (tối đa 15)

$$
descComponent = \min\Big(15,\ 0.9 \cdot \sum_{t \in userTokens \cap desc} idf(t)\Big)
$$

Chỉ tính token ≥ 4 ký tự hoặc acronym thật. Mô tả là bằng chứng yếu nhất — đủ để phân biệt nghề cùng tên gần giống, không đủ để một nghề vô danh vượt qua nghề có bằng chứng kỹ năng.

### 4.5 Làm phẳng bằng chứng “chỉ theo lĩnh vực” (field-only smoothing)

Nếu nghề chỉ có bằng chứng từ **tên** (không khớp kỹ năng/sở thích/keyword/trọng số tay),
điểm được kéo một nửa về mốc **30**, tag-boost bị triệt tiêu, và đóng góp mô tả bị chặn ở 6:

$$
score \mathrel{+}= 0.5\cdot(30 - namePartAdded)
$$

Hệ quả: khi user chỉ nói một lĩnh vực (“Tôi đang học Economics”), các nghề cùng lĩnh vực
phân bổ gần đều thay vì một nghề ngẫu nhiên vọt lên:

```text
Econometrician 34.0 · Economist 34.0 · Economists 34.0 ·
Economics Teacher 32.8 · Economics Instructor 32.0 · …
```

### 4.6 Bằng chứng âm (trừ điểm, chặn tổng ở 60)

| Thành phần trừ | Giá trị |
| --- | --- |
| Mỗi kỹ năng yêu cầu nằm trong tập phủ định | **−12** |
| Trọng số tay của kỹ năng phủ định theo tên nghề | trừ toàn bộ |
| Sở thích phủ định: trọng số theo nghề / boost nhóm / trùng khóa nhóm | trừ toàn bộ / **−12** / **−5** |
| Tag-boost tính trên `negTags` | trừ toàn bộ |
| Keyword-boost tính trên `negText` | trừ toàn bộ |
| Mỗi token tên nghề dài (≥4) nằm trong tập phủ định | **−9** |
| **Tổng penalty** | `min(60, penalty)` |

Ví dụ: “tôi chán ngành phần mềm” → `coding`/`software` vào tập phủ định → các nghề Software/AI bị trừ tới 60 điểm và rời khỏi top, thay vì chỉ “không được cộng”.

### 4.7 Thưởng tần suất nhắc (mention frequency)

$$
mentionBoost = 1.5 \cdot \frac{\ln(1 + freq)}{\ln(1 + freq_{max})}
$$

Tối đa **+1.5** — chỉ dùng làm nhiễu phá vỡ hòa điểm, không quyết định thứ hạng.

### 4.8 Nén điểm cao, làm tròn, sắp xếp

$$
final = \begin{cases} score & score \le 85 \\ 85 + (score-85)\cdot 0.12 & score > 85 \end{cases}
$$

- Nén hệ số **0.12** ở vùng >85 giúp các nghề dẫn đầu vẫn phân biệt được thay vì cùng bão hòa 100.
- `match_score` được làm tròn 2 chữ số thập phân, kẹp `[0, 100]`.
- Sắp xếp: `match_score` giảm dần → `mention_frequency` giảm dần → tên nghề A→Z (hoàn toàn xác định, không ngẫu nhiên).

### 4.9 Cổng bằng chứng (evidence gate)

Nghề chỉ lọt vào kết quả khi **đồng thời**:

1. `match_score ≥ MIN_MATCH_SCORE = 12`, và
2. `hasEvidence = true`, với bằng chứng gồm: khớp ≥1 kỹ năng yêu cầu; dính trọng số tay (kỹ năng/sở thích); boost sở thích theo nhóm; keyword-boost; hoặc bằng chứng tên nghề.

Hệ quả kiểm chứng được bằng test:

- Câu chào (`xin chào`, `hello`, `cảm ơn bạn`) → **0 nghề** (bot đi hỏi câu đầu tiên thay vì bịa top-10).
- Chỉ nêu trình độ học (“đang học đại học”) → **0 nghề**.
- Chỉ nói “có thực tập trong lĩnh vực này rồi” → **0 nghề** (không còn khớp `TAP`).

### 4.10 Tập nghề hiển thị động

Thay vì luôn hiện 10 nghề, UI nhận mọi nghề thỏa:

$$
score \ge \max\big(20,\ 0.7 \times topScore\big)
$$

(rơi xuống chỉ nghề đầu bảng nếu không nghề nào qua ngưỡng, chặn tối đa 10). Session tín hiệu yếu hiện 1–2 nghề; session tín hiệu mạnh hiện đủ biểu đồ.

---

## 5. “Xác suất” nghề nghiệp được tính thế nào?

Hệ thống có **hai** đại lượng khác nhau, cần phân biệt rõ khi trình bày:

### 5.1 `match_score` — điểm phù hợp hiển thị trên giao diện (%)

Đây là số được làm tròn hiển thị kèm mỗi nghề (ví dụ `Cooking Chef — 76.9%`).
Về bản chất đây là **điểm heuristic có trọng số** theo các công thức ở Mục 4, không phải xác suất thống kê:
nó trả lời câu hỏi “mức độ khớp giữa tín hiệu của user và yêu cầu của nghề cao đến đâu (thang 0–100)”.

Kèm theo, hệ thống gán nhãn độ tin cậy theo ngưỡng:

| `match_score` | `confidence` |
| --- | --- |
| ≥ 70 | high |
| ≥ 50 | medium |
| < 50 | low |

### 5.2 `probability` nội bộ — softmax trên top-10 với nhiệt độ 12

Trường `probability` trong kết quả API (giữ để tương thích) được tính bằng **softmax** trên tối đa 10 nghề dẫn đầu:

$$
p_i = \frac{\exp\big((s_i - s_{max})/12\big)}{\sum_{j \in top10} \exp\big((s_j - s_{max})/12\big)}
$$

- `s_i`: `match_score` của nghề i; `s_max`: điểm của nghề dẫn đầu; **12** là nhiệt độ (temperature).
- Ý nghĩa: chuyển thang điểm tuyệt đối (0–100) thành **phân phối trọng số tương đối** trong nhóm ứng viên mạnh nhất. Chênh lệch 12 điểm ≈ chênh e ≈ 2,72 lần trọng số; chênh 24 điểm ≈ 7,4 lần.
- Tổng `p_i` trong top-10 bằng 1. Đây là xác suất *có điều kiện trong tập ứng viên*, không phải xác suất nghề nghiệp trên toàn bộ thị trường lao động.
- Giao diện người dùng **không hiển thị** `probability` này (tránh gây hiểu nhầm “xác suất chắc chắn”); nó chỉ phục vụ phân tích nội bộ/API.

Ví dụ minh họa với $\tau = 12$: điểm `[80, 74, 70]` → trọng số chưa chuẩn hóa `[1, e^{-0.5}, e^{-0.83}] = [1, 0.607, 0.434]` → xác suất softmax ≈ `[0.49, 0.30, 0.21]`.

---

## 6. Ví dụ tính tay một lượt chấm điểm

**Tình huống:** user nói “Tôi thích nấu ăn, muốn làm đầu bếp, làm việc ở nhà hàng 5 sao”, rồi hỏi ngược “intern at a restaurant”.

**Tín hiệu trích được:** kỹ năng `{cooking}`; token cụm `nau an → {cook, chef, cooking}`, `dau bep → {chef, cook}`, `nha hang → {restaurant}` (token `hang` bị loại theo idiom); không có phủ định.

**Chấm nghề `Chef`:**

| Thành phần | Phép tính | Điểm |
| --- | --- | --- |
| Kỹ năng yêu cầu suy ra `[cooking, hands_on, service]` | khớp 1/3: `(4 + 16·spec(cooking)) + 1/3·14`, `spec ≈ 1` | ≈ +24,6 |
| Tên nghề `[chef]` | token `chef` khớp (synonym), IDF chiếm toàn bộ tổng IDF → `38 × 1` | +38 |
| Phạt token thiếu | không thiếu token nào | 0 |
| Mô tả | khớp vài token mô tả | ≈ +5 (ước lượng) |
| Bằng chứng âm | không có | 0 |
| **Tổng (trước nén)** | | **≈ 69,05** |

**Chấm nghề `Interlocker` ở lượt “intern at a restaurant”:** token `interlocker` không khớp `intern`
(LCP 5/11 = 45% < 60%) → không bằng chứng tên; không khớp kỹ năng `cooking` → bị cổng bằng chứng loại hoàn toàn.
Trước khi có quy tắc LCP, nghề này từng nhận điểm 34.0% nhờ va chạm tiền tố — nay biến mất khỏi kết quả.

Bảng kết quả thực tế từ regression test (chuỗi hội thoại nấu ăn):

| Lượt | Top-3 |
| --- | --- |
| “Tôi thích nấu ăn” | Cooking Chef 76,9 · Chef 69,1 · B&b Cook 68,4 |
| + “muốn làm đầu bếp” | Cooking Chef 76,9 · Chef 69,1 · B&b Cook 68,4 |
| + “làm việc ở nhà hàng 5 sao” | Cooking Chef 76,9 · Restaurant Chef 75,8 · Restaurant Cook 75,1 |
| + “intern at a restaurant” | Cooking Chef 76,9 · Restaurant Chef 75,8 · Restaurant Cook 75,1 (không đổi) |

---

## 7. Bộ máy hội thoại: phân loại intent và sinh câu hỏi

### 7.1 Phân loại lượt (turn intent): `answer` / `question` / `both`

| Nhãn | Ý nghĩa | Hành vi hệ thống |
| --- | --- | --- |
| `answer` | User trả lời câu hỏi đang chờ của bot hoặc phát biểu tín hiệu nghề nghiệp | Ghi vào answers để chấm điểm; bot hỏi tiếp câu phỏng vấn mới |
| `question` | User hỏi ngược lại AI | **Không** ghi vào answers tính điểm; LLM trả lời trực tiếp bằng consultation/agent prompt |
| `both` | Vừa trả lời vừa hỏi thêm | Ghi phần trả lời để chấm điểm + trả lời phần câu hỏi |

Thứ tự quyết định (từ rẻ nhất đến đắt nhất):

1. **Fast-path xác định** (`looksLikeUserQuestionToBot`): có dấu `?`, cụm hỏi tiếng Việt kể cả không dấu `?` (“cần học gì”, “kỹ năng gì”, “bao nhiêu”, “làm sao”…), cụm mở đầu tiếng Anh/TBN/Pháp/Đức/Bồ (“what…”, “how…”, “can you…", “comment…”, “wie…”). Nếu rõ là câu hỏi và không kèm phát biểu dài về bản thân → `question` ngay; nếu không có dấu hiệu hỏi → `answer` ngay. Hai đường này **không gọi LLM**, tiết kiệm ngân sách token.
2. **LLM classifier** chỉ cho trường hợp mơ hồ (câu hỏi kèm phát biểu dài): prompt 4 nguyên tắc (dựa ngữ cảnh, trùng trọng tâm pending question thì `answer/both`, không pending + phát biểu bản thân thì `answer`…), trả `intent + confidence`.
3. **Hiệu chỉnh xác định cuối**: nếu LLM kết `question` nhưng không có dấu hiệu hỏi xác định và `confidence < 0.8` → hạ xuống `answer` (tránh việc LLM xếp câu phát biểu thành câu hỏi khiến tín hiệu nghề nghiệp bị bỏ qua).
4. Mọi call LLM đều có **retry khi bị 429** (đọc thời gian chờ do Groq trả về) — sửa lỗi “bot không trả lời vì hết token/phút”.

Khi user hỏi ngược mà pending question vẫn còn (và user chưa trả lời nó), bot trả lời câu hỏi **kèm nhắc lại** câu phỏng vấn đang chờ — không thay thế câu trả lời bằng việc lặp lại câu hỏi.

### 7.2 Sinh câu hỏi phỏng vấn theo nhóm người dùng

- `userType ∈ {high_school, university, professional}` với bộ từ cấm theo nhóm (sinh viên không bị hỏi môn học phổ thông kiểu trẻ con; học sinh không bị hỏi lương/KPI…).
- Câu hỏi LLM sinh ra phải qua **validateQuestion** (khớp từ khóa cấm theo ranh giới từ, không phải substring — tránh “producto” dính “cto”); vi phạm → sinh lại tối đa 1 lần qua prompt sửa chữa.
- Mỗi câu hỏi kèm **options** (gợi ý trả lời ngắn) và **follow_up_questions** (câu hỏi ngược gợi ý cho user).
- Nếu LLM thất bại: thử lại 1 lần → bank câu hỏi tĩnh (chỉ dùng cho user tiếng Việt; ngôn ngữ khác dùng bộ generic đã dịch) → riêng với lượt user-hỏi-ngược, fallback là câu xin lỗi “hệ thống bận” bằng ngôn ngữ của user thay vì một câu phỏng vấn lạc đề.

### 7.3 Chế độ refinement

Khi user chưa hài lòng hoặc bấm “hỏi thêm”: hệ thống vào refinement mode — tối thiểu **14** câu hỏi đào sâu (cộng thêm 12 khi user chủ động xin hỏi thêm), tối đa **50** câu. Toàn bộ refinement answers vẫn đi vào cùng bộ chấm điểm như answers thường.

---

## 8. Hệ thống gợi ý (suggestion chips)

Chips dưới ô nhập gồm **hai loại trộn chung** dưới một nhãn thống nhất (“Suggestions / Gợi ý”):

| Loại | Nội dung ví dụ | Nguồn |
| --- | --- | --- |
| Gợi ý trả lời | “Ngành ẩm thực”, “Có, đang thực hiện” | options của câu hỏi bot vừa đặt / bank |
| Gợi ý hỏi ngược AI | “Nghề này cần học kỹ năng gì?”, “Mức lương khoảng bao nhiêu?” | `follow_up_questions`, `suggested_questions` của consultation/agent, câu hỏi trích từ text bot |

Thuật toán trộn (`mergeSuggestionItems`):

1. Chuẩn hóa từng gợi ý, khử trùng theo khóa normalized (bỏ dấu câu cuối).
2. **Loại mọi câu phỏng vấn mà bot sẽ tự hỏi user** bằng bộ pattern phong cách phỏng vấn (áp dụng cho nhóm câu hỏi).
3. **Loại gợi ý trùng với câu bot vừa hỏi** (so khớp normalized toàn văn hoặc chứa trọn gợi ý) — kể cả khi câu của bot có opener phía trước.
4. Xếp: trả lời trước, câu hỏi sau; chặn tối đa **6** chips.
5. `suggestion_type` tính lại từ nội dung cuối: chỉ trả lời → `answer`, chỉ câu hỏi → `question`, cả hai → `mixed`.
6. Bấm chip đã dịch sẽ gửi **đúng text đang hiển thị** lên máy chủ.

---

## 9. Nhận diện ngôn ngữ theo từng tin nhắn

Bot trả lời bằng ngôn ngữ của **tin nhắn gần nhất** của user (bất kỳ ngôn ngữ nào); ô chọn ngôn ngữ giao diện không quyết định ngôn ngữ trả lời. Thuật toán nhiều lớp (`languageDetector.js`), xét từ tin hiện tại, chỉ khi mơ hồ mới lùi về các tin trước trong session:

| Lớp | Nhận diện | Quy tắc |
| --- | --- | --- |
| Hệ chữ viết | Nhật (kana), Hàn (Hangul), Trung (Hán), Nga (Cyrillic), Ả Rập, Hebrew, Thái, Hindi, Hy Lạp | Đếm ký tự theo dải Unicode; có kana ⇒ tiếng Nhật (kể cả lẫn Kanji); ký tự ngoại ngữ ≥2 và ≥30% tổng chữ cái |
| Dấu tiếng Việt đặc trưng | Tiếng Việt | Một ký tự thuộc nhóm `ă â đ ê ô ơ ư` + thanh kép (ế, ồ, ộ, ữ…) là đủ kết luận |
| Ký tự đặc thù | Đức (`ß`), Tây Ban Nha (`ñ`) | Một ký tự quyết định |
| Stopword Latin | Anh, Việt (không dấu), TBN, Pháp, Đức, Bồ, Ý, Indonesia, Hà Lan | Chấm theo tập token; thắng cần ≥2 điểm và hơn đối thủ |
| Token đơn nghĩa | Chào hỏi/có-không (`hola`, `bonjour`, `xin chào`, `Có`, `oui`, `sim`…) | Bảng ánh xạ token đơn |

Kết quả detect được tiêm thành chỉ thị cứng vào mọi đường sinh văn bản (“NGÔN NGỮ BẮT BUỘC: … toàn bộ bot_reply / suggested_questions / follow_up_questions phải viết bằng X, kể cả khi tin nhắn gần nhất rất ngắn”) và điều khiển cả các text xác định (opener, nhắc-lại-câu-hỏi, bank generic, câu xin lỗi khi LLM bận). Riêng **dòng chào mở đầu** (`chat.hello`) là ngoại lệ có chủ đích: nó luôn theo **ngôn ngữ giao diện** đang chọn, đổi ngôn ngữ UI là cập nhật ngay, và có biến thể không-tên riêng theo locale (`chat.helloGuest`).

---

## 10. Pipeline dịch thuật và tối ưu tốc độ

### 10.1 Các lớp dịch

| Lớp | Nội dung | Cơ chế |
| --- | --- | --- |
| Giao diện | Chuỗi UI cố định | Từ điển 5 locale (VI/EN/JA/KO/ZH) trong `i18n.jsx` — dịch tức thì, không qua mạng |
| Nội dung động | Tên nghề, mô tả, chip, chuỗi hiển thị | Thu thập text → micro-batch → backend `/api/translate` → cache 2 lớp |
| Bot reply | Văn bản chatbot | **Không dịch theo UI** — hiển thị nguyên văn theo ngôn ngữ của tin nhắn user (Mục 9) |

### 10.2 Chuỗi fallback ở backend (`/api/translate`)

1. **Google sentinel batch** — nối tối đa 20 chuỗi (≤1800 ký tự) bằng sentinel `@@@CGCBATCH@@@`, một request GET tới endpoint gtx, tách kết quả theo sentinel. Nhanh nhất; nếu tách sai số lượng phần → bỏ cả nhóm xuống lớp dưới.
2. **LLM batch** (Groq, nhiệt độ 0) — các cụm còn lại theo lô 25 chuỗi song song, bắt buộc trả JSON array cùng thứ tự.
3. **MyMemory / Google từng chuỗi** — concurrency 6, chỉ cho phần tử còn thiếu.

Mọi kết quả đều qua `stripAddedNumbering` (gỡ số thứ tự máy dịch tự thêm khi nguồn không có số) và lưu cache.

### 10.3 Tối ưu tốc độ đã áp dụng (không đổi độ chính xác)

| Tối ưu | Trước → Sau | Vì sao nhanh hơn mà không giảm chính xác |
| --- | --- | --- |
| Cỡ nhóm sentinel | 700 → **1800 ký tự** | Ít request Google hơn ~2,5×; cùng một thuật toán nối/tách sentinel |
| Cỡ chunk frontend | 20 mục/700 ký tự → **30 mục/1500 ký tự**, flush 60ms → **30ms** | Ít HTTP request hơn; backend tự nhóm lại theo sentinel |
| Xử lý batch ở DomTranslator | tuần tự từng lô 40 → **song song 3 luồng** | Mỗi batch độc lập (ánh xạ theo text gốc), kết quả y hệt |
| Cooldown khi Google trả 429 | 60s → **15s** | 60s ép mọi request xuống đường chậm (LLM/MyMemory) quá lâu |
| Timeout LLM dịch | 25s → **15s** | Chỉ là đường dự phòng; cắt thời gian chờ chết |
| Cache backend | xóa toàn bộ khi >10.000 mục → **xóa 2.000 mục cũ nhất** | Tránh xóa sạch cache gây dịch lại hàng loạt |
| Cache frontend | ghi `localStorage` debounce 400ms, chặn 2.000 mục, dedupe bằng `inflight` map | Cùng một chuỗi chỉ dịch một lần kể cả nhiều component cùng hỏi |

Đo thực tế bằng bench gọi thẳng `/api/translate` (30 tên nghề Anh → Việt × 3 tập khác nhau, chưa có cache):

| | Tập 1 | Tập 2 | Tập 3 | Trung bình |
| --- | --- | --- | --- | --- |
| Trước tối ưu | 577ms | 580ms | 581ms | **579ms** |
| Sau tối ưu | 344ms | 124ms | 132ms | **200ms** |

(Các tập 2–3 hưởng lợi thêm từ kết nối ấm; mẫu dịch đầu ra giữ nguyên 30/30 chuỗi.)

---

## 11. Cách ly session trên giao diện và máy chủ

- **Máy chủ**: chấm điểm chỉ đọc `answers/refinementAnswers/collectedSkills/collectedInterests` của conversation hiện tại; profile gửi LLM bị xóa trường `skills`/`interests` để dữ liệu cũ không rò rỉ vào session mới.
- **Trình duyệt**: trang chat không tự khôi phục hội thoại cũ khi tải lại trang; lịch sử chỉ mở khi user chủ động bấm.
- **Đăng xuất**: xóa toàn bộ cửa sổ chat, danh sách lịch sử, khuyến nghị, chips và trạng thái đang hiển thị (chỉ phía giao diện — dữ liệu trên máy chủ nguyên vẹn, đăng nhập lại tải lại bình thường).

---

## 12. Giới hạn đã biết (điểm yếu trung thực của thuật toán)

1. **Khớp mờ bằng LCP thay vì stemming/lemmatizer**: đơn giản và xác định, nhưng một số biến thể thật vẫn có thể trượt (phần lớn được bù bằng phrase synonyms và khớp chính xác).
2. **Kỹ năng suy từ tên nghề**: nghề tên mơ hồ (vd “Consultant”, “Specialist” trần) suy yếu; catalog giàu hơn (O\*NET đầy đủ từng nghề) sẽ giảm phụ thuộc này.
3. **Trọng số là hằng số chỉnh tay** (hand-tuned), không học từ dữ liệu dùng thật; `match_score` vì thế là điểm heuristic, không phải xác suất thống kê được hiệu chuẩn.
4. **Softmax `probability` chỉ chuẩn hóa trong top-10** — không diễn giải được như xác suất nghề nghiệp tuyệt đối.
5. **Phụ thuộc LLM ngoài (Groq)**: giới hạn TPM của gói miễn phí khiến bot có thể chậm/chưa trả lời được ở thời điểm cao điểm; hệ thống giảm thiểu bằng fast-path intent, cắt history/max_tokens, retry 429 và deflection dự phòng.
6. **Endpoint dịch Google không chính thức** (`translate_a/single?client=gtx`): tiện và nhanh nhưng có thể bị giới hạn bất kỳ lúc nào; pipeline đã có LLM/MyMemory đứng sau.

---

## Phụ lục — Bảng hằng số thuật toán

| Hằng số | Giá trị | Vai trò |
| --- | --- | --- |
| `MIN_MATCH_SCORE` | 12 | Ngưỡng điểm tối thiểu qua cổng bằng chứng |
| Điểm kỹ năng cơ bản | `4 + 16·spec` mỗi kỹ năng khớp | Thành phần kỹ năng |
| Trần thành phần kỹ năng | 55 | Giới hạn đóng góp kỹ năng |
| Hệ số thưởng độ phủ | ×14 theo tỉ lệ khớp | Khớp trọn bộ kỹ năng |
| Trần kỹ năng generic đơn độc | 18 | Chống thổi phồng nghề mẫu |
| Trọng số tên nghề | 38 × (IDF khớp / tổng IDF) | Thành phần tên |
| Phạt token tên thiếu | `0.25 × unmatchedIdf`, chặn 5 | Trừ điểm tên dài không khớp |
| Thưởng khớp trọn tên | +18 | Full-name bonus |
| Hệ số mô tả | `0.9 × Σidf`, chặn 15 | Thành phần mô tả |
| Boost nhóm theo sở thích | +12 (trùng khóa nhóm +5) | Thành phần sở thích |
| Tag-boost / keyword-boost | +10 / theo bảng keyword | Boost chủ đề |
| Thưởng học vấn | +10 (có điều kiện bằng chứng) | `EDUCATION_BONUS` |
| Mốc làm phẳng field-only | 30 (kéo 50%) | Chuẩn hóa phân bổ theo lĩnh vực |
| Phạt bằng chứng âm | 12/kỹ năng yêu cầu, 9/token tên, chặn tổng 60 | Negative evidence |
| Thưởng tần suất nhắc | ≤ +1.5 theo `ln(1+freq)` | Phá vỡ hòa điểm |
| Ngưỡng nén điểm | >85, hệ số 0.12 | Chống bão hòa ở đỉnh |
| Ngưỡng hiển thị động | `max(20, 0.7 × topScore)`, tối đa 10 | Số nghề hiện trên UI |
| Nhiệt độ softmax `probability` | 12, trên top-10 | Trọng số tương đối nội bộ |
| Ngưỡng confidence | high ≥70 · medium ≥50 | Nhãn độ tin cậy |
| LCP khớp mờ | ≥5 ký tự và ≥60% độ dài token nghề | Chống va chạm Inter\* |
| Refinement tối thiểu / khi xin thêm / tối đa | 14 / +12 / 50 câu | Độ sâu phỏng vấn |
| Chips gợi ý tối đa | 6 | Suggestion merge |
