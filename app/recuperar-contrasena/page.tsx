import { AuthFrame } from "@/components/auth/auth-frame";
import PasswordResetForm from "./PasswordResetForm";
import { metadata } from "./metadata";

export { metadata };

export default function RecuperarContrasenaPage() {
  return (
    <AuthFrame
      title="Recuperar contraseña"
      description="Te enviaremos un enlace al correo de tu cuenta."
    >
      <PasswordResetForm />
    </AuthFrame>
  );
}
