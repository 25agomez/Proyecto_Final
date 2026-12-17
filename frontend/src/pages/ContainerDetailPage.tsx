import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { fetchContainerByCode, fetchContainerTrace } from '@/api/client';
import { ArrowLeftIcon } from '@/components/ui/Icons';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/Primitives';
import {
  CONTAINER_STATUS_META,
  CONTAINER_TYPE_LABELS,
  formatDateTimeCR,
  formatSlotCode,
  formatWeightKg,
  TRACE_EVENT_META,
} from '@/utils/format';

export function ContainerDetailPage() {
  const { code = '' } = useParams<{ code: string }>();
  const normalizedCode = decodeURIComponent(code).trim().toUpperCase();

  const containerQuery = useQuery({
    queryKey: ['container', normalizedCode],
    queryFn: ({ signal }) => fetchContainerByCode(normalizedCode, signal),
    enabled: Boolean(normalizedCode),
  });

  const traceQuery = useQuery({
    queryKey: ['container-trace', normalizedCode],
    queryFn: ({ signal }) => fetchContainerTrace(normalizedCode, signal),
    enabled: Boolean(normalizedCode),
  });

  const container = containerQuery.data;
  const statusMeta = container
    ? (CONTAINER_STATUS_META[container.status] ?? {
        label: container.status,
        tone: 'neutral' as const,
      })
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/containers"
          className="inline-flex items-center gap-1.5 rounded-lg border border-surface-border bg-surface px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-surface-muted"
        >
          <ArrowLeftIcon className="h-4 w-4" aria-hidden="true" />
          Volver a contenedores
        </Link>
        {normalizedCode && (
          <span className="font-mono text-xs text-slate-400">BIC: {normalizedCode}</span>
        )}
      </div>

      {containerQuery.isPending ? (
        <Card title="Detalle del contenedor">
          <LoadingState label="Cargando información del contenedor..." rows={5} />
        </Card>
      ) : containerQuery.isError ? (
        <ErrorState
          error={containerQuery.error}
          fallbackTitle={`No se pudo cargar el contenedor ${normalizedCode}`}
          onRetry={() => void containerQuery.refetch()}
        />
      ) : !container ? (
        <EmptyState
          title="Contenedor no encontrado"
          description="No se recibieron datos para el código indicado."
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card
            className="lg:col-span-2"
            title={`Contenedor ${container.code}`}
            subtitle={`Identificador interno: ${container.id}`}
            action={statusMeta && <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>}
          >
            <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
              <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                <dt className="text-xs text-slate-400">Tamaño y tipo</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {container.sizeFt} pies ·{' '}
                  {CONTAINER_TYPE_LABELS[container.containerType] ?? container.containerType}
                </dd>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                <dt className="text-xs text-slate-400">Cliente propietario</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {container.clientCode ?? 'Sin cliente asignado'}
                </dd>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                <dt className="text-xs text-slate-400">Peso declarado</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {formatWeightKg(container.weightKg)}
                </dd>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                <dt className="text-xs text-slate-400">Conexión eléctrica (reefer)</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {container.requiresPower ? 'Requiere toma eléctrica' : 'No requiere'}
                </dd>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                <dt className="text-xs text-slate-400">Llegada estimada (ETA)</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {formatDateTimeCR(container.eta)}
                </dd>
              </div>

              <div className="rounded-lg border border-surface-border bg-surface-muted/40 p-3">
                <dt className="text-xs text-slate-400">Salida estimada (ETD)</dt>
                <dd className="mt-1 font-medium text-slate-100">
                  {formatDateTimeCR(container.etd)}
                </dd>
              </div>
            </dl>
          </Card>

          <Card
            title="Ubicación actual en patio"
            subtitle={container.slot ? formatSlotCode(container.slot) : 'Sin posición activa'}
          >
            {container.slot ? (
              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-surface-border/60 pb-2">
                  <dt className="text-slate-400">Bloque</dt>
                  <dd className="font-semibold text-slate-100">
                    {container.slot.blockCode ?? '—'}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-surface-border/60 pb-2">
                  <dt className="text-slate-400">Bahía / Fila / Nivel</dt>
                  <dd className="font-mono font-semibold text-slate-100">
                    B{String(container.slot.bay).padStart(2, '0')} · F{container.slot.row} · N
                    {container.slot.tier}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-surface-border/60 pb-2">
                  <dt className="text-slate-400">Capacidad de slot</dt>
                  <dd className="text-slate-200">
                    {container.slot.sizeFt}&apos; ·{' '}
                    {CONTAINER_TYPE_LABELS[container.slot.slotType] ?? container.slot.slotType}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-400">Toma eléctrica en slot</dt>
                  <dd className="text-slate-200">
                    {container.slot.hasPower ? 'Disponible' : 'No'}
                  </dd>
                </div>
              </dl>
            ) : (
              <EmptyState
                title="Sin slot asignado"
                description="Este contenedor no tiene una posición activa en el patio en este momento."
              />
            )}
          </Card>
        </div>
      )}

      <Card
        title="Trazabilidad del contenedor"
        subtitle={`GET /api/v1/containers/${normalizedCode}/trace`}
      >
        {traceQuery.isPending ? (
          <LoadingState label="Cargando línea de tiempo..." rows={4} />
        ) : traceQuery.isError ? (
          <ErrorState
            error={traceQuery.error}
            fallbackTitle="No se pudo cargar la trazabilidad"
            onRetry={() => void traceQuery.refetch()}
          />
        ) : !traceQuery.data || traceQuery.data.timeline.length === 0 ? (
          <EmptyState
            title="Sin eventos en la línea de tiempo"
            description="No hay lecturas OCR, visitas, posiciones ni órdenes de trabajo registradas para este contenedor."
          />
        ) : (
          <ol className="space-y-3">
            {traceQuery.data.timeline.map((entry, index) => {
              const meta = TRACE_EVENT_META[entry.type] ?? {
                label: entry.type,
                tone: 'neutral' as const,
              };
              return (
                <li
                  key={`${entry.type}-${entry.at}-${index}`}
                  className="rounded-lg border border-surface-border bg-surface-muted/40 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    <span className="text-xs text-slate-400">
                      {formatDateTimeCR(entry.at)}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-100">{entry.description}</p>
                  {(entry.gateCode || entry.vehicleCode || entry.location) && (
                    <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-400">
                      {entry.gateCode && <span>Puerta: {entry.gateCode}</span>}
                      {entry.vehicleCode && <span>Vehículo: {entry.vehicleCode}</span>}
                      {entry.location && <span>Ubicación: {entry.location}</span>}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </div>
  );
}
