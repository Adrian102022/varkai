import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseConfig } from "@/lib/db/supabase/env";
import { requestDeadline, serviceUnavailable } from "@/lib/resilience/connection";

const publicRoutes = ["/", "/terminos", "/privacidad", "/registro", "/iniciar-sesion", "/recuperar-contrasena", "/reenviar-confirmacion", "/verificar", "/auth/confirm", "/auth/confirm/error", "/voice/pcm-capture.js", "/manifest.webmanifest", "/vark-sw.js", "/vark-offline.html", "/vark-offline.js", "/vark-192.png", "/vark-512.png", "/icon.svg", "/opengraph-image", "/llms.txt", "/robots.txt", "/sitemap.xml"];

export async function proxy(request: NextRequest) {
  const url = request.nextUrl;
  const path = url.pathname;

  if (publicRoutes.includes(path)) {
    return NextResponse.next({ request });
  }

  // Si no hay configuración de Supabase, permitir acceso (modo desarrollo)
  if (!supabaseConfig) {
    return NextResponse.next({ request });
  }

  const { url: supabaseUrl, key } = supabaseConfig;
  let response = NextResponse.next({ request });
  const authHeaders = new Headers();

  const supabase = createServerClient(supabaseUrl, key, {
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.any(
      [request.signal, ...(init?.signal ? [init.signal] : []), AbortSignal.timeout(requestDeadline)],
    ) }) },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        const updatedResponse = NextResponse.next({ request });
        for (const cookie of response.cookies.getAll()) updatedResponse.cookies.set(cookie);
        for (const { name, value, options } of cookiesToSet) {
          updatedResponse.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers)) authHeaders.set(key, value);
        response = updatedResponse;
      },
    },
  });

  // Verificar usuario
  const { data: { user }, error } = await supabase.auth.getUser();
  if (serviceUnavailable(error)) {
    if (request.headers.has("next-action") || request.headers.get("rsc") === "1") {
      return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.rewrite(new URL("/vark-offline.html", request.url), {
      status: 503, headers: { "Cache-Control": "no-store" },
    });
  }

  // Estas acciones validan la sesión y devuelven la redirección al cliente de Next.js.
  const workspaceAction = (path === "/app/clientes" || path === "/app/adeudos")
    && request.method === "POST"
    && request.headers.has("next-action");

  if ((!user || error) && path !== "/actualizar-contrasena" && !workspaceAction) {
    const signInUrl = new URL("/iniciar-sesion", request.url);
    signInUrl.searchParams.set("next", path);
    const redirectResponse = NextResponse.redirect(signInUrl);
    for (const cookie of response.cookies.getAll()) redirectResponse.cookies.set(cookie);
    response = redirectResponse;
  }

  for (const [key, value] of authHeaders) response.headers.set(key, value);
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|icon\\.svg|opengraph-image|sitemap\\.xml|robots\\.txt|llms\\.txt|api/.*).*)",
  ],
};
