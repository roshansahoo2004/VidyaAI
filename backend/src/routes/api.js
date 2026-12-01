const express = require('express');
const router = express.Router();
const teachingController = require('../controllers/teachingController');
const {
  validateTeachingRequest,
  validateQuizRequest,
  validateEvaluateRequest,
  validateTranslateRequest,
  validateTtsRequest
} = require('../middleware/validation');

// Chat with AI teacher (Agentic workflow)
router.post('/chat', validateTeachingRequest, teachingController.chat);

// Generate quiz
router.post('/quiz/generate', validateQuizRequest, teachingController.generateQuiz);

// Evaluate quiz answer
router.post('/quiz/evaluate', validateEvaluateRequest, teachingController.evaluateAnswer);

// Sarvam AI endpoints (Translation, TTS, STT, Status)
router.post('/translate', validateTranslateRequest, teachingController.translateText);
router.post('/tts', validateTtsRequest, teachingController.textToSpeech);
router.post('/stt', teachingController.speechToText);
router.get('/sarvam/status', teachingController.getSarvamStatus);

// Get topics for class and subject
router.get('/topics', teachingController.getTopics);

// System status (Active Groq provider + Sarvam AI status)
router.get('/status', teachingController.getSystemStatus);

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
