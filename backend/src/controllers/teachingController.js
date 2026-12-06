const agenticWorkflow = require('../services/agenticWorkflow');
const sarvamService = require('../services/sarvamService');
const groqService = require('../services/groqService');
const ragService = require('../services/ragService');
const quizService = require('../services/quizService');
const chapterInsightsService = require('../services/chapterInsightsService');
const languageDetectionService = require('../services/languageDetectionService');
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

function handleAiServiceError(res, error, fallbackMessage) {
  const safeDetail = groqService.sanitizeErrorMessage(error);
  if (error?.status === 429 || error?.isQuotaError || error?.code === 'DAILY_QUOTA_EXHAUSTED' || error?.code === 'RATE_LIMITED') {
    if (error.retryAfterSeconds && Number.isFinite(Number(error.retryAfterSeconds))) {
      res.set('Retry-After', String(Math.ceil(Number(error.retryAfterSeconds))));
    }
    const isDaily = Boolean(error.isDailyQuotaExhausted || error.code === 'DAILY_QUOTA_EXHAUSTED');
    return res.status(429).json({
      success: false,
      errorCode: isDaily ? 'DAILY_QUOTA_EXHAUSTED' : 'RATE_LIMITED',
      isDailyQuotaExhausted: isDaily,
      retryAfterSeconds: error.retryAfterSeconds || null,
      ...(error?.requestedCount !== undefined ? { requestedCount: error.requestedCount } : {}),
      ...(error?.generatedCount !== undefined ? { generatedCount: error.generatedCount } : {}),
      ...(Array.isArray(error?.partialQuestions) && error.partialQuestions.length > 0
        ? { partialQuestions: error.partialQuestions }
        : {}),
      error: isDaily
        ? 'The AI service is temporarily unavailable because its daily usage limit has been reached. Please try again later.'
        : 'The AI service is temporarily busy due to rate limits. Please wait a moment and try again.'
    });
  }

  return res.status(error?.status >= 400 && error?.status < 600 ? error.status : 500).json({
    success: false,
    errorCode: error?.code || 'AI_SERVICE_ERROR',
    ...(error?.requestedCount !== undefined ? { requestedCount: error.requestedCount } : {}),
    ...(error?.generatedCount !== undefined ? { generatedCount: error.generatedCount } : {}),
    ...(Array.isArray(error?.partialQuestions) && error.partialQuestions.length > 0
      ? { partialQuestions: error.partialQuestions }
      : {}),
    error: fallbackMessage,
    details: safeDetail
  });
}

const teachingController = {
  async chat(req, res) {
    try {
      const {
        message,
        classLevel = 3,
        subject = 'Mathematics',
        language = 'English',
        sessionId,
        chapter,
        chapterNumber,
        clearChapter
      } = req.body;

      const sid = sessionId || uuidv4();
      const result = await agenticWorkflow.processMessage(
        sid,
        message.trim(),
        Number(classLevel),
        subject,
        language,
        { chapter, chapterNumber, clearChapter }
      );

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
          ragUsed: Boolean(result.ragUsed),
          answerType: result.answerType || 'general_ai',
          retrievalQuery: result.retrievalQuery || null,
          activeChapter: result.activeChapter || null,
          sources: Array.isArray(result.sources) ? result.sources : [],
          sessionId: sid
        }
      });
    } catch (error) {
      console.error('Chat error:', groqService.sanitizeErrorMessage(error));
      return handleAiServiceError(
        res,
        error,
        'Failed to generate AI response. Please verify your Groq API configuration or try again.'
      );
    }
  },

  async generateQuiz(req, res) {
    try {
      const result = await quizService.generateQuiz(req.body || {});
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Quiz error:', groqService.sanitizeErrorMessage(error));
      return handleAiServiceError(res, error, 'Failed to generate quiz. Please try again.');
    }
  },

  async generateQuizStream(req, res) {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    if (typeof res.flushHeaders === 'function') {
      res.flushHeaders();
    }

    let closed = false;
    res.on('close', () => {
      if (!res.writableFinished) {
        closed = true;
      }
    });

    const sendEvent = (event, payload) => {
      if (closed || res.writableEnded) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const result = await quizService.generateQuiz(req.body || {}, {
        onProgress: (info) => sendEvent('progress', info)
      });
      sendEvent('complete', { success: true, data: result });
      if (!res.writableEnded) res.end();
    } catch (error) {
      const safeDetail = groqService.sanitizeErrorMessage(error);
      console.error('Quiz stream error:', safeDetail);
      const isQuota = Boolean(
        error?.status === 429 ||
        error?.isQuotaError ||
        error?.code === 'DAILY_QUOTA_EXHAUSTED' ||
        error?.code === 'RATE_LIMITED'
      );
      const isDaily = Boolean(error?.isDailyQuotaExhausted || error?.code === 'DAILY_QUOTA_EXHAUSTED');
      sendEvent('quiz_error', {
        success: false,
        status: isQuota ? 429 : (error?.status >= 400 && error?.status < 600 ? error.status : 500),
        errorCode: isQuota ? (isDaily ? 'DAILY_QUOTA_EXHAUSTED' : 'RATE_LIMITED') : (error?.code || 'AI_SERVICE_ERROR'),
        isDailyQuotaExhausted: isDaily,
        retryAfterSeconds: error?.retryAfterSeconds || null,
        requestedCount: error?.requestedCount,
        generatedCount: error?.generatedCount,
        partialQuestions: Array.isArray(error?.partialQuestions) ? error.partialQuestions : undefined,
        error: isQuota
          ? (isDaily
            ? 'The AI service is temporarily unavailable because its daily usage limit has been reached. Please try again later.'
            : 'The AI service is temporarily busy due to rate limits. Please wait a moment and try again.')
          : 'Failed to generate quiz. Please try again.'
      });
      if (!res.writableEnded) res.end();
    }
  },

  async evaluateAnswer(req, res) {
    try {
      const { selectedAnswer, correctAnswer, acceptableAnswers = [], explanation = '', language = 'English', questionType = 'mcq' } = req.body;

      const isCorrect = questionType === 'fill_blank'
        ? quizService.isBlankAnswerCorrect(selectedAnswer, correctAnswer, acceptableAnswers)
        : Number(selectedAnswer) === Number(correctAnswer);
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

  getChapters(req, res) {
    const classLevel = Number(req.query.classLevel || 3);
    const subject = String(req.query.subject || 'Mathematics');
    const info = ragService.getChapters(classLevel, subject);
    res.json({
      success: true,
      data: {
        classLevel,
        subject,
        ...info
      }
    });
  },

  getTopics(req, res) {
    const { classLevel = 3, subject = 'Mathematics', chapter = '' } = req.query;

    const chapterInfo = ragService.getChapters(Number(classLevel), subject);
    if (chapterInfo.hasNcertCoverage && chapterInfo.chapters.length > 0) {
      if (chapter && chapter !== 'all') {
        const cleanTitle = String(chapter).replace(/^Chapter\s+\d+\s*:\s*/i, '').trim();
        const dynamicTopics = [
          cleanTitle,
          `${cleanTitle} practice problems`,
          `${cleanTitle} word problems`,
          `${cleanTitle} key concepts`,
          `${cleanTitle} textbook exercises`
        ].filter(Boolean);
        return res.json({
          success: true,
          data: {
            topics: dynamicTopics,
            classLevel: Number(classLevel),
            subject,
            chapter,
            ncertGrounded: true
          }
        });
      }

      const topChapterTopics = chapterInfo.chapters
        .slice(0, 8)
        .map((c) => String(c.chapter || '').replace(/^Chapter\s+\d+\s*:\s*/i, '').trim())
        .filter(Boolean);
      if (topChapterTopics.length > 0) {
        return res.json({
          success: true,
          data: {
            topics: topChapterTopics,
            classLevel: Number(classLevel),
            subject,
            ncertGrounded: true
          }
        });
      }
    }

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
      const status = Number(error?.statusCode);
      const isRateLimited = status === 429 || /rate\s*limit|too many requests|429/i.test(error?.message || '');
      if (isRateLimited) {
        if (error?.retryAfterSeconds) {
          res.set('Retry-After', String(error.retryAfterSeconds));
        }
        return res.status(429).json({
          success: false,
          code: 'SARVAM_RATE_LIMITED',
          retryAfterSeconds: error?.retryAfterSeconds || null,
          error: sarvamService.sanitizeErrorMessage(error)
        });
      }
      const httpStatus = status >= 400 && status < 600 ? status : 502;
      res.status(httpStatus).json({
        success: false,
        code: 'SARVAM_TRANSLATE_ERROR',
        error: sarvamService.sanitizeErrorMessage(error)
      });
    }
  },

  async detectLanguage(req, res) {
    try {
      const { text = '' } = req.body || {};
      if (typeof text !== 'string') {
        return res.status(400).json({ success: false, error: 'Text must be a string.' });
      }
      if (text.length > 5000) {
        return res.status(400).json({ success: false, error: 'Text must be under 5000 characters.' });
      }
      const result = await languageDetectionService.detectLanguage(text);
      res.json({ success: true, data: result });
    } catch (error) {
      res.status(500).json({
        success: false,
        error: 'Failed to detect language cleanly.'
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
    const quota = typeof groqService.getQuotaStatus === 'function'
      ? groqService.getQuotaStatus()
      : { state: 'ok', retryAfterSeconds: null };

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
        quota,
        sarvam: sarvamService.getStatus(),
        knowledgeBase: ragService.getStats(),
        supportedClasses: [1, 2, 3, 4, 5],
        supportedSubjects: ['Mathematics', 'Science', 'English', 'EVS'],
        supportedLanguages: ['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi']
      }
    });
  },

  getKnowledgeBaseStatus(req, res) {
    res.json({
      success: true,
      data: ragService.getStats()
    });
  },

  getExplorerData(req, res) {
    const classLevel = Number(req.query.classLevel || 3);
    const subject = String(req.query.subject || 'EVS');
    const q = String(req.query.q || '').trim().toLowerCase();

    const stats = ragService.getStats();
    const chapterData = ragService.getChapters(classLevel, subject);
    let chapters = chapterData.chapters || [];
    if (q) {
      chapters = chapters.filter(
        (c) =>
          String(c.chapter || '').toLowerCase().includes(q) ||
          String(c.book || '').toLowerCase().includes(q) ||
          `chapter ${c.chapterNumber}`.includes(q)
      );
    }

    res.json({
      success: true,
      data: {
        stats,
        classLevel,
        subject,
        hasNcertCoverage: chapterData.hasNcertCoverage,
        isMappedScience: Boolean(chapterData.isMappedScience),
        indexedSubject: chapterData.indexedSubject,
        book: chapterData.book,
        chapters
      }
    });
  },

  async getChapterInsights(req, res) {
    try {
      const result = await chapterInsightsService.generateInsights(req.body || {});
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      console.error('Chapter insights error:', groqService.sanitizeErrorMessage(error));
      return handleAiServiceError(res, error, 'Failed to generate chapter insights. Please try again.');
    }
  }
};

module.exports = teachingController;
