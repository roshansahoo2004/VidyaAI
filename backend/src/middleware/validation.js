const VALID_CLASSES = [1, 2, 3, 4, 5];
const VALID_SUBJECTS = ['Mathematics', 'Science', 'English', 'EVS'];
const VALID_LANGUAGES = ['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi'];

function validateTeachingRequest(req, res, next) {
  const { message, classLevel, subject, language } = req.body;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Message is required and must be a non-empty string.' });
  }
  if (message.length > 1000) {
    return res.status(400).json({ success: false, error: 'Message must be under 1000 characters.' });
  }
  if (classLevel !== undefined && !VALID_CLASSES.includes(Number(classLevel))) {
    return res.status(400).json({ success: false, error: `Class must be one of: ${VALID_CLASSES.join(', ')}` });
  }
  if (subject !== undefined && !VALID_SUBJECTS.includes(subject)) {
    return res.status(400).json({ success: false, error: `Subject must be one of: ${VALID_SUBJECTS.join(', ')}` });
  }
  if (language !== undefined && !VALID_LANGUAGES.includes(language)) {
    return res.status(400).json({ success: false, error: `Language must be one of: ${VALID_LANGUAGES.join(', ')}` });
  }
  next();
}

function validateQuizRequest(req, res, next) {
  const { topic, classLevel, subject, language } = req.body;
  if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Topic is required.' });
  }
  if (topic.length > 200) {
    return res.status(400).json({ success: false, error: 'Topic must be under 200 characters.' });
  }
  if (classLevel !== undefined && !VALID_CLASSES.includes(Number(classLevel))) {
    return res.status(400).json({ success: false, error: `Class must be one of: ${VALID_CLASSES.join(', ')}` });
  }
  if (subject !== undefined && !VALID_SUBJECTS.includes(subject)) {
    return res.status(400).json({ success: false, error: `Subject must be one of: ${VALID_SUBJECTS.join(', ')}` });
  }
  if (language !== undefined && !VALID_LANGUAGES.includes(language)) {
    return res.status(400).json({ success: false, error: `Language must be one of: ${VALID_LANGUAGES.join(', ')}` });
  }
  next();
}

function validateEvaluateRequest(req, res, next) {
  const { selectedAnswer, correctAnswer, language } = req.body;
  if (selectedAnswer === undefined || correctAnswer === undefined || Number.isNaN(Number(selectedAnswer)) || Number.isNaN(Number(correctAnswer))) {
    return res.status(400).json({ success: false, error: 'Both selectedAnswer and correctAnswer must be valid option indices.' });
  }
  if (language !== undefined && !VALID_LANGUAGES.includes(language)) {
    return res.status(400).json({ success: false, error: `Language must be one of: ${VALID_LANGUAGES.join(', ')}` });
  }
  next();
}

function validateTranslateRequest(req, res, next) {
  const { text, sourceLanguage, targetLanguage } = req.body;
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Text to translate is required.' });
  }
  if (text.length > 5000) {
    return res.status(400).json({ success: false, error: 'Text must be under 5000 characters.' });
  }
  if (sourceLanguage !== undefined && sourceLanguage !== 'auto' && !VALID_LANGUAGES.includes(sourceLanguage)) {
    return res.status(400).json({ success: false, error: `sourceLanguage must be 'auto' or one of: ${VALID_LANGUAGES.join(', ')}` });
  }
  if (!targetLanguage || !VALID_LANGUAGES.includes(targetLanguage)) {
    return res.status(400).json({ success: false, error: `targetLanguage must be one of: ${VALID_LANGUAGES.join(', ')}` });
  }
  next();
}

function validateTtsRequest(req, res, next) {
  const { text, language } = req.body;
  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Text is required for speech synthesis.' });
  }
  if (text.length > 3000) {
    return res.status(400).json({ success: false, error: 'Text must be under 3000 characters.' });
  }
  if (language !== undefined && !VALID_LANGUAGES.includes(language)) {
    return res.status(400).json({ success: false, error: `Language must be one of: ${VALID_LANGUAGES.join(', ')}` });
  }
  next();
}

module.exports = {
  validateTeachingRequest,
  validateQuizRequest,
  validateEvaluateRequest,
  validateTranslateRequest,
  validateTtsRequest,
  VALID_CLASSES,
  VALID_SUBJECTS,
  VALID_LANGUAGES
};
