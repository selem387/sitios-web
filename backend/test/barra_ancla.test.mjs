// 29-dic-2026: al tocar "Menú" en una propuesta se abría sola la ventana de "Pedir cambios" y la siguiente liga sacaba de la página.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { conBarraBorrador } from '../src/generador/barra_borrador.js';

function navegador() {
  const nodo = () => ({ style: { setProperty() {}, removeProperty() {} }, hijos: [], attrs: {}, classList: { add() {} }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute() {}, addEventListener() {}, appendChild(h) { this.hijos.push(h); return h; }, insertBefore(h) { this.hijos.push(h); return h; }, contains: () => false, querySelectorAll: () => [], querySelector: () => null, cloneNode: () => nodo(), remove() { cuerpo.hijos = cuerpo.hijos.filter((x) => x !== this); }, focus() {}, offsetHeight: 48 });
  const cuerpo = nodo(), oyentes = {}, entradas = [{ estado: null }]; let i = 0, salio = false;
  const avisar = (t, e) => (oyentes[t] || []).forEach((f) => f(e));
  const ctx = { navigator: {}, sessionStorage: { getItem: () => null, setItem() {} }, location: { pathname: '/p/x/1', search: '', href: 'https://x.test/p/x/1' }, getComputedStyle: () => ({}), requestAnimationFrame: (f) => f(), setTimeout: () => 0, scrollY: 0,
    addEventListener: (t, f) => { (oyentes[t] ||= []).push(f); },
    document: { head: nodo(), body: cuerpo, createElement: nodo, getElementById: (id) => cuerpo.hijos.find((x) => x.attrs.id === id) || null, addEventListener() {} },
    history: { replaceState: (s) => { entradas[i].estado = s; }, pushState: (s) => { entradas.splice(++i, Infinity, { estado: s }); }, back: () => atras() } };
  ctx.window = ctx; ctx.self = ctx; ctx.top = ctx;
  const atras = () => { if (i === 0) { salio = true; return; } i--; avisar('popstate', { state: entradas[i].estado }); };
  // Un navegador de verdad agrega una entrada sin estado y avisa con popstate al tocar una liga con #.
  const ancla = () => { entradas.splice(++i, Infinity, { estado: null }); avisar('popstate', { state: null }); };
  const html = conBarraBorrador('<html><body></body></html>', { acciones: { cambios: '/cambios' } });
  vm.runInNewContext(html.match(/<script>([\s\S]*)<\/script>/)[1], ctx);
  return { ancla, atras, chat: () => !!ctx.document.getElementById('tw-chat'), cerrar: () => ctx.document.getElementById('tw-chat').remove(), salio: () => salio };
}

test('tocar las ligas del menú no abre "Pedir cambios" ni saca de la página', () => {
  const n = navegador();
  for (let k = 0; k < 4; k++) n.ancla();
  assert.equal(n.chat(), false); assert.equal(n.salio(), false);
  n.atras(); n.atras();
  assert.equal(n.chat(), false, 'volver de una sección a otra tampoco'); assert.equal(n.salio(), false);
});

test('el botón de atrás al querer salir sí la abre, una sola vez', () => {
  const n = navegador();
  n.atras();
  assert.equal(n.chat(), true); assert.equal(n.salio(), false);
  n.atras();
  assert.equal(n.salio(), true);
});
