import "server-only";
import { readPeyLiveConfig } from "./pey-config";

// Configuración secreta: solo servidor. Nunca usar NEXT_PUBLIC_ para estos valores.
export function peyLiveState() {
  return readPeyLiveConfig(process.env);
}

// Durante el piloto, solo el negocio autorizado por configuración puede generar cobros reales.
export function peyAvailableFor(business: string) {
  const state = peyLiveState();
  return state.enabled && state.config.pilotBusinessId === business.toLowerCase();
}
