import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchReviewTasks, fetchVisitById, resolveReviewTask } from '@/api/client';
import { useAuthStore } from '@/auth/authStore';
import {
  Badge,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/Primitives';
import type { ResolveReviewRequest, ReviewTaskResponse } from '@/types/api';
import { formatDateTimeCR, hasAnyRole, REVIEW_STATUS_META } from '@/utils/format';

const WRITE_ROLES = ['OPERADOR_PUERTA', 'SUPERVISOR', 'ADMIN'] as const;

const STATUS_FILTERS = [
  { value: 'PENDIENTE', label: 'Pendientes' },
  { value: 'APROBADO', label: 'Aprobadas' },
  { value: 'CORREGIDO', label: 'Corregidas' },
  { value: 'RECHAZADO', label: 'Rechazadas' },
  { value: '', label: 'Todas' },
] as const;

export function ReviewTasksPage() {
  const queryClient = useQueryClient();
  const roles = useAuthStore((state) => state.session?.roles ?? []);
  const canResolve = hasAnyRole(roles, WRITE_ROLES);

  const [statusFilter, setStatusFilter] = useState('PENDIENTE');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [resolutionMode, setResolutionMode] = useState<'APROBADO' | 'CORREGIDO' | 'RECHAZADO'>(
    'APROBADO',
  );
  const [correctedText, setCorrectedText] = useState('');
  const [reasonText, setReasonText] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingRequest, setPendingRequest] = useState<ResolveReviewRequest | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const tasksQuery = useQuery({
    queryKey: ['review-tasks', statusFilter],
    queryFn: ({ signal }) => fetchReviewTasks(statusFilter || undefined, signal),
  });

  const tasks = tasksQuery.data ?? [];
  const selectedTask: ReviewTaskResponse | null =
    tasks.find((task) => task.id === selectedTaskId) ?? tasks[0] ?? null;

  const visitContextQuery = useQuery({
    queryKey: ['visit-context-for-review', selectedTask?.visitId],
    queryFn: ({ signal }) => fetchVisitById(selectedTask!.visitId!, signal),
    enabled: Boolean(selectedTask?.visitId),
  });

  const resolveMutation = useMutation({
    mutationFn: (request: ResolveReviewRequest) => resolveReviewTask(selectedTask!.id, request),
    onSuccess: (resolved) => {
      setPendingRequest(null);
      setValidationError(null);
      setActionSuccess(
        `Tarea resuelta como ${REVIEW_STATUS_META[resolved.status]?.label ?? resolved.status}.`,
      );
      setCorrectedText('');
      setReasonText('');
      void queryClient.invalidateQueries({ queryKey: ['review-tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['review-tasks-pending'] });
      void queryClient.invalidateQueries({ queryKey: ['visits'] });
    },
    onError: () => {
      setPendingRequest(null);
      setActionSuccess(null);
    },
  });

  function selectTask(task: ReviewTaskResponse) {
    setSelectedTaskId(task.id);
    setResolutionMode('APROBADO');
    setCorrectedText(task.normalizedText ?? task.rawText ?? '');
    setReasonText('');
    setValidationError(null);
    setActionSuccess(null);
    resolveMutation.reset();
  }

  function handlePrepareSubmit() {
    setValidationError(null);
    setActionSuccess(null);
    if (!selectedTask) {
      return;
    }
    if (resolutionMode === 'CORREGIDO' && !correctedText.trim()) {
      setValidationError('Ingresá el texto corregido antes de guardar la corrección.');
      return;
    }
    setPendingRequest({
      resolution: resolutionMode,
      correctedText:
        resolutionMode === 'CORREGIDO' ? correctedText.trim().toUpperCase() : undefined,
      reason: reasonText.trim() ? reasonText.trim() : undefined,
    });
  }

  return (
    <div className="space-y-6">
      <Card
        title="Cola de revisión manual"
        subtitle="Lecturas OCR de placas o códigos BIC pendientes de validación o resolución."
        action={
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.value || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(item.value);
                  setSelectedTaskId(null);
                  setActionSuccess(null);
                }}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                  statusFilter === item.value
                    ? 'border-blue-500/50 bg-blue-500/20 text-blue-200'
                    : 'border-surface-border bg-surface-muted text-slate-300 hover:bg-slate-700'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        }
      >
        {tasksQuery.isPending ? (
          <LoadingState label="Cargando tareas de revisión..." rows={5} />
        ) : tasksQuery.isError ? (
          <ErrorState
            error={tasksQuery.error}
            fallbackTitle="No se pudo cargar la cola de revisión"
            onRetry={() => void tasksQuery.refetch()}
          />
        ) : tasks.length === 0 ? (
          <EmptyState
            title="Sin tareas en este estado"
            description="No hay lecturas que coincidan con el filtro seleccionado."
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
            <div className="space-y-2.5 lg:col-span-2">
              {tasks.map((task) => {
                const statusMeta = REVIEW_STATUS_META[task.status] ?? {
                  label: task.status,
                  tone: 'neutral' as const,
                };
                const isSelected = selectedTask?.id === task.id;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => selectTask(task)}
                    className={`w-full rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-blue-500/60 bg-blue-500/10'
                        : 'border-surface-border bg-surface-muted/40 hover:bg-surface-muted/70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-200">
                        {task.kind === 'PLATE' ? 'Matrícula' : 'Contenedor BIC'}
                      </span>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    </div>
                    <p className="mt-1.5 font-mono text-sm font-semibold text-slate-100">
                      {task.normalizedText ?? task.rawText ?? 'Sin lectura'}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-400">
                      {task.reason ?? 'Sin motivo registrado'}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-3">
              {selectedTask && (
                <div className="space-y-4 rounded-xl border border-surface-border bg-surface-muted/30 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-surface-border pb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">
                        Detalle de tarea ({selectedTask.kind === 'PLATE' ? 'Matrícula' : 'Contenedor'})
                      </h3>
                      <p className="text-xs text-slate-400">ID: {selectedTask.id}</p>
                    </div>
                    <Badge tone={REVIEW_STATUS_META[selectedTask.status]?.tone ?? 'neutral'}>
                      {REVIEW_STATUS_META[selectedTask.status]?.label ?? selectedTask.status}
                    </Badge>
                  </div>

                  <dl className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
                    <div className="rounded-lg border border-surface-border bg-surface p-3">
                      <dt className="text-slate-400">Lectura cruda</dt>
                      <dd className="mt-1 font-mono text-sm text-slate-100">
                        {selectedTask.rawText ?? '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-surface-border bg-surface p-3">
                      <dt className="text-slate-400">Lectura normalizada</dt>
                      <dd className="mt-1 font-mono text-sm text-slate-100">
                        {selectedTask.normalizedText ?? '—'}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-surface-border bg-surface p-3 sm:col-span-2">
                      <dt className="text-slate-400">Motivo de revisión</dt>
                      <dd className="mt-1 text-slate-200">{selectedTask.reason ?? '—'}</dd>
                    </div>
                  </dl>

                  {selectedTask.visitId && (
                    <div className="rounded-lg border border-surface-border bg-surface p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-slate-300">Visita asociada</span>
                        <Link
                          to={`/visits/${encodeURIComponent(selectedTask.visitId)}`}
                          className="font-medium text-blue-400 hover:underline"
                        >
                          Abrir en bitácora →
                        </Link>
                      </div>
                      {visitContextQuery.data && (
                        <p className="mt-1 text-slate-400">
                          Placa: {visitContextQuery.data.plate ?? '—'} · Contenedor:{' '}
                          {visitContextQuery.data.containerCode ?? '—'} · Ingreso:{' '}
                          {formatDateTimeCR(visitContextQuery.data.enteredAt)}
                        </p>
                      )}
                    </div>
                  )}

                  {actionSuccess && (
                    <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-200">
                      {actionSuccess}
                    </div>
                  )}

                  {resolveMutation.isError && (
                    <ErrorState
                      error={resolveMutation.error}
                      fallbackTitle="No se pudo resolver la tarea"
                    />
                  )}

                  {selectedTask.status !== 'PENDIENTE' ? (
                    <div className="rounded-lg border border-surface-border bg-surface p-3 text-xs text-slate-300">
                      <p>
                        Texto resuelto:{' '}
                        <span className="font-mono font-semibold text-slate-100">
                          {selectedTask.resolvedText ?? '—'}
                        </span>
                      </p>
                      <p className="mt-1 text-slate-400">
                        Resuelto por {selectedTask.resolvedBy ?? '—'} el{' '}
                        {formatDateTimeCR(selectedTask.resolvedAt)}
                      </p>
                    </div>
                  ) : !canResolve ? (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
                      Tu rol es de solo lectura. Solo operadores de puerta, supervisores o
                      administradores pueden aprobar, corregir o rechazar tareas.
                    </div>
                  ) : (
                    <div className="space-y-3 border-t border-surface-border pt-3">
                      <p className="text-xs font-semibold text-slate-200">Resolver lectura</p>

                      {validationError && (
                        <div
                          role="alert"
                          className="rounded-lg border border-red-500/40 bg-red-950/40 p-2.5 text-xs text-red-200"
                        >
                          {validationError}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-2">
                        {(['APROBADO', 'CORREGIDO', 'RECHAZADO'] as const).map((option) => (
                          <button
                            key={option}
                            type="button"
                            onClick={() => {
                              setResolutionMode(option);
                              setValidationError(null);
                              if (option === 'CORREGIDO' && !correctedText) {
                                setCorrectedText(
                                  selectedTask.normalizedText ?? selectedTask.rawText ?? '',
                                );
                              }
                            }}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                              resolutionMode === option
                                ? 'border-blue-500/60 bg-blue-500/20 text-blue-200'
                                : 'border-surface-border bg-surface text-slate-300 hover:bg-surface-muted'
                            }`}
                          >
                            {REVIEW_STATUS_META[option]?.label ?? option}
                          </button>
                        ))}
                      </div>

                      {resolutionMode === 'CORREGIDO' && (
                        <div>
                          <label
                            htmlFor="corrected-text"
                            className="block text-xs font-medium text-slate-300"
                          >
                            Texto corregido
                          </label>
                          <input
                            id="corrected-text"
                            type="text"
                            value={correctedText}
                            onChange={(e) => setCorrectedText(e.target.value.toUpperCase())}
                            placeholder={
                              selectedTask.kind === 'CONTAINER' ? 'Ej. CSQU3054383' : 'Ej. P123456'
                            }
                            className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100"
                          />
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="resolve-reason"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Observación / motivo (opcional)
                        </label>
                        <input
                          id="resolve-reason"
                          type="text"
                          value={reasonText}
                          onChange={(e) => setReasonText(e.target.value)}
                          placeholder="Ej. Confirmado visualmente en caseta"
                          className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-xs text-slate-100"
                        />
                      </div>

                      <button
                        type="button"
                        disabled={resolveMutation.isPending}
                        onClick={handlePrepareSubmit}
                        className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition disabled:opacity-60 ${
                          resolutionMode === 'RECHAZADO'
                            ? 'bg-red-600 hover:bg-red-500'
                            : 'bg-blue-600 hover:bg-blue-500'
                        }`}
                      >
                        Guardar resolución
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Card>

      <ConfirmModal
        open={pendingRequest !== null}
        title="Confirmar resolución de revisión"
        description={
          pendingRequest
            ? `Vas a resolver esta tarea como ${
                REVIEW_STATUS_META[pendingRequest.resolution]?.label ?? pendingRequest.resolution
              }${
                pendingRequest.correctedText ? ` con el texto "${pendingRequest.correctedText}"` : ''
              }. Esta acción es irreversible y quedará en la bitácora de auditoría.`
            : ''
        }
        confirmLabel="Confirmar resolución"
        tone={pendingRequest?.resolution === 'RECHAZADO' ? 'danger' : 'primary'}
        isBusy={resolveMutation.isPending}
        onCancel={() => setPendingRequest(null)}
        onConfirm={() => {
          if (pendingRequest) {
            resolveMutation.mutate(pendingRequest);
          }
        }}
      />
    </div>
  );
}
