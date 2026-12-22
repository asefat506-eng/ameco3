import React from 'react';
import {
  Home,
  Compass,
  Plus,
  Bell,
  User,
  Briefcase,
  MessageSquare,
  LayoutDashboard,
  Users,
  Building2,
  Newspaper,
} from 'lucide-react';
import { UserProfile } from '../types';
import { useLanguage } from '../context/LanguageContext';

interface MobileBottomNavProps {
  currentUser: UserProfile;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  unreadCount: number;
  onOpenSubmitModal: () => void;
}

interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchTabs?: string[];
  badge?: number;
  isPrimaryAction?: boolean;
  onClick?: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  currentUser,
  activeTab,
  setActiveTab,
  unreadCount,
  onOpenSubmitModal,
}) => {
  const { language } = useLanguage();
  const isAm = language === 'am';
  const role = currentUser.role;
  const isAdmin = role === 'Administrator';
  const isInvestigator = role === 'ResponsiblePerson';
  const isInstitutionPortal = role === 'Institution' || role === 'Publisher';

  const navItems: NavItem[] = isAdmin
    ? [
        {
          id: 'admin-overview',
          label: isAm ? 'ዳሽቦርድ' : 'Home',
          icon: LayoutDashboard,
          matchTabs: ['admin-overview'],
        },
        {
          id: 'admin-messages',
          label: isAm ? 'መልዕክት' : 'Messages',
          icon: MessageSquare,
          matchTabs: ['admin-messages', 'investigators', 'messages'],
        },
        {
          id: 'users-management',
          label: isAm ? 'ተጠቃሚዎች' : 'Users',
          icon: Users,
          matchTabs: ['users-management'],
        },
        {
          id: 'notifications',
          label: isAm ? 'ማሳወቂያ' : 'Alerts',
          icon: Bell,
          badge: unreadCount,
        },
        {
          id: 'profile',
          label: isAm ? 'መገለጫ' : 'Profile',
          icon: User,
        },
      ]
    : isInvestigator
    ? [
        {
          id: 'investigator',
          label: isAm ? 'ጉዳዮች' : 'Cases',
          icon: Briefcase,
          matchTabs: ['investigator'],
        },
        {
          id: 'investigator-admin-chat',
          label: isAm ? 'መልዕክት' : 'Chat',
          icon: MessageSquare,
          matchTabs: ['investigator-admin-chat', 'messages'],
        },
        {
          id: 'notifications',
          label: isAm ? 'ማሳወቂያ' : 'Alerts',
          icon: Bell,
          badge: unreadCount,
        },
        {
          id: 'profile',
          label: isAm ? 'መገለጫ' : 'Profile',
          icon: User,
        },
      ]
    : isInstitutionPortal
    ? [
        {
          id: 'institution-portal',
          label: isAm ? 'ፖርታል' : 'Home',
          icon: Building2,
          matchTabs: ['institution-portal'],
        },
        {
          id: 'published-reports',
          label: isAm ? 'ዜና' : 'News',
          icon: Newspaper,
          matchTabs: ['published-reports'],
        },
        {
          id: 'institution-admin-chat',
          label: isAm ? 'ውይይት' : 'Chat',
          icon: MessageSquare,
          matchTabs: ['institution-admin-chat', 'messages'],
        },
        {
          id: 'notifications',
          label: isAm ? 'ማሳወቂያ' : 'Alerts',
          icon: Bell,
          badge: unreadCount,
        },
        {
          id: 'profile',
          label: isAm ? 'መገለጫ' : 'Profile',
          icon: User,
        },
      ]
    : [
        {
          id: 'home',
          label: isAm ? 'መነሻ' : 'Home',
          icon: Home,
          matchTabs: ['home'],
        },
        {
          id: 'track',
          label: isAm ? 'መከታተያ' : 'Track',
          icon: Compass,
          matchTabs: ['track', 'my-submissions'],
        },
        {
          id: 'submit-report',
          label: isAm ? 'ሪፖርት' : 'Report',
          icon: Plus,
          isPrimaryAction: true,
          onClick: onOpenSubmitModal,
        },
        {
          id: 'notifications',
          label: isAm ? 'ማሳወቂያ' : 'Alerts',
          icon: Bell,
          badge: unreadCount,
        },
        {
          id: 'profile',
          label: isAm ? 'መገለጫ' : 'Profile',
          icon: User,
        },
      ];

  return (
    <nav
      aria-label={isAm ? 'የሞባይል ዳሰሳ አሞሌ' : 'Mobile Navigation'}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] dark:shadow-[0_-4px_24px_rgba(0,0,0,0.45)] pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="flex items-stretch justify-around h-16 max-w-lg mx-auto px-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchTabs
            ? item.matchTabs.includes(activeTab)
            : activeTab === item.id;

          if (item.isPrimaryAction) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={item.onClick}
                className="flex flex-col items-center justify-center flex-1 -mt-5 focus:outline-none active:scale-95 transition-transform cursor-pointer"
              >
                <span className="w-12 h-12 rounded-2xl bg-[#005BAC] hover:bg-blue-700 text-white shadow-lg shadow-blue-600/30 flex items-center justify-center ring-4 ring-white dark:ring-slate-950">
                  <Icon className="w-6 h-6 stroke-[2.5]" />
                </span>
                <span className="text-[10px] font-bold text-[#005BAC] dark:text-blue-400 mt-1 leading-none">
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.onClick) item.onClick();
                else setActiveTab(item.id);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`relative flex flex-col items-center justify-center flex-1 gap-1 focus:outline-none active:scale-95 transition-all cursor-pointer ${
                isActive
                  ? 'text-[#005BAC] dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 rounded-full bg-[#005BAC] dark:bg-blue-400" />
              )}
              <span className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#E00000] text-white text-[9px] font-extrabold flex items-center justify-center leading-none shadow-xs">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span className={`text-[10px] leading-none truncate max-w-[64px] ${isActive ? 'font-bold' : 'font-medium'}`}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
