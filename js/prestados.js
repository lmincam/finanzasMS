'use strict';
/* =====================================================================
   PESTAÑA · OS DEBEN (Patrimonio › Os deben)
   ---------------------------------------------------------------------
   Dinero prestado a familia o amigos: quién debe qué, desde cuándo y
   lo que ya han devuelto. Lo pendiente NO suma al patrimonio: puede
   cobrarse o no.
   Guardado en ajustes 'prestados' (sin tocar el esquema):
     [{ id, persona, concepto, fecha, importe, prevista, notas, devoluciones: [{ fecha, importe }] }]
   Depende de: ui.js, analisis.js (anCfg / anGuardar)
   ===================================================================== */

const prestadosRaw = () => { const v = typeof anCfg === 'function' ? anCfg('prestados', []) : []; return Array.isArray(v) ? v : []; };
async function guardarPrestados(lista) { await anGuardar('prestados', lista); }

/** Cada préstamo con lo devuelto, lo pendiente y los días que lleva. */
function prestadosInfo() {
  const hoy = todayISO();
  return prestadosRaw().map(p => {
    const dev = (p.devoluciones || []).filter(d => num(d.importe) > 0), devuelto = round2(sum(dev, d => num(d.importe)));
    const pendiente = Math.max(0, round2(num(p.importe) - devuelto)), devueltoOK = pendiente <= 0.004;
    return { ...p, dev, devuelto, pendiente, devueltoOK, dias: p.fecha ? Math.max(0, diasEntre(p.fecha, hoy)) : 0, ultima: dev.map(d => d.fecha).sort().pop() || null,
      atrasado: !!(p.prevista && p.prevista < hoy && !devueltoOK) };
  });
}
/** Total pendiente de cobro (se muestra aparte, no suma al patrimonio). */
const totalPrestado = () => round2(sum(prestadosInfo().filter(x => !x.devueltoOK), 'pendiente'));
const haceTxt = d => d < 31 ? `hace ${d} día${d === 1 ? '' : 's'}` : d < 365 ? `hace ${Math.round(d / 30.4)} mes${Math.round(d / 30.4) === 1 ? '' : 'es'}` : `hace ${fmtNum(d / 365, 1)} años`;

function renderPrestados() {
  const el = $('#tab-prestados'); if (!el) return;
  const L = prestadosInfo(), act = L.filter(x => !x.devueltoOK).sort((a, b) => b.pendiente - a.pendiente), hechos = L.filter(x => x.devueltoOK);
  const total = sum(act, 'pendiente'), personas = new Set(act.map(x => normText(x.persona))).size;
  const antiguo = [...act].sort((a, b) => a.fecha < b.fecha ? -1 : 1)[0];
  const anio = todayISO().slice(0, 4), devAnio = sum(L.flatMap(x => x.dev).filter(d => String(d.fecha).startsWith(anio)), d => num(d.importe));
  const fila = x => {
    const pct = num(x.importe) > 0 ? x.devuelto / num(x.importe) : 0;
    return `<div class="card pr-card${x.atrasado ? ' pr-atr' : ''}${x.devueltoOK ? ' pr-ok' : ''}">
      <div class="pr-top"><span class="pr-av">${esc((x.persona || '?').trim().charAt(0).toUpperCase())}</span>
        <div class="pr-m"><b>${esc(x.persona)}</b><small>${[x.concepto, x.fecha ? `prestado el ${fmtDate(x.fecha)} (${haceTxt(x.dias)})` : ''].filter(Boolean).map(esc).join(' · ')}</small></div>
        <div class="pr-v">${x.devueltoOK ? `<b class="pos">Devuelto</b><small>${fmtEUR(num(x.importe), 0)}${x.ultima ? ` · ${fmtDate(x.ultima)}` : ''}</small>` : `<b>${fmtEUR(x.pendiente, 0)}</b><small>pendiente de ${fmtEUR(num(x.importe), 0)}</small>`}</div></div>
      ${!x.devueltoOK ? `<div class="pr-det">
        <span>${x.devuelto > 0 ? `Han devuelto <b>${fmtEUR(x.devuelto, 0)}</b> (${fmtPct(pct, 0)})${x.ultima ? `, lo último el ${fmtDate(x.ultima)}` : ''}` : 'Aún no han devuelto nada'}</span>
        ${x.prevista ? `<span class="${x.atrasado ? 'neg' : ''}">${x.atrasado ? 'Tenían que devolverlo' : 'Lo devuelven'} el <b>${fmtDate(x.prevista)}</b></span>` : ''}</div>` : ''}
      ${x.dev.length ? `<div class="pr-dev">${x.dev.slice().sort((a, b) => a.fecha < b.fecha ? 1 : -1).map(d => `<span>${fmtDate(d.fecha)} · <b>${fmtEUR(num(d.importe))}</b></span>`).join('')}</div>` : ''}
      ${x.notas ? `<div class="notes">${esc(x.notas)}</div>` : ''}
      <div class="btn-row pr-acc">${!x.devueltoOK ? `<button class="btn sm primary" data-action="pr-dev" data-id="${x.id}">+ Devolución</button>` : ''}<button class="mini" data-action="pr-edit" data-id="${x.id}">✎</button><button class="mini" data-action="pr-del" data-id="${x.id}">🗑</button></div>
    </div>`;
  };
  el.innerHTML = `<div class="section-head"><div><h2>Os deben</h2><div class="sub">Dinero prestado a familia o amigos: quién, cuánto y desde cuándo</div></div>
      <button class="btn sm primary" data-action="pr-new">+ Préstamo</button></div>
    ${L.length ? `<div class="iv-stats dl-tot">
      <div><span>Os deben</span><b>${fmtEUR(total, 0)}</b><small>${act.length ? 'aparte: no suma al patrimonio' : 'todo devuelto'}</small></div>
      <div><span>Personas</span><b>${personas}</b><small>${act.length} préstamo${act.length === 1 ? '' : 's'} abierto${act.length === 1 ? '' : 's'}</small></div>
      <div><span>El más antiguo</span><b>${antiguo ? haceTxt(antiguo.dias).replace('hace ', '') : '—'}</b><small>${antiguo ? `${esc(antiguo.persona)} · ${fmtEUR(antiguo.pendiente, 0)}` : 'ninguno abierto'}</small></div>
      <div><span>Devuelto en ${anio}</span><b class="${devAnio ? 'pos' : ''}">${fmtEUR(devAnio, 0)}</b><small>${hechos.length} préstamo${hechos.length === 1 ? '' : 's'} ya cerrado${hechos.length === 1 ? '' : 's'}</small></div>
    </div>` : ''}
    ${act.length ? `<div class="pr-list">${act.map(fila).join('')}</div>` : `<div class="card"><div class="empty">${L.length ? 'Nadie os debe nada ahora mismo.' : 'Apunta aquí el dinero que prestéis a familia o amigos: tendréis claro quién debe qué, lo que ya han devuelto y si se pasa la fecha que acordasteis.'}<br><br><span class="small">Lo pendiente no suma a vuestro patrimonio: se ve aparte, porque puede cobrarse o no. Al dejar el dinero, el movimiento del banco apúntalo como gasto en una categoría tipo «Préstamos a familia», o como transferencia a efectivo si fue en mano.</span></div></div>`}
    ${hechos.length ? `<details class="card pr-hechos"><summary><b>Ya devueltos</b> <span class="muted">${hechos.length} · ${fmtEUR(sum(hechos, x => num(x.importe)), 0)}</span></summary><div class="pr-list">${hechos.map(fila).join('')}</div></details>` : ''}`;
}
Views.prestados = renderPrestados;

const FIELDS_PREST = [
  { name: 'persona', label: 'A quién', required: true, ph: 'p. ej. Mi hermano, Juan…' },
  { name: 'importe', label: 'Importe prestado (€)', type: 'number', step: '0.01', required: true },
  { name: 'fecha', label: 'Cuándo', type: 'date', required: true },
  { name: 'prevista', label: 'Lo devuelve antes del (opcional)', type: 'date', hint: 'Si se pasa la fecha, os avisa en Vencimientos' },
  { name: 'concepto', label: 'Para qué (opcional)', ph: 'p. ej. Entrada del coche', full: true },
  { name: 'notas', label: 'Notas', type: 'textarea', full: true }
];
async function guardarPrestado(id, v) {
  const lista = prestadosRaw().slice(), i = id ? lista.findIndex(x => x.id === id) : -1;
  const row = { ...(i >= 0 ? lista[i] : { id: uuid(), devoluciones: [] }), persona: String(v.persona || '').trim(), importe: num(v.importe), fecha: v.fecha, prevista: v.prevista || null, concepto: v.concepto || '', notas: v.notas || '' };
  if (i >= 0) lista[i] = row; else lista.push(row);
  await guardarPrestados(lista); toast('Guardado ✓', 'ok'); render();
}
Object.assign(Actions, {
  'pr-new': () => openForm({ title: 'Dinero prestado', fields: FIELDS_PREST, values: { fecha: todayISO() }, onSubmit: v => guardarPrestado(null, v) }),
  'pr-edit': el => { const p = prestadosRaw().find(x => x.id === el.dataset.id); if (p) openForm({ title: 'Editar préstamo', fields: FIELDS_PREST, values: p, onSubmit: v => guardarPrestado(p.id, v) }); },
  'pr-del': async el => { const p = prestadosRaw().find(x => x.id === el.dataset.id); if (!p) return;
    if (!(await confirmDlg(`¿Eliminar el préstamo a <b>${esc(p.persona)}</b>?`, 'Eliminar'))) return;
    await guardarPrestados(prestadosRaw().filter(x => x.id !== p.id)); render(); },
  'pr-dev': el => { const x = prestadosInfo().find(p => p.id === el.dataset.id); if (!x) return;
    openForm({ title: `Devolución · ${x.persona}`, intro: `<p class="small muted">Quedan <b>${fmtEUR(x.pendiente)}</b> por devolver.</p>`,
      fields: [{ name: 'importe', label: 'Importe devuelto (€)', type: 'number', step: '0.01', required: true }, { name: 'fecha', label: 'Fecha', type: 'date' }], values: { importe: x.pendiente, fecha: todayISO() },
      onSubmit: async v => { const lista = prestadosRaw().slice(), i = lista.findIndex(p => p.id === x.id); if (i < 0) return;
        lista[i] = { ...lista[i], devoluciones: [...(lista[i].devoluciones || []), { fecha: v.fecha || todayISO(), importe: num(v.importe) }] };
        await guardarPrestados(lista); toast(num(v.importe) >= x.pendiente - 0.004 ? `¡${x.persona} lo ha devuelto todo! ✓` : 'Devolución anotada ✓', 'ok'); render(); } }); }
});
