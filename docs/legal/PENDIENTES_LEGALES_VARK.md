> **Borrador para validación.** No constituye un aviso vigente ni una declaración aprobada.

# Pendientes legales, verificaciones contractuales y riesgos (VARK AI)

**Fecha de levantamiento:** 2026-12-04
**Alcance:** Registro transparente de todo lo que falta definir, verificar contractualmente o corregir antes de lanzar VARK AI con usuarios reales o entregar la versión definitiva en el Hackatón México 2026.

---

## 1. Datos confirmados y datos todavía pendientes del responsable

### Datos ya confirmados e incorporados en los avisos de privacidad (2026-12-05)
- **Responsable (persona física):** Roberto Adrian Espinal Leaños.
- **Nombre comercial:** Mexvark (no es persona moral ni sociedad constituida).
- **Correo oficial de privacidad y ARCO:** `[canal ARCO reservado para la versión validada]` (asunto sugerido: `Solicitud de derechos ARCO - VARK AI`).
- **Domicilio:** pendiente de publicación en la versión validada.

### Datos todavía pendientes de confirmación humana
1. **Colonia y código postal del domicilio (si se requieren para completar el domicilio legal):** no se inventaron; confirmar si el responsable desea agregarlos en los avisos públicos.
2. **Canal de atención adicional (`[CANAL DE ATENCIÓN ADICIONAL, SI SE HABILITA]`):** opcional si además del correo electrónico se habilitará formulario web o teléfono.
3. **URL pública definitiva del aviso:** dominio real donde se publicarán `/privacidad` y `/privacidad/simplificado`.
4. **Política aprobada de retención y supresión:** plazos exactos (en meses o años) que el responsable autoriza para conservar cuentas, clientes, adeudos, pagos conciliados, logs de voz y respaldos.
5. **Licencia propia del repositorio VARK AI:** definir si el código se publicará bajo licencia abierta (p. ej. MIT o Apache-2.0) o se mantendrá propietario (`All Rights Reserved`), y reflejarlo en `package.json` y en un archivo `LICENSE`.
6. **Confirmación de colaboradores, Pull Requests y Bounties en el Portal del Hackatón:** confirmar que la declaración del responsable sobre la convocatoria no sustituye la verificación individual de contribuciones externas. En el repositorio Git local solo figuran `Adrian102022` y commits locales de `Codex <codex@local>`, pero el **PR #11** (abierto en GitHub como propuesta separada) o cualquier colaborador adicional del portal debe verificarse en cuanto a su estatus oficial en el portal y autorización/licencia antes de integrarse. Asimismo, confirmar si VARK AI participa o no en algún *Bounty*.

---

## 2. Verificaciones contractuales pendientes por proveedor (`[PENDIENTE DE VERIFICACIÓN CONTRACTUAL]`)

Ninguno de los siguientes puntos cuenta todavía con evidencia documental o contractual firmada dentro del repositorio:

| Proveedor | Qué debe verificarse antes de producción | Riesgo si no se verifica |
| --- | --- | --- |
| **ElevenLabs** | 1) Confirmar plan contratado. 2) Verificar en la consola (`Profile > Terms and Privacy > Data use`) que el uso de entradas/audios para entrenamiento de modelos esté **desactivado** (en planes de autoservicio viene activado por defecto). 3) Confirmar si se requiere plan Enterprise para Zero Retention Mode y firma de DPA. 4) Verificar derechos comerciales del plan sobre los 3 MP3 pregrabados en `public/audio/vark-voice/phrases/` (la licencia de uso comercial en ElevenLabs suele requerir plan de pago, no plan gratuito). | Alto: entrenamiento no autorizado con respuestas que mencionen clientes/importes o incumplimiento de licencia comercial en audios estáticos. |
| **Cartesia** | 1) Confirmar plan contratado y términos de retención de audio STT (`ink-2` / `ink-whisper`). 2) Verificar si se requiere plan Enterprise y firma de DPA para activar Zero Data Retention (ZDR). | Medio-Alto: retención temporal de audio de voz en servidores de terceros sin cobertura contractual documentada. |
| **OpenRouter y Fireworks AI** | 1) Confirmar en el panel de OpenRouter que la cuenta tiene ZDR habilitado a nivel de organización/clave y no guarda logs de prompts. 2) Verificar términos vigentes y DPA aplicables al enrutamiento `fireworks/flex` con `provider.zdr: true` y `data_collection: "deny"`. | Medio: dependencia exclusiva de cabeceras de API sin confirmación de configuración de cuenta ni DPA. |
| **Supabase (nube productiva)** | 1) Confirmar el proyecto remoto definitivo (`vark-ai-dev` u otro de producción) y la región AWS elegida. 2) Revisar/aceptar el DPA de Supabase y verificar política de retención de respaldos (backups). | Alto: imposibilidad de declarar con certeza la jurisdicción de almacenamiento de la base de datos. |
| **Pey (Koshi, S.A. de C.V.)** | 1) Confirmar aceptación formal de los Términos del API de Pey con la titularidad del responsable definitivo. 2) Verificar que la URL productiva de webhook no utilice ngrok con inspección habilitada y cuente con protocolo interno para reportar incidentes en <=24 horas. | Alto: incumplimiento contractual de la Cláusula 9 y riesgo operativo en conciliación CoDi. |
| **Hospedaje web productivo** | 1) Definir proveedor definitivo (p. ej. Vercel, Cloudflare, AWS u otro) ya que actualmente no hay despliegue productivo verificado. 2) Revisar su política de logs HTTP y firmar/aceptar su DPA. | Medio: ausencia de declaración del encargado de hospedaje web en el aviso publicado. |

---

## 3. Riesgos de privacidad, seguridad y cumplimiento detectados en la auditoría

1. **Ausencia de captura de consentimiento en interfaz y base de datos (`Prioridad Alta`):**
   - Actualmente `/registro` no muestra el aviso de privacidad simplificado ni registra aceptación expresa de tratamiento de datos financieros o patrimoniales.
   - *Mitigación recomendada:* Implementar las rutas `/privacidad` y `/privacidad/simplificado`, las casillas sin preselección y la tabla auditable `public.privacy_consents` descrita en `docs/legal/MATRIZ_TRATAMIENTO_DATOS.md`.
2. **Bloqueo técnico para eliminar cuentas creadoras de negocio (`Prioridad Media-Alta`):**
   - `public.businesses.created_by` y varias tablas financieras utilizan `references auth.users(id) on delete restrict`. Esto protege la integridad contable, pero impide ejecutar de manera directa una solicitud ARCO de cancelación o baja de cuenta sin un flujo previo de transferencia de propiedad o anonimización controlada.
   - *Mitigación recomendada:* Definir política legal de bloqueo/conservación fiscal y crear un procedimiento administrativo documentado para transferencia de `owner` y anonimización de perfil tras vencimiento de plazos legales.
3. **Historial activo del asistente en `sessionStorage` (`Prioridad Media`):**
   - `components/intelligence/assistant-provider.tsx` persiste temporalmente mensajes visibles del chat bajo `vark-assistant-chat:<userId>:<businessId>` en `sessionStorage`. Aunque se limpia al cerrar sesión (`clearWorkspaceStorage`) y al cerrar la pestaña, en mostradores compartidos donde el comercio deja la pestaña abierta sin cerrar sesión podría quedar visible el último intercambio.
   - *Mitigación recomendada:* Evaluar si conviene limitar el contenido persistido en `sessionStorage` o añadir expiración por inactividad corta en equipos compartidos.
4. **Posible inclusión de datos personales en `concept` enviado a Pey o texto enviado a ElevenLabs (`Prioridad Media`):**
   - `lib/integrations/pey/client.ts` envía el campo `concept` (hasta 40 caracteres) a Pey; si el comerciante escribe el nombre de su cliente en el concepto, dicho nombre viaja a Pey y aparece en la app bancaria del pagador. De forma similar, las respuestas habladas generadas por ElevenLabs pueden contener el nombre del cliente o el saldo consultado.
   - *Mitigación recomendada:* Mantener la divulgación explícita en los avisos de privacidad, recomendar conceptos descriptivos de venta/folio en lugar de datos personales innecesarios y asegurar el opt-out de entrenamiento en ElevenLabs.
5. **Dependencias transitivas con licencias copyleft débil (`Prioridad Baja / Control de cumplimiento`):**
   - `package-lock.json` contiene 27 paquetes transitivos bajo `LGPL-3.0-or-later` (`@img/sharp-*`, binarios opcionales de optimización de imágenes usados por Next.js) y `MPL-2.0` (`lightningcss` en compilación CSS y `axe-core` en herramientas de linting/auditoría).
   - *Mitigación recomendada:* No modificar archivos fuente internos de dichos paquetes (sin obligación de liberar código propio de VARK AI) y conservar sus avisos de licencia en despliegues y distribuciones.
6. **Variables heredadas en `.env.local` (`Prioridad Baja`):**
   - La auditoría de nombres de variables en `.env.local` (sin leer secretos) detectó claves heredadas que ya no están activas en el código (`FREELLMAPI_BASE_URL`, `FREELLMAPI_API_KEY`, `CARTESIA_TTS_MODEL`, `CARTESIA_VOICE_ID`).
   - *Mitigación recomendada:* Retirar las variables en desuso al preparar el entorno productivo para mantener inventario mínimo de credenciales.
7. **Revisión legal profesional obligatoria (`Prioridad Crítica antes de producción`):**
   - Estos documentos son borradores técnicos y jurídicos preparados para estructurar el cumplimiento de VARK AI. Deben ser revisados y aprobados por un abogado especialista en protección de datos personales en México antes de recabar datos reales de comercios y clientes finales, especialmente para confirmar la adecuación exacta al Reglamento o disposiciones secundarias que emita el Ejecutivo Federal tras la LFPDPPP de marzo de 2025.

---

## 4. Ruta recomendada antes de la entrega final y de producción

1. **Antes del cierre del Hackatón México 2026 (12 de diciembre de 2026):**
   - Llenar los marcadores de responsable en ambos avisos de privacidad o, si la demo opera únicamente con cuentas y datos ficticios, indicarlo explícitamente en las instrucciones de evaluación del portal.
   - Revisar `docs/hackathon/DECLARACION_COMPONENTES_PORTAL.txt`, confirmar número de integrantes y estatus de *Bounties*, y pegarlo en la entrega oficial del portal.
   - Verificar en el panel de ElevenLabs el plan activo (derechos comerciales sobre los 3 MP3) y desactivar el entrenamiento de modelos (`Data use`).
   - Definir la licencia del repositorio y agregar el archivo `LICENSE` correspondiente si se decide abrir el código.
2. **Antes de abrir VARK AI a comercios y datos reales en producción:**
   - Obtener validación de abogado especialista en LFPDPPP (2025) sobre los avisos y los Términos de Uso (incluida la cláusula responsable/encargado con cada comercio cliente).
   - Publicar `/privacidad` y `/privacidad/simplificado` e implementar la captura auditable de consentimientos (`public.privacy_consents`).
   - Desplegar en un entorno productivo definitivo (sin túneles ngrok), confirmar región AWS y DPA de Supabase, OpenRouter/Fireworks, Cartesia, ElevenLabs y proveedor de hospedaje.
   - Aprobar el calendario definitivo de retención, bloqueo y baja de cuentas, y resolver el flujo de transferencia/anonimización para `businesses.created_by`.

---

## 5. Implementación del Prompt 045 y conservación efectiva (13 de diciembre de 2026)

- **Publicado en código (checkout aislado, sin commit):** rutas públicas `/terminos` y `/privacidad` (versión `2026-12-13.1`, `lib/legal/versions.ts`), enlaces en portada, pantallas de acceso (registro, inicio de sesión y demás vistas con `AuthFrame`) y Acerca de VARK. El registro exige dos casillas separadas (términos y consentimiento de privacidad de la cuenta) y envía las versiones vigentes. La migración `20261214053638_legal_registration_acceptance.sql` guarda la aceptación con fecha del servidor en `vark_legal_private.registration_acceptances`, sin acceso para `anon` ni `authenticated`. Antes del primer uso del micrófono se muestra un aviso sobre qué motor recibe el audio y la alternativa por texto.
- **Fuente vigente:** los textos publicados viven en `app/terminos/page.tsx` y `app/privacidad/page.tsx`. `docs/TERMINOS_DE_USO.md` y los avisos de esta carpeta quedan como antecedentes de redacción y no sustituyen a las rutas públicas.
- **Conservación efectiva comprobada en las migraciones:** la única tarea programada (`pg_cron`, `vark-expire-payment-requests`) cambia el estado de solicitudes CoDi vencidas y no borra filas. No existe purga programada de conversaciones de IA, turnos, uso de voz, eventos de webhook, eventos de pago ni registros técnicos. El vencimiento de una sesión de IA no elimina sus registros. Las únicas eliminaciones son operativas (invitaciones, membresías y arrendamientos de sondeo de Verify).
- **Por eso los textos no prometen plazos.** El aviso describe conservación "mientras sea necesaria para su finalidad" y no ofrece eliminación automática, retención cero ni el plazo propuesto de 30 días.
- **Mecanismos que faltan implementar para poder ofrecer plazos:**
  1. Purga o anonimización programada de conversaciones de IA y registros técnicos (propuesta de 30 días), con pruebas y sin tocar registros financieros.
  2. Flujo de baja de cuenta y atención ARCO (hoy se atiende por correo), con bloqueo previo a la supresión y conservación de registros financieros conforme a las obligaciones aplicables.
  3. Decisión sobre la evidencia de aceptación: `registration_acceptances` usa `on delete cascade` con `auth.users`, así que eliminar un usuario elimina su evidencia.
  4. Reaceptación para cuentas registradas antes de la versión `2026-12-13.1` (no tienen aceptación registrada) y para futuros cambios de versión. Cambiar la versión exige actualizar `lib/legal/versions.ts` y la función del disparador en una nueva migración.
  5. Confirmar retención de respaldos y logs en Supabase y AWS Amplify, y los términos de ElevenLabs, Cartesia y OpenRouter (ver sección 2).
- **Plazos ARCO del aviso (20 y 15 días hábiles, autoridad SABG):** se tomaron de la verificación en fuentes oficiales registrada el 4 de diciembre de 2026. No se volvieron a cotejar contra el texto consolidado en esta sesión. Conviene revisarlos con la reforma al artículo 8 publicada el 14 de noviembre de 2025.