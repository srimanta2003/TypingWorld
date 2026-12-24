import React, { useState } from 'react';
import {
  ChevronDown,
  Crown,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Palette,
  Shield,
  Sparkles,
  Sun,
  Trophy,
  User as UserIcon,
  X,
  Calendar,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import type { PageRoute } from '../types';

const PRIMARY_NAV: Array<{ label: string; route: PageRoute }> = [
  { label: 'Test', route: 'test' },
  { label: 'Practice', route: 'practice' },
  { label: 'Multiplayer', route: 'multiplayer' },
  { label: 'Leaderboard', route: 'leaderboard' },
  { label: 'Pricing', route: 'pricing' },
];

const MORE_NAV: Array<{ label: string; route: PageRoute; icon: React.ComponentType<{ className?: string }> }> = [
  { label: 'Daily Challenge', route: 'daily', icon: Calendar },
  { label: 'AI Coach', route: 'coach', icon: Sparkles },
  { label: 'Dashboard', route: 'dashboard', icon: LayoutDashboard },
  { label: 'Customize', route: 'customize', icon: Palette },
  { label: 'Achievements', route: 'profile', icon: Trophy },
];

export const Navbar: React.FC = () => {
  const { route, navigate, firebaseUser, bundle, settings, updateLocalSettings, openAuthModal, signOutUser } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isPro = Boolean(bundle?.subscription?.isPro);
  const isAdmin = bundle?.user?.role === 'admin';

  const handleNav = (target: PageRoute) => {
    navigate(target);
    setMoreOpen(false);
    setUserMenuOpen(false);
    setMobileOpen(false);
  };

  const toggleTheme = () => {
    void updateLocalSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' });
  };

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-900/10 dark:border-[#1E2C3E] bg-[#F3F6FA]/90 dark:bg-[#0B111A]/90 backdrop-blur-md">
      <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] rounded"
        >
          <svg
            width="26"
            height="26"
            viewBox="0 0 26 26"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="22" height="22" rx="6" fill="var(--accent)" />
            <path d="M7.5 9H18.5M13 9V17.5" stroke="var(--accent-ink)" strokeWidth="2.3" strokeLinecap="round" />
            <circle cx="17.5" cy="16.5" r="1.4" fill="var(--accent-ink)" />
          </svg>
          <span className="text-[17px] font-bold tracking-tight text-[#0F172A] dark:text-[#EDF2F7]">
            TypingWorld
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
          {PRIMARY_NAV.map((item) => {
            const active = route === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                  active
                    ? 'text-[#0F172A] dark:text-[#EDF2F7] border-[var(--accent)]'
                    : 'text-[#475569] dark:text-[#8B9EB3] border-transparent hover:text-[#0F172A] dark:hover:text-[#EDF2F7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className={`flex items-center gap-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer py-1 border-b-2 ${
                ['daily', 'coach', 'dashboard', 'customize', 'profile', 'admin'].includes(route)
                  ? 'text-[#0F172A] dark:text-[#EDF2F7] border-[var(--accent)]'
                  : 'text-[#475569] dark:text-[#8B9EB3] border-transparent hover:text-[#0F172A] dark:hover:text-[#EDF2F7]'
              }`}
            >
              <span>More</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {moreOpen && (
              <>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => setMoreOpen(false)}
                  className="fixed inset-0 z-10 cursor-default"
                />
                <div className="absolute right-0 mt-2 w-52 z-20 rounded-xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] shadow-xl py-1.5">
                  {MORE_NAV.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.route}
                        type="button"
                        onClick={() => handleNav(item.route)}
                        className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm text-[#0F172A] dark:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
                      >
                        <Icon className="w-4 h-4 text-[#475569] dark:text-[#8B9EB3]" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors cursor-pointer border-t border-slate-900/10 dark:border-[#1E2C3E] mt-1 pt-2.5"
                      style={{ color: 'var(--accent-text)' }}
                    >
                      <Shield className="w-4 h-4" />
                      <span>Admin Console</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </nav>

        {/* Zone 3: Theme switcher + Auth / User Menu */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${settings.theme === 'dark' ? 'light' : 'dark'} mode`}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#475569] dark:text-[#8B9EB3] hover:text-[#0F172A] dark:hover:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {!firebaseUser ? (
            <button
              type="button"
              onClick={() => openAuthModal('login')}
              className="px-4 py-2 text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }}
            >
              Sign In
            </button>
          ) : (
            <div className="relative">
              <button
                type="button"
                onClick={() => setUserMenuOpen((v) => !v)}
                aria-expanded={userMenuOpen}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-900/10 dark:border-[#1E2C3E] hover:bg-slate-900/5 dark:hover:bg-white/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="text-sm font-medium text-[#0F172A] dark:text-[#EDF2F7] max-w-[120px] truncate">
                  {bundle?.profile?.username || firebaseUser.displayName || 'Account'}
                </span>
                <span className="text-xs font-semibold text-[#475569] dark:text-[#8B9EB3]">
                  · {isPro ? 'Pro' : 'Free'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-[#475569] dark:text-[#8B9EB3]" />
              </button>

              {userMenuOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close user menu"
                    onClick={() => setUserMenuOpen(false)}
                    className="fixed inset-0 z-10 cursor-default"
                  />
                  <div className="absolute right-0 mt-2 w-56 z-20 rounded-xl border border-slate-900/10 dark:border-[#1E2C3E] bg-white dark:bg-[#121B28] shadow-xl py-1.5">
                    <div className="px-3.5 py-2 border-b border-slate-900/10 dark:border-[#1E2C3E]">
                      <p className="text-xs font-medium text-[#475569] dark:text-[#8B9EB3] truncate">
                        {firebaseUser.email}
                      </p>
                      <p className="text-xs mt-0.5 text-[#0F172A] dark:text-[#EDF2F7] flex items-center gap-1.5">
                        {isPro && <Crown className="w-3.5 h-3.5" style={{ color: 'var(--accent-text)' }} />}
                        <span>{isPro ? 'TypingWorld Pro' : 'Free Plan'}</span>
                      </p>
                    </div>
                    <button type="button" onClick={() => handleNav('dashboard')} className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm text-[#0F172A] dark:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer">
                      <LayoutDashboard className="w-4 h-4 text-[#475569] dark:text-[#8B9EB3]" /> Dashboard
                    </button>
                    <button type="button" onClick={() => handleNav('profile')} className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm text-[#0F172A] dark:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer">
                      <UserIcon className="w-4 h-4 text-[#475569] dark:text-[#8B9EB3]" /> Profile & Badges
                    </button>
                    <button type="button" onClick={() => handleNav('customize')} className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm text-[#0F172A] dark:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer">
                      <Palette className="w-4 h-4 text-[#475569] dark:text-[#8B9EB3]" /> Customization
                    </button>
                    {isAdmin && (
                      <button type="button" onClick={() => handleNav('admin')} className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer" style={{ color: 'var(--accent-text)' }}>
                        <Shield className="w-4 h-4" /> Admin Console
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        void signOutUser();
                      }}
                      className="w-full px-3.5 py-2 flex items-center gap-2.5 text-sm text-red-500 hover:bg-slate-900/5 dark:hover:bg-white/5 border-t border-slate-900/10 dark:border-[#1E2C3E] mt-1 pt-2.5 cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="lg:hidden w-9 h-9 rounded-lg flex items-center justify-center text-[#0F172A] dark:text-[#EDF2F7] hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer shrink-0"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-b border-slate-900/10 dark:border-[#1E2C3E] bg-[#F3F6FA] dark:bg-[#0B111A] px-4 py-4 space-y-1">
          {[...PRIMARY_NAV, ...MORE_NAV.map((m) => ({ label: m.label, route: m.route }))].map((item) => (
            <button
              key={item.route}
              type="button"
              onClick={() => handleNav(item.route)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                route === item.route
                  ? 'bg-slate-900/10 dark:bg-[#121B28] text-[#0F172A] dark:text-[#EDF2F7]'
                  : 'text-[#475569] dark:text-[#8B9EB3] hover:bg-slate-900/5 dark:hover:bg-white/5'
              }`}
            >
              {item.label}
            </button>
          ))}
          {isAdmin && (
            <button
              type="button"
              onClick={() => handleNav('admin')}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-slate-900/5 dark:hover:bg-white/5 cursor-pointer"
              style={{ color: 'var(--accent-text)' }}
            >
              Admin Console
            </button>
          )}
        </div>
      )}
    </header>
  );
};
