import React, { useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Database,
  Droplets,
  Dumbbell,
  FileText,
  Home,
  Menu,
  Moon,
  Plus,
  Ruler,
  Scale,
  Search,
  Settings,
  Sparkles,
  Sun,
  Utensils,
  WifiOff,
  X,
  Activity,
} from 'lucide-react';
import type { PageId, UserProfile } from '../types/fittrack';
import { addDays, formatDateDisplay, getGreeting } from '../utils/date';
import { PWAInstallButton } from './PWAInstallButton';

interface NavGroup {
  label: string;
  items: Array<{ id: PageId; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }>;
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ id: 'dashboard', label: 'Dashboard', shortLabel: 'Home', icon: Home }],
  },
  {
    label: 'Nutrition',
    items: [
      { id: 'food-log', label: 'Food Log', shortLabel: 'Food', icon: Utensils },
      { id: 'food-database', label: 'Food Database', shortLabel: 'Foods', icon: Database },
      { id: 'meal-planner', label: 'Meal Planner', shortLabel: 'Planner', icon: CalendarDays },
      { id: 'water', label: 'Water Tracker', shortLabel: 'Water', icon: Droplets },
    ],
  },
  {
    label: 'Training & Body',
    items: [
      { id: 'workouts', label: 'Workout Tracker', shortLabel: 'Workout', icon: Dumbbell },
      { id: 'weight', label: 'Weight Tracker', shortLabel: 'Weight', icon: Scale },
      { id: 'measurements', label: 'Body Measurements', shortLabel: 'Body', icon: Ruler },
    ],
  },
  {
    label: 'Lifestyle',
    items: [
      { id: 'habits', label: 'Daily Habits', shortLabel: 'Habits', icon: CheckSquare },
      { id: 'recovery', label: 'Sleep & Recovery', shortLabel: 'Sleep', icon: Activity },
    ],
  },
  {
    label: 'Insights',
    items: [
      { id: 'analytics', label: 'Analytics', shortLabel: 'Stats', icon: BarChart3 },
      { id: 'assistant', label: 'AI Assistant', shortLabel: 'AI', icon: Sparkles },
      { id: 'reports', label: 'Reports', shortLabel: 'Reports', icon: FileText },
      { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
    ],
  },
];

const ALL_NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

interface LayoutProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  selectedDate: string;
  onDateChange: (date: string) => void;
  today: string;
  dateFormat: 'DD/MM/YYYY' | 'YYYY-MM-DD' | 'MMM DD, YYYY';
  profile: UserProfile;
  resolvedTheme: 'light' | 'dark';
  onToggleTheme: () => void;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  compactMode: boolean;
  isOnline: boolean;
  pendingSyncCount?: number;
  onQuickAdd: (tab?: 'food' | 'water' | 'weight') => void;
  globalSearch: string;
  onGlobalSearchChange: (val: string) => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activePage,
  onNavigate,
  selectedDate,
  onDateChange,
  today,
  dateFormat,
  profile,
  resolvedTheme,
  onToggleTheme,
  sidebarCollapsed,
  onToggleSidebar,
  compactMode,
  isOnline,
  onQuickAdd,
  globalSearch,
  onGlobalSearchChange,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const activeNav = ALL_NAV_ITEMS.find((i) => i.id === activePage) ?? ALL_NAV_ITEMS[0];
  const greeting = getGreeting(profile.timezone);
  const isToday = selectedDate === today;

  const handleNavClick = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
  };

  return (
    <div
      className={`ft-app-shell ${
        compactMode ? 'compact-mode' : ''
      }`}
    >
      {/* Desktop & Tablet Sidebar */}
      <aside
        aria-label="Primary navigation"
        className={`hidden md:flex flex-col sticky top-0 h-screen bg-white dark:bg-[#151E2E] border-r border-[#E2E8F0] dark:border-[#293548] transition-all duration-200 shrink-0 z-30 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        {/* Brand row */}
        <div className="h-16 px-4 flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#293548]">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 overflow-hidden text-left whitespace-nowrap shrink-0"
          >
            <img src="/icon.svg" alt="FitTrack logo" className="w-8 h-8 rounded-lg shrink-0" />
            {!sidebarCollapsed && (
              <span className="text-[17px] font-bold tracking-tight text-[#172033] dark:text-[#F8FAFC]">
                FitTrack
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {!sidebarCollapsed && (
                <div className="px-2.5 pb-1.5 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                  {group.label}
                </div>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleNavClick(item.id)}
                        title={sidebarCollapsed ? item.label : undefined}
                        aria-current={isActive ? 'page' : undefined}
                        className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-lg text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                          sidebarCollapsed ? 'justify-center' : ''
                        } ${
                          isActive
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#16A34A] dark:text-[#22C55E]'
                            : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-[#172033] dark:hover:text-[#F8FAFC]'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px] shrink-0" />
                        {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Footer install trigger */}
        {!sidebarCollapsed && (
          <div className="p-3 border-t border-[#E2E8F0] dark:border-[#293548] space-y-2">
            <PWAInstallButton compact />
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
              Track. Improve. Transform.
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="flex-1 bg-slate-950/45 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="w-72 max-w-[82vw] h-full bg-white dark:bg-[#151E2E] border-l border-[#E2E8F0] dark:border-[#293548] flex flex-col">
            <div className="h-14 px-4 flex items-center justify-between border-b border-[#E2E8F0] dark:border-[#293548]">
              <span className="font-bold text-base">FitTrack Menu</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-[#64748B] hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {NAV_GROUPS.map((group) => (
                <div key={group.label}>
                  <div className="px-2 pb-1 text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
                    {group.label}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const active = activePage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavClick(item.id)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                            active
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#16A34A] dark:text-[#22C55E]'
                              : 'text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <div className="pt-2 px-2">
                <PWAInstallButton compact />
              </div>
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 h-14 md:h-16 ft-topbar px-4 lg:px-6 flex items-center justify-between gap-3">
          {/* Left: Page / Greeting + Date Nav */}
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/icon.svg"
              alt="FitTrack"
              className="w-7 h-7 rounded-lg md:hidden shrink-0"
            />
            <div className="min-w-0">
              <div className="text-sm md:text-[15px] font-semibold text-[#172033] dark:text-[#F8FAFC] truncate">
                {activePage === 'dashboard' ? `${greeting}, ${profile.name}` : activeNav.label}
              </div>
              <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                <button
                  type="button"
                  aria-label="Previous day"
                  onClick={() => onDateChange(addDays(selectedDate, -1))}
                  className="hover:text-[#172033] dark:hover:text-[#F8FAFC]"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="tabular-nums whitespace-nowrap">
                  {formatDateDisplay(selectedDate, dateFormat)}
                </span>
                <button
                  type="button"
                  aria-label="Next day"
                  onClick={() => onDateChange(addDays(selectedDate, 1))}
                  className="hover:text-[#172033] dark:hover:text-[#F8FAFC]"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                {!isToday && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => onDateChange(today)}
                      className="text-[#16A34A] dark:text-[#22C55E] font-medium hover:underline"
                    >
                      Today
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Right: Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Desktop Quick Search */}
            <div className="hidden lg:flex items-center relative">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 pointer-events-none" />
              <input
                type="search"
                value={globalSearch}
                onChange={(e) => {
                  onGlobalSearchChange(e.target.value);
                  if (activePage !== 'food-database' && activePage !== 'food-log' && e.target.value.trim().length >= 2) {
                    onNavigate('food-database');
                  }
                }}
                placeholder="Search 200+ foods…"
                aria-label="Search foods"
                className="w-52 pl-9 pr-3 py-1.5 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm text-[#172033] dark:text-[#F8FAFC] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30"
              />
            </div>

            <button
              type="button"
              aria-label="Open food search"
              onClick={() => setSearchOpen((v) => !v)}
              className="lg:hidden p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label={resolvedTheme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={onToggleTheme}
              className="p-2 rounded-lg text-[#64748B] dark:text-[#94A3B8] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {resolvedTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => onQuickAdd('food')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#16A34A] dark:bg-[#22C55E] text-white dark:text-slate-950 text-xs md:text-sm font-medium hover:bg-[#15803D] dark:hover:bg-[#16A34A] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Quick Add</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Open profile and settings"
              className="hidden sm:block w-8 h-8 rounded-full overflow-hidden border border-[#E2E8F0] dark:border-[#293548] shrink-0"
            >
              <img
                src={profile.avatarUrl || '/icon.svg'}
                alt={`${profile.name} avatar`}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          </div>
        </header>

        {/* Mobile inline search bar when toggled */}
        {searchOpen && (
          <div className="lg:hidden px-4 py-2 bg-white dark:bg-[#151E2E] border-b border-[#E2E8F0] dark:border-[#293548]">
            <input
              type="search"
              autoFocus
              value={globalSearch}
              onChange={(e) => {
                onGlobalSearchChange(e.target.value);
                if (activePage !== 'food-database' && activePage !== 'food-log' && e.target.value.trim().length >= 2) {
                  onNavigate('food-database');
                }
              }}
              placeholder="Search foods…"
              className="w-full px-3 py-2 rounded-lg bg-[#F5F7FA] dark:bg-[#0B1120] border border-[#E2E8F0] dark:border-[#293548] text-sm focus:outline-none focus:ring-2 focus:ring-[#16A34A]/30"
            />
          </div>
        )}

        {/* Offline Banner (only shown when actually offline) */}
        {!isOnline && (
          <div className="px-4 lg:px-6 py-2 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-800/60 flex items-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-200">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>Offline mode — changes are cached in IndexedDB and will sync automatically when you reconnect.</span>
          </div>
        )}

        {/* Mobile compact date row */}
        <div className="sm:hidden px-4 py-2 flex items-center justify-between text-xs text-[#64748B] dark:text-[#94A3B8] border-b border-[#E2E8F0]/70 dark:border-[#293548]/70 bg-white/60 dark:bg-[#151E2E]/60">
          <button
            type="button"
            aria-label="Previous day"
            onClick={() => onDateChange(addDays(selectedDate, -1))}
            className="p-1 -ml-1"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <span className="font-medium text-[#172033] dark:text-[#F8FAFC] tabular-nums">
              {formatDateDisplay(selectedDate, dateFormat)}
            </span>
            {!isToday && (
              <button
                type="button"
                onClick={() => onDateChange(today)}
                className="text-[#16A34A] dark:text-[#22C55E] font-medium"
              >
                Today
              </button>
            )}
          </div>
          <button
            type="button"
            aria-label="Next day"
            onClick={() => onDateChange(addDays(selectedDate, 1))}
            className="p-1 -mr-1"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Page Viewport */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 ft-page-container px-4 lg:px-6 py-5 md:py-6 pb-24 md:pb-8 focus:outline-none"
        >
          <div key={activePage} className="ft-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] ft-bottom-nav grid grid-cols-5 items-center"
      >
        {(
          [
            { id: 'dashboard', label: 'Home', icon: Home },
            { id: 'food-log', label: 'Food', icon: Utensils },
            { id: 'water', label: 'Water', icon: Droplets },
            { id: 'workouts', label: 'Workout', icon: Dumbbell },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activePage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavClick(tab.id)}
              className={`flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium ${
                active ? 'text-[#16A34A] dark:text-[#22C55E]' : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open all pages"
          className="flex flex-col items-center justify-center h-full gap-0.5 text-[10px] font-medium text-[#64748B] dark:text-[#94A3B8]"
        >
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
};
