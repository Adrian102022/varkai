import "server-only";

import { glmPrimaryStatus, interpreterMode } from "@/lib/ai/openrouter.server.mjs";
import { readPeyLiveConfig } from "@/lib/payments/pey-config";
import { localVerifyEnabled } from "@/lib/payments/providers";
import { ttsState, voiceState } from "@/lib/voice/server";

export type EcosystemBadgeTone = "success" | "info" | "warning" | "neutral";

export type VarkModuleId =
  | "vark-ai"
  | "vark-verify"
  | "vark-pay"
  | "vark-voice"
  | "vark-confirm"
  | "vark-resilient"
  | "vark-acuerdos"
  | "vark-reports";

export type VarkModuleItem = {
  id: VarkModuleId;
  name: string;
  tagline: string;
  summary: string;
  statusLabel: string;
  statusTone: EcosystemBadgeTone;
  features: string[];
  href?: string;
  hrefLabel?: string;
  detail: {
    whatItIs: string;
    problemSolved: string;
    capabilities: string[];
    connections: { id: VarkModuleId; note: string }[];
  };
};

export type TechCategory = "Base y datos" | "Inteligencia y voz" | "Pagos y continuidad";

export type TechProviderItem = {
  id:
    | "nextjs"
    | "react"
    | "typescript"
    | "supabase"
    | "postgresql"
    | "glm"
    | "openrouter"
    | "cartesia"
    | "elevenlabs"
    | "pey-codi"
    | "pwa";
  name: string;
  category: TechCategory;
  role: string;
  statusLabel: string;
  statusTone: EcosystemBadgeTone;
  detail: string;
};

export type EcosystemSnapshot = {
  businessName: string;
  activeModulesCount: number;
  activeProvidersCount: number;
  modules: VarkModuleItem[];
  technologies: TechProviderItem[];
};

function withBusiness(path: string, businessId: string) {
  return `${path}?${new URLSearchParams({ negocio: businessId }).toString()}`;
}

export function buildEcosystemSnapshot(businessId: string, businessName: string): EcosystemSnapshot {
  // «Activo con GLM» solo cuando GLM interpreta de verdad a los usuarios: shadow y el modo determinista no cuentan.
  const glmStatus = glmPrimaryStatus(process.env);
  const glm = { ...glmStatus, enabled: glmStatus.enabled && interpreterMode(process.env) === "glm" };
  const stt = voiceState();
  const tts = ttsState();
  const pey = readPeyLiveConfig(process.env);
  const localSim = localVerifyEnabled();

  const peyForThisBusiness = pey.enabled && pey.config.pilotBusinessId === businessId;
  const payStatus = peyForThisBusiness
    ? { label: "Piloto CoDi activo", tone: "success" as const }
    : pey.enabled
      ? { label: "Activo · piloto limitado", tone: "info" as const }
      : localSim
        ? { label: "Simulación local", tone: "warning" as const }
        : { label: "Borradores activos", tone: "info" as const };

  const verifyStatus = pey.enabled
    ? { label: "Conciliación activa", tone: "success" as const }
    : localSim
      ? { label: "Simulación local", tone: "warning" as const }
      : { label: "Historial disponible", tone: "info" as const };

  const voiceStatus = stt.enabled && tts.enabled
    ? { label: "Voz completa activa", tone: "success" as const }
    : stt.enabled || tts.enabled
      ? { label: stt.enabled ? "Dictado activo" : "Audio activo", tone: "info" as const }
      : { label: "Desactivado en entorno", tone: "neutral" as const };

  const aiStatus = glm.enabled
    ? { label: "Activo con GLM", tone: "success" as const }
    : { label: "Activo · modo local", tone: "info" as const };

  const modules: VarkModuleItem[] = [
    {
      id: "vark-ai",
      name: "VARK AI",
      tagline: "Asistente comercial conectado a tu negocio",
      summary: "Consulta saldos, deudores e ingresos o prepara operaciones escribiendo o hablando en lenguaje cotidiano.",
      statusLabel: aiStatus.label,
      statusTone: aiStatus.tone,
      features: [
        "Consultas rápidas de saldos, vencimientos y cortes",
        "Continuidad de conversación en varios mensajes",
        "Acceso desde el botón flotante o la vista completa",
      ],
      href: withBusiness("/app/inteligencia", businessId),
      hrefLabel: "Abrir VARK AI",
      detail: {
        whatItIs: "Es el asistente operativo central de la plataforma. Entiende peticiones en español de México y consulta los datos reales de tu negocio activo.",
        problemSolved: "Evita navegar entre varias tablas cuando solo necesitas saber cuánto te debe un cliente, revisar tus ingresos del día o iniciar un cobro rápido.",
        capabilities: [
          "Responde cuánto te deben, quién tiene adeudos vencidos y cómo va el corte del día.",
          "Recuerda el contexto de una operación incompleta para que solo agregues el importe o el concepto faltante.",
          "Prepara borradores de clientes, adeudos, abonos, acuerdos y cobros CoDi sin ejecutar cambios por su cuenta.",
        ],
        connections: [
          { id: "vark-voice", note: "Recibe tus turnos dictados y responde con voz o audios pregrabados." },
          { id: "vark-confirm", note: "Envía cada propuesta financiera a revisión humana antes de guardarla." },
          { id: "vark-pay", note: "Prepara solicitudes CoDi listas para generar el QR tras tu autorización." },
        ],
      },
    },
    {
      id: "vark-pay",
      name: "VARK Pay",
      tagline: "Cobros rápidos y códigos QR CoDi",
      summary: "Prepara cobros de mostrador, emite solicitudes CoDi y mantiene visibles los cobros activos en tus dispositivos.",
      statusLabel: payStatus.label,
      statusTone: payStatus.tone,
      features: [
        "Cobros simples o compuestos con abono a adeudo",
        "QR CoDi en pantalla completa, descarga y envío",
        "Seguimiento sincronizado de cobros activos",
      ],
      href: withBusiness("/app/cobros", businessId),
      hrefLabel: "Ir a Cobros",
      detail: {
        whatItIs: "Es el módulo de cobro para recibir pagos de ventas del momento o combinar una venta con el abono a un adeudo pendiente.",
        problemSolved: "Elimina cuentas manuales separadas y evita mostrar códigos vencidos o duplicar solicitudes cuando el cliente paga desde su banco.",
        capabilities: [
          "Calcula el total exacto antes de emitir el cobro y separa la venta de la parte aplicada a un adeudo.",
          "Genera y muestra el código QR CoDi con referencia copiable, vigencia en vivo y vista de mostrador.",
          "Sincroniza cobros pendientes entre la computadora y el teléfono del mismo negocio.",
        ],
        connections: [
          { id: "vark-confirm", note: "Exige revisión previa antes de crear una solicitud CoDi desde el asistente." },
          { id: "vark-verify", note: "Entrega cada solicitud para verificar el pago con evidencia real." },
          { id: "vark-resilient", note: "Conserva borradores y protege la operación ante cortes de red." },
        ],
      },
    },
    {
      id: "vark-verify",
      name: "VARK Verify",
      tagline: "Comprobación real de pagos digitales",
      summary: "Rastrea cada solicitud CoDi, conserva su historial cronológico y solo confirma un pago con evidencia verificada.",
      statusLabel: verifyStatus.label,
      statusTone: verifyStatus.tone,
      features: [
        "Conciliación con evidencia firmada del proveedor",
        "Línea de tiempo con referencia y comprobante",
        "Retiro automático del QR al confirmarse el pago",
      ],
      href: withBusiness("/app/cobros", businessId),
      hrefLabel: "Ver seguimiento en Cobros",
      detail: {
        whatItIs: "Es el verificador de pagos digitales integrado en el detalle de cada cobro. Mantiene el estado real de la transacción de principio a fin.",
        problemSolved: "Evita confusiones entre una solicitud creada y un pago efectivamente recibido, reduciendo errores de caja y entregas sin liquidación.",
        capabilities: [
          "Valida notificaciones firmadas del proveedor y actualiza el estado sin recargar manualmente.",
          "Guarda referencia, marca de tiempo y evidencia auditable por cada solicitud.",
          "Aplica el pago conciliado al saldo del cliente únicamente cuando la verificación es definitiva.",
        ],
        connections: [
          { id: "vark-pay", note: "Supervisa cada QR emitido y actualiza su vigencia y estado en vivo." },
          { id: "vark-ai", note: "Responde en lenguaje natural si un pago ya cayó o sigue pendiente." },
          { id: "vark-reports", note: "Alimenta los ingresos confirmados y el corte del negocio." },
        ],
      },
    },
    {
      id: "vark-voice",
      name: "VARK Voice",
      tagline: "Habla con tu negocio por turnos",
      summary: "Dicta instrucciones en español de México, revisa el texto antes de enviarlo si lo prefieres y escucha respuestas claras.",
      statusLabel: voiceStatus.label,
      statusTone: voiceStatus.tone,
      features: [
        "Activación explícita del micrófono por turno",
        "Texto editable como alternativa permanente",
        "Biblioteca de audios frecuentes + síntesis por voz",
      ],
      href: withBusiness("/app/inteligencia", businessId),
      hrefLabel: "Probar en VARK AI",
      detail: {
        whatItIs: "Es la capa de entrada y salida por voz integrada tanto en el mini chat flotante como en la vista completa de VARK AI.",
        problemSolved: "Permite operar en el mostrador con las manos ocupadas sin perder precisión en importes, conceptos ni control sobre el micrófono.",
        capabilities: [
          "Transcribe tu turno en vivo, cierra el micrófono automáticamente y deja editar el texto antes de enviarlo.",
          "Reproduce respuestas con controles para escuchar, pausar, reanudar y detener audio.",
          "Reutiliza audios pregrabados para avisos frecuentes y conserva la respuesta escrita si el audio no está disponible.",
        ],
        connections: [
          { id: "vark-ai", note: "Envía la transcripción final al mismo flujo validado que el teclado." },
          { id: "vark-confirm", note: "Suspende el micrófono automáticamente al abrir una revisión financiera." },
          { id: "vark-resilient", note: "Detiene la captura ante una caída de red y rescata el texto parcial." },
        ],
      },
    },
    {
      id: "vark-confirm",
      name: "VARK Confirm",
      tagline: "Autorización humana antes de mover datos",
      summary: "Muestra en pantalla el resumen exacto de toda operación sensible para que tú la revises y autorices.",
      statusLabel: "Activo en toda la app",
      statusTone: "success",
      features: [
        "Deslizador táctil y alternativa accesible por botón",
        "Vigencia limitada y huella única por propuesta",
        "Nunca autoriza por sí solo con un «sí» en chat",
      ],
      detail: {
        whatItIs: "Es el paso de confirmación explícita que aparece cada vez que una operación registra clientes, adeudos, abonos, reversiones, acuerdos o cobros CoDi.",
        problemSolved: "Evita registros accidentales, montos mal dictados o cambios ejecutados por un asistente sin tu visto bueno directo.",
        capabilities: [
          "Presenta cliente, concepto, importe, impacto en el saldo y advertencias claras antes de confirmar.",
          "Permite autorizar deslizando o con botón de teclado, además de corregir o cancelar sin dejar rastros.",
          "Revalida en el servidor que el saldo y la propuesta no hayan cambiado antes de ejecutar.",
        ],
        connections: [
          { id: "vark-ai", note: "Protege todas las propuestas preparadas desde el asistente." },
          { id: "vark-pay", note: "Tras autorizar un cobro CoDi, lleva directo al código QR generado." },
          { id: "vark-acuerdos", note: "Confirma creación, reprogramación y cancelación de acuerdos." },
        ],
      },
    },
    {
      id: "vark-resilient",
      name: "VARK Resilient",
      tagline: "Continuidad operativa ante fallos de red",
      summary: "Detecta caídas o lentitud de conexión, guarda borradores locales y verifica operaciones interrumpidas sin duplicarlas.",
      statusLabel: "Activo",
      statusTone: "success",
      features: [
        "Aviso global de estado de red y reconexión",
        "Borradores por pestaña para no perder texto",
        "Consulta de resultado antes de reenviar pagos",
      ],
      href: withBusiness("/app", businessId),
      hrefLabel: "Ver Resumen",
      detail: {
        whatItIs: "Es la capa de estabilidad presente en todo el espacio de trabajo para que una conexión inestable no rompa tu operación diaria.",
        problemSolved: "Evita perder formularios escritos al perder señal y reduce el riesgo de duplicar un cobro o un abono si la respuesta se cortó a mitad del envío.",
        capabilities: [
          "Bloquea envíos inseguros cuando no hay red y muestra con claridad si los datos podrían estar desactualizados.",
          "Conserva tus borradores por negocio y sesión para retomar el registro al recuperar señal.",
          "Permite consultar el resultado real de una solicitud interrumpida antes de intentar de nuevo.",
        ],
        connections: [
          { id: "vark-pay", note: "Protege cobros y sondeo de pagos activos frente a desconexiones." },
          { id: "vark-voice", note: "Cierra el micrófono al perder conexión y guarda el dictado parcial." },
          { id: "vark-confirm", note: "Verifica en el servidor si una autorización interrumpida sí se completó." },
        ],
      },
    },
    {
      id: "vark-acuerdos",
      name: "VARK Acuerdos",
      tagline: "Promesas de pago y calendarios claros",
      summary: "Convierte adeudos pendientes en promesas con fecha o planes de cuotas con seguimiento de cumplimiento.",
      statusLabel: "Activo",
      statusTone: "success",
      features: [
        "Promesas de pago y planes semanales, quincenales o mensuales",
        "Agenda de compromisos de hoy y atrasados",
        "Recordatorios listos para compartir al cliente",
      ],
      href: withBusiness("/app/acuerdos", businessId),
      hrefLabel: "Ir a Acuerdos",
      detail: {
        whatItIs: "Es la agenda estructurada para organizar cuándo y en cuántas parcialidades se compromete a liquidar cada cliente.",
        problemSolved: "Sustituye notas sueltas en papel o mensajes perdidos por un calendario con fechas exactas, montos por cuota y alertas de atraso.",
        capabilities: [
          "Divide automáticamente un adeudo en cuotas periódicas o registra una promesa en fecha específica.",
          "Permite reprogramar o cancelar acuerdos conservando el historial completo del cliente.",
          "Genera textos claros de recordatorio amables para dar seguimiento oportuno.",
        ],
        connections: [
          { id: "vark-ai", note: "Consulta qué compromisos vencen hoy o prepara acuerdos por mensaje." },
          { id: "vark-confirm", note: "Valida fechas, cuotas y montos antes de guardar o reprogramar." },
          { id: "vark-reports", note: "Complementa el seguimiento de cartera y cobranza pendiente." },
        ],
      },
    },
    {
      id: "vark-reports",
      name: "VARK Reports",
      tagline: "Visibilidad clara de ingresos y cartera",
      summary: "Resume lo cobrado, los saldos pendientes y el avance del negocio con exportación lista para respaldo o impresión.",
      statusLabel: "Activo",
      statusTone: "success",
      features: [
        "Totales de ingresos, abonos y saldo por cobrar",
        "Exportación directa a archivo CSV",
        "Vista limpia preparada para impresión",
      ],
      href: withBusiness("/app/reportes", businessId),
      hrefLabel: "Ir a Reportes",
      detail: {
        whatItIs: "Es el módulo de lectura financiera que consolida los movimientos confirmados y la cartera vigente de tu negocio.",
        problemSolved: "Ahorra el cierre manual al final del día o la semana al reunir en un solo lugar ventas, abonos y clientes con saldo pendiente.",
        capabilities: [
          "Muestra totales por periodo con cifras tabulares y desglose por estado de adeudos.",
          "Descarga reportes en CSV respetando el aislamiento del negocio activo.",
          "Se integra con los avisos de vencimiento para priorizar la cobranza.",
        ],
        connections: [
          { id: "vark-verify", note: "Incluye los cobros digitales confirmados con evidencia." },
          { id: "vark-acuerdos", note: "Refleja el impacto de los abonos y compromisos cumplidos." },
          { id: "vark-ai", note: "Permite pedir el corte del día o el saldo total desde el asistente." },
        ],
      },
    },
  ];

  const technologies: TechProviderItem[] = [
    {
      id: "nextjs",
      name: "Next.js",
      category: "Base y datos",
      role: "Estructura web, rutas seguras y acciones de servidor",
      statusLabel: "Activo · v16",
      statusTone: "success",
      detail: "Orquesta App Router, validación en servidor y renderizado rápido para escritorio y móvil.",
    },
    {
      id: "react",
      name: "React",
      category: "Base y datos",
      role: "Interfaz reactiva y componentes accesibles",
      statusLabel: "Activo · v19",
      statusTone: "success",
      detail: "Impulsa el panel operativo, el mini chat flotante, los diálogos y los temas claro y oscuro.",
    },
    {
      id: "typescript",
      name: "TypeScript",
      category: "Base y datos",
      role: "Contratos estrictos en frontend y backend",
      statusLabel: "Activo · v5.9",
      statusTone: "success",
      detail: "Asegura consistencia en importes, estados de pago, permisos y respuestas del asistente.",
    },
    {
      id: "supabase",
      name: "Supabase",
      category: "Base y datos",
      role: "Sesiones, aislamiento multiempresa (RLS) y sincronización",
      statusLabel: "Activo",
      statusTone: "success",
      detail: "Protege el acceso por membresía de negocio y notifica cambios de cobros entre dispositivos.",
    },
    {
      id: "postgresql",
      name: "PostgreSQL",
      category: "Base y datos",
      role: "Base de datos transaccional y auditoría",
      statusLabel: "Activo",
      statusTone: "success",
      detail: "Resguarda clientes, adeudos, abonos, acuerdos, propuestas y telemetría con reglas atómicas.",
    },
    {
      id: "glm",
      name: "GLM 5.3 Flash",
      category: "Inteligencia y voz",
      role: "Comprensión de lenguaje natural en español de México",
      statusLabel: glm.enabled ? "Activo" : "Respaldo local",
      statusTone: glm.enabled ? "success" : "info",
      detail: "Clasifica intenciones y extrae campos estructurados sin acceso directo a ejecutar pagos.",
    },
    {
      id: "openrouter",
      name: "OpenRouter",
      category: "Inteligencia y voz",
      role: "Enrutamiento controlado del modelo de IA",
      statusLabel: glm.enabled ? "Conectado" : "Sin clave activa",
      statusTone: glm.enabled ? "success" : "neutral",
      detail: "Enruta GLM 5.3 Flash únicamente desde el servidor con presupuesto y políticas de privacidad.",
    },
    {
      id: "cartesia",
      name: "Cartesia",
      category: "Inteligencia y voz",
      role: "Reconocimiento de voz en tiempo real (Ink-2)",
      statusLabel: stt.enabled ? "Activo (STT)" : "Desactivado",
      statusTone: stt.enabled ? "success" : "neutral",
      detail: "Transcribe tus turnos hablados mediante tokens temporales de 60 segundos sin exponer claves.",
    },
    {
      id: "elevenlabs",
      name: "ElevenLabs",
      category: "Inteligencia y voz",
      role: "Síntesis de voz en español (Multilingual v2)",
      statusLabel: tts.enabled ? "Activo (TTS)" : "Desactivado",
      statusTone: tts.enabled ? "success" : "neutral",
      detail: "Genera las respuestas habladas y los audios pregrabados reutilizables desde el servidor.",
    },
    {
      id: "pey-codi",
      name: "Pey / CoDi",
      category: "Pagos y continuidad",
      role: "Emisión de QR CoDi y webhooks de confirmación",
      statusLabel: pey.enabled ? "Piloto activo" : localSim ? "Simulación local" : "Desactivado",
      statusTone: pey.enabled ? "success" : localSim ? "warning" : "neutral",
      detail: "Procesa códigos QR CoDi y entrega evidencia firmada que VARK Verify concilia antes de confirmar.",
    },
    {
      id: "pwa",
      name: "PWA",
      category: "Pagos y continuidad",
      role: "Instalación en dispositivo y respaldo sin conexión",
      statusLabel: "Activo",
      statusTone: "success",
      detail: "Permite abrir VARK como aplicación en pantalla de inicio y ofrece recuperación ante desconexiones.",
    },
  ];

  const activeModulesCount = modules.filter(item => item.statusTone !== "neutral").length;
  const activeProvidersCount = technologies.filter(item => item.statusTone === "success").length;

  return {
    businessName,
    activeModulesCount,
    activeProvidersCount,
    modules,
    technologies,
  };
}
