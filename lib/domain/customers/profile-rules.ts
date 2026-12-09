// Reglas puras de VARK Customers 2.0. Sin acceso a datos: se comparten entre servidor, UI y pruebas.

export const customerSegments = {
  vencidos: { label: "Con adeudos vencidos", tone: "danger", rule: "Tiene al menos un adeudo con saldo y fecha de vencimiento pasada." },
  saldo: { label: "Con saldo pendiente", tone: "warning", rule: "Tiene saldo por cobrar y ningún adeudo vencido." },
  nuevo: { label: "Cliente nuevo", tone: "info", rule: "Se registró en los últimos 30 días y no tiene saldo pendiente." },
  activo: { label: "Cliente activo", tone: "success", rule: "Sin saldo pendiente y con movimientos comerciales en los últimos 90 días." },
  sin_pendientes: { label: "Sin adeudos pendientes", tone: "neutral", rule: "Sin saldo pendiente ni movimientos comerciales en los últimos 90 días." },
} as const;
export type CustomerSegment = keyof typeof customerSegments;

export const directoryFilters = {
  vencidos: "Con adeudos vencidos",
  saldo: "Con saldo pendiente",
  nuevo: "Clientes nuevos",
  activo: "Clientes activos",
  sin_pendientes: "Sin adeudos pendientes",
} as const;
export type DirectoryFilter = keyof typeof directoryFilters;

export const directorySorts = {
  nombre: "Nombre (A-Z)",
  saldo: "Mayor saldo pendiente",
  actividad: "Actividad más reciente",
} as const;
export type DirectorySort = keyof typeof directorySorts;

export const profileSections = {
  resumen: "Resumen",
  actividad: "Actividad",
  adeudos: "Adeudos",
  acuerdos: "Acuerdos",
  notas: "Notas",
} as const;
export type ProfileSection = keyof typeof profileSections;

export const debtFilters = {
  activos: "Activos",
  vencidos: "Vencidos",
  parciales: "Con abonos",
  liquidados: "Liquidados",
  todos: "Todos",
} as const;
export type DebtFilter = keyof typeof debtFilters;

export const agreementFilters = {
  activos: "Activos",
  vencidos: "Vencidos",
  cumplidos: "Cumplidos",
  todos: "Historial",
} as const;
export type AgreementFilter = keyof typeof agreementFilters;

export const paymentOrigins = {
  manual: { label: "Registrado manualmente", short: "Manual", tone: "neutral" },
  verified: { label: "Confirmado por VARK Verify", short: "Verificado", tone: "success" },
  simulation: { label: "Simulación local", short: "Simulado", tone: "warning" },
} as const;
export type PaymentOrigin = keyof typeof paymentOrigins;

export const requestStates = {
  pending: "Pendiente de pago",
  processing: "En proceso",
  confirmed: "Confirmada",
  failed: "Fallida",
  expired: "Vencida",
  cancelled: "Cancelada",
  review: "En revisión",
} as const;

export type TimelineEvent = {
  occurred_at: string;
  event_key: string;
  kind: "customer_created" | "customer_updated" | "debt_created" | "payment" | "payment_reversal" | "debt_settled"
    | "payment_request" | "agreement_created" | "agreement_rescheduled" | "agreement_cancelled" | "agreement_fulfilled";
  debt_id: string | null;
  agreement_id: string | null;
  request_id: string | null;
  amount: string | null;
  status: string | null;
  origin: string | null;
  concept: string | null;
  detail: string | null;
  actor: string | null;
};

export type CustomerProfile = {
  created_at: string;
  updated_at: string;
  segment: CustomerSegment;
  last_activity: string;
  last_commercial_activity: string | null;
  debts: { total: number; open: number; overdue: number; partial: number; settled: number;
    original: string; paid: string; pending: string; overdue_amount: string; next_due: string | null };
  payments: { manual: string; verified: string; simulated: string; applied: number; reversals: number; last_payment: string | null };
  agreements: { active: number; overdue: number; fulfilled: number; total: number; next_due: string | null };
  requests: { open: number; open_amount: string };
};

export type DirectoryRow = {
  id: string; name: string; contact: string | null; created_at: string; updated_at: string;
  pending_amount: string; overdue_count: number; open_count: number; last_activity: string;
  segment: CustomerSegment; total_count: number;
};

export type CustomerNote = {
  id: string; author_id: string; content: string; created_at: string; updated_at: string;
};

export type NoteFormState = { error?: string; saved?: number; field?: string };

export const noteMaxLength = 1000;

function pick<T extends string>(options: Record<T, unknown>, value: unknown, fallback: T): T;
function pick<T extends string>(options: Record<T, unknown>, value: unknown): T | undefined;
function pick<T extends string>(options: Record<T, unknown>, value: unknown, fallback?: T) {
  return typeof value === "string" && Object.hasOwn(options, value) ? value as T : fallback;
}

export const parseSection = (value: unknown): ProfileSection => pick<ProfileSection>(profileSections, value, "resumen");
export const parseDirectoryFilter = (value: unknown): DirectoryFilter | undefined => pick<DirectoryFilter>(directoryFilters, value);
export const parseDirectorySort = (value: unknown): DirectorySort => pick<DirectorySort>(directorySorts, value, "nombre");
export const parseDebtFilter = (value: unknown): DebtFilter => pick<DebtFilter>(debtFilters, value, "activos");
export const parseAgreementFilter = (value: unknown): AgreementFilter => pick<AgreementFilter>(agreementFilters, value, "activos");

// El cursor conserva el texto exacto de PostgreSQL (microsegundos) para no saltar ni repetir eventos.
export function parseTimelineCursor(at: unknown, key: unknown) {
  if (typeof at !== "string" || typeof key !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?([+-]\d{2}:\d{2}|Z)$/.test(at)) return null;
  if (!Number.isFinite(Date.parse(at))) return null;
  if (!/^[a-z-]{4,20}:[0-9a-f-]{36}$/.test(key)) return null;
  return { at, key };
}

export function normalizeNote(value: unknown) {
  if (typeof value !== "string") return { content: "", error: "Escribe la nota." };
  const content = value.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!content) return { content, error: "Escribe la nota." };
  if ([...content].length > noteMaxLength) return { content, error: `Usa hasta ${noteMaxLength} caracteres.` };
  return { content };
}

export function canManageNote(role: string, authorId: string, userId: string) {
  return role === "owner" || role === "admin" || authorId === userId;
}

export function timelineLabel(event: Pick<TimelineEvent, "kind" | "status" | "origin">) {
  switch (event.kind) {
    case "customer_created": return "Cliente registrado";
    case "customer_updated": return "Ficha actualizada";
    case "debt_created": return event.origin === "checkout" ? "Adeudo registrado desde Cobros (fiado)" : "Adeudo registrado";
    case "payment": return event.status === "reversed" ? "Abono revertido" : "Abono registrado";
    case "payment_reversal": return "Reversión de abono";
    case "debt_settled": return "Adeudo liquidado";
    case "payment_request": return "Solicitud de cobro CoDi";
    case "agreement_created": return "Acuerdo de pago creado";
    case "agreement_rescheduled": return "Acuerdo reprogramado";
    case "agreement_cancelled": return "Acuerdo cancelado";
    case "agreement_fulfilled": return "Acuerdo cumplido";
  }
}

export function timelineSource(event: Pick<TimelineEvent, "kind" | "origin">) {
  if (event.kind === "payment" || event.kind === "payment_reversal") {
    return event.origin && Object.hasOwn(paymentOrigins, event.origin) ? paymentOrigins[event.origin as PaymentOrigin].label : "Registro manual";
  }
  if (event.kind === "payment_request") return event.origin === "codi" ? "CoDi con Pey" : "Simulación local";
  if (event.kind === "debt_created") return event.origin === "checkout" ? "Punto de cobro" : "Registro del comercio";
  if (event.kind === "debt_settled") return "Saldo cubierto con abonos";
  if (event.kind.startsWith("agreement_")) return event.origin === "promise" ? "VARK Acuerdos · promesa" : "VARK Acuerdos · plan";
  return "Directorio de clientes";
}

// Etiqueta de estado legible. Una solicitud nunca se presenta como dinero recibido.
export function timelineStatus(event: Pick<TimelineEvent, "kind" | "status"> & { origin?: string | null }) {
  if (event.kind === "payment_request") return event.status && Object.hasOwn(requestStates, event.status)
    ? requestStates[event.status as keyof typeof requestStates] : "Sin estado";
  if (event.kind === "payment") return event.status === "reversed" ? "Revertido" : event.origin === "simulation" ? "Simulación, no es dinero real" : "Aplicado al saldo";
  if (event.kind === "payment_reversal") return "Aplicada";
  if (event.kind === "debt_created" || event.kind === "debt_settled") {
    return ({ pendiente: "Pendiente", parcial: "Con abonos", vencido: "Vencido", pagado: "Liquidado" } as Record<string, string>)[event.status ?? ""] ?? "Sin estado";
  }
  if (event.kind.startsWith("agreement_")) {
    return ({ open: "Activo", fulfilled: "Cumplido", cancelled: "Cancelado", rescheduled: "Reprogramado" } as Record<string, string>)[event.status ?? ""] ?? "Sin estado";
  }
  return "Registrado";
}
