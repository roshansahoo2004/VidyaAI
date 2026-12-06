import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  Award, CheckCircle2, XCircle, MinusCircle, Clock, Target, BookOpen,
  Sparkles, ChevronDown, ChevronUp, FileText, Bot, RotateCw, Layers
} from 'lucide-react';
import { normalizeMathAndMarkdown } from '../utils/mathTextUtils';
import { formatElapsedTime } from '../utils/quizUtils';
import { getSourceBadgeLabel } from '../utils/quizLocalization';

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

export default function QuizResults({
  analysis,
  isDemo,
  ql,
  onPractiseWeakTopics,
  onNewQuiz,
  onExplainWithTutor
}) {
  const [expandedSources, setExpandedSources] = useState({});

  if (!analysis) return null;

  const {
    score,
    total,
    percentage,
    correctCount,
    incorrectCount,
    unansweredCount,
    timeTakenSeconds,
    perQuestionResults,
    topicBreakdown,
    weakTopics
  } = analysis;

  const toggleSource = (idx) => {
    setExpandedSources((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const formatUserAnswer = (item) => {
    const q = item.question;
    if (!item.isAnswered) return ql.results.notAnswered;
    if ((q.type || 'mcq') === 'fill_blank') return String(item.userAnswer);
    return Array.isArray(q.options) ? (q.options[item.userAnswer] ?? String(item.userAnswer)) : String(item.userAnswer);
  };

  const formatCorrectAnswer = (item) => {
    const q = item.question;
    if ((q.type || 'mcq') === 'fill_blank') {
      const alts = Array.isArray(q.acceptableAnswers) && q.acceptableAnswers.length > 1
        ? ` (${q.acceptableAnswers.slice(1).join(' / ')})`
        : '';
      return `${q.correctAnswer}${alts}`;
    }
    return Array.isArray(q.options) ? (q.options[q.correctAnswer] ?? String(q.correctAnswer)) : String(q.correctAnswer);
  };

  return (
    <div className="space-y-5">
      {isDemo && (
        <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2.5 text-xs font-medium">
          {ql.results.demoNotice}
        </div>
      )}

      {/* Overall Score Card */}
      <div className="card bg-gradient-to-br from-white via-primary-50/40 to-accent-50/30 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display font-bold text-lg text-gray-800 flex items-center gap-2">
            <Award size={22} className="text-primary-600" />
            <span>{ql.results.title}</span>
          </h3>

          <div className="flex flex-wrap gap-2">
            {weakTopics.length > 0 && (
              <button
                type="button"
                onClick={() => onPractiseWeakTopics(weakTopics)}
                className="btn-primary py-2 px-4 text-xs sm:text-sm inline-flex items-center gap-1.5"
              >
                <Target size={15} />
                <span>{ql.results.practiseWeakButton}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onNewQuiz}
              className="btn-secondary py-2 px-4 text-xs sm:text-sm inline-flex items-center gap-1.5"
            >
              <RotateCw size={15} />
              <span>{ql.results.takeNewQuizButton}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="bg-white rounded-xl p-3.5 border border-primary-100 text-center">
            <p className="text-xs text-gray-500">{ql.results.scoreLabel}</p>
            <p className="font-display font-bold text-2xl text-primary-700 mt-1">{score} / {total}</p>
            <p className="text-xs font-semibold text-primary-600">{percentage}% {ql.results.accuracyLabel}</p>
          </div>
          <div className="bg-emerald-50/70 rounded-xl p-3.5 border border-emerald-200 text-center">
            <p className="text-xs text-emerald-700">{ql.results.correctLabel}</p>
            <p className="font-display font-bold text-2xl text-emerald-700 mt-1">{correctCount}</p>
          </div>
          <div className="bg-red-50/70 rounded-xl p-3.5 border border-red-200 text-center">
            <p className="text-xs text-red-700">{ql.results.incorrectLabel}</p>
            <p className="font-display font-bold text-2xl text-red-700 mt-1">{incorrectCount}</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200 text-center">
            <p className="text-xs text-gray-600">{ql.results.unansweredLabel}</p>
            <p className="font-display font-bold text-2xl text-gray-700 mt-1">{unansweredCount}</p>
          </div>
          <div className="bg-white rounded-xl p-3.5 border border-gray-200 text-center col-span-2 sm:col-span-1">
            <p className="text-xs text-gray-500 flex items-center justify-center gap-1">
              <Clock size={12} /> {ql.results.timeTakenLabel}
            </p>
            <p className="font-display font-bold text-2xl text-gray-800 mt-1">{formatElapsedTime(timeTakenSeconds)}</p>
          </div>
        </div>

        {/* Topic-Wise Performance Breakdown */}
        {topicBreakdown.length > 0 && (
          <div className="space-y-2.5 pt-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
              <Layers size={14} /> {ql.results.topicBreakdownTitle}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {topicBreakdown.map((tb) => (
                <div key={tb.topic} className="bg-white rounded-xl p-3 border border-gray-100 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-gray-700 truncate pr-2">{tb.topic}</span>
                    <span className={tb.accuracy >= 70 ? 'text-emerald-700' : 'text-amber-700'}>
                      {tb.correct}/{tb.total} ({tb.accuracy}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${tb.accuracy >= 70 ? 'bg-emerald-500' : tb.accuracy >= 40 ? 'bg-amber-500' : 'bg-red-500'}`}
                      style={{ width: `${Math.max(4, tb.accuracy)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Weak Topics & Personalized Revision Recommendations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <div className="bg-white rounded-xl p-3.5 border border-gray-100 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 flex items-center gap-1.5">
              <Target size={14} className="text-amber-600" /> {ql.results.weakTopicsTitle}
            </h4>
            {weakTopics.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {weakTopics.map((wt) => (
                  <span key={wt} className="text-xs bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-full font-medium">
                    {wt}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-emerald-700 font-medium">{ql.results.noWeakTopics}</p>
            )}
          </div>

          <div className="bg-white rounded-xl p-3.5 border border-gray-100 space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              {ql.results.recommendationsTitle}
            </h4>
            <p className="text-xs text-gray-700 leading-relaxed">
              {weakTopics.length > 0 ? ql.results.recWeak(weakTopics) : ql.results.recStrong}
            </p>
          </div>
        </div>
      </div>

      {/* Question-by-Question Detailed Review */}
      <div className="space-y-3">
        <h4 className="font-display font-bold text-base text-gray-800">{ql.results.reviewHeading}</h4>
        {perQuestionResults.map((item) => {
          const q = item.question;
          const badgeLabel = getSourceBadgeLabel(q.sourceType, ql);
          const badgeStyle = BADGE_CLASSES[q.sourceType] || BADGE_CLASSES.ai_generated;
          const src = q.sourceMetadata;

          return (
            <div key={q.id || item.index} className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {item.isCorrect ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 size={13} /> Q{item.index + 1} · {ql.results.correctLabel}
                    </span>
                  ) : item.isAnswered ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-0.5 rounded-full">
                      <XCircle size={13} /> Q{item.index + 1} · {ql.results.incorrectLabel}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-600 bg-gray-100 border border-gray-200 px-2.5 py-0.5 rounded-full">
                      <MinusCircle size={13} /> Q{item.index + 1} · {ql.results.unansweredLabel}
                    </span>
                  )}

                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}>
                    {(q.sourceType === 'ncert_exercise' || q.sourceType === 'ncert_grounded') ? <BookOpen size={11} /> : <Sparkles size={11} />}
                    {badgeLabel}
                  </span>

                  {q.topic && (
                    <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full font-medium">
                      {q.topic}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onExplainWithTutor(item)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 transition-colors"
                >
                  <Bot size={14} />
                  <span>{ql.results.explainWithTutorButton}</span>
                </button>
              </div>

              {/* Question Text */}
              <div className="text-sm font-medium text-gray-800 vidya-markdown break-words">
                <ReactMarkdown
                  remarkPlugins={[remarkMath]}
                  rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]}
                  skipHtml={true}
                >
                  {normalizeMathAndMarkdown(q.question)}
                </ReactMarkdown>
              </div>

              {/* Student Answer vs Correct Answer */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div className={`rounded-xl p-2.5 border ${item.isCorrect ? 'bg-emerald-50/70 border-emerald-200' : 'bg-red-50/60 border-red-200'}`}>
                  <span className="font-semibold text-gray-700 block mb-1">{ql.results.yourAnswerLabel}</span>
                  <div className="vidya-markdown break-words [&>p]:m-0">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]} skipHtml={true}>
                      {normalizeMathAndMarkdown(formatUserAnswer(item))}
                    </ReactMarkdown>
                  </div>
                </div>
                <div className="rounded-xl p-2.5 border bg-emerald-50/70 border-emerald-200">
                  <span className="font-semibold text-emerald-800 block mb-1">{ql.results.correctAnswerLabel}</span>
                  <div className="vidya-markdown break-words text-emerald-900 [&>p]:m-0">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]} skipHtml={true}>
                      {normalizeMathAndMarkdown(formatCorrectAnswer(item))}
                    </ReactMarkdown>
                  </div>
                </div>
              </div>

              {/* Detailed Explanation */}
              <div className="bg-gray-50 rounded-xl p-3 text-xs text-gray-700 border border-gray-100">
                <span className="font-semibold text-gray-800 block mb-1">{ql.results.explanationLabel}</span>
                <div className="vidya-markdown break-words [&>p]:m-0 leading-relaxed">
                  <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]} skipHtml={true}>
                    {normalizeMathAndMarkdown(q.explanation || '')}
                  </ReactMarkdown>
                </div>
              </div>

              {/* Expandable Knowledge Source (strictly only for verified NCERT grounded questions) */}
              {src && (
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => toggleSource(item.index)}
                    className="w-full flex items-center justify-between text-xs font-semibold text-emerald-700 bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 transition-colors"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <FileText size={13} />
                      {ql.results.knowledgeSourcesLabel(1)}
                    </span>
                    {expandedSources[item.index] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {expandedSources[item.index] && (
                    <div className="mt-2 text-xs bg-emerald-50/40 border border-emerald-100 rounded-xl p-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-semibold text-gray-800">{src.book}</span>
                        <span className="text-[11px] bg-white text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md font-medium">
                          Class {src.classLevel} · {src.subject} · {ql.results.pageLabel} {src.page}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-emerald-800">{src.chapter}</p>
                      {src.excerpt && (
                        <p className="text-[11px] text-gray-600 leading-relaxed bg-white/90 rounded-lg p-2 border border-gray-100">
                          “{src.excerpt}”
                        </p>
                      )}
                      {src.sourceFile && (
                        <p className="text-[10px] text-gray-400">
                          Source PDF: {src.sourceFile}{typeof src.score === 'number' ? ` · Match ${(src.score * 100).toFixed(0)}%` : ''}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
