import type {
  CongestionForecastResponse,
  ContainerResponse,
  ContainerTraceResponse,
  FleetKpisResponse,
  GateResponse,
  PageResponse,
  ProblemDetail,
  ResolveReviewRequest,
  ReviewTaskResponse,
  SlotResponse,
  TokenResponse,
  TransitionVisitRequest,
  VehicleResponse,
  VisitResponse,
  YardMetricsResponse,
} from '@/types/api';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '/api/v1').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string;
  readonly fieldErrors: Record<string, string> | undefined;

  constructor(
    status: number,
    title: string,
    detail: string,
    fieldErrors?: Record<string, string> | undefined,
  ) {
    super(detail);
    this.name = 'ApiError';
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.fieldErrors = fieldErrors;
  }
}

let tokenGetter: () => string | null = () => null;
let unauthorizedHandler: () => void = () => undefined;

export function configureApiAuth(
  getToken: () => string | null,
  onUnauthorized: () => void,
): void {
  tokenGetter = getToken;
  unauthorizedHandler = onUnauthorized;
}

function defaultTitleForStatus(status: number): string {
  switch (status) {
    case 400:
      return 'Solicitud inválida';
    case 401:
      return 'Sesión no autorizada';
    case 403:
      return 'Acceso denegado';
    case 404:
      return 'Recurso no encontrado';
    case 409:
      return 'Conflicto de estado';
    case 422:
      return 'Regla de negocio violada';
    default:
      return status >= 500 ? 'Error del servidor' : 'Error de comunicación';
  }
}

function defaultDetailForStatus(status: number): string {
  switch (status) {
    case 401:
      return 'Tu sesión expiró o las credenciales no son válidas. Iniciá sesión nuevamente.';
    case 403:
      return 'Tu rol actual no tiene permisos para consultar esta información.';
    case 404:
      return 'El recurso solicitado no existe en el sistema.';
    default:
      return `El servidor respondió con código HTTP ${status}.`;
  }
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  const status = response.status;
  let problem: ProblemDetail | null = null;

  try {
    const contentType = response.headers.get('content-type') ?? '';
    if (contentType.includes('json')) {
      problem = (await response.json()) as ProblemDetail;
    }
  } catch {
    problem = null;
  }

  const title = problem?.title ?? defaultTitleForStatus(status);
  const detail = problem?.detail ?? defaultDetailForStatus(status);
  return new ApiError(status, title, detail, problem?.errors);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  headers?: Record<string, string>;
  body?: BodyInit;
  signal?: AbortSignal | undefined;
  skipAuth?: boolean;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const headers: Record<string, string> = {
    Accept: 'application/json, application/problem+json',
    ...options.headers,
  };

  if (!options.skipAuth) {
    const token = tokenGetter();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response: Response;
  try {
    const init: RequestInit = {
      method: options.method ?? 'GET',
      headers,
    };
    if (options.body !== undefined) {
      init.body = options.body;
    }
    if (options.signal !== undefined) {
      init.signal = options.signal;
    }
    response = await fetch(url, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiError(
      0,
      'Sin conexión con el backend',
      'No fue posible comunicarse con el servidor de LogisticaPortuaria CR. Verificá que el backend esté en ejecución.',
    );
  }

  if (!response.ok) {
    const apiError = await parseErrorResponse(response);
    if (response.status === 401 && !options.skipAuth) {
      unauthorizedHandler();
    }
    throw apiError;
  }

  return (await response.json()) as T;
}

export async function loginWithCredentials(
  username: string,
  password: string,
): Promise<TokenResponse> {
  const params = new URLSearchParams();
  params.set('username', username.trim());
  params.set('password', password);

  return apiFetch<TokenResponse>('/auth/token', {
    method: 'POST',
    skipAuth: true,
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });
}

export interface ListContainersParams {
  code?: string | undefined;
  status?: string | undefined;
  clientCode?: string | undefined;
  page?: number | undefined;
  size?: number | undefined;
}

export function fetchContainers(
  params: ListContainersParams,
  signal?: AbortSignal,
): Promise<PageResponse<ContainerResponse>> {
  const query = new URLSearchParams();
  if (params.code && params.code.trim().length > 0) {
    query.set('code', params.code.trim().toUpperCase());
  }
  if (params.status && params.status.trim().length > 0) {
    query.set('status', params.status.trim());
  }
  if (params.clientCode && params.clientCode.trim().length > 0) {
    query.set('clientCode', params.clientCode.trim());
  }
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));

  return apiFetch<PageResponse<ContainerResponse>>(`/containers?${query.toString()}`, { signal });
}

export function fetchContainerByCode(
  code: string,
  signal?: AbortSignal,
): Promise<ContainerResponse> {
  const normalized = encodeURIComponent(code.trim().toUpperCase());
  return apiFetch<ContainerResponse>(`/containers/${normalized}`, { signal });
}

export function fetchContainerTrace(
  code: string,
  signal?: AbortSignal,
): Promise<ContainerTraceResponse> {
  const normalized = encodeURIComponent(code.trim().toUpperCase());
  return apiFetch<ContainerTraceResponse>(`/containers/${normalized}/trace`, { signal });
}

export function fetchYardMetrics(signal?: AbortSignal): Promise<YardMetricsResponse> {
  return apiFetch<YardMetricsResponse>('/optimizer/metrics', { signal });
}

export function fetchGates(signal?: AbortSignal): Promise<GateResponse[]> {
  return apiFetch<GateResponse[]>('/gates', { signal });
}

export function fetchCongestionForecast(
  gateId: string,
  horizon = 15,
  signal?: AbortSignal,
): Promise<CongestionForecastResponse> {
  const query = new URLSearchParams({ gateId, horizon: String(horizon) });
  return apiFetch<CongestionForecastResponse>(`/congestion/forecast?${query.toString()}`, {
    signal,
  });
}

export function fetchFleetVehicles(signal?: AbortSignal): Promise<VehicleResponse[]> {
  return apiFetch<VehicleResponse[]>('/fleet/vehicles', { signal });
}

export function fetchFleetKpis(signal?: AbortSignal): Promise<FleetKpisResponse> {
  return apiFetch<FleetKpisResponse>('/fleet/kpis', { signal });
}

export function fetchVisits(
  page = 0,
  size = 5,
  signal?: AbortSignal,
): Promise<PageResponse<VisitResponse>> {
  return fetchVisitsFiltered({ page, size }, signal);
}

export interface ListVisitsParams {
  state?: string | undefined;
  result?: string | undefined;
  plate?: string | undefined;
  containerCode?: string | undefined;
  page?: number | undefined;
  size?: number | undefined;
}

export function fetchVisitsFiltered(
  params: ListVisitsParams,
  signal?: AbortSignal,
): Promise<PageResponse<VisitResponse>> {
  const query = new URLSearchParams();
  if (params.state && params.state.trim().length > 0) {
    query.set('state', params.state.trim());
  }
  if (params.result && params.result.trim().length > 0) {
    query.set('result', params.result.trim());
  }
  if (params.plate && params.plate.trim().length > 0) {
    query.set('plate', params.plate.trim().toUpperCase());
  }
  if (params.containerCode && params.containerCode.trim().length > 0) {
    query.set('containerCode', params.containerCode.trim().toUpperCase());
  }
  query.set('page', String(params.page ?? 0));
  query.set('size', String(params.size ?? 20));
  return apiFetch<PageResponse<VisitResponse>>(`/visits?${query.toString()}`, { signal });
}

export function fetchVisitById(id: string, signal?: AbortSignal): Promise<VisitResponse> {
  return apiFetch<VisitResponse>(`/visits/${encodeURIComponent(id)}`, { signal });
}

export function transitionVisit(
  id: string,
  request: TransitionVisitRequest,
): Promise<VisitResponse> {
  return apiFetch<VisitResponse>(`/visits/${encodeURIComponent(id)}/transitions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
}

async function fetchAuthenticatedBlob(path: string, accept: string): Promise<Blob> {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE_URL}${normalizedPath}`;
  const token = tokenGetter();
  const headers: Record<string, string> = { Accept: accept };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let response: Response;
  try {
    response = await fetch(url, { method: 'GET', headers });
  } catch {
    throw new ApiError(
      0,
      'Sin conexión con el backend',
      'No fue posible descargar el archivo desde el servidor.',
    );
  }
  if (!response.ok) {
    const err = await parseErrorResponse(response);
    if (response.status === 401) {
      unauthorizedHandler();
    }
    throw err;
  }
  return response.blob();
}

export function downloadVisitReceiptPdf(id: string): Promise<Blob> {
  return fetchAuthenticatedBlob(`/visits/${encodeURIComponent(id)}/receipt.pdf`, 'application/pdf');
}

export function exportVisitsCsv(): Promise<Blob> {
  return fetchAuthenticatedBlob('/visits/export.csv', 'text/csv');
}

export function fetchYardSlots(
  params: { yardId?: string | undefined; blockCode?: string | undefined; onlyFree?: boolean | undefined } = {},
  signal?: AbortSignal,
): Promise<SlotResponse[]> {
  const query = new URLSearchParams();
  if (params.yardId) {
    query.set('yardId', params.yardId);
  }
  if (params.blockCode && params.blockCode.trim().length > 0) {
    query.set('blockCode', params.blockCode.trim().toUpperCase());
  }
  if (params.onlyFree !== undefined) {
    query.set('onlyFree', String(params.onlyFree));
  }
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<SlotResponse[]>(`/yard/slots${suffix}`, { signal });
}

export function fetchPendingReviewTasks(signal?: AbortSignal): Promise<ReviewTaskResponse[]> {
  return fetchReviewTasks('PENDIENTE', signal);
}

export function fetchReviewTasks(
  status?: string,
  signal?: AbortSignal,
): Promise<ReviewTaskResponse[]> {
  const query = new URLSearchParams();
  if (status && status.trim().length > 0) {
    query.set('status', status.trim());
  }
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiFetch<ReviewTaskResponse[]>(`/review-tasks${suffix}`, { signal });
}

export function resolveReviewTask(
  id: string,
  request: ResolveReviewRequest,
): Promise<ReviewTaskResponse> {
  return apiFetch<ReviewTaskResponse>(`/review-tasks/${encodeURIComponent(id)}/resolve`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
}
