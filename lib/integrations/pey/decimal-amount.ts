// Conserva el importe recibido sin redondearlo al convertir JSON a Number.
export function decimalAmount(source: string | undefined) {
  const match = source?.match(/^(\d+)(?:\.(\d+))?(?:e([+-]?\d+))?$/i);
  if (!match) return null;

  const [, whole, fraction = "", exponent = "0"] = match;
  const significant = (whole + fraction).replace(/^0+/, "");
  const digits = significant.replace(/0+$/, "");
  const scale = fraction.length - Number(exponent) - (significant.length - digits.length);
  if (!digits || !Number.isSafeInteger(scale) || scale > 2 || digits.length - scale > 12) return null;

  if (scale <= 0) return digits + "0".repeat(-scale) + ".00";
  const padded = digits.padStart(scale + 1, "0");
  return padded.slice(0, -scale) + "." + padded.slice(-scale).padEnd(2, "0");
}
