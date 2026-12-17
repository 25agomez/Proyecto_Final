import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  fetchCongestionForecast,
  fetchContainers,
  fetchFleetKpis,
  fetchFleetVehicles,
  fetchGates,
  fetchPendingReviewTasks,
  fetchVisits,
  fetchYardMetrics,
} from '@/api/client';
import { RefreshIcon } from '@/components/ui/Icons';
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
  RISK_TONE,
  VEHICLE_STATUS_LABELS,
  VISIT_STATE_LABELS,
} from '@/utils/format';

export function DashboardPage() {
  const metricsQuery = useQuery({
    queryKey: ['yard-metrics'],
    queryFn: ({ signal }) => fetchYardMetrics(signal),
  });

  const containersQuery = useQuery({
    queryKey: ['containers-summary'],
    queryFn: ({ signal }) => fetchContainers({ page: 0, size: 5 }, signal),
  });

  const gatesQuery = useQuery({
    queryKey: ['gates'],
    queryFn: ({ signal }) => fetchGates(signal),
  });

  const activeGate = gatesQuery.data?.find((gate) => gate.active) ?? gatesQuery.data?.[0];

  const congestionQuery = useQuery({
    queryKey: ['congestion-forecast', activeGate?.id],
    queryFn: ({ signal }) => fetchCongestionForecast(activeGate!.id, 15, signal),
    enabled: Boolean(activeGate?.id),
  });

  const vehiclesQuery = useQuery({
    queryKey: ['fleet-vehicles'],
    queryFn: ({ signal }) => fetchFleetVehicles(signal),
  });

  const fleetKpisQuery = useQuery({
    queryKey: ['fleet-kpis'],
    queryFn: ({ signal }) => fetchFleetKpis(signal),
  });

  const visitsQuery = useQuery({
    queryKey: ['visits-summary'],
    queryFn: ({ signal }) => fetchVisits(0, 5, signal),
  });

  const reviewTasksQuery = useQuery({
    queryKey: ['review-tasks-pending'],
    queryFn: ({ signal }) => fetchPendingReviewTasks(signal),
  });

  function refreshAll() {
    void metricsQuery.refetch();
    void containersQuery.refetch();
    void gatesQuery.refetch();
    void congestionQuery.refetch();
    void vehiclesQuery.refetch();
    void fleetKpisQuery.refetch();
    void visitsQuery.refetch();
    void reviewTasksQuery.refetch();
  }

  const occupancyPct = metricsQuery.data
    ? (metricsQuery.data.occupancy * 100).toFixed(1)
    : null;

  const vehicles = vehiclesQuery.data ?? [];
  const freeVehicles = vehicles.filter((v) => v.status === 'LIBRE').length;
  const activeAlertsCount = fleetKpisQuery.data
    ? Object.values(fleetKpisQuery.data.alertsByType).reduce((acc, value) => acc + value, 0)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Resumen del patio</h2>
          <p className="text-xs text-slate-400">
            Datos en vivo consultados directamente desde la API del backend.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          className="inline-flex items-center gap-2 rounded-lg border border-surface-border bg-surface px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-surface-muted"
        >
          <RefreshIcon className="h-4 w-4" aria-hidden="true" />
          Actualizar datos
        </button>
      </div>

      {/* Primary KPI row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card title="Ocupación del patio" subtitle="GET /api/v1/optimizer/metrics">
          {metricsQuery.isPending ? (
            <LoadingState label="Calculando ocupación..." rows={2} />
          ) : metricsQuery.isError ? (
            <ErrorState error={metricsQuery.error} onRetry={() => void metricsQuery.refetch()} />
          ) : (
            <div className="space-y-2">
              <p className="text-2xl font-bold text-slate-100">{occupancyPct} %</p>
              <p className="text-xs text-slate-400">
                {metricsQuery.data.occupiedSlots} de {metricsQuery.data.totalSlots} slots ocupados
              </p>
              <p className="text-xs text-slate-400">
                Restows esperados:{' '}
                <span className="font-medium text-slate-200">
                  {metricsQuery.data.expectedRestows.toFixed(1)}
                </span>{' '}
                · Dist. media:{' '}
                <span className="font-medium text-slate-200">
                  {metricsQuery.data.averageDistanceMeters.toFixed(1)} m
                </span>
              </p>
            </div>
          )}
        </Card>

        <Card title="Contenedores registrados" subtitle="GET /api/v1/containers">
          {containersQuery.isPending ? (
            <LoadingState label="Consultando contenedores..." rows={2} />
          ) : containersQuery.isError ? (
            <ErrorState
              error={containersQuery.error}
              onRetry={() => void containersQuery.refetch()}
            />
          ) : (
            <div className="space-y-2">
              <p className="text-2xl font-bold text-slate-100">
                {containersQuery.data.totalElements}
              </p>
              <p className="text-xs text-slate-400">
                Total en el catálogo del sistema
              </p>
              <Link
                to="/containers"
                className="inline-flex text-xs font-medium text-blue-400 hover:text-blue-300"
              >
                Ir al listado de contenedores →
              </Link>
            </div>
          )}
        </Card>

        <Card title="Flota interna" subtitle="GET /api/v1/fleet/vehicles · /kpis">
          {vehiclesQuery.isPending ? (
            <LoadingState label="Cargando flota..." rows={2} />
          ) : vehiclesQuery.isError ? (
            <ErrorState
              error={vehiclesQuery.error}
              onRetry={() => void vehiclesQuery.refetch()}
            />
          ) : (
            <div className="space-y-2">
              <p className="text-2xl font-bold text-slate-100">{vehicles.length} vehículos</p>
              <p className="text-xs text-slate-400">
                {freeVehicles} libres ·{' '}
                {fleetKpisQuery.data
                  ? `${fleetKpisQuery.data.utilizationPct.toFixed(1)} % utilización (24 h)`
                  : 'KPIs no disponibles'}
              </p>
              <p className="text-xs text-slate-400">
                Alertas activas en ventana:{' '}
                <span className="font-medium text-slate-200">
                  {activeAlertsCount ?? '—'}
                </span>
              </p>
            </div>
          )}
        </Card>

        <Card title="Puertas y bitácora" subtitle="GET /api/v1/visits · /review-tasks">
          {visitsQuery.isPending || reviewTasksQuery.isPending ? (
            <LoadingState label="Consultando bitácora..." rows={2} />
          ) : visitsQuery.isError ? (
            <ErrorState error={visitsQuery.error} onRetry={() => void visitsQuery.refetch()} />
          ) : (
            <div className="space-y-2">
              <p className="text-2xl font-bold text-slate-100">
                {visitsQuery.data.totalElements} visitas
              </p>
              <p className="text-xs text-slate-400">
                Pendientes de revisión manual:{' '}
                <span className="font-semibold text-amber-300">
                  {reviewTasksQuery.data ? reviewTasksQuery.data.length : '—'}
                </span>
              </p>
              <p className="text-xs text-slate-400">
                Puertas activas:{' '}
                <span className="font-medium text-slate-200">
                  {gatesQuery.data
                    ? gatesQuery.data.filter((g) => g.active).length
                    : '—'}
                </span>
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* Congestion + Gates */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="Pronóstico de congestión en puerta"
          subtitle={
            activeGate
              ? `${activeGate.name} (${activeGate.code}) · horizonte 15 min`
              : 'GET /api/v1/congestion/forecast'
          }
        >
          {gatesQuery.isPending || (Boolean(activeGate) && congestionQuery.isPending) ? (
            <LoadingState label="Calculando pronóstico..." rows={3} />
          ) : gatesQuery.isError ? (
            <ErrorState error={gatesQuery.error} onRetry={() => void gatesQuery.refetch()} />
          ) : !activeGate ? (
            <EmptyState
              title="Sin puertas configuradas"
              description="No hay puertas registradas en /api/v1/gates para consultar el pronóstico."
            />
          ) : congestionQuery.isError ? (
            <ErrorState
              error={congestionQuery.error}
              onRetry={() => void congestionQuery.refetch()}
            />
          ) : congestionQuery.data ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-border bg-surface-muted/50 p-3">
                <div>
                  <p className="text-xs text-slate-400">Espera estimada</p>
                  <p className="text-xl font-bold text-slate-100">
                    {congestionQuery.data.expectedWaitMin.toFixed(1)} min
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Intervalo p10–p90: {congestionQuery.data.p10.toFixed(1)}–
                    {congestionQuery.data.p90.toFixed(1)} min · Cola:{' '}
                    {congestionQuery.data.queueLength.toFixed(1)} cam.
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5">
                  <Badge tone={RISK_TONE[congestionQuery.data.riskLevel] ?? 'neutral'}>
                    Riesgo {congestionQuery.data.riskLevel}
                  </Badge>
                  <span className="text-[11px] text-slate-400">
                    Modelo {congestionQuery.data.model} · Confianza{' '}
                    {congestionQuery.data.confidence}
                  </span>
                </div>
              </div>

              {congestionQuery.data.drivers.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-300">Factores principales</p>
                  <ul className="mt-1.5 list-inside list-disc space-y-1 text-xs text-slate-400">
                    {congestionQuery.data.drivers.map((driver, idx) => (
                      <li key={idx}>{driver}</li>
                    ))}
                  </ul>
                </div>
              )}

              {congestionQuery.data.recommendations.length > 0 && (
                <div>
                  <p className="text-xs font-medium text-slate-300">Recomendaciones</p>
                  <ul className="mt-1.5 space-y-1 text-xs text-blue-300">
                    {congestionQuery.data.recommendations.map((rec, idx) => (
                      <li key={idx}>• {rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : null}
        </Card>

        <Card
          title="Estado de la flota y puertas"
          subtitle="Datos reales de /api/v1/gates y /api/v1/fleet/vehicles"
        >
          {gatesQuery.isPending || vehiclesQuery.isPending ? (
            <LoadingState label="Cargando puertas y vehículos..." rows={4} />
          ) : (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Puertas
                </h3>
                {gatesQuery.isError ? (
                  <div className="mt-2">
                    <ErrorState
                      error={gatesQuery.error}
                      onRetry={() => void gatesQuery.refetch()}
                    />
                  </div>
                ) : (gatesQuery.data ?? []).length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">Sin puertas registradas.</p>
                ) : (
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(gatesQuery.data ?? []).map((gate) => (
                      <div
                        key={gate.id}
                        className="flex items-center justify-between rounded-lg border border-surface-border bg-surface-muted/40 px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-medium text-slate-200">
                            {gate.code} · {gate.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            Tipo {gate.kind} · {gate.lanes} carriles
                          </p>
                        </div>
                        <Badge tone={gate.active ? 'ok' : 'neutral'}>
                          {gate.active ? 'Activa' : 'Inactiva'}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Vehículos en patio ({vehicles.length})
                </h3>
                {vehiclesQuery.isError ? (
                  <div className="mt-2">
                    <ErrorState
                      error={vehiclesQuery.error}
                      onRetry={() => void vehiclesQuery.refetch()}
                    />
                  </div>
                ) : vehicles.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-400">Sin vehículos registrados.</p>
                ) : (
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {vehicles.slice(0, 8).map((vehicle) => (
                      <div
                        key={vehicle.id}
                        className="rounded-lg border border-surface-border bg-surface-muted/40 p-2 text-xs"
                      >
                        <p className="font-mono font-semibold text-slate-100">{vehicle.code}</p>
                        <p className="text-[11px] text-slate-400">
                          {VEHICLE_STATUS_LABELS[vehicle.status] ?? vehicle.status}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Recent containers & visits */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card
          title="Primeros contenedores en catálogo"
          subtitle="Muestra directa de GET /api/v1/containers"
          action={
            <Link
              to="/containers"
              className="text-xs font-medium text-blue-400 hover:text-blue-300"
            >
              Ver todos →
            </Link>
          }
        >
          {containersQuery.isPending ? (
            <LoadingState label="Cargando muestra de contenedores..." rows={4} />
          ) : containersQuery.isError ? (
            <ErrorState
              error={containersQuery.error}
              onRetry={() => void containersQuery.refetch()}
            />
          ) : containersQuery.data.content.length === 0 ? (
            <EmptyState
              title="Sin contenedores registrados"
              description="La consulta al backend no devolvió contenedores."
            />
          ) : (
            <div className="divide-y divide-surface-border">
              {containersQuery.data.content.map((container) => {
                const statusMeta = CONTAINER_STATUS_META[container.status] ?? {
                  label: container.status,
                  tone: 'neutral' as const,
                };
                return (
                  <div
                    key={container.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <Link
                        to={`/containers/${encodeURIComponent(container.code)}`}
                        className="font-mono text-sm font-semibold text-blue-400 hover:text-blue-300"
                      >
                        {container.code}
                      </Link>
                      <p className="text-[11px] text-slate-400">
                        {container.sizeFt}&apos; ·{' '}
                        {CONTAINER_TYPE_LABELS[container.containerType] ??
                          container.containerType}{' '}
                        · {formatSlotCode(container.slot)}
                      </p>
                    </div>
                    <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card
          title="Últimas visitas en bitácora"
          subtitle="Muestra directa de GET /api/v1/visits"
        >
          {visitsQuery.isPending ? (
            <LoadingState label="Cargando visitas recientes..." rows={4} />
          ) : visitsQuery.isError ? (
            <ErrorState error={visitsQuery.error} onRetry={() => void visitsQuery.refetch()} />
          ) : visitsQuery.data.content.length === 0 ? (
            <EmptyState
              title="Sin visitas registradas"
              description="Aún no hay movimientos registrados en la bitácora digital."
            />
          ) : (
            <div className="divide-y divide-surface-border">
              {visitsQuery.data.content.map((visit) => (
                <div
                  key={visit.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-200">
                      {visit.containerCode ?? 'Sin contenedor'} ·{' '}
                      <span className="font-mono text-slate-300">
                        {visit.plate ?? 'Sin matrícula'}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {visit.direction === 'IN' ? 'Ingreso' : 'Salida'} ·{' '}
                      {formatDateTimeCR(visit.enteredAt)}
                    </p>
                  </div>
                  <Badge tone={visit.result === 'RECHAZADO' ? 'danger' : 'info'}>
                    {VISIT_STATE_LABELS[visit.state] ?? visit.state}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
