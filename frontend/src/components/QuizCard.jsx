import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { CheckCircle2, XCircle, Award, Volume2, VolumeX, AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { evaluateAnswer, sarvamTextToSpeech } from '../services/api';
import { normalizeMathAndMarkdown, mathTextToSpeech } from '../utils/mathTextUtils';
import { speak, stopSpeaking, playBase64Audio, isSpeechSynthesisSupported } from '../utils/speechUtils';

const REHYPE_KATEX_OPTIONS = { strict: false, throwOnError: false, trust: false };

export default function QuizCard({ questions, language, isDemo, onQuizComplete }) {
  const { systemStatus } = useApp();
  const [answers, setAnswers] = useState({});
  const [results, setResults] = useState({});
  const [evaluating, setEvaluating] = useState({});
  const [speakingIdx, setSpeakingIdx] = useState(null);
  const [loadingIdx, setLoadingIdx] = useState(null);
  const [voiceError, setVoiceError] = useState('');
  const [reportedCompletion, setReportedCompletion] = useState(false);

  const score = Object.values(results).filter((r) => r.isCorrect).length;
  const totalAnswered = Object.keys(results).length;
  const allDone = Boolean(questions && questions.length > 0 && totalAnswered === questions.length);

  useEffect(() => {
    if (allDone && !reportedCompletion) {
      setReportedCompletion(true);
      if (onQuizComplete) {
        onQuizComplete(score, questions.length);
      }
    }
  }, [allDone, reportedCompletion, score, questions, onQuizComplete]);

  if (!questions || questions.length === 0) return null;

  const handleSelect = async (qIndex, optionIndex) => {
    if (results[qIndex] !== undefined) return;

    setAnswers((prev) => ({ ...prev, [qIndex]: optionIndex }));
    setEvaluating((prev) => ({ ...prev, [qIndex]: true }));

    try {
      const q = questions[qIndex];
      const res = await evaluateAnswer(q.question, optionIndex, q.correctAnswer, q.explanation, language);
      setResults((prev) => ({ ...prev, [qIndex]: res.data }));
    } catch {
      const q = questions[qIndex];
      const isCorrect = optionIndex === q.correctAnswer;
      setResults((prev) => ({
        ...prev,
        [qIndex]: {
          isCorrect,
          feedback: isCorrect
            ? `🎉 Correct! ${q.explanation}`
            : `😊 Not quite. ${q.explanation}`
        }
      }));
    } finally {
      setEvaluating((prev) => ({ ...prev, [qIndex]: false }));
    }
  };

  const speakBrowserQuestion = (qIndex, text) => {
    if (!isSpeechSynthesisSupported()) {
      setVoiceError('Text-to-speech is not supported in this browser.');
      return;
    }
    const result = speak(text, language, {
      onEnd: () => setSpeakingIdx(null),
      onError: (err) => {
        setVoiceError(err);
        setSpeakingIdx(null);
      }
    });
    if (result.started) {
      setSpeakingIdx(qIndex);
    } else if (result.error) {
      setVoiceError(result.error);
      setSpeakingIdx(null);
    }
  };

  const handleSpeakQuestion = async (qIndex, q) => {
    if (speakingIdx === qIndex || loadingIdx === qIndex) {
      stopSpeaking();
      setSpeakingIdx(null);
      setLoadingIdx(null);
      return;
    }

    setVoiceError('');
    const spokenQuestion = mathTextToSpeech(q.question, language);
    if (systemStatus?.sarvam?.connected) {
      setLoadingIdx(qIndex);
      try {
        const res = await sarvamTextToSpeech(spokenQuestion, language);
        setLoadingIdx(null);
        if (res.success && res.data?.audioBase64) {
          const playRes = playBase64Audio(res.data.audioBase64, res.data.mimeType, {
            onEnd: () => setSpeakingIdx(null),
            onError: (err) => {
              setVoiceError(err);
              setSpeakingIdx(null);
            }
          });
          if (playRes.started) {
            setSpeakingIdx(qIndex);
            return;
          }
        }
      } catch {
        setLoadingIdx(null);
        if (isSpeechSynthesisSupported()) {
          speakBrowserQuestion(qIndex, spokenQuestion);
          return;
        }
        setVoiceError('Could not synthesize quiz question audio.');
        return;
      }
    }

    speakBrowserQuestion(qIndex, spokenQuestion);
  };

  return (
    <div className="bg-gradient-to-br from-primary-50 to-accent-50 rounded-2xl p-5 border border-primary-100 space-y-4 w-full max-w-2xl">
      <div className="flex items-center justify-between">
        <h3 className="font-display font-bold text-primary-800 flex items-center gap-2">
          <Award size={20} /> Practice Quiz ({questions.length} Questions)
        </h3>
        {isDemo && (
          <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full font-medium">
            Demo Mode
          </span>
        )}
      </div>

      {voiceError && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-3 py-2 rounded-lg flex items-start gap-2">
          <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
          <span>{voiceError}</span>
        </div>
      )}

      {questions.map((q, qIndex) => (
        <div key={qIndex} className="bg-white rounded-xl p-4 shadow-sm">
          <div className="flex items-start justify-between gap-2 mb-3">
            <div className="flex items-start gap-2">
              <span className="bg-primary-100 text-primary-700 w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">
                {qIndex + 1}
              </span>
              <div className="text-sm font-medium text-gray-700 vidya-markdown break-words [&>p]:m-0">
                <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]} skipHtml={true}>
                  {normalizeMathAndMarkdown(q.question)}
                </ReactMarkdown>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleSpeakQuestion(qIndex, q)}
              className={`p-1.5 rounded-lg flex-shrink-0 transition-colors ${
                speakingIdx === qIndex || loadingIdx === qIndex
                  ? 'bg-primary-100 text-primary-600'
                  : 'text-gray-400 hover:text-primary-600 hover:bg-gray-100'
              }`}
              title="Read question aloud"
              aria-label="Read question aloud"
            >
              {loadingIdx === qIndex ? (
                <Loader2 size={15} className="animate-spin" />
              ) : speakingIdx === qIndex ? (
                <VolumeX size={15} />
              ) : (
                <Volume2 size={15} />
              )}
            </button>
          </div>

          <div className="space-y-2 ml-8">
            {q.options.map((option, oIndex) => {
              const isSelected = answers[qIndex] === oIndex;
              const result = results[qIndex];
              const isCorrectOption = result && oIndex === q.correctAnswer;
              const isWrongSelected = result && isSelected && !result.isCorrect;

              return (
                <button
                  key={oIndex}
                  onClick={() => handleSelect(qIndex, oIndex)}
                  disabled={result !== undefined || evaluating[qIndex]}
                  className={`
                    w-full text-left px-3 py-2 rounded-lg text-sm transition-all border
                    ${isCorrectOption
                      ? 'bg-green-50 border-green-300 text-green-800'
                      : isWrongSelected
                        ? 'bg-red-50 border-red-300 text-red-800'
                        : isSelected
                          ? 'bg-primary-50 border-primary-300 text-primary-700'
                          : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100 hover:border-gray-300'
                    }
                    ${result !== undefined ? 'cursor-default' : 'cursor-pointer'}
                  `}
                >
                  <span className="flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full border flex items-center justify-center text-xs flex-shrink-0">
                      {String.fromCharCode(65 + oIndex)}
                    </span>
                    <span className="flex-1 vidya-markdown break-words [&>p]:m-0">
                      <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]} skipHtml={true}>
                        {normalizeMathAndMarkdown(option)}
                      </ReactMarkdown>
                    </span>
                    {isCorrectOption && <CheckCircle2 size={16} className="ml-auto text-green-600 flex-shrink-0" />}
                    {isWrongSelected && <XCircle size={16} className="ml-auto text-red-500 flex-shrink-0" />}
                  </span>
                </button>
              );
            })}
          </div>

          {results[qIndex] && (
            <div
              className={`mt-3 ml-8 text-xs px-3 py-2 rounded-lg ${
                results[qIndex].isCorrect ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-800'
              }`}
            >
              {results[qIndex].feedback}
            </div>
          )}
        </div>
      ))}

      {allDone && (
        <div className="bg-white rounded-xl p-4 text-center shadow-sm">
          <div className="text-3xl mb-2">
            {score === questions.length ? '🏆' : score >= 2 ? '🌟' : '💪'}
          </div>
          <p className="font-display font-bold text-lg text-gray-800">
            Score: {score}/{questions.length}
          </p>
          <p className="text-sm text-gray-500 mt-1">
            {score === questions.length
              ? (language === 'Hindi' ? 'बहुत बढ़िया! सभी जवाब सही!' : 'Excellent! All answers correct!')
              : score >= 2
                ? (language === 'Hindi' ? 'बहुत अच्छा! थोड़ा और अभ्यास करो!' : 'Good job! Keep practicing!')
                : (language === 'Hindi' ? 'कोई बात नहीं! फिर से कोशिश करो!' : "Don't worry! Try another round!")}
          </p>
        </div>
      )}
    </div>
  );
}
