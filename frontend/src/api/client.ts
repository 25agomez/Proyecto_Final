import type {
  CongestionForecastResponse,
  ContainerResponse,
  ContainerTraceResponse,
  FleetKpisResponse,
  GateResponse,
  PageResponse,
  ProblemDetail,
  ReviewTaskResponse,
  TokenResponse,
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
  return apiFetch<PageResponse<VisitResponse>>(`/visits?page=${page}&size=${size}`, { signal });
}

export function fetchPendingReviewTasks(signal?: AbortSignal): Promise<ReviewTaskResponse[]> {
  return apiFetch<ReviewTaskResponse[]>('/review-tasks?status=PENDIENTE', { signal });
}
