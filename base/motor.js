/* BubuShop · motor de precios compartido (web + servidor).
   Copia fiel del motor de promociones de caja-clientes-pc.html (promoOn / pScope / pApply / promoRun / promoBake)
   y del cálculo de envío (envSync), adaptado a funciones puras sin variables globales.
   Si cambia el motor en el sistema, hay que copiar el cambio acá. */

export const r2 = n => Math.round((+n || 0) * 100) / 100;
export const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
const fpc = n => +(+n || 0).toFixed(2);
export function money(n) {
  n = r2(n);
  const ent = Number.isInteger(n);
  return '$ ' + n.toLocaleString('es-AR', { minimumFractionDigits: ent ? 0 : 2, maximumFractionDigits: 2 });
}

/* Hora Argentina, igual que el sistema */
export function arNow(d) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' }).formatToParts(d || new Date()),
    g = k => (f.find(x => x.type === k) || {}).value;
  return { ds: g('year') + '-' + g('month') + '-' + g('day'), hs: g('hour') + ':' + g('minute'), dow: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(g('weekday')) };
}

/* ¿La promo está vigente ahora? (sin mirar cupón ni cliente) */
export function promoVigente(p, used, now) {
  if (!p || !p.on) return false;
  const n = now || arNow(), ds = n.ds, hs = n.hs;
  if (p.from && ds + ' ' + hs < p.from + ' ' + (p.ft || '00:00')) return false;
  if (p.to && ds + ' ' + hs > p.to + ' ' + (p.tt || '23:59')) return false;
  if ((p.days || []).length && !p.days.includes(n.dow)) return false;
  if (p.h1 && p.h2) { if (p.h1 <= p.h2 ? (hs < p.h1 || hs > p.h2) : (hs < p.h1 && hs > p.h2)) return false }
  const u = (used && used[p.id]) || { n: 0, u: 0 };
  if (+p.maxUse > 0 && u.n >= +p.maxUse) return false;
  if (+p.maxUnits > 0 && u.u >= +p.maxUnits) return false;
  return true;
}

function pMatchItem(pr, k) { return pr.code === k || (!!pr.grp && pr.grp === k) }
function pScope(pr, sc) {
  if (!sc) return true; if ((sc.ex || []).some(i => pMatchItem(pr, i.k))) return false; if (sc.all) return true;
  /* igual que el sistema (build 213): proveedor en sid; categoría/subcategoría en cat/sub */
  return (!(sc.items || []).length || sc.items.some(i => pMatchItem(pr, i.k))) && (!sc.sup || (pr.sid || pr.supplier) === sc.sup) && (!sc.cat || pr.cat === sc.cat) && (!sc.sub || pr.sub === sc.sub) && (!sc.color || norm(pr.color || '') === norm(sc.color)) && (!sc.size || norm(pr.size || '') === norm(sc.size));
}
function pKey(u, s) { return s === 'prod' ? u.pr.code : s === 'grp' ? (u.pr.grp || u.pr.code) : '*' }
function pPart(a, s) { const m = {}; a.forEach(u => { const k = pKey(u, s); (m[k] = m[k] || []).push(u) }); return Object.values(m) }
const pDesc = (a, b) => b.price - a.price;

function pApply(p, free, usedU) {
  const q = p.params || {}, sc = free.filter(u => pScope(u.pr, p.scope)), H = [];
  if (p.type === 'pct') { if (q.pct > 0) sc.forEach(u => H.push([u, u.price * Math.min(100, q.pct) / 100])) }
  else if (p.type === 'amt') { if (q.amt > 0) sc.forEach(u => H.push([u, Math.min(u.price, q.amt)])) }
  else if (p.type === 'fix') { sc.forEach(u => { const d = u.price - (+q.price || 0); if (d > 0) H.push([u, d]) }) }
  else if (p.type === 'nxm') { const n = Math.max(2, Math.round(+q.n || 2)), f = Math.min(n, Math.max(1, Math.round(+q.free || 1))), off = Math.min(100, +q.off || 100); if ((q.b || []).length) { pPart(sc, q.same).forEach(g => { const us = new Set(), B = g.filter(u => q.b.some(k => pMatchItem(u.pr, k.k))).sort((a, b) => a.price - b.price); for (let r = 0; r < 300; r++) { const d = B.filter(u => !us.has(u)).slice(0, f); if (d.length < f) break; d.forEach(u => us.add(u)); const o = g.filter(u => !us.has(u)).sort((a, b) => (q.b.some(k => pMatchItem(a.pr, k.k)) ? 1 : 0) - (q.b.some(k => pMatchItem(b.pr, k.k)) ? 1 : 0) || b.price - a.price).slice(0, n - f); if (o.length < n - f) { d.forEach(u => us.delete(u)); break } o.forEach(u => { us.add(u); H.push([u, 0]) }); d.forEach(u => H.push([u, u.price * off / 100])) } }) } else pPart(sc, q.same).forEach(g => { g.sort(pDesc); for (let i = 0; i + n <= g.length; i += n)for (let k = 0; k < n; k++)H.push([g[i + k], k >= n - f ? g[i + k].price * off / 100 : 0]) }) }
  else if (p.type === 'qty') { const T = (q.tiers || []).filter(t => t.min > 0 && t.pct > 0).sort((a, b) => a.min - b.min); pPart(sc, q.same).forEach(g => { let t = null; T.forEach(x => { if (g.length >= x.min) t = x }); if (t) g.forEach(u => H.push([u, u.price * Math.min(100, t.pct) / 100])) }) }
  else if (p.type === 'pack') { const n = Math.max(2, Math.round(+q.n || 2)), P = +q.price || 0; pPart(sc, q.same).forEach(g => { g.sort(pDesc); for (let i = 0; i + n <= g.length; i += n) { const c = g.slice(i, i + n), S = c.reduce((a, u) => a + u.price, 0), D = S - P; if (D > 0) c.forEach(u => H.push([u, D * u.price / S])) } }) }
  else if (p.type === 'combo') { const it = (q.items || []).filter(i => i.q > 0); if (it.length) { const av = free.slice().sort(pDesc), used = new Set(); for (let g = 0; g < 300; g++) { const pick = []; let ok = true; for (const i of it) { const m = av.filter(u => !used.has(u) && pMatchItem(u.pr, i.k)); if (m.length < i.q) { ok = false; break } for (let k = 0; k < i.q; k++) { pick.push(m[k]); used.add(m[k]) } } if (!ok) { pick.forEach(u => used.delete(u)); break } const S = pick.reduce((a, u) => a + u.price, 0), D = +q.price > 0 ? S - q.price : S * Math.min(100, +q.pct || 0) / 100; if (D > 0) pick.forEach(u => H.push([u, D * u.price / S])); else { pick.forEach(u => used.delete(u)); break } } } }
  else if (p.type === 'bx') { const x = Math.max(1, Math.round(+q.x || 1)), y = Math.max(1, Math.round(+q.y || 1)), off = Math.min(100, +q.off || 100), A = sc.slice().sort(pDesc), B = free.filter(u => (q.b || []).some(k => pMatchItem(u.pr, k.k)) && !(((p.scope || {}).ex || []).some(i => pMatchItem(u.pr, i.k)))).sort((a, b) => a.price - b.price), us = new Set(); for (let g = 0; g < 300; g++) { const a = A.filter(u => !us.has(u)).slice(0, x); if (a.length < x) break; a.forEach(u => us.add(u)); const b = B.filter(u => !us.has(u)).slice(0, y); if (b.length < y) { a.forEach(u => us.delete(u)); break } b.forEach(u => { us.add(u); H.push([u, u.price * off / 100]) }); a.forEach(u => H.push([u, 0])) } }
  if (+p.maxUnits > 0) { const R = Math.max(0, +p.maxUnits - usedU); if (R <= 0) H.length = 0; else { const ss = p.type === 'nxm' || p.type === 'pack' ? Math.max(2, Math.round(+q.n || 2)) : p.type === 'combo' ? (q.items || []).reduce((a, i) => a + (+i.q || 0), 0) : p.type === 'bx' ? Math.round(+q.x || 1) + Math.round(+q.y || 1) : 1; if (ss === 1) H.sort((a, b) => b[1] - a[1]); const K = []; let c = 0; for (let i = 0; i < H.length; i += ss) { const ch = H.slice(i, i + ss), dn = ch.filter(h => h[1] > 0).length; if (c + dn > R) break; c += dn; K.push(...ch) } H.length = 0; H.push(...K) } }
  return { p, H, ben: H.reduce((a, h) => a + h[1], 0) };
}

/* Texto de la promo para mostrar al cliente final */
export function promoTexto(p, labelOf) {
  const q = p.params || {}, sm = { any: '', grp: ' del mismo modelo', prod: ' del mismo artículo' }[q.same || 'any'] || '', L = a => (a || []).map(i => i.l || (labelOf ? labelOf(i.k) : i.k)).join(', ');
  if (p.type === 'nxm') { const n = q.n, f = q.free, o = q.off; let r; if (o == 100 && f < n) r = n + 'x' + (n - f) + sm; else if (n == 2 && f == 1) r = '2da unidad' + sm + ' al ' + (100 - o) + '%'; else r = 'Llevando ' + n + sm + ', ' + f + ' con ' + o + '% off'; return (q.b || []).length ? r + ' (en ' + L(q.b) + ')' : r }
  if (p.type === 'pct') return q.pct + '% off'; if (p.type === 'amt') return money(q.amt) + ' menos por unidad'; if (p.type === 'fix') return 'A ' + money(q.price) + ' c/u';
  if (p.type === 'qty') return (q.tiers || []).slice().sort((a, b) => a.min - b.min).map(t => t.min + ' o más: ' + t.pct + '% off').join(' · ') + sm;
  if (p.type === 'pack') return q.n + sm + ' por ' + money(q.price);
  if (p.type === 'combo') return 'Combo ' + (q.items || []).map(i => i.q + '× ' + (i.l || i.k)).join(' + ') + ' por ' + (q.price > 0 ? money(q.price) : (q.pct || 0) + '% menos');
  if (p.type === 'bx') return 'Comprando ' + q.x + ', llevás ' + q.y + ' de ' + (L(q.b) || '…') + (q.off >= 100 ? ' gratis' : ' con ' + q.off + '% off');
  if (p.type === 'total') return (q.pct > 0 ? q.pct + '%' : money(q.amt)) + ' off sobre el total';
  if (p.type === 'pay') return q.pct + '% off pagando ' + (q.method === 'Todos' ? 'con cualquier medio' : 'con ' + q.method);
  return '';
}
const PDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export function promoVigTexto(p) {
  const a = [], f = d => d.split('-').reverse().join('/');
  if (p.to) a.push('hasta el ' + f(p.to));
  if ((p.days || []).length) a.push(p.days.map(d => PDAYS[d]).join(', '));
  if (p.h1 && p.h2) a.push('de ' + p.h1 + ' a ' + p.h2 + ' h');
  if (p.coupon) a.push('con cupón');
  if (+p.minAmt > 0) a.push('compra mín. ' + money(p.minAmt));
  return a.join(' · ');
}
/* ¿La promo alcanza a este producto? (para el cartelito en la tarjeta) */
export function promoAlcanza(p, pr) {
  if (p.type === 'pay' || p.type === 'total') return pScope(pr, p.scope);
  if (p.type === 'combo') return (p.params.items || []).some(i => pMatchItem(pr, i.k));
  if (p.type === 'bx' || (p.type === 'nxm' && (p.params.b || []).length)) return pScope(pr, p.scope) || (p.params.b || []).some(k => pMatchItem(pr, k.k));
  return pScope(pr, p.scope);
}

/* ===== Cálculo completo del carrito =====
   cat: catálogo publicado · lines: [{code, qty}] · o: {coupons:[], pay:'Transferencia', reg:true, entrega:'retiro'|'envio', loc:'', used:{} }
   Devuelve renglones "horneados" como los guarda el sistema (disc %, promo, pids, pds) + totales. */
export function calcular(cat, lines, o) {
  o = o || {};
  const V = new Map(); (cat.items || []).forEach(it => (it.vars || []).forEach(v => V.set(v.code, Object.assign({ grp: it.k !== v.code ? it.k : undefined }, v))));
  const used = Object.assign({}, cat.used || {}); Object.keys(o.used || {}).forEach(k => { const a = used[k] || { n: 0, u: 0 }, b = o.used[k]; used[k] = { n: a.n + (b.n || 0), u: a.u + (b.u || 0) } });
  const coup = (o.coupons || []).map(norm), now = arNow(o.date ? new Date(o.date) : undefined);
  const on = p => promoVigente(p, used, now) && (!p.coupon || coup.includes(norm(p.coupon))) && (p.cli !== 'reg' || o.reg);
  let cart = [];
  (lines || []).forEach(l => { const v = V.get(l.code), q = Math.max(0, Math.floor(+l.qty || 0)); if (!v || !q) return; cart.push({ code: v.code, desc: v.desc, price: r2(v.price), qty: q, disc: 0 }) });
  const raw = cart.reduce((a, x) => a + x.price * x.qty, 0);
  const act = (cat.promos || []).filter(p => p.type !== 'pay' && on(p) && raw >= (+p.minAmt || 0));
  const pU = [], hints = [];
  cart.forEach((x, li) => { if (!(x.price > 0)) return; const pr = V.get(x.code); for (let k = 0; k < x.qty; k++)pU.push({ li, pr, price: x.price, d: 0, cl: 0, hs: [] }) });
  const add = (u, id, name, d) => { d = Math.min(u.price - u.d, d); if (d > 0.000001) { u.d += d; const h = u.hs.find(z => z.id === id); if (h) h.d += d; else u.hs.push({ id, name, d }) } };
  if (act.length) {
    const done = new Set(); for (let g = 0; g < 40; g++) { let best = null; const free = pU.filter(u => !u.cl); act.forEach(p => { if (p.type === 'total' || done.has(p.id)) return; const r = pApply(p, free, (used[p.id] || { u: 0 }).u); if (r.ben > 0.000001 && (!best || r.ben > best.ben)) best = r }); if (!best) break; best.H.forEach(([u, d]) => { u.cl = 1; add(u, best.p.id, best.p.name, d) }); done.add(best.p.id) }
    let bt = null; act.filter(p => p.type === 'total').forEach(p => { const q = p.params || {}, us = pU.filter(u => pScope(u.pr, p.scope)), S = us.reduce((a, u) => a + u.price - u.d, 0); if (S <= 0) return; const D = q.pct > 0 ? S * Math.min(100, q.pct) / 100 : Math.min(S, +q.amt || 0); if (D > 0 && (!bt || D > bt.D)) bt = { p, us, S, D } });
    if (bt) bt.us.forEach(u => add(u, bt.p.id, bt.p.name, (u.price - u.d) / bt.S * bt.D));
    act.forEach(p => { const q = p.params || {}, sc = pU.filter(u => pScope(u.pr, p.scope)); if (p.type === 'nxm' || p.type === 'pack') { const n = Math.max(2, Math.round(+q.n || 2)); if (pPart(sc, q.same).some(g => g.length % n === n - 1)) hints.push('Agregá 1 más y se aplica «' + p.name + '»') } else if (p.type === 'qty') { const T = (q.tiers || []).filter(t => t.min > 0 && t.pct > 0).sort((a, b) => a.min - b.min); pPart(sc, q.same).forEach(g => { const t = T.find(x => x.min === g.length + 1); if (t && g.length > 0) hints.push('Agregá 1 más y llevás ' + t.pct + '% off («' + p.name + '»)') }) } });
  }
  /* promoBake: separa los renglones por grupo de descuento, igual que el sistema */
  const out = [], R = {};
  cart.forEach((x, li) => {
    const us = pU.filter(u => u.li === li && u.d > 0.000001);
    if (!us.length) { out.push(x); return }
    us.forEach(u => u.hs.forEach(h => { R[h.id] = R[h.id] || { id: h.id, name: h.name, d: 0, u: 0 }; R[h.id].d += h.d; R[h.id].u++ }));
    const G = new Map(); us.forEach(u => { const k = u.hs.map(h => h.id + ':' + h.d.toFixed(4)).join('|'); if (!G.has(k)) G.set(k, []); G.get(k).push(u) });
    G.forEach(g => { const u = g[0], D = u.hs.reduce((a, h) => a + h.d, 0); out.push({ ...x, qty: g.length, disc: +(100 * D / x.price).toFixed(8), promo: u.hs.map(h => h.name).join(' + '), pids: u.hs.map(h => h.id), pds: u.hs.map(h => r2(h.d * g.length)) }) });
    const rest = x.qty - us.length; if (rest > 0) out.push({ ...x, qty: rest });
  });
  const net = x => r2(x.price * x.qty * (1 - (x.disc || 0) / 100));
  const sub = r2(out.reduce((a, x) => a + net(x), 0));
  /* promo por medio de pago (gana la de mayor %) */
  let pay = null; if (o.pay) (cat.promos || []).filter(p => p.type === 'pay' && on(p) && raw >= (+p.minAmt || 0) && (p.params.method === 'Todos' || norm(p.params.method) === norm(o.pay))).forEach(p => { if (!pay || +p.params.pct > +pay.params.pct) pay = p });
  const gd = pay ? Math.min(100, +pay.params.pct || 0) : 0, payD = r2(sub * gd / 100);
  /* envío: igual que envSync (zona por localidad —en CABA primero por barrio—, precio general, gratis desde) */
  let envio = null;
  if (o.entrega === 'envio') {
    const C = cat.env || {}, Z = Array.isArray(C.zones) ? C.zones : [], z = (o.barrio ? Z.find(y => norm(y.loc) === norm(o.barrio)) : null) || (o.loc ? Z.find(y => norm(y.loc) === norm(o.loc)) : null), free = +C.free > 0 && sub >= +C.free - 0.004, price = z ? r2(z.price) : r2(C.def || 0);
    envio = free ? { price: 0, list: price, free: 1, txt: 'Gratis por superar ' + money(C.free) } : price > 0 ? { price, txt: z ? 'Zona ' + z.loc : 'Precio general' } : { price: 0, coord: 1, txt: 'A coordinar con el local' };
  }
  const total = r2(sub - payD + (envio ? envio.price : 0));
  return { lines: out, raw: r2(raw), promos: Object.values(R).map(r => ({ ...r, d: r2(r.d) })), hints: [...new Set(hints)].slice(0, 4), sub, pay: pay ? { id: pay.id, name: pay.name, pct: gd, d: payD } : null, envio, total, ahorro: r2(raw - sub + payD) };
}
