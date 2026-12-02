import "server-only";
import QRCode from "qrcode";
import { localQrText } from "./presentation";
import type { PaymentRequest, QrAttempt } from "./requests";

export async function readPayQrImage(request: PaymentRequest, attempt: QrAttempt | null) {
  if (request.provider === "pey" && attempt?.status !== "created") return null;
  if (attempt?.qr_image) return "data:image/png;base64," + attempt.qr_image;
  const value = request.provider === "local" ? localQrText(request.id) : attempt?.qr_string;
  if (!value) return null;
  try {
    return await QRCode.toDataURL(value, { width: 512, margin: 4, errorCorrectionLevel: "M" });
  } catch {
    return null;
  }
}
