# Cómo se mejora solo el analizador

Una vez por semana Claude busca novedades, escoge **una** mejora, la prueba y la sube sin pedir permiso. Lo que sigue es lo que la detiene cuando sale mal. Nada de esto lo puede cambiar la mejora automática.

| Qué | Dónde |
|---|---|
| Lista de mejoras y su estado | `docs/analizador/mejoras.json` |
| Qué cambió, en palabras de quien lo usa | `docs/analizador/CAMBIOS.md` |
| Tope del mes, tope por estudio, qué se le puede pedir a ScrapeCreators y cuándo una versión es peor | `backend/src/mes/estudio/frenos.js` |
| Las dos medidas: acierto y casos revisados | `backend/src/mes/estudio/calidad.js` y `backend/test/analizador_oro.json` |
| Qué archivos puede tocar y qué no puede agregar | `.github/frenos-analizador.sh`, que corre en cada cambio con la copia de `main` |

## Cómo se sabe que una versión es mejor

1. **Casos revisados**: textos con la respuesta correcta puesta a mano. Tienen que salir todos bien y solo se pueden agregar más.
2. **Acierto**: con las publicaciones más viejas de cada cuenta aprende qué funciona y con las más nuevas se ve si le atinó. 1 es adivinar; 1.8 quiere decir que a las que puso arriba les fue 80% mejor que a las demás.
3. **Con los estudios de verdad**: al subir una versión nueva se vuelve a calcular lo ya leído, sin gastar. Si un estudio saca menos secciones o le atina 0.15 menos, ese estudio se queda como estaba y en el registro sale `EMPEORA`.

## Camino de una mejora

1. Rama `mejora-analizador/<nombre>`, una sola mejora, 250 líneas de programa como máximo, con su prueba nueva `backend/test/analizador_mejora_<nombre>.test.mjs`. Si cambia lo que se calcula, sube `VERSION_ANALISIS`.
2. Cambio propuesto con título `Mejora del analizador: <qué>`. Tienen que terminar bien **las dos** revisiones: `backend` y `frenos-analizador`.
3. Se junta con "squash" y se despliega el servicio `api`.
4. En el registro se buscan `[estudio] calidad en total`, `EMPEORA` y errores nuevos, y se abre la página de muestra.

## Marcha atrás

Rama `mejora-analizador/revertir-<sha del cambio>` con `git revert` de ese cambio y una línea en `CAMBIOS.md`. La revisión comprueba que quede todo exactamente como estaba. Los datos no se pierden: lo leído se guarda aparte y se vuelve a calcular con la versión que quede.
