import React, { useState, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import {
  Bot, User, Volume2, VolumeX, Copy, Check, AlertCircle,
  Sparkles, Loader2, BookOpen, ChevronDown, ChevronUp, FileText
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { sarvamTextToSpeech } from '../services/api';
import { normalizeMathAndMarkdown, mathTextToSpeech } from '../utils/mathTextUtils';
import {
  speak,
  stopSpeaking,
  playBase64Audio,
  isSpeechSynthesisSupported
} from '../utils/speechUtils';

const MARKDOWN_COMPONENTS = {
  h1: ({ children }) => <h3 className="font-display font-bold text-base mt-3 mb-1.5 first:mt-0 text-gray-900">{children}</h3>,
  h2: ({ children }) => <h4 className="font-display font-bold text-sm mt-3 mb-1.5 first:mt-0 text-gray-900">{children}</h4>,
  h3: ({ children }) => <h5 className="font-display font-semibold text-sm mt-2.5 mb-1 first:mt-0 text-gray-900">{children}</h5>,
  h4: ({ children }) => <h6 className="font-semibold text-sm mt-2 mb-1 first:mt-0 text-gray-800">{children}</h6>,
  p: ({ children }) => <p className="mt-2 first:mt-0 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-5 mt-2 space-y-1">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 mt-2 space-y-1">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-gray-900">{children}</strong>,
  blockquote: ({ children }) => (
    <blockquote className="border-l-3 border-primary-300 pl-3 my-2 text-gray-600 italic">{children}</blockquote>
  ),
  code: ({ inline, className, children }) => (
    inline
      ? <code className="bg-gray-100 text-gray-800 px-1.5 py-0.5 rounded text-xs font-mono">{children}</code>
      : <pre className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 my-2 overflow-x-auto text-xs font-mono"><code className={className}>{children}</code></pre>
  )
};

const REHYPE_KATEX_OPTIONS = {
  strict: false,
  throwOnError: false,
  trust: false
};

const INTENT_LABELS = {
  teach: 'Concept Explained',
  simplify: 'Simplified Explanation',
  example: 'Everyday Example',
  story: 'Story Mode',
  translate: 'Translation',
  assessment: 'Quiz Ready',
  greeting: 'Welcome'
};

export default function ChatMessage({ message, language }) {
  const { systemStatus } = useApp();
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [copied, setCopied] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [showSources, setShowSources] = useState(false);
  const isUser = message.role === 'user';

  const speakWithBrowserFallback = (cleanText) => {
    if (!isSpeechSynthesisSupported()) {
      setVoiceError('Text-to-speech is not supported in this browser.');
      setIsSpeaking(false);
      return;
    }

    const result = speak(cleanText, language, {
      onEnd: () => setIsSpeaking(false),
      onError: (errMsg) => {
        setVoiceError(errMsg);
        setIsSpeaking(false);
      }
    });

    if (result.started) {
      setIsSpeaking(true);
    } else if (result.error) {
      setVoiceError(result.error);
      setIsSpeaking(false);
    }
  };

  const handleSpeak = async () => {
    if (isSpeaking || loadingAudio) {
      stopSpeaking();
      setIsSpeaking(false);
      setLoadingAudio(false);
      return;
    }

    setVoiceError('');
    const cleanText = mathTextToSpeech(message.content, language);

    if (systemStatus?.sarvam?.connected) {
      setLoadingAudio(true);
      try {
        const res = await sarvamTextToSpeech(cleanText, language);
        setLoadingAudio(false);
        if (res.success && res.data?.audioBase64) {
          const playRes = playBase64Audio(res.data.audioBase64, res.data.mimeType, {
            onEnd: () => setIsSpeaking(false),
            onError: (errMsg) => {
              setVoiceError(errMsg);
              setIsSpeaking(false);
            }
          });
          if (playRes.started) {
            setIsSpeaking(true);
            return;
          }
        }
      } catch (err) {
        setLoadingAudio(false);
        const sarvamErr = err.response?.data?.error || 'Sarvam TTS unavailable.';
        // Fall back to browser speechSynthesis if available
        if (isSpeechSynthesisSupported()) {
          speakWithBrowserFallback(cleanText);
          return;
        }
        setVoiceError(sarvamErr);
        return;
      }
    }

    speakWithBrowserFallback(cleanText);
  };

  const renderedMarkdown = useMemo(
    () => (isUser ? message.content : normalizeMathAndMarkdown(message.content)),
    [isUser, message.content]
  );

  const handleCopy = () => {
    navigator.clipboard.writeText(renderedMarkdown).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="flex-shrink-0 w-9 h-9 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl flex items-center justify-center shadow-sm">
          <Bot size={18} className="text-white" />
        </div>
      )}

      <div className={`max-w-[85%] sm:max-w-[80%] ${isUser ? 'order-first' : ''}`}>
        <div
          className={`
            rounded-2xl px-4 py-3 text-sm leading-relaxed
            ${isUser
              ? 'bg-primary-600 text-white rounded-tr-md'
              : 'bg-white border border-gray-100 text-gray-700 rounded-tl-md shadow-sm'
            }
          `}
        >
          {!isUser && (message.isDemo || message.intent || message.ragUsed || message.answerType) && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {message.isDemo && (
                <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-lg font-medium">
                  ⚠️ Demo Mode (Sample)
                </span>
              )}
              {!message.isDemo && message.ragUsed && (
                <span className="text-xs bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1">
                  <BookOpen size={11} />
                  RAG Grounded · NCERT
                </span>
              )}
              {!message.isDemo && !message.ragUsed && message.answerType === 'general_ai' && message.intent !== 'greeting' && (
                <span className="text-xs bg-slate-100 text-slate-600 border border-slate-200 px-2 py-0.5 rounded-lg font-medium">
                  General AI
                </span>
              )}
              {message.intent && INTENT_LABELS[message.intent] && (
                <span className="text-xs bg-primary-50 text-primary-700 px-2 py-0.5 rounded-lg font-medium inline-flex items-center gap-1">
                  <Sparkles size={11} />
                  {INTENT_LABELS[message.intent]}
                </span>
              )}
              {Array.isArray(message.tasksExecuted) && message.tasksExecuted.length > 0 && (
                <span className="text-[11px] bg-accent-50 text-accent-600 px-2 py-0.5 rounded-lg">
                  Workflow: {message.tasksExecuted.map((t) => t.replace('_task', '').replace('_', ' ')).join(' → ')}
                </span>
              )}
            </div>
          )}

          {isUser ? (
            <div className="whitespace-pre-wrap break-words">{message.content}</div>
          ) : (
            <div className="vidya-markdown break-words">
              <ReactMarkdown
                remarkPlugins={[remarkMath]}
                rehypePlugins={[[rehypeKatex, REHYPE_KATEX_OPTIONS]]}
                components={MARKDOWN_COMPONENTS}
                skipHtml={true}
              >
                {renderedMarkdown}
              </ReactMarkdown>
            </div>
          )}

          {!isUser && message.ragUsed && Array.isArray(message.sources) && message.sources.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-emerald-100">
              <button
                type="button"
                onClick={() => setShowSources((prev) => !prev)}
                className="w-full flex items-center justify-between text-xs font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 transition-colors"
              >
                <span className="inline-flex items-center gap-1.5">
                  <FileText size={13} />
                  Knowledge Sources ({message.sources.length} NCERT {message.sources.length === 1 ? 'excerpt' : 'excerpts'})
                </span>
                {showSources ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>

              {showSources && (
                <div className="mt-2 space-y-2">
                  {message.sources.map((src, idx) => (
                    <div
                      key={src.id || idx}
                      className="text-xs bg-emerald-50/40 border border-emerald-100 rounded-xl p-2.5 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="font-semibold text-gray-800">{src.book}</span>
                        <span className="text-[11px] bg-white text-emerald-700 border border-emerald-200 px-1.5 py-0.5 rounded-md font-medium">
                          Class {src.classLevel} · {src.subject} · Page {src.page}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-emerald-800">{src.chapter}</p>
                      {src.excerpt && (
                        <p className="text-[11px] text-gray-600 leading-relaxed bg-white/80 rounded-lg p-2 border border-gray-100">
                          “{src.excerpt}”
                        </p>
                      )}
                      {src.sourceFile && (
                        <p className="text-[10px] text-gray-400">
                          Source PDF: {src.sourceFile}{typeof src.score === 'number' ? ` · Match ${(src.score * 100).toFixed(0)}%` : ''}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {!isUser && (
          <div className="flex items-center gap-1 mt-1.5 ml-1">
            <button
              onClick={handleSpeak}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-colors ${
                isSpeaking || loadingAudio
                  ? 'bg-primary-100 text-primary-700 font-medium'
                  : 'text-gray-500 hover:text-primary-600 hover:bg-gray-100'
              }`}
              title={isSpeaking ? 'Stop speaking' : `Read aloud in ${language}`}
              aria-label={isSpeaking ? 'Stop speaking' : 'Read answer aloud'}
            >
              {loadingAudio ? (
                <Loader2 size={14} className="animate-spin" />
              ) : isSpeaking ? (
                <VolumeX size={14} />
              ) : (
                <Volume2 size={14} />
              )}
              <span>{loadingAudio ? 'Loading...' : isSpeaking ? 'Stop' : 'Listen'}</span>
            </button>

            <button
              onClick={handleCopy}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
              title="Copy answer"
              aria-label="Copy answer"
            >
              {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
            </button>

            <span className="text-xs text-gray-300 ml-2">
              {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        )}

        {voiceError && (
          <div className="text-xs text-amber-700 mt-1.5 ml-1 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg flex items-start gap-1.5">
            <AlertCircle size={13} className="flex-shrink-0 mt-0.5" />
            <span>{voiceError}</span>
          </div>
        )}
      </div>

      {isUser && (
        <div className="flex-shrink-0 w-9 h-9 bg-primary-100 rounded-xl flex items-center justify-center">
          <User size={18} className="text-primary-600" />
        </div>
      )}
    </div>
  );
}
