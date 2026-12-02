/**
 * @file src/components/layout/sidebar.tsx
 * @project Rahyar - Front-end
 * @description Rahyar application frontend
 */

'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { getCurrentOrganizationId, getCurrentUser, logout, AuthUser } from '@/lib/api/shared/auth-api';
import { getLocaleDirection, usePreferences } from '@/components/providers/preferences-provider';
import { uiMessage } from '@/lib/ui-messages';
import type { UiMessage } from '@/lib/languages/types';
import { settingsApi, type OrganizationAccess } from '@/lib/api/settings-api';
import { isReducedEdition } from '@/lib/product-edition';
import { readShellVisibility } from '@/lib/module-visibility';

import {
  Cctv,
  Code2,
  Files,
  ExternalLink,
  LogOut,
  GitBranch,
  Settings,
  User,
} from 'lucide-react';

type NavigationSubItem = {
  titleKey?: UiMessage;
  title?: string;
  href: string;
  activeHrefs?: string[];
};

type NavigationItem = {
  id: string;
  titleKey: UiMessage;
  icon: React.ElementType;
  href: string;
  sub?: NavigationSubItem[];
};

// ????? ????????? ???? ?????
const navigation: NavigationItem[] = [
  {
    id: 'rahcom',
    titleKey: 'sidebarRahkam',
    icon: Cctv,
    href: '/rahcom',
    sub: [
      { titleKey: 'rahcomMap', href: '/rahcom/map' },
      { titleKey: 'rahcomSystemsList', href: '/rahcom/systems' },
      { titleKey: 'rahcomDailyTraffic', href: '/rahcom/daily-traffic' },
      { titleKey: 'rahcomRoadList', href: '/rahcom/road-list' },
      { titleKey: 'rahcomTickets', href: '/rahcom/tickets' },
      { titleKey: 'rahcomSolarDaily', href: '/rahcom/solar-daily' },
      { titleKey: 'rahcomAggregateList', href: '/rahcom/aggregate' },
      { titleKey: 'rahcomActions', href: '/rahcom/actions' },
    ],
  },
  {
    id: 'documents',
    titleKey: 'sidebarDocuments',
    icon: Files,
    href: '/documents',
    sub: [
      { titleKey: 'rahcomBillIdentifiers', href: '/rahcom/bill-identifiers' },
      { titleKey: 'rahcomInventory', href: '/rahcom/inventory' },
      { titleKey: 'accountingInvoices', href: '/rahcom/invoices' },
      { titleKey: 'rahcomSites', href: '/rahcom/sites' },
      { titleKey: 'sidebarMission', href: '/documents/mission' },
    ],
  },
  {
    id: 'settings',
    titleKey: 'sidebarSettings',
    icon: Settings,
    href: '/settings',
    sub: [
      { titleKey: 'sidebarGeneral', href: '/settings/general' },
      { titleKey: 'sidebarCompanyInformation', href: '/settings/company' },
      { titleKey: 'sidebarOrganizationStructure', href: '/settings/organization' },
      { titleKey: 'sidebarRolesPermissions', href: '/settings/roles' },
      { titleKey: 'sidebarUserAccounts', href: '/settings/accounts' },
      { titleKey: 'sidebarProjectManagement', href: '/settings/projects' },
      { titleKey: 'settingsDisplayManagement', href: '/settings/modules' },
    ],
  },
  {
    id: 'workflows',
    titleKey: 'sidebarWorkflow',
    icon: GitBranch,
    href: '/workflow',
  },
  {
    id: 'development',
    titleKey: 'sidebarDevelopment',
    icon: Code2,
    href: '/development',
    sub: [
      { titleKey: 'developmentSiteVisits', href: '/development/site-visits' },
      { titleKey: 'sidebarTestData', href: '/development/test-data' },
      { titleKey: 'developmentDesignSpecs', href: '/development/design-specs' },
      { titleKey: 'developmentBackups', href: '/development/backups' },
    ],
  },
];

interface SidebarProps {
  isMainCollapsed?: boolean;
  isLocked?: boolean;
  isProfileActive?: boolean;
  navigateOnClick?: boolean;
  onCloseSidebar?: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
  onSetProfileActive?: (active: boolean) => void;
}

export function Sidebar({
  isMainCollapsed = true,
  isLocked = false,
  isProfileActive = false,
  navigateOnClick = false,
  onCloseSidebar,
  isMobileOpen = false,
  onMobileClose,
  onSetProfileActive,
}: SidebarProps) {
  const pathname = usePathname();
  const { locale } = usePreferences();
  const message = (key: UiMessage) => uiMessage(locale, key);
  const router = useRouter();
  const sidebarRef = useRef<HTMLElement>(null);
  const organizationRequest = useRef(0);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [organizationAccess, setOrganizationAccess] = useState<OrganizationAccess | null>(null);
  const [moduleVisibility, setModuleVisibility] = useState(() => readShellVisibility(isReducedEdition));

  const isProfileRoute = false;
  const isHomeRoute = pathname === '/' || pathname === '/rahcom';

  useEffect(() => {
    const refreshUser = () => {
      const requestId = ++organizationRequest.current;
      const currentUser = getCurrentUser();
      setUser(currentUser);
      if (!currentUser) {
        setOrganizationAccess(null);
        return;
      }
      const organizationId = getCurrentOrganizationId();
      if (!organizationId) {
        setOrganizationAccess(null);
        return;
      }
      settingsApi.getOrganizationAccess(organizationId)
        .then((access) => { if (requestId === organizationRequest.current) setOrganizationAccess(access); })
        .catch(() => { if (requestId === organizationRequest.current) setOrganizationAccess(null); });
    };
    refreshUser();
    window.addEventListener('auth:logout', refreshUser);
    window.addEventListener('auth:login', refreshUser);
    window.addEventListener('auth:user-updated', refreshUser);
    window.addEventListener('storage', refreshUser);
    return () => {
      window.removeEventListener('auth:logout', refreshUser);
      window.removeEventListener('auth:login', refreshUser);
      window.removeEventListener('auth:user-updated', refreshUser);
      window.removeEventListener('storage', refreshUser);
    };
  }, []);

  // ????? ????? ????? ?? ???? ????
  const getMatchedModuleId = useCallback(() => {
    if (pathname === '/') return 'rahcom';
    const matchedSubItem = navigation
      .flatMap((item) => (item.sub ?? []).map((subItem) => ({ item, href: subItem.href.split('?')[0] })))
      .filter(({ href }) => pathname === href || pathname.startsWith(`${href}/`))
      .sort((left, right) => right.href.length - left.href.length)[0];
    if (matchedSubItem) return matchedSubItem.item.id;

    const matchedModule = navigation
      .filter((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))
      .sort((left, right) => right.href.length - left.href.length)[0];
    return matchedModule?.id || null;
  }, [pathname]);

  const [selectedTab, setSelectedTab] = useState<{ pathname: string; value: string | null }>(() => ({
    pathname,
    value: getMatchedModuleId(),
  }));
  const activeTab = selectedTab.pathname === pathname
    ? selectedTab.value
    : isProfileRoute ? null : getMatchedModuleId();
  const setActiveTab = useCallback((value: string | null) => setSelectedTab({ pathname, value }), [pathname]);
  const [optimisticPath, setOptimisticPath] = useState<{ sourcePath: string; targetPath: string } | null>(null);

  useEffect(() => {
    const refresh = () => setModuleVisibility(readShellVisibility(isReducedEdition));
    refresh();
    window.addEventListener('storage', refresh);
    window.addEventListener('rahyar-module-visibility-change', refresh);
    return () => {
      window.removeEventListener('storage', refresh);
      window.removeEventListener('rahyar-module-visibility-change', refresh);
    };
  }, []);

  // ?????????? ?? ???? ????? ????? ???? (Navigation)
  useEffect(() => {
    if (isHomeRoute) {
      onSetProfileActive?.(false);
    } else if (isProfileRoute) {
      onSetProfileActive?.(true);
    } else {
      onSetProfileActive?.(false);
    }
  }, [pathname, isHomeRoute, isProfileRoute, onSetProfileActive]);

  // ?????? Click-Outside ??? ???? ? ???? ??????? ?? ??? ??????? ????
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;

      if (sidebarRef.current && sidebarRef.current.contains(target)) {
        return;
      }

      const sidebarControls = document.getElementById('sidebar-controls');
      const userProfileBtn = document.getElementById('user-profile-header-btn');
      const navigateToggleBtn = document.getElementById('navigate-on-click-toggle-btn');

      if (
        (sidebarControls && sidebarControls.contains(target)) ||
        (userProfileBtn && userProfileBtn.contains(target)) ||
        (navigateToggleBtn && navigateToggleBtn.contains(target))
      ) {
        return;
      }

      // ???? ????? ???? ?? ?? ???? ?????? ?? ???? ????
      if (isHomeRoute) {
        setActiveTab(getMatchedModuleId());
        onSetProfileActive?.(false);
      } else if (isProfileRoute) {
        setActiveTab(null);
        onSetProfileActive?.(true);
      } else {
        setActiveTab(getMatchedModuleId());
        if (isProfileActive) {
          onSetProfileActive?.(false);
        }
      }

      // ???? ??????? ?? ???? ??? ??? ????
      if (!isMainCollapsed && !isLocked) {
        onCloseSidebar?.();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [
    isMainCollapsed,
    isLocked,
    isProfileActive,
    isProfileRoute,
    isHomeRoute,
    pathname,
    getMatchedModuleId,
    setActiveTab,
    onCloseSidebar,
    onSetProfileActive,
  ]);

  // ?????? ?????: ????? ???? ??? ? ????? ??????? ?? ???? ???? ???? Navigation Mode
  const handleSelectModule = (item: NavigationItem) => {
    onSetProfileActive?.(false);
    setActiveTab(item.id);

    if (item.href && navigateOnClick) {
      router.push(item.href);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const localizedNavigation = navigation
    .filter((item) => moduleVisibility.navigationModules?.[item.id as keyof NonNullable<typeof moduleVisibility.navigationModules>] !== false)
    .filter((item) => item.id !== 'rahcom' || Boolean(organizationAccess?.canViewRahcom))
    .map((item) => ({
    ...item,
    title: message(item.titleKey),
    sub: item.sub?.filter((subItem) => {
      if (moduleVisibility.navigationItems?.[subItem.href] === false) return false;
      if (!organizationAccess) return true;
      if (subItem.href === '/settings/accounts') return Boolean(organizationAccess.canViewUsers);
      if (subItem.href === '/settings/roles') return Boolean(organizationAccess.canViewRoles);
      return true;
    }).map((subItem) => ({ ...subItem, title: subItem.titleKey ? message(subItem.titleKey) : subItem.title })),
  }));
  const activeGroup = localizedNavigation.find((item) => item.id === activeTab);
  const activePath = optimisticPath?.sourcePath === pathname ? optimisticPath.targetPath : pathname;
  const isModuleLandingActive = Boolean(activeGroup && activePath === activeGroup.href);
  const activeSubItemPath = !isModuleLandingActive && activeGroup?.sub
    ?.flatMap((subItem) => (subItem.activeHrefs ?? [subItem.href]).map((href) => href.split(/[?#]/)[0]))
    .filter((href) => activePath === href || activePath.startsWith(`${href}/`))
    .sort((left, right) => right.length - left.length)[0];

  return (
    <aside
      ref={sidebarRef}
      dir={getLocaleDirection(locale)}
      id="erp-mobile-navigation"
      data-mobile-open={isMobileOpen}
      className="
        erp-sidebar-drawer absolute bottom-0 start-0 top-16 z-40 flex min-h-0 max-w-[calc(100vw-0.5rem)]
        md:sticky md:inset-auto md:top-16 md:z-40 md:h-[calc(100vh-4rem)] md:max-w-none
        shrink-0 select-none
        transition-all duration-300
      "
    >
      {/* ???? ???: ???? ????????? ???????? */}
      <div
        className={`
          flex min-h-0 flex-col
          border-e border-[var(--border)]
          bg-[var(--surface)]
          py-3
          transition-all duration-300
          ${isMainCollapsed ? 'w-14 items-center px-2' : 'w-[9.45rem] px-1.5'}
        `}
      >
        <div className="flex min-h-0 w-full flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain no-scrollbar">
          {localizedNavigation.map((item, index) => {
            const Icon = item.icon;
            const isSelected = !isProfileActive && activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                title={item.title}
                aria-label={item.title}
                onClick={() => handleSelectModule(item)}
                className={`
                  sidebar-nav-item relative flex w-full items-center rounded-xl p-2.5 text-start transition-all duration-200 cursor-pointer
                  ${isMainCollapsed ? 'sidebar-module-icon--collapsed' : ''}
                  ${
                    isSelected
                      ? 'sidebar-nav-item--active sidebar-module-selected sidebar-primary-module-selected bg-[var(--primary)] font-medium shadow-lg shadow-[var(--primary)]/20'
                      : 'text-[var(--foreground)]'
                  }
                  text-sm
                    ${isMainCollapsed ? 'justify-center' : 'justify-start gap-2'}
                `}
              >
                <Icon size={20} className="shrink-0" style={item.id === 'rahcom' ? { transform: 'scaleX(-1)', ...(isSelected ? { color: 'var(--primary-foreground)' } : {}) } : undefined} />
                {!isMainCollapsed && (
                  <>
                    <span className="hidden shrink-0 text-xs font-medium tabular-nums text-current md:inline" dir="ltr">{index + 1}</span>
                    <span className="truncate leading-none">{item.title}</span>
                  </>
                )}
                <span
                  className={`absolute end-0.5 top-0.5 text-[8px] font-medium leading-none tabular-nums text-current ${isMainCollapsed ? '' : 'md:hidden'}`}
                  dir="ltr"
                >
                  {index + 1}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ???? ???: ?????? ????: ??? ??????? | ??????? ????? ???? | ??????? ???? */}
      <div
        style={{ paddingInlineStart: '0.5rem' }}
        className="
          flex min-h-0 w-[10rem] shrink-0 flex-col
          border-e border-[var(--border)]
          bg-[var(--surface)]/95
          p-4 shadow-sm backdrop-blur
        "
      >
        {isProfileActive || (isProfileRoute && !activeTab) ? (
          /* ???? ???: ??? ??????? ????? */
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain">
            <Link
              href="/settings/general"
              onClick={() => {
                onSetProfileActive?.(true);
                onMobileClose?.();
              }}
              className="flex items-center justify-between rounded-xl bg-[var(--primary)] px-3.5 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] shadow-md shadow-[var(--primary)]/20 transition-colors hover:bg-[var(--primary-hover)]"
            >
              <span className="flex items-center gap-2">
                <User size={16} />
                {message('sidebarViewProfile')}
              </span>
              <ExternalLink size={14} />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 rounded-xl border border-red-200 dark:border-red-900/40 bg-red-50/50 dark:bg-red-950/20 px-3.5 py-2.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors cursor-pointer"
            >
              <LogOut size={16} />
              {message('sidebarSignOut')}
            </button>

            <div className="mt-1 flex flex-col items-center rounded-xl border border-[var(--border)] bg-slate-50/50 dark:bg-slate-900/40 p-4 text-center">
              <div className="relative mb-3">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary)] font-bold text-[var(--primary-foreground)] shadow-md text-xl">
                  {user?.name ? (
                    user.name.charAt(0).toUpperCase()
                  ) : (
                    <User size={24} />
                  )}
                </div>
                <span
                  className="absolute bottom-0 end-0 h-3.5 w-3.5 rounded-full border-2 border-[var(--surface)] bg-emerald-500"
                  title={message('sidebarOnlineStatus')}
                />
              </div>

              <p className="text-sm font-bold text-[var(--foreground)]">
                {user?.name || message('sidebarSystemUser')}
              </p>
              <span className="mt-1 rounded-md bg-[var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--primary)]">
                {user?.role || message('user')}
              </span>
              <p className="mt-1.5 text-xs text-muted-foreground truncate w-full">
                {user?.email || ''}
              </p>
            </div>
          </div>
        ) : activeGroup ? (
          /* ???? ???: ????????? ????? ?????? ??? */
          <div className={`flex min-h-0 flex-1 flex-col ${isMainCollapsed ? '-mt-2' : ''}`}>
            <h2 className={`shrink-0 overflow-hidden border-b text-sm font-bold transition-[max-height,opacity,transform,margin,padding,color,border-color] duration-200 ease-out motion-reduce:transition-none ${isMainCollapsed ? 'mb-2 border-[var(--border-strong)] pb-0 md:max-h-12 md:translate-y-0 md:opacity-100' : 'mb-2 border-[var(--border)] pb-0 md:mb-0 md:max-h-0 md:translate-y-1 md:border-transparent md:opacity-0'} ${isModuleLandingActive ? 'text-[var(--primary)]' : 'text-[var(--foreground)]'}`}>
              <Link
                href={activeGroup.href}
                onClick={() => { setOptimisticPath({ sourcePath: pathname, targetPath: activeGroup.href }); onMobileClose?.(); }}
                aria-current={isModuleLandingActive ? 'page' : undefined}
                className={`sidebar-nav-item flex items-center justify-center rounded-xl px-3 py-2.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${isModuleLandingActive ? 'sidebar-nav-item--active sidebar-module-landing-selected bg-[var(--primary)] shadow-lg shadow-[var(--primary)]/20' : ''}`}
              >
                {activeGroup.title}
              </Link>
            </h2>
            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain">
              {activeGroup.sub && activeGroup.sub.length > 0 ? (
                activeGroup.sub.map((subItem, index) => {
                  const isActive = (subItem.activeHrefs ?? [subItem.href]).some((href) => activeSubItemPath === href.split(/[?#]/)[0]);

                  return (
                    <Link
                      key={subItem.href}
                      href={subItem.href}
                      onClick={() => { setOptimisticPath({ sourcePath: pathname, targetPath: subItem.href.split(/[?#]/)[0] }); onMobileClose?.(); }}
                      className={`
                        sidebar-nav-item flex items-center gap-2 rounded-xl px-3 py-2.5 transition-colors
                        ${
                          isActive
                            ? 'sidebar-nav-item--active sidebar-subitem-selected bg-[var(--primary)] font-bold shadow-lg shadow-[var(--primary)]/20'
                            : 'text-[var(--foreground)]'
                        }
                        text-sm text-start
                      `}
                    >
                      <span className="shrink-0 text-xs font-medium tabular-nums text-current" dir="ltr">{index + 1}</span>
                      <span className="truncate leading-none">{subItem.title}</span>
                    </Link>
                  );
                })
              ) : (
                <p className="px-3 py-2.5 text-sm text-muted-foreground/70">
                  {activeGroup.id === 'support' ? message('supportNoProjects') : message('sidebarNoSubmenu')}
                </p>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </aside>
  );
}

