const agenticWorkflow = require('../services/agenticWorkflow');
const sarvamService = require('../services/sarvamService');
const groqService = require('../services/groqService');
const { VALID_LANGUAGES } = require('../middleware/validation');
const { v4: uuidv4 } = require('uuid');

const FEEDBACK_MESSAGES = {
  English: {
    correct: '🎉 Excellent! That is correct!',
    wrong: '😊 Good try! Here is the right answer:'
  },
  Hindi: {
    correct: '🎉 बहुत बढ़िया! बिल्कुल सही जवाब!',
    wrong: '😊 अच्छा प्रयास! सही उत्तर यह है:'
  },
  Punjabi: {
    correct: '🎉 ਬਹੁਤ ਵਧੀਆ! ਬਿਲਕੁਲ ਸਹੀ ਜਵਾਬ!',
    wrong: '😊 ਵਧੀਆ ਕੋਸ਼ਿਸ਼! ਸਹੀ ਜਵਾਬ ਇਹ ਹੈ:'
  },
  Odia: {
    correct: '🎉 ବହୁତ ଭଲ! ସଠିକ୍ ଉତ୍ତର!',
    wrong: '😊 ଭଲ ଚେଷ୍ଟା! ସଠିକ୍ ଉତ୍ତର ହେଉଛି:'
  },
  Bengali: {
    correct: '🎉 দারুণ! একদম সঠিক উত্তর!',
    wrong: '😊 ভালো চেষ্টা! সঠিক উত্তর হলো:'
  },
  Tamil: {
    correct: '🎉 அருமை! சரியான பதில்!',
    wrong: '😊 நல்ல முயற்சி! சரியான பதில்:'
  },
  Telugu: {
    correct: '🎉 అద్భుతం! సరైన సమాధానం!',
    wrong: '😊 మంచి ప్రయత్నం! సరైన సమాధానం:'
  },
  Marathi: {
    correct: '🎉 खूप छान! अगदी बरोबर उत्तर!',
    wrong: '😊 छान प्रयत्न! बरोबर उत्तर हे आहे:'
  }
};

const teachingController = {
  async chat(req, res) {
    try {
      const { message, classLevel = 3, subject = 'Mathematics', language = 'English', sessionId } = req.body;

      const sid = sessionId || uuidv4();
      const result = await agenticWorkflow.processMessage(sid, message.trim(), Number(classLevel), subject, language);

      res.json({
        success: true,
        data: {
          response: result.response,
          intent: result.intent,
          intentSource: result.intentSource || 'rules',
          tasksExecuted: result.tasksExecuted,
          structured: result.structured,
          quiz: result.quizData || null,
          isDemo: result.isDemo,
          sessionId: sid
        }
      });
    } catch (error) {
      console.error('Chat error:', error.message);
      res.status(500).json({
        success: false,
        error: 'Failed to generate AI response. Please verify your Groq API configuration or try again.',
        details: groqService.sanitizeErrorMessage(error)
      });
    }
  },

  async generateQuiz(req, res) {
    try {
      const { topic, classLevel = 3, subject = 'Mathematics', language = 'English' } = req.body;

      let quizData;
      let isDemo = false;

      if (groqService.isAvailable) {
        quizData = await groqService.generateQuiz(topic.trim(), Number(classLevel), subject, language);
      } else {
        quizData = agenticWorkflow.getDemoQuiz(topic.trim(), Number(classLevel), subject, language);
        isDemo = true;
      }

      res.json({
        success: true,
        data: { ...quizData, isDemo, topic: topic.trim() }
      });
    } catch (error) {
      console.error('Quiz error:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to generate quiz.',
        details: error.message
      });
    }
  },

  async evaluateAnswer(req, res) {
    try {
      const { selectedAnswer, correctAnswer, explanation = '', language = 'English' } = req.body;

      const isCorrect = Number(selectedAnswer) === Number(correctAnswer);
      const templates = FEEDBACK_MESSAGES[language] || FEEDBACK_MESSAGES.English;
      const prefix = isCorrect ? templates.correct : templates.wrong;
      const feedback = explanation ? `${prefix} ${explanation}` : prefix;

      res.json({
        success: true,
        data: { isCorrect, feedback }
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Failed to evaluate answer.' });
    }
  },

  getTopics(req, res) {
    const { classLevel = 3, subject = 'Mathematics' } = req.query;

    const topics = {
      Mathematics: {
        1: ['Counting 1-100', 'Addition basics', 'Shapes around us', 'Bigger and smaller', 'Simple patterns'],
        2: ['Addition & Subtraction', 'Skip counting', 'Measuring length', 'Time (hours)', 'Money basics'],
        3: ['Multiplication tables', 'Division basics', 'Fractions intro', 'Geometry shapes', 'Weight & capacity'],
        4: ['Large numbers', 'Factors & multiples', 'Decimals', 'Perimeter & Area', 'Data handling'],
        5: ['LCM & HCF', 'Percentage', 'Profit & Loss', 'Volume', 'Advanced geometry']
      },
      Science: {
        1: ['My body parts', 'Animals around us', 'Plants we see', 'Water everywhere', 'Day and Night'],
        2: ['Living & non-living', 'Food we eat', 'Animal homes', 'Clean & dirty water', 'Push and pull'],
        3: ['States of matter', 'Animal groups', 'Plant parts', 'Solar system intro', 'Sound around us'],
        4: ['Digestive system', 'Food chain', 'Rocks & minerals', 'Force & friction', 'Light & shadows'],
        5: ['Human body systems', 'Ecosystems', 'Simple machines', 'Electricity basics', 'Earth & space']
      },
      English: {
        1: ['Alphabets & sounds', 'Simple words', 'Colors & numbers', 'My family', 'Greetings'],
        2: ['Sentence making', 'Nouns & verbs', 'Opposites', 'Short stories', 'Rhyming words'],
        3: ['Tenses basics', 'Adjectives', 'Short paragraphs', 'Story reading', 'Prepositions'],
        4: ['Essay writing', 'Active voice', 'Comprehension', 'Letter writing', 'Vocabulary building'],
        5: ['Advanced grammar', 'Creative writing', 'Debate skills', 'Poetry analysis', 'Report writing']
      },
      EVS: {
        1: ['My family', 'My school', 'Food we eat', 'Clothes we wear', 'Animals & birds'],
        2: ['Our helpers', 'Plants & trees', 'Water sources', 'Festivals', 'Transport'],
        3: ['Our earth', 'Weather & seasons', 'Maps & directions', 'Community helpers', 'Waste management'],
        4: ['Natural resources', 'States of India', 'Conservation', 'Pollution', 'Cultural heritage'],
        5: ['Environment protection', 'Indian geography', 'Government basics', 'Health & hygiene', 'Sustainable living']
      }
    };

    const subjectTopics = topics[subject] || topics.Mathematics;
    const classTopics = subjectTopics[Number(classLevel)] || subjectTopics[3];

    res.json({
      success: true,
      data: { topics: classTopics, classLevel: Number(classLevel), subject }
    });
  },

  async getSarvamStatus(req, res) {
    const forceRefresh = req.query.refresh === 'true';
    if (sarvamService.isConfigured && (!sarvamService.liveVerified || forceRefresh)) {
      await sarvamService.verifyConnection();
    }
    res.json({
      success: true,
      data: sarvamService.getStatus()
    });
  },

  async translateText(req, res) {
    try {
      const { text, sourceLanguage = 'auto', targetLanguage } = req.body;
      if (!sarvamService.isConfigured) {
        return res.status(503).json({
          success: false,
          error: 'Sarvam AI is not configured. Set SARVAM_API_KEY in backend/.env.'
        });
      }
      const result = await sarvamService.translate(text.trim(), sourceLanguage, targetLanguage);
      res.json({ success: true, data: result });
    } catch (error) {
      res.status(502).json({
        success: false,
        error: sarvamService.sanitizeErrorMessage(error)
      });
    }
  },

  async textToSpeech(req, res) {
    try {
      const { text, language = 'English' } = req.body;
      if (!sarvamService.isConfigured) {
        return res.status(503).json({
          success: false,
          error: 'Sarvam AI TTS is not configured. Use browser speechSynthesis fallback.'
        });
      }
      const result = await sarvamService.textToSpeech(text, language);
      res.json({ success: true, data: result });
    } catch (error) {
      res.status(502).json({
        success: false,
        error: sarvamService.sanitizeErrorMessage(error)
      });
    }
  },

  async speechToText(req, res) {
    try {
      if (!sarvamService.isConfigured) {
        return res.status(503).json({
          success: false,
          error: 'Sarvam AI STT is not configured. Use browser Web Speech API fallback.'
        });
      }

      let audioBuffer = null;
      let mimeType = 'audio/webm';
      let language = 'English';

      if (Buffer.isBuffer(req.body)) {
        audioBuffer = req.body;
        mimeType = req.headers['content-type'] || 'audio/webm';
        language = req.query.language || req.headers['x-language'] || 'English';
      } else if (req.body && typeof req.body.audioBase64 === 'string') {
        const cleanedB64 = req.body.audioBase64.replace(/^data:[^;]+;base64,/, '');
        audioBuffer = Buffer.from(cleanedB64, 'base64');
        mimeType = req.body.mimeType || 'audio/webm';
        language = req.body.language || 'English';
      }

      if (!audioBuffer || audioBuffer.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'Audio recording data is required.'
        });
      }

      if (language !== 'auto' && !VALID_LANGUAGES.includes(language)) {
        return res.status(400).json({
          success: false,
          error: `Language must be 'auto' or one of: ${VALID_LANGUAGES.join(', ')}`
        });
      }

      const result = await sarvamService.speechToText(audioBuffer, { mimeType, language });
      res.json({ success: true, data: result });
    } catch (error) {
      res.status(502).json({
        success: false,
        error: sarvamService.sanitizeErrorMessage(error)
      });
    }
  },

  async getSystemStatus(req, res) {
    if (groqService.isAvailable && !groqService.liveVerified) {
      await groqService.verifyModels();
    }
    if (sarvamService.isConfigured && !sarvamService.liveVerified) {
      await sarvamService.verifyConnection();
    }

    const isLive = groqService.isAvailable && groqService.liveVerified;

    res.json({
      success: true,
      data: {
        provider: groqService.isAvailable ? (isLive ? 'groq' : 'groq-unverified') : 'demo',
        aiMode: isLive ? 'live' : (groqService.isAvailable ? 'error' : 'demo'),
        groqConfigured: groqService.isAvailable,
        liveVerified: groqService.liveVerified,
        model: groqService.isAvailable ? groqService.modelName : null,
        endpoint: groqService.baseUrl,
        lastError: groqService.lastError,
        sarvam: sarvamService.getStatus(),
        supportedClasses: [1, 2, 3, 4, 5],
        supportedSubjects: ['Mathematics', 'Science', 'English', 'EVS'],
        supportedLanguages: ['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi']
      }
    });
  }
};

module.exports = teachingController;
