const appOrigin = "https://vark.invalid";

export function safeNextPath(next: string | null | undefined): string {
  if (!next?.startsWith("/") || next.startsWith("//")) return "/app";
  const destination = URL.parse(next, appOrigin);
  if (destination?.origin !== appOrigin || destination.pathname.startsWith("//")) return "/app";
  return destination.pathname + destination.search + destination.hash;
}
