import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { useAuthStore } from '@/auth/authStore';

function buildFakeJwt(payload: Record<string, unknown>): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = btoa(JSON.stringify(payload));
  return `${header}.${body}.signature`;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  });
}

function renderWithRouter(initialPath = '/') {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false },
    },
  });

  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialPath]}>
        <AppRoutes />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('LogisticaPortuaria CR — primera interfaz', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAuthStore.setState({ session: null, authNotice: null });
    vi.restoreAllMocks();
  });

  it('muestra el login en español y autentica contra /api/v1/auth/token', async () => {
    const token = buildFakeJwt({
      sub: 'operador',
      roles: ['ROLE_OPERADOR_PUERTA'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/api/v1/auth/token')) {
        return jsonResponse({
          access_token: token,
          token_type: 'Bearer',
          expires_in: 3600,
        });
      }
      if (url.endsWith('/api/v1/optimizer/metrics')) {
        return jsonResponse({
          yardId: null,
          totalSlots: 630,
          occupiedSlots: 110,
          occupancy: 0.1746,
          expectedRestows: 2.0,
          averageDistanceMeters: 120.5,
          generatedAt: '2026-12-16T12:00:00Z',
        });
      }
      if (url.includes('/api/v1/containers?')) {
        return jsonResponse({
          content: [],
          page: 0,
          size: 5,
          totalElements: 110,
          totalPages: 22,
        });
      }
      if (url.endsWith('/api/v1/gates')) {
        return jsonResponse([]);
      }
      if (url.endsWith('/api/v1/fleet/vehicles')) {
        return jsonResponse([]);
      }
      if (url.endsWith('/api/v1/fleet/kpis')) {
        return jsonResponse({
          yardId: '11111111-1111-7111-8111-111111111111',
          from: '2026-12-15T12:00:00Z',
          to: '2026-12-16T12:00:00Z',
          vehicles: 0,
          utilizationPct: 0,
          idlePct: 100,
          maintenancePct: 0,
          distanceKm: 0,
          averageCycleMinutes: null,
          completedWorkOrders: 0,
          alertsByType: {},
        });
      }
      if (url.includes('/api/v1/visits?')) {
        return jsonResponse({
          content: [],
          page: 0,
          size: 5,
          totalElements: 0,
          totalPages: 0,
        });
      }
      if (url.includes('/api/v1/review-tasks')) {
        return jsonResponse([]);
      }
      return jsonResponse({ title: 'No encontrado', detail: 'Ruta no simulada', status: 404 }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderWithRouter('/');

    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByText('Resumen del patio')).toBeInTheDocument();
    expect(await screen.findByText('17.5 %')).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Menú principal' });
    expect(nav).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /Contenedores/i })).toBeInTheDocument();
  });

  it('muestra error RFC 7807 cuando las credenciales fallan', async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          title: 'No autenticado',
          status: 401,
          detail: 'Credenciales inválidas.',
        },
        401,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderWithRouter('/login');

    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Credenciales inválidas.');
  });

  it('lista contenedores, busca por código BIC, maneja sin resultados y navega al detalle', async () => {
    const token = buildFakeJwt({
      sub: 'supervisor',
      roles: ['ROLE_SUPERVISOR'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    useAuthStore.setState({
      session: {
        token,
        username: 'supervisor',
        roles: ['SUPERVISOR'],
        expiresAtMs: Date.now() + 3600_000,
      },
      authNotice: null,
    });

    const sampleContainer = {
      id: 'c1111111-1111-7111-8111-111111111111',
      code: 'LRGU0000017',
      sizeFt: 20,
      containerType: 'reefer',
      status: 'IN_YARD',
      weightKg: 14500,
      clientCode: 'CLI-2',
      eta: '2026-12-14T10:00:00Z',
      etd: '2026-12-18T10:00:00Z',
      requiresPower: true,
      slot: {
        id: 's1111111-1111-7111-8111-111111111111',
        blockCode: 'A',
        bay: 11,
        row: 1,
        tier: 1,
        sizeFt: 20,
        slotType: 'reefer',
        hasPower: true,
        distanceToGateMeters: null,
        occupied: true,
        containerCode: 'LRGU0000017',
      },
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/api/v1/containers?')) {
        if (url.includes('code=NOEXISTE')) {
          return jsonResponse({
            content: [],
            page: 0,
            size: 20,
            totalElements: 0,
            totalPages: 0,
          });
        }
        return jsonResponse({
          content: [sampleContainer],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        });
      }
      if (url.endsWith('/api/v1/containers/LRGU0000017')) {
        return jsonResponse(sampleContainer);
      }
      if (url.endsWith('/api/v1/containers/LRGU0000017/trace')) {
        return jsonResponse({
          code: 'LRGU0000017',
          timeline: [
            {
              type: 'YARD_POSITION',
              at: '2026-12-14T11:00:00Z',
              description: 'Ubicado en bloque A, bahia 11, fila 1, nivel 1',
              gateCode: null,
              vehicleCode: null,
              location: 'bloque A, bahia 11, fila 1, nivel 1',
            },
          ],
        });
      }
      return jsonResponse({ title: 'No encontrado', detail: 'No existe', status: 404 }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderWithRouter('/containers');

    expect((await screen.findAllByText('LRGU0000017')).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Bloque A · B11-F1-N1/).length).toBeGreaterThan(0);

    const searchInput = screen.getByLabelText('Código BIC');
    await user.type(searchInput, 'NOEXISTE');
    await user.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(await screen.findByText('Sin resultados')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    const links = await screen.findAllByRole('link', { name: 'LRGU0000017' });
    await user.click(links[0]!);

    expect(await screen.findByText('Contenedor LRGU0000017')).toBeInTheDocument();
    expect(
      await screen.findByText('Ubicado en bloque A, bahia 11, fila 1, nivel 1'),
    ).toBeInTheDocument();
  });

  it('muestra estado de error y botón Reintentar cuando el backend falla', async () => {
    const token = buildFakeJwt({
      sub: 'admin',
      roles: ['ROLE_ADMIN'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    useAuthStore.setState({
      session: {
        token,
        username: 'admin',
        roles: ['ADMIN'],
        expiresAtMs: Date.now() + 3600_000,
      },
      authNotice: null,
    });

    const fetchMock = vi.fn(async () =>
      jsonResponse(
        {
          title: 'Error interno',
          status: 500,
          detail: 'Fallo temporal consultando contenedores.',
        },
        500,
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter('/containers');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Fallo temporal consultando contenedores.',
    );
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });

  it('cierra sesión al recibir 401 desde un endpoint protegido', async () => {
    const token = buildFakeJwt({
      sub: 'operador',
      roles: ['ROLE_OPERADOR_PUERTA'],
      exp: Math.floor(Date.now() / 1000) + 3600,
    });
    useAuthStore.setState({
      session: {
        token,
        username: 'operador',
        roles: ['OPERADOR_PUERTA'],
        expiresAtMs: Date.now() + 3600_000,
      },
      authNotice: null,
    });

    const fetchMock = vi.fn(async () =>
      jsonResponse({ title: 'No autenticado', status: 401, detail: 'Token vencido' }, 401),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter('/containers');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeInTheDocument();
    });
  });
});
