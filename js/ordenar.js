/* Ordenar arrastrando: mantén pulsado un elemento (cuenta, categoría, producto…) y arrástralo con el dedo
   o el ratón hasta su sitio. Al soltar se guarda el nuevo orden (campo «orden» de la tabla).
   Marcado en el HTML: contenedor con data-sort="<tabla>" y cada elemento hijo directo con data-sort-id="<id>". */
const Ordenar = { t: null, item: null, cont: null, x0: 0, y0: 0, x: 0, y: 0, activo: false, antes: '', raf: 0, bloqClick: 0 };
const ORD_ESPERA = 420, ORD_TOL = 9;

function ordHijos(cont) { return [...cont.children].filter(n => n.dataset && n.dataset.sortId); }
function ordCancelar() { clearTimeout(Ordenar.t); Ordenar.t = null; if (!Ordenar.activo) Ordenar.item = Ordenar.cont = null; }

document.addEventListener('pointerdown', e => {
  if (e.button > 0 || Ordenar.activo) return;
  const item = e.target.closest && e.target.closest('[data-sort-id]');
  if (!item || !item.parentElement || !item.parentElement.dataset.sort) return;
  if (e.target.closest('button, a, input, select, textarea, summary') && e.pointerType === 'mouse') return;
  if (ordHijos(item.parentElement).length < 2) return;
  Ordenar.item = item; Ordenar.cont = item.parentElement; Ordenar.x0 = Ordenar.x = e.clientX; Ordenar.y0 = Ordenar.y = e.clientY;
  clearTimeout(Ordenar.t);
  Ordenar.t = setTimeout(() => ordEmpezar(), ORD_ESPERA);
});
document.addEventListener('pointermove', e => {
  if (!Ordenar.item) return;
  Ordenar.x = e.clientX; Ordenar.y = e.clientY;
  if (!Ordenar.activo) { if (Math.hypot(e.clientX - Ordenar.x0, e.clientY - Ordenar.y0) > ORD_TOL) ordCancelar(); return; }
  e.preventDefault(); ordMover();
}, { passive: false });
// En iOS hay que frenar el desplazamiento de la página mientras se arrastra
document.addEventListener('touchmove', e => { if (Ordenar.activo) e.preventDefault(); }, { passive: false });
document.addEventListener('pointerup', () => { if (Ordenar.activo) ordSoltar(); else ordCancelar(); });
document.addEventListener('pointercancel', () => { if (Ordenar.activo) ordSoltar(); else ordCancelar(); });
document.addEventListener('contextmenu', e => { if (Ordenar.activo || (Ordenar.item && e.target.closest('[data-sort-id]'))) e.preventDefault(); });
// El clic que sigue a un arrastre no debe abrir el elemento
document.addEventListener('click', e => { if (Date.now() < Ordenar.bloqClick) { e.preventDefault(); e.stopPropagation(); } }, true);

function ordEmpezar() {
  Ordenar.t = null; if (!Ordenar.item) return;
  Ordenar.activo = true; Ordenar.antes = ordHijos(Ordenar.cont).map(n => n.dataset.sortId).join(',');
  Ordenar.item.classList.add('ord-arrastrando'); Ordenar.cont.classList.add('ord-activo'); document.body.classList.add('ord-body');
  try { navigator.vibrate && navigator.vibrate(15); } catch (_) {}
  const sel = window.getSelection && window.getSelection(); if (sel) sel.removeAllRanges();
  const bucle = () => { if (!Ordenar.activo) return; ordAutoScroll(); Ordenar.raf = requestAnimationFrame(bucle); };
  Ordenar.raf = requestAnimationFrame(bucle);
}
function ordAutoScroll() {
  const m = 70, h = window.innerHeight; let d = 0;
  if (Ordenar.y < m) d = -Math.ceil((m - Ordenar.y) / 6); else if (Ordenar.y > h - m) d = Math.ceil((Ordenar.y - (h - m)) / 6);
  if (d) { window.scrollBy(0, d); ordMover(); }
}
function ordMover() {
  const { item, cont, x, y } = Ordenar;
  // El elemento del mismo contenedor que hay bajo el dedo (subiendo si se está sobre algo anidado)
  let obj = document.elementFromPoint(x, y);
  while (obj && !(obj.dataset && obj.dataset.sortId && obj.parentElement === cont)) obj = obj.parentElement;
  if (!obj || obj === item) return;
  const hs = ordHijos(cont), iA = hs.indexOf(item), iB = hs.indexOf(obj);
  const r = obj.getBoundingClientRect(), enLinea = cont.getBoundingClientRect().width > r.width * 1.6 && getComputedStyle(cont).display === 'grid';
  // En listas: se cruza la mitad del destino; en rejillas: basta con estar encima
  if (!enLinea) { const mitad = r.top + r.height / 2; if (iA < iB && y < mitad) return; if (iA > iB && y > mitad) return; }
  cont.insertBefore(item, iA < iB ? obj.nextSibling : obj);
}
async function ordSoltar() {
  cancelAnimationFrame(Ordenar.raf);
  const { item, cont } = Ordenar; Ordenar.activo = false; Ordenar.item = Ordenar.cont = null;
  item.classList.remove('ord-arrastrando'); cont.classList.remove('ord-activo'); document.body.classList.remove('ord-body');
  Ordenar.bloqClick = Date.now() + 400;
  const ids = ordHijos(cont).map(n => n.dataset.sortId);
  if (ids.join(',') === Ordenar.antes) return;
  await guardarOrden(cont.dataset.sort, ids);
}
/** Guarda orden = 1..n para los ids dados (solo los que cambian) y vuelve a pintar. */
async function guardarOrden(tabla, ids) {
  const lista = S[tabla] || [], cambios = [];
  ids.forEach((id, i) => { const o = lista.find(x => x.id === id); if (o && num(o.orden) !== i + 1) cambios.push([o, i + 1]); });
  if (!cambios.length) return;
  const viejo = cambios.map(([o]) => [o, o.orden]);
  cambios.forEach(([o, n]) => { o.orden = n; });
  const r = await withSaving(null, async () => { for (const [o, n] of cambios) await DB.update(tabla, o.id, { orden: n }); }, 'Orden guardado');
  if (r === FAIL) viejo.forEach(([o, v]) => { o.orden = v; });
  render();
}
