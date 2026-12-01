'use strict';
/* =====================================================================
   PESTAÑA · PATRIMONIO (resumen)
   ---------------------------------------------------------------------
   Es lo primero que se ve al entrar en Patrimonio: patrimonio neto de la
   familia con su barra de reparto y, debajo, todo de un vistazo en filas
   compactas: lo que tenéis (liquidez, inversiones, inmuebles, vehículos,
   pertenencias), lo que debéis (hipoteca, préstamos) y protección y
   seguimiento (seguros, evolución). Cada fila abre su apartado.
   Depende de: calculos.js, ui.js, inversiones.js, inmuebles.js, vehiculos.js
   ===================================================================== */

function renderResumenPatrimonio() {
  const el = $('#tab-patrimonio');
  const P = Calc.patrimonio();
  const ca = cuentaAnualidades();
  const det = P.det.filter(d => d.tipo !== 'inversion');
  const grupo = f => sum(det.filter(f), 'valor');
  const corrientes = grupo(d => d.tipo === 'corriente'), efectivo = grupo(d => d.tipo === 'efectivo');
  const ahorro = grupo(d => d.tipo === 'ahorro' && (!ca || d.id !== ca.id)), anual = ca ? grupo(d => d.id === ca.id) : 0;

  // Inversiones: valor al último cierre (precios diarios) y lo aportado de tu bolsillo
  const inv = S.cuentas.filter(c => c.tipo === 'inversion' && c.activa !== false).map(c => ({ c, x: invInfo(c), A: valorAutoCuenta(c) }));
  const invAp = sum(inv, o => o.x.aportado), invPlus = P.inversiones - invAp;
  const fechaCierre = inv.map(o => o.A && o.A.fecha).filter(Boolean).sort().pop() || null;

  const inm = S.inmuebles.map(i => ({ i, x: inmuebleInfo(i) }));
  const inmCoste = sum(inm, o => o.x.coste), inmPlus = P.inmuebles - inmCoste;
  const veh = S.vehiculos, vehDep = sum(veh, 'valor_compra') - P.vehiculos;

  const deudas = S.deudas.filter(d => d.activa !== false).map(d => ({ d, x: deudaInfo(d) }));
  const deudaTipo = t => deudas.filter(o => (t === 'hipoteca' ? o.d.tipo === 'hipoteca' : o.d.tipo !== 'hipoteca'));
  const hip = deudaTipo('hipoteca'), prest = deudaTipo('otros');
  const cuotaMes = sum(deudas, o => o.x.cuota);

  // Variación desde el último cierre de mes guardado
  const prev = S.patrimonio_mensual.filter(x => x.anio_mes < ymOf(todayISO())).sort((a, b) => a.anio_mes < b.anio_mes ? 1 : -1)[0];
  const varMes = prev ? P.neto - num(prev.patrimonio_neto) : null;

  const comp = [
    ['Liquidez', P.liquidez, '#0ea5e9'], ['Inversiones', P.inversiones, '#7c3aed'], ['Inmuebles', P.inmuebles, '#1e3a8a'], ['Vehículos', P.vehiculos, '#f59e0b']
  ].filter(c => c[1] > 0);
  const pctA = v => P.activos > 0 ? v / P.activos : 0;
    /** Fila compacta de un apartado: icono, nombre y detalle en una línea, importe y % de lo que tenéis. Toda la fila abre su apartado. */
  const fila = ({ k, tab, ico, t, v, sub = '', pct = null, cls = '' }) => `
    <div class="pz-box pz-row ${cls}" data-action="tab" data-tab="${tab}" role="button" tabindex="0" data-k="${k}">
      <div class="pz-ico">${ico}</div>
      <div class="pz-rm"><div class="pz-rt">${t}</div>${sub ? `<div class="pz-rs">${sub}</div>` : ''}</div>
      <div class="pz-rv"><b>${v}</b>${pct !== null && pct > 0 ? `<small>${fmtPct(pct, 0)}</small>` : ''}</div><span class="pz-go">›</span>
    </div>`;

  el.innerHTML = `
    <div class="pz-hero card">
      <div class="pz-hero-main">
        <div class="pz-hl">Patrimonio neto de la familia <button class="info-btn" data-action="kpi-info" data-k="patrimonio" title="¿Qué incluye?">ⓘ</button></div>
        <div class="pz-hv">${fmtEUR(P.neto, 0)}</div>
        ${typeof pertOk === 'function' && pertOk() && pertTotales().n ? `<div class="pz-hs pz-ampl" data-action="tab" data-tab="pertenencias" role="button">Con pertenencias: <b>${fmtEUR(P.neto + pertTotales().venta, 0)}</b></div>` : ''}
      </div>
      <div class="pz-hero-side">
        <div><span>Lo que tenéis</span><b>${fmtEUR(P.activos, 0)}</b></div>
        <div><span>Lo que debéis</span><b class="neg">−${fmtEUR(P.deudas, 0)}</b></div>
        <div><span>Endeudamiento</span><b>${P.activos > 0 ? fmtPct(P.deudas / P.activos, 0) : '—'}</b></div>
      </div>
      ${comp.length ? `<div class="pz-bar">${comp.map((c, i) => `<button type="button" class="pz-seg" data-action="pz-seg" data-i="${i}" data-n="${esc(c[0])}" data-v="${round2(c[1])}" data-p="${pctA(c[1])}" style="flex:${c[1]};background:${c[2]}" aria-label="${esc(c[0])}: ${fmtEUR(c[1], 0)}"></button>`).join('')}</div>
      <div class="pz-sel" hidden></div>
      <div class="pz-leg">${comp.map((c, i) => `<button type="button" class="pz-legi" data-action="pz-seg" data-i="${i}" data-n="${esc(c[0])}" data-v="${round2(c[1])}" data-p="${pctA(c[1])}"><i style="background:${c[2]}"></i>${c[0]} <b>${fmtPct(pctA(c[1]), 0)}</b></button>`).join('')}</div>` : ''}
    </div>

    <div class="pz-cols">
      <div class="card pz-list"><div class="pz-lh"><span>Lo que tenéis</span><b>${fmtEUR(P.activos, 0)}</b></div>
        ${fila({ k: 'liquidez', tab: 'cuentas', ico: icono('wallet'), t: 'Liquidez', v: fmtEUR(P.liquidez, 0), pct: pctA(P.liquidez),
          sub: [corrientes ? `corrientes ${fmtEUR(corrientes, 0)}` : '', ahorro ? `ahorro ${fmtEUR(ahorro, 0)}` : '', anual ? `anualidades ${fmtEUR(anual, 0)}` : '', efectivo ? `efectivo ${fmtEUR(efectivo, 0)}` : ''].filter(Boolean).join(' · ') })}
        ${fila({ k: 'inversiones', tab: 'inversiones', ico: icono('trend'), t: 'Inversiones', v: fmtEUR(P.inversiones, 0), pct: pctA(P.inversiones),
          sub: inv.length ? `aportado ${fmtEUR(invAp, 0)} · <b class="${invPlus >= 0 ? 'pos' : 'neg'}">${signed(round2(invPlus), 0)}${invAp > 0 ? ` (${fmtPct(invPlus / invAp, 1)})` : ''}</b>${fechaCierre ? ` · al ${fmtDate(fechaCierre).slice(0, 5)}` : ''}` : 'Sin cuentas de inversión' })}
        ${fila({ k: 'inmuebles', tab: 'inmuebles', ico: icono('home'), t: 'Inmuebles', v: fmtEUR(P.inmuebles, 0), pct: pctA(P.inmuebles),
          sub: inm.length ? inm.map(o => `${esc(o.i.nombre)} ${fmtEUR(o.x.vm, 0)}`).join(' · ') + (inmCoste ? ` · plusvalía <b class="${inmPlus >= 0 ? 'pos' : 'neg'}">${signed(round2(inmPlus), 0)}</b>` : '') : 'Sin inmuebles' })}
        ${fila({ k: 'vehiculos', tab: 'vehiculos', ico: icono('car'), t: 'Vehículos', v: fmtEUR(P.vehiculos, 0), pct: pctA(P.vehiculos),
          sub: veh.length ? veh.map(v => `${esc(v.nombre)} ${fmtEUR(num(v.valor_actual), 0)}`).join(' · ') + (vehDep > 0 ? ` · depreciación <b class="neg">−${fmtEUR(vehDep, 0)}</b>` : '') : 'Sin vehículos' })}
        ${typeof pertOk === 'function' && pertOk() ? (T => fila({ k: 'pertenencias', tab: 'pertenencias', ico: icono('bag'), t: 'Pertenencias', cls: 'pz-aparte', v: T.n ? fmtEUR(T.venta, 0) : '—',
          sub: T.n ? `no suma al neto · reponerlo todo ${fmtEUR(T.repo, 0)}` : 'Tecnología, muebles, bebé… (no suma al neto)' }))(pertTotales()) : ''}
      </div>
      <div class="pz-side">
        <div class="card pz-list"><div class="pz-lh"><span>Lo que debéis</span><b class="neg">${P.deudas ? '−' + fmtEUR(P.deudas, 0) : fmtEUR(0, 0)}</b></div>
          ${fila({ k: 'hipoteca', tab: 'deudas', ico: icono('bank'), t: 'Hipoteca', cls: 'pz-debt' + (hip.length ? '' : ' pz-cero'), v: hip.length ? '−' + fmtEUR(sum(hip, o => o.x.pendienteHoy), 0) : fmtEUR(0, 0),
            sub: hip.length ? `cuota ${fmtEUR(sum(hip, o => o.x.cuota), 0)}/mes${hip.length === 1 && hip[0].x.fin ? ` · termina ${ymLabel(hip[0].x.fin, true)}` : ''}` : 'Sin hipoteca' })}
          ${fila({ k: 'prestamos', tab: 'deudas', ico: icono('card'), t: 'Préstamos y otros', cls: 'pz-debt' + (prest.length ? '' : ' pz-cero'), v: prest.length ? '−' + fmtEUR(sum(prest, o => o.x.pendienteHoy), 0) : fmtEUR(0, 0),
            sub: prest.length ? prest.map(o => `${esc(o.d.nombre)} ${fmtEUR(o.x.pendienteHoy, 0)}`).join(' · ') + ` · cuota ${fmtEUR(sum(prest, o => o.x.cuota), 0)}/mes` : 'Sin préstamos' })}
          ${cuotaMes ? `<div class="pz-lnota">${fmtEUR(cuotaMes, 0)}/mes en cuotas${P.activos > 0 ? ` · deudas: ${fmtPct(P.deudas / P.activos, 0)} de lo que tenéis` : ''}</div>` : ''}
        </div>
        <div class="card pz-list"><div class="pz-lh"><span>Protección y seguimiento</span></div>
          ${S.v4 ? (act => fila({ k: 'seguros', tab: 'seguros', ico: icono('shield'), t: 'Seguros', v: act.length ? fmtEUR(sum(act, x => num(x.prima_anual)), 0) + '<small>/año</small>' : '—',
            sub: act.length ? `${act.length} póliza${act.length === 1 ? '' : 's'} · ${fmtEUR(sum(act, x => num(x.prima_anual)) / 12, 0)}/mes de media` : 'Sin seguros apuntados' }))(S.seguros.filter(x => x.activo !== false)) : ''}
          ${fila({ k: 'evolucion', tab: 'auditoria', ico: icono('chart'), t: 'Evolución del patrimonio', cls: varMes === null ? '' : varMes >= 0 ? 'pz-sube' : 'pz-baja', v: varMes !== null ? signed(round2(varMes), 0) : '—',
            sub: prev ? `desde el cierre de ${ymLabel(prev.anio_mes)} · histórico y fotos trimestrales` : 'Histórico de cierres y fotos trimestrales' })}
        </div>
      </div>
    </div>`;
}

Views.patrimonio = renderResumenPatrimonio;

/* Barra de composición: al tocar un tramo (o su leyenda) se ve su % y su importe sobre lo que tenéis */
Actions['pz-seg'] = el => {
  const hero = el.closest('.pz-hero'), box = hero.querySelector('.pz-sel'), i = el.dataset.i;
  const yaSel = box.dataset.i === i && !box.hidden;
  hero.querySelectorAll('.pz-seg,.pz-legi').forEach(x => x.classList.toggle('on', !yaSel && x.dataset.i === i));
  hero.querySelector('.pz-bar').classList.toggle('con-sel', !yaSel);
  if (yaSel) { box.hidden = true; box.dataset.i = ''; return; }
  const seg = hero.querySelector(`.pz-seg[data-i="${i}"]`);
  box.dataset.i = i; box.hidden = false; box.style.setProperty('--c', seg.style.background);
  box.innerHTML = `<i></i><span class="n">${esc(el.dataset.n)}</span><b class="p">${fmtPct(num(el.dataset.p), 1)}</b><span class="v">${fmtEUR(num(el.dataset.v), 0)}</span><span class="t">de ${esc(hero.querySelector('.pz-hero-side b').textContent)}</span>`;
};
