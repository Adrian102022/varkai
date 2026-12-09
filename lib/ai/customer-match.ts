// Resolución determinista y fonética de nombres de clientes en español mexicano.
// Sin dependencias de red ni de base de datos; siempre se ejecuta sobre fichas del negocio activo.

export type CustomerCandidate = { id: string; name: string };

export type CustomerMatchResult<T extends CustomerCandidate> = {
  kind: "exact" | "suggest" | "ambiguous" | "not_found";
  candidates: T[];
};

const plainText = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Normalización fonética acotada para español mexicano (errores frecuentes de dictado y ortografía). */
export function phoneticSpanish(input: string): string {
  return plainText(input)
    .replace(/\bh/g, "")
    .replace(/v/g, "b")
    .replace(/z/g, "s")
    .replace(/c(?=[ei])/g, "s")
    .replace(/qu(?=[ei])/g, "k")
    .replace(/c(?=[aou\s]|$)/g, "k")
    .replace(/ll/g, "y")
    .replace(/g(?=[ei])/g, "j")
    .replace(/(.)\1+/g, "$1")
    .trim();
}

function levenshtein(a: string, b: string, maxDist = 2): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

// Variantes de transcripción observadas en el dictado. Solo producen sugerencias que el comerciante confirma.
const dictationVariants: Record<string, string> = { johan: "juan", yohan: "juan", jhon: "juan", marilla: "maria", mariya: "maria", maira: "maria" };

function tokenSimilar(queryToken: string, nameToken: string): boolean {
  if (queryToken === nameToken) return true;
  if (dictationVariants[queryToken] === nameToken) return true;
  const qp = phoneticSpanish(queryToken);
  const np = phoneticSpanish(nameToken);
  if (qp && qp === np) return true;
  const maxDist = Math.min(qp.length, np.length) >= 6 ? 2 : Math.min(qp.length, np.length) >= 4 ? 1 : 0;
  return maxDist > 0 && levenshtein(qp, np, maxDist) <= maxDist;
}

/**
 * Clasifica coincidencias dentro del directorio autorizado del negocio activo.
 * - `exact`: coincidencia exacta única (nombre completo, o nombre/apellido único sin ambigüedad).
 * - `ambiguous`: varias fichas coinciden y el usuario debe elegir.
 * - `suggest`: coincidencia aproximada o fonética que requiere confirmación explícita del usuario.
 * - `not_found`: ninguna ficha del negocio activo coincide.
 */
export function matchCustomerCandidates<T extends CustomerCandidate>(
  rawQuery: string,
  directory: readonly T[],
): CustomerMatchResult<T> {
  const query = plainText(rawQuery);
  if (!query || !directory.length) return { kind: "not_found", candidates: [] };

  // 1. Coincidencia exacta de nombre completo (ignorando acentos y mayúsculas)
  const exactFull = directory.filter(row => plainText(row.name) === query);
  if (exactFull.length === 1) return { kind: "exact", candidates: exactFull };
  if (exactFull.length > 1) return { kind: "ambiguous", candidates: exactFull };

  // 2. Coincidencia exacta por subcadena / token exacto (nombre de pila o apellido exacto)
  const queryTokens = query.split(" ").filter(Boolean);
  const exactTokenMatches = directory.filter(row => {
    const tokens = plainText(row.name).split(" ").filter(Boolean);
    return queryTokens.every(qt => tokens.includes(qt));
  });
  if (exactTokenMatches.length === 1) {
    // Si el usuario dio 1 token exacto (p. ej. "Morales") y es único, es coincidencia exacta.
    // Si dio 2+ tokens que omiten un segundo nombre (p. ej. "Rosa Castillo" para "Rosa Elena Castillo"),
    // se devuelve como sugerencia para confirmar.
    const rowTokens = plainText(exactTokenMatches[0].name).split(" ").filter(Boolean);
    const isSingleTokenExact = queryTokens.length === 1;
    const isContiguousFull = rowTokens.length === queryTokens.length;
    return {
      kind: isSingleTokenExact || isContiguousFull ? "exact" : "suggest",
      candidates: exactTokenMatches,
    };
  }
  if (exactTokenMatches.length > 1) {
    return { kind: "ambiguous", candidates: exactTokenMatches };
  }

  // 3. Coincidencia fonética / aproximada (errores de transcripción o pronunciación)
  const fuzzyMatches = directory.filter(row => {
    const rowTokens = plainText(row.name).split(" ").filter(Boolean);
    return queryTokens.every(qt => rowTokens.some(rt => tokenSimilar(qt, rt)));
  });
  if (fuzzyMatches.length === 1) return { kind: "suggest", candidates: fuzzyMatches };
  if (fuzzyMatches.length > 1) return { kind: "ambiguous", candidates: fuzzyMatches };

  // 4. Coincidencia por nombre de pila cuando el apellido dictado no coincide
  if (queryTokens.length >= 2 && queryTokens[0].length >= 4) {
    const givenMatches = directory.filter(row => {
      const firstToken = plainText(row.name).split(" ")[0] ?? "";
      return tokenSimilar(queryTokens[0], firstToken);
    });
    if (givenMatches.length >= 1) {
      return { kind: givenMatches.length === 1 ? "suggest" : "ambiguous", candidates: givenMatches };
    }
  }

  return { kind: "not_found", candidates: [] };
}
