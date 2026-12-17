/**
 * TypeScript contracts matching the Spring Boot backend DTOs.
 */

export type ContainerStatus =
  | 'IN_TRANSIT'
  | 'IN_YARD'
  | 'RESERVED'
  | 'GATE_HOLD'
  | 'OUT'
  | 'UNKNOWN';

export type ContainerType = 'dry' | 'reefer' | 'hazmat';

export type AppRole = 'OPERADOR_PUERTA' | 'SUPERVISOR' | 'ADMIN' | 'AUDITOR';

export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string>;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface SlotResponse {
  id: string;
  blockCode: string | null;
  bay: number;
  row: number;
  tier: number;
  sizeFt: number;
  slotType: string;
  hasPower: boolean;
  distanceToGateMeters: number | null;
  occupied: boolean;
  containerCode: string | null;
}

export interface ContainerResponse {
  id: string;
  code: string;
  sizeFt: number;
  containerType: ContainerType | string;
  status: ContainerStatus | string;
  weightKg: number | null;
  clientCode: string | null;
  eta: string | null;
  etd: string | null;
  requiresPower: boolean;
  slot: SlotResponse | null;
}

export interface ContainerTraceEntry {
  type: 'GATE_EVENT' | 'VISIT' | 'YARD_POSITION' | 'WORK_ORDER' | string;
  at: string;
  description: string;
  gateCode: string | null;
  vehicleCode: string | null;
  location: string | null;
}

export interface ContainerTraceResponse {
  code: string;
  timeline: ContainerTraceEntry[];
}

export interface YardMetricsResponse {
  yardId: string | null;
  totalSlots: number;
  occupiedSlots: number;
  occupancy: number;
  expectedRestows: number;
  averageDistanceMeters: number;
  generatedAt: string;
}

export interface GateResponse {
  id: string;
  yardId: string;
  code: string;
  name: string;
  kind: string;
  lanes: number;
  active: boolean;
}

export interface CongestionForecastResponse {
  gateId: string;
  gateCode: string;
  horizonMin: number;
  expectedWaitMin: number;
  p10: number;
  p90: number;
  queueLength: number;
  riskLevel: 'BAJO' | 'MEDIO' | 'ALTO' | string;
  confidence: 'BAJA' | 'MEDIA' | 'ALTA' | string;
  model: string;
  arrivalsPerHour: number;
  utilization: number;
  drivers: string[];
  recommendations: string[];
  computedAt: string;
}

export interface VehicleLastState {
  at: string;
  x: number;
  y: number;
  speedKmh: number | null;
  batteryPct: number | null;
}

export interface VehicleResponse {
  id: string;
  code: string;
  vehicleType: string;
  status: string;
  lastState: VehicleLastState | null;
  stale: boolean;
}

export interface FleetKpisResponse {
  yardId: string;
  from: string;
  to: string;
  vehicles: number;
  utilizationPct: number;
  idlePct: number;
  maintenancePct: number;
  distanceKm: number;
  averageCycleMinutes: number | null;
  completedWorkOrders: number;
  alertsByType: Record<string, number>;
}

export type VisitState =
  | 'ENTRADA_PUERTA'
  | 'VALIDADO'
  | 'ASIGNADO'
  | 'EN_PROCESO'
  | 'SALIDA_PUERTA'
  | 'CANCELADO';

export type VisitResult =
  | 'PENDIENTE'
  | 'AUTO_APROBADO'
  | 'REQUIERE_REVISION'
  | 'RECHAZADO';

export interface VisitTimelineEntry {
  stage: VisitState | string;
  at: string;
  actor: string;
  detail: Record<string, unknown> | null;
}

export interface VisitResponse {
  id: string;
  yardId: string;
  gateId: string;
  appointmentId: string | null;
  plate: string | null;
  containerCode: string | null;
  direction: string;
  state: VisitState | string;
  result: VisitResult | string;
  reason: string | null;
  enteredAt: string;
  validatedAt: string | null;
  assignedAt: string | null;
  processingAt: string | null;
  exitedAt: string | null;
  waitSeconds: number | null;
  yardSeconds: number | null;
  serviceSeconds: number | null;
  timeline?: VisitTimelineEntry[];
}

export interface TransitionVisitRequest {
  targetState: VisitState;
  slotId?: string | undefined;
  note?: string | undefined;
}

export type ReviewStatus = 'PENDIENTE' | 'APROBADO' | 'CORREGIDO' | 'RECHAZADO';

export interface ReviewTaskResponse {
  id: string;
  gateEventId: string;
  visitId: string | null;
  kind: 'PLATE' | 'CONTAINER' | string;
  rawText: string | null;
  normalizedText: string | null;
  reason: string | null;
  status: ReviewStatus | string;
  resolvedText: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
}

export interface ResolveReviewRequest {
  resolution: 'APROBADO' | 'CORREGIDO' | 'RECHAZADO';
  correctedText?: string | undefined;
  reason?: string | undefined;
}
