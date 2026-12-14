import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { termsVersion } from "@/lib/legal/versions";

export const metadata = { title: "Términos y condiciones · VARK AI" };

const sections: LegalSection[] = [
  { title: "Servicio y costo del piloto", paragraphs: [
    "VARK AI permite administrar clientes, adeudos, acuerdos y abonos, y preparar y dar seguimiento a solicitudes CoDi. El piloto es gratuito y VARK AI no cobra comisiones propias. Cualquier cargo aplicable de un tercero se rige por sus propias condiciones y es distinto de una comisión de VARK AI. Antes de cualquier cambio de precio de VARK AI informaremos las condiciones aplicables.",
  ] },
  { title: "Cuenta y uso del negocio", paragraphs: [
    "Protege tus credenciales y revisa en qué negocio estás antes de guardar, exportar o confirmar información. La persona propietaria del negocio gestiona los permisos de su equipo. Usa el servicio para operaciones lícitas y registra datos de terceros solo si cuentas con la base legal correspondiente. Informa a tus clientes sobre el uso de sus datos cuando te corresponda.",
  ] },
  { title: "Voz, texto e inteligencia artificial", paragraphs: [
    "Puedes escribir o dictar una instrucción. Revisa la transcripción y los datos que el asistente propone. La autorización de una solicitud desde el asistente requiere revisar y confirmar la operación en VARK Confirm. Antes de confirmar un cobro comprueba el importe, el concepto y el adeudo al que se aplicará, cuando corresponda.",
  ] },
  { title: "Solicitudes CoDi, pagos y aclaraciones", paragraphs: [
    "Generar un QR crea una solicitud de cobro. El pago lo realiza el pagador a través de su institución financiera. Pey provee la integración y VARK Verify consulta y concilia la evidencia disponible. VARK AI presenta los estados y aplica el resultado validado al registro del negocio. Una solicitud puede vencer o quedar en revisión. Si el resultado es incierto, consulta el folio existente antes de emitir otra solicitud.",
    "El comercio atiende las aclaraciones, cancelaciones y devoluciones de su venta según corresponda. La institución financiera y Pey atienden las operaciones de su competencia. Mexvark atiende las incidencias propias de VARK AI por el correo de soporte indicado arriba. Estos términos respetan los derechos y responsabilidades que establezca la ley aplicable.",
  ] },
  { title: "Baja, datos y cambios", paragraphs: [
    "Puedes solicitar la baja o ayuda para consultar tu información por correo. La baja se tramita conforme a las obligaciones de conservación aplicables y a los derechos descritos en el Aviso de privacidad. Publicaremos los cambios a estos términos con su versión y comunicaremos los cambios sustanciales por la aplicación o por correo. Solicitaremos una nueva aceptación cuando corresponda.",
  ] },
];

export default function TermsPage() {
  return <LegalPage title="Términos y condiciones" version={termsVersion} sections={sections} />;
}
