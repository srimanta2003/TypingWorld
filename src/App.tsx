import React from 'react';
import { AppProvider, useApp } from './contexts/AppContext';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { TestPage } from './pages/TestPage';
import { ResultsPage } from './pages/ResultsPage';
import { PracticePage } from './pages/PracticePage';
import { MultiplayerPage } from './pages/MultiplayerPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { DailyChallengePage } from './pages/DailyChallengePage';
import { CoachPage } from './pages/CoachPage';
import { PricingPage } from './pages/PricingPage';
import { DashboardPage } from './pages/DashboardPage';
import { CustomizePage } from './pages/CustomizePage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/AdminPage';

const AppShell: React.FC = () => {
  const { route, toast } = useApp();

  let page: React.ReactNode = <HomePage />;
  switch (route) {
    case 'test':
      page = <TestPage />;
      break;
    case 'results':
      page = <ResultsPage />;
      break;
    case 'practice':
      page = <PracticePage />;
      break;
    case 'multiplayer':
      page = <MultiplayerPage />;
      break;
    case 'leaderboard':
      page = <LeaderboardPage />;
      break;
    case 'daily':
      page = <DailyChallengePage />;
      break;
    case 'coach':
      page = <CoachPage />;
      break;
    case 'pricing':
      page = <PricingPage />;
      break;
    case 'dashboard':
      page = <DashboardPage />;
      break;
    case 'customize':
      page = <CustomizePage />;
      break;
    case 'profile':
      page = <ProfilePage />;
      break;
    case 'admin':
      page = <AdminPage />;
      break;
    case 'home':
    default:
      page = <HomePage />;
  }

  return (
    <div className="min-h-screen bg-[#F3F6FA] dark:bg-[#0B111A] text-[#0F172A] dark:text-[#EDF2F7] transition-colors">
      <Navbar />
      <main>{page}</main>
      <AuthModal />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 text-sm shadow-xl ${
            toast.type === 'error'
              ? 'border-red-500/40 bg-red-950/95 text-red-100'
              : toast.type === 'success'
                ? 'border-teal-400/40 bg-[#0A2524]/95 text-teal-100'
                : 'border-[#1E2C3E] bg-[#121B28] text-[#EDF2F7]'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
