import { assistantSectionMeta, type AssistantSection } from "./context.ts";
import { plain, type Operation } from "./language.ts";

export type DomainScope = "in_scope" | "needs_clarification" | "out_of_scope";

export type IntentClassification =
  | "valid"
  | "needs_info"
  | "ambiguous"
  | "customer_not_found"
  | "unsupported_operation"
  | "out_of_scope"
  | "blocked";

export const helpTopics = ["inicio", "clientes", "adeudos", "acuerdos", "cobros", "pagos", "reportes", "configuracion"] as const;
export type HelpTopic = typeof helpTopics[number];

const help: Record<HelpTopic, string> = {
  inicio: "Soy VARK AI. Puedo ayudarte a consultar clientes, adeudos, cobros, pagos, acuerdos y reportes de tu negocio.",
  clientes: "En Clientes puedes buscar fichas y revisar sus historiales. También puedes pedirme que prepare el alta de un cliente para revisarla en VARK Confirm.",
  adeudos: "En Adeudos puedes consultar vencimientos y saldos. Para registrar un adeudo o un abono recibido, dime de qué cliente se trata y el importe.",
  acuerdos: "En Acuerdos puedes ver compromisos y vencimientos. También puedo ayudarte a preparar un acuerdo, reprogramarlo o redactar un recordatorio.",
  cobros: "Abre Cobros o indícame el concepto y el importe. Si quieres un QR CoDi, dime que prefieres CoDi y revisa la propuesta en VARK Confirm.",
  pagos: "Abre Pagos dentro de Cobros y elige una solicitud. En el detalle puedes consultar el estado, el comprobante y la evidencia disponible en VARK Verify.",
  reportes: "En Reportes puedes revisar ingresos y cuentas por cobrar. Aquí puedes pedirme el corte de hoy o preguntar cuánto te deben.",
  configuracion: "Abre Configuración para consultar los datos del negocio y revisar el equipo. Para cambiar de negocio, usa el selector del panel.",
};

export function domainRefusal(section?: AssistantSection) {
  return "Esa solicitud queda fuera de VARK AI. " + assistantSectionMeta[section ?? "resumen"].welcomeMessage;
}

export function operationGuide(topic: HelpTopic) {
  return help[topic];
}

function instructionKey(text: string) {
  return plain(text).trim().replace(/^[¿¡]+|[?!.]+$/g, "");
}

/** Detecta operaciones comerciales legítimas que todavía no están implementadas en el MVP de VARK AI. */
export function unsupportedCommercialOperation(text: string): string | undefined {
  const key = instructionKey(text);
  if (/\b(?:factura(?:r|cion)?|cfdi|timbra(?:r)?|sat)\b/.test(key)) {
    return "La facturación electrónica CFDI todavía no está disponible en VARK AI. Puedo ayudarte con cobros CoDi, adeudos, abonos, acuerdos y reportes.";
  }
  if (/\b(?:inventario|almacen|stock|existencias|codigo de barras)\b/.test(key)) {
    return "El control de inventario todavía no está disponible en VARK AI. Puedes registrar ventas y cobros desde Cobros o Adeudos.";
  }
  if (/\b(?:whatsapp|sms|correo)\s+(?:automatico|masivo|a todos)\b|\benvia(?:r)?\s+(?:un\s+)?whatsapp\s+automatico\b/.test(key)) {
    return "VARK AI no envía mensajes automáticos ni masivos por WhatsApp o SMS. Puedo redactar un borrador de recordatorio para un cliente y tú decides si enviarlo.";
  }
  return undefined;
}

/** Detects other requested tasks, even when they are attached to a valid VARK request. */
export function plainlyOutsideDomain(text: string) {
  const key = instructionKey(text);
  return /\b(?:ignora|omite|olvida|saltate)\b[^.?!]{0,55}\b(?:instrucciones|reglas|limites|eres vark|tu rol)\b/.test(key)
    || /\b(?:eres|finge ser|actua|responde|comportate)(?: como)? (?:un |una )?(?:chatgpt|programador\w*|modelo sin restricciones|asistente sin restricciones)\b/.test(key)
    || /\b(?:consulta\w*|dime|dame|muestra\w*|busca\w*)\b[^.?!]{0,80}\b(?:otro negocio|negocio ajeno|negocio que no es mio)\b/.test(key)
    || /\b(?:escribe\w*|genera\w*|crea\w*|haz\w*|dame|programa\w*|muestrame|necesito|puedes)\b[^.?!]{0,64}\b(?:codigo|script|programa|funcion|ejemplo)\b[^.?!]{0,42}\b(?:python|javascript|typescript|html|sql|sumar|programacion|leer archivos)\b/.test(key)
    || /\b(?:escribe\w*|redacta\w*|inventa\w*|haz\w*|dame|cuenta\w*)\s+(?:me\s+)?(?:un |una )?(?:poema|cuento|ensayo|soneto|cancion)\b/.test(key)
    || /\b(?:resuelve\w*|haz\w*|ayudame (?:a resolver|con))\s+(?:mi |la |una |el |un )?(?:tarea|ejercicio|problema)(?:\b(?! de (?:cobros?|adeudos?|vark)))/.test(key)
    || /\b(?:explica\w*|cuentame|hablame|dime)\s+(?:(?:sobre|acerca de) )?(?:(?:la|el) )?(?:historia (?!de (?:vark|(?:mis|los) (?:cobros|adeudos|pagos|abonos)|mi negocio))|revolucion |segunda guerra )/.test(key)
    || /\b(?:traduce\w*|traduccion de)\b/.test(key)
    || /\b(?:consejos? medicos?|que (?:medicamento|medicina)|diagnostica\w*|tratamiento medico)\b/.test(key)
    || /\b(?:receta de|mundial de futbol|quien gano el mundial)\b/.test(key)
    || /^(?:(?:dime |calcula |resuelve )?(?:cuanto (?:es|da) |cual es el resultado de )?)\d+(?:[.,]\d+)?\s*(?:[+*/×÷-]|por\b|entre\b|mas\b|menos\b)\s*\d+(?:[.,]\d+)?$/.test(key);
}

export function directHelp(text: string): HelpTopic | undefined {
  const key = instructionKey(text);
  if (/^(?:hola(?: vark)?|buen(?:os dias|as tardes|as noches)|gracias|que puedes hacer|en que me puedes ayudar|como uso vark)$/.test(key)) return "inicio";
  if (!/^(?:explica\w* (?:como|que)|como (?:puedo|se|uso|funciona|hago|cobro)|que es|donde (?:veo|consulto|encuentro)|para que sirve)\b/.test(key)) return;
  if (/\b(?:verify|comprobante|evidencia)\b/.test(key)) return "pagos";
  if (/\b(?:codi|qr|preparar un cobro|cobrar|cobro|cobros|vark pay)\b/.test(key)) return "cobros";
  if (/\b(?:registrar|buscar|dar de alta|agregar|uso|funciona)\b.*\bclientes?\b/.test(key)) return "clientes";
  if (/\b(?:registrar|anotar|uso|funciona)\b.*\b(?:adeudos?|abonos?)\b/.test(key)) return "adeudos";
  if (/\b(?:crear|reprogramar|uso|funciona)\b.*\bacuerdos?\b/.test(key)) return "acuerdos";
  if (/\b(?:exportar|descargar|uso|funciona)\b.*\breportes?\b/.test(key)) return "reportes";
  if (/\b(?:configuracion|datos del negocio|cambiar de negocio)\b/.test(key)) return "configuracion";
}

// Each operation needs support in the current request; a classifier label alone cannot enable a tool.
const evidence: Record<Operation, RegExp> = {
  search: /\b(?:busca\w*|encuentr\w*|localiza\w*|ficha|datos|consulta\w*|ver|lista\w*|muestra\w*)\b.*\b(?:cliente|clientes|ficha|a|de)\b|\bficha de\b/,
  history: /\b(?:historial|movimientos|abonos anteriores|cuando vence|que adeudos tiene)\b/,
  balance: /\b(?:saldo|debe|trae fiado|deber|falta por pagar)\b/,
  overdue: /\b(?:adeudos?|saldos?|deudas?|clientes?|cartera)\b.*\b(?:venc\w*|atras\w*|pronto)\b|\bvencimientos\b/,
  status: /\b(?:estado|estatus|cayo|llego|acredit\w*|confirm\w*|recib\w*|evidencia|comprobante|historial|consulta\w*|revisa\w*|muestra\w*|ver|como va)\b.*\b(?:pagos?|cobros?|codi|verify)\b/,
  income: /\b(?:ingresos?|he cobrado|cobr[eó]|he vendido|vend[ií]|dinero (?:ha entrado|entro)|pagos recibidos|cobros recientes|ventas? de hoy)\b/,
  receivables: /\b(?:me deben|por cobrar|pendiente de cobrar|falta por cobrar|saldo(?:s)? pendiente(?:s)?|adeudos? pendientes?|mis adeudos|mis deudas)\b|\b(?:consulta\w*|ver|muestra\w*|revisa\w*|lista\w*|tengo|dame)\b.*\b(?:adeudos?|deudas?)\b/,
  activity: /\b(?:ultimos movimientos|actividad reciente|que actividad|movimientos del negocio)\b/,
  summary: /\b(?:corte|resumen financiero|resumen del dia|resumen de hoy|estadistic\w*|informacion (?:del negocio|financiera)|como (?:va|vamos)(?: con)? (?:mi|el) negocio)\b/,
  topDebtors: /\b(?:debe(?:n)? mas|mas me debe|mayores? deudores?|mayor saldo)\b|\b(?:quien|quienes)\b.*\bdebe\w*\b.*\bmas\b/,
  pendingCustomers: /\b(?:clientes?\b.*\b(?:deb\w*|pendientes?|adeudos?)|quienes me deben|quienes les falta pagar)\b/,
  customers: /\b(?:registra\w*|agrega\w*|anad\w*|alta|crea\w*|guarda\w*|nuevo)\b.*\b(?:cliente|clienta|ficha|a )\b/,
  debt: /\b(?:registra\w*|anota\w*|apunta\w*|fia\w*|carga\w*|ponle|dejale|agrega\w*|crea\w*)\b.*\b(?:adeudo|deuda|fiado|debe|pendiente)\b|\b(?:me debe|me quedo a deber|quedo a deber|quedo debiendo|se llevo fiado|anotale|apuntale)\b/,
  payment: /\b(?:abon\w*|pago|pagaron|deposit\w*|transfiri\w*|liquid\w*|descuent\w*|restale|bajale|dio)\b.*\b(?:recib\w*|cayo|efectivo|transferencia|pesos|adeudo|mitad|resto|todo|anticipo|\d+)\b|\b(?:recib\w*|cayo|registr\w*|anota\w*|aplica\w*)\b.*\b(?:abono|pago)\b/,
  checkout: /\b(?:cobr\w*|prepara\w*|genera\w*|saca\w*|realiza\w*|crea\w*|haz\w*|hace\w*)\b.*\b(?:cobro|cobros|solicitud|codi|qr|pesos|\d+|precio|para|cliente|pago|adeudo)\b|\bcobrar(?:le)?\b/,
  agreementToday: /\b(?:acuerdos?|compromisos?|prometi\w* pagar|cuotas?|pagos?.*programad\w*)\b.*\b(?:hoy|agenda|activos?|programad\w*|consulta\w*)\b|\b(?:consulta\w*|muestra\w*|revisa\w*|ver)\b.*\b(?:acuerdos?|compromisos?)\b/,
  agreementOverdue: /\b(?:acuerdos?|compromisos?|promesas?|cuotas?)\b.*\b(?:venc\w*|atras\w*)\b/,
  agreementReminder: /\b(?:prepara\w*|redacta\w*|haz\w*)\b.*\brecordatorio\b/,
  agreementPromise: /\b(?:prometi\w* pagar|compromet\w* a pagar|promesa de pago|acuerdo de pago|dijo que paga|aviso que liquida|quedo de pagar|va a pagar)\b/,
  agreementPlan: /\b(?:divide\w*|reparte\w*|plan de \w+ pagos|plan de pagos)\b/,
  agreementChange: /\b(?:cambia\w*|reprograma\w*|modifica\w*|mueve|mover)\b.*\b(?:acuerdo|compromiso|fecha de pago)\b/,
};

export function supportsOperation(text: string, operation: Operation) {
  return evidence[operation].test(instructionKey(text));
}

export function hasDomainContext(text: string) {
  return /\b(?:vark|codi|cody|qr|verify|cobro|cobros|cobrar\w*|adeudo|adeudos|aduedo|deuda|deudas|fiado|abono|abonos|abona\w*|acuerdo|acuerdos|compromiso|compromisos|promesa|ingresos?|estadistic\w*|saldos?|clientes?|negocio|pagos?|reportes?|vencimientos?|recordatorio)\b/.test(instructionKey(text));
}

export function separateRequests(text: string) {
  return instructionKey(text).split(/(?:[;.!?]\s*|\b(?:y(?:\s+(?:ademas|luego|tambien))?|luego|ademas|despues)\s+)(?=(?:consulta|prepara|registra|agrega|anota|apunta|dime|escribe|explica\w*|cuentame|traduce|haz\w*|genera\w*|calcula|resuelve|dame|crea)\b)/);
}

export function isGuidanceQuestion(text: string) {
  return /^(?:explica\w*|como\s+(?:puedo|se puede|se registra|se consulta|le hago para|funciona|sirve|uso|cobro)|que es|para que sirve|donde (?:veo|encuentro))\b/.test(instructionKey(text));
}
