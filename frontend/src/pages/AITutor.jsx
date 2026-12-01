import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Trash2, Sparkles, Info, Loader2, MicOff } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { chatWithAI } from '../services/api';
import { isSpeechRecognitionSupported, isAudioRecordingSupported } from '../utils/speechUtils';
import { SUPPORTED_LANGUAGES, getTutorLocalization } from '../utils/tutorLocalization';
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
    recordHistoryEntry,
    systemStatus
  } = useApp();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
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

  const sendMessage = useCallback(async (rawMessage) => {
    const msg = (rawMessage || '').trim();
    if (!msg || loading) return;

    setInput('');
    setError('');
    addChatMessage('user', msg);
    setLoading(true);

    try {
      const result = await chatWithAI(msg, classLevel, subject, language, sessionId);

      if (result.success) {
        const { response, intent, tasksExecuted, quiz, isDemo, sessionId: sid } = result.data;
        setSessionId(sid);
        addChatMessage('assistant', response, { isDemo, intent, tasksExecuted });

        if (quiz && quiz.quiz) {
          addChatMessage('quiz', '', { quizData: quiz.quiz, isDemo, topic: msg });
        }
      } else {
        setError(result.error || 'Failed to get response');
      }
    } catch (err) {
      console.error('Chat error:', err);
      const errMsg = err.response?.data?.error || err.message || 'Network error. Is the backend server running on port 5000?';
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  }, [loading, classLevel, subject, language, sessionId, addChatMessage, setSessionId]);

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
            onChange={(e) => setClassLevel(Number(e.target.value))}
            className="text-xs font-medium bg-white border border-gray-200 rounded-xl px-2.5 py-2 outline-none focus:border-primary-400"
            aria-label="Select class"
          >
            {[1, 2, 3, 4, 5].map((c) => (
              <option key={c} value={c}>Class {c}</option>
            ))}
          </select>

          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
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

      {/* Error */}
      {error && (
        <div className="mb-3 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5 text-sm text-red-600 flex items-start gap-2">
          <Info size={16} className="flex-shrink-0 mt-0.5" />
          <span>{error}</span>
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
