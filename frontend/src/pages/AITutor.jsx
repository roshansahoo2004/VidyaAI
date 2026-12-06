import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Trash2, Sparkles, Info, Loader2, MicOff, RefreshCw, AlertTriangle, BookOpen, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { chatWithAI } from '../services/api';
import { isSpeechRecognitionSupported, isAudioRecordingSupported } from '../utils/speechUtils';
import { SUPPORTED_LANGUAGES, getTutorLocalization, formatAiServiceError } from '../utils/tutorLocalization';
import ChatMessage from '../components/ChatMessage';
import SpeechInput from '../components/SpeechInput';
import QuizCard from '../components/QuizCard';

const SUBJECTS = ['Mathematics', 'Science', 'English', 'EVS'];

export default function AITutor() {
  const {
    classLevel, setClassLevel,
    subject, setSubject,
    language, setLanguage,
    sessionId, setSessionId,
    chatHistory, setChatHistory, addChatMessage, clearChat,
    pendingTutorPrompt, setPendingTutorPrompt,
    tutorChapterScope, setTutorChapterScope,
    recordHistoryEntry,
    systemStatus
  } = useApp();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const clearChapterNextRef = useRef(false);
  const chatEndRef = useRef(null);
  const inputRef = useRef(null);
  const speechSupported = isSpeechRecognitionSupported() || (Boolean(systemStatus?.sarvam?.connected) && isAudioRecordingSupported());
  const localized = getTutorLocalization(language, classLevel, subject);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, loading]);

  // Keep welcome message synchronized with current language, class, and subject immediately
  useEffect(() => {
    const localizedWelcome = localized.welcomeMessage;
    setChatHistory((prev) => {
      if (prev.length === 0) {
        return [{
          id: Date.now() + Math.random(),
          role: 'assistant',
          content: localizedWelcome,
          timestamp: new Date().toISOString(),
          isDemo: false,
          isWelcome: true,
          intent: 'greeting'
        }];
      }

      const hasWelcome = prev.some((msg) => msg.isWelcome);
      if (!hasWelcome) return prev;

      let changed = false;
      const next = prev.map((msg) => {
        if (msg.isWelcome && msg.content !== localizedWelcome) {
          changed = true;
          return { ...msg, content: localizedWelcome };
        }
        return msg;
      });
      return changed ? next : prev;
    });
  }, [chatHistory.length, setChatHistory, localized.welcomeMessage]);

  const sendMessage = useCallback(async (rawMessage, { isRetry = false } = {}) => {
    const msg = (rawMessage || '').trim();
    if (!msg || loading) return;

    if (!isRetry) {
      setInput('');
      const lastUserMsg = [...chatHistory].reverse().find((m) => m.role === 'user');
      if (!lastUserMsg || lastUserMsg.content !== msg) {
        addChatMessage('user', msg);
      } else if (chatHistory[chatHistory.length - 1]?.role !== 'user') {
        addChatMessage('user', msg);
      }
    }
    setErrorState(null);
    setLoading(true);

    try {
      const scopedMatches =
        tutorChapterScope &&
        Number(tutorChapterScope.classLevel) === Number(classLevel) &&
        tutorChapterScope.subject === subject;

      const chatExtra = scopedMatches
        ? {
            chapter: tutorChapterScope.chapter,
            chapterNumber: tutorChapterScope.chapterNumber || null
          }
        : clearChapterNextRef.current
          ? { clearChapter: true }
          : {};

      const result = await chatWithAI(msg, classLevel, subject, language, sessionId, chatExtra);
      clearChapterNextRef.current = false;

      if (result.success) {
        const {
          response,
          intent,
          tasksExecuted,
          quiz,
          isDemo,
          ragUsed,
          answerType,
          sources,
          retrievalQuery,
          sessionId: sid
        } = result.data;
        setSessionId(sid);
        addChatMessage('assistant', response, {
          isDemo,
          intent,
          tasksExecuted,
          ragUsed,
          answerType,
          sources,
          retrievalQuery
        });

        if (quiz && quiz.quiz) {
          addChatMessage('quiz', '', { quizData: quiz.quiz, isDemo, topic: msg });
        }
      } else {
        setErrorState({ err: { response: { data: result } }, failedQuestion: msg });
      }
    } catch (err) {
      setErrorState({ err, failedQuestion: msg });
    } finally {
      setLoading(false);
    }
  }, [loading, classLevel, subject, language, sessionId, tutorChapterScope, chatHistory, addChatMessage, setSessionId]);

  const handleRetry = () => {
    if (errorState?.failedQuestion && !loading) {
      sendMessage(errorState.failedQuestion, { isRetry: true });
    }
  };

  const formattedError = errorState ? formatAiServiceError(errorState.err, language) : null;

  // Automatically process pending topic or quick question launched from Dashboard/History
  useEffect(() => {
    if (pendingTutorPrompt && !loading) {
      const promptToRun = pendingTutorPrompt;
      setPendingTutorPrompt('');
      sendMessage(promptToRun);
    }
  }, [pendingTutorPrompt, loading, setPendingTutorPrompt, sendMessage]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  const handleSpeechTranscript = (text) => {
    setInput((prev) => (prev ? `${prev} ${text}` : text));
    inputRef.current?.focus();
  };

  const quickPrompts = localized.quickPrompts;

  return (
    <div className="flex flex-col h-[calc(100vh-3rem)] max-w-4xl mx-auto">
      {/* Header + Inline Class / Subject / Language Selectors */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
            <Sparkles size={22} className="text-primary-500" /> AI Tutor
          </h2>
          <p className="text-xs text-gray-500">
            Adaptive Mother-Tongue Assistant · Class {classLevel} · {subject} · {language}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={classLevel}
            onChange={(e) => {
              setClassLevel(Number(e.target.value));
              setTutorChapterScope(null);
            }}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none focus:border-primary-400"
            aria-label="Select class"
          >
            {[1, 2, 3, 4, 5].map((c) => (
              <option key={c} value={c}>Class {c}</option>
            ))}
          </select>

          <select
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              setTutorChapterScope(null);
            }}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none focus:border-primary-400"
            aria-label="Select subject"
          >
            {SUBJECTS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none focus:border-primary-400"
            aria-label="Select language"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>

          <button
            onClick={clearChat}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            title="Clear chat"
          >
            <Trash2 size={14} /> Clear
          </button>
        </div>
      </div>

      {/* Active NCERT Chapter Scope Banner */}
      {tutorChapterScope &&
        Number(tutorChapterScope.classLevel) === Number(classLevel) &&
        tutorChapterScope.subject === subject && (
        <div className="mb-3 flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen size={14} className="text-emerald-700 flex-shrink-0" />
            <span className="font-semibold truncate">
              Chapter Focus: {tutorChapterScope.chapter}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setTutorChapterScope(null);
              clearChapterNextRef.current = true;
            }}
            className="inline-flex items-center gap-1 text-emerald-700 hover:text-emerald-900 font-semibold px-2 py-0.5 rounded-lg hover:bg-emerald-100 transition-colors flex-shrink-0"
          >
            <X size={13} />
            <span>Clear Scope</span>
          </button>
        </div>
      )}

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4 pr-1">
        {chatHistory.map((msg) => (
          msg.role === 'quiz' ? (
            <QuizCard
              key={msg.id}
              questions={msg.quizData}
              language={language}
              isDemo={msg.isDemo}
              onQuizComplete={(score, total) => {
                recordHistoryEntry({
                  type: 'quiz',
                  preview: `Tutor Quiz (${msg.topic || subject}): Scored ${score}/${total}`
                });
              }}
            />
          ) : (
            <ChatMessage key={msg.id} message={msg} language={language} />
          )
        ))}

        {loading && (
          <div className="flex gap-3">
            <div className="w-9 h-9 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl flex items-center justify-center">
              <Loader2 size={18} className="text-white animate-spin" />
            </div>
            <div className="bg-white border border-gray-100 rounded-2xl rounded-tl-md px-4 py-3 shadow-sm">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 bg-primary-400 rounded-full typing-dot" />
                <div className="w-2 h-2 bg-primary-400 rounded-full typing-dot" />
                <div className="w-2 h-2 bg-primary-400 rounded-full typing-dot" />
              </div>
            </div>
          </div>
        )}

        <div ref={chatEndRef} />
      </div>

      {/* Graceful Speech Recognition Fallback Notice */}
      {!speechSupported && (
        <div className="mb-2 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-800 flex items-center gap-2">
          <MicOff size={14} className="flex-shrink-0" />
          <span>Voice input is not supported in this browser. You can type your question directly below (or use Chrome/Edge for voice input).</span>
        </div>
      )}

      {/* Error / Service Usage Limit Notice with Preserved Question & Retry */}
      {formattedError && (
        <div
          role="alert"
          className={`mb-3 rounded-xl px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3 border ${
            formattedError.isQuotaError
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <div className="flex items-start gap-2.5 flex-1 min-w-0">
            {formattedError.isQuotaError ? (
              <AlertTriangle size={18} className="flex-shrink-0 mt-0.5 text-amber-600" />
            ) : (
              <Info size={18} className="flex-shrink-0 mt-0.5 text-red-600" />
            )}
            <div className="space-y-0.5">
              <p className="font-medium leading-snug">{formattedError.message}</p>
              {formattedError.waitHint && (
                <p className="text-xs opacity-80">{formattedError.waitHint}</p>
              )}
            </div>
          </div>

          {errorState?.failedQuestion && (
            <button
              type="button"
              onClick={handleRetry}
              disabled={loading}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 shadow-sm transition-colors disabled:opacity-50"
            >
              <RefreshCw size={13} />
              <span>{formattedError.retryLabel}</span>
            </button>
          )}
        </div>
      )}

      {/* Input Area */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-2 flex items-end gap-2">
        <SpeechInput language={language} onTranscript={handleSpeechTranscript} />

        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={localized.inputPlaceholder}
          rows={1}
          className="flex-1 resize-none py-2.5 px-3 rounded-xl border-0 focus:ring-0 outline-none text-sm text-gray-700 placeholder-gray-400 max-h-32 overflow-y-auto"
          style={{ minHeight: '2.5rem' }}
        />

        <button
          onClick={() => sendMessage(input)}
          disabled={!input.trim() || loading}
          className={`
            p-2.5 rounded-xl transition-all duration-200
            ${input.trim() && !loading
              ? 'bg-primary-600 text-white hover:bg-primary-700 shadow-sm'
              : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }
          `}
          aria-label="Send message"
        >
          <Send size={20} />
        </button>
      </div>

      {/* Quick Pedagogy Actions */}
      <div className="flex gap-2 mt-3 overflow-x-auto pb-1">
        {quickPrompts.map((prompt, i) => (
          <button
            key={i}
            onClick={() => sendMessage(prompt.text)}
            disabled={loading}
            className="flex-shrink-0 text-xs bg-primary-50 text-primary-700 px-3 py-1.5 rounded-full hover:bg-primary-100 transition-colors font-medium disabled:opacity-50"
          >
            {prompt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
