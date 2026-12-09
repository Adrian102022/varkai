import { closeSync, existsSync, openSync, readSync, statSync } from "node:fs";
import path from "node:path";
import { getVoicePhrase, type VoicePhraseId } from "./phrases.ts";

export type LibrarySpoken = {
  audioUrl: string;
  audioPhraseId: VoicePhraseId;
  type: "audio/mpeg";
  ms: 0;
  characters: 0;
  source: "library";
};

export function hasValidMp3Header(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 4) return false;
  const isId3 = bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33;
  const isMpegFrame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0;
  return isId3 || isMpegFrame;
}

export function phraseFilePath(id: VoicePhraseId, publicDir = path.join(process.cwd(), "public")): string | null {
  const entry = getVoicePhrase(id);
  if (!entry) return null;
  return path.join(/* turbopackIgnore: true */ publicDir, entry.path.replace(/^\/+/, ""));
}

export function hasValidPhraseAudioFile(id: VoicePhraseId, publicDir?: string): boolean {
  const filePath = phraseFilePath(id, publicDir);
  if (!filePath || !existsSync(/* turbopackIgnore: true */ filePath)) return false;
  try {
    const stat = statSync(/* turbopackIgnore: true */ filePath);
    if (!stat.isFile() || stat.size < 64) return false;
    const fd = openSync(/* turbopackIgnore: true */ filePath, "r");
    try {
      const header = new Uint8Array(4);
      const read = readSync(fd, header, 0, 4, 0);
      return read === 4 && hasValidMp3Header(header);
    } finally {
      closeSync(fd);
    }
  } catch {
    return false;
  }
}

/**
 * Resuelve un audio pregrabado de la biblioteca local si el archivo MP3 existe y es válido.
 * Si falta o está dañado devuelve null para que el flujo use ElevenLabs como fallback.
 */
export function resolvePhraseAudio(
  id: VoicePhraseId | undefined | null,
  options?: { publicDir?: string },
): LibrarySpoken | null {
  if (!id) return null;
  const entry = getVoicePhrase(id);
  if (!entry || !hasValidPhraseAudioFile(entry.id, options?.publicDir)) return null;
  return {
    audioUrl: entry.path,
    audioPhraseId: entry.id,
    type: "audio/mpeg",
    ms: 0,
    characters: 0,
    source: "library",
  };
}
