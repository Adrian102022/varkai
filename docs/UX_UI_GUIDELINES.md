# Guía UX/UI

- Prioriza la tarea del comerciante. Agrupa cada control con su etiqueta, su estado y el mensaje que ayuda a recuperarse de un error. Usa alineación y espacio para relacionarlos.
- Diseña primero para móvil. En la prueba del Día 1, el botón principal y el enlace de acceso directo tienen un mínimo de 48 píxeles CSS de alto.
- Usa palabras que un comerciante diría en México. Mantén útiles las acciones en texto, como **Activar micrófono** y **Detener dictado**. Si falla el dictado, explica qué pasó y cómo seguir escribiendo.
- Conserva el campo editable mientras funciona el micrófono. Indica cuándo empieza y termina la escucha y anuncia los cambios de estado con una región `role="status"`.
- Usa WCAG 2.2 AA como objetivo. Revisa contraste, orden de foco, uso por teclado, etiquetas visibles, reflujo y anuncios con lector de pantalla. Los mensajes deben entenderse sin depender del color. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- Cuando exista un flujo financiero, muestra el resumen exacto antes de pedir confirmación. Usa el estado verificado por el servidor para informar el resultado.
- Ofrece retroalimentación breve al pulsar, cargar o cambiar de sección. Mantén el foco en un destino útil cuando se agrega o quita una fila. Con `prefers-reduced-motion` conserva la misma información y las mismas acciones. [VARK Motion System](VARK_MOTION_SYSTEM.md)
