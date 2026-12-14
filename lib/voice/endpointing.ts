// VARK Voice 2.0 · cuánto esperar antes de dar por terminada una instrucción hablada.
// Solo decide tiempos de captura; nunca interpreta la intención ni cambia el texto.

/** Silencio normal tras una frase cerrada. */
export const endpointMs = 1_200;
/** Silencio cuando la frase quedó abierta: termina en número, preposición o artículo («cobra trescientos…»). */
export const openEndpointMs = 2_200;

const openEnding = new RegExp(
  "(?:^|\\s)(?:de|del|a|al|por|con|para|y|o|en|la|el|los|las|un|una|unos|unas|que|mi|su|mil|cien|ciento|" +
    "\\p{L}*cientos|\\p{L}*cientas|\\p{L}*enta|veinti\\p{L}*|dieci\\p{L}*|diez|once|doce|trece|catorce|quince|veinte|" +
    "dos|tres|cuatro|cinco|seis|siete|ocho|nueve|\\d+)$",
  "u",
);

/** `true` si lo último que se oyó deja la frase abierta y conviene esperar un poco más. */
export function soundsUnfinished(text: string) {
  const tail = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\d\s]+/gu, " ").replace(/\s+/g, " ").trim();
  return Boolean(tail) && openEnding.test(tail);
}

export function silenceFor(text: string, base = endpointMs, open = openEndpointMs) {
  return soundsUnfinished(text) ? open : base;
}
