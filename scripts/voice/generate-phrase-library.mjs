// Generador de la biblioteca estática de frases pregrabadas de VARK Voice (ElevenLabs TTS).
// Uso: node --env-file=.env.local scripts/voice/generate-phrase-library.mjs [--force]
// No se ejecuta durante builds ni pruebas automatizadas; omite archivos MP3 válidos existentes.
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readElevenLabsConfig } from "../../lib/voice/config.ts";
import { synthesizeSpeech } from "../../lib/voice/elevenlabs.ts";
import { hasValidMp3Header, hasValidPhraseAudioFile, phraseFilePath } from "../../lib/voice/phrase-files.ts";
import { voicePhraseIds, voicePhraseLibrary } from "../../lib/voice/phrases.ts";

const force = process.argv.includes("--force");
const configState = readElevenLabsConfig({ ...process.env, VARK_VOICE_ENABLED: "1" });
if (!configState.enabled) {
  console.error("No se encontró una clave válida en ELEVENLABS_API_KEY (" + configState.reason + "). No se generaron archivos.");
  process.exit(2);
}

const results = [];
let totalCharactersSent = 0;
let totalProviderCharacters = 0;

for (const id of voicePhraseIds) {
  const entry = voicePhraseLibrary[id];
  const target = phraseFilePath(id);
  if (!target) throw new Error("Ruta inválida para frase " + id);

  if (!force && hasValidPhraseAudioFile(id)) {
    results.push({ id, status: "skipped_existing", file: entry.path });
    continue;
  }

  const synthesized = await synthesizeSpeech(
    { apiKey: configState.config.apiKey },
    {
      text: entry.text,
      voiceId: configState.config.voiceId,
      modelId: configState.config.modelId,
      outputFormat: configState.config.outputFormat,
    },
  );
  if (!synthesized.ok) {
    console.error("Error sintetizando frase " + id + ":", synthesized.error, synthesized.status ?? "");
    process.exit(3);
  }

  const bytes = new Uint8Array(synthesized.audio);
  if (bytes.byteLength < 64 || !hasValidMp3Header(bytes)) {
    console.error("Audio inválido devuelto por ElevenLabs para frase " + id);
    process.exit(4);
  }

  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, bytes);

  totalCharactersSent += synthesized.characters;
  totalProviderCharacters += synthesized.providerCharacters ?? synthesized.characters;
  results.push({
    id,
    status: "generated",
    file: entry.path,
    bytes: bytes.byteLength,
    charactersSent: synthesized.characters,
    providerCharacters: synthesized.providerCharacters ?? null,
    voiceId: configState.config.voiceId,
    modelId: configState.config.modelId,
  });
}

console.log(JSON.stringify({ results, totalCharactersSent, totalProviderCharacters }, null, 2));
