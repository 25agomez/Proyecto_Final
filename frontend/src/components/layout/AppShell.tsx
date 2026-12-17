import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/auth/authStore';
import {
  CheckSquareIcon,
  ClipboardListIcon,
  CloseIcon,
  ContainerIcon,
  HomeIcon,
  LogoutIcon,
  MenuIcon,
} from '@/components/ui/Icons';
import { Badge } from '@/components/ui/Primitives';
import { formatDateTimeCR, ROLE_LABELS } from '@/utils/format';

interface NavItem {
  to: string;
  label: string;
  description: string;
  icon: typeof HomeIcon;
  end?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    to: '/',
    label: 'Inicio',
    description: 'Resumen operativo del patio',
    icon: HomeIcon,
    end: true,
  },
  {
    to: '/containers',
    label: 'Contenedores',
    description: 'Listado, búsqueda y detalle',
    icon: ContainerIcon,
  },
  {
    to: '/visits',
    label: 'Bitácora',
    description: 'Visitas y transiciones',
    icon: ClipboardListIcon,
  },
  {
    to: '/reviews',
    label: 'Revisiones',
    description: 'Cola de revisión manual',
    icon: CheckSquareIcon,
  },
];

function formatRoles(roles: string[]): string {
  if (roles.length === 0) {
    return 'Usuario autenticado';
  }
  return roles.map((role) => ROLE_LABELS[role] ?? role).join(', ');
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const session = useAuthStore((state) => state.session);
  const logout = useAuthStore((state) => state.logout);
  const location = useLocation();

  const currentPageTitle = location.pathname.startsWith('/containers')
    ? 'Contenedores'
    : location.pathname.startsWith('/visits')
      ? 'Bitácora digital'
      : location.pathname.startsWith('/reviews')
        ? 'Revisiones manuales'
        : 'Inicio';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-surface text-slate-100">
      <div>
        <div className="flex items-center justify-between border-b border-surface-border px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-500/40 bg-blue-500/15 text-blue-300">
              <ContainerIcon className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-tight text-slate-100">
                LogisticaPortuaria CR
              </p>
              <p className="text-[11px] text-slate-400">Gestión de Patios</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú lateral"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-surface-muted hover:text-slate-100 lg:hidden"
          >
            <CloseIcon className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Menú principal" className="space-y-1.5 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end ?? false}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `group flex items-start gap-3 rounded-lg border px-3 py-2.5 transition ${
                    isActive
                      ? 'border-blue-500/40 bg-blue-500/15 text-blue-200'
                      : 'border-transparent text-slate-300 hover:border-surface-border hover:bg-surface-muted/70 hover:text-slate-100'
                  }`
                }
              >
                <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-sm font-medium leading-tight">{item.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">{item.description}</p>
                </div>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-surface-border p-4">
        <div className="rounded-lg border border-surface-border bg-surface-muted/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-slate-100">
              {session?.username ?? 'Sesión activa'}
            </span>
            <Badge tone="ok">Conectado</Badge>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            {formatRoles(session?.roles ?? [])}
          </p>
          {session?.expiresAtMs && (
            <p className="mt-1 text-[11px] text-slate-500">
              Expira: {formatDateTimeCR(new Date(session.expiresAtMs).toISOString())}
            </p>
          )}
          <button
            type="button"
            onClick={() => logout()}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
          >
            <LogoutIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Cerrar sesión
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 lg:flex">
      {/* Desktop fixed sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-surface-border bg-surface lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile drawer overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/75"
            aria-hidden="true"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[85vw] border-r border-surface-border bg-surface">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-surface-border bg-slate-950/90 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Abrir menú de navegación"
              aria-expanded={mobileOpen}
              className="rounded-lg border border-surface-border bg-surface p-2 text-slate-200 hover:bg-surface-muted lg:hidden"
            >
              <MenuIcon className="h-5 w-5" aria-hidden="true" />
            </button>
            <div>
              <h1 className="text-base font-semibold text-slate-100 sm:text-lg">
                {currentPageTitle}
              </h1>
              <p className="hidden text-xs text-slate-400 sm:block">
                Zona horaria: Costa Rica (UTC-6)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span className="hidden sm:inline">Usuario:</span>
            <Badge tone="info">{session?.username ?? '—'}</Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
