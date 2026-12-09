import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";

export const metadata = {
  title: "Verificar enlace - VARK AI",
  robots: { index: false, follow: false },
};

function errorMessage(code: string | string[] | undefined) {
  switch (code) {
    case "invalid_link":
      return "Faltan datos para verificar el enlace. Solicita otro o vuelve a abrir el enlace completo del correo.";
    case "otp_expired":
      return "El enlace caducó o ya se usó. Si tu cuenta ya está confirmada, puedes iniciar sesión.";
    case "pkce_unavailable":
      return "Abre el enlace en el navegador donde lo solicitaste, o solicita un correo nuevo.";
    case "rate_limited":
      return "Se alcanzó un límite de intentos. Espera antes de volver a intentarlo.";
    case "verification_timeout":
      return "La verificación tardó demasiado. Intenta iniciar sesión o solicita otro enlace.";
    case "session_missing":
      return "No se abrió una sesión. Intenta iniciar sesión o solicita otro enlace.";
    default:
      return "No pudimos verificar el enlace. Solicita otro e inténtalo de nuevo.";
  }
}

export default async function ConfirmErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string | string[]; flow?: string | string[] }>;
}) {
  const { code, flow } = await searchParams;
  const recovery = flow === "recovery";
  const message = recovery && code === "otp_expired"
    ? "El enlace caducó o ya se usó. Solicita uno nuevo para cambiar tu contraseña."
    : errorMessage(code);

  return (
    <AuthFrame title={recovery ? "Enlace de recuperación" : "Enlace de confirmación"}>
      <div className="space-y-3">
        <p className="ui-alert ui-alert-error" role="alert">{message}</p>
        <Link href={recovery ? "/recuperar-contrasena" : "/reenviar-confirmacion"}
          className="ui-button ui-button-primary w-full justify-center">
          {recovery ? "Solicitar enlace de recuperación" : "Reenviar correo de confirmación"}
        </Link>
        <Link href="/iniciar-sesion" className="ui-button ui-button-ghost w-full justify-center">Iniciar sesión</Link>
      </div>
    </AuthFrame>
  );
}
