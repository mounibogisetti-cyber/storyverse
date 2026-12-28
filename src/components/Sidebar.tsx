import {
  BarChart3,
  BookMarked,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Compass,
  Feather,
  Gamepad2,
  Home,
  LogIn,
  MessageSquareHeart,
  PenTool,
  Settings,
  UserCheck,
  X,
} from 'lucide-react';
import { AppSection } from '../types/storyverse';

interface SidebarProps {
  activeSection: AppSection;
  onSelect: (section: AppSection) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  writerName: string;
  levelLabel: string;
  signedInEmail?: string | null;
  onOpenAuth?: () => void;
}

const NAV_ITEMS: Array<{
  id: AppSection;
  label: string;
  icon: typeof Home;
  featured?: boolean;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'journey', label: 'Daily Story Journey', icon: Compass, featured: true },
  { id: 'studio', label: 'Writing Studio', icon: PenTool },
  { id: 'games', label: 'Creative Thinking Games', icon: Gamepad2 },
  { id: 'vocabulary', label: 'Vocabulary Lab', icon: BookOpen },
  { id: 'mentor', label: 'AI Writing Mentor', icon: MessageSquareHeart },
  { id: 'stories', label: 'My Stories', icon: BookMarked },
  { id: 'analytics', label: 'Progress & Analytics', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeSection,
  onSelect,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  writerName,
  levelLabel,
  signedInEmail,
  onOpenAuth,
}: SidebarProps) {
  const handleSelect = (id: AppSection) => {
    onSelect(id);
    onCloseMobile();
  };

  const renderContent = (isMobile: boolean) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-white border-r border-[#E9E2F2]">
        {/* Brand header */}
        <div
          className={`flex items-start justify-between border-b border-[#F1EBF8] ${
            isCollapsed ? 'px-3 py-5 justify-center' : 'px-5 py-6'
          }`}
        >
          <button
            onClick={() => handleSelect('dashboard')}
            className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#734FA8] rounded-lg"
            title="StoryVerse"
          >
            {isCollapsed ? (
              <div className="w-9 h-9 rounded-xl bg-[#F3EFF9] flex items-center justify-center text-[#734FA8]">
                <Feather className="w-5 h-5" />
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#F3EFF9] flex items-center justify-center text-[#734FA8] shrink-0">
                    <Feather className="w-4 h-4" />
                  </div>
                  <span className="font-display text-[22px] font-semibold tracking-tight text-[#2A2338]">
                    StoryVerse
                  </span>
                </div>
                <p className="mt-2 text-[11.5px] leading-snug text-[#746988]">
                  Every day, a new story. Every story, a better you.
                </p>
              </div>
            )}
          </button>
          {isMobile && (
            <button
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="p-1.5 rounded-lg text-[#655B78] hover:bg-[#F3EFF9]"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Nav items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon, featured }) => {
            const active = activeSection === id;
            return (
              <button
                key={id}
                onClick={() => handleSelect(id)}
                title={isCollapsed ? label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 rounded-xl text-[13.5px] font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-[#734FA8] ${
                  isCollapsed ? 'justify-center px-2 py-2.5' : 'px-3.5 py-2.5 text-left'
                } ${
                  active
                    ? 'bg-[#734FA8] text-white shadow-sm'
                    : featured
                      ? 'bg-[#F4EFFB] text-[#5A3A8A] hover:bg-[#EAE1F7]'
                      : 'text-[#524866] hover:bg-[#F6F2FB] hover:text-[#2A2338]'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                {!isCollapsed && <span className="truncate">{label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Bottom writer summary + collapse toggle */}
        <div className="border-t border-[#F1EBF8] p-3 space-y-2">
          {!isCollapsed && (
            <div className="px-2.5 py-2 rounded-xl bg-[#FAF8FC] space-y-1.5">
              <div>
                <div className="text-[13px] font-semibold text-[#2A2338] truncate">
                  {writerName || 'Writer'}
                </div>
                <div className="text-[11.5px] text-[#746988] truncate">{levelLabel}</div>
              </div>
              {signedInEmail ? (
                <button
                  type="button"
                  onClick={() => handleSelect('settings')}
                  className="w-full flex items-center gap-1.5 text-[11px] font-medium text-[#2E6B4F] hover:underline truncate"
                >
                  <UserCheck className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{signedInEmail}</span>
                </button>
              ) : (
                onOpenAuth && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenAuth();
                      onCloseMobile();
                    }}
                    className="w-full flex items-center justify-center gap-1.5 rounded-lg border border-[#DDD2EC] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#5A3A8A] hover:bg-[#F3EFF9] transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign in / Sync</span>
                  </button>
                )
              )}
            </div>
          )}
          {!isMobile && (
            <button
              onClick={onToggleCollapse}
              className={`w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[#655B78] hover:bg-[#F3EFF9] hover:text-[#2A2338] transition-colors ${
                isCollapsed ? 'justify-center' : ''
              }`}
              aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <>
                  <ChevronLeft className="w-4 h-4" />
                  <span>Collapse menu</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[264px]'
        }`}
      >
        {renderContent(false)}
      </aside>

      {/* Mobile overlay drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#2A2338]/35 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[280px] max-w-[85vw] h-full shadow-xl">
            {renderContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
