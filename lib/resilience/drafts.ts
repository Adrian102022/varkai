const prefix = "vark-draft:v1:";
export const draftLifetime = 24 * 60 * 60 * 1000;
const maximumSize = 24_000;
const oldPrefixes = ["vark-intelligence:", "vark-assistant-chat:", "vark-checkout:"];

export function draftKey(user: string, business: string, form: string) {
  if (!user || !business || !form) return "";
  return prefix + [user, business, form].map(encodeURIComponent).join(":");
}

export function packDraft(value: unknown, now = Date.now()) {
  return JSON.stringify({ expires: now + draftLifetime, value });
}

export function unpackDraft(raw: string | null | undefined, now = Date.now()): unknown {
  if (!raw || raw.length > maximumSize) return;
  try {
    const item = JSON.parse(raw);
    if (typeof item?.expires !== "number" || item.expires <= now || item.expires > now + draftLifetime) return;
    return item.value;
  } catch {
    return;
  }
}

export function readDraft(key: string) {
  try { return key ? sessionStorage.getItem(key) ?? "" : ""; } catch { return ""; }
}

export function writeDraft(key: string, raw: string) {
  if (!key || raw.length > maximumSize) return false;
  try {
    if (raw) sessionStorage.setItem(key, raw);
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function clearWorkspaceStorage() {
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (key.startsWith(prefix) || oldPrefixes.some(old => key.startsWith(old))) sessionStorage.removeItem(key);
    }
  } catch { /* Storage may be disabled. */ }
}
