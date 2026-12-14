export const payChannels = { qr: "QR CoDi", push: "Celular CoDi", link: "Enlace de pago" } as const;
export type PayChannel = keyof typeof payChannels;
export const publicConceptLimit = 40;

export function normalizePublicConcept(input: string, optional = false) {
  const concept = input.trim().replace(/\s+/gu, " ");
  return (optional || concept.length > 0) && [...concept].length <= publicConceptLimit ? concept : null;
}

export function mexicanPhone(input: string) {
  if (!/^[+0-9().\s-]+$/.test(input) || input.length > 35) return null;
  const normalized = input.replace(/[().\s-]/g, "").replace(/^\+52/, "");
  return /^[0-9]{10}$/.test(normalized) ? normalized : null;
}

export function parsePayPresentation(form: FormData) {
  const channel = form.get("pay_channel");
  const rawConcept = form.get("pay_concept");
  if (channel !== "qr" && channel !== "push" && channel !== "link") return { error: "Elige una modalidad de VARK Pay." };
  const concept = typeof rawConcept === "string" ? normalizePublicConcept(rawConcept, channel === "qr")
    : rawConcept === null && channel === "qr" ? "" : null;
  if (concept === null) return { error: "Escribe un concepto visible de hasta 40 caracteres." };
  const input = form.get("pay_phone");
  const phone = channel === "push" && typeof input === "string" ? mexicanPhone(input) : null;
  if (channel === "push" && !phone) return { error: "Escribe un número mexicano de 10 dígitos." };
  return { data: { channel, concept, phone } };
}

export function localQrText(request: string) {
  return "VARK-PAY|SIMULACION-NO-PAGABLE|" + request;
}

export function localPaymentLink(request: string) {
  return "https://vark-pay.invalid/demo/" + request;
}

const loopbackHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;
const loopbackAddress = /^(?:127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/i;

export function hasLocalPaymentOrigin(headers: Headers) {
  const host = headers.get("host");
  if (!host || !loopbackHost.test(host) || headers.has("forwarded")) return false;
  for (const name of ["x-forwarded-host", "x-original-host"]) {
    const values = headers.get(name);
    if (values && !values.split(",").every(value => loopbackHost.test(value.trim()))) return false;
  }
  const source = headers.get("x-forwarded-for");
  const origin = headers.get("origin");
  const protocol = headers.get("x-forwarded-proto");
  return (!source || source.split(",").every(value => loopbackAddress.test(value.trim())))
    && (!origin || origin.toLowerCase() === "http://" + host.toLowerCase())
    && (!protocol || protocol === "http");
}
