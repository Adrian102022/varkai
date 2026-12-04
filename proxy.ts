import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { supabaseConfig } from "@/lib/db/supabase/env";

const publicRoutes = ["/", "/registro", "/iniciar-sesion", "/recuperar-contrasena", "/verificar", "/auth/confirm", "/auth/confirm/error"];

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
