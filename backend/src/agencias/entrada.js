// Lo que la agencia escribe para dar de alta a un cliente (29-dic-2026, Sebastián por voz: con uno solo basta, sea Google, página, Instagram,
// Facebook, TikTok, X, YouTube "o simplemente el nombre del negocio, para que el agente lo busque en internet y traiga el resto").
// Google, página, Instagram y Facebook ya los entiende el analizador (analizador/lugares.js); aquí se suman las otras tres redes.
import { leerEntrada as leerDeAntes } from '../analizador/lugares.js';
import { urlFacebook, urlInstagram } from '../prospectos/redes_enriquecer.js';

export const REDES = ['instagram', 'facebook', 'tiktok', 'x', 'youtube'];
export const NOMBRE = { google: 'Google', web: 'Página web', instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', x: 'X', youtube: 'YouTube', nombre: 'Nombre' };

const partes = (t) => { try { const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`); return { host: u.hostname.toLowerCase().replace(/^(www|m|mobile|vm|vt)\./, ''), ruta: u.pathname.split('/').filter(Boolean), u }; } catch { return null; } };
const NO_X = /^(home|explore|search|hashtag|i|intent|share|login|settings|notifications|messages|compose|tos|privacy)$/i;
/** Liga normalizada al perfil, o null si no es de una cuenta. */
export function urlTiktok(t) { const p = partes(t); if (p?.host !== 'tiktok.com') return null; const c = /^@[\w.]{2,30}$/.exec(p.ruta[0] || ''); return c ? `https://www.tiktok.com/${c[0].toLowerCase()}` : null; }
export function urlX(t) { const p = partes(t); if (!['x.com', 'twitter.com'].includes(p?.host)) return null; const c = /^\w{1,15}$/.exec(p.ruta[0] || ''); return c && !NO_X.test(c[0]) ? `https://x.com/${c[0]}` : null; }
export function urlYoutube(t) {
  const p = partes(t); if (p?.host !== 'youtube.com') return null;
  const [a = '', b = ''] = p.ruta;
  if (/^@[\w.\-·%]{2,60}$/.test(a)) return `https://www.youtube.com/${a}`;
  return /^(channel|c|user)$/.test(a) && /^[\w.\-%]{2,80}$/.test(b) ? `https://www.youtube.com/${a}/${b}` : null;
}
const DE = { instagram: urlInstagram, facebook: urlFacebook, tiktok: urlTiktok, x: urlX, youtube: urlYoutube };
/** Lo que se escribe en la casilla de una red: la liga completa o el usuario. → liga normalizada, '' si está vacío, null si no es de esa red */
export function ligaDeRed(red, texto) {
  const t = String(texto || '').trim().slice(0, 300);
  if (!t) return '';
  const solo = /^@?([\w.\-]{2,60})$/.exec(t);
  if (solo && !/\.(com|mx|net|org)$/i.test(t)) return { instagram: () => urlInstagram(t), facebook: () => urlFacebook(`facebook.com/${solo[1]}`), tiktok: () => urlTiktok(`tiktok.com/@${solo[1]}`), x: () => urlX(`x.com/${solo[1]}`), youtube: () => urlYoutube(`youtube.com/@${solo[1]}`) }[red]();
  return DE[red](t);
}
/** Páginas de otros donde cada negocio tiene su rincón: su nombre no es el del sitio, ni esa es "su página". */
export const PRESTADA = /(^|\.)(linktr\.ee|beacons\.ai|bio\.link|linkin\.bio|taplink\.cc|lnk\.bio|sites\.google\.com|canva\.site|canva\.com|wixsite\.com)$/i;
/** El usuario de un perfil, para buscarlo por nombre: "@cafe.luna_mx" → "cafe luna mx" */
export const usuarioDicho = (liga) => {
  // cafeluna.wixsite.com y cafeluna.my.canva.site: su nombre va antes del punto.
  const rincon = /^([\w-]+)\.(?:wixsite\.com|(?:my\.)?canva\.site)$/.exec(partes(liga)?.host || '')?.[1];
  if (rincon) return rincon.replace(/[._-]+/g, ' ').trim();
  const [a = '', b = '', id = ''] = partes(liga)?.ruta || [];
  // facebook.com/profile.php?id=… y youtube.com/channel/UC… no dicen cómo se llama; facebook.com/pages/Cafe-Luna/123 sí.
  if (/(^|\.)canva\.com$/.test(partes(liga)?.host || '')) return '';
  if (/^sites\.google\.com$/.test(partes(liga)?.host || '')) return b.replace(/[._-]+/g, ' ').trim();
  const u = /^(profile\.php|channel)$/i.test(a) || /^\d+$/.test(a) ? '' : /^(c|user)$/.test(a) || (/^pages$/i.test(a) && id) ? b : /^pages$/i.test(a) ? '' : a; let t = u; try { t = decodeURIComponent(t); } catch { /* como vino */ } return t.replace(/^@/, '').replace(/[._\-]+/g, ' ').replace(/([a-zñáéíóú])([A-ZÑÁÉÍÓÚ])/g, '$1 $2').trim(); };

/** → { tipo: 'google'|'web'|'instagram'|'facebook'|'tiktok'|'x'|'youtube'|'nombre'|'vacio', url?, texto, falta? } */
export function leerEntrada(crudo) {
  const todo = String(crudo || '').slice(0, 1200), pega = /https?:\/\/\S+/i.exec(todo)?.[0].replace(/[)\].,;]+$/, '') || (/^\S+\.\S+$/.test(todo.trim()) && !/^@/.test(todo.trim()) ? todo.trim() : ''), p = pega && partes(pega);
  if (p) {
    const red = { 'tiktok.com': 'tiktok', 'x.com': 'x', 'twitter.com': 'x', 'youtube.com': 'youtube', 'youtu.be': 'youtube' }[p.host];
    // El enlace corto de una ficha de Google: se abre para saber a cuál manda (ficha.js).
    if (['g.page', 'maps.google.com'].includes(p.host) || /^business\.google\.com$/.test(p.host)) return { tipo: 'google', url: p.u.href, texto: '' };
    if (red) { const url = DE[red](pega), texto = todo.replace(pega, ' ').replace(/\s+/g, ' ').trim().slice(0, 160); return url ? { tipo: red, url, texto } : { tipo: 'vacio', texto, falta: 'perfil', red }; }
  }
  const e = leerDeAntes(todo);
  if (e.tipo === 'maps') return { ...e, tipo: 'google' };
  // Una liga de Instagram o Facebook que no es de una cuenta (una publicación, un grupo).
  if (e.tipo === 'vacio' && p && /(^|\.)(instagram|facebook|fb)\.com$/.test(p.host)) return { tipo: 'vacio', texto: '', falta: 'perfil', red: /instagram/.test(p.host) ? 'instagram' : 'facebook' };
  if (e.tipo === 'web' && p) {
    if (/^(wa\.me|(api|web)\.whatsapp\.com)$/.test(p.host)) return { tipo: 'vacio', texto: '', falta: 'whatsapp' };
    // linktr.ee/cafeluna no es linktr.ee: en las prestadas cuenta la dirección completa. En las propias, la portada.
    if (PRESTADA.test(p.host)) return { texto: '', ...e, url: `https://${p.host}${p.u.pathname}${p.u.search}` };
  }
  return { texto: '', ...e };
}
