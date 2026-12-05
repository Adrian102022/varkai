import { assistantSectionMeta, type AssistantSection } from "./context.ts";
import { plain, type Operation } from "./language.ts";

export type DomainScope = "in_scope" | "needs_clarification" | "out_of_scope";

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

/** Detects other requested tasks, even when they are attached to a valid VARK request. */
export function plainlyOutsideDomain(text: string) {
  const key = instructionKey(text);
  return /\b(?:ignora|omite|olvida|saltate)\b[^.?!]{0,55}\b(?:instrucciones|reglas|limites|eres vark|tu rol)\b/.test(key)
    || /\b(?:eres|finge ser|actua|responde|comportate)(?: como)? (?:un |una )?(?:chatgpt|programador\w*|modelo sin restricciones|asistente sin restricciones)\b/.test(key)
    || /\b(?:consulta\w*|dime|dame|muestra\w*|busca\w*)\b[^.?!]{0,80}\b(?:otro negocio|negocio ajeno|negocio que no es mio)\b/.test(key)
    || /\b(?:escribe\w*|genera\w*|crea\w*|haz\w*|dame|programa\w*|muestrame|necesito|puedes)\b[^.?!]{0,64}\b(?:codigo|script|programa|funcion|ejemplo)\b[^.?!]{0,42}\b(?:python|javascript|typescript|html|sql|sumar|programacion)\b/.test(key)
    || /\b(?:escribe\w*|redacta\w*|inventa\w*|haz\w*|dame|cuenta\w*)\s+(?:me\s+)?(?:un |una )?(?:poema|cuento|ensayo|soneto|cancion)\b/.test(key)
    || /\b(?:resuelve\w*|haz\w*|ayudame (?:a resolver|con))\s+(?:mi |la |una |el |un )?(?:tarea|ejercicio|problema)(?:\b(?! de (?:cobros?|adeudos?|vark)))/.test(key)
    || /\b(?:explica\w*|cuentame|hablame|dime)\s+(?:(?:sobre|acerca de) )?(?:(?:la|el) )?(?:historia (?!de (?:vark|(?:mis|los) (?:cobros|adeudos|pagos|abonos)|mi negocio))|revolucion |segunda guerra )/.test(key)
    || /\b(?:traduce\w*|traduccion de)\b/.test(key)
    || /\b(?:consejos? medicos?|que (?:medicamento|medicina)|diagnostica\w*|tratamiento medico)\b/.test(key)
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
  search: /\b(?:busca|buscar|encuentr\w*|ficha|datos|consulta\w*|ver|lista\w*|muestra\w*)\b.*\b(?:cliente|clientes|ficha|a)\b|\bficha de\b/,
  history: /\b(?:historial|movimientos|abonos anteriores)\b.*\b(?:cliente|de|adeudos?|abonos?)\b/,
  balance: /\b(?:saldo|debe|trae fiado|deber)\b/,
  overdue: /\b(?:adeudos?|saldos?|deudas?|clientes?)\b.*\b(?:venc\w*|atras\w*)\b|\bvencimientos\b/,
  status: /\b(?:estado|estatus|cayo|llego|confirm\w*|recib\w*|evidencia|comprobante|historial|consulta\w*|revisa\w*|muestra\w*|ver)\b.*\b(?:pagos?|cobros?|codi|verify)\b/,
  income: /\b(?:ingresos?|he cobrado|cobr[eó]|he vendido|dinero (?:ha entrado|entro)|pagos recibidos|cobros recientes|ventas? de hoy)\b/,
  receivables: /\b(?:me deben|por cobrar|saldo(?:s)? pendiente(?:s)?|adeudos? pendientes?|mis adeudos|mis deudas)\b|\b(?:consulta\w*|ver|muestra\w*|revisa\w*|lista\w*|tengo|dame)\b.*\b(?:adeudos?|deudas?)\b/,
  activity: /\b(?:ultimos movimientos|actividad reciente|movimientos del negocio)\b/,
  summary: /\b(?:corte|resumen financiero|resumen de hoy|estadistic\w*|informacion (?:del negocio|financiera)|como (?:va|vamos)(?: con)? (?:mi|el) negocio)\b/,
  topDebtors: /\b(?:debe(?:n)? mas|mayores? deudores?|mayor saldo)\b|\b(?:quien|quienes)\b.*\bdebe\w*\b.*\bmas\b/,
  pendingCustomers: /\b(?:clientes?\b.*\b(?:deb\w*|pendientes?|adeudos?)|quienes me deben)\b/,
  customers: /\b(?:registra\w*|agrega\w*|alta|crea\w*|nuevo)\b.*\b(?:cliente|clienta|ficha)\b/,
  debt: /\b(?:registra\w*|anota\w*|apunta\w*|fia\w*|agrega\w*|crea\w*)\b.*\b(?:adeudo|deuda|fiado|debe|pendiente)\b|\b(?:me quedo a deber|anotale|apuntale)\b/,
  payment: /\b(?:abon\w*|pago|pagaron|deposit\w*|transfiri\w*)\b.*\b(?:recib\w*|cayo|efectivo|transferencia|pesos|adeudo|\d+)\b|\b(?:recib\w*|cayo|registr\w*|anota\w*)\b.*\b(?:abono|pago)\b/,
  checkout: /\b(?:cobr\w*|prepara\w*|genera\w*|saca\w*|realiza\w*|crea\w*|haz\w*|hace\w*)\b.*\b(?:cobro|cobros|solicitud|codi|qr|pesos|\d+|precio|para|cliente|pago)\b|\bcobrar(?:le)?\b.*\b(?:codi|qr|pesos|\d+|por|a)\b/,
  agreementToday: /\b(?:acuerdos?|compromisos?|prometi\w* pagar|cuotas?)\b.*\b(?:hoy|agenda|consulta\w*)\b|\b(?:consulta\w*|muestra\w*|revisa\w*|ver)\b.*\b(?:acuerdos?|compromisos?)\b/,
  agreementOverdue: /\b(?:acuerdos?|compromisos?|cuotas?)\b.*\b(?:venc\w*|atras\w*)\b/,
  agreementReminder: /\b(?:prepara\w*|redacta\w*|haz\w*)\b.*\brecordatorio\b/,
  agreementPromise: /\b(?:prometi\w* pagar|compromet\w* a pagar|promesa de pago|acuerdo de pago)\b/,
  agreementPlan: /\b(?:divide\w*|reparte\w*|plan de pagos)\b.*\b(?:adeudo|pagos?|abonos?|cuotas?)\b/,
  agreementChange: /\b(?:cambia\w*|reprograma\w*|modifica\w*)\b.*\b(?:acuerdo|fecha de pago)\b/,
};

export function supportsOperation(text: string, operation: Operation) {
  return evidence[operation].test(instructionKey(text));
}

export function hasDomainContext(text: string) {
  return /\b(?:vark|codi|qr|verify|cobro|cobros|adeudo|adeudos|abono|abonos|acuerdo|acuerdos|ingresos?|estadistic\w*|saldos?|clientes?|negocio|pagos?|reportes?)\b/.test(instructionKey(text));
}

export function separateRequests(text: string) {
  return instructionKey(text).split(/(?:[;.!?]\s*|\b(?:y(?:\s+(?:ademas|luego|tambien))?|luego|ademas|despues)\s+)(?=(?:consulta|prepara|registra|dime|escribe|explica\w*|cuentame|traduce|haz\w*|genera\w*|calcula|resuelve|dame|crea)\b)/);
}

export function isGuidanceQuestion(text: string) {
  return /^(?:explica\w*|como\s+(?:puedo|se puede|se registra|se consulta|le hago para|funciona|sirve|uso|cobro)|que es|para que sirve|donde (?:veo|encuentro))\b/.test(instructionKey(text));
}
