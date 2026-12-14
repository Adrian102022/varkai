import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { decimalAmount } from "../integrations/pey/decimal-amount.ts";

type ReceiptPayment = {
  provider: string; state: string; reference: string; currency: string;
  amount: string; sale_amount: string; debt_amount: string; confirmed_at: string | null;
};
type ReceiptEvidence = { amount: string; currency: string; paid_at: string; outcome: string };

export function verifiedReceiptData(payment: ReceiptPayment | null, evidence: ReceiptEvidence | null, allowSimulation: boolean) {
  if (!payment || !evidence || payment.state !== "confirmed" || !payment.confirmed_at || evidence.outcome !== "applied"
    || payment.currency !== "MXN" || evidence.currency !== payment.currency
    || (payment.provider !== "pey" && !(allowSimulation && payment.provider === "local"))) return null;
  const amount = decimalAmount(payment.amount);
  const paidAt = new Date(evidence.paid_at);
  if (!amount || amount !== decimalAmount(evidence.amount) || !Number.isFinite(paidAt.getTime())) return null;
  return { reference: payment.reference, amount, paidAt, sale: payment.sale_amount, debt: payment.debt_amount,
    simulation: payment.provider === "local" };
}

type Receipt = NonNullable<ReturnType<typeof verifiedReceiptData>>;
const mxn = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short", timeZone: "America/Mexico_City" });
const ink = rgb(0.06, 0.18, 0.17);
const muted = rgb(0.28, 0.37, 0.34);
const accent = rgb(0.04, 0.38, 0.27);

function fit(value: string, font: PDFFont, size: number, width: number) {
  const charset = new Set(font.getCharacterSet());
  const plain = Array.from(value.normalize("NFC").replace(/\s+/g, " "), char =>
    charset.has(char.codePointAt(0)!) ? char : "?").join("");
  if (font.widthOfTextAtSize(plain, size) <= width) return plain;
  let end = 0;
  while (end < plain.length && font.widthOfTextAtSize(plain.slice(0, end + 1) + "…", size) <= width) end++;
  return plain.slice(0, end) + "…";
}

export async function renderReceiptPdf(business: string, receipt: Receipt, concept = "") {
  const pdf = await PDFDocument.create();
  pdf.setTitle("VARK Verify | Recibo de pago");
  pdf.setCreator("VARK AI");
  const page = pdf.addPage([420, 515]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const margin = 32;
  const width = 356;
  function draw(value: string, y: number, size = 12, font = regular, color = ink) {
    page.drawText(fit(value, font, size, width), { x: margin, y, size, font, color });
  }
  function row(label: string, value: string, y: number) {
    draw(label, y, 10, regular, muted);
    draw(value, y - 18, 13, bold);
  }
  page.drawRectangle({ x: 0, y: 383, width: 420, height: 132, color: rgb(0.91, 0.96, 0.93) });
  draw("VARK VERIFY", 478, 11, bold, accent);
  draw(receipt.simulation ? "Pago verificado · Simulación" : "Pago verificado", 440, 24, bold);
  draw(business, 409, 14);
  draw(mxn.format(Number(receipt.amount)) + " MXN", 331, 30, bold, accent);
  row("Fecha de pago · Ciudad de México", date.format(receipt.paidAt), 288);
  row("Referencia de la solicitud", receipt.reference, 239);
  row("Concepto", concept || "Sin concepto", 190);
  row("Venta o servicio", mxn.format(Number(receipt.sale)), 147);
  row("Aplicado a adeudo", mxn.format(Number(receipt.debt)), 103);
  page.drawLine({ start: { x: margin, y: 59 }, end: { x: 388, y: 59 }, thickness: 1, color: rgb(0.84, 0.88, 0.85) });
  draw("Recibo interno sin validez fiscal.", 34, 10, regular, muted);
  return pdf.save();
}
