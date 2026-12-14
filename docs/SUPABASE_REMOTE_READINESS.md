# Preparación de Supabase remoto para Amplify

Verificación del 9 de diciembre de 2026 sobre `release/aws-amplify`, base `b2b19974`. La CLI 3.5.0 autenticó y vinculó exclusivamente `vark-ai-dev`, referencia `qrtnlmbptazykbbraucz`, rama `production`. El identificador coincide con el host HTTPS de producción configurado. El vínculo está en una carpeta de auditoría ignorada por Git.

## Estado tras aplicar las migraciones

**Supabase está preparado para la primera vista previa de Amplify.** Se verificó el proyecto `vark-ai-dev`, referencia `qrtnlmbptazykbbraucz`, en la rama `production`. La validación todavía debe extenderse al dominio HTTPS y al entorno de ejecución de Amplify.

| Comprobación | Evidencia |
| --- | --- |
| Respaldo | Exportaciones lógicas separadas de esquema, datos y roles. Cifradas con Windows DPAPI antes de guardarlas fuera de Git. El descifrado requiere la cuenta de Windows que las protegió. Se verificó SHA-256 de las tres partes. |
| Restauración | Las tres partes se restauraron en un Supabase local aislado. La primera prueba encontró una restricción de la tabla administrada `storage.buckets_vectors`. La repetición con el administrador nativo del contenedor pasó y reprodujo los conteos del origen, sin ajustar permisos ni RLS. |
| Historial | El dry-run inmediatamente anterior confirmó las 29 migraciones previstas. Se aplicaron las 29, en el orden listado abajo. El historial remoto contiene las 29 y el dry-run posterior quedó vacío. |
| Esquema | Coincide con el local en el inventario comparado. Se verificaron 24 tablas públicas con RLS, 4 privadas, 97 rutinas, 7 triggers, 31 políticas, 256 columnas, 218 restricciones y 89 índices. La comparación incluyó firmas y huellas de rutinas, definiciones de triggers, expresiones de políticas, extensiones y permisos efectivos de esquema, tablas y ejecución de rutinas. |
| Cron y Realtime | `pg_cron` 1.6.4 quedó instalado. `vark-expire-payment-requests` está activo cada minuto y su última ejecución comprobada fue exitosa. La publicación de Realtime sigue vacía como en la referencia local. Cobros conserva el sondeo autenticado. |
| Seguridad y Data API | Auth devolvió 200 con la clave publicable y rechazó la lectura de usuario sin sesión con 401. La Secret Key moderna pasó en la Data API. Con consultas de cero filas, el servicio pudo consultar las 8 tablas para las que tiene permiso. Los otros accesos de servicio y los 24 accesos anónimos se rechazaron como se esperaba. |
| Aislamiento multiempresa | Pasaron 14 suites SQL y el recorrido de Auth y PostgREST con dos negocios ficticios en local. El remoto se verificó en solo lectura durante la comprobación posterior y conservó las políticas y permisos del esquema probado. |

La lista exacta a continuación corresponde al dry-run previo. Queda cotejar las variables de Amplify y ejecutar la prueba de Auth y acceso de extremo a extremo desde la primera vista previa autorizada.

## Catálogo y credenciales antes de aplicar

| Comprobación | Resultado |
| --- | --- |
| PostgreSQL | 17.12. Cero tablas, funciones, triggers de usuario, permisos de acceso a esas tablas y políticas de aplicación que auditar en `public` y los esquemas VARK. El único esquema de aplicación visible es `public`, vacío. |
| Auth | Cero cuentas existentes en `auth.users` y cero triggers de usuario observados en `auth`. |
| Extensiones | Instaladas `pg_stat_statements`, `pgcrypto`, `plpgsql`, `supabase_vault` y `uuid-ossp`. `pg_cron` 1.6.4 está disponible. La migración `20261203205710` lo instala y registra el trabajo de expiración. |
| Realtime | Existe `supabase_realtime`, sin tablas. Las migraciones actuales tampoco agregan `public.payment_requests` ni `public.pey_qr_attempts`. El cliente conserva el sondeo autenticado. |
| Secret Key | Una clave moderna del proyecto fue aceptada por Auth y por la raíz de la Data API con HTTP 200. `profiles` devolvió 404 y el catálogo confirma que aún no existe. El valor en el entorno de Amplify queda por cotejar. |
| Respaldos | La CLI reportó 0 respaldos físicos y PITR desactivado. Hace falta preparar y comprobar un respaldo lógico recuperable antes de aplicar. |

## Resultado exacto del dry-run remoto

`supabase db push --remote --dry-run --skip-vault` terminó con código 0 y `dryRun=true`. El historial remoto estaba vacío y su tabla seguía sin existir después de ese dry-run. **29 migraciones locales, 0 remotas y 29 pendientes**, sin seeds ni roles. Se verificaron los nombres, el orden y los bytes de los archivos revisados. El dry-run enumera el plan de aplicación. La ejecución del SQL se verificó previamente en el stack local aislado. [CLI de Supabase](https://supabase.com/docs/reference/cli/introduction)

```text
20261128002908_multiempresa_rls.sql
20261128004648_alta_negocio_y_proteccion_owner.sql
20261128043130_alta_inicial_idempotente.sql
20261128045223_clientes_multiempresa.sql
20261128051730_adeudos_abonos.sql
20261128184203_pey_webhook_events.sql
20261129033524_punto_de_cobro_universal.sql
20261129041842_vark_verify.sql
20261129190000_pey_codi_qr.sql
20261129191700_vark_pay_presentations.sql
20261129194337_vark_intelligence.sql
20261130003442_ai_supersede_proposals.sql
20261130050000_vark_confirm.sql
20261130060000_vark_voice_usage.sql
20261201025621_vark_acuerdos.sql
20261202193000_pey_api_key_default_account.sql
20261202203000_pey_credential_binding.sql
20261203194001_pey_qr_reconciliation_poll.sql
20261203195442_pey_verify_delivery_and_watch.sql
20261203205710_operacion_negocio_pr3.sql
20261203205713_reversion_abonos_pr3.sql
20261204023509_preferencias_usuario_pr7.sql
20261204024559_conteo_clientes_con_saldo_pr8.sql
20261204030614_pey_verify_status_retry.sql
20261204205900_ai_domain_gate.sql
20261204212900_workspace_operation_outcome.sql
20261205031000_vark_voice_remove_monthly_budget.sql
20261205210000_vark_customers_360.sql
20261205213000_preferencias_apariencia.sql
```

## Procedimiento utilizado y recuperación

1. Acordar ventana y custodio del respaldo. Con cero puntos físicos y PITR desactivado, generar un respaldo lógico en almacenamiento privado cifrado y fuera del repositorio. Usar `supabase db dump --remote --file <archivo-de-esquema>` para el esquema. Revisar el alcance de los esquemas administrados y capturar por separado las configuraciones de Auth, Realtime y otros componentes que el dump excluya. Si aparece información persistente antes de la ventana, incorporar su respaldo según el alcance autorizado y sin transferir fixtures. [Respaldos en Supabase](https://supabase.com/docs/guides/platform/backups)
2. Registrar la referencia, fecha, tamaño y hash del respaldo. Comprobar que se puede recuperar en un entorno aislado. Conservar el SQL del release y la lista de migraciones como referencia para la recuperación.
3. Confirmar de nuevo el destino de producción, el commit revisado y el mismo resultado del dry-run. Con aprobación explícita, aplicar con `supabase db push --remote --skip-vault`, sin opciones de seeds, roles ni reparación de historial.
4. Confirmar las 29 versiones aplicadas, un dry-run posterior vacío, tablas y RPC, RLS y grants, triggers, `pg_cron` y el trabajo de expiración. Si falla una migración, detener la promoción, consultar qué versiones y objetos quedaron aplicados y decidir entre una migración correctiva y restaurar el respaldo.
5. Cotejar URL, clave publicable y `SUPABASE_SERVICE_ROLE_KEY` en Amplify. Probar Auth, el aislamiento y Confirm en la vista previa con CoDi real apagado. Si se requiere Realtime desde el primer día, versionar y probar la inclusión de las dos tablas de Cobros y el filtrado por negocio. [Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)
