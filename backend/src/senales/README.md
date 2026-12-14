# Señales de compra (14-dic-2026)

Piezas separadas para detectar empresas con una señal de compra y llevarlas a ventas. Cada pieza se usa sola:

| Pieza | Archivo | Qué hace |
|---|---|---|
| Fuentes | `fuentes/adzuna.js`, `fuentes/jooble.js`, `fuentes/apollo.js` | Buscan vacantes y las devuelven en un formato común (`vacante`). Adzuna y Jooble son APIs gratis; Apollo es opcional y gasta créditos. |
| Filtro | `filtro.js` | Junta vacantes por empresa y descarta reclutadoras, "confidencial" y empresas grandes. Opcional: Claude estima el tamaño. |
| Memoria | `memoria.js` | Recuerda qué empresas ya se avisaron para no repetirlas (`prospeccion.senales`). |
| Alta en GHL | `ghl.js` | Crea el contacto de una empresa en una subcuenta de GoHighLevel, sin teléfono ni correo (ningún workflow le escribe). |
| Aviso | `aviso.js` | Manda un texto al Telegram interno de Sebastián. |
| Scout de vacantes | `scout.js` | Une las piezas: vacantes de manager/ventas → filtro → memoria → GHL → Telegram. Corre a las 11 am (hora de México) solo con el interruptor `scout_vacantes` encendido. |

Formato común de una vacante:
`{ fuente, empresa, puesto, ubicacion, fecha, liga, descripcion }`

Variables: `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `JOOBLE_API_KEY` (`JOOBLE_HOST`, por omisión `mx.jooble.org`), `APOLLO_API_KEY` (opcional),
`GHL_PIT_PROSPECTOS` y `GHL_LOCATION_ID_PROSPECTOS` (subcuenta timewins.ai), `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID`.

Rutas: `GET /senales/v1/estado` (conteos, sin datos) y `POST /senales/v1/scout/pasada` con la llave del servicio
(`{ "seco": true }` busca y filtra sin tocar GHL ni Telegram).
