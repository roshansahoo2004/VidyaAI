import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import AITutor from './pages/AITutor';
import Translation from './pages/Translation';
import PracticeQuiz from './pages/PracticeQuiz';
import LearningHistory from './pages/LearningHistory';
import SettingsPage from './pages/Settings';
import ChapterExplorer from './pages/ChapterExplorer';

function AppContent() {
  const { currentPage } = useApp();

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard': return <Dashboard />;
      case 'tutor': return <AITutor />;
      case 'explorer': return <ChapterExplorer />;
      case 'translation': return <Translation />;
      case 'quiz': return <PracticeQuiz />;
      case 'history': return <LearningHistory />;
      case 'settings': return <SettingsPage />;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="flex min-h-screen bg-cream">
      <Sidebar />
      <main className="flex-1 p-4 lg:p-8 lg:ml-0 overflow-y-auto">
        <div className="lg:hidden h-12" />
        {renderPage()}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}
