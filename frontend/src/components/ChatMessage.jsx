import React, { useState } from 'react';
import { Bot, User, Volume2, VolumeX, Copy, Check, AlertCircle, Sparkles, Loader2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { sarvamTextToSpeech } from '../services/api';
import {
  speak,
  stopSpeaking,
  playBase64Audio,
  isSpeechSynthesisSupported
} from '../utils/speechUtils';

function renderFormattedLine(line) {
  const parts = line.split(/(\*\*.*?\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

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
    const cleanText = message.content.replace(/[*#_~`]/g, '').replace(/\n+/g, '. ');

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

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const lines = message.content.split('\n');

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
          {!isUser && (message.isDemo || message.intent) && (
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              {message.isDemo && (
                <span className="text-xs bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-lg font-medium">
                  ⚠️ Demo Mode (Sample)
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

          <div className="whitespace-pre-wrap break-words">
            {lines.map((line, i) => (
              <p key={i} className={`${i > 0 ? 'mt-1.5' : ''} ${line.trim() === '' ? 'h-2' : ''}`}>
                {line.trim() === '' ? '\u00A0' : renderFormattedLine(line)}
              </p>
            ))}
          </div>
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
