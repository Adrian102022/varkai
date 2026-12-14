// VARK Voice 2.0 · genera el audio de prueba del benchmark de reconocimiento. Frases ficticias.
// Uso: node --no-warnings --env-file=.env.local scripts/benchmark/voice2-audio.mjs [--dir=build/voice2-bench/audio]
// Sintetiza con la voz de producción (ElevenLabs, Diana, eleven_multilingual_v2) y crea, con ffmpeg:
//   <id>.wav        16 kHz mono PCM, limpio
//   <id>-ruido.wav  el mismo audio con ruido de mostrador (~12 dB SNR)
//   pausa-*.wav     instrucciones con una pausa real a mitad de la frase
// Nunca imprime claves. El audio queda en build/ (fuera de Git).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { readElevenLabsConfig } from "../../lib/voice/config.ts";
import { synthesizeSpeech } from "../../lib/voice/elevenlabs.ts";
import { paused, spoken } from "./voice2-corpus.mjs";

const dir = resolve(process.argv.find(item => item.startsWith("--dir="))?.slice(6) ?? "build/voice2-bench/audio");
mkdirSync(dir, { recursive: true });
const state = readElevenLabsConfig(process.env);
if (!state.enabled) throw new Error("ElevenLabs no está configurado: " + state.reason);
const ffmpeg = (...args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);

let characters = 0;
async function synth(id, text) {
  const mp3 = resolve(dir, id + ".mp3");
  if (!existsSync(mp3)) {
    const result = await synthesizeSpeech({ apiKey: state.config.apiKey }, { text, voiceId: state.config.voiceId, modelId: state.config.modelId, outputFormat: state.config.outputFormat });
    if (!result.ok) throw new Error("ElevenLabs: " + result.error);
    writeFileSync(mp3, Buffer.from(result.audio));
    characters += text.length;
  }
  return mp3;
}

for (const row of spoken) {
  const mp3 = await synth(row.id, row.text);
  ffmpeg("-i", mp3, "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", resolve(dir, row.id + ".wav"));
  ffmpeg("-i", resolve(dir, row.id + ".wav"), "-f", "lavfi", "-i", "anoisesrc=color=brown:amplitude=0.06:sample_rate=16000",
    "-filter_complex", "[0][1]amix=inputs=2:duration=first:normalize=0", "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", resolve(dir, row.id + "-ruido.wav"));
}
for (const row of paused) {
  const pieces = [];
  for (const [index, part] of row.parts.entries()) {
    const mp3 = await synth(row.id + "-" + index, part);
    const wav = resolve(dir, row.id + "-" + index + ".wav");
    ffmpeg("-i", mp3, "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", wav);
    pieces.push(wav);
  }
  const silence = resolve(dir, row.id + "-silencio.wav");
  ffmpeg("-f", "lavfi", "-i", "anullsrc=r=16000:cl=mono", "-t", String(row.pauseMs / 1000), "-sample_fmt", "s16", silence);
  ffmpeg("-i", pieces[0], "-i", silence, "-i", pieces[1], "-filter_complex", "[0][1][2]concat=n=3:v=0:a=1", "-ac", "1", "-ar", "16000", "-sample_fmt", "s16", resolve(dir, row.id + ".wav"));
}
console.log(JSON.stringify({ dir, files: spoken.length * 2 + paused.length, elevenLabsCharacters: characters, voice: "Diana (producción)", model: state.config.modelId }));
