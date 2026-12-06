import React from 'react';
import {
  LayoutDashboard, MessageCircle, Languages, ClipboardList,
  History, Settings, BookOpen, Menu, X, GraduationCap
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { getUIStrings } from '../utils/uiLocalization';

const navItems = [
  { id: 'dashboard', key: 'dashboard', icon: LayoutDashboard },
  { id: 'tutor', key: 'tutor', icon: MessageCircle },
  { id: 'explorer', key: 'explorer', icon: BookOpen },
  { id: 'translation', key: 'translation', icon: Languages },
  { id: 'quiz', key: 'quiz', icon: ClipboardList },
  { id: 'history', key: 'history', icon: History },
  { id: 'settings', key: 'settings', icon: Settings },
];

export default function Sidebar() {
  const { currentPage, setCurrentPage, sidebarOpen, setSidebarOpen, systemStatus, language } = useApp();
  const ui = getUIStrings(language);
  const s = ui.sidebar;

  return (
    <>
      {/* Mobile menu button */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-xl shadow-md"
        aria-label={sidebarOpen ? s.closeMenu : s.openMenu}
      >
        {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/20 z-30"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-40
        w-64 bg-white border-r border-gray-100 
        flex flex-col transition-transform duration-300
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Logo — brand name VidyaAI always stays in English */}
        <div className="p-6 border-b border-gray-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-accent-500 rounded-xl flex items-center justify-center flex-shrink-0">
              <GraduationCap className="text-white" size={22} />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-lg text-gray-800 leading-tight">{ui.brandName}</h1>
              <p className="text-xs text-gray-400 font-medium leading-snug">{s.tagline}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => { setCurrentPage(item.id); setSidebarOpen(false); }}
                className={`
                  w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 text-left
                  ${isActive
                    ? 'bg-primary-50 text-primary-700 shadow-sm'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-700'
                  }
                `}
              >
                <Icon size={20} className="flex-shrink-0" />
                <span className="leading-snug break-words">{s.nav[item.key]}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-gray-50 space-y-2">
          {systemStatus && (
            <div className="space-y-1.5">
              <div className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
                systemStatus.aiMode === 'live'
                  ? 'bg-emerald-50 text-emerald-700'
                  : systemStatus.aiMode === 'error'
                    ? 'bg-red-50 text-red-700'
                    : 'bg-amber-50 text-amber-800'
              }`}>
                <span>{s.aiProviderLabel}</span>
                <span className="text-right">
                  {systemStatus.aiMode === 'live'
                    ? s.aiStatus.live
                    : systemStatus.aiMode === 'error'
                      ? s.aiStatus.error
                      : s.aiStatus.demo}
                </span>
              </div>
              {systemStatus.sarvam && (
                <div className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
                  systemStatus.sarvam.connected
                    ? 'bg-emerald-50 text-emerald-700'
                    : systemStatus.sarvam.status === 'error'
                      ? 'bg-red-50 text-red-700'
                      : 'bg-gray-100 text-gray-600'
                }`}>
                  <span>{s.sarvamLabel}</span>
                  <span className="text-right">
                    {systemStatus.sarvam.connected
                      ? s.sarvamStatus.connected
                      : systemStatus.sarvam.status === 'error'
                        ? s.sarvamStatus.error
                        : s.sarvamStatus.notConfigured}
                  </span>
                </div>
              )}
            </div>
          )}
          <div className="bg-gradient-to-r from-primary-50 to-accent-50 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <BookOpen size={16} className="text-primary-600 flex-shrink-0" />
              <span className="text-xs font-semibold text-primary-700">{s.footerTitle}</span>
            </div>
            <p className="text-xs text-gray-500 leading-snug">{s.footerSubtitle}</p>
          </div>
        </div>
      </aside>
    </>
  );
}
