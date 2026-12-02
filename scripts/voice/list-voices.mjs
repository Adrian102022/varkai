// Consulta de solo lectura de las voces en español disponibles para la cuenta de Cartesia. No consume créditos de síntesis.
// Uso: node --env-file=.env.local scripts/voice/list-voices.mjs
// Elige una voz y guárdala en CARTESIA_VOICE_ID. No se clonan voces ni se inventan identificadores.
import { listSpanishVoices } from "../../lib/voice/cartesia.ts";

const apiKey = process.env.CARTESIA_API_KEY?.trim();
if (!apiKey || !/^sk_car_\S+$/.test(apiKey)) {
  console.error("Falta CARTESIA_API_KEY. No se hizo ninguna consulta.");
  process.exit(2);
}
const result = await listSpanishVoices({ apiKey });
if (!result.ok) {
  console.error("Cartesia no devolvió las voces:", result.error, result.status ?? "");
  process.exit(3);
}
const mexican = result.voices.filter(voice => voice.locales.some(locale => /^es[-_]MX$/i.test(locale)));
const list = mexican.length ? mexican : result.voices;
console.log(mexican.length ? "Voces con acento es-MX:" : "No hay voces marcadas es-MX; se muestran todas las de español:");
for (const voice of list) console.log([voice.id, voice.name, voice.gender ?? "—", voice.locales.join(" ") || "es"].join(" · "));
