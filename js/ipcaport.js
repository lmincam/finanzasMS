'use strict';
/* =====================================================================
   APORTACIONES ACTUALIZADAS CON EL IPC
   ---------------------------------------------------------------------
   En las aportaciones periódicas que elijas, cada año se propone subir (o bajar) el importe con la inflación oficial
   de España: la variación anual del IPC general de diciembre que publica el INE a mediados de enero.
   · El primer año se aplica en proporción a los meses: un plan que empieza en octubre solo arrastra 3/12 del IPC.
   · No se cambia solo: sale un aviso (Inicio y la cuenta) con «Aplicar» (lo calculado), «Otra cantidad…» (tu importe,
     con el IPC delante y atajos redondeados) o «Este año no», y queda un registro de cambios.
   · Se guarda en ajustes «ipc_aport»: { [planId]: { on, hist: [{ anio, ipc, frac, antes, despues, fecha, aplicado }] } }.
   Depende de: inversiones.js (aportaciones), inflacion.js (datosIPC), analisis.js (anCfg/anGuardar)
   ===================================================================== */

const ipcAportCfg = () => anCfg('ipc_aport', {}) || {};
const ipcAportDe = id => ipcAportCfg()[id] || null;
async function guardarIpcAport(id, f) { const all = { ...ipcAportCfg() }; all[id] = f({ on: false, hist: [], ...(all[id] || {}) }); await anGuardar('ipc_aport', all); }

/** IPC general (variación anual de diciembre) de un año, o null si el INE aún no lo ha publicado. */
function ipcDiciembre(anio) {
  const D = typeof datosIPC === 'function' ? datosIPC() : null;
  const v = D && D.series && D.series.general ? D.series.general[`${anio}-12`] : undefined;
  return v === undefined || v === null || v === '' || !isFinite(num(v)) ? null : num(v);
}
/** Siguiente revisión de un plan: año cuyo IPC toca aplicar, proporción del año y, si ya está publicado, el importe propuesto. */
function revisionIpc(p) {
  const cfg = ipcAportDe(p.id); if (!cfg || !cfg.on) return null;
  const ini = cfg.desde || String(p.desde || todayISO()).slice(0, 7);
  const ult = (cfg.hist || []).reduce((m, h) => Math.max(m, +h.anio), 0);
  const anio = ult ? ult + 1 : +ini.slice(0, 4);
  // El primer año, solo la parte desde que empezó el plan (enero = el año entero hasta el enero siguiente)
  const frac = !ult && anio === +ini.slice(0, 4) ? Math.min(12, 13 - +ini.slice(5, 7)) / 12 : 1;
  const ipc = ipcDiciembre(anio), antes = round2(num(p.importe));
  const fin = p.hasta && p.hasta < `${anio + 1}-01-01`;
  return { anio, frac, ipc, antes, despues: ipc === null ? null : round2(antes * (1 + ipc / 100 * frac)), pendiente: ipc !== null && p.activo !== false && !fin, fin };
}
const planesIpcPendientes = () => (S.aportaciones_periodicas || []).map(p => ({ p, r: revisionIpc(p) })).filter(o => o.r && o.r.pendiente);
const txtFrac = r => r.frac < 1 ? ` (${Math.round(r.frac * 12)}/12 del año, el plan empezó ese año)` : '';

/** Bloque en la tarjeta «Aportación mensual» de la cuenta. */
function bloqueIpcAport(plan) {
  if (!plan) return '';
  const cfg = ipcAportDe(plan.id);
  if (!cfg || !cfg.on) return `<div class="ipa ipa-off"><span>📈 ¿Quieres que esta aportación suba cada año con la inflación?</span><button class="btn sm" data-action="ipa-on" data-id="${plan.id}">Actualizar con el IPC</button></div>`;
  const r = revisionIpc(plan), hist = [...(cfg.hist || [])].sort((a, b) => b.anio - a.anio);
  return `<div class="ipa">
    <div class="ipa-h"><b>📈 Actualizada con el IPC</b><button class="mini" data-action="ipa-off" data-id="${plan.id}" title="Dejar de actualizarla con el IPC">Desactivar</button></div>
    <div class="ipa-s">Cada enero, con la inflación oficial del año anterior (IPC de diciembre, INE). Tú decides si aplicarla.</div>
    ${r && r.pendiente ? `<div class="ipa-p"><div>IPC ${r.anio}: <b>${r.ipc >= 0 ? '+' : ''}${fmtNum(r.ipc, 1)} %</b>${txtFrac(r)}</div>
        <div class="ipa-n">${fmtEUR(r.antes)} → <b>${fmtEUR(r.despues)}</b>/mes <span class="${r.despues >= r.antes ? 'pos' : 'neg'}">${signed(round2(r.despues - r.antes))}</span></div>
        <div class="ipa-b"><button class="btn sm primary" data-action="ipa-aplicar" data-id="${plan.id}">Aplicar ${fmtEUR(r.despues)}</button><button class="btn sm" data-action="ipa-otro" data-id="${plan.id}">Otra cantidad…</button><button class="btn sm ghost" data-action="ipa-saltar" data-id="${plan.id}">Este año no</button></div>
        <div class="ipa-s">Se aplica desde la próxima aportación.</div></div>`
      : r && !r.fin ? `<div class="ipa-s">Próxima revisión: <b>enero de ${r.anio + 1}</b>, con el IPC de ${r.anio}${txtFrac(r)}.</div>` : ''}
    ${hist.length ? `<div class="ipa-hist"><div class="ipa-tr ipa-th"><span>Año</span><span>IPC</span><span>Antes</span><span>Después</span><span>Fecha</span></div>
      ${hist.map(h => `<div class="ipa-tr ${h.aplicado ? '' : 'no'}"><span>${h.anio}</span><span>${h.ipc >= 0 ? '+' : ''}${fmtNum(h.ipc, 1)} %${h.frac < 1 ? `<small> ×${Math.round(h.frac * 12)}/12</small>` : ''}</span><span>${fmtEUR(h.antes)}</span><span>${h.aplicado ? `<b>${fmtEUR(h.despues)}</b>${h.propio ? `<small title="Importe elegido por ti; con el IPC eran ${fmtEUR(h.calculado)}"> tuyo</small>` : ''}` : '<i>no aplicado</i>'}</span><span>${fmtDate(h.fecha)}</span></div>`).join('')}</div>` : ''}
  </div>`;
}

/** Aplica la revisión: con el importe que calcula la app, con uno tuyo (importe) o sin cambio (aplicar = false). */
async function aplicarIpc(id, aplicar, importe = null) {
  const p = S.aportaciones_periodicas.find(x => x.id === id); if (!p) return;
  const r = revisionIpc(p); if (!r || !r.pendiente) return;
  const nuevo = importe !== null ? round2(importe) : r.despues, propio = importe !== null && Math.abs(nuevo - r.despues) >= 0.005;
  await withSaving(null, async () => {
    // Solo cambia el importe del plan: las aportaciones ya registradas se quedan como fueron
    if (aplicar) { await DB.update('aportaciones_periodicas', id, { importe: nuevo }); await reloadTable('aportaciones_periodicas'); }
    await guardarIpcAport(id, f => ({ ...f, hist: [...(f.hist || []), { anio: r.anio, ipc: r.ipc, frac: r.frac, antes: r.antes, despues: aplicar ? nuevo : r.antes, calculado: r.despues, propio, fecha: todayISO(), aplicado: !!aplicar }] }));
  }, aplicar ? `Aportación actualizada a ${fmtEUR(nuevo)}/mes` : 'Anotado: este año sin cambio');
  render();
}
/** «Otra cantidad»: tu importe, con el IPC y lo que calcula la app delante, y atajos redondeados. */
function elegirImporteIpc(id) {
  const p = S.aportaciones_periodicas.find(x => x.id === id), r = p && revisionIpc(p); if (!r || !r.pendiente) return;
  const sug = [...new Set([Math.ceil(r.despues), Math.ceil(r.despues / 5) * 5, Math.round(r.despues / 10) * 10].filter(v => v > 0 && Math.abs(v - r.despues) >= 0.005))].sort((a, b) => a - b);
  const f = openForm({ title: '📈 Tu nueva aportación', submitLabel: 'Aplicar este importe',
    intro: `<div class="ipa-intro"><div>IPC ${r.anio}: <b>${r.ipc >= 0 ? '+' : ''}${fmtNum(r.ipc, 1)} %</b>${txtFrac(r)}</div>
      <div>Ahora aportas <b>${fmtEUR(r.antes)}</b>/mes · con el IPC serían <b>${fmtEUR(r.despues)}</b>/mes</div>
      ${sug.length ? `<div class="ipa-sug">${sug.map(v => `<button type="button" class="btn sm" data-ipa-v="${v}">${fmtEUR(v, 0)}</button>`).join('')}</div>` : ''}</div>`,
    fields: [{ name: 'importe', label: 'Importe mensual (€)', type: 'number', required: true }], values: { importe: r.despues },
    onMount: form => { const inp = form.elements.importe, info = document.createElement('div'); info.className = 'small muted ipa-dif'; inp.closest('div').appendChild(info);
      const upd = () => { const v = num(inp.value); info.innerHTML = v > 0 ? `${signed(round2(v - r.antes))} sobre lo actual · ${v >= r.despues ? '+' : ''}${fmtPct(r.antes ? v / r.antes - 1 : 0, 1)} (el IPC es ${fmtPct(r.ipc / 100 * r.frac, 1)})` : ''; };
      inp.addEventListener('input', upd); upd();
      form.closest('.modal').querySelectorAll('[data-ipa-v]').forEach(b => b.addEventListener('click', () => { inp.value = b.dataset.ipaV; upd(); })); },
    onSubmit: async v => { if (!(num(v.importe) > 0)) throw new Error('Pon un importe mayor que 0'); await aplicarIpc(id, true, num(v.importe)); } });
  return f;
}

Object.assign(Actions, {
  'ipa-on': async el => { const p = S.aportaciones_periodicas.find(x => x.id === el.dataset.id); if (!p) return;
    await withSaving(null, () => guardarIpcAport(p.id, f => ({ ...f, on: true, desde: f.desde || String(p.desde || todayISO()).slice(0, 7) })), 'Se actualizará cada año con el IPC'); render(); },
  'ipa-off': async el => { if (!(await confirmDlg('¿Dejar de actualizar esta aportación con el IPC? El registro de cambios se conserva.', 'Desactivar'))) return;
    await withSaving(null, () => guardarIpcAport(el.dataset.id, f => ({ ...f, on: false })), 'Desactivado'); render(); },
  'ipa-aplicar': el => aplicarIpc(el.dataset.id, true),
  'ipa-saltar': el => aplicarIpc(el.dataset.id, false),
  'ipa-otro': el => elegirImporteIpc(el.dataset.id),
  'ipa-ver': (el, ev) => { if (ev && ev.preventDefault) ev.preventDefault(); const p = S.aportaciones_periodicas.find(x => x.id === el.dataset.id); if (!p) return; S.invSel = p.cuenta_id; Actions.tab({ dataset: { tab: 'inversiones' } }); }
});

/* En el formulario del plan: casilla para activarlo (no es una columna de la tabla: se guarda en ajustes) */
FIELDS_AP.splice(FIELDS_AP.findIndex(f => f.name === 'activo'), 0, { name: 'ipc', label: 'Subirla cada año con el IPC (inflación oficial de España)', type: 'checkbox', full: true });
{
  const guardarOrig = guardarAportPeriodica;
  guardarAportPeriodica = async function (cid, id, v) {
    const { ipc, ...resto } = v, antes = new Set(S.aportaciones_periodicas.map(p => p.id));
    await guardarOrig(cid, id, resto);
    const pid = id || (S.aportaciones_periodicas.find(p => !antes.has(p.id) && p.cuenta_id === cid) || {}).id;
    if (pid && !!ipc !== !!(ipcAportDe(pid) || {}).on) await guardarIpcAport(pid, f => ({ ...f, on: !!ipc, desde: f.desde || String(resto.desde || todayISO()).slice(0, 7) }));
  };
}
