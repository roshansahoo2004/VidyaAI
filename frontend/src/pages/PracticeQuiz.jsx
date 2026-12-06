import React, { useState, useEffect, useRef } from 'react';
import {
  ClipboardList, Sparkles, Loader2, BookOpen, RefreshCw,
  AlertTriangle, Info, TrendingUp, Layers
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { generateQuizStream, getChapters, getTopics, isRequestCanceled } from '../services/api';
import { formatAiServiceError } from '../utils/tutorLocalization';
import { getQuizLocalization } from '../utils/quizLocalization';
import {
  scoreQuizSubmission,
  computeAdaptiveDifficulty,
  buildExplainWithTutorPrompt
} from '../utils/quizUtils';
import QuizRunner from '../components/QuizRunner';
import QuizResults from '../components/QuizResults';

const LANGUAGES = ['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi'];
const SUBJECTS = ['Mathematics', 'Science', 'English', 'EVS'];
const COUNTS = [3, 5, 10, 15];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const QUESTION_TYPES = ['MCQ', 'True/False', 'Fill in the Blanks', 'Mixed'];
const QUIZ_MODES = ['ncert', 'ai', 'mixed'];

const FALLBACK_QUICK_TOPICS = {
  Mathematics: ['Addition', 'Subtraction', 'Multiplication', 'Shapes', 'Fractions'],
  Science: ['Plants', 'Animals', 'Water', 'Human Body', 'Solar System'],
  English: ['Nouns', 'Verbs', 'Opposites', 'Tenses', 'Sentences'],
  EVS: ['Family', 'Seasons', 'Transport', 'Festivals', 'Pollution']
};

export default function PracticeQuiz() {
  const {
    classLevel, setClassLevel,
    subject, setSubject,
    language, setLanguage,
    learningHistory,
    recordHistoryEntry,
    launchTutorWithPrompt,
    pendingQuizConfig,
    setPendingQuizConfig
  } = useApp();

  const ql = getQuizLocalization(language);

  // Configuration controls
  const [chapter, setChapter] = useState('');
  const [chapterNumber, setChapterNumber] = useState(null);
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState('Medium');
  const [questionType, setQuestionType] = useState('MCQ');
  const [quizMode, setQuizMode] = useState('ncert');

  // Dynamic metadata
  const [chapterMeta, setChapterMeta] = useState({ hasNcertCoverage: true, book: null, chapters: [] });
  const [suggestedTopics, setSuggestedTopics] = useState(FALLBACK_QUICK_TOPICS[subject] || FALLBACK_QUICK_TOPICS.Mathematics);

  // Quiz lifecycle state
  const [quiz, setQuiz] = useState(null);
  const [quizMeta, setQuizMeta] = useState(null);
  const [submissionAnalysis, setSubmissionAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [progressInfo, setProgressInfo] = useState(null);
  const [errorState, setErrorState] = useState(null);

  const inFlightRef = useRef(false);
  const abortRef = useRef(null);

  const adaptiveRec = computeAdaptiveDifficulty(learningHistory, classLevel, subject);

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  // Load NCERT chapters dynamically when Class or Subject changes
  useEffect(() => {
    let cancelled = false;
    const matchesPending =
      pendingQuizConfig &&
      Number(pendingQuizConfig.classLevel) === Number(classLevel) &&
      pendingQuizConfig.subject === subject;

    if (!matchesPending) {
      setChapter('');
      setChapterNumber(null);
    }

    getChapters(classLevel, subject)
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data) {
          setChapterMeta({
            hasNcertCoverage: Boolean(res.data.hasNcertCoverage),
            book: res.data.book || null,
            chapters: Array.isArray(res.data.chapters) ? res.data.chapters : []
          });
        }
      })
      .catch(() => {
        if (cancelled) return;
        const hasCov =
          subject === 'Mathematics' ||
          subject === 'English' ||
          ((subject === 'EVS' || subject === 'Science') && Number(classLevel) >= 3 && Number(classLevel) <= 5);
        setChapterMeta({ hasNcertCoverage: hasCov, book: null, chapters: [] });
      });

    return () => { cancelled = true; };
  }, [classLevel, subject, pendingQuizConfig]);

  // Apply chapter pre-selection launched from Chapter Explorer
  useEffect(() => {
    if (!pendingQuizConfig) return;
    if (
      Number(pendingQuizConfig.classLevel) === Number(classLevel) &&
      pendingQuizConfig.subject === subject
    ) {
      setChapter(pendingQuizConfig.chapter || '');
      setChapterNumber(pendingQuizConfig.chapterNumber || null);
      if (pendingQuizConfig.topic) setTopic(pendingQuizConfig.topic);
      if (pendingQuizConfig.quizMode) setQuizMode(pendingQuizConfig.quizMode);
      setQuiz(null);
      setErrorState(null);
      setSubmissionAnalysis(null);
      setPendingQuizConfig(null);
    }
  }, [pendingQuizConfig, classLevel, subject, setPendingQuizConfig]);

  // Load suggested topics dynamically when Class, Subject, or Chapter changes
  useEffect(() => {
    let cancelled = false;
    getTopics(classLevel, subject, chapter)
      .then((res) => {
        if (cancelled) return;
        if (res.success && Array.isArray(res.data?.topics) && res.data.topics.length > 0) {
          setSuggestedTopics(res.data.topics);
        } else {
          setSuggestedTopics(FALLBACK_QUICK_TOPICS[subject] || FALLBACK_QUICK_TOPICS.Mathematics);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSuggestedTopics(FALLBACK_QUICK_TOPICS[subject] || FALLBACK_QUICK_TOPICS.Mathematics);
        }
      });

    return () => { cancelled = true; };
  }, [classLevel, subject, chapter]);

  const handleChapterSelect = (val) => {
    setChapter(val);
    if (!val) {
      setChapterNumber(null);
      return;
    }
    const found = chapterMeta.chapters.find((c) => c.chapter === val);
    setChapterNumber(found ? found.chapterNumber : null);
    if (!topic.trim() && found?.chapter) {
      setTopic(found.chapter.replace(/^Chapter\s+\d+\s*:\s*/i, '').trim());
    }
  };

  const handleGenerate = async (overrides = {}) => {
    if (inFlightRef.current || loading) return;

    const effectiveTopic = (
      overrides.topic ??
      (topic.trim() || (chapter ? chapter.replace(/^Chapter\s+\d+\s*:\s*/i, '').trim() : suggestedTopics[0] || subject))
    ).trim();
    if (!effectiveTopic) return;

    const payload = {
      topic: effectiveTopic,
      classLevel,
      subject,
      language,
      chapter: overrides.chapter ?? chapter,
      chapterNumber: overrides.chapterNumber ?? chapterNumber,
      count: overrides.count ?? count,
      difficulty: overrides.difficulty ?? difficulty,
      questionType: overrides.questionType ?? questionType,
      quizMode: overrides.quizMode ?? quizMode,
      weakTopics: overrides.weakTopics || [],
      existingQuestions: Array.isArray(overrides.existingQuestions) ? overrides.existingQuestions : []
    };

    inFlightRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setProgressInfo({
      stage: payload.existingQuestions.length > 0 ? 'recovering' : 'generating',
      collectedCount: payload.existingQuestions.length,
      requestedCount: payload.count,
      remainingCount: Math.max(0, payload.count - payload.existingQuestions.length)
    });
    setErrorState(null);
    setQuiz(null);
    setSubmissionAnalysis(null);

    try {
      const res = await generateQuizStream(payload, {
        signal: controller.signal,
        onProgress: (info) => {
          if (!controller.signal.aborted && info) {
            setProgressInfo(info);
          }
        }
      });
      if (controller.signal.aborted) return;

      if (res.success && Array.isArray(res.data?.quiz) && res.data.quiz.length > 0) {
        if (res.data.quiz.length < payload.count) {
          setErrorState({
            err: {
              response: {
                data: {
                  errorCode: 'INCOMPLETE_QUIZ',
                  generatedCount: res.data.quiz.length,
                  requestedCount: payload.count,
                  partialQuestions: res.data.quiz
                }
              }
            },
            failedPayload: { ...payload, existingQuestions: res.data.quiz }
          });
          return;
        }
        setProgressInfo({
          stage: 'ready',
          collectedCount: res.data.quiz.length,
          requestedCount: payload.count,
          remainingCount: 0
        });
        setQuiz(res.data.quiz);
        setQuizMeta({
          topic: res.data.topic || effectiveTopic,
          classLevel: res.data.classLevel || classLevel,
          subject: res.data.subject || subject,
          language: res.data.language || language,
          chapter: res.data.chapter || null,
          difficulty: res.data.difficulty || payload.difficulty,
          questionType: res.data.questionType || payload.questionType,
          effectiveMode: res.data.effectiveMode || payload.quizMode,
          isDemo: Boolean(res.data.isDemo),
          ragUsed: Boolean(res.data.ragUsed),
          ncertCoverageAvailable: Boolean(res.data.ncertCoverageAvailable),
          fallbackToGeneralAi: Boolean(res.data.fallbackToGeneralAi),
          coverageNoticeReason: res.data.coverageNoticeReason || null
        });
      } else {
        const partial = Array.isArray(res?.partialQuestions) ? res.partialQuestions : payload.existingQuestions;
        setErrorState({
          err: { response: { data: res } },
          failedPayload: { ...payload, existingQuestions: partial }
        });
      }
    } catch (err) {
      if (isRequestCanceled(err) || controller.signal.aborted) return;
      const partial = Array.isArray(err?.response?.data?.partialQuestions)
        ? err.response.data.partialQuestions
        : payload.existingQuestions;
      setErrorState({
        err,
        failedPayload: { ...payload, existingQuestions: partial }
      });
    } finally {
      inFlightRef.current = false;
      setLoading(false);
    }
  };

  const handleSubmitQuiz = ({ answers, timeTakenSeconds }) => {
    if (!quiz) return;
    const analysis = scoreQuizSubmission({ questions: quiz, answers, timeTakenSeconds });
    setSubmissionAnalysis(analysis);

    const meta = quizMeta || { topic, classLevel, subject, language, difficulty, questionType, effectiveMode: quizMode };
    recordHistoryEntry({
      type: 'quiz',
      classLevel: meta.classLevel,
      subject: meta.subject,
      language: meta.language,
      chapter: meta.chapter || null,
      topic: meta.topic,
      quizMode: meta.effectiveMode,
      difficulty: meta.difficulty,
      questionType: meta.questionType,
      score: analysis.score,
      total: analysis.total,
      percentage: analysis.percentage,
      correctCount: analysis.correctCount,
      incorrectCount: analysis.incorrectCount,
      unansweredCount: analysis.unansweredCount,
      timeTakenSeconds: analysis.timeTakenSeconds,
      topicBreakdown: analysis.topicBreakdown,
      weakTopics: analysis.weakTopics,
      preview: `Quiz on "${meta.topic}": Scored ${analysis.score}/${analysis.total} (${analysis.percentage}%)`
    });
  };

  const handlePractiseWeakTopics = (weakTopics) => {
    if (!Array.isArray(weakTopics) || weakTopics.length === 0) return;
    const focusTopic = weakTopics.slice(0, 3).join(', ');
    setTopic(focusTopic);
    handleGenerate({ topic: focusTopic, weakTopics });
  };

  const handleExplainWithTutor = (item) => {
    const meta = quizMeta || { classLevel, subject, language };
    setClassLevel(meta.classLevel || classLevel);
    setSubject(meta.subject || subject);
    setLanguage(meta.language || language);
    const prompt = buildExplainWithTutorPrompt(item, {
      classLevel: meta.classLevel || classLevel,
      subject: meta.subject || subject,
      language: meta.language || language
    });
    launchTutorWithPrompt(prompt);
  };

  const handleNewQuiz = () => {
    setQuiz(null);
    setQuizMeta(null);
    setSubmissionAnalysis(null);
    setErrorState(null);
  };

  const formattedError = errorState ? formatAiServiceError(errorState.err, language) : null;
  const showSetup = !quiz && !loading;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header + Quick Class / Subject / Language */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
            <ClipboardList size={22} className="text-primary-500" /> {ql.title}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {ql.subtitle(classLevel, subject, language, count)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classLevel}
            onChange={(e) => setClassLevel(Number(e.target.value))}
            disabled={loading || Boolean(quiz && !submissionAnalysis)}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none disabled:opacity-50"
            aria-label={ql.classLabel}
          >
            {[1, 2, 3, 4, 5].map((c) => <option key={c} value={c}>{ql.classLabel} {c}</option>)}
          </select>

          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            disabled={loading || Boolean(quiz && !submissionAnalysis)}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none disabled:opacity-50"
            aria-label={ql.subjectLabel}
          >
            {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            disabled={loading || Boolean(quiz && !submissionAnalysis)}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none disabled:opacity-50"
            aria-label={ql.languageLabel}
          >
            {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>
      </div>

      {/* NCERT Coverage Notice when unsupported subject chosen in NCERT/Mixed mode */}
      {!chapterMeta.hasNcertCoverage && (quizMode === 'ncert' || quizMode === 'mixed') && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2 flex-1 min-w-0">
            <Info size={16} className="flex-shrink-0 mt-0.5 text-amber-700" />
            <span>{ql.noNcertCoverageBanner(subject)}</span>
          </div>
          {showSetup && (
            <button
              type="button"
              onClick={() => setQuizMode('ai')}
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 font-semibold hover:bg-amber-100 transition-colors whitespace-nowrap"
            >
              {ql.switchToAiButton}
            </button>
          )}
        </div>
      )}

      {/* Fallback Notice after generation if topic had insufficient NCERT hits */}
      {quiz && quizMeta?.fallbackToGeneralAi && quizMeta?.ncertCoverageAvailable && !quizMeta?.isDemo && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5 text-xs text-blue-800 flex items-center gap-2">
          <Info size={15} className="flex-shrink-0" />
          <span>{ql.fallbackToAiNotice}</span>
        </div>
      )}

      {/* Quiz Configuration Panel */}
      {showSetup && (
        <div className="card space-y-5">
          {/* Adaptive Recommendation Banner (strictly from real recorded Learning History) */}
          {adaptiveRec.hasData && (
            <div className="bg-primary-50/70 border border-primary-200 rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-primary-800">
              <div className="flex items-center gap-2 font-medium">
                <TrendingUp size={15} className="text-primary-600 flex-shrink-0" />
                <span>{ql.adaptiveRecLabel(ql.difficulties[adaptiveRec.recommendedDifficulty] || adaptiveRec.recommendedDifficulty, adaptiveRec.avgPercentage)}</span>
              </div>
              {difficulty !== adaptiveRec.recommendedDifficulty && (
                <button
                  type="button"
                  onClick={() => setDifficulty(adaptiveRec.recommendedDifficulty)}
                  className="px-2.5 py-1 rounded-lg bg-white border border-primary-300 text-primary-700 font-semibold hover:bg-primary-100"
                >
                  {ql.applyAdaptiveButton}
                </button>
              )}
            </div>
          )}

          {/* Quiz Mode Selector */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wide block">
              {ql.quizModeLabel}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {QUIZ_MODES.map((m) => {
                const active = quizMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setQuizMode(m)}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      active
                        ? 'bg-primary-50 border-primary-400 text-primary-800 shadow-sm'
                        : 'bg-gray-50/70 border-gray-200 text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-sm font-semibold">
                      {m === 'ncert' ? <BookOpen size={15} /> : m === 'ai' ? <Sparkles size={15} /> : <Layers size={15} />}
                      <span>{ql.modes[m]}</span>
                    </div>
                    <p className="text-[11px] opacity-80 mt-1 leading-snug">{ql.modeDesc[m]}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Chapter + Count + Difficulty + Question Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2 lg:col-span-1">
              <label htmlFor="quiz-chapter" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
                {ql.chapterLabel}
              </label>
              <select
                id="quiz-chapter"
                value={chapter}
                onChange={(e) => handleChapterSelect(e.target.value)}
                disabled={!chapterMeta.hasNcertCoverage}
                className="input-field py-2 px-3 text-xs font-medium disabled:bg-gray-100 disabled:text-gray-400"
              >
                {chapterMeta.hasNcertCoverage ? (
                  <>
                    <option value="">{ql.allChaptersOption}</option>
                    {chapterMeta.chapters.map((ch) => (
                      <option key={ch.chapter} value={ch.chapter}>
                        {ch.chapter}
                      </option>
                    ))}
                  </>
                ) : (
                  <option value="">{ql.noNcertChaptersOption}</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="quiz-count" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
                {ql.countLabel}
              </label>
              <select
                id="quiz-count"
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className="input-field py-2 px-3 text-xs font-medium"
              >
                {COUNTS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="quiz-difficulty" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
                {ql.difficultyLabel}
              </label>
              <select
                id="quiz-difficulty"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="input-field py-2 px-3 text-xs font-medium"
              >
                {DIFFICULTIES.map((d) => <option key={d} value={d}>{ql.difficulties[d] || d}</option>)}
              </select>
            </div>

            <div>
              <label htmlFor="quiz-type" className="text-xs font-semibold text-gray-500 uppercase tracking-wide block mb-1.5">
                {ql.questionTypeLabel}
              </label>
              <select
                id="quiz-type"
                value={questionType}
                onChange={(e) => setQuestionType(e.target.value)}
                className="input-field py-2 px-3 text-xs font-medium"
              >
                {QUESTION_TYPES.map((qt) => <option key={qt} value={qt}>{ql.questionTypes[qt] || qt}</option>)}
              </select>
            </div>
          </div>

          {/* Topic Input + Start Quiz Button */}
          <div>
            <label htmlFor="quiz-topic-input" className="text-sm font-semibold text-gray-700 mb-2 block">
              {ql.topicLabel}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="quiz-topic-input"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                placeholder={ql.topicPlaceholder}
                className="input-field flex-1 text-sm"
              />
              <button
                type="button"
                onClick={() => handleGenerate()}
                disabled={loading || (!topic.trim() && !chapter && suggestedTopics.length === 0)}
                className="btn-primary flex items-center justify-center gap-2 whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
                <span>{ql.generateButton}</span>
              </button>
            </div>
          </div>

          {/* Dynamic Quick Topics */}
          <div className="space-y-2">
            <p className="text-xs text-gray-400 font-medium">{ql.quickTopicsLabel}:</p>
            <div className="flex flex-wrap gap-2">
              {suggestedTopics.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => { setTopic(t); handleGenerate({ topic: t }); }}
                  className={`text-xs px-3 py-1.5 rounded-full transition-colors border ${
                    topic === t
                      ? 'bg-primary-100 text-primary-700 border-primary-300 font-semibold'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-primary-50 hover:text-primary-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Recorded Weak Topic Quick Practice Chips (only if real weak topics exist in history) */}
          {adaptiveRec.hasData && adaptiveRec.recentWeakTopics.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <p className="text-xs text-amber-700 font-medium">{ql.weakTopicsChipsLabel}:</p>
              <div className="flex flex-wrap gap-2">
                {adaptiveRec.recentWeakTopics.map((wt) => (
                  <button
                    key={wt}
                    type="button"
                    onClick={() => { setTopic(wt); handleGenerate({ topic: wt, weakTopics: [wt] }); }}
                    className="text-xs bg-amber-50 text-amber-800 px-3 py-1.5 rounded-full hover:bg-amber-100 border border-amber-200 transition-colors font-medium"
                  >
                    {wt}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error + Preserved Retry Banner */}
      {formattedError && (
        <div
          role="alert"
          className={`rounded-xl px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3 border ${
            formattedError.isQuotaError
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-start gap-2.5 flex-1 min-w-0">
            <AlertTriangle size={18} className="flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">{formattedError.message}</p>
              {formattedError.waitHint && <p className="text-xs opacity-80">{formattedError.waitHint}</p>}
              {Array.isArray(errorState?.failedPayload?.existingQuestions) && errorState.failedPayload.existingQuestions.length > 0 && (
                <p className="text-xs font-semibold mt-1">
                  {ql.partialSavedNote(errorState.failedPayload.existingQuestions.length, errorState.failedPayload.count)}
                </p>
              )}
            </div>
          </div>
          {errorState?.failedPayload && (
            <button
              type="button"
              onClick={() => handleGenerate(errorState.failedPayload)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 shadow-sm"
            >
              <RefreshCw size={13} />
              <span>{formattedError.retryLabel}</span>
            </button>
          )}
        </div>
      )}

      {/* Loading Indicator with Incremental Question Generation Progress */}
      {loading && (
        <div className="card flex flex-col items-center justify-center py-12 space-y-4">
          <Loader2 size={32} className="animate-spin text-primary-500" />
          <div className="text-center space-y-1.5 max-w-md w-full px-4">
            <p className="text-sm text-gray-800 font-semibold">
              {progressInfo?.stage === 'ready'
                ? ql.progressQuizReady
                : progressInfo && progressInfo.collectedCount > 0
                  ? ql.progressReadyCount(progressInfo.collectedCount, progressInfo.requestedCount)
                  : ql.progressGenerating}
            </p>
            {progressInfo && progressInfo.collectedCount > 0 && progressInfo.remainingCount > 0 && (
              <p className="text-xs text-primary-600 font-medium">
                {ql.progressRemaining(progressInfo.remainingCount)}
              </p>
            )}
            <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden mt-2">
              <div
                className="h-full bg-gradient-to-r from-primary-500 to-accent-500 rounded-full transition-all duration-300"
                style={{
                  width: `${
                    progressInfo && progressInfo.requestedCount > 0
                      ? Math.max(8, Math.round((progressInfo.collectedCount / progressInfo.requestedCount) * 100))
                      : 15
                  }%`
                }}
              />
            </div>
            <p className="text-xs text-gray-400 pt-1">{ql.generatingMessage}</p>
          </div>
        </div>
      )}

      {/* Active Quiz Runner (no answers exposed before Submit) */}
      {quiz && !loading && !submissionAnalysis && (
        <QuizRunner
          questions={quiz}
          language={language}
          ql={ql}
          onSubmitQuiz={handleSubmitQuiz}
          onResetSetup={handleNewQuiz}
        />
      )}

      {/* Post-Submission Results & Adaptive Performance Analysis */}
      {quiz && !loading && submissionAnalysis && (
        <QuizResults
          analysis={submissionAnalysis}
          isDemo={Boolean(quizMeta?.isDemo)}
          ql={ql}
          onPractiseWeakTopics={handlePractiseWeakTopics}
          onNewQuiz={handleNewQuiz}
          onExplainWithTutor={handleExplainWithTutor}
        />
      )}

      {/* Empty Hint */}
      {!quiz && !loading && !formattedError && (
        <div className="card flex flex-col items-center justify-center py-10 text-center">
          <BookOpen size={40} className="text-gray-200 mb-3" />
          <p className="text-gray-400 text-sm">{ql.emptyPrompt}</p>
        </div>
      )}
    </div>
  );
}
