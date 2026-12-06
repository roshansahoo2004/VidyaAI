import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  ChevronLeft, ChevronRight, Clock, Lightbulb, Volume2, VolumeX,
  Loader2, AlertCircle, CheckSquare, BookOpen, Sparkles, Award
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { sarvamTextToSpeech } from '../services/api';
import { normalizeMathAndMarkdown, mathTextToSpeech } from '../utils/mathTextUtils';
import { speak, stopSpeaking, playBase64Audio, isSpeechSynthesisSupported } from '../utils/speechUtils';
import { getSourceBadgeLabel } from '../utils/quizLocalization';
import { formatElapsedTime } from '../utils/quizUtils';

const REHYPE_KATEX_OPTIONS = {
  strict: false,
  throwOnError: false,
  trust: false
};

const BADGE_CLASSES = {
  ncert_exercise: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ncert_grounded: 'bg-teal-50 text-teal-700 border-teal-200',
  ai_generated: 'bg-primary-50 text-primary-700 border-primary-200',
  demo: 'bg-amber-50 text-amber-800 border-amber-200'
};

export default function QuizRunner({
  questions,
  language,
  ql,
  onSubmitQuiz,
  onResetSetup
}) {
  const { systemStatus } = useApp();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [revealedHints, setRevealedHints] = useState({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showUnansweredConfirm, setShowUnansweredConfirm] = useState(false);

  const [speakingIdx, setSpeakingIdx] = useState(null);
  const [loadingAudioIdx, setLoadingAudioIdx] = useState(null);
  const [voiceError, setVoiceError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => {
      clearInterval(timer);
      stopSpeaking();
    };
  }, []);

  if (!questions || questions.length === 0) return null;

  const q = questions[currentIdx];
  const qType = q.type || 'mcq';

  const isQuestionAnswered = (item, idx) => {
    const val = answers[idx];
    if ((item.type || 'mcq') === 'fill_blank') {
      return typeof val === 'string' && val.trim().length > 0;
    }
    return val !== undefined && val !== null;
  };

  const answeredCount = questions.reduce((cnt, item, idx) => cnt + (isQuestionAnswered(item, idx) ? 1 : 0), 0);
  const unansweredCount = questions.length - answeredCount;
  const progressPct = Math.round((answeredCount / questions.length) * 100);

  const handleSelectOption = (optIdx) => {
    setShowUnansweredConfirm(false);
    setAnswers((prev) => ({ ...prev, [currentIdx]: optIdx }));
  };

  const handleBlankChange = (value) => {
    setShowUnansweredConfirm(false);
    setAnswers((prev) => ({ ...prev, [currentIdx]: value }));
  };

  const toggleHint = () => {
    setRevealedHints((prev) => ({ ...prev, [currentIdx]: !prev[currentIdx] }));
  };

  const speakBrowser = (qIdx, text) => {
    if (!isSpeechSynthesisSupported()) {
      setVoiceError('Text-to-speech is not supported in this browser.');
      return;
    }
    const res = speak(text, language, {
      onEnd: () => setSpeakingIdx(null),
      onError: (err) => {
        setVoiceError(err);
        setSpeakingIdx(null);
      }
    });
    if (res.started) setSpeakingIdx(qIdx);
    else if (res.error) setVoiceError(res.error);
  };

  const handleSpeakQuestion = async () => {
    if (speakingIdx === currentIdx || loadingAudioIdx === currentIdx) {
      stopSpeaking();
      setSpeakingIdx(null);
      setLoadingAudioIdx(null);
      return;
    }
    setVoiceError('');
    const optsPart = qType !== 'fill_blank' && Array.isArray(q.options) && q.options.length > 0
      ? ` ${q.options.map((opt, i) => `${String.fromCharCode(65 + i)}: ${opt}`).join('. ')}`
      : '';
    const spokenText = mathTextToSpeech(`${q.question}${optsPart}`, language);

    if (systemStatus?.sarvam?.connected) {
      setLoadingAudioIdx(currentIdx);
      try {
        const res = await sarvamTextToSpeech(spokenText, language);
        setLoadingAudioIdx(null);
        if (res.success && res.data?.audioBase64) {
          const playRes = playBase64Audio(res.data.audioBase64, res.data.mimeType, {
            onEnd: () => setSpeakingIdx(null),
            onError: (err) => {
              setVoiceError(err);
              setSpeakingIdx(null);
            }
          });
          if (playRes.started) {
            setSpeakingIdx(currentIdx);
            return;
          }
        }
      } catch {
        setLoadingAudioIdx(null);
      }
    }
    speakBrowser(currentIdx, spokenText);
  };

  const handleAttemptSubmit = () => {
    if (unansweredCount > 0 && !showUnansweredConfirm) {
      setShowUnansweredConfirm(true);
      return;
    }
    stopSpeaking();
    onSubmitQuiz({ answers, timeTakenSeconds: elapsedSeconds });
  };

  const handleReviewUnanswered = () => {
    const firstUnanswered = questions.findIndex((item, idx) => !isQuestionAnswered(item, idx));
    if (firstUnanswered >= 0) setCurrentIdx(firstUnanswered);
    setShowUnansweredConfirm(false);
  };

  const sourceBadge = getSourceBadgeLabel(q.sourceType, ql);
  const badgeStyle = BADGE_CLASSES[q.sourceType] || BADGE_CLASSES.ai_generated;

  return (
    <div className="space-y-4">
      {/* Progress & Timer Header */}
      <div className="card space-y-3 bg-gradient-to-br from-white to-primary-50/40">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-primary-800 text-sm sm:text-base flex items-center gap-1.5">
              <Award size={18} className="text-primary-600" />
              {ql.runner.questionOf(currentIdx + 1, questions.length)}
            </span>
            <span className="text-xs font-medium bg-primary-100 text-primary-700 px-2.5 py-0.5 rounded-full">
              {ql.runner.answeredCount(answeredCount, questions.length)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 bg-gray-100 px-2.5 py-1 rounded-lg">
              <Clock size={13} className="text-primary-500" />
              {ql.runner.timeElapsed}: {formatElapsedTime(elapsedSeconds)}
            </span>
            <button
              type="button"
              onClick={onResetSetup}
              className="text-xs text-gray-500 hover:text-primary-700 font-medium underline"
            >
              {ql.runner.newConfig}
            </button>
          </div>
        </div>

        {/* Animated Progress Bar */}
        <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-primary-500 to-accent-500 rounded-full transition-all duration-300"
            style={{ width: `${Math.max(4, progressPct)}%` }}
          />
        </div>

        {/* Question Stepper Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {questions.map((item, idx) => {
            const done = isQuestionAnswered(item, idx);
            const active = idx === currentIdx;
            return (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => setCurrentIdx(idx)}
                className={`w-8 h-8 rounded-lg text-xs font-bold transition-all border ${
                  active
                    ? 'bg-primary-600 text-white border-primary-600 shadow-sm scale-105'
                    : done
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : 'bg-white text-gray-500 border-gray-200 hover:border-primary-300'
                }`}
                aria-label={`Question ${idx + 1}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {voiceError && (
        <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl flex items-start gap-2">
          <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
          <span>{voiceError}</span>
        </div>
      )}

      {/* Active Question Card */}
      <div className="card space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}>
              {(q.sourceType === 'ncert_exercise' || q.sourceType === 'ncert_grounded') ? <BookOpen size={12} /> : <Sparkles size={12} />}
              {sourceBadge}
            </span>
            {q.difficulty && (
              <span className="text-xs bg-gray-100 text-gray-600 px-2.5 py-0.5 rounded-full font-medium">
                {ql.difficulties?.[q.difficulty] || q.difficulty}
              </span>
            )}
            {q.topic && (
              <span className="text-xs bg-blue-50 text-blue-700 px-2.5 py-0.5 rounded-full font-medium">
                {q.topic}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {q.hint && (
              <button
                type="button"
                onClick={toggleHint}
                className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg border transition-colors ${
                  revealedHints[currentIdx]
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-amber-50 hover:text-amber-800'
                }`}
              >
                <Lightbulb size={13} />
                <span>{revealedHints[currentIdx] ? ql.runner.hideHint : ql.runner.showHint}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSpeakQuestion}
              className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors ${
                speakingIdx === currentIdx || loadingAudioIdx === currentIdx
                  ? 'bg-primary-100 text-primary-700'
                  : 'bg-gray-100 hover:bg-primary-50 text-gray-600 hover:text-primary-700'
              }`}
              title={ql.runner.listen}
            >
              {loadingAudioIdx === currentIdx ? (
                <Loader2 size={14} className="animate-spin" />
              ) : speakingIdx === currentIdx ? (
                <VolumeX size={14} />
              ) : (
                <Volume2 size={14} />
              )}
              <span>{loadingAudioIdx === currentIdx ? ql.runner.loadingAudio : speakingIdx === currentIdx ? ql.runner.stop : ql.runner.listen}</span>
            </button>
          </div>
        </div>

        {/* Question Prompt */}
        <div className="flex items-start gap-3">
          <span className="bg-primary-100 text-primary-700 w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5">
            {currentIdx + 1}
          </span>
          <div className="flex-1 text-base font-medium text-gray-800 leading-relaxed vidya-markdown break-words">
            <ReactMarkdown
              remarkPlugins={[remarkMath]}
              rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]}
              skipHtml={true}
            >
              {normalizeMathAndMarkdown(q.question)}
            </ReactMarkdown>
          </div>
        </div>

        {/* Optional Hint Box (never reveals answer) */}
        {revealedHints[currentIdx] && q.hint && (
          <div className="ml-10 bg-amber-50/80 border border-amber-200 rounded-xl px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
            <Lightbulb size={14} className="flex-shrink-0 mt-0.5 text-amber-600" />
            <div>
              <span className="font-semibold">{ql.runner.hintPrefix} </span>
              <span>{q.hint}</span>
            </div>
          </div>
        )}

        {/* Answer Input Area (MCQ, True/False, Fill in the Blanks — no answers revealed here) */}
        <div className="ml-0 sm:ml-10 space-y-2.5">
          {qType === 'fill_blank' ? (
            <div>
              <input
                type="text"
                value={typeof answers[currentIdx] === 'string' ? answers[currentIdx] : ''}
                onChange={(e) => handleBlankChange(e.target.value)}
                placeholder={ql.runner.blankPlaceholder}
                className="input-field text-sm"
                aria-label={ql.runner.blankPlaceholder}
              />
            </div>
          ) : (
            (q.options || []).map((option, oIdx) => {
              const selected = answers[currentIdx] === oIdx;
              return (
                <button
                  key={oIdx}
                  type="button"
                  onClick={() => handleSelectOption(oIdx)}
                  className={`w-full text-left px-4 py-3 rounded-xl text-sm transition-all border flex items-center gap-3 ${
                    selected
                      ? 'bg-primary-50 border-primary-400 text-primary-800 shadow-sm'
                      : 'bg-gray-50 border-gray-200 text-gray-700 hover:bg-gray-100 hover:border-gray-300'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                      selected
                        ? 'bg-primary-600 border-primary-600 text-white'
                        : 'bg-white border-gray-300 text-gray-600'
                    }`}
                  >
                    {String.fromCharCode(65 + oIdx)}
                  </span>
                  <div className="flex-1 vidya-markdown break-words [&>p]:m-0">
                    <ReactMarkdown
                      remarkPlugins={[remarkMath]}
                      rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]}
                      skipHtml={true}
                    >
                      {normalizeMathAndMarkdown(option)}
                    </ReactMarkdown>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <p className="text-[11px] text-gray-400 ml-0 sm:ml-10">
          {ql.runner.noAnswerLeakNote}
        </p>

        {/* Unanswered Questions Confirmation Warning */}
        {showUnansweredConfirm && unansweredCount > 0 && (
          <div role="alert" className="bg-amber-50 border border-amber-300 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-center gap-2 font-medium">
              <AlertCircle size={16} className="text-amber-600 flex-shrink-0" />
              <span>{ql.runner.unansweredWarning(unansweredCount)}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReviewUnanswered}
                className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-800 font-semibold hover:bg-amber-100"
              >
                {ql.runner.reviewUnanswered}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  onSubmitQuiz({ answers, timeTakenSeconds: elapsedSeconds });
                }}
                className="px-3 py-1.5 rounded-lg bg-primary-600 text-white font-semibold hover:bg-primary-700"
              >
                {ql.runner.submitAnyway}
              </button>
            </div>
          </div>
        )}

        {/* Navigation Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
          <button
            type="button"
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            disabled={currentIdx === 0}
            className="btn-secondary py-2 px-4 text-sm inline-flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <ChevronLeft size={16} />
            <span>{ql.runner.previous}</span>
          </button>

          <div className="flex items-center gap-2">
            {currentIdx < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="btn-primary py-2 px-4 text-sm inline-flex items-center gap-1.5"
              >
                <span>{ql.runner.next}</span>
                <ChevronRight size={16} />
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleAttemptSubmit}
              className="py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm inline-flex items-center gap-1.5 shadow-sm transition-colors"
            >
              <CheckSquare size={16} />
              <span>{ql.runner.submitQuiz}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
