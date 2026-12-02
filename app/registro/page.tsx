import Link from "next/link";
import { AuthFrame } from "@/components/auth/auth-frame";
import RegisterForm from "./RegisterForm";
import { metadata } from "./metadata";

export { metadata };

export default function RegistroPage() {
  return (
    <AuthFrame
      title="Crear cuenta"
      description="Confirma tu correo para empezar a usar tu espacio."
      context="access"
      headerAction={<Link href="/iniciar-sesion" className="ui-button ui-button-secondary">Iniciar sesión</Link>}
    >
      <RegisterForm />
    </AuthFrame>
  );
}
