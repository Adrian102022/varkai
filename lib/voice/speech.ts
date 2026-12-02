// Texto hablado de VARK Voice. Solo transforma respuestas que el servidor ya generó:
// nunca crea un estado financiero, un importe ni una confirmación.
import type { Reply } from "../ai/contracts";

const maxSpeech = 240;
const phrases = { customer: "el alta del cliente", debt: "un adeudo", payment: "un abono", checkout: "un cobro", agreement: "la propuesta de acuerdo", reversal: "la reversión de un abono" } as const;

/** «550.00» → «550 pesos»; «19.05» → «19 pesos con 5 centavos». */
export function spokenMoney(amount: string) {
  const match = /^(\d{1,12})(?:\.(\d{2}))?$/.exec(amount.replace(/,/g, ""));
  if (!match) return amount;
  const pesos = BigInt(match[1]).toString();
  const cents = Number(match[2] ?? "0");
  const unit = pesos === "1" ? " peso" : " pesos";
  return pesos + unit + (cents ? " con " + cents + (cents === 1 ? " centavo" : " centavos") : "");
}

function spokenText(text: string) {
  return text.replace(/\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{2}))?(?:\s*MXN)?/g, (_, whole: string, cents?: string) =>
    spokenMoney(whole.replace(/,/g, "") + (cents ? "." + cents : ""))).replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
}

function brief(text: string) {
  const sentences = text.match(/[^.!?]+[.!?]?/g) ?? [text];
  let result = "";
  for (const sentence of sentences.slice(0, 2)) {
    if ((result + sentence).trim().length > maxSpeech) break;
    result += sentence;
  }
  return (result || text.slice(0, maxSpeech)).trim();
}

export function speechFor(reply: Reply, options: { simulation?: boolean; confirmation?: boolean } = {}) {
  const prefix = options.simulation ? "Simulación. " : "";
  if (reply.blocked) return prefix + "Bloqueé esa instrucción. Las operaciones se autorizan solo en la pantalla de confirmación.";
  if (reply.offer) {
    const amount = reply.offer.amount ? " de " + spokenMoney(reply.offer.amount) : "";
    const subject = reply.offer.kind === "customer" && reply.offer.customer ? "el alta de " + reply.offer.customer : phrases[reply.offer.kind];
    return prefix + "Preparé " + subject + amount + ". Revisa los datos para continuar.";
  }
  const text = spokenText(reply.message);
  // Para un resultado autorizado basta la primera frase: los detalles se leen en pantalla.
  return prefix + (options.confirmation ? brief(text.split(/(?<=[.!?])\s/)[0] ?? text) : brief(text));
}
