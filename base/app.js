/* BubuShop · la tienda web (una sola base para todos los locales).
   Cada local tiene su repo con un index.html que define window.BUBU = { local, api, img, extras } y carga este archivo.
   Todo lo demás (nombre, logo, colores, artículos, fotos, stock, promos, envíos, pagos) sale del sistema del local. */
import { calcular, money, norm, r2, promoVigente, promoTexto, promoVigTexto, promoAlcanza, arNow } from './motor.js';
import { LOC_DATA } from './localidades.js';

const CFG = Object.assign({ api: '/api', img: '/img', extras: [] }, window.BUBU || {});
const L = CFG.local, API = CFG.api.replace(/\/$/, '') + '/' + encodeURIComponent(L), IMG = CFG.img.replace(/\/$/, '') + '/' + encodeURIComponent(L) + '/';
const KC = 'bs_cart_' + L, KS = 'bs_ses_' + L, KU = 'bs_cup_' + L, KX = 'bs_camb_' + L, KT = 'bs_cartt_' + L, PSG = 24;   /* PSG: artículos por página */
const PROVS = ['Buenos Aires', 'CABA', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba', 'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones', 'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe', 'Santiago del Estero', 'Tierra del Fuego', 'Tucumán'];
/* barrios de CABA: si la provincia es CABA aparece «Barrio»; si escriben un barrio en Localidad se completa solo */
const BARRIOS = ['Agronomía', 'Almagro', 'Balvanera', 'Barracas', 'Belgrano', 'Boedo', 'Caballito', 'Chacarita', 'Coghlan', 'Colegiales', 'Constitución', 'Flores', 'Floresta', 'La Boca', 'Liniers', 'Mataderos', 'Monserrat', 'Monte Castro', 'Nueva Pompeya', 'Núñez', 'Palermo', 'Parque Avellaneda', 'Parque Chacabuco', 'Parque Chas', 'Parque Patricios', 'Paternal', 'Puerto Madero', 'Recoleta', 'Retiro', 'Saavedra', 'San Cristóbal', 'San Nicolás', 'San Telmo', 'Versalles', 'Villa Crespo', 'Villa del Parque', 'Villa Devoto', 'Villa General Mitre', 'Villa Lugano', 'Villa Luro', 'Villa Ortúzar', 'Villa Pueyrredón', 'Villa Real', 'Villa Riachuelo', 'Villa Santa Rita', 'Villa Soldati', 'Villa Urquiza', 'Vélez Sarsfield'];
/* d con claves de localidad/provincia/barrio (por defecto loc/prov/barrio) */
function barrioAuto(d, K = { loc: 'loc', prov: 'prov', b: 'barrio' }) {
  const bq = BARRIOS.find(x => norm(x) === norm(d[K.loc] || ''));
  if (bq) { d[K.b] = bq; d[K.loc] = 'Capital Federal'; d[K.prov] = 'CABA' }
  if (d[K.prov] !== 'CABA') d[K.b] = '';
}
/* «Barrio, Localidad» cuando hay barrio */
const locTxt = (l, b) => b ? b + ', ' + (l || 'Capital Federal') : (l || '');
const LOCS = []; for (const pv in LOC_DATA) for (const pt in LOC_DATA[pv]) LOC_DATA[pv][pt].split(',').forEach(t => { const i = t.lastIndexOf(':'); if (i > 0) LOCS.push({ n: t.slice(0, i), k: norm(t.slice(0, i)), v: pv, cp: t.slice(i + 1) }) });

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tc = s => String(s || '').replace(/\s+/g, ' ').toLowerCase().replace(/(^|[\s\-'(/])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
const lget = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d } catch (e) { return d } };
const lset = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } };
const IC = {
  tt: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2.2 4.4 5 4.6"/></svg>',
  fb: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><path d="M15.5 8H14a2 2 0 0 0-2 2v11M9.5 13h5"/></svg>',
  pin: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  tel: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h3.5l1.5 4-2 1.3a11 11 0 0 0 6.7 6.7L16 14l4 1.5V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/></svg>',
  reloj: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  wa: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l1.3-3.9A8.5 8.5 0 1 1 8 19z"/><path d="M9.2 9.3c.3 2.2 2.4 4.4 5.5 5.5l1.1-1.2-1.8-1-.8.7c-1-.4-1.9-1.3-2.4-2.4l.7-.8-1-1.8z" stroke-width="1.4"/></svg>',
  ig: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none"/></svg>',
  user: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
  cart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.3a2 2 0 0 0 2-1.5L21.5 8H6.2"/></svg>',
  srch: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  back: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  close: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  trash: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>',
  wa: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.4-.3Z"/></svg>'
};

/* carrito: se guarda en este navegador (30 días sin tocarlo y se vacía) y, si tiene cuenta, también en el servidor para que el local vea los que quedaron sin confirmar */
if (Date.now() - (+lget(KT, 0) || Date.now()) > 30 * 864e5) { lset(KC, []); lset(KX, []) }
let CAMB = lget(KX, []), VIVO = '';
let cat = null, V = new Map(), IT = new Map(), cart = lget(KC, []), SES = lget(KS, ''), ME = null, cups = lget(KU, []);
let F = { q: '', f: 'all', sort: '', prov: '', cat: '', pg: 0 }, P = null, CK = null, busy = false;

/* ---------- datos ---------- */
async function cargar() {
  const r = await fetch(API + '/catalogo', { cache: 'no-store' }).catch(() => null);
  if (!r || !r.ok) throw new Error(r ? (await r.json().catch(() => ({}))).error || 'No se pudo cargar la tienda.' : 'Sin conexión. Probá de nuevo en un rato.');
  const j = await r.json();
  if (j.cat) {   /* el servidor manda el catálogo + lo reservado por pedidos web que el sistema todavía no bajó */
    cat = j.cat; const P = j.pend || { q: {}, used: {} };
    cat.items.forEach(it => it.vars.forEach(v => { if (v.st != null) v.st = Math.max(0, v.st - (P.q[v.code] || 0)) }));
    const u = cat.used || {}; Object.keys(P.used || {}).forEach(k => { const a = u[k] || { n: 0, u: 0 }; u[k] = { n: a.n + P.used[k].n, u: a.u + P.used[k].u } }); cat.used = u; cat.ahora = j.ahora;
  } else cat = j;
  V = new Map(); IT = new Map();
  (cat.items || []).forEach(it => { IT.set(it.k, it); it.vars.forEach(v => { v.it = it; V.set(v.code, v) }) });
  tema();
  /* el carrito se ajusta a lo que hay */
  /* el carrito se ajusta a lo que hay y AVISA lo que cambió (precio, stock, baja): el cliente lo ve antes de confirmar */
  vivoChk(j.vivo);
  const c0 = JSON.stringify(cart), ch = [];
  cart = cart.map(l => {
    const v = V.get(l.code), d = l.d || (v ? v.desc : 'Un artículo');
    if (!v) { ch.push({ k: 'baja:' + l.code, t: `«${d}» ya no está a la venta. Lo sacamos del carrito.` }); return null }
    let qty = l.qty; if (v.st != null && qty > v.st) { ch.push({ k: 'st:' + l.code + ':' + v.st, t: v.st ? `De «${d}» quedan solo ${v.st}. Ajustamos la cantidad.` : `«${d}» ya no tiene stock. Lo sacamos del carrito.` }); qty = v.st }
    const p = l.p == null ? v.price : l.p; if (Math.abs(p - v.price) > 0.009) ch.push({ k: 'pr:' + l.code + ':' + v.price, t: `El precio de «${d}» cambió de ${money(p)} a ${money(v.price)}.`, code: l.code });
    return { code: l.code, qty, p, d: v.desc };
  }).filter(l => l && l.qty > 0);
  ch.forEach(c => { if (!CAMB.some(x => x.k === c.k)) CAMB.push(c) }); if (ch.length) lset(KX, CAMB);
  if (JSON.stringify(cart) !== c0) { guardar(); return 1 } return 0;
}
function tema() {
  const W = cat.web || {}, c = W.colors || {}, R = document.documentElement.style;
  if (/^#[0-9a-f]{6}$/i.test(c.pri || '')) { R.setProperty('--ac', c.pri); R.setProperty('--ac2', osc(c.pri, .78)); R.setProperty('--tint', mez(c.pri, .06)) }
  /* color propio de los datos del pie (dirección, teléfono, redes, horario); si no hay, usan el color principal */
  R.setProperty('--pie', /^#[0-9a-f]{6}$/i.test(c.pie || '') ? c.pie : 'var(--ac)');
  if (/^#[0-9a-f]{6}$/i.test(c.sec || '')) { R.setProperty('--ok', c.sec); R.setProperty('--okbg', mez(c.sec, .14)) }
  const b = cat.biz || {}; document.title = (b.name || 'Tienda') + (W.lema ? ' · ' + W.lema : '');
  let m = $('meta[name=theme-color]'); if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m) } m.content = c.pri || '#8b0000';
  let ic = $('link[rel=icon]'); if (b.logo) { if (!ic) { ic = document.createElement('link'); ic.rel = 'icon'; document.head.appendChild(ic) } if (ic.href !== b.logo) ic.href = b.logo } else if (ic) ic.remove();
  pintarMarca(); pintarPie();
}
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), toH = a => '#' + a.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const osc = (h, k) => toH(hx(h).map(x => x * k)), mez = (h, k) => toH(hx(h).map(x => 255 - (255 - x) * k));
function guardar() { lset(KC, cart); lset(KT, Date.now()); pintarCarritoBtn(); carritoNube() }
let CNT = null;
function carritoNube() { if (!SES) return; clearTimeout(CNT); CNT = setTimeout(() => fetch(API + '/cuenta/carrito', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sesion': SES }, body: JSON.stringify({ items: cart.map(l => { const v = V.get(l.code); return { code: l.code, qty: l.qty, desc: v ? v.desc : l.d || '', price: v ? v.price : l.p || 0 } }) }) }).catch(() => { }), 2500) }
/* avisos de cambios en el carrito (arriba del carrito y del pedido): hay que tocar «Entendido» para seguir */
const cambiosHtml = () => CAMB.length ? `<div class="camb" id="camb"><b>⚠️ Hubo cambios desde que armaste el carrito</b><ul>${CAMB.map(c => `<li>${esc(c.t)}</li>`).join('')}</ul><button class="b g" id="cambok">Entendido, sigo con los precios nuevos</button></div>` : '';
function cambiosBind(re) { const b = $('#cambok'); if (b) b.onclick = () => { CAMB = []; lset(KX, CAMB); cart.forEach(l => { const v = V.get(l.code); if (v) l.p = v.price }); guardar(); re() } }
/* si el sistema del local no se conecta hace más de 12 h, los precios y el stock pueden no estar al día */
function vivoChk(v) { VIVO = v || ''; }
const vivoViejo = () => VIVO && Date.now() - Date.parse(VIVO) > 12 * 3600e3;
const vivoHtml = () => vivoViejo() ? `<div class="hint">ℹ️ Precios y stock sujetos a confirmación del local.</div>` : '';

/* ---------- utilidades de artículos ---------- */
/* categorías: F.cat = 'c:<id>' o 's:<cat>:<sub>' (los ids no cambian al renombrar; el nombre es solo para mostrar) */
const catsOn = () => (cat.cats || []).filter(c => (cat.items || []).some(it => it.cat === c.id));
const catN = id => ((cat.cats || []).find(c => c.id === id) || {}).name || '';
const subN = (cid, sid) => (((cat.cats || []).find(c => c.id === cid) || {}).subs || []).find(s => s.id === sid)?.name || '';
const catTxt = it => [catN(it.cat), it.sub ? subN(it.cat, it.sub) : ''].filter(Boolean).join(' ');
const provN = sid => ((cat.provs || []).find(x => x.id === sid) || {}).name || '';
const itProvs = it => [...new Set(it.vars.map(v => provN(v.sid)).filter(Boolean))];
const disp = v => v.st == null || v.st > 0;
const itDisp = it => it.vars.some(disp);
const foto = id => IMG + encodeURIComponent(id) + '.jpg';
function fotos(it, color) { const ph = it.ph || {}; if (color != null && (ph[color] || []).length) return ph[color]; if ((ph[''] || []).length) return ph['']; const v = it.vars.find(x => disp(x) && (ph[x.color] || []).length) || it.vars.find(x => (ph[x.color] || []).length); return v ? ph[v.color] : [] }
const ini = s => esc((String(s || '?').trim()[0] || '?').toUpperCase());
function precios(it) { const ps = it.vars.filter(disp).map(v => v.price), a = ps.length ? ps : it.vars.map(v => v.price); return { min: Math.min(...a), max: Math.max(...a) } }
/* las promos con cupón no se anuncian: solo se aplican si el cliente carga el código */
const promosOn = () => (cat.promos || []).filter(p => !p.coupon && promoVigente(p, cat.used));
const ptxt = p => { const t = promoTexto(p); return norm(p.name).includes(norm(t)) ? '' : t };
/* promos en las que participa una variante: alcance completo (scope, combo, «llevate» de bx/nxm), no solo el que recibe el descuento */
const promosVar = (v, ps) => (ps || promosOn()).filter(p => p.type !== 'pay' && p.type !== 'total' && promoAlcanza(p, { ...v, grp: v.it && v.it.k !== v.code ? v.it.k : undefined }));
const promosDe = it => promosOn().filter(p => p.type !== 'pay' && p.type !== 'total' && it.vars.some(v => promoAlcanza(p, { ...v, grp: it.k !== v.code ? it.k : undefined })));
function badge(p) {
  const q = p.params || {};
  if (p.type === 'nxm') { if (+q.off >= 100 && q.free < q.n) return q.n + 'x' + (q.n - q.free); if (q.n == 2 && q.free == 1) return '2da al ' + (100 - q.off) + '%'; return 'Promo x' + q.n }
  if (p.type === 'pct') return '-' + q.pct + '%'; if (p.type === 'amt') return '-' + money(q.amt); if (p.type === 'fix') return money(q.price);
  if (p.type === 'qty') { const t = (q.tiers || []).slice().sort((a, b) => a.min - b.min)[0]; return t ? t.min + '+ -' + t.pct + '%' : 'Promo' }
  if (p.type === 'pack') return q.n + ' x ' + money(q.price); if (p.type === 'combo') return 'Combo'; if (p.type === 'total') return '-' + (q.pct > 0 ? q.pct + '%' : money(q.amt)); return 'Promo';
}
function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), 2600) }

/* ---------- armado de la página ---------- */
function esqueleto() {
  const b = cat.biz || {}, W = cat.web || {};
  document.getElementById('app').innerHTML = `
  <header class="top"><div class="topin">
    <a class="brand" href="#" id="brand">${marcaHtml()}</a>
    <label class="srch">${IC.srch}<input id="q" type="search" placeholder="Buscar productos" autocomplete="off" aria-label="Buscar productos"></label>
    <button class="cbtn ubtn" id="ubtn" aria-label="Mi cuenta"></button>
    <button class="cbtn" id="cbtn" aria-label="Ver carrito">${IC.cart}<span class="n" id="cn">0</span></button>
  </div></header>
  <main><div class="bans hid" id="bans"></div><div class="bar" id="bar"></div><div class="pgrid hid" id="plist"></div><div id="paviso"></div><div class="grid" id="grid"></div><div id="gpg"></div></main>
  <div class="mbar" id="mbar"><button class="b w" id="mbtn"></button></div>
  <footer><div class="fin" id="pie"></div></footer>`; pintarPie();
  $('#q').addEventListener('input', e => { F.q = e.target.value; F.pg = 0; lista() });
  $('#cbtn').onclick = () => go('carrito'); $('#mbtn').onclick = () => go('carrito'); $('#ubtn').onclick = () => { MC.compras = null; go('cuenta') }; pintarUsuario();
  pintarBanners(); pintarBar(); lista(); pintarCarritoBtn();
}
/* nombre, logo y frase del local (salen de Facturación → Datos fiscales y de Tienda web) */
const marcaHtml = () => { const b = cat.biz || {}, W = cat.web || {}; return `${b.logo ? `<img src="${esc(b.logo)}" alt="">` : ''}<span class="bt"><b>${esc(b.name || 'Tienda')}</b>${W.lema ? `<small>${esc(W.lema)}</small>` : ''}</span>` };
/* pie: datos del local (los de Tienda web, nunca los fiscales: sin razón social ni CUIT), horario y WhatsApp. Se vuelve a pintar cuando el local publica cambios. */
const pieHtml = () => { const b = cat.biz || {}, W = cat.web || {}, n = String(b.wa || '').trim(); return `
    <div><b>${esc(b.name || '')}</b></div>
    ${dirTxt() || W.horario ? `<div class="dirb">${dirTxt() ? `<a class="dato" href="${esc(mapsUrl())}" target="_blank" rel="noopener noreferrer" aria-label="Ver ${esc(b.name || 'el local')} en Google Maps">${IC.pin}${esc(dirTxt())}</a>` : ''}${W.horario ? `<span class="dato">${IC.reloj}${esc(W.horario)}</span>` : ''}</div>` : ''}
    ${b.tel ? `<div><a class="dato" href="tel:${esc(String(b.tel).replace(/[^\d+]/g, ''))}" aria-label="Llamar a ${esc(b.name || '')}">${IC.tel}${esc(b.tel)}</a></div>` : ''}
    ${wa() ? `<div><a class="dato" href="https://wa.me/${wa()}?text=${encodeURIComponent(waMsg())}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp de ${esc(b.name || '')}">${IC.wa}${esc(n || String(b.tel || '').trim())}</a></div>` : ''}
    ${b.ig && b.igUrl ? `<div><a class="dato" href="${esc(b.igUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Instagram de ${esc(b.name || '')}">${IC.ig}@${esc(b.ig)}</a></div>` : ''}
    ${b.tt && b.ttUrl ? `<div><a class="dato" href="${esc(b.ttUrl)}" target="_blank" rel="noopener noreferrer" aria-label="TikTok de ${esc(b.name || '')}">${IC.tt}@${esc(b.tt)}</a></div>` : ''}
    ${b.fb && b.fbUrl ? `<div><a class="dato" href="${esc(b.fbUrl)}" target="_blank" rel="noopener noreferrer" aria-label="Facebook de ${esc(b.name || '')}">${IC.fb}${/^profile\.php/.test(b.fb) ? 'Facebook' : esc(b.fb)}</a></div>` : ''}
    <div style="flex-basis:100%;font-size:12px">Tienda online hecha con BubuShop</div>` };
function pintarPie() { const el = $('#pie'); if (el) { const h = pieHtml(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h } } }
function pintarMarca() { const el = $('#brand'); if (el) { const h = marcaHtml(); if (el.dataset.h !== h) { el.innerHTML = h; el.dataset.h = h } } }
/* mensaje que ya aparece escrito al tocar el WhatsApp del pie: lo pone el local en Tienda web → Ajustes; si no puso nada, uno de cortesía */
/* dirección del local: al tocarla abre Google Maps. Si el local pegó su propio enlace de Maps se usa ese; si no, se busca la dirección */
const dirTxt = () => { const b = cat.biz || {}; return [b.dom, b.loc || b.barrio ? locTxt(b.loc, b.barrio) + (b.cp ? ' (' + b.cp + ')' : '') : '', b.prov].filter(Boolean).join(', ') };
const mapsUrl = () => { const b = cat.biz || {}; return b.maps || 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([b.dom, b.barrio, b.loc, b.prov, 'Argentina'].filter(Boolean).join(', ')) };
const waMsg = () => String((cat.web || {}).waMsg || '').trim().slice(0, 500) || `¡Hola ${(cat.biz || {}).name || ''}! Vi la tienda online y quería hacer una consulta.`.replace(' !', '!');
const wa = () => String((cat.biz || {}).wa || (cat.biz || {}).tel || '').replace(/\D/g, '').replace(/^0/, '549').replace(/^(?!54)(\d{10})$/, '549$1');

/* ── Banners de la portada (los carga el local en Tienda web → Banners). Pasan solos cada 6 s; se pueden deslizar. ── */
const bansOn = () => { const d = arNow().ds; return ((cat.web || {}).banners || []).filter(b => b.img && (!b.desde || b.desde <= d) && (!b.hasta || b.hasta >= d)) };
let BT = null, BH = '';
/* imagen del banner: foto común = llena y recorta (como siempre). GIF con fit «contain» = entero, sin deformar, centrado,
   con fondo difuso (copia del mismo GIF) o de color liso a los costados */
function banImg(b, i) {
  const im = `<img src="${foto(b.img)}" alt="${esc(b.t || '')}" ${i ? 'loading="lazy"' : ''}`;
  if (!b.gif || b.fit === 'cover') return im + '>';
  const bg = /^#[0-9a-f]{6}$/i.test(b.bg || '') ? b.bg : 'blur';
  return `<div class="bgif"${bg !== 'blur' ? ` style="background:${bg}"` : ''}>${bg === 'blur' ? `<img class="bblur" src="${foto(b.img)}" alt="" aria-hidden="true" ${i ? 'loading="lazy"' : ''}>` : ''}${im} class="bfit"></div>`;
}
function pintarBanners() {
  const L = bansOn(), el = $('#bans'), h = JSON.stringify(L); if (!el) return;
  if (h === BH) return; BH = h; clearInterval(BT);
  if (!L.length) { el.classList.add('hid'); el.innerHTML = ''; return }
  el.classList.remove('hid');
  el.innerHTML = `<div class="btrack">${L.map((b, i) => `<${b.link ? 'button' : 'div'} class="ban${b.link ? ' lk' : ''}" data-bi="${i}"${b.link ? ` aria-label="${esc(b.t || 'Ver más')}"` : ''}>${banImg(b, i)}${b.t || b.s ? `<div class="btx">${b.t ? `<b>${esc(b.t)}</b>` : ''}${b.s ? `<span>${esc(b.s)}</span>` : ''}</div>` : ''}</${b.link ? 'button' : 'div'}>`).join('')}</div>
    ${L.length > 1 ? `<button class="bnav prev" aria-label="Anterior">‹</button><button class="bnav next" aria-label="Siguiente">›</button><div class="bdots">${L.map((b, i) => `<button data-bd="${i}" aria-label="Banner ${i + 1}"${i ? '' : ' class="on"'}></button>`).join('')}</div>` : ''}`;
  const tr = $('.btrack', el), n = L.length, cur = () => Math.round(tr.scrollLeft / tr.clientWidth), ir = i => tr.scrollTo({ left: ((i + n) % n) * tr.clientWidth, behavior: 'smooth' });
  tr.onscroll = () => $$('[data-bd]', el).forEach((d, i) => d.classList.toggle('on', i === cur()));
  $$('[data-bd]', el).forEach(d => d.onclick = () => ir(+d.dataset.bd));
  const pv = $('.prev', el), nx = $('.next', el); if (pv) { pv.onclick = () => ir(cur() - 1); nx.onclick = () => ir(cur() + 1) }
  $$('[data-bi]', el).forEach(d => d.onclick = () => banAccion(L[+d.dataset.bi]));
  if (n > 1) { let quieto = 0; el.onmouseenter = () => quieto = 1; el.onmouseleave = () => quieto = 0; tr.addEventListener('touchstart', () => quieto = 1, { passive: true }); tr.addEventListener('touchend', () => setTimeout(() => quieto = 0, 4000), { passive: true }); BT = setInterval(() => { if (!quieto && !document.hidden && !$('.ov')) ir(cur() + 1) }, 6000) }
}
function banAccion(b) {
  const l = b.link || '';
  if (l === 'promos') return abrirPromos();
  if (l === 'wa') { if (wa()) window.open(`https://wa.me/${wa()}?text=${encodeURIComponent(waMsg())}`, '_blank', 'noopener'); return }
  if (l === 'envio') { const C = cat.env || {}; return toast(+C.free > 0 ? '🚚 Envío gratis en compras desde ' + money(+C.free) : '🚚 Hacemos envíos a domicilio') }
  if (l.startsWith('p:')) { const p = promosOn().find(x => x.id === l.slice(2)); if (p) return promoElegir(p); return }
  if (l.startsWith('q:')) { F.q = l.slice(2); F.f = 'all'; F.pg = 0; const q = $('#q'); if (q) q.value = F.q; pintarBar(); lista(); $('#bar').scrollIntoView({ block: 'start', behavior: 'smooth' }); return }
  if (/^https:\/\//.test(l)) window.open(l, '_blank', 'noopener');
}
/* ── Promociones: botón «🎁 Promociones (N)» al lado de «Todo»; abre la lista de promos activas ── */
function promoElegir(p) {
  F.verP = 0;
  if (p.type === 'pay' || p.type === 'total' || (p.scope && p.scope.all && !(p.scope.ex || []).length)) { F.f = 'all'; toast(p.name + (ptxt(p) ? ': ' + ptxt(p) : '')) } else F.f = 'p:' + p.id;
  F.pg = 0; pintarBar(); lista(); setTimeout(() => $('#bar').scrollIntoView({ block: 'start', behavior: 'smooth' }), 50);
}
/* lista de promos activas, en la misma página debajo de los botones (no en un panel) */
function pintarPromosLista() {
  const el = $('#plist'); if (!el) return; const ps = promosOn();
  if (!F.verP || !ps.length) { el.classList.add('hid'); el.innerHTML = ''; return }
  el.classList.remove('hid');
  el.innerHTML = ps.map(p => `<button class="promo${p.flyer && p.flyer.id ? '' : ' txt'}" data-p="${esc(p.id)}">${p.flyer && p.flyer.id ? `<img src="${foto(p.flyer.id)}" alt="${esc(p.name)}" loading="lazy">` : ''}<div class="pt"><b>${esc(p.name)}</b>${ptxt(p) ? `<span class="sm">${esc(ptxt(p))}</span>` : ''}${promoVigTexto(p) ? `<div class="sm mut">${esc(promoVigTexto(p))}</div>` : ''}</div></button>`).join('')
    + (ps.some(p => p.type !== 'pay') ? `<button class="b g pall" id="vpromo">Ver todos los artículos con promo</button>` : '');
  $$('[data-p]', el).forEach(b => b.onclick = () => promoElegir(ps.find(x => x.id === b.dataset.p)));
  const v = $('#vpromo'); if (v) v.onclick = () => { F.verP = 0; F.f = 'promo'; F.pg = 0; pintarBar(); lista(); setTimeout(() => $('#bar').scrollIntoView({ block: 'start', behavior: 'smooth' }), 50) };
}
function abrirPromos() { F.verP = 1; F.f = 'all'; F.pg = 0; pintarBar(); lista(); setTimeout(() => $('#bar').scrollIntoView({ block: 'start', behavior: 'smooth' }), 50) }
function pintarBar() {
  const ps = promosOn().filter(p => p.type !== 'pay'), cur = F.f.startsWith('p:') ? ps.find(p => 'p:' + p.id === F.f) : null;
  $('#bar').innerHTML = `<button class="chip${F.f === 'all' && !F.verP ? ' on' : ''}" data-f="all">Todo</button>${promosOn().length ? `<button class="chip pchip${F.verP ? ' on' : ''}" id="verpromos">🎁 Promociones (${promosOn().length})</button>` : ''}
   <span class="brk"></span>${catsOn().length ? `<select id="catsel" aria-label="Categoría"><option value="">Todas las categorías</option>${catsOn().map(c => `<option value="c:${esc(c.id)}">${esc(c.name)}</option>${(c.subs || []).filter(s => (cat.items || []).some(it => it.cat === c.id && it.sub === s.id)).map(s => `<option value="s:${esc(c.id)}:${esc(s.id)}">&nbsp;&nbsp;› ${esc(s.name)}</option>`).join('')}`).join('')}</select>` : ''}
   ${(cat.provs || []).length > 1 ? `<select id="prov" aria-label="Proveedor"><option value="">Todos los proveedores</option>${cat.provs.slice().sort((a, b) => norm(a.name).localeCompare(norm(b.name))).map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join('')}</select>` : ''}
   <select id="sort" aria-label="Ordenar"><option value="">Destacados</option><option value="pa">Menor precio</option><option value="pd">Mayor precio</option><option value="az">A - Z</option></select>`;
  $('#sort').value = F.sort; $('#sort').onchange = e => { F.sort = e.target.value; F.pg = 0; lista() };
  const pv = $('#prov'); if (pv) { pv.value = F.prov; pv.onchange = e => { F.prov = e.target.value; F.pg = 0; lista() } }
  const cs = $('#catsel'); if (cs) { if (F.cat && ![...cs.options].some(o => o.value === F.cat)) F.cat = ''; cs.value = F.cat; cs.onchange = e => { F.cat = e.target.value; F.pg = 0; lista() } } else F.cat = '';
  const vp = $('#verpromos'); if (vp) vp.onclick = () => { if (F.verP) { F.verP = 0; pintarBar() } else abrirPromos() };
  /* aviso arriba de la grilla cuando se está viendo una promo o «con promo» */
  const av = $('#paviso'); if (av) { av.innerHTML = cur ? `<div class="pav">🎁 Promoción: <b>${esc(cur.name)}</b><button data-f="all" aria-label="Sacar filtro">✕</button></div>` : F.f === 'promo' ? `<div class="pav">🎁 Artículos con promo<button data-f="all" aria-label="Sacar filtro">✕</button></div>` : '' }
  pintarPromosLista();
  $$('[data-f]', $('#bar')).concat($$('[data-f]', $('#paviso'))).forEach(b => b.onclick = () => { F.verP = 0; F.f = b.dataset.f.startsWith('p:') ? 'all' : b.dataset.f; F.pg = 0; pintarBar(); lista() });
}
function lista() {
  const W = cat.web || {}, oc = W.sinStock === 'ocultar', q = norm(F.q).split(' ').filter(Boolean);
  let L = (cat.items || []).filter(it => !oc || itDisp(it));
  if (q.length) L = L.filter(it => { const h = norm(it.name + ' ' + itProvs(it).join(' ') + ' ' + catTxt(it) + ' ' + it.vars.map(v => v.desc + ' ' + v.color + ' ' + v.size + ' ' + v.code).join(' ')); return q.every(w => h.includes(w)) });
  if (F.prov) L = L.filter(it => it.vars.some(v => v.sid === F.prov));
  if (F.cat) { const [t, c, sb] = F.cat.split(':'); L = L.filter(it => it.cat === c && (t !== 's' || it.sub === sb)) }
  if (F.f === 'promo') L = L.filter(it => promosDe(it).length);
  else if (F.f.startsWith('p:')) { const p = (cat.promos || []).find(x => 'p:' + x.id === F.f); if (p) L = L.filter(it => it.vars.some(v => promoAlcanza(p, { ...v, grp: it.k !== v.code ? it.k : undefined }))) }
  if (F.sort === 'pa') L = L.slice().sort((a, b) => precios(a).min - precios(b).min); else if (F.sort === 'pd') L = L.slice().sort((a, b) => precios(b).min - precios(a).min); else if (F.sort === 'az') L = L.slice().sort((a, b) => norm(a.name).localeCompare(norm(b.name)));
  if (!F.sort) L = L.slice().sort((a, b) => (itDisp(b) ? 1 : 0) - (itDisp(a) ? 1 : 0));
  const g = $('#grid');
  if (!L.length) { $('#gpg').innerHTML = ''; g.innerHTML = `<div class="empty" style="grid-column:1/-1">${q.length ? 'No encontramos productos con «' + esc(F.q) + '».' : 'Todavía no hay productos publicados.'}</div>`; return }
  const NP = Math.max(1, Math.ceil(L.length / PSG)); F.pg = Math.min(Math.max(F.pg, 0), NP - 1); const TOT = L.length; L = L.slice(F.pg * PSG, F.pg * PSG + PSG);
  g.innerHTML = L.map(it => {
    const fs = fotos(it), pr = precios(it), ok = itDisp(it), ps = promosDe(it), cols = [...new Set(it.vars.map(v => v.color).filter(Boolean))];
    return `<button class="card${ok ? '' : ' agot'}" data-k="${esc(it.k)}"><div class="ph">${fs.length ? `<img src="${foto(fs[0])}" alt="${esc(it.name)}" loading="lazy">` : `<div class="ini">${ini(it.name)}</div>`}<div class="tags">${ok ? ps.slice(0, 2).map(p => `<span class="tag p">${esc(badge(p))}</span>`).join('') : '<span class="tag no">Sin stock</span>'}</div></div>
    <div class="cb"><div class="nm">${esc(it.name)}</div><div class="dots">${cols.slice(0, 6).map(c => `<span class="dot" style="background:${esc(colHex(c))}" title="${esc(c)}"></span>`).join('')}${cols.length > 6 ? `<span class="sm mut">+${cols.length - 6}</span>` : ''}</div>
    <div class="pr">${pr.min !== pr.max ? '<span class="sm mut" style="font-weight:400">desde </span>' : ''}${money(pr.min)}</div></div></button>`
  }).join('');
  $$('[data-k]', g).forEach(b => b.onclick = () => go('p/' + encodeURIComponent(b.dataset.k)));
  const pg = $('#gpg'); pg.innerHTML = pager(TOT, F.pg, PSG, 'grid'); pagerBind(pg, 'grid', p => { F.pg = p; lista(); $('#bar').scrollIntoView({ block: 'start' }) });
}
const COLF = { negro: '#111', blanco: '#fff', gris: '#9e9e9e', rojo: '#d32f2f', azul: '#1e40af', celeste: '#7dd3fc', rosa: '#f48fb1', violeta: '#7e57c2', verde: '#2e7d32', amarillo: '#fdd835', naranja: '#fb8c00', beige: '#e0cba8', marron: '#6d4c41', bordo: '#7b1e2b', crudo: '#efe6d2', natural: '#efe6d2' };
function colHex(n) { const c = (cat.colors || []).find(x => norm(x.name) === norm(n)); if (c && c.hex) return c.hex; const k = norm(n).split(' ')[0]; return COLF[k] || '#ddd' }

/* ---------- ficha ---------- */
function ficha(k) {
  const it = IT.get(k); if (!it) { go(''); return }
  const cols = [...new Set(it.vars.map(v => v.color))], hasC = cols.some(Boolean), hasS = it.vars.some(v => v.size);
  if (!P || P.k !== k) { const v0 = it.vars.find(disp) || it.vars[0]; P = { k, color: v0.color, size: hasS ? (it.vars.filter(v => v.color === v0.color).filter(disp).length === 1 ? it.vars.filter(v => v.color === v0.color).find(disp).size : null) : v0.size, q: 1, i: 0 } }
  const varsC = it.vars.filter(v => v.color === P.color), v = hasS ? varsC.find(x => x.size === P.size) : varsC[0];
  const fs = fotos(it, P.color), ps = promosDe(it), cq = v ? (cart.find(l => l.code === v.code) || { qty: 0 }).qty : 0, max = v ? (v.st == null ? 99 : Math.max(0, v.st - cq)) : 0;
  if (P.i >= fs.length) P.i = 0; if (P.q > max) P.q = Math.max(1, max);
  const pr = v ? v.price : precios(it).min;
  panel(`<div class="ph2"><button class="x" data-c aria-label="Volver">${IC.back}</button><h2>${esc(it.name)}</h2><button class="x" data-cart aria-label="Carrito">${IC.cart}</button></div>
  <div class="pb"><div class="det">
    <div class="gal"><div class="main">${fs.length ? `<img src="${foto(fs[P.i])}" alt="${esc(it.name)}">` : `<div class="ph" style="aspect-ratio:auto;height:100%"><div class="ini">${ini(it.name)}</div></div>`}</div>
    ${fs.length > 1 ? `<div class="thumbs">${fs.map((id, i) => `<button class="${i === P.i ? 'on' : ''}" data-i="${i}" aria-label="Foto ${i + 1}"><img src="${foto(id)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}</div>
    <div>
      ${it.cat && catN(it.cat) ? `<div class="migas"><a href="#" data-cat="c:${esc(it.cat)}">${esc(catN(it.cat))}</a>${it.sub && subN(it.cat, it.sub) ? ` › <a href="#" data-cat="s:${esc(it.cat)}:${esc(it.sub)}">${esc(subN(it.cat, it.sub))}</a>` : ''}</div>` : ''}
      <h1>${esc(it.name)}</h1>${itProvs(it).length ? `<div class="sm mut">Proveedor: <a href="#" id="verprov" style="color:var(--ac)">${esc(itProvs(it).join(', '))}</a></div>` : ''}
      <div class="pr">${!v && precios(it).min !== precios(it).max ? '<span class="sm mut" style="font-weight:400">desde </span>' : ''}${money(pr)}</div>
      <div class="tagrow">${v ? (disp(v) ? '<span class="tag ok">Disponible</span>' + promosVar(v).map(p => `<span class="tag am" title="${esc(p.name)}">🎁 ${esc(badge(p))}</span>`).join('') : '<span class="tag no">Sin stock</span>') : (itDisp(it) ? '' : '<span class="tag no">Sin stock</span>')}</div>
      ${ps.map(p => `<div class="pinfo"><b>${esc(p.name)}</b>${ptxt(p) ? ': ' + esc(ptxt(p)) : ''}${promoVigTexto(p) ? ' <span class="mut">(' + esc(promoVigTexto(p)) + ')</span>' : ''}</div>`).join('')}
      ${hasC ? `<div class="lbl">Color: <span class="mut" style="font-weight:400">${esc(P.color || '')}</span></div><div class="opts">${cols.map(c => { const ok = it.vars.some(x => x.color === c && disp(x)); return `<button class="opt${c === P.color ? ' on' : ''}" data-col="${esc(c)}" ${ok ? '' : 'title="Sin stock"'}><span class="dot" style="background:${esc(colHex(c))}"></span>${esc(c || 'Único')}</button>` }).join('')}</div>` : ''}
      ${hasS ? `<div class="lbl">${(cat.mods || {}).t === false ? 'Variante' : 'Talle'}</div><div class="opts">${varsC.map(x => `<button class="opt${x.size === P.size ? ' on' : ''}" data-sz="${esc(x.size)}" ${disp(x) ? '' : 'disabled title="Sin stock"'}>${esc(x.size || 'Único')}</button>`).join('')}</div>` : ''}
      <div class="addrow"><div class="qty"><button data-q="-1" ${P.q <= 1 ? 'disabled' : ''} aria-label="Menos">−</button><span>${P.q}</span><button data-q="1" ${P.q >= max ? 'disabled' : ''} aria-label="Más">+</button></div>
      <button class="b" id="add" ${v && max > 0 ? '' : 'disabled'}>${!v ? 'Elegí ' + ((cat.mods || {}).t === false ? 'una variante' : 'el talle') : !disp(v) ? 'Sin stock' : max <= 0 ? 'Ya tenés todo en el carrito' : 'Agregar al carrito'}</button></div>
      ${cq ? `<div class="sm mut" style="margin-top:8px">Ya tenés ${cq} en el carrito.</div>` : ''}
      ${String(it.pres || '').trim() ? `<div class="info"><b>Presentación</b><div class="txt">${esc(it.pres.trim())}</div></div>` : ''}
      ${String(it.text || '').trim() ? `<div class="info"><b>Descripción</b><div class="txt">${esc(it.text.trim())}</div></div>` : ''}
      ${String(it.uso || '').trim() ? `<div class="info"><b>Modo de uso / cuidados</b><div class="txt">${esc(it.uso.trim())}</div></div>` : ''}
    </div></div></div>`, 1);
  const o = $('.ov');
  $$('[data-i]', o).forEach(b => b.onclick = () => { P.i = +b.dataset.i; ficha(k) });
  $$('[data-col]', o).forEach(b => b.onclick = () => { P.color = b.dataset.col; P.i = 0; const vc = it.vars.filter(x => x.color === P.color); if (hasS && !vc.some(x => x.size === P.size && disp(x))) P.size = vc.filter(disp).length === 1 ? vc.find(disp).size : null; ficha(k) });
  $$('[data-sz]', o).forEach(b => b.onclick = () => { P.size = b.dataset.sz; ficha(k) });
  $$('[data-q]', o).forEach(b => b.onclick = () => { P.q = Math.max(1, Math.min(max, P.q + +b.dataset.q)); ficha(k) });
  $('[data-cart]', o).onclick = () => go('carrito');
  $$('[data-cat]', o).forEach(a => a.onclick = e => { e.preventDefault(); F.cat = a.dataset.cat; F.prov = ''; F.q = ''; F.f = 'all'; F.verP = 0; F.pg = 0; const q = $('#q'); if (q) q.value = ''; go(''); pintarBar(); lista() });
  const vp = $('#verprov'); if (vp) vp.onclick = e => { e.preventDefault(); F.prov = (it.vars.find(x => x.sid) || {}).sid || ''; F.q = ''; F.pg = 0; const q = $('#q'); if (q) q.value = ''; go(''); pintarBar(); lista() };
  const a = $('#add'); if (a) a.onclick = () => { const l = cart.find(x => x.code === v.code); if (l) l.qty += P.q; else cart.push({ code: v.code, qty: P.q, p: v.price, d: v.desc }); guardar(); toast('✓ Agregado: ' + v.desc + (P.q > 1 ? ' ×' + P.q : '')); P.q = 1; ficha(k) };
}

/* ---------- carrito ---------- */
function pintarCarritoBtn() {
  const n = cart.reduce((a, l) => a + l.qty, 0); const cn = $('#cn'); if (cn) cn.textContent = n;
  const mb = $('#mbar'); if (mb) { mb.classList.toggle('show', n > 0 && !$('.ov')); if (n) $('#mbtn').innerHTML = IC.cart + ' Ver carrito (' + n + ') · ' + money(calcular(cat, cart, { coupons: cups, reg: true }).sub) }
}
/* etiquetas de promo de una línea del carrito: TODAS las líneas que participan, no solo la que queda en $0 */
function etiquetasLinea(R, v, xs) {
  const ap = new Set((R.promos || []).map(p => p.id)), out = [], vistos = new Set(), todas = (cat.promos || []).filter(p => p.type !== 'pay' && p.type !== 'total');
  xs.filter(x => x.promo).forEach(x => (x.pids || []).forEach((id, i) => {
    const nm = (x.promo || '').split(' + ')[i] || x.promo; vistos.add(id);
    out.push(`<span class="tag am">🎁 ${x.disc >= 99.99 ? 'Va de regalo' : 'Con ' + (Math.round(x.disc * 10) / 10).toString().replace('.', ',') + '% de descuento'} · ${esc(nm)}</span>`);
  }));
  /* promo aplicada en la que esta línea participa pero se cobra completa (es la que la activa) */
  const cobra = xs.some(x => !x.promo);
  todas.filter(p => ap.has(p.id) && !vistos.has(p.id) && promosVar(v, [p]).length).forEach(p => { vistos.add(p.id); if (cobra) out.push(`<span class="tag am">💰 Se cobra · activa la promo · ${esc(p.name)}</span>`) });
  /* promo que todavía falta completar (hay aviso «Agregá 1 más…»): marcar los artículos que cuentan */
  (R.hints || []).forEach(h => { const p = todas.find(z => !vistos.has(z.id) && h.includes('«' + z.name + '»')); if (p && promosVar(v, [p]).length) { vistos.add(p.id); out.push(`<span class="tag am">🎁 Cuenta para «${esc(p.name)}»</span>`) } });
  return out;
}
/* pedido web abierto: si es por transferencia y no está pago, muestra «Pendiente de pago» y los datos para pagar (sin plazo: lo coordina el local).
   Para cancelar o avisar que pagó: WhatsApp al local (el cliente no cancela solo). */
const abierto = c => c.o === 'Web' && /pedido/i.test(c.t || '') && !/pagado|cobrado|entregado|cancel|venc|anul|factur/i.test(c.est || '');
/* número que entiende el cliente: el de su pedido web si vino de la web; si no, «Compra N°» (o Presupuesto / Pedido / Remito N°) */
const compraTit = c => c.w ? 'Pedido web N° ' + c.w : (/^venta|factura|ticket/i.test(c.t || '') ? 'Compra' : (c.t || 'Compra')) + ' N° ' + c.no;
function compraExtra(c) {
  if (!abierto(c)) return '';
  const T = ((cat.web || {}).pay || {}).transf || {}, nro = c.w ? 'web N° ' + c.w : c.no, tr = c.pago === 'Transferencia';
  const w = m => wa() ? `https://wa.me/${wa()}?text=${encodeURIComponent(m)}` : '';
  const bP = w(`Hola! Ya pagué el pedido ${nro} por transferencia (${money(c.tot)}). Te mando el comprobante.`), bC = w(`Hola! Quiero cancelar el pedido ${nro}.`);
  /* sin plazos ni cancelación automática: sigue «Pendiente de pago» hasta que el local lo marque desde el sistema */
  return `${tr ? `<div class="pend"><b>💳 Pendiente de pago</b> · te vamos a escribir para coordinar.${T.alias || T.cbu ? `<div class="sm" style="margin-top:4px">Datos para transferir: ${T.alias ? 'Alias <b>' + esc(T.alias) + '</b> ' : ''}${T.cbu ? 'CBU <b>' + esc(T.cbu) + '</b> ' : ''}${T.titular ? '· ' + esc(T.titular) : ''}${T.banco ? ' · ' + esc(T.banco) : ''}</div>` : ''}</div>` : ''}
    ${bP || bC ? `<div class="pacc">${tr && bP ? `<a class="b g sm2" href="${bP}" target="_blank" rel="noopener noreferrer">${IC.wa} Avisar que pagué</a>` : ''}${bC ? `<a class="b g sm2" href="${bC}" target="_blank" rel="noopener noreferrer">${IC.wa} Pedir cancelación</a>` : ''}</div>` : ''}`;
}
function lineasHtml(R, edit) {
  const byCode = {}; R.lines.forEach(x => { (byCode[x.code] = byCode[x.code] || []).push(x) });
  return cart.map(l => {
    const v = V.get(l.code); if (!v) return ''; const xs = byCode[l.code] || [], lista0 = r2(v.price * l.qty), neto = r2(xs.reduce((a, x) => a + x.price * x.qty * (1 - (x.disc || 0) / 100), 0)), fs = fotos(v.it, v.color), pr = etiquetasLinea(R, v, xs);
    const max = v.st == null ? 99 : v.st;
    return `<div class="ln"><div class="th">${fs.length ? `<img src="${foto(fs[0])}" alt="">` : ''}</div><div class="i"><div class="d">${esc(v.desc)}</div><div class="sm mut">${money(v.price)} c/u</div>${pr.length ? `<div class="tagrow">${pr.join('')}</div>` : ''}
    <div class="r">${edit ? `<div class="qty"><button data-m="${esc(l.code)}" aria-label="Menos">−</button><span>${l.qty}</span><button data-p="${esc(l.code)}" ${l.qty >= max ? 'disabled' : ''} aria-label="Más">+</button></div><button class="x" data-del="${esc(l.code)}" aria-label="Quitar">${IC.trash}</button>` : `<span class="mut">× ${l.qty}</span>`}
    <div class="t">${neto < lista0 - 0.004 ? `<s>${money(lista0)}</s>` : ''}${money(neto)}</div></div></div></div>`
  }).join('');
}
function totalesHtml(R, conEnvio) {
  return `<div class="sumr"><span>Subtotal</span><span>${money(R.raw)}</span></div>
  ${R.promos.map(p => `<div class="sumr dsc"><span>${esc(p.name)}</span><span>− ${money(p.d)}</span></div>`).join('')}
  ${R.pay ? `<div class="sumr dsc"><span>${esc(R.pay.name)} (${R.pay.pct}%)</span><span>− ${money(R.pay.d)}</span></div>` : ''}
  ${conEnvio && R.envio ? `<div class="sumr"><span>Envío <span class="sm mut">· ${esc(R.envio.txt)}</span></span><span>${R.envio.coord ? 'A coordinar' : R.envio.free ? '<b style="color:var(--ok)">Gratis</b>' : money(R.envio.price)}</span></div>` : ''}
  <div class="sumr tot"><span>Total</span><span>${money(conEnvio ? R.total : r2(R.sub - (R.pay ? R.pay.d : 0)))}</span></div>`;
}
function carrito() {
  const R = calcular(cat, cart, { coupons: cups, reg: true }), hayCup = (cat.promos || []).some(p => p.coupon && promoVigente(p, cat.used)), C = cat.env || {};
  panel(`<div class="ph2"><button class="x" data-c aria-label="Cerrar">${IC.close}</button><h2>Tu carrito</h2></div>
  <div class="pb">${!cart.length ? `<div class="empty">Tu carrito está vacío.<br><br><button class="b g" data-c>Ver productos</button></div>` : `
    ${cambiosHtml()}${vivoHtml()}<div class="box">${lineasHtml(R, 1)}</div>
    ${R.hints.map(h => `<div class="hint">💡 ${esc(h)}</div>`).join('')}
    ${hayCup ? `<div class="box"><div class="f"><label for="cup">¿Tenés un cupón?</label><div style="display:flex;gap:8px"><input id="cup" placeholder="Código" autocomplete="off"><button class="b g" id="cupb">Aplicar</button></div></div>${cups.length ? `<div style="margin-top:8px">${cups.map(c => `<span class="tag ok">${esc(c)} <button data-uc="${esc(c)}" style="border:0;background:none;cursor:pointer;color:inherit" aria-label="Quitar cupón">✕</button></span>`).join(' ')}</div>` : ''}</div>` : ''}
    <div class="box">${totalesHtml(R, 0)}${+C.free > 0 && (cat.web || {}).envio !== 0 ? `<div class="sm mut" style="margin-top:6px">${R.sub >= +C.free ? '🚚 Tenés envío gratis.' : '🚚 Envío gratis desde ' + money(C.free) + ' (te faltan ' + money(C.free - R.sub) + ').'}</div>` : ''}${promosOn().some(p => p.type === 'pay') ? `<div class="sm mut" style="margin-top:6px">${promosOn().filter(p => p.type === 'pay').map(p => '💳 ' + esc(promoTexto(p))).join('<br>')}</div>` : ''}</div>`}
  </div>${cart.length ? `<div class="pf"><button class="b w" id="seguir">Continuar con el pedido</button></div>` : ''}`);
  const o = $('.ov'); cambiosBind(carrito);
  $$('[data-p]', o).forEach(b => b.onclick = () => { const l = cart.find(x => x.code === b.dataset.p), v = V.get(l.code); if (v.st == null || l.qty < v.st) l.qty++; guardar(); carrito() });
  $$('[data-m]', o).forEach(b => b.onclick = () => { const l = cart.find(x => x.code === b.dataset.m); l.qty--; cart = cart.filter(x => x.qty > 0); guardar(); carrito() });
  $$('[data-del]', o).forEach(b => b.onclick = () => { cart = cart.filter(x => x.code !== b.dataset.del); guardar(); carrito() });
  $$('[data-uc]', o).forEach(b => b.onclick = () => { cups = cups.filter(x => x !== b.dataset.uc); lset(KU, cups); carrito() });
  const cb = $('#cupb'); if (cb) cb.onclick = () => { const c = $('#cup').value.trim(); if (!c) return; if (!(cat.promos || []).some(p => p.coupon && norm(p.coupon) === norm(c) && promoVigente(p, cat.used))) { toast('Ese cupón no existe o no está vigente.'); return } if (!cups.some(x => norm(x) === norm(c))) cups.push(c.toUpperCase()); lset(KU, cups); carrito() };
  const s = $('#seguir'); if (s) s.onclick = () => go('pedido');
}

/* ---------- pedido (registro + entrega + pago) ---------- */
function pagos() { const W = cat.web || {}, p = W.pay || {}, o = []; if (p.transf) o.push(['Transferencia', 'Transferencia bancaria', 'Te mostramos los datos al confirmar.']); if (p.efectivo !== 0) o.push(['Efectivo', 'Efectivo', 'Pagás al retirar o al recibir.']); if (p.wa !== 0) o.push(['A coordinar', 'A coordinar con el local', 'Te contactamos por WhatsApp para coordinar el pago.']); return o }
function pedido() {
  if (!cart.length) { go('carrito'); return }
  const W = cat.web || {}, ent = [], PG = pagos();
  if (W.retiro !== 0) ent.push(['retiro', 'Retiro en el local', [cat.biz.dom, cat.biz.loc].filter(Boolean).join(', ') || 'Coordinamos el retiro.']);
  if (W.envio !== 0) ent.push(['envio', 'Envío a domicilio', 'El costo depende de tu localidad.']);
  if (!CK) CK = { d: { dir: '', cp: '', loc: '', prov: '' }, dm: '', ent: ent[0] ? ent[0][0] : 'retiro', pago: PG[0] ? PG[0][0] : '', nota: '', err: '', bad: [], dirOk: 0 };
  /* a dónde se manda: su domicilio, su dirección de envío o otra (el domicilio de la ficha no se toca) */
  if (ME && !CK.dirOk) { CK.dm = ME.dl && ME.dl.a ? 'dl' : ME.dir ? 'dom' : 'otra'; CK.d = { dir: '', cp: '', loc: '', prov: '' }; CK.dirOk = 1 }
  if (!ME) CK.dm = 'otra';
  if (!ent.some(e => e[0] === CK.ent)) CK.ent = ent[0][0];
  const d = CK.d, E = dirEnvio(), R = calcular(cat, cart, { coupons: cups, reg: true, pay: CK.pago, entrega: CK.ent, loc: E.loc, barrio: E.barrio });
  const fld = (k, l, o = {}) => `<div class="f ${o.full ? 'full' : ''} ${CK.bad.includes(k) ? 'bad' : ''}"><label for="f_${k}">${l}${o.req ? ' <span class="req">*</span>' : ''}</label>${o.sel ? `<select id="f_${k}" data-k="${k}"><option value="">Elegí…</option>${o.sel.map(x => `<option${x === d[k] ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>` : `<input id="f_${k}" data-k="${k}" value="${esc(d[k])}" ${o.at || ''}>`}</div>`;
  const zl = ((cat.env || {}).zones || []).map(z => z.loc);
  panel(`<div class="ph2"><button class="x" data-back aria-label="Volver al carrito">${IC.back}</button><h2>Finalizar pedido</h2></div>
  <div class="pb">${cambiosHtml()}${vivoHtml()}
    <div class="box"><h3><span class="st">1</span>Tu cuenta</h3>
      ${ME ? `${avisoReset()}<div class="me"><div class="i">${ME.conocido ? `<div class="sm" style="color:var(--ok);font-weight:700">✓ Ya sos cliente de ${esc((cat.biz || {}).name || 'la tienda')}</div>` : ''}<b>${esc(ME.nombre + ' ' + ME.apellido)}</b><div class="sm">DNI ${esc(ME.dni)} · Tel. ${esc(ME.tel)}<br>${esc(ME.email)}</div></div><div style="display:flex;flex-direction:column;gap:6px"><button class="b g" id="editar" style="min-height:36px;padding:6px 12px">Editar mis datos</button><button class="b g" id="salir" style="min-height:36px;padding:6px 12px">No soy yo</button></div></div>`
      : `<p class="sm mut" style="margin:0 0 10px">Para hacer el pedido ingresá a tu cuenta, o creala: es una sola vez. Si ya compraste en el local, te reconocemos con tu nombre, apellido y DNI.</p><div id="auth"></div>`}
    </div>
    <div class="box"><h3><span class="st">2</span>Entrega</h3>
      ${ent.map(e => `<label class="rad${CK.ent === e[0] ? ' on' : ''}"><input type="radio" name="ent" value="${e[0]}" ${CK.ent === e[0] ? 'checked' : ''}><span class="rt"><b>${e[1]}</b><span class="sm mut">${esc(e[2])}</span></span></label>`).join('')}
      ${CK.ent === 'envio' ? `${dirOpciones()}${CK.dm === 'otra' ? `<div class="fg" style="margin-top:6px">${fld('dir', 'Dirección (calle, número, piso/depto)', { req: 1, full: 1, at: 'autocomplete="street-address"' })}${fld('loc', 'Localidad', { req: 1, at: 'list="locs" autocomplete="address-level2"' })}${fld('cp', 'Código postal <span class="mut" style="font-weight:400">(opcional)</span>', { at: 'inputmode="numeric" autocomplete="postal-code"' })}${fld('prov', 'Provincia', { req: 1, full: d.prov !== 'CABA', sel: PROVS })}${d.prov === 'CABA' ? fld('barrio', 'Barrio', { req: 1, sel: BARRIOS }) : ''}</div>` : ''}
      <datalist id="locs">${[...new Set([...zl, ...LOCS.filter(x => !d.prov || x.v === d.prov).map(x => x.n)])].slice(0, 800).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      ${R.envio ? `<div class="sm" style="margin-top:8px">🚚 Envío: <b>${R.envio.coord ? 'a coordinar' : R.envio.free ? 'gratis' : money(R.envio.price)}</b> <span class="mut">· ${esc(R.envio.txt)}</span></div>` : ''}` : ''}
    </div>
    <div class="box"><h3><span class="st">3</span>Pago</h3>
      ${PG.map(p => { const pp = promosOn().filter(x => x.type === 'pay' && (x.params.method === 'Todos' || norm(x.params.method) === norm(p[0]))).sort((a, b) => b.params.pct - a.params.pct)[0]; return `<label class="rad${CK.pago === p[0] ? ' on' : ''}"><input type="radio" name="pago" value="${esc(p[0])}" ${CK.pago === p[0] ? 'checked' : ''}><span class="rt"><b>${esc(p[1])} ${pp ? `<span class="tag ok">${pp.params.pct}% off</span>` : ''}</b><span class="sm mut">${esc(p[2])}</span></span></label>` }).join('')}
      <div class="f" style="margin-top:6px"><label for="f_nota">Nota para el local <span class="mut" style="font-weight:400">(opcional)</span></label><textarea id="f_nota" rows="2" maxlength="500" placeholder="Ej: horario para recibir, referencias">${esc(CK.nota)}</textarea></div>
    </div>
    <div class="box"><h3>Resumen</h3>${lineasHtml(R, 0)}<div style="margin-top:8px">${totalesHtml(R, 1)}</div></div>
    ${CK.err ? `<div class="err" id="ckerr">${esc(CK.err)}</div>` : ''}
    <input name="web" id="f_web" tabindex="-1" autocomplete="off" style="position:absolute;left:-5000px" aria-hidden="true">
  </div>
  <div class="pf"><button class="b ok w" id="conf" ${ME && !CAMB.length ? '' : 'disabled'}>${!ME ? 'Ingresá a tu cuenta para confirmar' : CAMB.length ? 'Revisá los cambios de arriba para seguir' : 'Confirmar pedido · ' + money(R.total)}</button><div class="sm mut" style="text-align:center;margin-top:6px">El local confirma el pedido y te contacta. No se cobra nada online.</div></div>`, 0, 1);
  const o = $('.ov');
  $('[data-back]', o).onclick = () => go('carrito');
  if (!ME) authMontar($('#auth'), () => { CK.dirOk = 0; pedido() });
  const ed = $('#editar'); if (ed) ed.onclick = () => { AU.volver = 'pedido'; go('cuenta/datos') };
  const sl = $('#salir'); if (sl) sl.onclick = async () => { await cerrarSesion(); CK.dirOk = 0; ['dir', 'cp', 'loc', 'prov'].forEach(k => d[k] = ''); pedido() };
  $$('[data-k]', o).forEach(i => {
    i.addEventListener('input', () => { d[i.dataset.k] = i.value; if (CK.bad.includes(i.dataset.k)) { CK.bad = CK.bad.filter(x => x !== i.dataset.k); i.closest('.f').classList.remove('bad') } });
    i.addEventListener('change', () => { const k = i.dataset.k; if (['dir', 'loc'].includes(k)) d[k] = i.value = tc(i.value.trim()); if (k === 'loc' || k === 'prov') { barrioAuto(d); autoLoc(d, k); setTimeout(pedido) } if (k === 'barrio') setTimeout(pedido) });
  });
  $$('input[name=ent]', o).forEach(r => r.onchange = () => { CK.ent = r.value; pedido() });
  $$('input[name=dm]', o).forEach(r => r.onchange = () => { CK.dm = r.value; CK.bad = []; pedido() });
  $$('input[name=pago]', o).forEach(r => r.onchange = () => { CK.pago = r.value; pedido() });
  $('#f_nota').oninput = e => CK.nota = e.target.value;
  $('#conf').onclick = () => confirmar(R); cambiosBind(pedido);
}
/* localidad → código postal y provincia, como en el sistema */
function autoLoc(d, k) {
  const m = LOCS.filter(x => x.k === norm(d.loc) && (!d.prov || k === 'loc' || x.v === d.prov));
  if (k === 'loc' && m.length) { const pv = [...new Set(m.map(x => x.v))]; if (pv.length === 1) d.prov = pv[0]; const cps = [...new Set(m.filter(x => !d.prov || x.v === d.prov).map(x => x.cp))]; if (cps.length === 1 && !d.cp) d.cp = cps[0] }
  if (k === 'prov' && d.loc && !d.cp) { const cps = [...new Set(m.map(x => x.cp))]; if (cps.length === 1) d.cp = cps[0] }
}
/* dirección a la que va el envío según lo elegido */
function dirEnvio() {
  if (CK && CK.dm === 'dom' && ME) return { dir: ME.dir, loc: ME.loc, cp: ME.cp, prov: ME.prov, barrio: ME.barrio || '' };
  if (CK && CK.dm === 'dl' && ME && ME.dl) return { dir: ME.dl.a, loc: ME.dl.l, cp: '', prov: ME.dl.p, barrio: ME.dl.b || '' };
  return CK ? CK.d : {};
}
function dirOpciones() {
  if (!ME) return '';
  const tx = (a, l, p, b) => [a, locTxt(l, b), p].filter(Boolean).join(', '), op = [];
  if (ME.dir) op.push(['dom', '🏠 Mi domicilio', tx(ME.dir, ME.loc, ME.prov, ME.barrio)]);
  if (ME.dl && ME.dl.a) op.push(['dl', '🚚 Mi dirección de envío', tx(ME.dl.a, ME.dl.l, ME.dl.p, ME.dl.b)]);
  if (!op.length) return '<div class="sm mut" style="margin-top:6px">¿A dónde te lo mandamos?</div>';
  op.push(['otra', '✏️ Otra dirección', 'Queda guardada como tu dirección de envío para la próxima.']);
  return `<div class="sm" style="margin:8px 0 4px;font-weight:600">¿A dónde te lo mandamos?</div>` + op.map(x => `<label class="rad${CK.dm === x[0] ? ' on' : ''}"><input type="radio" name="dm" value="${x[0]}" ${CK.dm === x[0] ? 'checked' : ''}><span class="rt"><b>${x[1]}</b><span class="sm mut">${esc(x[2])}</span></span></label>`).join('');
}
function validar() {
  const d = CK.d, b = [], m = [];
  if (!ME) m.push('Ingresá a tu cuenta o creala para hacer el pedido.');
  if (CK.ent === 'envio') { const E = dirEnvio(), e = ['dir', 'loc', 'prov'].concat(E.prov === 'CABA' ? ['barrio'] : []).filter(k => !String(E[k] || '').trim()); if (e.length) { if (CK.dm === 'otra') b.push(...e); else CK.dm = 'otra'; m.push('Para el envío completá dirección, localidad, provincia' + (E.prov === 'CABA' ? ' y barrio.' : '.')) } }
  if (!CK.pago) m.push('Elegí cómo vas a pagar.');
  CK.bad = b; return m.join(' ');
}
async function confirmar(R) {
  if (busy) return; const er = validar(); if (er) { CK.err = er; pedido(); const e = $('#ckerr'); if (e) e.scrollIntoView({ block: 'center' }); return }
  busy = true; const bt = $('#conf'); bt.disabled = true; bt.textContent = 'Enviando pedido…';
  const d = dirEnvio(), body = { cliente: { dir: d.dir, cp: d.cp, loc: d.loc, prov: d.prov, barrio: d.prov === 'CABA' ? d.barrio || '' : '' }, entrega: CK.ent, pago: CK.pago, items: cart, cupones: cups, nota: CK.nota, total: R.total, vistos: Object.fromEntries(cart.filter(l => l.p != null).map(l => [l.code, l.p])), web: ($('#f_web') || {}).value || '' };
  let r, j; try { r = await fetch(API + '/pedido', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Sesion': SES }, body: JSON.stringify(body) }); j = await r.json() } catch (e) { r = null }
  busy = false;
  if (!r) { CK.err = 'No pudimos enviar el pedido (sin conexión). Probá de nuevo.'; pedido(); return }
  if (!r.ok) {
    CK.err = j.error || 'No se pudo hacer el pedido.';
    if (r.status === 401 && j.sesion === 0) { sesionFuera(); CK.err = 'Tu sesión terminó. Ingresá de nuevo para confirmar.' }
    if (r.status === 409 && j.cambios) { j.cambios.forEach(c => { const k = 'pr:' + c.code + ':' + c.ahora; if (!CAMB.some(x => x.k === k)) CAMB.push({ k, t: `El precio de «${c.desc}» cambió de ${money(c.antes)} a ${money(c.ahora)}.`, code: c.code }) }); lset(KX, CAMB); CK.err = '' }
    if (r.status === 409) { await cargar().catch(() => { }); if (j.sinStock) j.sinStock.forEach(s => { const l = cart.find(x => x.code === s.code); if (l) l.qty = Math.min(l.qty, s.quedan) }); cart = cart.filter(x => x.qty > 0); guardar(); if (j.sinStock) CK.err += ' Ajustamos tu carrito a lo que hay.'; if (!cart.length) { CK = null; go('carrito'); toast(j.error); return } }
    pedido(); const e = $('#ckerr'); if (e) e.scrollIntoView({ block: 'center' }); return;
  }
  /* como el servidor: sin domicilio → pasa a ser el domicilio; otra distinta del domicilio → su dirección de envío */
  if (CK.ent === 'envio') { const ig = (x, y) => norm(x || '') === norm(y || ''); if (!ME.dir) Object.assign(ME, { dir: d.dir, cp: d.cp, loc: d.loc, prov: d.prov, barrio: d.barrio || '' }); else if (!(ig(d.dir, ME.dir) && ig(d.loc, ME.loc) && ig(d.prov, ME.prov) && ig(d.barrio, ME.barrio))) ME.dl = { a: d.dir, l: d.loc, p: d.prov, ...(d.barrio ? { b: d.barrio } : {}) } }
  try { sessionStorage.setItem('bs_ok_' + L, JSON.stringify({ no: j.no, total: j.total, calc: j.calc, pago: CK.pago, ent: CK.ent, d: { ...ME, ...(CK.ent === 'envio' ? d : {}) }, nota: CK.nota })) } catch (e) { }
  cart = []; cups = []; CAMB = []; lset(KX, CAMB); lset(KU, cups); guardar(); CK = null; cargar().catch(() => { });
  go('listo');
}

/* ---------- cuentas: usuario = email, contraseña sugerida = DNI ---------- */
let AU = { modo: 'entrar', d: { nombre: '', apellido: '', dni: '', tel: '', email: '', pass: '' }, usarDni: true, err: '', bad: [], volver: '' };
async function capi(path, body, method) {
  const r = await fetch(API + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-Sesion': SES }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
  const j = await r.json().catch(() => ({})); if (r.status === 401 && j.sesion === 0) sesionFuera(); if (!r.ok) throw Object.assign(new Error(j.error || 'No se pudo completar.'), { st: r.status }); return j;
}
function sesionFuera() { SES = ''; ME = null; AU.modo = 'entrar'; AU.d = { nombre: '', apellido: '', dni: '', tel: '', email: '', pass: '' }; try { localStorage.removeItem(KS) } catch (e) { } pintarUsuario() }
async function cerrarSesion() { try { await capi('/cuenta/salir', {}) } catch (e) { } sesionFuera(); toast('Saliste de tu cuenta.') }
/* si entra desde otro dispositivo con el carrito vacío, recupera el que dejó guardado */
function carritoDeNube(c) { if (cart.length || !Array.isArray(c) || !c.length) { if (cart.length) carritoNube(); return } cart = c.filter(l => V.has(l.code)).map(l => { const v = V.get(l.code); return { code: l.code, qty: v.st == null ? l.qty : Math.min(l.qty, v.st), p: v.price, d: v.desc } }).filter(l => l.qty > 0); lset(KC, cart); pintarCarritoBtn() }
function entrarOk(j) { SES = j.sesion; ME = j.cuenta; lset(KS, SES); capi('/cuenta').then(x => carritoDeNube(x.carrito)).catch(() => { }); AU.err = ''; AU.bad = []; AU.d.pass = ''; AU.modo = 'entrar'; pintarUsuario() }
const avisoReset = () => ME && ME.reset ? `<div class="hint" style="margin:0 0 10px">🔑 El local restableció tu contraseña: ahora es tu DNI. Te recomendamos <a href="#cuenta/clave" style="color:inherit;font-weight:700">cambiarla</a>.</div>` : '';
/* formulario de ingreso / creación, se usa en «Mi cuenta» y en el checkout */
function authMontar(el, listo) {
  const d = AU.d, f = (k, l, at) => `<div class="f ${AU.bad.includes(k) ? 'bad' : ''}"><label for="a_${k}">${l} <span class="req">*</span></label><input id="a_${k}" data-a="${k}" value="${esc(d[k])}" ${at || ''}></div>`;
  const tabs = `<div class="bar" style="margin:0 0 12px"><button class="chip${AU.modo === 'entrar' ? ' on' : ''}" data-m="entrar">Ingresar</button><button class="chip${AU.modo === 'crear' ? ' on' : ''}" data-m="crear">Crear cuenta</button></div>`;
  let h = '';
  if (AU.modo === 'entrar') h = `${tabs}<div class="fg">${f('email', 'Email (tu usuario)', 'type="email" autocomplete="username" inputmode="email"')}${f('pass', 'Contraseña', 'type="password" autocomplete="current-password"')}</div><div class="sm mut" style="margin-top:6px">Si no la cambiaste, tu contraseña es tu DNI (sin puntos).</div><button class="b w" id="a_go" style="margin-top:10px">Ingresar</button><button class="b g w" data-m="olvide" style="margin-top:8px">Olvidé mi contraseña</button>`;
  else if (AU.modo === 'crear') h = `${tabs}<div class="fg">${f('nombre', 'Nombre', 'autocomplete="given-name"')}${f('apellido', 'Apellido', 'autocomplete="family-name"')}${f('dni', 'DNI', 'inputmode="numeric" maxlength="10" placeholder="Sin puntos"')}${f('tel', 'Teléfono / WhatsApp', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="Ej: 11 5555 6666"')}<div class="full">${f('email', 'Email (va a ser tu usuario)', 'type="email" autocomplete="email" inputmode="email"')}</div></div>
    <label class="rad${AU.usarDni ? ' on' : ''}" style="margin-top:10px"><input type="checkbox" id="a_udni" ${AU.usarDni ? 'checked' : ''}><span class="rt"><b>Usar mi DNI como contraseña</b><span class="sm mut">Fácil de recordar. Después la podés cambiar.</span></span></label>
    ${AU.usarDni ? '' : `<div class="fg">${f('pass', 'Contraseña (mínimo 6)', 'type="password" autocomplete="new-password"')}</div>`}
    <button class="b w" id="a_go" style="margin-top:10px">Crear mi cuenta</button>`;
  else h = `<div class="box" style="margin:0"><h3>¿Olvidaste tu contraseña?</h3><p class="sm" style="margin:0 0 10px">Pedile al local que te la restablezca: vuelve a ser tu DNI y después la podés cambiar.</p>${wa() ? `<a class="b ok w" href="https://wa.me/${wa()}?text=${encodeURIComponent('Hola! Olvidé mi contraseña de la tienda web. Mi email es ' + (d.email || '…') + '. ¿Me la restablecen?')}" target="_blank" rel="noopener">${IC.wa} Pedirla por WhatsApp</a>` : `<p class="sm">Comunicate con el local.</p>`}<button class="b g w" data-m="entrar" style="margin-top:8px">Volver a ingresar</button></div>`;
  el.innerHTML = h + (AU.err ? `<div class="err">${esc(AU.err)}</div>` : '') + '<input id="a_web" tabindex="-1" autocomplete="off" style="position:absolute;left:-5000px" aria-hidden="true">';
  $$('[data-m]', el).forEach(b => b.onclick = () => { AU.modo = b.dataset.m; AU.err = ''; AU.bad = []; authMontar(el, listo) });
  $$('[data-a]', el).forEach(i => { i.oninput = () => { d[i.dataset.a] = i.value }; i.onchange = () => { const k = i.dataset.a; if (k === 'nombre' || k === 'apellido') d[k] = i.value = tc(i.value.trim()); if (k === 'dni') d.dni = i.value = i.value.replace(/\D/g, ''); if (k === 'email') d.email = i.value = i.value.trim().toLowerCase() }; i.onkeydown = e => { if (e.key === 'Enter') $('#a_go', el).click() } });
  const u = $('#a_udni', el); if (u) u.onchange = () => { AU.usarDni = u.checked; authMontar(el, listo) };
  const g = $('#a_go', el); if (g) g.onclick = async () => {
    AU.err = ''; AU.bad = [];
    if (AU.modo === 'entrar') { if (!d.email) AU.bad.push('email'); if (!d.pass) AU.bad.push('pass'); }
    else { ['nombre', 'apellido'].forEach(k => { if (!d[k].trim()) AU.bad.push(k) }); if (!/^\d{7,8}$/.test(d.dni)) AU.bad.push('dni'); if (d.tel.replace(/\D/g, '').length < 8) AU.bad.push('tel'); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.email)) AU.bad.push('email'); if (!AU.usarDni && d.pass.length < 6) AU.bad.push('pass') }
    if (AU.bad.length) { AU.err = AU.modo === 'entrar' ? 'Completá tu email y contraseña.' : AU.bad.length === 1 && AU.bad[0] === 'dni' ? 'El DNI tiene que tener 7 u 8 números.' : AU.bad.length === 1 && AU.bad[0] === 'pass' ? 'La contraseña tiene que tener al menos 6 caracteres.' : 'Revisá los campos marcados.'; authMontar(el, listo); return }
    g.disabled = true; g.textContent = AU.modo === 'entrar' ? 'Ingresando…' : 'Creando tu cuenta…';
    try {
      const j = AU.modo === 'entrar' ? await capi('/cuenta/entrar', { email: d.email, pass: d.pass }) : await capi('/cuenta/crear', { ...d, usarDni: AU.usarDni, web: ($('#a_web', el) || {}).value || '' });
      const nuevo = AU.modo === 'crear'; entrarOk(j);
      toast(nuevo ? (ME.conocido ? '¡Listo! Ya eras cliente: vinculamos tu cuenta.' : '¡Listo! Tu cuenta quedó creada.') : '¡Hola ' + ME.nombre + '!');
      listo();
    } catch (e) { AU.err = e.message; authMontar(el, listo) }
  };
}
function pintarUsuario() { const b = $('#ubtn'); if (b) { b.innerHTML = (ME ? `<span class="ini">${esc((ME.nombre || '?')[0].toUpperCase())}</span>` : IC.user) + `<span class="un">${ME ? esc(ME.nombre) : 'Ingresar'}</span>`; b.setAttribute('aria-label', ME ? 'Mi cuenta (' + ME.nombre + ')' : 'Ingresar') } }
/* «Mi cuenta»: Mis compras (paginado) · Mis datos · Contraseña · Salir */
let MC = { tab: 'compras', compras: null, pg: 0, err: '', fil: 'todo' };
/* Mis compras: «Compras» = ventas/facturas ya hechas · «Pedidos» = pedidos, presupuestos y remitos que siguen abiertos */
const esPed = c => /pedido|presupuesto|remito/i.test(c.t || '');
async function cuenta(tab) {
  MC.tab = tab || 'compras';
  const head = `<div class="ph2"><button class="x" data-c aria-label="Cerrar">${IC.close}</button><h2>${ME ? 'Mi cuenta' : 'Ingresar'}</h2></div>`;
  if (!ME) { panel(head + `<div class="pb"><div class="box"><p class="sm mut" style="margin:0 0 10px">Con tu cuenta ves todas tus compras (en la web y en el local) y tus datos. Si ya compraste en el local, al crearla te reconocemos con tu nombre, apellido y DNI.</p><div id="auth"></div></div></div>`); authMontar($('#auth'), () => cuenta(MC.tab)); return }
  const T = [['compras', 'Mis compras'], ['datos', 'Mis datos'], ['clave', 'Contraseña']];
  const vol = AU.volver === 'pedido' && cart.length ? `<button class="b ok w" id="volver" style="margin-bottom:12px">← Volver al pedido</button>` : '';
  let body = '';
  if (MC.tab === 'compras') {
    if (!MC.compras) { panel(head + `<div class="pb">${vol}<div class="load" style="padding:40px 0">Cargando tus compras…</div></div>`); try { const j = await capi('/cuenta'); ME = j.cuenta; MC.compras = j.compras; MC.pg = 0 } catch (e) { MC.compras = []; MC.err = e.message } if (!ME) return cuenta(); return cuenta('compras') }
    const TODO = MC.compras, nP = TODO.filter(esPed).length, nC = TODO.length - nP;
    if (!nP || !nC) MC.fil = 'todo';   /* los filtros solo aparecen si hay compras Y pedidos abiertos; si hay de una sola clase no sirven */
    const L = MC.fil === 'ped' ? TODO.filter(esPed) : MC.fil === 'com' ? TODO.filter(c => !esPed(c)) : TODO, PS = 10, n = Math.max(1, Math.ceil(L.length / PS)); MC.pg = Math.min(MC.pg, n - 1);
    const fil = nP && nC ? `<div class="bar" style="margin:0 0 10px">${[['todo', 'Todo', TODO.length], ['com', 'Compras', nC], ['ped', 'Pedidos', nP]].map(f => `<button class="chip${MC.fil === f[0] ? ' on' : ''}" data-fil="${f[0]}">${f[1]} (${f[2]})</button>`).join('')}</div>` : '';
    const fd = f => { const x = new Date(f); return isNaN(x) ? '' : x.toLocaleDateString('es-AR') }, cls = e => /pagad|cobrad|entregad|factur/i.test(e) ? 'ok' : /cancel|venc|anul/i.test(e) ? 'no' : 'pe';   /* colores fijos: verde listo, ámbar en curso, rojo cancelado */
    body = fil + (!L.length ? `<div class="empty">${MC.err ? esc(MC.err) : MC.fil === 'ped' ? 'No tenés pedidos abiertos.' : MC.fil === 'com' ? 'Todavía no tenés compras.' : 'Todavía no tenés compras.'}</div>` : '') + L.slice(MC.pg * PS, MC.pg * PS + PS).map(c => `<div class="box" style="margin-bottom:10px"><div style="display:flex;gap:8px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap"><div><b>${esc(compraTit(c))}</b><div class="sm mut">${fd(c.f)} · ${c.o === 'Web' ? '🌐 Tienda web' : '🏪 En el local'}</div>${c.w && !/^W-/.test(String(c.no)) ? `<div class="sm mut" style="font-size:12px">Comprobante del local: ${esc(c.t)} ${esc(c.no)}</div>` : ''}</div><div style="text-align:right;margin-left:auto"><b>${money(c.tot)}</b><div><span class="tag ${cls(c.est)}">${esc(c.est)}</span></div></div></div><div class="sm" style="margin-top:6px">${(c.it || []).slice(0, 4).map(x => esc(x[0] + ' × ' + x[1])).join('<br>')}${(c.it || []).length > 4 ? `<br><span class="mut">y ${c.it.length - 4} más</span>` : ''}</div>${compraExtra(c)}</div>`).join('') + pager(L.length, MC.pg, PS, 'compras');
  } else if (MC.tab === 'datos') {
    const D = MC.dd || (MC.dd = { tel: ME.tel, email: ME.email, dir: ME.dir, loc: ME.loc, cp: ME.cp, prov: ME.prov, barrio: ME.barrio || '', dl_a: (ME.dl || {}).a || '', dl_l: (ME.dl || {}).l || '', dl_p: (ME.dl || {}).p || '', dl_b: (ME.dl || {}).b || '' });
    const f = (k, l, at, full) => `<div class="f ${full ? 'full' : ''}"><label for="m_${k}">${l}</label><input id="m_${k}" data-d="${k}" value="${esc(D[k] || '')}" ${at || ''}></div>`;
    body = `<div class="box"><div class="fg"><div class="f"><label>Nombre y apellido</label><input value="${esc(ME.nombre + ' ' + ME.apellido)}" disabled></div><div class="f"><label>DNI</label><input value="${esc(ME.dni)}" disabled></div>${f('tel', 'Teléfono / WhatsApp', 'type="tel" inputmode="tel"')}${f('email', 'Email (tu usuario)', 'type="email" inputmode="email"')}${f('dir', 'Dirección', '', 1)}${f('loc', 'Localidad', 'list="locs2"')}${f('cp', 'Código postal', 'inputmode="numeric"')}<div class="f full"><label for="m_prov">Provincia</label><select id="m_prov" data-d="prov"><option value="">Elegí…</option>${PROVS.map(x => `<option${x === D.prov ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>
    ${D.prov === 'CABA' ? `<div class="f full"><label for="m_barrio">Barrio</label><select id="m_barrio" data-d="barrio"><option value="">Elegí…</option>${BARRIOS.map(x => `<option${x === D.barrio ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>` : ''}
    <div class="f full" style="margin-top:6px"><b>🚚 Dirección de envío</b> <span class="sm mut">(opcional: si te mandamos los pedidos a otro lugar que tu domicilio)</span></div>${f('dl_a', 'Dirección de envío', '', 1)}${f('dl_l', 'Localidad', 'list="locs3"')}<div class="f"><label for="m_dl_p">Provincia</label><select id="m_dl_p" data-d="dl_p"><option value="">Elegí…</option>${PROVS.map(x => `<option${x === D.dl_p ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>${D.dl_p === 'CABA' ? `<div class="f"><label for="m_dl_b">Barrio</label><select id="m_dl_b" data-d="dl_b"><option value="">Elegí…</option>${BARRIOS.map(x => `<option${x === D.dl_b ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select></div>` : ''}</div>
    <datalist id="locs3">${[...new Set(LOCS.filter(x => !D.dl_p || x.v === D.dl_p).map(x => x.n))].slice(0, 800).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <datalist id="locs2">${[...new Set(LOCS.filter(x => !D.prov || x.v === D.prov).map(x => x.n))].slice(0, 800).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    <div class="sm mut" style="margin-top:8px">Para cambiar nombre, apellido o DNI, pedíselo al local.</div>${MC.err ? `<div class="err">${esc(MC.err)}</div>` : ''}<button class="b w" id="m_save" style="margin-top:10px">Guardar mis datos</button></div>`;
  } else {
    body = `<div class="box">${avisoReset()}<div class="fg"><div class="f full"><label for="k_a">Contraseña actual</label><input id="k_a" type="password" autocomplete="current-password"></div><div class="f"><label for="k_n">Contraseña nueva (mínimo 6)</label><input id="k_n" type="password" autocomplete="new-password"></div><div class="f"><label for="k_r">Repetí la nueva</label><input id="k_r" type="password" autocomplete="new-password"></div></div>${MC.err ? `<div class="err">${esc(MC.err)}</div>` : ''}<button class="b w" id="k_save" style="margin-top:10px">Cambiar contraseña</button></div>`;
  }
  panel(head + `<div class="pb">${vol}${MC.tab !== 'clave' ? avisoReset() : ''}<div class="me" style="margin-bottom:12px"><div class="i"><b>${esc(ME.nombre + ' ' + ME.apellido)}</b><div class="sm">${esc(ME.email)}</div></div><button class="b g" id="salir" style="min-height:36px;padding:6px 12px">Salir</button></div>
    <div class="bar" style="margin:0 0 12px">${T.map(t => `<button class="chip${MC.tab === t[0] ? ' on' : ''}" data-t="${t[0]}">${t[1]}</button>`).join('')}</div>${body}</div>`, 0, 1);
  const o = $('.ov');
  $$('[data-t]', o).forEach(b => b.onclick = () => { MC.err = ''; if (b.dataset.t === 'compras') MC.compras = null; go('cuenta/' + b.dataset.t) });
  $('#salir', o).onclick = async () => { await cerrarSesion(); MC = { tab: 'compras', compras: null, pg: 0, err: '' }; go('') };
  const vb = $('#volver', o); if (vb) vb.onclick = () => { AU.volver = ''; if (CK) CK.dirOk = 0; go('pedido') };
  pagerBind(o, 'compras', p => { MC.pg = p; cuenta('compras'); $('.pan').scrollTop = 0 });
  $$('[data-fil]', o).forEach(b => b.onclick = () => { MC.fil = b.dataset.fil; MC.pg = 0; cuenta('compras') });
  $$('[data-d]', o).forEach(i => { i.oninput = () => MC.dd[i.dataset.d] = i.value; i.onchange = () => { const k = i.dataset.d; if (['dir', 'loc', 'dl_a', 'dl_l'].includes(k)) MC.dd[k] = i.value = tc(i.value.trim()); if (k === 'loc' || k === 'prov') { barrioAuto(MC.dd); autoLoc(MC.dd, k); setTimeout(() => cuenta('datos')) } if (k === 'dl_l' || k === 'dl_p') { barrioAuto(MC.dd, { loc: 'dl_l', prov: 'dl_p', b: 'dl_b' }); const t = { loc: MC.dd.dl_l, prov: MC.dd.dl_p, cp: 'x' }; autoLoc(t, k === 'dl_l' ? 'loc' : 'prov'); MC.dd.dl_p = t.prov; setTimeout(() => cuenta('datos')) } } });
  const ms = $('#m_save', o); if (ms) ms.onclick = async () => { MC.err = ''; ms.disabled = true; try { const D = MC.dd; if (D.dl_a && (!D.dl_l || !D.dl_p)) throw new Error('Para la dirección de envío completá también localidad y provincia.'); if (D.prov === 'CABA' && !D.barrio) throw new Error('Elegí tu barrio.'); if (D.dl_a && D.dl_p === 'CABA' && !D.dl_b) throw new Error('Elegí el barrio de la dirección de envío.'); const j = await capi('/cuenta/datos', { ...D, barrio: D.prov === 'CABA' ? D.barrio : '', dl: D.dl_a ? { a: D.dl_a, l: D.dl_l, p: D.dl_p, ...(D.dl_p === 'CABA' && D.dl_b ? { b: D.dl_b } : {}) } : null }); ME = j.cuenta; MC.dd = null; pintarUsuario(); toast('✓ Datos guardados. El local los ve actualizados.'); if (AU.volver === 'pedido' && cart.length) { AU.volver = ''; if (CK) CK.dirOk = 0; go('pedido'); return } } catch (e) { MC.err = e.message } cuenta('datos') };
  const ks = $('#k_save', o); if (ks) ks.onclick = async () => { MC.err = ''; const a = $('#k_a').value, n = $('#k_n').value; if (n !== $('#k_r').value) { MC.err = 'Las dos contraseñas nuevas no coinciden.'; return cuenta('clave') } ks.disabled = true; try { await capi('/cuenta/clave', { actual: a, nueva: n }); ME.reset = false; toast('✓ Contraseña cambiada.') } catch (e) { MC.err = e.message } cuenta('clave') };
}
/* paginado, igual que en el sistema: «Mostrando a–b de N», ‹ Anterior, páginas, Siguiente › */
function pager(t, c, ps, k) {
  const n = Math.ceil(t / ps); if (n <= 1) return ''; let h = '', pv = -1;
  for (let i = 0; i < n; i++) if (i === 0 || i === n - 1 || Math.abs(i - c) <= 1) { if (pv >= 0 && i - pv > 1) h += '<span class="mut">…</span>'; h += `<button class="${i === c ? 'on' : ''}" data-pg="${i}">${i + 1}</button>`; pv = i }
  return `<div class="pg" data-pgk="${k}"><span class="mut">Mostrando ${c * ps + 1}–${Math.min(t, c * ps + ps)} de ${t}</span><button data-pg="${c - 1}" ${c ? '' : 'disabled'}>‹ Anterior</button>${h}<button data-pg="${c + 1}" ${c < n - 1 ? '' : 'disabled'}>Siguiente ›</button></div>`;
}
function pagerBind(root, k, fn) { const el = $(`[data-pgk="${k}"]`, root); if (el) el.onclick = e => { const b = e.target.closest('button[data-pg]'); if (b && !b.disabled) fn(+b.dataset.pg) } }

function listo() {
  let o = null; try { o = JSON.parse(sessionStorage.getItem('bs_ok_' + L) || 'null') } catch (e) { }
  if (!o) { go(''); return }
  const b = cat.biz || {}, t = ((cat.web || {}).pay || {}).transf, R = o.calc;
  const msg = `Hola! Hice el pedido web N° ${o.no} en ${b.name || 'la tienda'}.\nA nombre de: ${o.d.nombre} ${o.d.apellido} (DNI ${o.d.dni})\n` + R.lines.map(x => `• ${x.qty} × ${x.desc}`).join('\n') + `\nTotal: ${money(o.total)}\nEntrega: ${o.ent === 'envio' ? 'envío a ' + o.d.dir + ', ' + locTxt(o.d.loc, o.d.barrio) : 'retiro en el local'}\nPago: ${o.pago}`;
  panel(`<div class="ph2"><h2>¡Pedido enviado!</h2><button class="x" data-c aria-label="Cerrar">${IC.close}</button></div>
  <div class="pb"><div class="ok1"><div class="ic">✓</div><h2>Pedido N° ${esc(o.no)}</h2><p class="mut" style="margin:0">${esc(o.d.nombre)}, recibimos tu pedido. El local lo revisa y te contacta al ${esc(o.d.tel)}.</p></div>
  ${o.pago === 'Transferencia' && t ? `<div class="box" style="margin-top:14px"><h3>Datos para transferir ${money(o.total)}</h3>${t.alias ? `<div class="sm">Alias</div><div class="cbu"><span>${esc(t.alias)}</span><button class="b g" data-copy="${esc(t.alias)}" style="min-height:34px;padding:4px 10px">Copiar</button></div>` : ''}${t.cbu ? `<div class="sm" style="margin-top:8px">CBU / CVU</div><div class="cbu"><span>${esc(t.cbu)}</span><button class="b g" data-copy="${esc(t.cbu)}" style="min-height:34px;padding:4px 10px">Copiar</button></div>` : ''}${t.titular ? `<div class="sm mut" style="margin-top:8px">Titular: ${esc(t.titular)}${t.banco ? ' · ' + esc(t.banco) : ''}</div>` : ''}<div class="sm mut" style="margin-top:8px">Mandá el comprobante por WhatsApp indicando el pedido N° ${esc(o.no)}.</div></div>` : ''}
  <div class="box" style="margin-top:14px"><h3>Tu pedido</h3>${R.lines.map(x => `<div class="sumr"><span>${x.qty} × ${esc(x.desc)}${x.promo ? ` <span class="tag p">${esc(x.promo)}</span>` : ''}</span><span>${money(x.price * x.qty * (1 - (x.disc || 0) / 100))}</span></div>`).join('')}<div style="margin-top:6px">${totalesHtml(R, 1)}</div></div>
  ${wa() ? `<a class="b ok w" href="https://wa.me/${wa()}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${IC.wa} Avisar al local por WhatsApp</a>` : ''}
  <button class="b g w" data-c style="margin-top:10px">Seguir mirando</button></div>`);
  $$('[data-copy]').forEach(b => b.onclick = () => { navigator.clipboard && navigator.clipboard.writeText(b.dataset.copy).then(() => toast('Copiado'), () => { }) });
}

/* ---------- paneles y navegación ---------- */
function panel(html, wide, keep) {
  let o = $('.ov'); const st = keep && o ? $('.pan', o).scrollTop : 0;
  if (!o) { o = document.createElement('div'); o.className = 'ov'; o.addEventListener('click', e => { if (e.target === o) go('') }); document.body.appendChild(o); document.body.style.overflow = 'hidden' }
  o.innerHTML = `<div class="pan${wide ? ' wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  if (keep) $('.pan', o).scrollTop = st;
  $$('[data-c]', o).forEach(b => b.onclick = () => go(''));
  pintarCarritoBtn();
}
function cerrarPanel() { const o = $('.ov'); if (o) { o.remove(); document.body.style.overflow = '' } pintarCarritoBtn() }
const go = h => { if (location.hash.slice(1) === h) ruta(); else location.hash = h };
function ruta() {
  if (!cat || cat.cerrada) return;
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) { cerrarPanel(); P = null; return }
  if (h.startsWith('p/')) return ficha(h.slice(2));
  P = null;
  if (h === 'promos') { abrirPromos(); go(''); return }
  if (h === 'carrito') return carrito();
  if (h === 'pedido') return pedido();
  if (h === 'listo') return listo();
  if (h === 'cuenta' || h.startsWith('cuenta/')) return cuenta(h.split('/')[1]);
  go('');
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('.ov')) go('') });
window.addEventListener('hashchange', ruta);
/* Mis compras abierto: se actualiza solo (cada 45 s y al volver a la pestaña), así lo que el local publica aparece sin salir y volver a entrar */
async function comprasRefresco() {
  if (!SES || !ME || MC.tab !== 'compras' || !MC.compras || !/^cuenta(\/compras)?$/.test(decodeURIComponent(location.hash.slice(1)))) return;
  try { const j = await capi('/cuenta'); if (JSON.stringify(j.compras) !== JSON.stringify(MC.compras)) { ME = j.cuenta; MC.compras = j.compras; const sc = $('.pan') ? $('.pan').scrollTop : 0; await cuenta('compras'); if ($('.pan')) $('.pan').scrollTop = sc } } catch (e) { if (e.st === 401) { sesionFuera(); ruta() } }
}
setInterval(() => { if (!document.hidden) comprasRefresco() }, 45000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) comprasRefresco() });

(async function () {
  const A = document.getElementById('app'); A.innerHTML = '<div class="load">Cargando la tienda…</div>';
  if (!L) { A.innerHTML = '<div class="cerr">Falta configurar el local de esta tienda.</div>'; return }
  try { await cargar() } catch (e) { A.innerHTML = `<div class="cerr"><h2>No pudimos abrir la tienda</h2><p class="mut">${esc(e.message)}</p><button class="b" onclick="location.reload()">Reintentar</button></div>`; return }
  if (cat.cerrada) { const b = cat.biz || {}; tema(); A.innerHTML = `<div class="cerr">${b.logo ? `<img src="${esc(b.logo)}" alt="">` : ''}<h2>${esc(b.name || 'Tienda')}</h2><p>La tienda online está cerrada temporalmente.</p>${wa() ? `<a class="b ok" href="https://wa.me/${wa()}" target="_blank" rel="noopener">${IC.wa} Escribinos por WhatsApp</a>` : ''}</div>`; return }
  if (SES) { try { const j = await capi('/cuenta'); ME = j.cuenta; MC.compras = j.compras; carritoDeNube(j.carrito) } catch (e) { if (e.st === 401) sesionFuera() } }
  esqueleto(); ruta();
  /* el stock se refresca solo cada 2 minutos mientras la página está abierta */
  setInterval(async () => { if (document.hidden || busy) return; try { const ch = await cargar(); if (!$('.ov')) { pintarBanners(); pintarBar(); lista() } if (ch) toast('Actualizamos tu carrito: algunos productos se agotaron.') } catch (e) { } }, 120000);
})();
