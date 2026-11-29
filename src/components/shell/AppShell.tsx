'use client';

import {
  Bell,
  BookOpen,
  Bot,
  Brain,
  Calendar,
  CheckSquare,
  Code2,
  DollarSign,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldCheck,
  Target,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/primitives';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

const PRIMARY_NAV = [
  { href: '/', label: 'Command', icon: LayoutDashboard },
  { href: '/assistant', label: 'Assistant', icon: MessageSquare },
  { href: '/tasks', label: 'Productivity', icon: CheckSquare },
  { href: '/calendar', label: 'Calendar', icon: Calendar },
  { href: '/memory', label: 'Memory', icon: Brain },
];

const SECONDARY_NAV = [
  { href: '/missions', label: 'Missions', icon: Target },
  { href: '/automations', label: 'Automations', icon: Workflow },
  { href: '/agents', label: 'Agents', icon: Bot },
  { href: '/people', label: 'People & Drafts', icon: Users },
  { href: '/learning', label: 'Learning', icon: GraduationCap },
  { href: '/developer', label: 'Developer', icon: Code2 },
  { href: '/finance', label: 'Finance', icon: DollarSign },
  { href: '/files', label: 'Files', icon: FolderOpen },
  { href: '/research', label: 'Research', icon: BookOpen },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/approvals', label: 'Approvals & Audit', icon: ShieldCheck },
  { href: '/settings', label: 'Settings & Privacy', icon: Settings },
];

export function AppShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingApprovals, setPendingApprovals] = useState(0);

  useEffect(() => {
    let active = true;
    async function loadSession() {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!res.ok) {
          if (active) {
            setAuthChecked(true);
            router.replace('/login');
          }
          return;
        }
        const data = (await res.json()) as { user: SessionUser };
        if (active) {
          setUser(data.user);
          setAuthChecked(true);
        }

        const appRes = await fetch('/api/approvals', { cache: 'no-store' });
        if (appRes.ok && active) {
          const appData = (await appRes.json()) as {
            approvals: Array<{ status: string; expiresAt: number }>;
          };
          const now = Date.now();
          setPendingApprovals(
            appData.approvals.filter((a) => a.status === 'pending' && a.expiresAt > now).length,
          );
        }
      } catch {
        if (active) setAuthChecked(true);
      }
    }
    loadSession();
    return () => {
      active = false;
    };
  }, [pathname, router]);

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.replace('/login');
  }

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
        Loading workspace...
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const allNav = [...PRIMARY_NAV, ...SECONDARY_NAV];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary Navigation"
        className={`hidden border-r border-slate-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col ${
          collapsed ? 'lg:w-[72px]' : 'lg:w-60'
        } transition-all`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4">
          {!collapsed ? (
            <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                K
              </span>
              <span>Kenny AI</span>
            </Link>
          ) : (
            <Link
              href="/"
              aria-label="Kenny AI Home"
              className="mx-auto flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white"
            >
              K
            </Link>
          )}
          <button
            type="button"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((v) => !v)}
            className="hidden rounded-md p-1.5 text-slate-500 hover:bg-slate-100 lg:inline-flex"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2">
          {allNav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                title={collapsed ? item.label : undefined}
                className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed ? (
                  <span className="flex flex-1 items-center justify-between">
                    <span>{item.label}</span>
                    {item.href === '/approvals' && pendingApprovals > 0 ? (
                      <Badge tone="warning">{pendingApprovals}</Badge>
                    ) : null}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          {!collapsed ? (
            <div className="mb-2 truncate text-xs text-slate-600" title={user.email}>
              {user.name || user.email}
            </div>
          ) : null}
          <button
            type="button"
            aria-label="Sign out"
            title={collapsed ? 'Sign out' : undefined}
            onClick={handleLogout}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
            {!collapsed ? <span>Sign out</span> : null}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-lg">
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-4">
              <span className="font-semibold text-slate-900">Kenny AI</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setDrawerOpen(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {allNav.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    className={`flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium ${
                      active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span className="flex-1">{item.label}</span>
                    {item.href === '/approvals' && pendingApprovals > 0 ? (
                      <Badge tone="warning">{pendingApprovals}</Badge>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-4">
              <div className="mb-2 truncate text-xs text-slate-600">{user.email}</div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen(true)}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold text-slate-900 sm:text-xl">{title}</h1>
              {subtitle ? (
                <p className="hidden truncate text-xs text-slate-500 sm:block">{subtitle}</p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {pendingApprovals > 0 ? (
              <Link
                href="/approvals"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{pendingApprovals} pending</span>
              </Link>
            ) : null}
            {pathname !== '/assistant' ? (
              <Link
                href="/assistant"
                aria-label="Ask Assistant"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Ask Assistant</span>
              </Link>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {/* Mobile Bottom Navigation (375px baseline) */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white lg:hidden"
      >
        {PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium ${
                active ? 'text-indigo-600' : 'text-slate-600'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
