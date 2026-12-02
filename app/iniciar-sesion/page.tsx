import Link from "next/link";
import { Suspense } from "react";
import { AuthFrame, AuthLoading } from "@/components/auth/auth-frame";
import LoginForm from "./LoginForm";
import { metadata } from "./metadata";

export { metadata };

export default function IniciarSesionPage() {
  return (
    <AuthFrame
      title="Iniciar sesión"
      description="Entra con el correo de tu cuenta."
      context="access"
      headerAction={<Link href="/registro" className="ui-button ui-button-secondary">Crear cuenta</Link>}
    >
      <Suspense fallback={<AuthLoading />}>
        <LoginForm />
      </Suspense>
    </AuthFrame>
  );
}
