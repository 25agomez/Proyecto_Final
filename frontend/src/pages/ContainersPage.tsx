import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { fetchContainers } from '@/api/client';
import { SearchIcon } from '@/components/ui/Icons';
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
} from '@/utils/format';

const STATUS_OPTIONS = [
  { value: '', label: 'Todos los estados' },
  { value: 'IN_YARD', label: 'En patio' },
  { value: 'IN_TRANSIT', label: 'En tránsito' },
  { value: 'RESERVED', label: 'Reservado' },
  { value: 'GATE_HOLD', label: 'Retenido en puerta' },
  { value: 'OUT', label: 'Salió del patio' },
  { value: 'UNKNOWN', label: 'Desconocido' },
] as const;

export function ContainersPage() {
  const [codeInput, setCodeInput] = useState('');
  const [clientInput, setClientInput] = useState('');
  const [statusInput, setStatusInput] = useState('');

  const [appliedFilters, setAppliedFilters] = useState({
    code: '',
    clientCode: '',
    status: '',
  });
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const containersQuery = useQuery({
    queryKey: ['containers', appliedFilters, page, pageSize],
    queryFn: ({ signal }) =>
      fetchContainers(
        {
          code: appliedFilters.code || undefined,
          clientCode: appliedFilters.clientCode || undefined,
          status: appliedFilters.status || undefined,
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
      code: codeInput.trim().toUpperCase(),
      clientCode: clientInput.trim(),
      status: statusInput,
    });
  }

  function handleClearFilters() {
    setCodeInput('');
    setClientInput('');
    setStatusInput('');
    setPage(0);
    setAppliedFilters({ code: '', clientCode: '', status: '' });
  }

  const hasActiveFilters = Boolean(
    appliedFilters.code || appliedFilters.clientCode || appliedFilters.status,
  );
  const data = containersQuery.data;
  const startItem = data && data.totalElements > 0 ? data.page * data.size + 1 : 0;
  const endItem = data ? Math.min((data.page + 1) * data.size, data.totalElements) : 0;

  return (
    <div className="space-y-6">
      <Card
        title="Buscar contenedores"
        subtitle="Filtrá por código BIC parcial o completo, estado operativo o código de cliente."
      >
        <form
          onSubmit={handleSearchSubmit}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
        >
          <div className="lg:col-span-4">
            <label htmlFor="search-bic" className="block text-xs font-medium text-slate-300">
              Código BIC
            </label>
            <div className="relative mt-1">
              <SearchIcon
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="search-bic"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder="Ej. LRGU000001 o CSQU3054383"
                className="w-full rounded-lg border border-surface-border bg-slate-950 py-2 pl-9 pr-3 font-mono text-sm text-slate-100 placeholder:font-sans placeholder:text-slate-500"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="filter-status" className="block text-xs font-medium text-slate-300">
              Estado
            </label>
            <select
              id="filter-status"
              value={statusInput}
              onChange={(e) => setStatusInput(e.target.value)}
              className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-sm text-slate-100"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="filter-client" className="block text-xs font-medium text-slate-300">
              Cliente
            </label>
            <input
              id="filter-client"
              type="text"
              value={clientInput}
              onChange={(e) => setClientInput(e.target.value)}
              placeholder="Ej. CLI-1"
              className="mt-1 w-full rounded-lg border border-surface-border bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500"
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={handleClearFilters}
              disabled={!hasActiveFilters && !codeInput && !clientInput && !statusInput}
              className="rounded-lg border border-surface-border bg-surface-muted px-3 py-2 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Limpiar
            </button>
          </div>
        </form>
      </Card>

      <Card
        title="Listado de contenedores"
        subtitle={
          data
            ? `Mostrando ${startItem}–${endItem} de ${data.totalElements} contenedores`
            : 'Resultados desde GET /api/v1/containers'
        }
        action={
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <label htmlFor="page-size">Por página:</label>
            <select
              id="page-size"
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
        {containersQuery.isPending ? (
          <LoadingState label="Cargando contenedores del patio..." rows={6} />
        ) : containersQuery.isError ? (
          <ErrorState
            error={containersQuery.error}
            fallbackTitle="No se pudo cargar el listado de contenedores"
            onRetry={() => void containersQuery.refetch()}
          />
        ) : !data || data.content.length === 0 ? (
          <EmptyState
            title="Sin resultados"
            description={
              hasActiveFilters
                ? 'No se encontraron contenedores que coincidan con la búsqueda actual.'
                : 'No hay contenedores registrados en el sistema.'
            }
            action={
              hasActiveFilters ? (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="rounded-lg border border-surface-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
                >
                  Limpiar filtros
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="space-y-4">
            {/* Desktop / tablet table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-surface-border text-xs uppercase tracking-wide text-slate-400">
                    <th className="py-3 pr-4 font-medium">Código BIC</th>
                    <th className="px-3 py-3 font-medium">Tipo / Tamaño</th>
                    <th className="px-3 py-3 font-medium">Estado</th>
                    <th className="px-3 py-3 font-medium">Cliente</th>
                    <th className="px-3 py-3 font-medium">Ubicación en patio</th>
                    <th className="px-3 py-3 font-medium">Peso</th>
                    <th className="px-3 py-3 font-medium">ETD (CR)</th>
                    <th className="py-3 pl-3 text-right font-medium">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-border/70">
                  {data.content.map((container) => {
                    const statusMeta = CONTAINER_STATUS_META[container.status] ?? {
                      label: container.status,
                      tone: 'neutral' as const,
                    };
                    return (
                      <tr key={container.id} className="hover:bg-surface-muted/40">
                        <td className="py-3 pr-4 font-mono font-semibold text-blue-400">
                          <Link
                            to={`/containers/${encodeURIComponent(container.code)}`}
                            className="hover:underline"
                          >
                            {container.code}
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-200">
                          <span>
                            {container.sizeFt}&apos; ·{' '}
                            {CONTAINER_TYPE_LABELS[container.containerType] ??
                              container.containerType}
                          </span>
                          {container.requiresPower && (
                            <span className="ml-1.5 rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                              Toma eléctrica
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {container.clientCode ?? '—'}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {formatSlotCode(container.slot)}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {formatWeightKg(container.weightKg)}
                        </td>
                        <td className="px-3 py-3 text-xs text-slate-300">
                          {formatDateTimeCR(container.etd)}
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <Link
                            to={`/containers/${encodeURIComponent(container.code)}`}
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

            {/* Mobile cards */}
            <div className="space-y-3 md:hidden">
              {data.content.map((container) => {
                const statusMeta = CONTAINER_STATUS_META[container.status] ?? {
                  label: container.status,
                  tone: 'neutral' as const,
                };
                return (
                  <article
                    key={container.id}
                    className="rounded-lg border border-surface-border bg-surface-muted/40 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/containers/${encodeURIComponent(container.code)}`}
                          className="font-mono text-sm font-semibold text-blue-400"
                        >
                          {container.code}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {container.sizeFt}&apos; ·{' '}
                          {CONTAINER_TYPE_LABELS[container.containerType] ??
                            container.containerType}
                          {container.clientCode ? ` · ${container.clientCode}` : ''}
                        </p>
                      </div>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-slate-300">
                      Ubicación: {formatSlotCode(container.slot)}
                    </p>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                      <span>ETD: {formatDateTimeCR(container.etd)}</span>
                      <Link
                        to={`/containers/${encodeURIComponent(container.code)}`}
                        className="font-medium text-blue-400"
                      >
                        Ver detalle →
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination */}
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
