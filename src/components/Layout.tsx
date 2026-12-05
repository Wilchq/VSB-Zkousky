import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, BookOpen, Compass, GraduationCap, LayoutDashboard, Library, Settings, Upload, type LucideIcon } from 'lucide-react';
import { ConfirmHost } from './ConfirmHost';
import { PromptHost } from './PromptHost';
import { ProgressHost } from './ProgressHost';
import { DropOverlay } from './DropOverlay';
import { ShortcutsHost } from './ShortcutsDialog';
import { ImageViewerHost } from './images/ImageViewer';
import { ToastHost } from './ToastHost';
import { UpdateBanner } from './UpdateBanner';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', label: 'Nástěnka', icon: LayoutDashboard },
  { to: '/learn', label: 'Učit se', icon: GraduationCap },
  { to: '/subjects', label: 'Předměty', icon: Library },
  { to: '/stats', label: 'Statistiky', icon: BarChart3 },
  { to: '/settings', label: 'Nastavení', icon: Settings },
];

/**
 * Boční navigace (počítač) má navíc Učebnici a Kurzy mezi Nástěnkou a Učit se a Import mezi Předměty a Statistikami.
 * Spodní mobilní navigace zůstává s 5 položkami (Učebnice a Kurzy jsou z Nástěnky a ze stránky Učit se).
 */
const SIDE_NAV_ITEMS: NavItem[] = [
  NAV_ITEMS[0],
  { to: '/book', label: 'Učebnice', icon: BookOpen },
  { to: '/courses', label: 'Kurzy', icon: Compass },
  ...NAV_ITEMS.slice(1, 3),
  { to: '/import', label: 'Import', icon: Upload },
  ...NAV_ITEMS.slice(3),
];

function navClass(isActive: boolean, layout: 'bottom' | 'side'): string {
  const base =
    layout === 'bottom'
      ? 'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium'
      : 'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium';
  return `${base} ${isActive ? 'text-accent bg-accent-soft' : 'text-muted hover:text-text hover:bg-surface-2'}`;
}

export function PageFallback() {
  return (
    <div className="flex justify-center py-16 text-muted" role="status">
      Načítám…
    </div>
  );
}

/** Rozvržení bez navigace pro soustředěné učení (sezení, kvíz, test). */
export function FocusLayout() {
  return (
    <div className="min-h-dvh">
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[54rem] px-4 pt-[max(0.75rem,env(safe-area-inset-top))] outline-none lg:pt-6">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <UpdateBanner />
      <ToastHost />
      <ConfirmHost />
      <PromptHost />
      <ProgressHost />
      <ShortcutsHost />
      <ImageViewerHost />
    </div>
  );
}

/** Rozvržení čtečky lekce: bez navigace, šířku si řídí čtečka sama (zadání v3, sekce 3.5). */
export function ReaderLayout() {
  return (
    <div className="min-h-dvh bg-bg">
      <main id="main" tabIndex={-1} className="w-full outline-none">
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <UpdateBanner />
      <ToastHost />
      <ConfirmHost />
      <PromptHost />
      <ProgressHost />
      <ShortcutsHost />
      <ImageViewerHost />
    </div>
  );
}

export function Layout() {
  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('main')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        Přeskočit na obsah
      </a>

      {/* Boční navigace (od 1024 px) */}
      <nav
        aria-label="Hlavní navigace"
        className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-1 border-r border-border bg-surface p-4 lg:flex print:!hidden"
      >
        <div className="mb-4 px-3 text-lg font-bold">VŠB Zkoušky</div>
        {SIDE_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => navClass(isActive, 'side')}>
            <Icon aria-hidden="true" size={20} />
            {label}
          </NavLink>
        ))}
      </nav>

      <main id="main" tabIndex={-1} className="min-w-0 flex-1 pb-[calc(5rem+env(safe-area-inset-bottom))] outline-none lg:pb-8">
        <div className="mx-auto w-full max-w-6xl px-4 pt-[max(1rem,env(safe-area-inset-top))] lg:px-8 lg:pt-8 print:max-w-none print:!p-0">
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      {/* Spodní navigace (mobil) */}
      <nav
        aria-label="Hlavní navigace"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur lg:hidden print:hidden"
      >
        <div className="mx-auto flex max-w-xl gap-1 px-2 py-1.5">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => navClass(isActive, 'bottom')}>
              <Icon aria-hidden="true" size={22} />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="print:hidden">
        <DropOverlay />
        <UpdateBanner />
        <ToastHost />
        <ConfirmHost />
        <PromptHost />
        <ProgressHost />
        <ShortcutsHost />
        <ImageViewerHost />
      </div>
    </div>
  );
}
