import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  ApiError,
  downloadVisitReceiptPdf,
  fetchVisitById,
  fetchYardSlots,
  transitionVisit,
} from '@/api/client';
import { useAuthStore } from '@/auth/authStore';
import { ArrowLeftIcon } from '@/components/ui/Icons';
import {
  Badge,
  Card,
  ConfirmModal,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/Primitives';
import type { VisitState } from '@/types/api';
import {
  formatDateTimeCR,
  formatDurationSeconds,
  formatSlotCode,
  hasAnyRole,
  VISIT_ALLOWED_TRANSITIONS,
  VISIT_RESULT_META,
  VISIT_STATE_LABELS,
} from '@/utils/format';

const WRITE_ROLES = ['OPERADOR_PUERTA', 'SUPERVISOR', 'ADMIN'] as const;
const IRREVERSIBLE_STATES = new Set<VisitState>(['SALIDA_PUERTA', 'CANCELADO']);

export function VisitDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const roles = useAuthStore((state) => state.session?.roles ?? []);
  const canTransition = hasAnyRole(roles, WRITE_ROLES);

  const [note, setNote] = useState('');
  const [selectedSlotId, setSelectedSlotId] = useState('');
  const [pendingTarget, setPendingTarget] = useState<VisitState | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const visitQuery = useQuery({
    queryKey: ['visit', id],
    queryFn: ({ signal }) => fetchVisitById(id, signal),
    enabled: Boolean(id),
  });

  const currentState = visitQuery.data?.state as VisitState | undefined;
  const allowedTargets = currentState
    ? (VISIT_ALLOWED_TRANSITIONS[currentState] ?? [])
    : [];
  const needsSlotOption = canTransition && allowedTargets.includes('ASIGNADO');

  const freeSlotsQuery = useQuery({
    queryKey: ['free-slots-for-visit', visitQuery.data?.yardId],
    queryFn: ({ signal }) =>
      fetchYardSlots({ yardId: visitQuery.data?.yardId, onlyFree: true }, signal),
    enabled: needsSlotOption,
  });

  const transitionMutation = useMutation({
    mutationFn: (targetState: VisitState) =>
      transitionVisit(id, {
        targetState,
        slotId: targetState === 'ASIGNADO' && selectedSlotId ? selectedSlotId : undefined,
        note: note.trim() ? note.trim() : undefined,
      }),
    onSuccess: (updated) => {
      setActionError(null);
      setActionSuccess(
        `Estado actualizado a ${VISIT_STATE_LABELS[updated.state] ?? updated.state}.`,
      );
      setNote('');
      setSelectedSlotId('');
      setPendingTarget(null);
      queryClient.setQueryData(['visit', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['visits'] });
    },
    onError: (error) => {
      setPendingTarget(null);
      setActionSuccess(null);
      setActionError(error);
    },
  });

  function handleTransitionClick(targetState: VisitState) {
    setActionError(null);
    setActionSuccess(null);
    if (IRREVERSIBLE_STATES.has(targetState)) {
      setPendingTarget(targetState);
      return;
    }
    transitionMutation.mutate(targetState);
  }

  async function handleDownloadReceipt() {
    setActionError(null);
    setDownloadingPdf(true);
    try {
      const blob = await downloadVisitReceiptPdf(id);
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `visita-${id}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      setActionError(
        error instanceof ApiError
          ? error
          : new Error('No se pudo descargar el comprobante PDF.'),
      );
    } finally {
      setDownloadingPdf(false);
    }
  }

  const visit = visitQuery.data;
  const resultMeta = visit
    ? (VISIT_RESULT_META[visit.result] ?? { label: visit.result, tone: 'neutral' as const })
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/visits"
          className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-surface-muted"
        >
          <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
          Volver a bitácora
        </Link>
        {visit && (
          <button
            type="button"
            disabled={downloadingPdf}
            onClick={() => void handleDownloadReceipt()}
            className="rounded-lg border border-surface-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            {downloadingPdf ? 'Generando PDF...' : 'Descargar comprobante PDF'}
          </button>
        )}
      </div>

      {visitQuery.isPending ? (
        <Card title="Detalle de visita">
          <LoadingState label="Cargando visita y línea de tiempo..." rows={5} />
        </Card>
      ) : visitQuery.isError ? (
        <ErrorState
          error={visitQuery.error}
          fallbackTitle="No se pudo cargar la visita"
          onRetry={() => void visitQuery.refetch()}
        />
      ) : !visit ? (
        <EmptyState
          title="Visita no encontrada"
          description="No existen datos para el identificador indicado."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card
              className="lg:col-span-2"
              title={`Visita ${visit.plate ?? 'Sin matrícula'}`}
              subtitle={`ID: ${visit.id}`}
              action={
                <div className="flex flex-wrap gap-2">
                  <Badge tone="info">{VISIT_STATE_LABELS[visit.state] ?? visit.state}</Badge>
                  {resultMeta && <Badge tone={resultMeta.tone}>{resultMeta.label}</Badge>}
                </div>
              }
            >
              <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                  <dt className="text-xs text-slate-400">Matrícula</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-100">
                    {visit.plate ?? '—'}
                  </dd>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                  <dt className="text-xs text-slate-400">Contenedor BIC</dt>
                  <dd className="mt-1 font-mono font-semibold text-slate-100">
                    {visit.containerCode ? (
                      <Link
                        to={`/containers/${encodeURIComponent(visit.containerCode)}`}
                        className="text-blue-400 hover:underline"
                      >
                        {visit.containerCode}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                  <dt className="text-xs text-slate-400">Dirección</dt>
                  <dd className="mt-1 font-medium text-slate-100">
                    {visit.direction === 'IN' ? 'Ingreso' : 'Salida'}
                  </dd>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                  <dt className="text-xs text-slate-400">Motivo de conciliación</dt>
                  <dd className="mt-1 text-xs text-slate-200">{visit.reason ?? '—'}</dd>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                  <dt className="text-xs text-slate-400">Tiempos de etapa (CR)</dt>
                  <dd className="mt-1 space-y-1 text-xs text-slate-300">
                    <p>Entrada: {formatDateTimeCR(visit.enteredAt)}</p>
                    <p>Validación: {formatDateTimeCR(visit.validatedAt)}</p>
                    <p>Asignación: {formatDateTimeCR(visit.assignedAt)}</p>
                    <p>Proceso: {formatDateTimeCR(visit.processingAt)}</p>
                    <p>Salida: {formatDateTimeCR(visit.exitedAt)}</p>
                  </dd>
                </div>
                <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                  <dt className="text-xs text-slate-400">Duraciones medidas</dt>
                  <dd className="mt-1 space-y-1 text-xs text-slate-300">
                    <p>Espera en puerta: {formatDurationSeconds(visit.waitSeconds)}</p>
                    <p>Tiempo en patio: {formatDurationSeconds(visit.yardSeconds)}</p>
                    <p>Tiempo de servicio: {formatDurationSeconds(visit.serviceSeconds)}</p>
                  </dd>
                </div>
              </dl>
            </Card>

            <Card
              title="Transiciones permitidas"
              subtitle="Máquina de estados del backend"
            >
              {actionSuccess && (
                <div className="mb-3 rounded-lg border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-200">
                  {actionSuccess}
                </div>
              )}

              {actionError !== null && (
                <div className="mb-3">
                  <ErrorState
                    error={actionError}
                    fallbackTitle="No se pudo ejecutar la transición"
                  />
                </div>
              )}

              {!canTransition ? (
                <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-3 text-xs text-amber-200">
                  Tu rol actual es de solo lectura. Solo operadores de puerta, supervisores o
                  administradores pueden avanzar el estado de la visita.
                </div>
              ) : allowedTargets.length === 0 ? (
                <EmptyState
                  title="Estado final alcanzado"
                  description="Esta visita ya está cerrada y no admite más transiciones."
                />
              ) : (
                <div className="space-y-4">
                  {needsSlotOption && (
                    <div>
                      <label
                        htmlFor="transition-slot"
                        className="block text-xs font-medium text-slate-300"
                      >
                        Slot asignado (opcional)
                      </label>
                      <select
                        id="transition-slot"
                        value={selectedSlotId}
                        onChange={(e) => setSelectedSlotId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-xs text-slate-100"
                      >
                        <option value="">Sin slot específico</option>
                        {(freeSlotsQuery.data ?? []).slice(0, 80).map((slot) => (
                          <option key={slot.id} value={slot.id}>
                            {formatSlotCode(slot)} ({slot.sizeFt}&apos; · {slot.slotType})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="transition-note"
                      className="block text-xs font-medium text-slate-300"
                    >
                      Nota operativa (opcional)
                    </label>
                    <input
                      id="transition-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="Ej. Carril 2 habilitado"
                      className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                    />
                  </div>

                  <div className="space-y-2">
                    {allowedTargets.map((target) => {
                      const isCancel = target === 'CANCELADO';
                      const isExit = target === 'SALIDA_PUERTA';
                      return (
                        <button
                          key={target}
                          type="button"
                          disabled={transitionMutation.isPending}
                          onClick={() => handleTransitionClick(target)}
                          className={`w-full rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                            isCancel
                              ? 'border border-red-500/40 bg-red-950/40 text-red-200 hover:bg-red-900/50'
                              : isExit
                                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                                : 'bg-blue-600 text-white hover:bg-blue-500'
                          }`}
                        >
                          Pasar a {VISIT_STATE_LABELS[target] ?? target}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>
          </div>

          <Card title="Línea de tiempo de la visita" subtitle="Eventos registrados por etapa">
            {!visit.timeline || visit.timeline.length === 0 ? (
              <EmptyState
                title="Sin eventos registrados"
                description="Esta visita aún no tiene eventos de etapa registrados."
              />
            ) : (
              <ol className="space-y-3">
                {visit.timeline.map((entry, idx) => (
                  <li
                    key={`${entry.stage}-${entry.at}-${idx}`}
                    className="rounded-lg border border-surface-border bg-surface-muted/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone="info">
                        {VISIT_STATE_LABELS[entry.stage] ?? entry.stage}
                      </Badge>
                      <span className="text-xs text-slate-400">{formatDateTimeCR(entry.at)}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300">
                      Registrado por: <span className="font-medium text-slate-100">{entry.actor}</span>
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </>
      )}

      <ConfirmModal
        open={pendingTarget !== null}
        title={
          pendingTarget === 'CANCELADO'
            ? 'Confirmar cancelación de visita'
            : 'Confirmar salida de puerta'
        }
        description={
          pendingTarget === 'CANCELADO'
            ? 'Cancelar una visita es una acción irreversible. ¿Deseás continuar?'
            : 'Registrar SALIDA_PUERTA cerrará definitivamente la visita y calculará sus tiempos finales. ¿Deseás continuar?'
        }
        confirmLabel={pendingTarget === 'CANCELADO' ? 'Sí, cancelar visita' : 'Sí, cerrar visita'}
        tone={pendingTarget === 'CANCELADO' ? 'danger' : 'primary'}
        isBusy={transitionMutation.isPending}
        onCancel={() => setPendingTarget(null)}
        onConfirm={() => {
          if (pendingTarget) {
            transitionMutation.mutate(pendingTarget);
          }
        }}
      />
    </div>
  );
}
