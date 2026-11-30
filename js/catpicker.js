/* =====================================================================
   Selector de categoría en dos pasos: «Categoría» y «Subcategoría»
   - Sustituye a la vista cualquier desplegable de categorías de la app (gasto rápido,
     editar movimiento, importador, reglas…) por dos desplegables cortos.
   - Solo aparecen las del tipo que toca: gasto → categorías de gasto; ingreso → de ingreso.
   - El desplegable original sigue debajo (oculto) con su valor y su evento «change»,
     así el resto de la app no cambia.
   ===================================================================== */

const esSelectCategorias = sel => {
  if (!sel || sel.tagName !== 'SELECT' || sel.dataset.catpick || sel.multiple) return false;
  const ids = new Set(S.categorias.map(c => c.id)), vals = [...sel.options].map(o => o.value).filter(v => v && v !== '__new__');
  return vals.length >= 1 && vals.every(v => ids.has(v));
};
/** Tipo (gasto / ingreso) que debe mostrar el selector. */
function tipoCatPick(sel) {
  const form = sel.closest('form, .modal, tr, .imp-grupo, .card') || document;
  const t = form.querySelector && (form.querySelector('[name="tipo"]') || form.querySelector('#q-tipo'));
  if (t && (t.value === 'gasto' || t.value === 'ingreso')) return t.value;
  const c = catById(sel.value); if (c) return c.tipo;
  const tipos = new Set([...sel.options].map(o => (catById(o.value) || {}).tipo).filter(Boolean));
  if (tipos.size === 1) return [...tipos][0];
  const imp = form.querySelector && form.querySelector('[name="importe"]');
  return imp && parseNum(imp.value) > 0 ? 'ingreso' : 'gasto';
}
function montarCatPick(sel) {
  if (!esSelectCategorias(sel)) return;
  sel.dataset.catpick = '1';
  const wrap = document.createElement('div'); wrap.className = 'catpick';
  wrap.innerHTML = `<select class="cp-raiz" data-catpick="x" aria-label="Categoría"></select><select class="cp-sub" data-catpick="x" aria-label="Subcategoría"></select>`;
  sel.insertAdjacentElement('afterend', wrap); sel.classList.add('cp-oculto');
  const raiz = wrap.querySelector('.cp-raiz'), sub = wrap.querySelector('.cp-sub');
  const permitidos = () => new Set([...sel.options].map(o => o.value));
  const nuevo = [...sel.options].some(o => o.value === '__new__');
  const vacio = (([...sel.options].find(o => !o.value) || {}).textContent || '— Sin categoría —').trim();
  const pintar = () => {
    const tipo = tipoCatPick(sel), ok = permitidos(), actual = catById(sel.value), r = actual ? rootOf(actual) : null;
    const raices = S.categorias.filter(c => c.tipo === tipo && !c.parent_id && ok.has(c.id)).sort(byOrden);
    raiz.innerHTML = `<option value="">${esc(vacio)}</option>` + raices.map(c => `<option value="${c.id}" ${r && r.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('') + (nuevo ? '<option value="__new__">➕ Nueva categoría…</option>' : '');
    const hijos = r ? childrenOf(r.id).filter(c => ok.has(c.id)) : [];
    sub.innerHTML = `<option value="${r ? r.id : ''}">${r ? (hijos.length ? 'Subcategoría (opcional)' : 'Sin subcategorías') : '— Subcategoría —'}</option>` + hijos.map(c => `<option value="${c.id}" ${actual && actual.id === c.id ? 'selected' : ''}>${esc(c.nombre)}</option>`).join('');
    sub.disabled = !hijos.length; wrap.classList.toggle('cp-sin-sub', !hijos.length);
  };
  const fijar = v => { if (sel.value === v) return; sel.value = v; sel.dispatchEvent(new Event('change', { bubbles: true })); };
  raiz.addEventListener('change', e => { e.stopPropagation(); if (raiz.value === '__new__') { fijar('__new__'); return; } fijar(raiz.value); pintar(); if (!sub.disabled) sub.focus(); });
  sub.addEventListener('change', e => { e.stopPropagation(); fijar(sub.value); });
  // Si cambia el tipo del movimiento (gasto ↔ ingreso) o el valor/opciones del original, se vuelve a pintar
  const form = sel.closest('form, .modal');
  const t = form && (form.querySelector('[name="tipo"]') || form.querySelector('#q-tipo'));
  if (t) t.addEventListener('change', () => { const c = catById(sel.value); if (c && c.tipo !== tipoCatPick(sel)) fijar(''); pintar(); });
  sel.addEventListener('change', () => pintar());
  new MutationObserver(() => pintar()).observe(sel, { childList: true });
  pintar();
}
function montarCatPicks(root = document) { (root.querySelectorAll ? root.querySelectorAll('select:not([data-catpick])') : []).forEach(montarCatPick); }
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) { if (n.tagName === 'SELECT') montarCatPick(n); else montarCatPicks(n); } })
  .observe(document.documentElement, { childList: true, subtree: true });
