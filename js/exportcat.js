'use strict';
/* =====================================================================
   EXPORTAR CATEGORÍAS Y PRESUPUESTOS PARA CLAUDE
   ---------------------------------------------------------------------
   Todas las categorías y subcategorías (también las que no tienen gasto),
   con su presupuesto, si son fijas y lo gastado de verdad (media de los
   meses de nómina cerrados y últimos 12 meses), en un Markdown listo para
   pegar en Claude y repartir el gasto familiar.
   Depende de: categorias.js, calculos.js, exportar.js (descargar, copiarTexto)
   ===================================================================== */

function informeCategorias() {
  const presTxt = c => { const pa = presAnual(c), pm = num(c.presupuesto_mensual), n = presPeriodo(c);
    return pa ? `${fmtEUR(pa, 0)}/año` : n > 1 && pm ? `${fmtEUR(pm * n, 0)} cada ${n} meses` : pm ? `${fmtEUR(pm, 0)}/mes` : ''; };
  const marcas = c => [presTxt(c), c.tipo === 'gasto' && c.gasto_fijo === true ? 'fijo' : '', c.naturaleza === 'amortizacion' ? 'capital (ahorro)' : ''].filter(Boolean).join(' · ');
  const out = ['# Árbol de categorías · MISAN Finanzas', '', `Exportado el ${fmtDate(todayISO())}. Solo la estructura: categorías, subcategorías y su presupuesto (sin movimientos).`, ''];
  for (const tipo of ['gasto', 'ingreso']) {
    const roots = S.categorias.filter(c => c.tipo === tipo && !c.parent_id).sort(byOrden);
    out.push(`## ${tipo === 'gasto' ? 'Gastos' : 'Ingresos'}`, '');
    for (const r of roots) {
      const m = marcas(r); out.push(`- **${r.nombre}**${m ? ` — ${m}` : ''}`);
      childrenOf(r.id).sort(byOrden).forEach(h => { const mh = marcas(h); out.push(`  - ${h.nombre}${mh ? ` — ${mh}` : ''}`); });
    }
    out.push('');
  }
  return out.join('\n');
}

Actions['cat-exportar'] = () => {
  const txt = informeCategorias(), nombre = `arbol-categorias-${todayISO()}.md`;
  const md = modal(`<h3>${icono('upload', 'i-s')} Exportar el árbol de categorías</h3>
    <p class="small muted">Todas las categorías y subcategorías con su presupuesto, sin ningún movimiento. Cópialo o descárgalo para pegarlo en Claude.</p>
    <div class="actions"><button class="btn ghost" data-x="copiar">Copiar el texto</button><button class="btn primary" data-x="bajar">Descargar archivo</button></div>`);
  md.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'bajar') { descargar(nombre, txt, 'text/markdown;charset=utf-8'); toast('Archivo descargado ✓', 'ok'); }
    else toast(await copiarTexto(txt) ? 'Copiado: pégalo en Claude ✓' : 'No se pudo copiar: usa «Descargar archivo»', 'ok');
  });
};
