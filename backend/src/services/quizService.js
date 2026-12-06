const crypto = require('crypto');
const groqService = require('./groqService');
const ragService = require('./ragService');
const sarvamService = require('./sarvamService');
const { VALID_CLASSES, VALID_SUBJECTS, VALID_LANGUAGES } = require('../middleware/validation');

const ALLOWED_COUNTS = [3, 5, 10, 15];
const ALLOWED_DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const ALLOWED_QUESTION_TYPES = ['MCQ', 'True/False', 'Fill in the Blanks', 'Mixed'];
const ALLOWED_QUIZ_MODES = ['ncert', 'ai', 'mixed'];

const TRUE_FALSE_LABELS = {
  English: ['True', 'False'],
  Hindi: ['सही (True)', 'गलत (False)'],
  Punjabi: ['ਸਹੀ (True)', 'ਗ਼ਲਤ (False)'],
  Odia: ['ସତ୍ୟ (True)', 'ମିଥ୍ୟା (False)'],
  Bengali: ['সত্য (True)', 'মিথ্যা (False)'],
  Tamil: ['சரி (True)', 'தவறு (False)'],
  Telugu: ['నిజం (True)', 'అబద్ధం (False)'],
  Marathi: ['बरोबर (True)', 'चूक (False)']
};

const GENERIC_HINT_BY_LANG = {
  English: 'Read the question carefully and think step by step about the core concept.',
  Hindi: 'प्रश्न को ध्यान से पढ़ें और मूल नियम को चरण-दर-चरण सोचें।',
  Punjabi: 'ਪ੍ਰਸ਼ਨ ਨੂੰ ਧਿਆਨ ਨਾਲ ਪੜ੍ਹੋ ਅਤੇ ਕਦਮ-ਦਰ-ਕਦਮ ਸੋਚੋ।',
  Odia: 'ପ୍ରଶ୍ନକୁ ଧ୍ୟାନ ଦେଇ ପଢ଼ନ୍ତୁ ଏବଂ ଧାପେ ଧାପେ ଚିନ୍ତା କରନ୍ତୁ।',
  Bengali: 'প্রশ্নটি মন দিয়ে পড়ো এবং ধাপে ধাপে মূল ধারণাটি ভাবো।',
  Tamil: 'கேள்வியை கவனமாகப் படித்து, படிப்படியாகச் சிந்திக்கவும்.',
  Telugu: 'ప్రశ్నను జాగ్రత్తగా చదివి, అంచెలంచెలుగా ఆలోచించండి.',
  Marathi: 'प्रश्न नीट वाचा आणि पायरी-पायरीने विचार करा.'
};

// Visual textbook prompts that cannot be answered meaningfully without seeing an illustration
const UNGROUNDED_VISUAL_RE = /\b(look at the (?:picture|figure|image|drawing|table|chart|map) (?:below|above|beside|on page)|in the (?:above|below|given) picture|colour the|color the|join the dots|trace the dotted|draw a line from)\b/i;

function normalizeText(raw = '') {
  return groqService.normalizeEducationalText(String(raw || ''))
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeComparisonKey(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/\\(?:times|cdot)/g, '*')
    .replace(/\\(?:div)/g, '/')
    .replace(/[\\${}()[\].,?!:;'"`~*_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenJaccardSimilarity(a = '', b = '') {
  const ta = new Set(normalizeComparisonKey(a).split(' ').filter((w) => w.length > 1));
  const tb = new Set(normalizeComparisonKey(b).split(' ').filter((w) => w.length > 1));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const w of ta) {
    if (tb.has(w)) inter += 1;
  }
  return inter / (ta.size + tb.size - inter);
}

function shuffleWithCorrectIndex(options, correctIndex) {
  const indexed = options.map((text, idx) => ({ text, isCorrect: idx === correctIndex }));
  for (let i = indexed.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    const tmp = indexed[i];
    indexed[i] = indexed[j];
    indexed[j] = tmp;
  }
  const newCorrect = indexed.findIndex((item) => item.isCorrect);
  return {
    options: indexed.map((item) => item.text),
    correctAnswer: newCorrect >= 0 ? newCorrect : 0
  };
}

/**
 * Extracts and evaluates explicit arithmetic equations or standalone expressions (high-precision guard).
 */
function extractVerifiableArithmeticResult(questionText = '') {
  const clean = String(questionText || '')
    .replace(/\\frac\{(\d+)\}\{(\d+)\}/g, '($1/$2)')
    .replace(/\\(?:times|cdot)/g, '*')
    .replace(/\\div/g, '/')
    .replace(/×/g, '*')
    .replace(/÷/g, '/');

  // Match explicit arithmetic expressions like "6 * 4", "$15 + 27$", "84 - 19 = ?", "What is 12 + 8?"
  const exprMatch = clean.match(
    /(?:what\s+is|calculate|find|value\s+of|solve|equals?|\$|\\\(|:)\s*(\d+(?:\.\d+)?)\s*([+\-*/])\s*(\d+(?:\.\d+)?)(?:\s*=\s*(?:_+|\\?[\?a-zA-Z]*|\$))?/i
  );

  // Guard against word-problem sentences with extra numbers that change meaning (e.g. "3 apples... 2 eaten... 4 given")
  const allNumbers = clean.match(/\d+(?:\.\d+)?/g) || [];
  if (exprMatch && allNumbers.length <= 2) {
    const a = Number(exprMatch[1]);
    const op = exprMatch[2];
    const b = Number(exprMatch[3]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      if (op === '+') return Number((a + b).toFixed(4));
      if (op === '-') return Number((a - b).toFixed(4));
      if (op === '*') return Number((a * b).toFixed(4));
      if (op === '/' && b !== 0 && Number.isInteger(a / b)) return a / b;
    }
  }

  return null;
}

function parseNumericToken(text = '') {
  const cleaned = String(text || '')
    .replace(/\$/g, '')
    .replace(/\\(?:\(|\))/g, '')
    .trim();
  if (/^-?\d+(?:\.\d+)?$/.test(cleaned)) {
    return Number(cleaned);
  }
  const fracMatch = cleaned.match(/^(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+)\s*\/\s*(\d+))$/);
  if (fracMatch) {
    const n = Number(fracMatch[1] || fracMatch[3]);
    const d = Number(fracMatch[2] || fracMatch[4]);
    if (d !== 0) return Number((n / d).toFixed(4));
  }
  const leadNum = cleaned.match(/^(-?\d+(?:\.\d+)?)\b/);
  return leadNum ? Number(leadNum[1]) : null;
}

function normalizeBlankToken(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
    .replace(/\\(?:times|cdot)/g, '*')
    .replace(/\\div/g, '/')
    .replace(/[\s]+/g, ' ')
    .replace(/[.,;!?'"`\\$()]/g, '')
    .trim();
}

function buildAcceptableBlankAnswers(primary, extras = []) {
  const out = [];
  const seen = new Set();
  const candidates = [primary, ...(Array.isArray(extras) ? extras : [])];

  const add = (val) => {
    const str = String(val || '').trim();
    if (!str) return;
    const key = normalizeBlankToken(str);
    if (!key || seen.has(key)) return;
    seen.add(key);
    out.push(str);
  };

  for (const c of candidates) {
    add(c);
    // Add simple fraction <-> decimal equivalence when exact
    const mFrac = String(c || '').trim().match(/^(\d+)\s*\/\s*(\d+)$/);
    if (mFrac) {
      const n = Number(mFrac[1]);
      const d = Number(mFrac[2]);
      if (d !== 0) {
        const dec = Number((n / d).toFixed(4));
        if (String(dec).length <= 6) add(String(dec));
      }
    }
  }
  return out;
}

function isBlankAnswerCorrect(userAnswer, correctAnswer, acceptableAnswers = []) {
  const uNorm = normalizeBlankToken(userAnswer);
  if (!uNorm) return false;

  const list = Array.isArray(acceptableAnswers) && acceptableAnswers.length > 0
    ? acceptableAnswers
    : [correctAnswer];

  for (const acc of list) {
    if (normalizeBlankToken(acc) === uNorm) return true;
    // Compare numeric values if both are numeric/fractions
    const uNum = parseNumericToken(userAnswer);
    const aNum = parseNumericToken(acc);
    if (uNum !== null && aNum !== null && Math.abs(uNum - aNum) < 1e-6) {
      return true;
    }
  }
  return false;
}

function isHintLeakingAnswer(hint, questionObj) {
  if (!hint || typeof hint !== 'string') return false;
  const hNorm = normalizeComparisonKey(hint);
  if (!hNorm) return true;
  if (/\b(?:answer is|correct option is|correct answer)\b/i.test(hint)) return true;

  const qTokens = new Set(normalizeComparisonKey(questionObj?.question || '').split(' ').filter(Boolean));
  const hTokens = new Set(hNorm.split(' ').filter(Boolean));

  if (questionObj.type === 'fill_blank') {
    const ansNorm = normalizeComparisonKey(String(questionObj.correctAnswer || ''));
    if (ansNorm.length >= 2 && hNorm.includes(ansNorm) && !qTokens.has(ansNorm)) return true;
    if (ansNorm && hTokens.has(ansNorm) && !qTokens.has(ansNorm)) return true;
  } else if (questionObj.type === 'mcq' && Array.isArray(questionObj.options)) {
    const ansNorm = normalizeComparisonKey(questionObj.options[questionObj.correctAnswer] || '');
    if (!ansNorm) return false;
    if (hNorm === ansNorm) return true;
    if (ansNorm.length >= 4 && hNorm.includes(ansNorm) && !qTokens.has(ansNorm)) return true;
    if (ansNorm.length >= 1 && !qTokens.has(ansNorm) && hTokens.has(ansNorm)) return true;
  }
  return false;
}

class QuizService {
  constructor() {
    this.inFlightRequests = new Map();
  }

  getTypePlan(questionType, count) {
    if (questionType === 'MCQ') return Array(count).fill('mcq');
    if (questionType === 'True/False') return Array(count).fill('true_false');
    if (questionType === 'Fill in the Blanks') return Array(count).fill('fill_blank');

    // Mixed: balanced rotation across MCQ, True/False, and Fill in the Blanks
    const pattern = ['mcq', 'mcq', 'true_false', 'fill_blank', 'mcq'];
    return Array.from({ length: count }, (_, idx) => pattern[idx % pattern.length]);
  }

  normalizeQuestionItem(raw, ctx, rejections = null) {
    const reject = (reason) => {
      if (rejections) rejections[reason] = (rejections[reason] || 0) + 1;
      return null;
    };

    const {
      language = 'English',
      difficulty = 'Medium',
      defaultTopic = 'General',
      sources = [],
      quizMode = 'ncert',
      desiredType = null,
      requireNcertSource = false
    } = ctx;

    const questionText = normalizeText(raw?.question || '');
    if (questionText.length < 8) return reject('too_short');
    if (UNGROUNDED_VISUAL_RE.test(questionText)) return reject('visual_dependency');

    let qType = String(raw?.type || desiredType || 'mcq').toLowerCase().trim();
    if (['true_false', 'true/false', 'boolean', 'tf'].includes(qType)) qType = 'true_false';
    else if (['fill_blank', 'fill_in_the_blanks', 'fill_in_blank', 'blank', 'fib'].includes(qType)) qType = 'fill_blank';
    else qType = 'mcq';

    let options = [];
    let correctAnswer = 0;
    let acceptableAnswers = [];

    if (qType === 'mcq') {
      const rawOpts = Array.isArray(raw?.options) ? raw.options.map((o) => normalizeText(o)).filter(Boolean) : [];
      // Ensure 4 pairwise distinct non-empty options
      const uniqueOpts = [];
      const seenOptKeys = new Set();
      for (const opt of rawOpts) {
        const k = normalizeComparisonKey(opt);
        if (!k || seenOptKeys.has(k)) continue;
        seenOptKeys.add(k);
        uniqueOpts.push(opt);
        if (uniqueOpts.length === 4) break;
      }
      if (uniqueOpts.length !== 4) return reject('mcq_options_invalid');

      let rawCorrectIdx = Number(raw?.correctAnswer);
      if (!Number.isInteger(rawCorrectIdx) || rawCorrectIdx < 0 || rawCorrectIdx > 3) {
        // Check if model returned letter 'A'-'D' or exact option text
        const caStr = String(raw?.correctAnswer ?? '').trim();
        const letterIdx = ['a', 'b', 'c', 'd'].indexOf(caStr.toLowerCase());
        if (letterIdx >= 0) {
          rawCorrectIdx = letterIdx;
        } else {
          const matchIdx = uniqueOpts.findIndex((o) => normalizeComparisonKey(o) === normalizeComparisonKey(caStr));
          if (matchIdx < 0) return reject('mcq_correct_index_invalid');
          rawCorrectIdx = matchIdx;
        }
      }

      // Arithmetic verification check when expression is unambiguous
      const expectedNum = extractVerifiableArithmeticResult(questionText);
      if (expectedNum !== null) {
        const chosenNum = parseNumericToken(uniqueOpts[rawCorrectIdx]);
        if (chosenNum === null || Math.abs(chosenNum - expectedNum) > 1e-6) {
          return reject('mcq_arithmetic_mismatch');
        }
      }

      const shuffled = shuffleWithCorrectIndex(uniqueOpts, rawCorrectIdx);
      options = shuffled.options;
      correctAnswer = shuffled.correctAnswer;
    } else if (qType === 'true_false') {
      const tfLabels = TRUE_FALSE_LABELS[language] || TRUE_FALSE_LABELS.English;
      options = [...tfLabels];
      const caRaw = raw?.correctAnswer;
      if (caRaw === 0 || caRaw === true || /^(true|सही|ਸਹੀ|ସତ୍ୟ|সত্য|சரி|నిజం|बरोबर)/i.test(String(caRaw))) {
        correctAnswer = 0;
      } else if (caRaw === 1 || caRaw === false || /^(false|गलत|ਗ਼ਲਤ|ମିଥ୍ୟା|মিথ্যা|தவறு|అబద్ధం|चूक)/i.test(String(caRaw))) {
        correctAnswer = 1;
      } else {
        return reject('tf_invalid_answer');
      }

      // Programmatic arithmetic check for explicit equality statements like "6 * 4 = 20"
      const tfClean = questionText
        .replace(/\\(?:times|cdot)/g, '*')
        .replace(/\\div/g, '/')
        .replace(/×/g, '*')
        .replace(/÷/g, '/');
      const eqMatch = tfClean.match(/(\d+(?:\.\d+)?)\s*([+\-*/])\s*(\d+(?:\.\d+)?)\s*=\s*(\d+(?:\.\d+)?)/);
      if (eqMatch && (tfClean.match(/\d+(?:\.\d+)?/g) || []).length === 3) {
        const a = Number(eqMatch[1]);
        const op = eqMatch[2];
        const b = Number(eqMatch[3]);
        const claimed = Number(eqMatch[4]);
        let actual = null;
        if (op === '+') actual = a + b;
        else if (op === '-') actual = a - b;
        else if (op === '*') actual = a * b;
        else if (op === '/' && b !== 0 && Number.isInteger(a / b)) actual = a / b;
        if (actual !== null) {
          const isMathematicallyTrue = Math.abs(actual - claimed) < 1e-6;
          if ((correctAnswer === 0) !== isMathematicallyTrue) {
            return reject('tf_arithmetic_mismatch');
          }
        }
      }
    } else {
      // Fill in the blanks
      const blankPrompt = questionText.includes('____') || questionText.includes('___')
        ? questionText
        : `${questionText} (______)`;
      const primaryAns = normalizeText(String(raw?.correctAnswer ?? (Array.isArray(raw?.acceptableAnswers) ? raw.acceptableAnswers[0] : '') ?? ''));
      if (!primaryAns) return reject('fill_missing_answer');

      acceptableAnswers = buildAcceptableBlankAnswers(primaryAns, raw?.acceptableAnswers || []);
      const expectedNum = extractVerifiableArithmeticResult(blankPrompt);
      if (expectedNum !== null) {
        const anyMatch = acceptableAnswers.some((a) => {
          const n = parseNumericToken(a);
          return n !== null && Math.abs(n - expectedNum) < 1e-6;
        });
        if (!anyMatch) return reject('fill_arithmetic_mismatch');
      }
      correctAnswer = primaryAns;
      options = [];
    }

    const explanation = normalizeText(raw?.explanation || '') || (
      qType === 'fill_blank'
        ? `${correctAnswer}`
        : `${options[correctAnswer]}`
    );

    const itemTopic = normalizeText(raw?.topic || defaultTopic) || defaultTopic;
    const itemDiff = ALLOWED_DIFFICULTIES.includes(raw?.difficulty) ? raw.difficulty : difficulty;

    // Source verification (STRICT: only attach verified retrieved metadata, never fabricate)
    let sourceType = 'ai_generated';
    let sourceBadge = 'AI Generated';
    let sourceMetadata = null;

    const srcIdx = Number(raw?.sourceIndex);
    const validSrcIdx = quizMode !== 'ai' && Number.isInteger(srcIdx) && srcIdx >= 1 && srcIdx <= sources.length;
    if (requireNcertSource && sources.length > 0 && !validSrcIdx) {
      return reject('missing_ncert_source_index');
    }
    if (validSrcIdx) {
      const matchedSource = sources[srcIdx - 1];
      sourceMetadata = {
        book: matchedSource.book,
        chapter: matchedSource.chapter,
        chapterNumber: matchedSource.chapterNumber,
        page: matchedSource.page,
        sourceFile: matchedSource.sourceFile,
        classLevel: matchedSource.classLevel,
        subject: matchedSource.subject,
        excerpt: matchedSource.excerpt,
        score: matchedSource.score
      };

      // Only badge as NCERT Exercise if the chunk actually has textbook exercise cues and model derived from it
      if (raw?.derivedFromExercise === true && matchedSource.hasExerciseCue) {
        sourceType = 'ncert_exercise';
        sourceBadge = 'NCERT Exercise';
      } else {
        sourceType = 'ncert_grounded';
        sourceBadge = 'NCERT Grounded';
      }
    }

    const candidateObj = {
      id: raw?.id || `q_${crypto.randomBytes(4).toString('hex')}`,
      question: qType === 'fill_blank' && !questionText.includes('___') ? `${questionText} _____` : questionText,
      type: qType,
      options,
      correctAnswer,
      acceptableAnswers: qType === 'fill_blank' ? acceptableAnswers : undefined,
      explanation,
      hint: '',
      topic: itemTopic,
      difficulty: itemDiff,
      sourceType,
      sourceBadge,
      sourceMetadata
    };

    const rawHint = normalizeText(raw?.hint || '');
    candidateObj.hint = !rawHint || isHintLeakingAnswer(rawHint, candidateObj)
      ? (GENERIC_HINT_BY_LANG[language] || GENERIC_HINT_BY_LANG.English)
      : rawHint;

    return candidateObj;
  }

  deduplicateQuestions(items, existingStems = [], rejections = null) {
    const kept = [];
    const seenStems = [...existingStems];
    for (const item of items) {
      const norm = normalizeComparisonKey(item.question);
      if (!norm) continue;
      const isDup = seenStems.some((prev) => prev === norm || tokenJaccardSimilarity(prev, norm) >= 0.85);
      if (isDup) {
        if (rejections) rejections.duplicate_question = (rejections.duplicate_question || 0) + 1;
        continue;
      }
      seenStems.push(norm);
      kept.push(item);
    }
    return kept;
  }

  buildQuizPrompt({
    topic,
    classLevel,
    subject,
    language,
    chapter,
    count,
    difficulty,
    typePlan,
    quizMode,
    ncertQuota = null,
    sources,
    contextBlock,
    weakTopics = [],
    avoidQuestions = []
  }) {
    const typeCounts = typePlan.reduce((acc, t) => {
      acc[t] = (acc[t] || 0) + 1;
      return acc;
    }, {});

    const typeDesc = Object.entries(typeCounts)
      .map(([k, v]) => `${v} ${k === 'mcq' ? 'MCQ (4 distinct options)' : k === 'true_false' ? 'True/False (type: "true_false")' : 'Fill in the Blanks (type: "fill_blank")'}`)
      .join(', ');

    const difficultyNote = {
      Easy: `Simple, foundational recall and single-step understanding suitable for early Class ${classLevel}.`,
      Medium: `Standard Class ${classLevel} conceptual application and reasoning.`,
      Hard: `Challenging multi-step reasoning or word problems strictly appropriate for Class ${classLevel}.`
    }[difficulty] || `Standard Class ${classLevel} level.`;

    const tfLabels = TRUE_FALSE_LABELS[language] || TRUE_FALSE_LABELS.English;
    const weakNote = Array.isArray(weakTopics) && weakTopics.length > 0
      ? `\nFocus specifically on strengthening these student weak concepts: ${weakTopics.join(', ')}.`
      : '';
    const avoidNote = avoidQuestions.length > 0
      ? `\nDo NOT repeat or closely rephrase any of these already-generated questions:\n- ${avoidQuestions.slice(0, 15).join('\n- ')}`
      : '';

    const hasRagSources = sources.length > 0 && quizMode !== 'ai';
    const effectiveNcertTarget =
      quizMode === 'mixed' && hasRagSources
        ? (Number.isInteger(ncertQuota) ? Math.min(count, Math.max(0, ncertQuota)) : Math.max(1, Math.ceil(count * 0.6)))
        : (quizMode === 'ncert' && hasRagSources ? count : 0);

    let modeInstruction = '';
    if (quizMode === 'ncert' && hasRagSources) {
      modeInstruction = `GROUNDING REQUIREMENT (NCERT Based):
- Ground EVERY question strictly in the numbered NCERT textbook excerpts below ([Source 1]..[Source ${sources.length}]).
- Set "sourceIndex" to an integer 1..${sources.length} of the excerpt used.
- Whenever a [Source k] excerpt contains a complete, self-contained textbook exercise problem ("Let us Do", "Try", question/fill-in/calculation with all numbers or text present), you may adapt it into an MCQ/question without changing its educational meaning and set "derivedFromExercise": true. NEVER use exercises that depend on missing pictures ("see picture below"). For conceptual questions derived from textbook explanations, set "derivedFromExercise": false.`;
    } else if (quizMode === 'mixed' && hasRagSources && effectiveNcertTarget > 0) {
      const aiSlots = count - effectiveNcertTarget;
      modeInstruction = `MODE REQUIREMENT (Mixed NCERT + AI Practice):
- Ground ${effectiveNcertTarget} question(s) in the numbered NCERT excerpts below (set "sourceIndex": 1..${sources.length}; set "derivedFromExercise": true ONLY when directly adapted from a complete self-contained exercise inside that excerpt).
- Generate the remaining ${aiSlots} question(s) as complementary Class ${classLevel} practice questions on "${topic}" (set "sourceIndex": null, "derivedFromExercise": false).`;
    } else {
      modeInstruction = `MODE REQUIREMENT (AI Generated Practice):
- Generate original, curriculum-aligned questions appropriate for Class ${classLevel} ${subject} on "${topic}".
- Set "sourceIndex": null and "derivedFromExercise": false for all questions.`;
    }

    const ragSection = hasRagSources && (quizMode === 'ncert' || effectiveNcertTarget > 0)
      ? `\n\nVERIFIED NCERT TEXTBOOK EXCERPTS (${sources[0]?.book || ''}):\n${contextBlock}`
      : '';

    return `Create exactly ${count} educational quiz questions for a Class ${classLevel} student (age ${classLevel + 5}).
Subject: ${subject}${chapter && chapter !== 'all' ? ` | Chapter: ${chapter}` : ''}
Topic Focus: ${topic}
Target Language: ${language} (Write EVERY question, option, hint, explanation, and topic label in ${language}; preserve LaTeX math inside $...$ cleanly.)
Difficulty: ${difficulty} — ${difficultyNote}
Required Question Type Breakdown (${count} total): ${typeDesc}.${weakNote}${avoidNote}

${modeInstruction}${ragSection}

Return ONLY valid JSON matching this schema:
{
  "quiz": [
    {
      "question": "complete self-contained question in ${language} (use _____ for fill_blank)",
      "type": "mcq | true_false | fill_blank",
      "options": ["opt A", "opt B", "opt C", "opt D"],
      "correctAnswer": 0,
      "acceptableAnswers": ["primary answer", "equivalent answer"],
      "explanation": "clear step-by-step explanation in ${language}",
      "hint": "helpful clue in ${language} that NEVER reveals or contains the answer",
      "topic": "short 2-4 word subtopic name in ${language}",
      "difficulty": "${difficulty}",
      "sourceIndex": ${hasRagSources ? '1' : 'null'},
      "derivedFromExercise": false
    }
  ]
}

Strict Rules:
1. Return exactly ${count} distinct questions matching the requested type breakdown.
2. For "mcq": provide exactly 4 distinct plausible options and integer "correctAnswer" (0, 1, 2, or 3).
3. For "true_false": set "options" to ${JSON.stringify(tfLabels)} and "correctAnswer" to 0 (for True) or 1 (for False).
4. For "fill_blank": set "options" to [], "correctAnswer" to the exact concise answer string (not an index), and "acceptableAnswers" to 1-3 equivalent valid answers.
5. Double-check every arithmetic calculation and answer choice before responding.
6. Never include the answer inside "hint".
7. Never reference invisible illustrations or charts.`;
  }

  parseQuizJsonResilient(rawText) {
    const repaired = groqService.repairJsonString(rawText);
    try {
      const parsed = JSON.parse(repaired);
      if (parsed && Array.isArray(parsed.quiz)) {
        return parsed.quiz;
      }
    } catch {
      // Fall back to balanced object extraction inside `"quiz": [` array
    }

    const startIdx = repaired.indexOf('[');
    if (startIdx >= 0) {
      const items = [];
      let depth = 0;
      let objStart = -1;
      let inStr = false;
      let escaped = false;

      for (let i = startIdx + 1; i < repaired.length; i++) {
        const ch = repaired[i];
        if (inStr) {
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === '"') inStr = false;
          continue;
        }
        if (ch === '"') {
          inStr = true;
          continue;
        }
        if (ch === '{') {
          if (depth === 0) objStart = i;
          depth += 1;
        } else if (ch === '}') {
          depth -= 1;
          if (depth === 0 && objStart >= 0) {
            const slice = repaired.slice(objStart, i + 1);
            try {
              const obj = JSON.parse(slice);
              if (obj && typeof obj.question === 'string') {
                items.push(obj);
              }
            } catch {
              // Ignore broken single item
            }
            objStart = -1;
          }
        }
      }
      if (items.length > 0) {
        return items;
      }
    }

    throw new Error('Invalid quiz JSON payload returned by Groq');
  }

  async callBatchGenerate(params, rejections = null) {
    const systemPrompt = groqService.buildSystemPrompt(
      params.classLevel,
      params.subject,
      params.language,
      params.sources.length > 0 && params.quizMode !== 'ai' && (params.ncertQuota === null || params.ncertQuota > 0)
    );
    const userPrompt = this.buildQuizPrompt(params);
    const maxTokens = Math.min(6000, Math.max(2800, params.count * 500));

    const rawText = await groqService.callChatCompletion(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      { temperature: 0.45, jsonMode: true, maxTokens, timeoutMs: 28000 }
    );

    const rawQuizItems = this.parseQuizJsonResilient(rawText);

    const normalized = [];
    for (let i = 0; i < rawQuizItems.length; i++) {
      const desiredType = params.typePlan[i] || params.typePlan[0] || 'mcq';
      const item = this.normalizeQuestionItem(rawQuizItems[i], {
        language: params.language,
        difficulty: params.difficulty,
        defaultTopic: params.topic,
        sources: params.sources,
        quizMode: params.quizMode,
        desiredType,
        requireNcertSource: Boolean(params.requireNcertSource)
      }, rejections);
      if (item) normalized.push(item);
    }
    return { rawCount: rawQuizItems.length, validItems: normalized };
  }

  /**
   * Sanitizes previously preserved questions when resuming an interrupted quiz generation.
   */
  sanitizeExistingQuestions(existingQuestions = []) {
    if (!Array.isArray(existingQuestions)) return [];
    const kept = [];
    const seen = new Set();
    for (const q of existingQuestions) {
      if (!q || typeof q.question !== 'string' || q.question.trim().length < 8) continue;
      const key = normalizeComparisonKey(q.question);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      kept.push(q);
      if (kept.length >= 15) break;
    }
    return kept;
  }

  /**
   * Generates a validated, NCERT-grounded or AI-generated multilingual quiz with incremental progress & bounded recovery.
   */
  async generateQuiz(rawParams = {}, { onProgress = null } = {}) {
    const topic = String(rawParams.topic || '').trim() || 'General Practice';
    const classLevel = VALID_CLASSES.includes(Number(rawParams.classLevel)) ? Number(rawParams.classLevel) : 3;
    const subject = VALID_SUBJECTS.includes(rawParams.subject) ? rawParams.subject : 'Mathematics';
    const language = VALID_LANGUAGES.includes(rawParams.language) ? rawParams.language : 'English';
    const chapter = String(rawParams.chapter || '').trim();
    const chapterNumber = rawParams.chapterNumber ?? null;
    const count = ALLOWED_COUNTS.includes(Number(rawParams.count)) ? Number(rawParams.count) : 5;
    const difficulty = ALLOWED_DIFFICULTIES.includes(rawParams.difficulty) ? rawParams.difficulty : 'Medium';
    const questionType = ALLOWED_QUESTION_TYPES.includes(rawParams.questionType) ? rawParams.questionType : 'MCQ';
    const quizMode = ALLOWED_QUIZ_MODES.includes(rawParams.quizMode) ? rawParams.quizMode : 'ncert';
    const weakTopics = Array.isArray(rawParams.weakTopics)
      ? rawParams.weakTopics.map((w) => String(w || '').trim()).filter(Boolean).slice(0, 6)
      : [];
    const preCollected = this.sanitizeExistingQuestions(rawParams.existingQuestions).slice(0, count);

    // Deduplicate concurrent identical requests to avoid redundant LLM/RAG calls
    const reqKey = JSON.stringify({
      topic,
      classLevel,
      subject,
      language,
      chapter,
      chapterNumber,
      count,
      difficulty,
      questionType,
      quizMode,
      weakTopics,
      existingCount: preCollected.length
    });
    if (!onProgress && this.inFlightRequests.has(reqKey)) {
      return this.inFlightRequests.get(reqKey);
    }

    const emit = (payload) => {
      if (typeof onProgress === 'function') {
        try {
          onProgress(payload);
        } catch {
          // Ignore progress listener errors
        }
      }
    };

    const workPromise = (async () => {
      const hasCoverage = ragService.hasCoverageFor(classLevel, subject);
      let ragResult = {
        ragUsed: false,
        ncertCoverageAvailable: hasCoverage,
        reason: quizMode === 'ai' ? 'ai_mode_selected' : 'no_ncert_books_for_subject',
        sources: [],
        contextBlock: '',
        retrievalQuery: null
      };

      if (quizMode !== 'ai' && hasCoverage) {
        ragResult = await ragService.retrieveQuizContext({
          topic,
          classLevel,
          subject,
          chapter,
          chapterNumber,
          language,
          topK: Math.min(8, Math.max(4, Math.ceil(count * 0.75)))
        });
      }

      const effectiveMode =
        !groqService.isAvailable
          ? 'demo'
          : quizMode === 'ai'
            ? 'ai'
            : ragResult.ragUsed
              ? quizMode
              : 'ai';

      const fallbackToGeneralAi = quizMode !== 'ai' && !ragResult.ragUsed;

      if (!groqService.isAvailable) {
        const demoQuiz = this.getDemoQuiz({
          topic,
          classLevel,
          subject,
          language,
          count,
          difficulty,
          questionType
        });
        emit({ stage: 'ready', collectedCount: demoQuiz.length, requestedCount: count, remainingCount: 0 });
        return {
          quiz: demoQuiz,
          isDemo: true,
          ragUsed: false,
          ncertCoverageAvailable: hasCoverage,
          requestedMode: quizMode,
          effectiveMode: 'demo',
          fallbackToGeneralAi,
          coverageNoticeReason: hasCoverage ? (ragResult.ragUsed ? null : ragResult.reason) : 'no_ncert_books_for_subject',
          sources: [],
          classLevel,
          subject,
          chapter: chapter || null,
          topic,
          difficulty,
          questionType,
          language
        };
      }

      const fullTypePlan = this.getTypePlan(questionType, count);
      let collected = [...preCollected];
      const existingStems = collected.map((q) => normalizeComparisonKey(q.question)).filter(Boolean);
      const rejections = {};
      let rawGeneratedTotal = 0;

      const totalNcertTarget =
        effectiveMode === 'mixed' && ragResult.sources.length > 0
          ? Math.ceil(count * 0.6)
          : effectiveMode === 'ncert' && ragResult.sources.length > 0
            ? count
            : 0;

      const countNcertCollected = () =>
        collected.filter((q) => q.sourceType === 'ncert_exercise' || q.sourceType === 'ncert_grounded').length;

      emit({
        stage: collected.length > 0 ? 'recovering' : 'generating',
        collectedCount: collected.length,
        requestedCount: count,
        remainingCount: Math.max(0, count - collected.length)
      });

      const initialRemaining = Math.max(0, count - collected.length);
      if (initialRemaining > 0) {
        const batchSizes = initialRemaining > 10
          ? [5, 5, initialRemaining - 10]
          : initialRemaining > 5
            ? [5, initialRemaining - 5]
            : [initialRemaining];

        let cursor = collected.length;
        for (const bSize of batchSizes) {
          if (bSize <= 0 || collected.length >= count) break;
          const slicePlan = fullTypePlan.slice(cursor, cursor + bSize);
          cursor += bSize;
          const remainingNcertNeed = Math.max(0, totalNcertTarget - countNcertCollected());
          const batchNcertQuota = effectiveMode === 'mixed'
            ? Math.min(bSize, remainingNcertNeed)
            : effectiveMode === 'ncert' && ragResult.sources.length > 0
              ? bSize
              : 0;

          try {
            const { rawCount, validItems } = await this.callBatchGenerate({
              topic,
              classLevel,
              subject,
              language,
              chapter,
              count: bSize,
              difficulty,
              typePlan: slicePlan.length === bSize ? slicePlan : this.getTypePlan(questionType, bSize),
              quizMode: effectiveMode,
              ncertQuota: batchNcertQuota,
              requireNcertSource: effectiveMode === 'ncert' && ragResult.sources.length > 0,
              sources: ragResult.sources,
              contextBlock: ragResult.contextBlock,
              weakTopics,
              avoidQuestions: collected.map((q) => q.question)
            }, rejections);
            rawGeneratedTotal += rawCount;
            const deduped = this.deduplicateQuestions(validItems, existingStems, rejections);
            collected.push(...deduped);
            for (const q of deduped) {
              existingStems.push(normalizeComparisonKey(q.question));
            }
          } catch (batchErr) {
            if (collected.length > 0) {
              batchErr.partialQuestions = collected.slice(0, count);
              batchErr.generatedCount = batchErr.partialQuestions.length;
              batchErr.requestedCount = count;
            }
            console.log('[QuizService]', JSON.stringify({
              topic,
              classLevel,
              subject,
              language,
              requestedMode: quizMode,
              effectiveMode,
              requestedCount: count,
              existingCount: preCollected.length,
              rawGenerated: rawGeneratedTotal,
              validCount: collected.length,
              rejections,
              error: batchErr.code || 'BATCH_ERROR'
            }));
            throw batchErr;
          }

          emit({
            stage: collected.length >= count ? 'ready' : 'progress',
            collectedCount: Math.min(collected.length, count),
            requestedCount: count,
            remainingCount: Math.max(0, count - collected.length)
          });
        }
      }

      // Bounded automatic missing-question recovery (up to 2 passes for ONLY remainingCount)
      const MAX_REGEN_ATTEMPTS = 2;
      for (let regenAttempt = 0; regenAttempt < MAX_REGEN_ATTEMPTS && collected.length < count; regenAttempt++) {
        const missing = count - collected.length;
        emit({
          stage: 'recovering',
          collectedCount: collected.length,
          requestedCount: count,
          remainingCount: missing
        });

        try {
          const regenPlan = fullTypePlan.slice(collected.length, collected.length + missing);
          const remainingNcertNeed = Math.max(0, totalNcertTarget - countNcertCollected());
          // In Mixed mode, if first NCERT pass fell short, fill remaining slots cleanly with AI-generated if NCERT is exhausted
          const regenNcertQuota = effectiveMode === 'mixed'
            ? (regenAttempt === 0 ? Math.min(missing, remainingNcertNeed) : 0)
            : (effectiveMode === 'ncert' && ragResult.sources.length > 0 ? missing : 0);

          const { rawCount, validItems } = await this.callBatchGenerate({
            topic,
            classLevel,
            subject,
            language,
            chapter,
            count: missing,
            difficulty,
            typePlan: regenPlan.length === missing ? regenPlan : this.getTypePlan(questionType, missing),
            quizMode: effectiveMode,
            ncertQuota: regenNcertQuota,
            requireNcertSource: effectiveMode === 'ncert' && ragResult.sources.length > 0,
            sources: ragResult.sources,
            contextBlock: ragResult.contextBlock,
            weakTopics,
            avoidQuestions: collected.map((q) => q.question)
          }, rejections);
          rawGeneratedTotal += rawCount;
          const deduped = this.deduplicateQuestions(validItems, existingStems, rejections);
          collected.push(...deduped);
          for (const q of deduped) {
            existingStems.push(normalizeComparisonKey(q.question));
          }

          emit({
            stage: collected.length >= count ? 'ready' : 'progress',
            collectedCount: Math.min(collected.length, count),
            requestedCount: count,
            remainingCount: Math.max(0, count - collected.length)
          });
        } catch (regenErr) {
          const isQuotaErr = Boolean(
            regenErr?.status === 429 ||
            regenErr?.isQuotaError ||
            regenErr?.code === 'DAILY_QUOTA_EXHAUSTED' ||
            regenErr?.code === 'RATE_LIMITED'
          );
          if (collected.length > 0) {
            regenErr.partialQuestions = collected.slice(0, count);
            regenErr.generatedCount = regenErr.partialQuestions.length;
            regenErr.requestedCount = count;
          }
          if (isQuotaErr || collected.length === 0) {
            throw regenErr;
          }
          break;
        }
      }

      const rejectedCount = Object.values(rejections).reduce((s, n) => s + n, 0);
      console.log('[QuizService]', JSON.stringify({
        topic,
        classLevel,
        subject,
        language,
        requestedMode: quizMode,
        effectiveMode,
        requestedCount: count,
        existingCount: preCollected.length,
        rawGenerated: rawGeneratedTotal,
        rejectedCount,
        rejections,
        finalCount: Math.min(collected.length, count)
      }));

      if (collected.length < count) {
        const incompleteErr = new Error(
          `Generated only ${collected.length} of ${count} valid unique questions. Please retry.`
        );
        incompleteErr.status = 502;
        incompleteErr.code = 'INCOMPLETE_QUIZ';
        incompleteErr.requestedCount = count;
        incompleteErr.generatedCount = collected.length;
        incompleteErr.partialQuestions = collected;
        throw incompleteErr;
      }

      const finalQuiz = collected.slice(0, count);
      emit({ stage: 'ready', collectedCount: finalQuiz.length, requestedCount: count, remainingCount: 0 });

      const groundedSourcesMap = new Map();
      for (const q of finalQuiz) {
        if (q.sourceMetadata) {
          const k = `${q.sourceMetadata.sourceFile}:${q.sourceMetadata.page}`;
          if (!groundedSourcesMap.has(k)) {
            groundedSourcesMap.set(k, q.sourceMetadata);
          }
        }
      }

      const anyGrounded = finalQuiz.some((q) => q.sourceType === 'ncert_exercise' || q.sourceType === 'ncert_grounded');

      return {
        quiz: finalQuiz,
        isDemo: false,
        ragUsed: anyGrounded,
        ncertCoverageAvailable: hasCoverage,
        requestedMode: quizMode,
        effectiveMode,
        fallbackToGeneralAi,
        coverageNoticeReason: !hasCoverage
          ? 'no_ncert_books_for_subject'
          : fallbackToGeneralAi
            ? ragResult.reason
            : null,
        sources: [...groundedSourcesMap.values()],
        classLevel,
        subject,
        chapter: chapter || null,
        topic,
        difficulty,
        questionType,
        language
      };
    })();

    if (!onProgress) {
      this.inFlightRequests.set(reqKey, workPromise);
    }
    try {
      return await workPromise;
    } finally {
      if (!onProgress) {
        this.inFlightRequests.delete(reqKey);
      }
    }
  }

  /**
   * Generates multilingual offline Demo Mode questions strictly labeled `Demo Question`
   * (never mislabeled NCERT Grounded or NCERT Exercise).
   */
  getDemoQuiz({ topic = 'Practice', classLevel = 3, subject = 'Mathematics', language = 'English', count = 3, difficulty = 'Medium', questionType = 'MCQ' } = {}) {
    const tfLabels = TRUE_FALSE_LABELS[language] || TRUE_FALSE_LABELS.English;
    const isHi = language === 'Hindi';
    const isBn = language === 'Bengali';
    const typePlan = this.getTypePlan(questionType, count);

    const mcqBank = {
      Mathematics: classLevel <= 2
        ? [
            {
              question: isHi ? `${topic}: $3 + 2$ का मान क्या होगा?` : isBn ? `${topic}: $3 + 2$ কত হয়?` : `${topic}: What is $3 + 2$?`,
              options: ['4', '5', '6', '7'],
              correctAnswer: 1,
              explanation: isHi ? '$3 + 2 = 5$ होता है।' : isBn ? '$3 + 2 = 5$ হয়।' : '$3 + 2 = 5$.',
              hint: isHi ? '3 से आगे 2 गिनें।' : isBn ? '3-এর পর 2 ঘর গুনো।' : 'Count 2 steps forward from 3.'
            },
            {
              question: isHi ? 'इनमें से किस आकार के 3 कोने होते हैं?' : isBn ? 'নিচের কোন আকারটির ৩টি কোণ আছে?' : 'Which shape has 3 sides and 3 corners?',
              options: isHi ? ['वृत्त', 'त्रिभुज', 'वर्ग', 'आयत'] : isBn ? ['বৃত্ত', 'ত্রিভুজ', 'বর্গক্ষেत्र', 'আয়তক্ষেত্র'] : ['Circle', 'Triangle', 'Square', 'Rectangle'],
              correctAnswer: 1,
              explanation: isHi ? 'त्रिभुज में 3 भुजाएँ और 3 कोने होते हैं।' : isBn ? 'ত্রিভুজের ৩টি বাহু ও ৩টি কোণ থাকে।' : 'A triangle has 3 sides and 3 corners.',
              hint: isHi ? 'नाम में "त्रि" (तीन) छुपा है।' : isBn ? 'নামটির শুরুতে তিন সংখ্যাটির ইঙ্গিত আছে।' : 'Think of a three-sided shape like a slice of sandwich.'
            },
            {
              question: isHi ? '$10 - 4$ कितना होता है?' : isBn ? '$10 - 4$ সমান কত?' : 'What is $10 - 4$?',
              options: ['5', '6', '7', '8'],
              correctAnswer: 1,
              explanation: isHi ? '10 में से 4 घटाने पर 6 बचता है।' : isBn ? '10 থেকে 4 বাদ দিলে 6 থাকে।' : 'Subtracting 4 from 10 leaves 6.',
              hint: isHi ? '10 से 4 पीछे गिनें।' : isBn ? '10 থেকে 4 ঘর পিছিয়ে গুনো।' : 'Count backwards 4 steps from 10.'
            }
          ]
        : [
            {
              question: isHi ? `${topic}: $6 \\times 4$ का मान क्या है?` : isBn ? `${topic}: $6 \\times 4$ কত হয়?` : `${topic}: What is $6 \\times 4$?`,
              options: ['20', '24', '28', '18'],
              correctAnswer: 1,
              explanation: isHi ? '$6 \\times 4 = 24$ होता है।' : isBn ? '$6 \\times 4 = 24$ হয়।' : '6 groups of 4 equal 24.',
              hint: isHi ? '6 को 4 बार जोड़कर देखें।' : isBn ? '6-কে 4 বার যোগ করে দেখো।' : 'Add 6 four times.'
            },
            {
              question: isHi ? '4 बराबर टुकड़ों में से 1 टुकड़ा किस भिन्न से दिखाया जाता है?' : isBn ? '৪টি সমান ভাগের ১টি ভাগকে কোন ভগ্নাংশে লেখা হয়?' : '1 equal part out of 4 equal parts is written as which fraction?',
              options: ['$\\frac{1}{2}$', '$\\frac{1}{3}$', '$\\frac{1}{4}$', '$\\frac{3}{4}$'],
              correctAnswer: 2,
              explanation: isHi ? 'कुल 4 भागों में से 1 भाग = $\\frac{1}{4}$।' : isBn ? 'মোট ৪টি ভাগের ১টি ভাগ = $\\frac{1}{4}$।' : '1 part out of 4 equal parts is $\\frac{1}{4}$.',
              hint: isHi ? 'नीचे कुल भाग (4) लिखा जाता है।' : isBn ? 'নিচের সংখ্যায় মোট সমান ভাগ (4) থাকে।' : 'The denominator tells the total equal parts.'
            },
            {
              question: isHi ? '1 किलोग्राम में कितने ग्राम होते हैं?' : isBn ? '১ কিলোগ্রামে কত গ্রাম হয়?' : 'How many grams equal 1 kilogram?',
              options: ['100 g', '500 g', '1000 g', '10 g'],
              correctAnswer: 2,
              explanation: isHi ? '1 किलोग्राम = 1000 ग्राम।' : isBn ? '১ কিলোগ্রাম = ১০০০ গ্রাম।' : '1 kilogram equals 1000 grams.',
              hint: isHi ? '"किलो" का अर्थ हज़ार होता है।' : isBn ? '"কিলো" মানে এক হাজার।' : '"Kilo" means one thousand.'
            }
          ],
      Science: [
        {
          question: isHi ? `${topic}: हरे पौधे भोजन बनाने के लिए क्या उपयोग करते हैं?` : isBn ? `${topic}: সবুজ গাছ খাদ্য তৈরিতে কী ব্যবহার করে?` : `${topic}: What do green plants use to make food?`,
          options: isHi ? ['धूप, पानी और हवा', 'सिर्फ अंधेरा', 'सिर्फ पत्थर', 'बर्फ'] : isBn ? ['সূর্যালোক, জল ও বাতাস', 'শুধু অন্ধকার', 'শুধু পাথর', 'বরফ'] : ['Sunlight, water, and air', 'Only darkness', 'Only rocks', 'Ice only'],
          correctAnswer: 0,
          explanation: isHi ? 'पौधे सूर्य के प्रकाश, पानी और हवा से भोजन बनाते हैं।' : isBn ? 'গাছ সূর্যালোক, জল ও কার্বন ডাই-অক্সাইডের সাহায্যে খাদ্য তৈরি করে।' : 'Plants use sunlight, water, and air to make food.',
          hint: isHi ? 'पत्ते दिन में धूप लेते हैं।' : isBn ? 'পাতা দিনের বেলা রোদ পায়।' : 'Think about what plants need in a sunny garden.'
        }
      ],
      English: [
        {
          question: isHi ? `${topic}: "The bird flies high." इस वाक्य में क्रिया (Verb) कौन-सा शब्द है?` : isBn ? `${topic}: "The bird flies high." বাক্যে কোনটি ক্রিয়া (Verb)?` : `${topic}: In "The bird flies high.", which word is the verb?`,
          options: ['bird', 'flies', 'high', 'The'],
          correctAnswer: 1,
          explanation: isHi ? '"flies" (उड़ता है) कार्य बताता है, इसलिए यह क्रिया है।' : isBn ? '"flies" কাজ বোঝায়, তাই এটি Verb।' : '"flies" shows the action the bird is doing.',
          hint: isHi ? 'वह शब्द ढूँढें जो काम या हरकत बताता है।' : isBn ? 'যে শব্দটি কাজ করা বোঝায় সেটি খুঁজো।' : 'Look for the action word.'
        }
      ],
      EVS: [
        {
          question: isHi ? `${topic}: पीने का पानी बचाने की सबसे अच्छी आदत कौन-सी है?` : isBn ? `${topic}: জল বাঁচানোর ভালো অভ্যাস কোনটি?` : `${topic}: Which is a good habit to save water?`,
          options: isHi ? ['उपयोग के बाद नल बंद करना', 'नल खुला छोड़ना', 'पानी बहाना', 'पाइप तोड़ना'] : isBn ? ['ব্যবহারের পর কল বন্ধ করা', 'কল খোলা রাখা', 'জল নষ্ট করা', 'পাইপ ভাঙা'] : ['Turn off the tap after use', 'Leave tap running', 'Spill water', 'Waste rainwater'],
          correctAnswer: 0,
          explanation: isHi ? 'इस्तेमाल के बाद नल बंद करने से पानी बचता है।' : isBn ? 'ব্যবহারের পর কল ভালো করে বন্ধ করলে জল বাঁচে।' : 'Closing the tap stops water wastage.',
          hint: isHi ? 'ऐसा काम चुनें जिससे पानी व्यर्थ न हो।' : isBn ? 'এমন কাজ বেছে নাও যাতে জল নষ্ট না হয়।' : 'Choose the habit that avoids wasting water.'
        }
      ]
    };

    const mathNums = [
      [4, 3, 7],
      [8, 5, 13],
      [9, 6, 15],
      [12, 5, 17],
      [7, 4, 28, '*']
    ];

    const out = [];
    const baseMcqs = mcqBank[subject] || mcqBank.Mathematics;

    const DEMO_MATH_PREFIX = {
      English: 'What is',
      Hindi: 'मान बताओ:',
      Punjabi: 'ਮੁੱਲ ਦੱਸੋ:',
      Odia: 'ମୂଲ୍ୟ କେତେ:',
      Bengali: 'মান কত:',
      Tamil: 'மதிப்பு என்ன:',
      Telugu: 'విలువ ఎంత:',
      Marathi: 'किंमत किती:'
    };
    const DEMO_TF_PREFIX = {
      English: 'True or False:',
      Hindi: 'सही या गलत:',
      Punjabi: 'ਸਹੀ ਜਾਂ ਗ਼ਲਤ:',
      Odia: 'ସତ୍ୟ ନା ମିଥ୍ୟା:',
      Bengali: 'সত্য না মিথ্যা:',
      Tamil: 'சரி அல்லது தவறு:',
      Telugu: 'నిజమా అబద్ధమా:',
      Marathi: 'बरोबर की चूक:'
    };
    const DEMO_BLANK_PREFIX = {
      English: 'Fill in the blank:',
      Hindi: 'रिक्त स्थान भरें:',
      Punjabi: 'ਖਾਲੀ ਥਾਂ ਭਰੋ:',
      Odia: 'ଶୂନ୍ୟସ୍ଥାନ ପୂରଣ କର:',
      Bengali: 'শূন্যস্থান পূরণ করো:',
      Tamil: 'கோடிட்ட இடத்தை நிரப்புக:',
      Telugu: 'ఖాళీని పూరించండి:',
      Marathi: 'रिकामी जागा भरा:'
    };
    const mPrefix = DEMO_MATH_PREFIX[language] || DEMO_MATH_PREFIX.English;
    const tfPrefix = DEMO_TF_PREFIX[language] || DEMO_TF_PREFIX.English;
    const blankPrefix = DEMO_BLANK_PREFIX[language] || DEMO_BLANK_PREFIX.English;

    for (let i = 0; i < count; i++) {
      const qType = typePlan[i] || 'mcq';
      const [a, b, ans, op] = mathNums[i % mathNums.length];
      const sym = op === '*' ? '\\times' : '+';

      if (qType === 'true_false') {
        const isTrue = i % 2 === 0;
        const shownAns = isTrue ? ans : ans + 2;
        const tfQuestion = subject === 'Mathematics'
          ? `${tfPrefix} $${a} ${sym} ${b} = ${shownAns}$`
          : `${tfPrefix} ${topic} — Class ${classLevel} ${subject}`;
        out.push({
          id: `demo_${i + 1}`,
          question: tfQuestion,
          type: 'true_false',
          options: [...tfLabels],
          correctAnswer: isTrue || subject !== 'Mathematics' ? 0 : 1,
          explanation: subject === 'Mathematics'
            ? `$${a} ${sym} ${b} = ${ans}$.`
            : `${topic} — Class ${classLevel} ${subject}.`,
          hint: GENERIC_HINT_BY_LANG[language] || GENERIC_HINT_BY_LANG.English,
          topic,
          difficulty,
          sourceType: 'demo',
          sourceBadge: 'Demo Question',
          sourceMetadata: null
        });
      } else if (qType === 'fill_blank') {
        out.push({
          id: `demo_${i + 1}`,
          question: subject === 'Mathematics'
            ? `${blankPrefix} $${a} ${sym} ${b} =$ _____`
            : `${blankPrefix} ${topic} (Class ${classLevel} ${subject}): _____`,
          type: 'fill_blank',
          options: [],
          correctAnswer: subject === 'Mathematics' ? String(ans) : topic,
          acceptableAnswers: subject === 'Mathematics' ? [String(ans)] : [topic],
          explanation: subject === 'Mathematics'
            ? `$${a} ${sym} ${b} = ${ans}$.`
            : `${topic}`,
          hint: GENERIC_HINT_BY_LANG[language] || GENERIC_HINT_BY_LANG.English,
          topic,
          difficulty,
          sourceType: 'demo',
          sourceBadge: 'Demo Question',
          sourceMetadata: null
        });
      } else {
        const tpl = baseMcqs[i % baseMcqs.length];
        if (i < baseMcqs.length && ['English', 'Hindi', 'Bengali'].includes(language)) {
          const shuffled = shuffleWithCorrectIndex(tpl.options, tpl.correctAnswer);
          out.push({
            id: `demo_${i + 1}`,
            question: tpl.question,
            type: 'mcq',
            options: shuffled.options,
            correctAnswer: shuffled.correctAnswer,
            explanation: tpl.explanation,
            hint: tpl.hint || (GENERIC_HINT_BY_LANG[language] || GENERIC_HINT_BY_LANG.English),
            topic,
            difficulty,
            sourceType: 'demo',
            sourceBadge: 'Demo Question',
            sourceMetadata: null
          });
        } else {
          const opts = [String(ans - 2), String(ans), String(ans + 1), String(ans + 3)];
          const shuffled = shuffleWithCorrectIndex(opts, 1);
          out.push({
            id: `demo_${i + 1}`,
            question: `${topic} #${i + 1}: ${mPrefix} $${a} ${sym} ${b}$?`,
            type: 'mcq',
            options: shuffled.options,
            correctAnswer: shuffled.correctAnswer,
            explanation: `$${a} ${sym} ${b} = ${ans}$.`,
            hint: GENERIC_HINT_BY_LANG[language] || GENERIC_HINT_BY_LANG.English,
            topic,
            difficulty,
            sourceType: 'demo',
            sourceBadge: 'Demo Question',
            sourceMetadata: null
          });
        }
      }
    }

    return out;
  }
}

module.exports = new QuizService();
module.exports.isBlankAnswerCorrect = isBlankAnswerCorrect;
module.exports.extractVerifiableArithmeticResult = extractVerifiableArithmeticResult;
module.exports.shuffleWithCorrectIndex = shuffleWithCorrectIndex;
module.exports.normalizeBlankToken = normalizeBlankToken;
module.exports.buildAcceptableBlankAnswers = buildAcceptableBlankAnswers;
module.exports.isHintLeakingAnswer = isHintLeakingAnswer;
