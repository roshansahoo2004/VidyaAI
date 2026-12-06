export function normalizeBlankAnswer(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '$1/$2')
    .replace(/\\(?:times|cdot)/g, '*')
    .replace(/\\div/g, '/')
    .replace(/\s+/g, ' ')
    .replace(/[.,;!?'"`\\$()]/g, '')
    .trim();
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
  const lead = cleaned.match(/^(-?\d+(?:\.\d+)?)\b/);
  return lead ? Number(lead[1]) : null;
}

export function isBlankAnswerMatch(userAnswer, correctAnswer, acceptableAnswers = []) {
  const uNorm = normalizeBlankAnswer(userAnswer);
  if (!uNorm) return false;

  const list = Array.isArray(acceptableAnswers) && acceptableAnswers.length > 0
    ? acceptableAnswers
    : [correctAnswer];

  for (const acc of list) {
    if (normalizeBlankAnswer(acc) === uNorm) return true;
    const uNum = parseNumericToken(userAnswer);
    const aNum = parseNumericToken(acc);
    if (uNum !== null && aNum !== null && Math.abs(uNum - aNum) < 1e-6) {
      return true;
    }
  }
  return false;
}

export function formatElapsedTime(seconds = 0) {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function scoreQuizSubmission({ questions = [], answers = {}, timeTakenSeconds = 0 } = {}) {
  const perQuestionResults = [];
  const topicStatsMap = new Map();

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  questions.forEach((q, idx) => {
    const rawAns = answers[idx];
    const qType = q.type || 'mcq';
    const isAnswered =
      qType === 'fill_blank'
        ? typeof rawAns === 'string' && rawAns.trim().length > 0
        : rawAns !== undefined && rawAns !== null;

    let isCorrect = false;
    if (isAnswered) {
      if (qType === 'fill_blank') {
        isCorrect = isBlankAnswerMatch(rawAns, q.correctAnswer, q.acceptableAnswers);
      } else {
        isCorrect = Number(rawAns) === Number(q.correctAnswer);
      }
    }

    if (!isAnswered) {
      unansweredCount += 1;
    } else if (isCorrect) {
      correctCount += 1;
    } else {
      incorrectCount += 1;
    }

    const topicName = String(q.topic || 'General').trim() || 'General';
    if (!topicStatsMap.has(topicName)) {
      topicStatsMap.set(topicName, {
        topic: topicName,
        total: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
        accuracy: 0
      });
    }
    const stat = topicStatsMap.get(topicName);
    stat.total += 1;
    if (!isAnswered) stat.unanswered += 1;
    else if (isCorrect) stat.correct += 1;
    else stat.incorrect += 1;
    stat.accuracy = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;

    perQuestionResults.push({
      index: idx,
      question: q,
      userAnswer: rawAns,
      isAnswered,
      isCorrect
    });
  });

  const total = questions.length;
  const percentage = total > 0 ? Math.round((correctCount / total) * 100) : 0;
  const topicBreakdown = [...topicStatsMap.values()];
  const weakTopics = topicBreakdown
    .filter((t) => t.incorrect > 0 || t.unanswered > 0)
    .sort((a, b) => a.accuracy - b.accuracy || b.incorrect - a.incorrect)
    .map((t) => t.topic);

  return {
    score: correctCount,
    total,
    percentage,
    correctCount,
    incorrectCount,
    unansweredCount,
    timeTakenSeconds: Math.max(0, Math.floor(Number(timeTakenSeconds) || 0)),
    perQuestionResults,
    topicBreakdown,
    weakTopics
  };
}

/**
 * Computes adaptive difficulty recommendation strictly from actual recorded Learning History entries.
 * Never fabricates performance metrics when no prior quiz history exists for the selected scope.
 */
export function computeAdaptiveDifficulty(learningHistory = [], classLevel, subject) {
  const relevant = (Array.isArray(learningHistory) ? learningHistory : []).filter(
    (entry) =>
      entry &&
      entry.type === 'quiz' &&
      Number(entry.classLevel) === Number(classLevel) &&
      String(entry.subject || '').toLowerCase() === String(subject || '').toLowerCase() &&
      Number.isFinite(Number(entry.score)) &&
      Number(entry.total) > 0
  );

  if (relevant.length === 0) {
    return {
      hasData: false,
      attemptsCount: 0,
      avgPercentage: null,
      recommendedDifficulty: null,
      recentWeakTopics: []
    };
  }

  const recent = relevant.slice(0, 3);
  const pctSum = recent.reduce((sum, item) => {
    const pct = Number.isFinite(Number(item.percentage))
      ? Number(item.percentage)
      : Math.round((Number(item.score) / Number(item.total)) * 100);
    return sum + pct;
  }, 0);
  const avgPercentage = Math.round(pctSum / recent.length);

  let recommendedDifficulty = 'Medium';
  if (avgPercentage >= 80) recommendedDifficulty = 'Hard';
  else if (avgPercentage < 50) recommendedDifficulty = 'Easy';

  const weakSet = new Set();
  for (const item of recent) {
    if (Array.isArray(item.weakTopics)) {
      for (const wt of item.weakTopics) {
        if (wt && typeof wt === 'string') weakSet.add(wt.trim());
      }
    }
  }

  return {
    hasData: true,
    attemptsCount: relevant.length,
    avgPercentage,
    recommendedDifficulty,
    recentWeakTopics: [...weakSet].slice(0, 5)
  };
}

export function buildExplainWithTutorPrompt(item, { classLevel, subject, language }) {
  const q = item.question || {};
  const qText = q.question || '';
  const correctDisplay =
    q.type === 'fill_blank'
      ? String(q.correctAnswer || '')
      : (Array.isArray(q.options) ? q.options[q.correctAnswer] || '' : '');

  return `Please explain this Class ${classLevel} ${subject} question step by step in ${language} with a simple everyday example:\n\nQuestion: ${qText}\nCorrect Answer: ${correctDisplay}`;
}
