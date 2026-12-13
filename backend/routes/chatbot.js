const express = require('express');
const router = express.Router();
const {
    getConversationState,
    getNextQuestion,
    recordAnswer,
    startRefinementMode,
    getCareerRecommendations,
    canStartRefinement,
    getRefinementProgress,
    calculateCareerScoresFromAnswers
} = require('../services/questionEngine');
const { matchCareerAsync } = require('../services/matcher');
const llmScorer = require('../services/llmScorer');
const { cleanBotReplyText, extractSuggestedQuestionsFromText } = llmScorer;
const { detectLanguageFromTexts } = require('../services/languageDetector');

const FALLBACK_TEXTS = {
    vi: {
        noted: "Tôi đã ghi nhận ý kiến của bạn. Bạn muốn trao đổi thêm về chủ đề gì không?",
        notEnough: "Tôi chưa có đủ thông tin để đưa ra gợi ý cụ thể."
    },
    en: {
        noted: "Got it, thanks for sharing. What else would you like to discuss?",
        notEnough: "I don't have enough information yet to give specific suggestions."
    },
    es: {
        noted: "Entendido, gracias por compartir. ¿Sobre qué otro tema te gustaría hablar?",
        notEnough: "Todavía no tengo suficiente información para dar sugerencias concretas."
    },
    fr: {
        noted: "C'est noté, merci pour votre partage. De quel autre sujet souhaitez-vous parler ?",
        notEnough: "Je n'ai pas encore assez d'informations pour donner des suggestions précises."
    },
    de: {
        noted: "Verstanden, danke fürs Teilen. Über welches Thema möchtest du sonst noch sprechen?",
        notEnough: "Ich habe noch nicht genug Informationen, um konkrete Vorschläge zu machen."
    },
    pt: {
        noted: "Entendi, obrigado por compartilhar. Sobre qual outro assunto você quer conversar?",
        notEnough: "Ainda não tenho informações suficientes para dar sugestões concretas."
    },
    it: {
        noted: "Capito, grazie per aver condiviso. Di cos'altro vorresti parlare?",
        notEnough: "Non ho ancora abbastanza informazioni per dare suggerimenti concreti."
    },
    id: {
        noted: "Dimengerti, terima kasih atas tanggapanmu. Tentang apa lagi yang ingin kamu bahas?",
        notEnough: "Saya belum punya cukup informasi untuk memberikan saran yang spesifik."
    },
    nl: {
        noted: "Begrepen, bedankt voor het delen. Waar wil je verder nog over praten?",
        notEnough: "Ik heb nog niet genoeg informatie om concrete suggesties te geven."
    }
};

function fallbackTextsFor(textsNewestFirst) {
    const detected = detectLanguageFromTexts(textsNewestFirst);
    return FALLBACK_TEXTS[detected?.code] || FALLBACK_TEXTS.en;
}

function cleanAiReply(aiReply, fallbackText) {
    const raw = aiReply?.bot_reply || fallbackText || '';
    const cleaned = cleanBotReplyText(raw) || raw;
    const suggestions = Array.from(new Set([
        ...(Array.isArray(aiReply?.suggested_questions) ? aiReply.suggested_questions : []),
        ...(Array.isArray(aiReply?.options) ? aiReply.options : []),
        ...extractSuggestedQuestionsFromText(raw)
    ]));
    return { bot_reply: cleaned, suggested_questions: suggestions };
}

// Minimum and maximum number of questions before allowing career conclusion
const MIN_QUESTIONS = 10;
const MAX_QUESTIONS = 100;
const CONFIDENCE_THRESHOLD = 75; // 75% match score to allow early conclusion

/**
 * Start a new conversation
 */
router.post('/start', async (req, res) => {
    try {
        const { conversationId, userType = 'high_school', profile = {} } = req.body;

        if (!conversationId) {
            return res.status(400).json({ error: 'conversationId is required' });
        }

        const state = getConversationState(conversationId, userType);
        state.profile = profile;

        const aiReply = await llmScorer.generateAgentChatReply({
            history: [],
            currentMessage: "Xin chào! Bạn có thể giúp gì cho tôi?"
        });

        const cleanedStart = cleanAiReply(aiReply, "Chào bạn! Tôi có thể giúp gì cho bạn hôm nay?");
        const botReply = cleanedStart.bot_reply;
        state.lastQuestionText = botReply;

        res.json({
            success: true,
            conversationId,
            mode: 'initial',
            message: botReply,
            question: {
                id: 'ai_1',
                text: botReply,
                type: 'text',
                is_ai: true,
                options: cleanedStart.suggested_questions || []
            },
            canRefine: false,
            isAiAgent: true,
            minQuestions: MIN_QUESTIONS,
            maxQuestions: MAX_QUESTIONS,
            confidenceThreshold: CONFIDENCE_THRESHOLD
        });
    } catch (error) {
        console.error('Error starting conversation:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * Answer a question - Enhanced with career consultation mode
 */
router.post('/answer', async (req, res) => {
    try {
        const { conversationId, questionId, answer } = req.body;

        if (!conversationId || answer === undefined) {
            return res.status(400).json({ error: 'conversationId and answer are required' });
        }

        const state = getConversationState(conversationId);
        recordAnswer(conversationId, questionId || 'ai_chat', answer, state.lastQuestionText);

        const history = state.answers.map(a => ({
            q: a.question,
            a: a.answer
        }));

        const totalAnswers = state.answers.length + state.refinementAnswers.length;
        
        // Calculate current career scores
        const careerScores = calculateCareerScoresFromAnswers(state.answers);
        
        // Check if user message is a follow-up career question
        const isFollowUpQuestion = llmScorer.isFollowUpCareerQuestion(answer);
        
        // Determine if we should provide career conclusion
        const shouldCheckConclusion = totalAnswers >= 1;
        
        let aiReply;
        let careerConclusion = false;
        let updatedCareers = [];
        
        if (isFollowUpQuestion || shouldCheckConclusion) {
            // Use career consultation mode for follow-up questions
            aiReply = await llmScorer.generateCareerConsultationReply({
                history,
                currentMessage: answer,
                userType: state.userType,
                profile: state.profile,
                careerScores
            });
            
            if (aiReply) {
                careerConclusion = aiReply.career_conclusion || false;
                updatedCareers = aiReply.updated_careers || [];
            }
        } else {
            // Use regular chat mode for regular questions
            aiReply = await llmScorer.generateAgentChatReply({
                history,
                currentMessage: answer
            });
        }

        if (aiReply) {
            const cleanedReply = cleanAiReply(aiReply, '');
            state.lastQuestionText = cleanedReply.bot_reply;
            
            const shouldProvideRecommendations = 
                careerConclusion || 
                Object.keys(careerScores).length > 0;
            
            return res.json({
                success: true,
                conversationId,
                message: cleanedReply.bot_reply,
                question: {
                    id: `ai_${state.answers.length + 1}`,
                    text: cleanedReply.bot_reply,
                    type: 'text',
                    is_ai: true,
                    options: cleanedReply.suggested_questions || []
                },
                completed: false,
                isAiAgent: true,
                careerInfo: {
                    totalAnswers,
                    minQuestions: MIN_QUESTIONS,
                    maxQuestions: MAX_QUESTIONS,
                    careerConclusion,
                    updatedCareers,
                    careerScores: Object.fromEntries(
                        Object.entries(careerScores)
                            .sort((a, b) => b[1] - a[1])
                            .slice(0, 10)
                    )
                },
                shouldProvideRecommendations
            });
        }

        // Fallback
        const fallback = fallbackTextsFor([answer, ...[...history].reverse().map((h) => h.a || '')]).noted;
        res.json({
            success: true,
            conversationId,
            message: fallback,
            question: null,
            completed: false,
            isAiAgent: true,
            careerInfo: {
                totalAnswers,
                minQuestions: MIN_QUESTIONS,
                maxQuestions: MAX_QUESTIONS
            }
        });
    } catch (error) {
        console.error('Error recording answer:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get recommendations (Simplified for General AI)
 */
router.post('/recommendations', async (req, res) => {
    // Với General AI, chúng ta không dùng DB Career, nhưng có thể sinh gợi ý dựa trên chat
    try {
        const { conversationId } = req.body;
        const state = getConversationState(conversationId);
        const history = state.answers.map(a => ({ q: a.question, a: a.answer }));

        const historyLanguage = detectLanguageFromTexts([...[...history].reverse().map((h) => h.a || '')]);
        const aiReply = await llmScorer.generateAgentChatReply({
            history,
            currentMessage: "Dựa trên cuộc trò chuyện của chúng ta, bạn có gợi ý gì cho tôi không?",
            language: historyLanguage
        });

        res.json({
            success: true,
            message: cleanAiReply(aiReply, (FALLBACK_TEXTS[historyLanguage?.code] || FALLBACK_TEXTS.en).notEnough).bot_reply,
            recommendations: [],
            isAiRefined: true
        });
    } catch (error) {
        console.error('Error getting recommendations:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * Start refinement mode - "Chưa hài lòng? Hỏi tiếp"
 */
router.post('/refine', (req, res) => {
    try {
        const { conversationId } = req.body;

        if (!conversationId) {
            return res.status(400).json({ error: 'conversationId is required' });
        }

        if (!canStartRefinement(conversationId)) {
            return res.status(400).json({ error: 'Cannot start refinement at this time' });
        }

        const refinementData = startRefinementMode(conversationId);

        res.json({
            success: true,
            ...refinementData,
            chatBlocked: true
        });
    } catch (error) {
        console.error('Error starting refinement:', error);
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get refinement progress
 */
router.get('/refine/progress/:conversationId', (req, res) => {
    try {
        const { conversationId } = req.params;
        const progress = getRefinementProgress(conversationId);

        res.json({
            success: true,
            ...progress
        });
    } catch (error) {
        console.error('Error getting progress:', error);
        res.status(500).json({ error: error.message });
    }
});

module.exports = router;
