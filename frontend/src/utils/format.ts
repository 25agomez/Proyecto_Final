import type { SlotResponse, VisitState } from '@/types/api';

const CR_TIMEZONE = 'America/Costa_Rica';

const dateTimeFormatter = new Intl.DateTimeFormat('es-CR', {
  timeZone: CR_TIMEZONE,
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const shortTimeFormatter = new Intl.DateTimeFormat('es-CR', {
  timeZone: CR_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

export function formatDateTimeCR(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return dateTimeFormatter.format(date);
}

export function formatTimeCR(iso: string | null | undefined): string {
  if (!iso) {
    return '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return shortTimeFormatter.format(date);
}

export function formatWeightKg(weightKg: number | null | undefined): string {
  if (weightKg === null || weightKg === undefined) {
    return '—';
  }
  return `${new Intl.NumberFormat('es-CR', { maximumFractionDigits: 0 }).format(weightKg)} kg`;
}

export function formatSlotCode(slot: SlotResponse | null | undefined): string {
  if (!slot) {
    return 'Sin ubicación asignada';
  }
  const block = slot.blockCode ?? '?';
  const bay = String(slot.bay).padStart(2, '0');
  return `Bloque ${block} · B${bay}-F${slot.row}-N${slot.tier}`;
}

export const CONTAINER_STATUS_META: Record<
  string,
  { label: string; tone: 'ok' | 'info' | 'warn' | 'danger' | 'neutral' }
> = {
  IN_YARD: { label: 'En patio', tone: 'ok' },
  IN_TRANSIT: { label: 'En tránsito', tone: 'info' },
  RESERVED: { label: 'Reservado', tone: 'warn' },
  GATE_HOLD: { label: 'Retenido en puerta', tone: 'danger' },
  OUT: { label: 'Salió del patio', tone: 'neutral' },
  UNKNOWN: { label: 'Desconocido', tone: 'neutral' },
};

export const CONTAINER_TYPE_LABELS: Record<string, string> = {
  dry: 'Seco',
  reefer: 'Refrigerado',
  hazmat: 'Material peligroso',
};

export const ROLE_LABELS: Record<string, string> = {
  OPERADOR_PUERTA: 'Operador de puerta',
  SUPERVISOR: 'Supervisor',
  ADMIN: 'Administrador',
  AUDITOR: 'Auditor',
};

export const RISK_TONE: Record<string, 'ok' | 'warn' | 'danger' | 'neutral'> = {
  BAJO: 'ok',
  MEDIO: 'warn',
  ALTO: 'danger',
};

export const TRACE_EVENT_META: Record<
  string,
  { label: string; tone: 'info' | 'ok' | 'warn' | 'neutral' }
> = {
  GATE_EVENT: { label: 'Lectura OCR', tone: 'info' },
  VISIT: { label: 'Bitácora de puerta', tone: 'warn' },
  YARD_POSITION: { label: 'Posición en patio', tone: 'ok' },
  WORK_ORDER: { label: 'Orden de movimiento', tone: 'neutral' },
};

export const VEHICLE_STATUS_LABELS: Record<string, string> = {
  LIBRE: 'Libre',
  EN_MOVIMIENTO: 'En movimiento',
  CARGANDO: 'Cargando',
  DESCARGANDO: 'Descargando',
  AVERIA: 'Avería',
};

export const VISIT_STATE_LABELS: Record<string, string> = {
  ENTRADA_PUERTA: 'Entrada en puerta',
  VALIDADO: 'Validado',
  ASIGNADO: 'Asignado',
  EN_PROCESO: 'En proceso',
  SALIDA_PUERTA: 'Salida de puerta',
  CANCELADO: 'Cancelado',
};

export const VISIT_RESULT_META: Record<
  string,
  { label: string; tone: 'ok' | 'info' | 'warn' | 'danger' | 'neutral' }
> = {
  PENDIENTE: { label: 'Pendiente', tone: 'neutral' },
  AUTO_APROBADO: { label: 'Aprobado', tone: 'ok' },
  REQUIERE_REVISION: { label: 'Requiere revisión', tone: 'warn' },
  RECHAZADO: { label: 'Rechazado', tone: 'danger' },
};

export const REVIEW_STATUS_META: Record<
  string,
  { label: string; tone: 'ok' | 'info' | 'warn' | 'danger' | 'neutral' }
> = {
  PENDIENTE: { label: 'Pendiente', tone: 'warn' },
  APROBADO: { label: 'Aprobado', tone: 'ok' },
  CORREGIDO: { label: 'Corregido', tone: 'info' },
  RECHAZADO: { label: 'Rechazado', tone: 'danger' },
};

export const VISIT_ALLOWED_TRANSITIONS: Record<VisitState, VisitState[]> = {
  ENTRADA_PUERTA: ['VALIDADO', 'CANCELADO'],
  VALIDADO: ['ASIGNADO', 'CANCELADO'],
  ASIGNADO: ['EN_PROCESO', 'CANCELADO'],
  EN_PROCESO: ['SALIDA_PUERTA', 'CANCELADO'],
  SALIDA_PUERTA: [],
  CANCELADO: [],
};

export function formatDurationSeconds(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined) {
    return '—';
  }
  if (seconds < 60) {
    return `${seconds} s`;
  }
  const mins = Math.floor(seconds / 60);
  const rem = seconds % 60;
  return rem === 0 ? `${mins} min` : `${mins} min ${rem} s`;
}

export function hasAnyRole(userRoles: string[], allowedRoles: readonly string[]): boolean {
  return userRoles.some((role) => allowedRoles.includes(role));
}

export interface DecodedJwtClaims {
  sub?: string;
  roles: string[];
  exp?: number;
}

/**
 * Decodes JWT payload claims for UI display (does not verify signature; the backend validates it).
 */
export function decodeJwtClaims(token: string): DecodedJwtClaims {
  const parts = token.split('.');
  const payloadSegment = parts[1];
  if (!payloadSegment) {
    return { roles: [] };
  }
  try {
    const normalized = payloadSegment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const json = atob(padded);
    const parsed = JSON.parse(json) as {
      sub?: unknown;
      roles?: unknown;
      realm_access?: { roles?: unknown };
      exp?: unknown;
    };

    const collectedRoles: string[] = [];
    if (Array.isArray(parsed.roles)) {
      for (const item of parsed.roles) {
        if (typeof item === 'string') {
          collectedRoles.push(item.replace(/^ROLE_/, ''));
        }
      }
    }
    if (parsed.realm_access && Array.isArray(parsed.realm_access.roles)) {
      for (const item of parsed.realm_access.roles) {
        if (typeof item === 'string') {
          collectedRoles.push(item.replace(/^ROLE_/, ''));
        }
      }
    }

    const result: DecodedJwtClaims = {
      roles: Array.from(new Set(collectedRoles)),
    };
    if (typeof parsed.sub === 'string') {
      result.sub = parsed.sub;
    }
    if (typeof parsed.exp === 'number') {
      result.exp = parsed.exp;
    }
    return result;
  } catch {
    return { roles: [] };
  }
}
