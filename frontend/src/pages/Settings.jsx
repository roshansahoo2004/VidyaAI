import React, { useState, useEffect, useCallback } from 'react';
import { Settings as SettingsIcon, Globe, Server, Info, CheckCircle2, XCircle, AlertTriangle, Volume2, Cpu, RefreshCw } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getSarvamStatus } from '../services/api';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  getVoiceMatchInfo
} from '../utils/speechUtils';

export default function SettingsPage() {
  const { classLevel, setClassLevel, subject, setSubject, language, setLanguage, systemStatus, refreshSystemStatus } = useApp();
  const [sarvamStatus, setSarvamStatus] = useState(null);
  const [checkingSarvam, setCheckingSarvam] = useState(false);
  const [voiceInfo, setVoiceInfo] = useState({ matchingVoices: [], locale: 'en-IN', totalVoicesCount: 0 });

  const loadSarvam = useCallback(async (refresh = false) => {
    setCheckingSarvam(true);
    try {
      const res = await getSarvamStatus(refresh);
      setSarvamStatus(res.data);
      if (refresh) {
        await refreshSystemStatus();
      }
    } catch {
      setSarvamStatus({
        status: 'error',
        configured: false,
        connected: false,
        message: 'Could not reach backend Sarvam status endpoint.'
      });
    } finally {
      setCheckingSarvam(false);
    }
  }, [refreshSystemStatus]);

  useEffect(() => {
    loadSarvam(false);
  }, [loadSarvam]);

  useEffect(() => {
    const loadVoices = () => setVoiceInfo(getVoiceMatchInfo(language));
    loadVoices();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, [language]);

  const StatusBadge = ({ ok, errorState = false, label }) => (
    <div className={`flex items-center gap-2 text-sm font-medium ${
      ok ? 'text-green-600' : errorState ? 'text-red-600' : 'text-amber-600'
    }`}>
      {ok ? <CheckCircle2 size={16} /> : errorState ? <XCircle size={16} /> : <AlertTriangle size={16} />}
      <span>{label}</span>
    </div>
  );

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="font-display font-bold text-xl text-gray-800 flex items-center gap-2">
          <SettingsIcon size={22} className="text-primary-500" /> Settings & Service Status
        </h2>
        <p className="text-sm text-gray-500 mt-1">Configure your learning preferences and inspect live AI/speech integrations</p>
      </div>

      {/* Preferences */}
      <div className="card space-y-4">
        <h3 className="font-display font-semibold text-gray-700 flex items-center gap-2">
          <Globe size={18} /> Learning Preferences
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-1">Class</label>
            <select value={classLevel} onChange={(e) => setClassLevel(Number(e.target.value))} className="input-field">
              {[1, 2, 3, 4, 5].map((c) => <option key={c} value={c}>Class {c}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-1">Subject</label>
            <select value={subject} onChange={(e) => setSubject(e.target.value)} className="input-field">
              {['Mathematics', 'Science', 'English', 'EVS'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium text-gray-600 block mb-1">Language</label>
            <select value={language} onChange={(e) => setLanguage(e.target.value)} className="input-field">
              {['English', 'Hindi', 'Punjabi', 'Odia', 'Bengali', 'Tamil', 'Telugu', 'Marathi'].map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Groq AI Mode Status */}
      <div className="card space-y-3">
        <h3 className="font-display font-semibold text-gray-700 flex items-center gap-2">
          <Cpu size={18} /> AI Engine Status (Groq LLM)
        </h3>
        {systemStatus ? (
          <>
            <StatusBadge
              ok={systemStatus.aiMode === 'live'}
              errorState={systemStatus.aiMode === 'error'}
              label={
                systemStatus.aiMode === 'live'
                  ? `Connected — Live Groq AI active (${systemStatus.model})`
                  : systemStatus.groqConfigured
                    ? `Error — Groq verification failed: ${systemStatus.lastError || 'unknown error'}`
                    : 'Not Configured — Demo Mode active (set GROQ_API_KEY in backend/.env)'
              }
            />
            <p className="text-xs text-gray-500">
              Active Provider: <span className="font-semibold">{systemStatus.provider}</span> · Endpoint: <code>{systemStatus.endpoint}</code>
            </p>
            {systemStatus.aiMode !== 'live' && (
              <p className="text-xs text-gray-500">
                Responses currently come from built-in Demo Mode templates unless a verified Groq key is active. Add <code>GROQ_API_KEY</code> in <code>backend/.env</code> and restart the backend for live AI generation.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-amber-600">Could not reach backend status endpoint.</p>
        )}
      </div>

      {/* Sarvam AI Service Status */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display font-semibold text-gray-700 flex items-center gap-2">
            <Server size={18} /> Sarvam AI Service Status (STT, TTS & Translation)
          </h3>
          <button
            type="button"
            onClick={() => loadSarvam(true)}
            disabled={checkingSarvam}
            className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw size={13} className={checkingSarvam ? 'animate-spin' : ''} />
            {checkingSarvam ? 'Checking...' : 'Re-check'}
          </button>
        </div>

        {sarvamStatus ? (
          <>
            <StatusBadge
              ok={sarvamStatus.connected}
              errorState={sarvamStatus.status === 'error'}
              label={
                sarvamStatus.connected
                  ? 'Connected — Live Sarvam AI verified'
                  : sarvamStatus.status === 'error'
                    ? `Error — Sarvam verification failed`
                    : 'Not Configured — SARVAM_API_KEY missing in backend/.env'
              }
            />
            <p className="text-sm text-gray-600">{sarvamStatus.message}</p>

            {sarvamStatus.models && (
              <div className="text-xs text-gray-500 bg-gray-50 rounded-xl p-3 space-y-1">
                <p><span className="font-semibold">Endpoint:</span> <code>{sarvamStatus.endpoint}</code></p>
                <p>
                  <span className="font-semibold">Models:</span>{' '}
                  Translation <code>{sarvamStatus.models.translation}</code> · TTS <code>{sarvamStatus.models.tts}</code> ({sarvamStatus.models.ttsSpeaker}) · STT <code>{sarvamStatus.models.stt}</code>
                </p>
                <p>
                  <span className="font-semibold">Active Capabilities:</span>{' '}
                  Translation: {sarvamStatus.capabilities?.translation ? 'Active' : 'Fallback (Groq/Demo)'} · STT: {sarvamStatus.capabilities?.stt ? 'Active' : 'Fallback (Web Speech)'} · TTS: {sarvamStatus.capabilities?.tts ? 'Active' : 'Fallback (Web Speech)'}
                </p>
              </div>
            )}

            {!sarvamStatus.connected && (
              <div className="bg-blue-50 rounded-xl p-3 text-xs text-blue-700 flex items-start gap-2">
                <Info size={14} className="flex-shrink-0 mt-0.5" />
                <span>
                  Set <code>SARVAM_API_KEY</code> in <code>backend/.env</code> and restart the backend (or click Re-check) to enable Sarvam AI Indian speech & translation. Browser Web Speech APIs and Groq multilingual fallback remain active automatically.
                </span>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-gray-400">Loading Sarvam AI status...</p>
        )}
      </div>

      {/* Browser Speech Fallback Status */}
      <div className="card space-y-3">
        <h3 className="font-display font-semibold text-gray-700 flex items-center gap-2">
          <Volume2 size={18} /> Browser Speech Fallback (Web Speech API)
        </h3>
        <StatusBadge
          ok={isSpeechRecognitionSupported()}
          label={isSpeechRecognitionSupported() ? 'Browser SpeechRecognition available' : 'Browser SpeechRecognition unavailable (use Chrome/Edge or Sarvam STT)'}
        />
        <StatusBadge
          ok={isSpeechSynthesisSupported()}
          label={isSpeechSynthesisSupported() ? 'Browser speechSynthesis API available' : 'Browser speechSynthesis not supported'}
        />
        <div className="text-sm text-gray-500">
          <p className="font-medium mb-1">
            Browser voices matching {language} ({voiceInfo.locale}):
          </p>
          {voiceInfo.matchingVoices.length > 0 ? (
            <ul className="list-disc list-inside text-xs space-y-0.5">
              {voiceInfo.matchingVoices.slice(0, 5).map((v, i) => <li key={i}>{v.name} ({v.lang})</li>)}
              {voiceInfo.matchingVoices.length > 5 && <li>...and {voiceInfo.matchingVoices.length - 5} more</li>}
            </ul>
          ) : (
            <p className="text-xs text-amber-600">
              No local browser voice matching {language} ({voiceInfo.locale}). {sarvamStatus?.connected ? 'Sarvam AI TTS will handle playback.' : 'Install an OS voice pack or connect Sarvam AI.'}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
