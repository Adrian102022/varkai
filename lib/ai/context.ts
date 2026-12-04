export const assistantSections = [
  "resumen",
  "clientes",
  "adeudos",
  "acuerdos",
  "cobros",
  "configuracion",
  "reportes",
  "notificaciones",
  "preferencias",
  "inteligencia",
] as const;

export type AssistantSection = (typeof assistantSections)[number];

export type AssistantContext = {
  section?: AssistantSection;
};

export type AssistantSuggestion = {
  label: string;
  instruction: string;
  mode: "send" | "prefill";
};

export type AssistantSectionInfo = {
  label: string;
  contextSummary: string;
  welcomeMessage: string;
  unsupportedHint: string;
  suggestions: AssistantSuggestion[];
};

const sectionSet = new Set<string>(assistantSections);

export function resolveAssistantSection(pathname: string): AssistantSection {
  if (pathname === "/app/clientes" || pathname.startsWith("/app/clientes/")) return "clientes";
  if (pathname === "/app/adeudos" || pathname.startsWith("/app/adeudos/")) return "adeudos";
  if (pathname === "/app/acuerdos" || pathname.startsWith("/app/acuerdos/")) return "acuerdos";
  if (pathname === "/app/cobros" || pathname.startsWith("/app/cobros/")) return "cobros";
  if (pathname === "/app/negocio" || pathname.startsWith("/app/negocio/")) return "configuracion";
  if (pathname === "/app/reportes" || pathname.startsWith("/app/reportes/")) return "reportes";
  if (pathname === "/app/notificaciones" || pathname.startsWith("/app/notificaciones/")) return "notificaciones";
  if (pathname === "/app/preferencias" || pathname.startsWith("/app/preferencias/")) return "preferencias";
  if (pathname === "/app/inteligencia" || pathname.startsWith("/app/inteligencia/")) return "inteligencia";
  return "resumen";
}

export function parseAssistantContext(input?: unknown): AssistantContext | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return undefined;
  const rawSection = (input as { section?: unknown }).section;
  if (typeof rawSection !== "string" || !sectionSet.has(rawSection)) return undefined;
  return { section: rawSection as AssistantSection };
}

export const assistantSectionMeta: Record<AssistantSection, AssistantSectionInfo> = {
  resumen: {
    label: "Resumen",
    contextSummary: "Contexto general del negocio: saldos, vencimientos y corte del día.",
    welcomeMessage: "Consulta cómo va tu negocio hoy, revisa adeudos vencidos o prepara un cobro.",
    unsupportedHint: "No pude identificar la operación. Prueba «¿Cuánto me deben en total?», «Corte de hoy» o «¿Cuánto me debe María?».",
    suggestions: [
      { label: "Cuentas por cobrar", instruction: "¿Cuánto me deben en total?", mode: "send" },
      { label: "Corte de hoy", instruction: "Hazme un corte de cómo vamos hoy", mode: "send" },
      { label: "Vencimientos", instruction: "¿Quién tiene adeudos vencidos?", mode: "send" },
      { label: "Actividad", instruction: "Muéstrame la actividad reciente", mode: "send" },
    ],
  },
  clientes: {
    label: "Clientes",
    contextSummary: "Contexto de clientes: busca fichas, consulta saldos o prepara un alta.",
    welcomeMessage: "Desde Clientes puedes buscar una ficha, consultar cuánto debe alguien o registrar un cliente nuevo.",
    unsupportedHint: "No pude identificar la operación. Desde Clientes puedes probar «Busca a María», «¿Cuánto me debe María?» o «Registra un cliente llamado Carlos».",
    suggestions: [
      { label: "Buscar cliente", instruction: "Busca a ", mode: "prefill" },
      { label: "Saldo de cliente", instruction: "¿Cuánto me debe ", mode: "prefill" },
      { label: "Registrar cliente", instruction: "Registra un cliente llamado ", mode: "prefill" },
      { label: "Adeudos vencidos", instruction: "¿Quién tiene adeudos vencidos?", mode: "send" },
    ],
  },
  adeudos: {
    label: "Adeudos",
    contextSummary: "Contexto de adeudos: vencimientos, registros nuevos y abonos manuales.",
    welcomeMessage: "Consulta adeudos vencidos o prepara un adeudo o abono para revisarlo antes de guardar.",
    unsupportedHint: "No pude identificar la operación. Desde Adeudos puedes probar «¿Quién tiene adeudos vencidos?», «Apúntale 200 pesos a Juan por pedido vence mañana» o «María me abonó 100 en efectivo».",
    suggestions: [
      { label: "Adeudos vencidos", instruction: "¿Quién tiene adeudos vencidos?", mode: "send" },
      { label: "Semana pasada", instruction: "¿Quién me debe desde la semana pasada?", mode: "send" },
      { label: "Cuentas por cobrar", instruction: "¿Cuánto me deben en total?", mode: "send" },
      { label: "Actividad reciente", instruction: "Muéstrame la actividad reciente", mode: "send" },
    ],
  },
  acuerdos: {
    label: "Acuerdos",
    contextSummary: "Contexto de acuerdos: compromisos de hoy, vencidos y recordatorios.",
    welcomeMessage: "Revisa quién prometió pagar hoy, qué acuerdos están vencidos o prepara un recordatorio.",
    unsupportedHint: "No pude identificar la operación. Desde Acuerdos puedes probar «¿Quiénes prometieron pagar hoy?», «¿Qué acuerdos están vencidos?» o «Prepara un recordatorio para María».",
    suggestions: [
      { label: "Compromisos hoy", instruction: "¿Quiénes prometieron pagar hoy?", mode: "send" },
      { label: "Acuerdos vencidos", instruction: "¿Qué acuerdos están vencidos?", mode: "send" },
      { label: "Preparar recordatorio", instruction: "Prepara un recordatorio para ", mode: "prefill" },
      { label: "Adeudos vencidos", instruction: "¿Quién tiene adeudos vencidos?", mode: "send" },
    ],
  },
  cobros: {
    label: "Cobros",
    contextSummary: "Contexto de cobranza: pagos CoDi, estado en VARK Verify y ventas del día.",
    welcomeMessage: "Consulta si ya cayó un pago, cuánto entró hoy o prepara un borrador de cobro.",
    unsupportedHint: "No pude identificar la operación. Desde Cobros puedes probar «¿Ya cayó el pago?», «Prepara un cobro de 200 por servicio» o «¿Cuánto me ha entrado hoy?».",
    suggestions: [
      { label: "¿Ya cayó el pago?", instruction: "¿Ya cayó el pago?", mode: "send" },
      { label: "Ingresos de hoy", instruction: "¿Cuánto me ha entrado hoy?", mode: "send" },
      { label: "Preparar cobro", instruction: "Prepara un cobro de ", mode: "prefill" },
      { label: "Corte de hoy", instruction: "Hazme un corte de cómo vamos hoy", mode: "send" },
    ],
  },
  configuracion: {
    label: "Configuración",
    contextSummary: "Contexto de configuración: consultas del negocio sin cambiar permisos desde el chat.",
    welcomeMessage: "Puedo darte un corte del negocio o consultar saldos. Los permisos y ajustes del equipo se cambian aquí en Configuración.",
    unsupportedHint: "No pude identificar la operación. Puedes consultar el negocio con «Corte de hoy» o «¿Cuánto me deben en total?». Los cambios de equipo y ajustes se hacen en Configuración.",
    suggestions: [
      { label: "Corte de hoy", instruction: "Hazme un corte de cómo vamos hoy", mode: "send" },
      { label: "Cuentas por cobrar", instruction: "¿Cuánto me deben en total?", mode: "send" },
      { label: "Compromisos hoy", instruction: "¿Quiénes prometieron pagar hoy?", mode: "send" },
      { label: "¿Ya cayó el pago?", instruction: "¿Ya cayó el pago?", mode: "send" },
    ],
  },
  reportes: {
    label: "Reportes",
    contextSummary: "Contexto de reportes: cartera pendiente, ingresos y actividad reciente.",
    welcomeMessage: "Consulta el corte de hoy, los ingresos registrados o el detalle de cuentas por cobrar.",
    unsupportedHint: "No pude identificar la operación. Desde Reportes puedes probar «Corte de hoy», «¿Cuánto me ha entrado hoy?» o «¿Cuánto me deben en total?».",
    suggestions: [
      { label: "Corte de hoy", instruction: "Hazme un corte de cómo vamos hoy", mode: "send" },
      { label: "Ingresos de hoy", instruction: "¿Cuánto me ha entrado hoy?", mode: "send" },
      { label: "Cuentas por cobrar", instruction: "¿Cuánto me deben en total?", mode: "send" },
      { label: "Actividad reciente", instruction: "Muéstrame la actividad reciente", mode: "send" },
    ],
  },
  notificaciones: {
    label: "Notificaciones",
    contextSummary: "Contexto de avisos: adeudos vencidos, cuotas de hoy y recordatorios.",
    welcomeMessage: "Revisa los vencimientos pendientes o prepara un recordatorio para algún cliente.",
    unsupportedHint: "No pude identificar la operación. Desde Notificaciones puedes probar «¿Quién tiene adeudos vencidos?», «¿Quiénes prometieron pagar hoy?» o «Prepara un recordatorio para María».",
    suggestions: [
      { label: "Adeudos vencidos", instruction: "¿Quién tiene adeudos vencidos?", mode: "send" },
      { label: "Compromisos hoy", instruction: "¿Quiénes prometieron pagar hoy?", mode: "send" },
      { label: "Preparar recordatorio", instruction: "Prepara un recordatorio para ", mode: "prefill" },
      { label: "Acuerdos vencidos", instruction: "¿Qué acuerdos están vencidos?", mode: "send" },
    ],
  },
  preferencias: {
    label: "Preferencias",
    contextSummary: "Contexto general del negocio mientras ajustas tus preferencias.",
    welcomeMessage: "Consulta saldos, vencimientos o el corte de hoy sin salir de tus preferencias.",
    unsupportedHint: "No pude identificar la operación. Prueba «Corte de hoy», «¿Cuánto me deben en total?» o «¿Cuánto me debe María?».",
    suggestions: [
      { label: "Corte de hoy", instruction: "Hazme un corte de cómo vamos hoy", mode: "send" },
      { label: "Cuentas por cobrar", instruction: "¿Cuánto me deben en total?", mode: "send" },
      { label: "Vencimientos", instruction: "¿Quién tiene adeudos vencidos?", mode: "send" },
      { label: "¿Ya cayó el pago?", instruction: "¿Ya cayó el pago?", mode: "send" },
    ],
  },
  inteligencia: {
    label: "VARK Intelligence",
    contextSummary: "Vista completa del asistente del negocio.",
    welcomeMessage: "Aquí verás tus consultas y las respuestas del asistente.",
    unsupportedHint: "No pude identificar la operación. Prueba «¿Cuánto me debe María?» o «Corte de hoy».",
    suggestions: [
      { label: "Cuentas por cobrar", instruction: "¿Cuánto me deben en total?", mode: "send" },
      { label: "Vencimientos", instruction: "¿Quién tiene adeudos vencidos?", mode: "send" },
      { label: "Actividad", instruction: "Muéstrame la actividad reciente", mode: "send" },
      { label: "Corte de hoy", instruction: "Hazme un corte de cómo vamos hoy", mode: "send" },
    ],
  },
};

export function unsupportedReplyForSection(section?: AssistantSection): string {
  if (!section) return assistantSectionMeta.inteligencia.unsupportedHint;
  return assistantSectionMeta[section].unsupportedHint;
}
