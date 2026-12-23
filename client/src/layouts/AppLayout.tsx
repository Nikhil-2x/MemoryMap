import {
  ChartNoAxesColumn,
  Clock,
  Images,
  LayoutDashboard,
  ListChecks,
  Map as MapIcon,
  BookImage,
  Menu,
  Plus,
  Settings,
} from 'lucide-react';
import { Suspense, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Button } from '../components/common/Button';
import { Dialog } from '../components/common/Dialog';
import { Loading } from '../components/common/States';
import { useOverview } from '../features/analytics/useOverview';
import { useSession } from '../features/auth/useAuth';
import { PhotoDetail } from '../features/photos/PhotoDetail';
import { UploadDialog } from '../features/photos/UploadDialog';
import { UploadContext } from '../features/photos/uploadContext';
import { usePhotoLink } from '../hooks/usePhotoLink';
import { Wordmark } from './Wordmark';

const LINKS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/map', label: 'Memory map', icon: MapIcon },
  { to: '/timeline', label: 'Timeline', icon: Clock },
  { to: '/photos', label: 'All photos', icon: Images },
  { to: '/memories', label: 'Memories', icon: BookImage },
  { to: '/review', label: 'Needs review', icon: ListChecks },
  { to: '/analytics', label: 'Analytics', icon: ChartNoAxesColumn },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function Navigation({ onNavigate }: { onNavigate?: () => void }) {
  const { data } = useOverview();
  const needsReview = data?.totals.needsReview ?? 0;
  return (
    <nav aria-label="Main">
      <ul className="space-y-0.5">
        {LINKS.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={to === '/'}
              {...(onNavigate && { onClick: onNavigate })}
              className={({ isActive }) =>
                `flex min-h-11 items-center gap-3 rounded-md px-3 ${isActive ? 'bg-sage-wash font-semibold text-sage-deep' : 'text-soft hover:bg-wash hover:text-ink'}`
              }
            >
              <Icon size={19} aria-hidden />
              {label}
              {to === '/review' && needsReview > 0 && (
                <span className="ml-auto rounded-full bg-amber-wash px-2 text-sm font-semibold text-amber">
                  {needsReview}
                  <span className="sr-only"> photographs</span>
                </span>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppLayout() {
  const { data: user } = useSession();
  const { openId, closePhoto } = usePhotoLink();
  const { pathname } = useLocation();
  const [panel, setPanel] = useState<'upload' | 'menu' | null>(null);
  const openUploader = () => setPanel('upload');
  const isMap = pathname === '/map';

  return (
    <UploadContext value={openUploader}>
      <a
        href="#content"
        className="sr-only z-50 rounded-md bg-ink px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
        <aside
          aria-label="Sidebar"
          className="sticky top-0 hidden h-dvh flex-col gap-7 overflow-y-auto border-r border-line px-4 py-6 md:flex"
        >
          <Wordmark className="px-3" />
          <Button onClick={openUploader}>
            <Plus size={18} aria-hidden />
            Add photographs
          </Button>
          <Navigation />
          <div className="mt-auto px-3 text-sm text-soft">
            {user?.isDemo && (
              <p className="mb-3 rounded-md bg-amber-wash px-3 py-2 text-amber">
                Demonstration account. Every image and place here is sample data.
              </p>
            )}
            <p className="truncate">{user?.name}</p>
          </div>
        </aside>

        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-paper px-4 py-2 md:hidden">
          <Wordmark />
          <div className="flex gap-1">
            <button
              type="button"
              aria-label="Add photographs"
              onClick={openUploader}
              className="grid size-11 place-items-center rounded-md bg-sage text-white"
            >
              <Plus size={21} aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setPanel('menu')}
              className="grid size-11 place-items-center rounded-md hover:bg-wash"
            >
              <Menu size={21} aria-hidden />
            </button>
          </div>
        </header>

        <main
          id="content"
          tabIndex={-1}
          className={
            isMap
              ? 'outline-none'
              : 'mx-auto w-full max-w-7xl px-4 py-8 outline-none sm:px-8 lg:py-10'
          }
        >
          {user?.isDemo && !isMap && (
            <p className="mb-5 rounded-md bg-amber-wash px-3 py-2 text-sm text-amber md:hidden">
              Demonstration account. Every image and place here is sample data.
            </p>
          )}
          <Suspense fallback={<Loading />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {panel === 'menu' && (
        <Dialog title="Menu" size="small" onClose={() => setPanel(null)}>
          <Navigation onNavigate={() => setPanel(null)} />
        </Dialog>
      )}
      {openId && <PhotoDetail photoId={openId} onClose={closePhoto} />}
      {panel === 'upload' && <UploadDialog onClose={() => setPanel(null)} />}
    </UploadContext>
  );
}
