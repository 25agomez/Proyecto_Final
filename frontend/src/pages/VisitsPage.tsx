import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ApiError, exportVisitsCsv, fetchVisitsFiltered } from '@/api/client';
import { SearchIcon } from '@/components/ui/Icons';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/ui/Primitives';
import {
  formatDateTimeCR,
  formatDurationSeconds,
  VISIT_RESULT_META,
  VISIT_STATE_LABELS,
} from '@/utils/format';

const STATE_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'ENTRADA_PUERTA', label: 'Entrada en puerta' },
  { value: 'VALIDADO', label: 'Validado' },
  { value: 'ASIGNADO', label: 'Asignado' },
  { value: 'EN_PROCESO', label: 'En proceso' },
  { value: 'SALIDA_PUERTA', label: 'Salida de puerta' },
  { value: 'CANCELADO', label: 'Cancelado' },
] as const;

const RESULT_OPTIONS = [
  { value: '', label: 'Todos los resultados' },
  { value: 'PENDIENTE', label: 'Pendiente' },
  { value: 'AUTO_APROBADO', label: 'Aprobado' },
  { value: 'REQUIERE_REVISION', label: 'Requiere revisión' },
  { value: 'RECHAZADO', label: 'Rechazado' },
] as const;

export function VisitsPage() {
  const [plateInput, setPlateInput] = useState('');
  const [containerInput, setContainerInput] = useState('');
  const [stateInput, setStateInput] = useState('');
  const [resultInput, setResultInput] = useState('');
  const [appliedFilters, setAppliedFilters] = useState({
    plate: '',
    containerCode: '',
    state: '',
    result: '',
  });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const visitsQuery = useQuery({
    queryKey: ['visits', appliedFilters, page, pageSize],
    queryFn: ({ signal }) =>
      fetchVisitsFiltered(
        {
          plate: appliedFilters.plate || undefined,
          containerCode: appliedFilters.containerCode || undefined,
          state: appliedFilters.state || undefined,
          result: appliedFilters.result || undefined,
          page,
          size: pageSize,
        },
        signal,
      ),
  });

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(0);
    setAppliedFilters({
      plate: plateInput.trim().toUpperCase(),
      containerCode: containerInput.trim().toUpperCase(),
      state: stateInput,
      result: resultInput,
    });
  }

  function handleClear() {
    setPlateInput('');
    setContainerInput('');
    setStateInput('');
    setResultInput('');
    setPage(0);
    setAppliedFilters({ plate: '', containerCode: '', state: '', result: '' });
  }

  async function handleExportCsv() {
    setExportError(null);
    setExportingCsv(true);
    try {
      const blob = await exportVisitsCsv();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'bitacora.csv';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(
        error instanceof ApiError
          ? error.detail
          : 'No se pudo exportar el archivo CSV de la bitácora.',
      );
    } finally {
      setExportingCsv(false);
    }
  }

  const hasActiveFilters = Boolean(
    appliedFilters.plate ||
      appliedFilters.containerCode ||
      appliedFilters.state ||
      appliedFilters.result,
  );
  const data = visitsQuery.data;
  const startItem = data && data.totalElements > 0 ? data.page * data.size + 1 : 0;
  const endItem = data ? Math.min((data.page + 1) * data.size, data.totalElements) : 0;

  return (
    <div className="space-y-6">
      <Card
        title="Bitácora digital de entradas y salidas"
        subtitle="Filtrá visitas por matrícula, código BIC, estado operativo o resultado de conciliación."
        action={
          <button
            type="button"
            disabled={exportingCsv}
            onClick={() => void handleExportCsv()}
            className="rounded-lg border border-surface-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
          >
            {exportingCsv ? 'Exportando...' : 'Exportar CSV'}
          </button>
        }
      >
        {exportError && (
          <div role="alert" className="mb-4 rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">
            {exportError}
          </div>
        )}

        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="lg:col-span-3">
            <label htmlFor="visit-plate" className="block text-xs font-medium text-slate-300">
              Matrícula
            </label>
            <div className="relative mt-1">
              <SearchIcon
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="visit-plate"
                type="text"
                value={plateInput}
                onChange={(e) => setPlateInput(e.target.value.toUpperCase())}
                placeholder="Ej. P100002"
                className="w-full rounded-lg border border-surface-border bg-slate-950 py-2 pl-9 pr-3 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="visit-container" className="block text-xs font-medium text-slate-300">
              Código BIC
            </label>
            <input
              id="visit-container"
              type="text"
              value={containerInput}
              onChange={(e) => setContainerInput(e.target.value.toUpperCase())}
              placeholder="Ej. LRGU000001"
              className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="visit-state" className="block text-xs font-medium text-slate-300">
              Estado
            </label>
            <select
              id="visit-state"
              value={stateInput}
              onChange={(e) => setStateInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-sm text-slate-100"
            >
              {STATE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="visit-result" className="block text-xs font-medium text-slate-300">
              Conciliación
            </label>
            <select
              id="visit-result"
              value={resultInput}
              onChange={(e) => setResultInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-sm text-slate-100"
            >
              {RESULT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={
                !hasActiveFilters &&
                !plateInput &&
                !containerInput &&
                !stateInput &&
                !resultInput
              }
              className="rounded-lg border border-surface-border bg-surface-muted px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Limpiar
            </button>
          </div>
        </form>
      </Card>

      <Card
        title="Visitas registradas"
        subtitle={
          data
            ? `Mostrando ${startItem}–${endItem} de ${data.totalElements} visitas`
            : 'GET /api/v1/visits'
        }
        action={
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <label htmlFor="visits-page-size">Por página:</label>
            <select
              id="visits-page-size"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(0);
              }}
              className="rounded-md border border-surface-border bg-slate-950 px-2 py-1 text-xs text-slate-100"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </div>
        }
      >
        {visitsQuery.isPending ? (
          <LoadingState label="Cargando visitas de la bitácora..." rows={6} />
        ) : visitsQuery.isError ? (
          <ErrorState
            error={visitsQuery.error}
            fallbackTitle="No se pudo cargar la bitácora"
            onRetry={() => void visitsQuery.refetch()}
          />
        ) : !data || data.content.length === 0 ? (
          <EmptyState
            title="Sin visitas registradas"
            description={
              hasActiveFilters
                ? 'No hay visitas que coincidan con los filtros seleccionados.'
                : 'Aún no hay visitas registradas en la bitácora digital.'
            }
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-lg border border-surface-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Limpiar filtros
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-surface-border text-xs uppercase tracking-wide text-slate-400">
                    <th className="py-3 pr-4 font-medium">Matrícula / Contenedor</th>
                    <th className="px-3 py-3 font-medium">Dirección</th>
                    <th className="px-3 py-3 font-medium">Estado</th>
                    <th className="px-3 py-3 font-medium">Conciliación</th>
                    <th className="px-3 py-3 font-medium">Ingreso (CR)</th>
                    <th className="px-3 py-3 font-medium">Espera / Patio</th>
                    <th className="py-3 pl-3 text-right font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border/70">
                  {data.content.map((visit) => {
                    const resultMeta = VISIT_RESULT_META[visit.result] ?? {
                      label: visit.result,
                      tone: 'neutral' as const,
                    };
                    return (
                      <tr key={visit.id} className="hover:bg-surface-muted/40">
                        <td className="py-3 pr-4">
                          <Link
                            to={`/visits/${encodeURIComponent(visit.id)}`}
                            className="font-mono font-semibold text-blue-400 hover:underline"
                          >
                            {visit.plate ?? 'Sin matrícula'}
                          </Link>
                          <p className="font-mono text-xs text-slate-400">
                            {visit.containerCode ?? 'Sin contenedor'}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-200">
                          {visit.direction === 'IN' ? 'Ingreso' : 'Salida'}
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone="info">
                            {VISIT_STATE_LABELS[visit.state] ?? visit.state}
                          </Badge>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={resultMeta.tone}>{resultMeta.label}</Badge>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {formatDateTimeCR(visit.enteredAt)}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {formatDurationSeconds(visit.waitSeconds)} /{' '}
                          {formatDurationSeconds(visit.yardSeconds)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <Link
                            to={`/visits/${encodeURIComponent(visit.id)}`}
                            className="inline-flex items-center rounded-md border border-surface-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-blue-500/50 hover:text-blue-200"
                          >
                            Ver detalle
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 md:hidden">
              {data.content.map((visit) => {
                const resultMeta = VISIT_RESULT_META[visit.result] ?? {
                  label: visit.result,
                  tone: 'neutral' as const,
                };
                return (
                  <article
                    key={visit.id}
                    className="rounded-lg border border-surface-border bg-surface-muted/40 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/visits/${encodeURIComponent(visit.id)}`}
                          className="font-mono text-sm font-semibold text-blue-400"
                        >
                          {visit.plate ?? 'Sin matrícula'}
                        </Link>
                        <p className="font-mono text-xs text-slate-400">
                          {visit.containerCode ?? 'Sin contenedor'} ·{' '}
                          {visit.direction === 'IN' ? 'Ingreso' : 'Salida'}
                        </p>
                      </div>
                      <Badge tone={resultMeta.tone}>{resultMeta.label}</Badge>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-300">
                      <span>{VISIT_STATE_LABELS[visit.state] ?? visit.state}</span>
                      <Link
                        to={`/visits/${encodeURIComponent(visit.id)}`}
                        className="font-medium text-blue-400"
                      >
                        Ver detalle →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-4 text-xs text-slate-400">
              <span>
                Página {data.page + 1} de {Math.max(data.totalPages, 1)}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={data.page <= 0}
                  onClick={() => setPage((current) => Math.max(0, current - 1))}
                  className="rounded-lg border border-surface-border bg-surface-muted px-3 py-1.5 font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  disabled={data.page + 1 >= data.totalPages}
                  onClick={() => setPage((current) => current + 1)}
                  className="rounded-lg border border-surface-border bg-surface-muted px-3 py-1.5 font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
