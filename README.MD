# 🚀 Career Guidance Chatbot

### AI Young Guru 2026 – Team LLMagik · AI YOGU GYM 3

An **AI-powered career advisory chatbot** that interviews users conversationally, scores **52,680 real careers** against the signals of the *current session only*, explains its reasoning, and replies in **the language of each individual user message**.

[![Node.js](https://img.shields.io/badge/Backend-Node.js-green)](https://nodejs.org/)
[![Vite](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-yellowgreen)](https://vitejs.dev/)
[![MongoDB](https://img.shields.io/badge/DB-MongoDB%20Atlas-47A248)](https://www.mongodb.com/)
[![Model](https://img.shields.io/badge/LLM-GPT--OSS--120B-red)](https://console.groq.com/)
[![Tests](https://img.shields.io/badge/Scoring%20tests-48%20passing-brightgreen)](#-testing)

<p align="center">
   <img src="banner.svg" alt="Project Banner" style="max-width:100%;height:auto;border-radius:12px;" />
</p>

<p align="center">
   <em>Evidence-gated matching · negation-aware scoring · per-message language detection · session isolation</em>
</p>

---

## 🌟 Overview

**Career Advisor Chatbot** is an intelligent system designed to:

- 💬 Conduct a **guided career interview** whose questions adapt to the user type (high-school / university / professional) and to everything the user has already said.
- 🎯 Score **every career in a 52,680-role catalog** (O*NET-derived) for each turn, using skills, interests, education, tags, career-name evidence and description evidence — then apply **negative evidence** when the user says they are bored by / hate something.
- 🔒 Keep matching **strictly session-scoped**: a new conversation starts from zero, even if the same account previously discussed totally different topics.
- 🌐 Reply in **the language of the user's latest message** — detected per message, not from UI settings — across Latin-script languages (EN/VI/ES/FR/DE/PT/IT/ID/NL) and script-based languages (JA/KO/ZH/RU/AR/HE/TH/HI/EL).
- 💡 Offer one unified **“Suggestions / Gợi ý”** chip row that mixes (a) ready-made answers to the bot's current question and (b) questions the user can ask the bot back.

> **Design motto:** *No evidence, no recommendation.* The matcher never fabricates a score, never promotes a career on name resemblance alone, and never leaks signals across sessions.

> 📐 **Deep dive:** the full-formula companion document [`ALGORITHM.md`](ALGORITHM.md) (~500 lines, Vietnamese with English technical terms) derives every constant, idf/specificity definition, the field-only smoothing blend, the >85 compression slope, negative-evidence penalties, the intent engine, suggestion merging, per-message language detection, the translation pipeline and bench numbers (579 ms → 200 ms). This README is the English overview; `ALGORITHM.md` is the source of truth for exact values.

---

## 🧰 Tech Stack

| Layer                | Technology                                                                 |
| -------------------- | -------------------------------------------------------------------------- |
| **Backend**          | Node.js · Express (single entrypoint `backend/index.js`, port `3001`)      |
| **Frontend**         | React · Vite (dev port `5173`; production build served by the backend)     |
| **Database**         | MongoDB Atlas (`career_advisor`) — driver `mongodb@^6`, pooled connections |
| **Catalog**          | **52,680 careers** + **52,680 jobs** (O*NET-derived, generated records)    |
| **AI Engine**        | LLM via Groq (`openai/gpt-oss-120b` by default, configurable) with deterministic fallbacks |
| **Matching Engine**  | Custom evidence-gated scoring in `backend/services/matcher.js`             |
| **Languages / i18n** | 5 UI locales (VI/EN/JA/KO/ZH) + on-the-fly content translation; bot replies follow the _user's_ message language |

---

## 🏗️ Architecture

```mermaid
flowchart LR
    subgraph Client["🌐 Browser — React + Vite"]
        UI["Chat UI<br/>messages · career chart · suggestion chips"]
        i18n["UI i18n + dynamic translation<br/>career/news content only"]
    end

    subgraph Server["🖥️ Express API — backend/index.js :3001"]
        Auth["/api/auth<br/>JWT auth"]
        Profile["/api/profile"]
        Chat["/api/chat<br/>turn orchestration"]
        Matcher["matcher.js<br/>evidence-gated scoring"]
        QE["questionEngine.js<br/>interview state"]
        LLM["llmScorer.js<br/>prompts + generation"]
        Lang["languageDetector.js<br/>per-message language"]
    end

    DB[("🍃 MongoDB Atlas<br/>careers · jobs · users<br/>chat_messages · state")]
    Groq["☁️ Groq LLM API"]

    UI -->|REST| Auth
    UI -->|REST + JWT| Chat
    UI --> Profile
    Chat --> QE
    Chat --> Matcher
    Chat --> LLM
    Chat --> Lang
    LLM -->|chat completions| Groq
    Matcher --> DB
    QE --> DB
    Chat --> DB
    Auth --> DB
```

### 📁 Project Structure

```text
myAIchatbotProject/
├── backend/                 # Express API (single entrypoint: index.js)
│   ├── index.js             # server bootstrap, static frontend serving
│   ├── config.js            # env-driven config (admin seed, JWT)
│   ├── routes/              # auth · profile · chat · chatbot · admin · analytics · explore · translate · debug
│   ├── services/
│   │   ├── matcher.js       # ★ evidence-gated scoring engine (Section 1)
│   │   ├── llmScorer.js     # LLM prompts, intent classifier, generation
│   │   ├── languageDetector.js # per-message language detection (Section 4)
│   │   ├── questionEngine.js   # interview state machine + refinement mode
│   │   ├── careerCatalog.js # catalog loading from MongoDB
│   │   ├── dbAdapter.js     # MongoDB access layer
│   │   ├── dbInit.js        # catalog schema/stat seeding
│   │   ├── scenarioService.js · careerTracking.js · userDataStore.js
│   ├── data/
│   │   └── careerLibrary.js # 52,680 generated career records + skill inference rules
│   └── scripts/
│       └── testScoring.js   # 48-case scoring regression suite
├── frontend/                # React + Vite application
│   └── src/
│       ├── pages/           # Auth · Chat · Explore · Profile · Admin …
│       ├── components/      # ChatWindow · MessageBubble · JobCard …
│       ├── i18n.jsx         # 5 UI locales
│       └── translation.js   # dynamic content translation pipeline
├── scripts/                 # operational scripts
├── banner.svg · icon.svg · favicon.svg
├── ALGORITHM.md             # ★ full-formula algorithm specification (companion to this README)
└── README.md                # ← you are here
```

### 🗄️ Data Model (MongoDB `career_advisor`)

| Collection                    | Purpose                                                                 |
| ----------------------------- | ----------------------------------------------------------------------- |
| `careers` / `jobs`            | **52,680** catalog records each (name, category, description, tags, skills) |
| `users` / `user_accounts`     | accounts + credentials; admin seeded from env                           |
| `profiles`                    | per-user profile (`skills`, `interests`, `education_level`, …)          |
| `conversations`               | conversation metadata                                                   |
| `conversation_state`          | per-session interview state (answers, pending question, refinement)     |
| `chat_messages`               | persisted turns (user + bot)                                            |
| `recommendations`             | scored snapshots per session/turn                                       |
| `user_chat_history`           | flattened history for resume views                                      |
| `user_career_probabilities`   | historical match snapshots                                              |
| `scenarios`, `scenario_nodes` | guided scenario editor content                                          |
| `analytics`                   | admin analytics events                                                  |

> Serialization invariant: list/object fields (`skills`, `interests`, `tags`, `reasons`, `nodes`, `edges`) are stored as **JSON strings** and parsed at the API boundary.

---

## 🧮 1 · The Matching & Scoring Algorithm

> <mark>**Core idea:** a career only enters the result set with *real evidence* — matched skills, matched interests, or matched name/description tokens carrying enough IDF weight. Everything else is decoration on top of evidence, never a substitute for it.</mark>

### 1.1 One chat turn, end to end

```mermaid
flowchart TD
    A["👤 User message"] --> B["Record answer<br/>(raw text kept verbatim)"]
    B --> C["Classify turn intent<br/>answer vs. question-to-bot"]
    C --> D["Build signals from THIS session's answers only<br/>skills · interests · tags · negText"]
    D --> E["Score ALL 52,680 careers<br/>skill + name + description + boosts − penalties"]
    E --> F{"Evidence gate<br/>score ≥ 12 AND real evidence?"}
    F -- no --> X["career excluded"]
    F -- yes --> G["Compress & rank<br/>score ↓ · mentions ↓ · name A→Z"]
    G --> H["Dynamic display set<br/>score ≥ max(20, 0.7 × top), max 10"]
    H --> I["LLM reply in detected language<br/>+ mixed suggestion chips"]
```

### 1.2 Signal extraction

| Signal                        | How it is derived                                                                 | Notes |
| ----------------------------- | --------------------------------------------------------------------------------- | ----- |
| **Skills**                    | Alias dictionary over normalized text (e.g. `lập trình → coding`, `nấu ăn → cooking`, `giao tiếp → communication`) + catalog-known skills matched as phrases | Canonical keys only internally |
| **Interests**                 | Alias dictionary (`kinh tế → finance`, `y tế → healthcare`, …)                    | |
| **Tags**                      | Keyword lexicon per topic (`research`, `sinh học`, `finance`, …)                  | Drives category tag-boost |
| **Education**                 | `education_level` from profile                                                    | Only two narrow bonuses; education alone creates **no** evidence |
| **Name tokens**               | Tokenized (min 3 chars) + acronym whitelist (`ai, ml, ui, ux, it, hr, qa, qc, seo, api`, …) + phrase synonyms (below) | 2-letter tokens count only when genuinely written as acronyms |
| **Description tokens**        | Tokenized catalog descriptions (min 3 chars), IDF-weighted                      | Capped influence for name-only careers |
| **Negative text**             | Clauses after `chán / ghét / ngán / không / never / hate / dislike / do not …`    | Builds parallel negative skill/interest/token sets (Section 1.5) |
| **Idiom removal**             | `thực tập` ⇒ drop tokens `thuc`, `tap`; `nhà hàng` ⇒ drop token `hang`            | Prevents `thực tập → TAP/thực phẩm` and `nhà hàng → bán hàng` collisions |

### 1.3 Score composition

`skillComponent` is capped at **55**; the name part is worth up to **38**; a full-name hit adds **18**; descriptions add at most **15**. The final score is clamped to `[0, 100]`.

| Component            | Rule                                                                 | Weight |
| -------------------- | -------------------------------------------------------------------- | ------ |
| **Skill match**      | Per matched required skill: `4 + 16 × specificity`, specificity = `1 − df/total` over the catalog; plus coverage bonus for matched ratio; whole component capped | ≤ **55** |
| **Coverage bonus**   | `matched / required × 14`                                            | ≤ 14 |
| **Name match**       | `38 × matchedIdf / totalNameIdf` — rare tokens (high IDF) count more | ≤ 38 |
| **Unmatched penalty** | Subtracted from the name part: `min(5, unmatchedIdf × 0.25)` where `unmatchedIdf = totalNameIdf − matchedIdf`; the whole name part is then clamped to `[−5, 50]` | ≥ −5 |
| **Full-name bonus**  | Every meaningful name token matched                                  | **+18** |
| **Description**      | IDF-weighted overlap with user tokens (tokens ≥4 chars or acronyms)  | ≤ 15 |
| **Category / interest boost** | Category matches an interest topic, or `INTEREST_CATEGORY_BOOST` | +12… |
| **Tag boost**        | Career category matches the detected tag topic (`CATEGORY_TAG_BOOST`) | +10 |
| **Keyword boost**    | Career-name keyword dictionary (legacy canonical careers)            | +8… |
| **Education bonus**  | Small, hand-picked (`university + Data/Business Analyst/Marketing`)  | +10 |
| **Mention frequency**| Popular careers get a nudge                                          | ≤ +1.5 |
| **Single-generic-skill cap** | Matching *only* one generic skill (`communication` alone) caps the career at 18 | cap 18 |

**Compression:** scores above 85 are squeezed with slope `0.12` so the top of the list stays differentiated instead of saturating at 100.

**Required skills** come from the catalog, but are *overridden* by name-inferred skills (`inferRequiredSkills`): e.g. any name containing `biolog` ⇒ `[biology, research, lab]`, `chef|cook|culinary` ⇒ `[cooking, hands_on, service]`, `data …` ⇒ `[sql, python, statistics]`. This prevents template skills (e.g. every “Science” career requiring the same generic list) from flattening the ranking.

### 1.4 Evidence gate — *no evidence, no recommendation*

A career survives only if **both** hold:

1. `match_score ≥ MIN_MATCH_SCORE = 12`, **and**
2. `hasEvidence` — matched a real skill, matched an interest with weight, a keyword/name-token hit, or an education bonus **combined with** skill evidence.

Consequences:

- Pure greetings (“xin chào”, “hello”, “cảm ơn bạn”) score **0 careers** — the bot simply asks its first question.
- Education alone (“tôi đang học đại học”) yields an empty result, not a guessed top-10.
- Legacy `matchCareer` follows the same rule: no signal ⇒ `[]`, never invented 48/45-point placeholders.

### 1.5 Negative evidence

When the user negates a topic (“*tôi chán ngành phần mềm rồi*”), the matcher builds negative sets (skills, interests, tags, name tokens — including synonyms like `phần mềm → software/coding`, `phần cứng → hardware/embedded`) and subtracts, with the total penalty capped at **60**:

| Penalty piece            | Amount |
| ------------------------ | ------ |
| Required skill ∈ negative skills | −12 each (flat) |
| Skill weight for a negated skill (`SKILL_WEIGHTS[negSkill][career]`) | full subtraction |
| Interest weight (`INTEREST_WEIGHTS[negInterest][career]`) | full subtraction |
| Category interest boost matches a negated interest | −12 (plus −5 when the category key itself equals the negated interest) |
| Tag boost / keyword boost on negative text | −10 per matched tag key / −8 |
| Negative name-token hit (tokens ≥ 4 chars) | −9 each (no sub-cap; only the total above) |

Result: saying you are bored with software actively **evicts** software careers from the top instead of merely ignoring them.

### 1.6 Fuzzy name matching: the LCP rule *(the “Intern” fix)*

Career-name tokens match user tokens **exactly**, or fuzzily when the *longest common prefix* (LCP) is at least 5 characters **and** covers ≥ 60 % of the **career token's** length:

| User token | Career token      | LCP | ≥ 60 % of career token? | Match? | Why it matters |
| ---------- | ----------------- | --- | ----------------------- | ------ | -------------- |
| `intern`   | `intern`          | 6   | exact                   | ✅     | real intern roles |
| `intern`   | `interlocker`     | 5   | 5 / 11 = 45 %           | ❌     | garbage removed |
| `intern`   | `interventionist` | 5   | 5 / 16 = 31 %           | ❌     | garbage removed |
| `intern`   | `interviewer`     | 5   | 5 / 11 = 45 %           | ❌     | garbage removed |
| `intern`   | `internist`       | 6   | 6 / 9 = 67 %            | ✅     | genuine stem relative |
| `restaurant` | `restaurateur`  | 8   | 8 / 12 = 67 %           | ✅     | genuine variant |
| `biology`  | `biologist`       | 6   | 6 / 9 = 67 %            | ✅     | genuine variant |

Without this rule, the old prefix-5 test made `intern` match **every** `Inter*` career, and field-only smoothing stamped them all at an identical **34.0 %** — the classic “Interlocker 34 % / Interventionist 34 % / Interviewer 34 %” garbage list.

### 1.7 Field-only smoothing

Careers whose only evidence is the **name field** (no skill, interest, keyword or tag evidence) had their name bonus pulled halfway toward `30`, description influence capped, and tag-boost removed from the name part; the final score is then blended halfway back toward 30. This produces a *sane, near-flat* distribution when the user names only a field:

```text
"Tôi đang học Economics"  →
  Econometrician 34.0 · Economist 34.0 · Economists 34.0 ·
  Economics Teacher 32.8 · Economics Instructor 32.0 · …
```
…instead of one arbitrary economics-adjacent title spiking to 50+ while its siblings sit at 22.

### 1.8 Phrase synonyms (Vietnamese ↔ English career vocabulary)

| User phrase              | Injected name tokens |
| ------------------------ | -------------------- |
| `lập trình`              | developer, engineer, programmer |
| `bán dẫn` / `chip bán dẫn` | semiconductor, microchip, chip |
| `vi xử lý`               | processor, microprocessor |
| `đầu bếp` / `nấu ăn`     | chef, cook, cooking |
| `nhà hàng`               | restaurant |
| `giáo viên` / `bác sĩ` / `y tá` / `luật sư` / `phi công` | teacher / doctor, physician / nurse / lawyer, attorney / pilot |

Synonym tokens bypass prefix matching (they are *exact* career tokens), so `Microfilmer`/`Microscopist` never match `chip`.

### 1.9 Dynamic display set

The UI never shows a forced “Top 10”. It shows every career scoring at least

<mark>`threshold = max(20, 0.70 × topScore)`</mark> (falling back to the single best career), capped at 10. A weak-signal session may show 1–2 careers; a strong one shows a full chart.

### 1.10 Worked examples

| Session input (accumulated) | Top of ranking | What the rules guarantee |
| --------------------------- | -------------- | ------------------------ |
| “Tôi thích chip bán dẫn … tôi chán ngành phần mềm” | Microchip Specialist → Semiconductor Technician → Semiconductor Engineer → Chip Tester | Synonyms + name evidence; *negative* evidence evicts Software/AI |
| “Tôi đang học Economics” → “Tôi có thực tập trong lĩnh vực này rồi” | Econometrician / Economist / Economists ≈ 34 | Idiom removal keeps `TAP` and food careers out; internship turn changes nothing |
| “Tôi thích nấu ăn” → “muốn làm đầu bếp” → “làm việc ở nhà hàng 5 sao” → “intern at a restaurant” | Cooking Chef 76.9 → Restaurant Chef 75.8 → Restaurant Cook 75.1 | `cooking` skill + synonyms carry the thread; LCP rule stops `intern` from poisoning the list |
| “xin chào bạn” | *(empty — bot asks its first question)* | Evidence gate: scored = 0 |

---

## 💬 2 · Conversation Engine

```mermaid
sequenceDiagram
    participant U as 👤 User
    participant API as Express /api/chat
    participant QE as questionEngine
    participant M as matcher
    participant LLM as Groq LLM

    U->>API: POST /message { conversation_id, message }
    API->>QE: recordAnswer (raw text + structured view)
    API->>M: scoreAllCareers(session answers only)
    M-->>API: ranked careers (+ dynamic display set)
    alt user asked the bot a question
        API->>LLM: consultation / agent reply (user's language)
        LLM-->>API: reply + user-to-bot suggestion questions
        opt pending interview question still open
            API->>API: append reminder of bot's own question
        end
    else user answered / free statement
        API->>LLM: generate next interview question
        LLM-->>API: question + answer options + follow-up questions
        Note over API,LLM: on null → retry once → localized fallback bank
    end
    API-->>U: bot_reply · recommendations · mixed suggestions
```

- **Turn intent** (`classifyUserTurnIntent`): distinguishes *answers to the pending question* from *statements/questions addressed to the bot*, so a self-statement is never forced into the previous question's slot, and a user question is never scored as an “answer”. Smalltalk/uncertainty answers don't hijack the flow.
- **Interview questions** are generated per `userType` with hard constraints (professionals are never asked about school subjects; high-schoolers are never asked about salary/KPI); a validation layer rejects off-type questions and regenerates them.
- **Refinement mode**: when the user is unsatisfied or wants to go deeper, the engine switches to progressive refinement questions instead of restarting.
- **Raw answers stay raw**: `recordAnswer` stores the user's exact text for scoring; structured interpretation is kept separately for legacy refinement and can never overwrite the evidence text.

---

## 💡 3 · The Suggestion System *(one row: answers **and** questions-to-ask)*

The chip row under the chat input is unified under the label **“Suggestions:” / “Gợi ý:”** and may contain **both kinds** of quick-send chips:

| Kind | Example | Source |
| ---- | ------- | ------ |
| ✅ **Answer chips** — ready-made replies to the bot's current question | `Có, đang thực hiện` · `Toán và Tin học` | `generateCareerQuestion` options / question-bank options |
| ❓ **Ask-the-bot chips** — questions the *user* can send back | `Nghề này cần học kỹ năng gì?` · `Mức lương khoảng bao nhiêu?` | LLM `follow_up_questions` + consultation `suggested_questions` + inline-extracted questions |

**Hard rules** (enforced in `mergeSuggestionItems`, `chat.js`):

1. A suggestion must **never be an interview question the bot itself would ask** — interview-style patterns (`Bạn giỏi…?`, `Bạn đang học ngành gì?…`) are filtered out of the question kind.
2. A suggestion must **never repeat the question the bot just asked** (normalized containment check against the current bot text, opener included).
3. Duplicates collapse by normalized key; the merged list is capped at **6** chips, answers first, then questions.
4. `suggestion_type ∈ {answer, question, mixed}` is computed from the final chip contents, so the API stays truthful for any client.
5. Clicking a translated chip sends **exactly the displayed text**.

---

## 🌐 4 · Multilingual Engine

The bot replies **in the language of the user's latest message**, whatever that language is. Detection is deterministic and layered (`backend/services/languageDetector.js`):

| Layer | Detects | Rule |
| ----- | ------- | ---- |
| **Script** | JA (kana), KO (Hangul), ZH (Han), RU (Cyrillic), AR, HE, TH, HI, EL | Character-range counting; kana anywhere ⇒ Japanese even with kanji mixed in |
| **Vietnamese diacritics** | VI | One strong character (`ă â đ ê ô ơ ư` + double-mark vowels) is decisive |
| **Special letters** | DE (`ß`), ES (`ñ`) | Single-character verdicts |
| **Stopwords (Latin)** | EN · VI (undiacritized) · ES · FR · DE · PT · IT · ID · NL | Token scoring; winner needs ≥ 2 hits and a strict margin |
| **Single-token** | Greetings / yes-no (`hola`, `bonjour`, `xin chào`, `Có`, `oui`, …) | Unambiguous-token map |

If the current message is undecidable (`ok`, `👍`), detection **falls back to earlier user messages in the same conversation** — never to UI language. The verdict is then injected as a hard instruction (`NGÔN NGỮ BẮT BUỘC: …`) into every generation path (consultation, agent chat, interview question, regenerate, recommendations) and also drives the deterministic openers, the “previous question” reminder, generic fallback questions and canned fallbacks — so even the non-LLM paths stay in-language.

> Bot replies are rendered **verbatim** by the frontend (`MessageBubble`): UI-language translation applies only to catalog/UI content, never to the bot's own words.

---

## 🔒 5 · Session Isolation Guarantees

- Chat scoring reads **only** `state.collectedSkills / collectedInterests` and recorded answers of the *current* conversation. Profile fields are stripped before being sent to the LLM, so stale profile data cannot leak into a fresh session.
- The frontend never auto-resumes a previous conversation on page load.
- **Verified:** after a semiconductor session, a brand-new greeting session scores exactly 0 careers — no carry-over.

---

## 🔌 6 · API Reference (selected)

| Method | Path | Auth | Purpose |
| ------ | ---- | ---- | ------- |
| `POST` | `/api/auth/register` · `/api/auth/login` | – | registration (password policy enforced) · JWT login |
| `PUT`  | `/api/profile/:userId` | JWT | update profile skills/interests/education |
| `POST` | `/api/chat/message` | JWT | **main turn endpoint**: `{ conversation_id, message }` → `bot_reply`, `recommendations`, `suggested_questions`, `suggestion_type`, `scored_careers_count`, `next_node` |
| `GET`  | `/api/chat/recommendations/:conversationId` | JWT | current session's scored careers (dynamic display set) |
| `GET`  | `/api/chat/history/:userId` | JWT | conversation history |
| `POST` | `/api/chatbot/start` · `/answer` · `/recommendations` | – | stateless chatbot variant |
| `GET`  | `/api/explore/...` | – | searchable career/job catalog |
| `POST` | `/api/translate` | – | content translation (sentinel batch → fallback chain) |
| `GET`  | `/api/admin/...` · `/api/analytics/...` | admin JWT | scenario editor · analytics |

---

## 🚀 7 · Getting Started

### Prerequisites
- Node.js ≥ 18 · MongoDB Atlas (or any reachable MongoDB) · a [Groq](https://console.groq.com/) API key (optional — without it, deterministic fallbacks still run)

### Environment (`backend/.env`)

```env
# MongoDB — full URI preferred; aliases MONGO_URI / MONGODB_URL / MONGO_URL also accepted
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<db>?retryWrites=true&w=majority

# LLM (optional)
GROQ_API_KEY=...
GROQ_MODEL=openai/gpt-oss-120b
LLM_TIMEOUT_MS=15000

# Auth / admin seed
JWT_SECRET=change-me
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-me-strong

PORT=3001
```

### Run

```bash
# 1) Backend — MUST run from backend/ so dotenv picks up backend/.env
cd backend && npm install && node index.js        # → http://localhost:3001

# 2) Frontend (separate terminal)
cd frontend && npm install && npm run dev         # → http://localhost:5173

# 3) Production: build once; the backend serves frontend/dist automatically
npm --prefix frontend run build
```

---

## 🧪 8 · Testing

| Suite | Command | What it proves |
| ----- | ------- | -------------- |
| **Scoring regression (48 cases)** | `node backend/scripts/testScoring.js` | Zero-signal silence · positive-signal ranking (VI/EN parity) · chip synonyms + negation · Economics field-only distribution · `thực tập`/`nhà hàng` idiom safety · cooking/`intern` LCP guard · legacy no-fabrication |
| **Syntax sweep** | `node --check` over all backend files | 0 parse errors |
| **Frontend build** | `npm --prefix frontend run build` | production bundle compiles (138 modules) |
| **API E2E** | scripted conversations over HTTP | greeting → 0 recs · chip + negation · session isolation · Economics chain · EN→VI→ES in-conversation language switching |

> The scoring suite encodes every production bug class this project has ever hit as a named regression case (`P*`, `N*`, `A*`, `E*`, `C*`, `L*`), so fixes cannot silently regress.

---

## ⚖️ 9 · Limitations & Roadmap

- **Catalog-driven, not a labor-market oracle:** required skills for long-tail careers are inferred from names (O*NET-style), so niche titles can miss specialized skills until their records are enriched.
- **Deterministic fallbacks are language-limited:** question banks exist for VI/EN (+ generic sets for ES/FR/DE/PT/IT/ID/NL); with the LLM enabled, all languages are fully dynamic.
- **Roadmap:** per-career skill enrichment from O*NET dumps · confidence intervals instead of point scores · multilingual interview-style filters beyond VI · offline-first PWA polish.

---

<sub>Built with ❤️ by Team LLMagik — AI Young Guru 2026. <u>Evidence first, opinions second.</u></sub>
