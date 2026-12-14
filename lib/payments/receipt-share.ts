export const whatsappReceiptText = "Hola. Te comparto el recibo interno de tu pago verificado.";

export async function shareReceipt(target: Pick<Navigator, "canShare" | "share">, file: File) {
  const files = [file];
  try {
    if (!target.canShare?.({ files })) return "fallback";
    await target.share({ files, title: "Recibo VARK Verify", text: whatsappReceiptText });
    return "shared";
  } catch (error) {
    return error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "fallback";
  }
}
