# Rendimiento local

## Resultados del 2 de diciembre de 2026

El conteo de clientes con saldo se calcula en una consulta de PostgreSQL bajo RLS. Se probó con 260 adeudos de una sola ficha, un cliente adicional con saldo, un cliente liquidado y una cuenta de otro negocio.

La tarjeta de Intelligence se trasladó al grupo de Resumen que carga junto a las métricas. Antes aparecía bajo el esqueleto y se desplazaba al llegar las listas. Chromium atribuyó a esa tarjeta un CLS de 0.148 en la prueba móvil. Después del ajuste, la repetición obtuvo CLS de 0 en Resumen.

| Página | LCP local | CLS local | Carga HTTP p95 |
| --- | ---: | ---: | ---: |
| Portada | 156 ms | 0 | 50 ms |
| Resumen autenticado | 140 ms | 0 | 234 ms |

Se usó el build de producción en loopback, Chromium a 390 × 844 px, CPU a 4 veces más lenta y red emulada con 80 ms de latencia para métricas de navegador. La carga HTTP se midió por separado, con 60 solicitudes y concurrencia 6 por ruta. Las 120 respuestas fueron HTTP 200. La muestra final no registró una interacción con duración suficiente para estimar INP. No hay mediciones de campo ni en teléfonos físicos. [Web Vitals](https://web.dev/articles/vitals)

## Repetición

Compila con `npm run build` e inicia localmente con `npm start`. Ejecuta `node scripts/performance/load-local.mjs http://127.0.0.1:3000/ 60 6`. Para probar Resumen, usa `/app` y pasa una cookie de una cuenta ficticia mediante `VARK_LOAD_TEST_COOKIE`. El script solo admite loopback y devuelve un código distinto de cero si hay errores o redirecciones.

Las pruebas de Pay, Acuerdos e Intelligence admiten `VARK_TEST_SUPABASE_URL` para un stack local con otro puerto. En la revisión pasaron 101 pruebas de Node, incluidas esas integraciones, más el chequeo de contraste, SQL y el build de Turbopack. La prueba de huellas históricas del benchmark quedó fuera de esa corrida porque la copia publicada de `scoring.mjs` no coincide con el manifiesto.

## Integración del 3 de diciembre de 2026

La compilación con Webpack se midió en Supabase Local con datos ficticios. En loopback, con 60 solicitudes y concurrencia seis por ruta, todas las respuestas fueron HTTP 200. La portada registró 39 ms p50 y 126 ms p95. El Resumen autenticado registró 311 ms p50 y 422 ms p95. La prueba mide la respuesta HTTP completa. Los valores de CLS y LCP que aparecen arriba corresponden a la corrida de origen.
