import React, { useState, useRef, useCallback, useEffect } from 'react';
import { Mic, MicOff, AlertCircle, Loader2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { sarvamSpeechToText } from '../services/api';
import {
  createSpeechRecognition,
  isSpeechRecognitionSupported,
  isAudioRecordingSupported,
  blobToBase64
} from '../utils/speechUtils';

export default function SpeechInput({ language, onTranscript }) {
  const { systemStatus } = useApp();
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState('');

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);

  const browserSttSupported = isSpeechRecognitionSupported();
  const sarvamSttReady = Boolean(systemStatus?.sarvam?.connected) && isAudioRecordingSupported();
  const anyVoiceInputAvailable = sarvamSttReady || browserSttSupported;

  const cleanupMedia = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    chunksRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore cleanup errors
        }
        recognitionRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      cleanupMedia();
    };
  }, [language, cleanupMedia]);

  const startBrowserRecognition = useCallback(() => {
    if (!browserSttSupported) {
      setError('Speech recognition is unavailable in this browser. Please type your question or open in Chrome/Edge.');
      return;
    }

    const recognition = createSpeechRecognition(language);
    if (!recognition) {
      setError('Could not initialize speech recognition.');
      return;
    }

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event) => {
      let final = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim);
      if (final.trim()) {
        onTranscript(final.trim());
        setInterimText('');
      }
    };

    recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone permission denied. Allow mic access in browser settings or type your question.');
      } else if (event.error === 'no-speech') {
        setError('No speech heard. Speak closer to the mic and try again.');
      } else if (event.error === 'language-not-supported') {
        setError(`Browser speech recognition does not support ${language} here. Please type your question.`);
      } else {
        setError(`Speech recognition error (${event.error}). You can type your question instead.`);
      }
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
      setInterimText('');
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setError('Could not start microphone. Please try again.');
      setIsListening(false);
    }
  }, [browserSttSupported, language, onTranscript]);

  const startSarvamRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg', 'audio/mp4'];
      const chosenType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = chosenType ? new MediaRecorder(stream, { mimeType: chosenType }) : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mimeType });
        cleanupMedia();
        setIsListening(false);

        if (blob.size < 200) {
          setError('Recording was too short. Please try speaking again.');
          return;
        }

        setIsTranscribing(true);
        try {
          const base64 = await blobToBase64(blob);
          const res = await sarvamSpeechToText(base64, mimeType, language);
          if (res.success && res.data?.transcript) {
            onTranscript(res.data.transcript);
          } else {
            setError('No speech was recognized. Please try again or type your question.');
          }
        } catch (err) {
          const msg = err.response?.data?.error || err.message || 'Sarvam STT failed.';
          setError(`${msg} You can still type your question.`);
        } finally {
          setIsTranscribing(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
    } catch (err) {
      cleanupMedia();
      setIsListening(false);
      if (err?.name === 'NotAllowedError') {
        setError('Microphone permission denied. Allow mic access in browser settings.');
      } else {
        setError('Could not access microphone for recording.');
      }
    }
  }, [cleanupMedia, language, onTranscript]);

  const startListening = useCallback(() => {
    setError('');
    if (sarvamSttReady) {
      startSarvamRecording();
    } else {
      startBrowserRecognition();
    }
  }, [sarvamSttReady, startSarvamRecording, startBrowserRecognition]);

  const stopListening = useCallback(() => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        cleanupMedia();
        setIsListening(false);
      }
      return;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, [cleanupMedia]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={isListening ? stopListening : startListening}
        disabled={isTranscribing}
        className={`
          p-2.5 rounded-xl transition-all duration-200
          ${isTranscribing
            ? 'bg-primary-100 text-primary-600 cursor-wait'
            : !anyVoiceInputAvailable
              ? 'bg-gray-100 text-gray-400 hover:bg-gray-200'
              : isListening
                ? 'bg-red-100 text-red-600 animate-pulse ring-2 ring-red-200'
                : 'bg-primary-50 text-primary-600 hover:bg-primary-100'
          }
        `}
        title={
          isTranscribing
            ? 'Transcribing with Sarvam AI...'
            : !anyVoiceInputAvailable
              ? 'Voice input unavailable in this browser (click for details)'
              : isListening
                ? 'Stop recording'
                : sarvamSttReady
                  ? `Speak in ${language} (Sarvam AI STT)`
                  : `Speak your question in ${language}`
        }
        aria-label={isListening ? 'Stop voice input' : 'Start voice input'}
      >
        {isTranscribing ? (
          <Loader2 size={20} className="animate-spin" />
        ) : isListening ? (
          <MicOff size={20} />
        ) : (
          <Mic size={20} />
        )}
      </button>

      {isListening && (
        <div className="absolute bottom-full mb-2 left-0 bg-white border border-primary-200 rounded-xl px-3 py-2 shadow-lg text-xs text-primary-700 whitespace-nowrap max-w-xs truncate z-20">
          {sarvamSttReady
            ? `🎤 Recording for Sarvam AI (${language})... Click mic to finish`
            : interimText
              ? `🎤 ${interimText}`
              : `🎤 Listening in ${language}...`}
        </div>
      )}

      {isTranscribing && (
        <div className="absolute bottom-full mb-2 left-0 bg-white border border-primary-200 rounded-xl px-3 py-2 shadow-lg text-xs text-primary-700 whitespace-nowrap z-20">
          Transcribing audio with Sarvam AI...
        </div>
      )}

      {error && (
        <div className="absolute bottom-full mb-2 left-0 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 shadow-lg text-xs text-amber-800 flex items-start gap-2 w-64 z-20">
          <AlertCircle size={14} className="flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => setError('')}
              className="mt-1 underline text-[11px] font-semibold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
