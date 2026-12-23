// HTML de la página "Negocios" (22-dic-2026). El aspecto es el del chat de websites.timewins.ai (TEMA_TW de chat/pagina.js),
// siempre en claro; el estilo y el código del navegador viven en negocios/estilo.css y negocios/cliente.js.
import fs from 'node:fs';
import { botonSalir } from '../cuentas/salir.js';
import { numeroIntiviso } from './arranque.js';
import { GIROS } from './negocios.js';

const lee = (f) => fs.readFileSync(new URL(`./negocios/${f}`, import.meta.url), 'utf8');
const CSS = lee('estilo.css'), JS = lee('cliente.js');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LOGO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="19" height="17" rx="4"/><path d="M2.5 8.5h19"/><polyline points="11.2 11 11.2 15.4 14.6 17.4"/><g fill="currentColor" stroke="none"><circle cx="6" cy="6.1" r="0.9"/><circle cx="8.8" cy="6.1" r="0.9"/><circle cx="11.6" cy="6.1" r="0.9"/></g></svg>';
const FUENTE = '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">';
const cabeza = (t) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="color-scheme" content="light"><title>${t} · websites.timewins.ai</title>${FUENTE}<style>${CSS}</style></head><body>`;
/** JSON dentro de una etiqueta <script>: ningún nombre de negocio puede cerrarla. */
export const jsonSeguro = (x) => JSON.stringify(x).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

/** Desde qué WhatsApp sale lo que se manda con los botones: abren el WhatsApp que tenga abierto quien los toca. */
export function saleDesde(numero, intiviso = numeroIntiviso()) {
  const d = (x) => String(x || '').replace(/\D/g, '').slice(-10);
  if (d(numero).length !== 10) return 'El WhatsApp que tengas abierto';
  return d(numero) === d(intiviso) ? `WhatsApp de Intiviso (${intiviso})` : `Tu WhatsApp (+52 ${d(numero).replace(/^(\d\d)(\d{4})(\d{4})$/, '$1 $2 $3')})`;
}

export function paginaNegocios({ items = [], cuenta = {}, whatsapp = null, promos = false } = {}) {
  const cfg = { items, giros: GIROS, sale: saleDesde(whatsapp), promos };
  return `${cabeza('Negocios')}
<header class="barra"><div class="w"><a class="marca" href="/negocios" aria-label="websites.timewins.ai">${LOGO}<b>websites.timewins.ai</b></a><div class="info"><b>Creador de sitios web</b><p>${esc(cuenta.email || cuenta.nombre || cuenta.telefono || '')}</p></div><a class="b2" href="/chat?nuevo=1">Nuevo negocio</a>${botonSalir({ clase: 'salir', claseBoton: 'b2' })}</div></header>
<main id="negocios">
<div class="w cab"><h1>Negocios con propuestas generadas</h1><div class="filtros"><input id="q" type="search" placeholder="Buscar" aria-label="Buscar por nombre" autocomplete="off"><select id="giro" aria-label="Giro"></select><select id="op" aria-label="Operadora"></select></div></div>
<nav class="etapas" aria-label="Etapas"><div class="w"><div id="tabs"></div></div></nav>
<div class="w"><div class="panel"><div class="que"><div><h2 id="queT" hidden></h2><p id="que"></p></div><div id="aparte"></div></div><div id="list" aria-live="polite"></div></div></div>
</main>
<p class="w pruebaL"><a class="enlace" href="/negocios/prueba">Negocio de prueba</a></p>
<div class="sig" id="sig" hidden><button class="b1" type="button" id="sigB"></button></div>
<dialog id="d" aria-labelledby="dn"></dialog>
<dialog id="v" class="ven" aria-labelledby="vt"></dialog>
<div id="toast" role="status" hidden><span></span><button class="b2" type="button">Deshacer</button></div>
<script type="application/json" id="cfg">${jsonSeguro(cfg)}</script>
<script>${JS}</script></body></html>`;
}

/** Página suelta con la misma barra (negocio de prueba). */
export const paginaSuelta = (titulo, cuerpo) => `${cabeza(titulo)}<header class="barra"><div class="w"><a class="marca" href="/negocios" aria-label="websites.timewins.ai">${LOGO}<b>websites.timewins.ai</b></a><div class="info"></div><a class="b2" href="/negocios">Negocios</a></div></header><main class="w"><div class="panel suelta">${cuerpo}</div></main></body></html>`;

/** Pestaña que se abrió para WhatsApp y no se pudo: dice por qué y cómo volver. */
export function paginaAviso(motivo, titulo = 'No se abrió WhatsApp', boton = 'Volver a la lista') {
  return `${cabeza(titulo)}<main class="w"><div class="panel vacio" style="margin-top:48px"><h2>${esc(titulo)}</h2><p>${esc(motivo)}</p><a class="b1" href="/negocios">${esc(boton)}</a></div></main></body></html>`;
}
