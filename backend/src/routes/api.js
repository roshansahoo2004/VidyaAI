const express = require('express');
const router = express.Router();
const teachingController = require('../controllers/teachingController');
const {
  validateTeachingRequest,
  validateQuizRequest,
  validateEvaluateRequest,
  validateTranslateRequest,
  validateTtsRequest,
  validateChapterInsightsRequest
} = require('../middleware/validation');

// Chat with AI teacher (Agentic workflow)
router.post('/chat', validateTeachingRequest, teachingController.chat);

// Generate quiz (standard JSON + progress SSE stream)
router.post('/quiz/generate', validateQuizRequest, teachingController.generateQuiz);
router.post('/quiz/generate-stream', validateQuizRequest, teachingController.generateQuizStream);

// Evaluate quiz answer
router.post('/quiz/evaluate', validateEvaluateRequest, teachingController.evaluateAnswer);

// Sarvam AI endpoints (Translation, Auto Language Detection, TTS, STT, Status)
router.post('/translate', validateTranslateRequest, teachingController.translateText);
router.post('/detect-language', teachingController.detectLanguage);
router.post('/tts', validateTtsRequest, teachingController.textToSpeech);
router.post('/stt', teachingController.speechToText);
router.get('/sarvam/status', teachingController.getSarvamStatus);

// Get NCERT chapters and topics for class and subject
router.get('/chapters', teachingController.getChapters);
router.get('/topics', teachingController.getTopics);

// System status (Active Groq provider + Sarvam AI status + Knowledge Base RAG status)
router.get('/status', teachingController.getSystemStatus);

// Knowledge Base / NCERT RAG index status & Chapter Explorer
router.get('/knowledge-base/status', teachingController.getKnowledgeBaseStatus);
router.get('/knowledge-base/explorer', teachingController.getExplorerData);
router.post('/knowledge-base/chapter-insights', validateChapterInsightsRequest, teachingController.getChapterInsights);

// Get available config (classes, subjects, languages)
router.get('/config', (req, res) => {
  res.json({
    success: true,
    data: {
      classes: [1, 2, 3, 4, 5],
      subjects: ['Mathematics', 'Science', 'English', 'EVS'],
      languages: ['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi']
    }
  });
});

module.exports = router;
