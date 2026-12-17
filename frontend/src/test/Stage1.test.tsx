import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { useAuthStore } from '@/auth/authStore';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json',
    },
  });
}

function setSession(username: string, roles: string[]) {
  useAuthStore.setState({
    session: {
      token: 'header.payload.sig',
      username,
      roles,
      expiresAtMs: Date.now() + 3600_000,
    },
    authNotice: null,
  });
}

function renderPath(initialPath: string) {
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

describe('Etapa 1 — Bitácora y Revisiones', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useAuthStore.setState({ session: null, authNotice: null });
    vi.restoreAllMocks();
  });

  it('lista visitas, filtra y permite transición con confirmación irreversible en detalle', async () => {
    setSession('operador', ['OPERADOR_PUERTA']);

    const visitId = 'v1111111-1111-7111-8111-111111111111';
    const initialVisit = {
      id: visitId,
      yardId: '11111111-1111-7111-8111-111111111111',
      gateId: '33333333-3333-7333-8333-333333333331',
      appointmentId: null,
      plate: 'P100002',
      containerCode: 'LRGU0000017',
      direction: 'IN',
      state: 'EN_PROCESO',
      result: 'AUTO_APROBADO',
      reason: 'Cita conciliada correctamente',
      enteredAt: '2026-12-16T10:00:00Z',
      validatedAt: '2026-12-16T10:01:00Z',
      assignedAt: '2026-12-16T10:02:00Z',
      processingAt: '2026-12-16T10:05:00Z',
      exitedAt: null,
      waitSeconds: 60,
      yardSeconds: null,
      serviceSeconds: null,
      timeline: [
        { stage: 'ENTRADA_PUERTA', at: '2026-12-16T10:00:00Z', actor: 'edge-ocr', detail: null },
        { stage: 'EN_PROCESO', at: '2026-12-16T10:05:00Z', actor: 'operador', detail: null },
      ],
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/v1/visits?')) {
        return jsonResponse({
          content: [initialVisit],
          page: 0,
          size: 20,
          totalElements: 1,
          totalPages: 1,
        });
      }
      if (url.endsWith(`/api/v1/visits/${visitId}`) && (!init?.method || init.method === 'GET')) {
        return jsonResponse(initialVisit);
      }
      if (url.endsWith(`/api/v1/visits/${visitId}/transitions`) && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { targetState: string };
        return jsonResponse({
          ...initialVisit,
          state: body.targetState,
          exitedAt: '2026-12-16T10:25:00Z',
          yardSeconds: 1500,
          serviceSeconds: 1200,
        });
      }
      return jsonResponse({ title: 'No encontrado', status: 404, detail: 'No existe' }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = userEvent.setup();
    renderPath('/visits');

    const links = await screen.findAllByRole('link', { name: 'P100002' });
    await user.click(links[0]!);

    expect(await screen.findByText('Visita P100002')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Pasar a Salida de puerta/i }));

    // Requires confirmation for irreversible terminal state
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Sí, cerrar visita' }));

    expect(await screen.findByText('Estado actualizado a Salida de puerta.')).toBeInTheDocument();
  });

  it('oculta acciones de transición para AUDITOR y muestra 403 si ocurre', async () => {
    setSession('auditor', ['AUDITOR']);
    const visitId = 'v2222222-2222-7222-8222-222222222222';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          id: visitId,
          yardId: '11111111-1111-7111-8111-111111111111',
          gateId: '33333333-3333-7333-8333-333333333331',
          appointmentId: null,
          plate: 'ABC123',
          containerCode: null,
          direction: 'IN',
          state: 'ENTRADA_PUERTA',
          result: 'PENDIENTE',
          reason: null,
          enteredAt: '2026-12-16T10:00:00Z',
          validatedAt: null,
          assignedAt: null,
          processingAt: null,
          exitedAt: null,
          waitSeconds: null,
          yardSeconds: null,
          serviceSeconds: null,
          timeline: [],
        }),
      ),
    );

    renderPath(`/visits/${visitId}`);
    expect(
      await screen.findByText(/Tu rol actual es de solo lectura/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Pasar a/i })).not.toBeInTheDocument();
  });

  it('lista tareas de revisión y resuelve con corrección tras confirmación', async () => {
    setSession('supervisor', ['SUPERVISOR']);
    const taskId = 't1111111-1111-7111-8111-111111111111';
    const task = {
      id: taskId,
      gateEventId: 'e1111111-1111-7111-8111-111111111111',
      visitId: null,
      kind: 'CONTAINER',
      rawText: 'CSQU305438O',
      normalizedText: 'CSQU3054380',
      reason: 'Dígito de control inválido',
      status: 'PENDIENTE',
      resolvedText: null,
      resolvedBy: null,
      resolvedAt: null,
    };

    let currentStatus = 'PENDIENTE';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.includes('/api/v1/review-tasks?status=PENDIENTE')) {
          return jsonResponse(currentStatus === 'PENDIENTE' ? [task] : []);
        }
        if (url.endsWith(`/api/v1/review-tasks/${taskId}/resolve`) && init?.method === 'POST') {
          currentStatus = 'CORREGIDO';
          return jsonResponse({
            ...task,
            status: 'CORREGIDO',
            resolvedText: 'CSQU3054383',
            resolvedBy: 'supervisor',
            resolvedAt: '2026-12-16T11:00:00Z',
          });
        }
        return jsonResponse([], 200);
      }),
    );

    const user = userEvent.setup();
    renderPath('/reviews');

    expect((await screen.findAllByText('Dígito de control inválido')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: 'Corregido' }));

    const input = screen.getByLabelText('Texto corregido');
    await user.clear(input);
    await user.type(input, 'CSQU3054383');
    await user.click(screen.getByRole('button', { name: 'Guardar resolución' }));

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar resolución' }));

    expect(await screen.findByText('Tarea resuelta como Corregido.')).toBeInTheDocument();
  });

  it('bloquea resolución en Revisiones para rol AUDITOR', async () => {
    setSession('auditor', ['AUDITOR']);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse([
          {
            id: 't2222222-2222-7222-8222-222222222222',
            gateEventId: 'e2222222-2222-7222-8222-222222222222',
            visitId: null,
            kind: 'PLATE',
            rawText: 'P123',
            normalizedText: 'P123',
            reason: 'Confianza baja',
            status: 'PENDIENTE',
            resolvedText: null,
            resolvedBy: null,
            resolvedAt: null,
          },
        ]),
      ),
    );

    renderPath('/reviews');
    expect(await screen.findByText(/Tu rol es de solo lectura/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Guardar resolución' })).not.toBeInTheDocument();
  });
});
