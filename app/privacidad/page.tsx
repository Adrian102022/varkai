import { LegalPage, type LegalSection } from "@/components/legal/legal-page";
import { privacyVersion } from "@/lib/legal/versions";

export const metadata = { title: "Aviso de privacidad integral · VARK AI" };

const sections: LegalSection[] = [
  { title: "A quién aplica y qué datos tratamos", paragraphs: [
    "Este aviso aplica a quienes usan una cuenta, a integrantes de un negocio y a clientes o pagadores cuyos datos intervienen en su operación. Tratamos correo, nombre, perfil, datos de acceso, membresías y roles. El comercio puede incorporar nombre, contacto, notas y datos de sus clientes. Los registros patrimoniales y financieros pueden incluir importes, conceptos, adeudos, saldos, acuerdos, abonos, solicitud CoDi, referencia de transacción, fechas, método, estado y evidencia normalizada. También se tratan datos técnicos de sesión, conexión, uso y diagnóstico.",
    "La voz es opcional. La usamos para dictar instrucciones, no como identificación biométrica. Evita introducir datos sensibles o innecesarios en notas, conceptos, voz o instrucciones.",
  ] },
  { title: "Para qué usamos los datos", paragraphs: [
    "Usamos los datos para crear y proteger cuentas, administrar accesos, gestionar clientes y adeudos, preparar solicitudes, cotejar pagos, resolver incidencias, atender derechos de privacidad y cumplir obligaciones aplicables. El tratamiento de datos financieros o patrimoniales requiere consentimiento expreso de la persona titular cuando lo exige la ley. La aceptación de quien registra la cuenta se refiere a sus propios datos de cuenta. Para los datos de clientes o pagadores, el comercio debe contar con la base legal aplicable, proporcionar su aviso y obtener consentimiento cuando corresponda.",
    "Este servicio no solicita consentimiento para publicidad ni utiliza la opción de voz como requisito para llevar la operación por escrito. Informaremos por separado cualquier finalidad adicional y cómo rechazarla cuando corresponda.",
  ] },
  { title: "Voz e inteligencia artificial", paragraphs: [
    "Vosk puede reconocer audio en el dispositivo. Web Speech usa las capacidades del navegador y puede enviar audio a su servicio de reconocimiento. Si eliges Cartesia y está habilitado, Cartesia recibe audio para transcribir. Puedes editar el dictado antes de enviarlo. El servidor puede guardar campos y extractos de instrucciones y respuestas como contexto de conversación. Si se habilita el procesamiento externo de IA, OpenRouter y el proveedor de inferencia pueden recibir la instrucción y el contexto necesario. Para respuestas habladas, ElevenLabs recibe texto para síntesis cuando corresponde. Puedes utilizar el teclado como alternativa.",
  ] },
  { title: "Proveedores que tratan datos por nuestra cuenta", paragraphs: [
    "Estos proveedores actúan como encargados: tratan los datos solo para prestar el servicio a VARK AI y no para finalidades propias. Supabase presta autenticación y base de datos. AWS Amplify presta alojamiento y ejecución web. Pey, operado por Koshi, recibe los datos necesarios para emitir y verificar solicitudes CoDi por cuenta de VARK AI. Cartesia, ElevenLabs y OpenRouter intervienen en las funciones de voz e IA descritas cuando están habilitadas. Algunos de estos servicios pueden procesar información fuera de México. Esta comunicación a encargados no es una transferencia y no requiere tu consentimiento.",
  ] },
  { title: "Transferencias de datos", paragraphs: [
    "VARK AI no vende datos ni los transfiere a terceros para que los usen con finalidades propias que requieran tu consentimiento. Por eso este aviso no te pide aceptar transferencias.",
    "Solo se realizan las transferencias que la ley permite sin consentimiento: a las instituciones financieras y a Pey cuando tratan para sus propias obligaciones los datos necesarios para ejecutar el pago que solicita el comercio, y a autoridades cuando una ley, una resolución o la defensa de un derecho lo exijan. Pey aplica su propio aviso a los datos que recaba directamente para sus finalidades. Si en el futuro se requiere una transferencia que necesite tu consentimiento, actualizaremos este aviso y lo solicitaremos antes de realizarla.",
  ] },
  { title: "Cookies, almacenamiento y conservación", paragraphs: [
    "Usamos cookies de autenticación para iniciar y mantener la sesión. El almacenamiento de sesión del navegador conserva borradores y datos de recuperación operativa; el almacenamiento del dispositivo puede guardar el modelo de reconocimiento local. Puedes administrar estos datos desde tu navegador. Limpiarlos puede cerrar la sesión o eliminar borradores.",
    "Conservamos cuentas y datos de clientes durante su uso operativo y mientras resulte necesario atender obligaciones o solicitudes. Los registros financieros y de conciliación se conservan conforme a las obligaciones aplicables y a la necesidad de preservar evidencia. Los contextos de IA, registros técnicos y respaldos se conservan mientras sean necesarios para su finalidad y su ciclo operativo. El vencimiento de una sesión o solicitud no implica la supresión de su registro. Al cancelar datos, aplicaremos bloqueo o supresión cuando proceda, considerando las obligaciones de conservación y el ciclo de las copias de respaldo.",
  ] },
  { title: "Derechos ARCO, revocación y limitación", paragraphs: [
    "Roberto Adrian Espinal Leaños, responsable de VARK AI, atiende personalmente las solicitudes de privacidad. Para ejercer acceso, rectificación, cancelación u oposición, revocar tu consentimiento o limitar el uso o divulgación, escribe a adrianleanos102@outlook.com. Incluye tu nombre, un medio de respuesta, el derecho que solicitas, una descripción de los datos y elementos para localizarlos. Si pides rectificación, indica los cambios y la documentación que los sustenta. Te indicaremos cómo acreditar tu identidad o representación de forma segura. Evita enviar contraseñas o información bancaria completa.",
    "Te comunicaremos la determinación en un plazo máximo de 20 días hábiles contados desde que recibamos la solicitud. Si procede, la haremos efectiva dentro de los 15 días hábiles siguientes a la fecha en que te comuniquemos la respuesta. Cuando las circunstancias del caso lo justifiquen, cada plazo puede ampliarse una sola vez por un periodo igual y te lo informaremos. Responderemos por el mismo medio en que recibamos la solicitud. El ejercicio de estos derechos es gratuito; solo podrían aplicarse costos de reproducción, copias o envío.",
    "Si no estás de acuerdo con la respuesta, puedes presentar una solicitud de protección de datos ante la Secretaría Anticorrupción y Buen Gobierno dentro de los 15 días hábiles siguientes a que te la comuniquemos. Si no recibes respuesta, puedes presentarla una vez vencido el plazo para responder.",
  ] },
  { title: "Cambios a este aviso", paragraphs: [
    "La versión vigente se publica en esta página. Comunicaremos los cambios sustanciales dentro de VARK AI o por correo y solicitaremos consentimiento nuevamente cuando lo requiera la ley.",
  ] },
];

export default function PrivacyPage() {
  return <LegalPage title="Aviso de privacidad integral" version={privacyVersion} sections={sections} />;
}
