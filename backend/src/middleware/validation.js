const VALID_CLASSES = [1, 2, 3, 4, 5];
const VALID_SUBJECTS = ['Mathematics', 'Science', 'English', 'EVS'];
const VALID_LANGUAGES = ['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi'];

function validateTeachingRequest(req, res, next) {
  const { message, classLevel, subject, language, chapter } = req.body;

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
  if (chapter !== undefined && chapter !== null && typeof chapter !== 'string') {
    return res.status(400).json({ success: false, error: 'Chapter must be a string.' });
  }
  next();
}

function validateChapterInsightsRequest(req, res, next) {
  const { classLevel, subject, chapter, language, mode } = req.body || {};
  if (classLevel !== undefined && !VALID_CLASSES.includes(Number(classLevel))) {
    return res.status(400).json({ success: false, error: `Class must be one of: ${VALID_CLASSES.join(', ')}` });
  }
  if (subject !== undefined && !VALID_SUBJECTS.includes(subject)) {
    return res.status(400).json({ success: false, error: `Subject must be one of: ${VALID_SUBJECTS.join(', ')}` });
  }
  if (!chapter || typeof chapter !== 'string' || chapter.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Chapter name is required.' });
  }
  if (language !== undefined && !VALID_LANGUAGES.includes(language)) {
    return res.status(400).json({ success: false, error: `Language must be one of: ${VALID_LANGUAGES.join(', ')}` });
  }
  if (mode !== undefined && !['summary', 'concepts'].includes(mode)) {
    return res.status(400).json({ success: false, error: 'mode must be summary or concepts.' });
  }
  next();
}

const VALID_COUNTS = [3, 5, 10, 15];
const VALID_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const VALID_QUESTION_TYPES = ['MCQ', 'True/False', 'Fill in the Blanks', 'Mixed'];
const VALID_QUIZ_MODES = ['ncert', 'ai', 'mixed'];

function validateQuizRequest(req, res, next) {
  const {
    topic,
    classLevel,
    subject,
    language,
    count,
    difficulty,
    questionType,
    quizMode,
    chapter,
    weakTopics
  } = req.body;
  if (!topic || typeof topic !== 'string' || topic.trim().length === 0) {
    return res.status(400).json({ success: false, error: 'Topic is required.' });
  }
  if (topic.length > 300) {
    return res.status(400).json({ success: false, error: 'Topic must be under 300 characters.' });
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
  if (count !== undefined && !VALID_COUNTS.includes(Number(count))) {
    return res.status(400).json({ success: false, error: `Count must be one of: ${VALID_COUNTS.join(', ')}` });
  }
  if (difficulty !== undefined && !VALID_DIFFICULTIES.includes(difficulty)) {
    return res.status(400).json({ success: false, error: `Difficulty must be one of: ${VALID_DIFFICULTIES.join(', ')}` });
  }
  if (questionType !== undefined && !VALID_QUESTION_TYPES.includes(questionType)) {
    return res.status(400).json({ success: false, error: `questionType must be one of: ${VALID_QUESTION_TYPES.join(', ')}` });
  }
  if (quizMode !== undefined && !VALID_QUIZ_MODES.includes(quizMode)) {
    return res.status(400).json({ success: false, error: `quizMode must be one of: ${VALID_QUIZ_MODES.join(', ')}` });
  }
  if (chapter !== undefined && chapter !== null && typeof chapter !== 'string') {
    return res.status(400).json({ success: false, error: 'Chapter must be a string.' });
  }
  if (weakTopics !== undefined && !Array.isArray(weakTopics)) {
    return res.status(400).json({ success: false, error: 'weakTopics must be an array.' });
  }
  if (req.body.existingQuestions !== undefined) {
    if (!Array.isArray(req.body.existingQuestions) || req.body.existingQuestions.length > 15) {
      return res.status(400).json({ success: false, error: 'existingQuestions must be an array of at most 15 items.' });
    }
  }
  next();
}

function validateEvaluateRequest(req, res, next) {
  const { selectedAnswer, correctAnswer, language, questionType } = req.body;
  if (questionType === 'fill_blank') {
    if (selectedAnswer === undefined || correctAnswer === undefined) {
      return res.status(400).json({ success: false, error: 'Both selectedAnswer and correctAnswer are required.' });
    }
  } else if (
    selectedAnswer === undefined ||
    correctAnswer === undefined ||
    Number.isNaN(Number(selectedAnswer)) ||
    Number.isNaN(Number(correctAnswer))
  ) {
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
  validateChapterInsightsRequest,
  VALID_CLASSES,
  VALID_SUBJECTS,
  VALID_LANGUAGES
};
