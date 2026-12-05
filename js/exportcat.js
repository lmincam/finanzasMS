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
  const mA = mesActual(), cerrados = [...new Set(S.movimientos.map(m => mesDe(m)))].filter(ym => ym < mA).sort().slice(-6);
  const desde12 = addMonths(mA, -12), nM = cerrados.length;
  const real = (ids, tipo, filtro) => { const set = new Set(ids); const s = sum(S.movimientos.filter(m => m.tipo === tipo && set.has(m.categoria_id) && filtro(mesDe(m))), 'importe'); return tipo === 'gasto' ? -s : s; };
  const presTxt = c => { const pa = presAnual(c), pm = num(c.presupuesto_mensual), n = presPeriodo(c);
    return pa ? `${fmtEUR(pa, 0)}/año` : n > 1 && pm ? `${fmtEUR(pm * n, 0)} cada ${n} meses` : pm ? `${fmtEUR(pm, 0)}/mes` : '—'; };
  const presMes = c => presAnual(c) ? presAnual(c) / 12 : num(c.presupuesto_mensual);
  const fijo = c => c.tipo !== 'gasto' ? '' : c.gasto_fijo === true ? 'sí' : c.gasto_fijo === false ? 'no' : presAnual(c) ? 'anual' : esGastoFijo(c.id, mA) ? 'sí (detectado)' : 'no';
  const extra = c => [c.naturaleza === 'amortizacion' ? 'capital (ahorro)' : '', S.deudas.some(d => categoriaCuota(d) === c.id) ? 'cuota de préstamo' : ''].filter(Boolean).join(', ');
  const out = [];
  out.push('# Categorías y presupuestos · Familia Miñán Sánchez', '', `Exportado el ${fmtDate(todayISO())} desde FIMISAN (versión ${APP_VERSION}).`, '',
    '> **Para Claude:** son todas las categorías y subcategorías que usamos para clasificar los movimientos, con su presupuesto y lo gastado de verdad. Ayúdanos a revisar la estructura (qué sobra, qué falta, qué juntar o separar) y a proponer un reparto del gasto familiar con presupuestos realistas por categoría.',
    `> - Hogar: 2 adultos y 1 bebé, en Granada. Cada «mes» es un mes de nómina (de cobro a cobro).`,
    `> - «Media real» = media de ${nM ? `los ${nM} meses de nómina cerrados (${ymLabel(cerrados[0], true)} – ${ymLabel(cerrados[nM - 1], true)})` : 'ningún mes cerrado todavía'}. «12 meses» = total desde ${ymLabel(desde12, true)}.`,
    '> - En las filas de categoría principal, el gasto real incluye el de sus subcategorías.', '');
  for (const tipo of ['gasto', 'ingreso']) {
    const roots = S.categorias.filter(c => c.tipo === tipo && !c.parent_id).sort(byOrden);
    const totPres = sum(roots, r => { const hijos = childrenOf(r.id); return presMes(r) || sum(hijos, presMes); });
    out.push(`## ${tipo === 'gasto' ? 'Gastos' : 'Ingresos'}`, '', `${roots.length} categoría${roots.length === 1 ? '' : 's'} y ${(n => `${n} subcategoría${n === 1 ? '' : 's'}`)(sum(roots, r => childrenOf(r.id).length))} · presupuesto total ≈ ${fmtEUR(totPres, 0)}/mes`, '');
    out.push(`| Categoría | Subcategoría | Presupuesto | Equivale al mes | Media real/mes | 12 meses |${tipo === 'gasto' ? ' ¿Fijo? |' : ''} Notas |`,
      `|---|---|---|---|---|---|${tipo === 'gasto' ? '---|' : ''}---|`);
    for (const r of roots) {
      const hijos = childrenOf(r.id).sort(byOrden), ids = [r.id, ...hijos.map(h => h.id)];
      const pmR = presMes(r) || sum(hijos, presMes);
      const fila = (c, sub, idsC, pm) => {
        const med = nM ? real(idsC, tipo, ym => cerrados.includes(ym)) / nM : 0, a12 = real(idsC, tipo, ym => ym >= desde12 && ym < mA);
        return `| ${sub ? '' : `**${c.nombre}**`} | ${sub ? c.nombre : (hijos.length ? `_(${hijos.length} subcategoría${hijos.length > 1 ? 's' : ''})_` : '')} | ${presTxt(c) === '—' && !sub && pm ? `${fmtEUR(pm, 0)}/mes (suma)` : presTxt(c)} | ${pm ? fmtEUR(pm, 0) : '—'} | ${nM ? fmtEUR(med, 0) : '—'} | ${fmtEUR(a12, 0)} |${tipo === 'gasto' ? ` ${fijo(c)} |` : ''} ${[extra(c), c.descripcion || ''].filter(Boolean).join(' · ')} |`;
      };
      out.push(fila(r, false, ids, pmR));
      hijos.forEach(h => out.push(fila(h, true, [h.id], presMes(h))));
    }
    out.push('');
  }
  const sinCat = S.movimientos.filter(m => (m.tipo === 'gasto' || m.tipo === 'ingreso') && !m.categoria_id && cerrados.includes(mesDe(m)));
  if (sinCat.length) out.push(`_Sin categoría en los meses cerrados: ${sinCat.length} movimientos (${fmtEUR(-sum(sinCat.filter(m => m.tipo === 'gasto'), 'importe'), 0)} de gasto)._`, '');
  const reglas = (S.reglas_categoria || []).filter(r => r.activa !== false && r.categoria_id);
  if (reglas.length) out.push('## Reglas de clasificación automática', '', '| Si el concepto contiene | Va a |', '|---|---|', ...reglas.slice(0, 200).map(r => `| ${r.patron} | ${catName(r.categoria_id)} |`), '');
  return out.join('\n');
}

Actions['cat-exportar'] = () => {
  const txt = informeCategorias(), nombre = `categorias-fimisan-${todayISO()}.md`;
  const md = modal(`<h3>${icono('upload', 'i-s')} Exportar categorías para Claude</h3>
    <p class="small muted">Todas las categorías y subcategorías, con su presupuesto, si son fijas y lo gastado de verdad (media de los meses cerrados y últimos 12 meses). Pégalo en Claude o adjunta el archivo y pídele que revise la estructura y proponga un reparto del gasto.</p>
    <div class="actions"><button class="btn ghost" data-x="copiar">Copiar el texto</button><button class="btn primary" data-x="bajar">Descargar archivo</button></div>`);
  md.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-x]'); if (!b) return;
    if (b.dataset.x === 'bajar') { descargar(nombre, txt, 'text/markdown;charset=utf-8'); toast('Archivo descargado ✓', 'ok'); }
    else toast(await copiarTexto(txt) ? 'Copiado: pégalo en Claude ✓' : 'No se pudo copiar: usa «Descargar archivo»', 'ok');
  });
};
