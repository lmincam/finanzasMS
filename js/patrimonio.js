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

/* Colores de cada apartado (los mismos en el gráfico y en las filas) */
const PZ_COL = { liquidez: '#0ea5e9', inversiones: '#8b5cf6', inmuebles: '#1e40af', vehiculos: '#f59e0b', pertenencias: '#94a3b8', hipoteca: '#ef4444', prestamos: '#f97316', seguros: '#10b981', evolucion: '#64748b' };
/** Donut SVG (sin librerías): un arco por apartado, con un pequeño hueco entre ellos. */
function donutPatrimonio(parts, size = 168, g = 22) {
  const R = (size - g) / 2, C = 2 * Math.PI * R, tot = sum(parts, p => p[1]) || 1, hueco = parts.length > 1 ? 2 : 0; let off = 0;
  const arcos = parts.map(p => { const len = Math.max(0, p[1] / tot * C - hueco), a = `<circle r="${R}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="${p[2]}" stroke-width="${g}" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"><title>${esc(p[0])}: ${fmtEUR(p[1], 0)}</title></circle>`; off += p[1] / tot * C; return a; }).join('');
  return `<svg viewBox="0 0 ${size} ${size}" class="pz2-svg" role="img" aria-label="Reparto de lo que tenéis"><g transform="rotate(-90 ${size / 2} ${size / 2})"><circle r="${R}" cx="${size / 2}" cy="${size / 2}" fill="none" stroke="var(--card2)" stroke-width="${g}"/>${arcos}</g></svg>`;
}
function renderResumenPatrimonio() {
  const el = $('#tab-patrimonio');
  const P = Calc.patrimonio();
  const ca = cuentaAnualidades();
  const det = P.det.filter(d => d.tipo !== 'inversion');
  const grupo = f => sum(det.filter(f), 'valor');
  const corrientes = grupo(d => d.tipo === 'corriente'), efectivo = grupo(d => d.tipo === 'efectivo'), nLiq = det.length;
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
    ['Liquidez', P.liquidez, PZ_COL.liquidez, 'cuentas'], ['Inversiones', P.inversiones, PZ_COL.inversiones, 'inversiones'], ['Inmuebles', P.inmuebles, PZ_COL.inmuebles, 'inmuebles'], ['Vehículos', P.vehiculos, PZ_COL.vehiculos, 'vehiculos']
  ].filter(c => c[1] > 0);
  const pctA = v => P.activos > 0 ? v / P.activos : 0;
    /** Fila compacta de un apartado: icono, nombre y detalle en una línea, importe y % de lo que tenéis. Toda la fila abre su apartado. */
  // Cada apartado es un recuadro independiente. En el ordenador, además, el desglose (cuentas, inmuebles, préstamos…), hasta 4 líneas.
  const fila = ({ k, tab, ico, t, v, sub = '', pct = null, cls = '', det = [], datos = [], pag = null }) => `
    <div class="pz-box pz-row ${cls}" data-action="tab" data-tab="${tab}" role="button" tabindex="0" data-k="${k}" style="--pc:${PZ_COL[k] || '#64748b'}">
      <div class="pz-ico">${ico}</div>
      <div class="pz-rm"><div class="pz-rt">${t}</div>${sub ? `<div class="pz-rs">${sub}</div>` : ''}</div>
      ${datos.length ? `<div class="pz-dat">${datos.map(([l, x, c = '']) => `<div><span>${l}</span><b class="${c}">${x}</b></div>`).join('')}</div>` : ''}
      <div class="pz-rv"><b>${v}</b>${pct !== null && pct > 0 ? `<small>${fmtPct(pct, 0)}<span class="pz-dt"> de lo que tenéis</span></small><span class="pz-share"><i style="width:${Math.min(100, pct * 100).toFixed(1)}%"></i></span>` : ''}${pag !== null ? `<small>${fmtPct(pag, 0)}<span class="pz-dt"> pagado</span></small><span class="pz-share pag"><i style="width:${Math.min(100, pag * 100).toFixed(1)}%"></i></span>` : ''}</div><span class="pz-go">›</span>
      ${det.length ? `<div class="pz-det">${det.slice(0, det.length > 4 ? 3 : 4).map(([n, x, c = '']) => `<div><span>${esc(n)}</span><b class="${c}">${x}</b></div>`).join('')}${det.length > 4 ? `<div class="pz-mas">y ${det.length - 3} más</div>` : ''}</div>` : ''}
    </div>`;
  const porValor = (xs, f) => [...xs].sort((a, b) => f(b) - f(a));
  // Cifras clave de cada apartado (solo en el ordenador, donde cada fila ocupa todo el ancho)
  const F = typeof fondoEmergencia === 'function' ? (() => { try { return fondoEmergencia(); } catch (e) { return null; } })() : null;
  const operativa = corrientes + efectivo, invInfoT = { ap: invAp, mensual: typeof aportacionMensual === 'function' ? aportacionMensual() : 0 };
  const hipP = sum(hip, o => o.x.pendienteHoy), hipCap = sum(hip, o => num(o.d.capital_inicial)), hipInt = sum(hip, o => o.x.interesesPendientes || 0);
  const prestP = sum(prest, o => o.x.pendienteHoy), prestInt = sum(prest, o => o.x.interesesPendientes || 0);
  const vehCompra = sum(veh, 'valor_compra');

  el.innerHTML = `
    <div class="pz-hero pz2 card" data-activos="${round2(P.activos)}">
      <div class="pz2-main">
        <div class="pz-hl">Patrimonio neto de la familia <button class="info-btn" data-action="kpi-info" data-k="patrimonio" title="¿Qué incluye?">ⓘ</button></div>
        <div class="pz-hv">${fmtEUR(P.neto, 0)}</div>
        ${typeof pertOk === 'function' && pertOk() && pertTotales().n ? `<div class="pz-hs pz-ampl" data-action="tab" data-tab="pertenencias" role="button">Con pertenencias: <b>${fmtEUR(P.neto + pertTotales().venta, 0)}</b></div>` : ''}
        <div class="pz2-bal">
          <div class="pz2-b"><span>Tenéis</span><div class="pz2-track"><i class="act" style="width:100%"></i></div><b>${fmtEUR(P.activos, 0)}</b></div>
          <div class="pz2-b"><span>Debéis</span><div class="pz2-track"><i class="deu" style="width:${P.activos > 0 ? Math.min(100, P.deudas / P.activos * 100).toFixed(1) : 0}%"></i></div><b class="neg">${P.deudas ? '−' + fmtEUR(P.deudas, 0) : fmtEUR(0, 0)}</b></div>
          <div class="pz2-nota">${P.activos > 0 ? `Por cada 100 € que tenéis, debéis <b>${fmtNum(P.deudas / P.activos * 100, 0)} €</b>` : ''}</div>
        </div>
      </div>
      ${comp.length ? `<div class="pz2-comp">
        <div class="pz2-donut">${donutPatrimonio(comp)}<div class="pz2-dc"><b>${fmtEUR(P.activos, 0)}</b><span>lo que tenéis</span></div></div>
        <div class="pz2-leg">${comp.map(c => `<button type="button" class="pz2-li" data-action="tab" data-tab="${c[3]}"><i style="background:${c[2]}"></i><span class="n">${c[0]}</span><b>${fmtPct(pctA(c[1]), 0)}</b><span class="v">${fmtEUR(c[1], 0)}</span></button>`).join('')}</div>
      </div>` : ''}
    </div>

    <div class="pz-cols">
      <div class="card pz-list"><div class="pz-lh"><span>Lo que tenéis</span><b>${fmtEUR(P.activos, 0)}</b></div><div class="pz-tiles">
        ${fila({ k: 'liquidez', tab: 'cuentas', ico: icono('wallet'), t: 'Liquidez', v: fmtEUR(P.liquidez, 0), pct: pctA(P.liquidez), datos: [['Día a día', fmtEUR(operativa, 0)], ['Colchón', fmtEUR(ahorro, 0)], ...(ca ? [['Anualidades', fmtEUR(anual, 0)]] : []), ...(F && F.esencialMes > 0 ? [['Fondo de emergencia', `${fmtNum(F.disponible / F.esencialMes, 1)} meses`, F.disponible / F.esencialMes >= (F.objetivo || 6) ? 'pos' : '']] : [])], det: porValor(det, d => d.valor).map(d => [d.nombre, fmtEUR(d.valor, 0), d.valor < 0 ? 'neg' : '']), sub: `${nLiq} cuenta${nLiq === 1 ? '' : 's'}${ahorro ? ` · ${fmtEUR(ahorro, 0)} de colchón` : ''}` })}
        ${fila({ k: 'inversiones', tab: 'inversiones', ico: icono('trend'), t: 'Inversiones', v: fmtEUR(P.inversiones, 0), pct: pctA(P.inversiones), datos: inv.length ? [['Invertido', fmtEUR(invAp, 0)], ['Ganancia', signed(round2(invPlus), 0), invPlus >= 0 ? 'pos' : 'neg'], ['Rentabilidad', invAp > 0 ? `${invPlus >= 0 ? '+' : ''}${fmtPct(invPlus / invAp, 1)}` : '—', invPlus >= 0 ? 'pos' : 'neg'], ['Aportas', invInfoT.mensual ? fmtEUR(invInfoT.mensual, 0) + '/mes' : '—']] : [], det: porValor(inv, o => o.x.valor).map(o => [o.c.nombre, fmtEUR(o.x.valor, 0)]),
          sub: inv.length ? `<b class="${invPlus >= 0 ? 'pos' : 'neg'}">${signed(round2(invPlus), 0)}${invAp > 0 ? ` (${invPlus >= 0 ? '+' : ''}${fmtPct(invPlus / invAp, 1)})` : ''}</b> de rentabilidad` : 'Sin inversiones' })}
        ${fila({ k: 'inmuebles', tab: 'inmuebles', ico: icono('home'), t: 'Inmuebles', v: fmtEUR(P.inmuebles, 0), pct: pctA(P.inmuebles), datos: inm.length ? [['Os costó', inmCoste > 0 ? fmtEUR(inmCoste, 0) : '—'], ['Revalorización', inmCoste > 0 ? signed(round2(inmPlus), 0) : '—', inmPlus >= 0 ? 'pos' : 'neg'], ['Hipoteca pendiente', hip.length ? '−' + fmtEUR(hipP, 0) : '—', hip.length ? 'neg' : ''], ['Vuestro de verdad', fmtEUR(P.inmuebles - hipP, 0)]] : [], det: porValor(inm, o => num(o.i.valor_mercado)).map(o => [o.i.nombre, fmtEUR(num(o.i.valor_mercado), 0)]),
          sub: inm.length === 1 ? esc(inm[0].i.nombre) : inm.length ? `${inm.length} inmuebles` : 'Sin inmuebles' })}
        ${fila({ k: 'vehiculos', tab: 'vehiculos', ico: icono('car'), t: 'Vehículos', v: fmtEUR(P.vehiculos, 0), pct: pctA(P.vehiculos), datos: veh.length ? [['Os costaron', fmtEUR(vehCompra, 0)], ['Han perdido', vehDep > 0 ? '−' + fmtEUR(vehDep, 0) : fmtEUR(0, 0), vehDep > 0 ? 'neg' : ''], ['Conservan', vehCompra > 0 ? fmtPct(P.vehiculos / vehCompra, 0) : '—']] : [], det: porValor(veh, v => num(v.valor_actual)).map(v => [v.nombre, fmtEUR(num(v.valor_actual), 0)]),
          sub: veh.length && veh.length <= 3 ? esc(veh.map(v => v.nombre).join(', ').replace(/, ([^,]*)$/, ' y $1')) : veh.length ? `${veh.length} vehículos` : 'Sin vehículos' })}
        ${typeof pertOk === 'function' && pertOk() ? (T => fila({ k: 'pertenencias', tab: 'pertenencias', ico: icono('bag'), t: 'Pertenencias', cls: 'pz-aparte', v: T.n ? fmtEUR(T.venta, 0) : '—',
          sub: T.n ? `${T.n} cosa${T.n === 1 ? '' : 's'} · no suman al neto` : 'No suman al neto' }))(pertTotales()) : ''}
      </div></div>
      <div class="pz-side">
        <div class="card pz-list"><div class="pz-lh"><span>Lo que debéis</span><b class="neg">${P.deudas ? '−' + fmtEUR(P.deudas, 0) : fmtEUR(0, 0)}</b></div><div class="pz-tiles">
          ${fila({ k: 'hipoteca', tab: 'deudas', ico: icono('bank'), t: 'Hipoteca', cls: 'pz-debt' + (hip.length ? '' : ' pz-cero'), v: hip.length ? '−' + fmtEUR(sum(hip, o => o.x.pendienteHoy), 0) : fmtEUR(0, 0), pag: hip.length && hipCap > 0 ? Math.max(0, 1 - hipP / hipCap) : null, datos: hip.length ? [['Cuota', fmtEUR(sum(hip, o => o.x.cuota), 0) + '/mes'], ['Pagado', hipCap > 0 ? fmtPct(1 - hipP / hipCap, 0) : '—'], ['Intereses por pagar', fmtEUR(hipInt, 0)], ['Termina', hip.length === 1 && hip[0].x.fin ? ymLabel(String(hip[0].x.fin).slice(0, 7)) : '—']] : [], det: hip.length > 1 ? hip.map(o => [o.d.nombre, '−' + fmtEUR(o.x.pendienteHoy, 0)]) : [],
            sub: hip.length ? `${fmtEUR(sum(hip, o => o.x.cuota), 0)}/mes${hip.length === 1 && hip[0].x.fin ? ` hasta ${hip[0].x.fin.slice(0, 4)}` : ''}` : 'Sin hipoteca' })}
          ${fila({ k: 'prestamos', tab: 'deudas', ico: icono('card'), t: 'Préstamos y otros', cls: 'pz-debt' + (prest.length ? '' : ' pz-cero'), v: prest.length ? '−' + fmtEUR(sum(prest, o => o.x.pendienteHoy), 0) : fmtEUR(0, 0), datos: prest.length ? [['Cuota', fmtEUR(sum(prest, o => o.x.cuota), 0) + '/mes'], ['Intereses por pagar', fmtEUR(prestInt, 0)]] : [], det: prest.map(o => [o.d.nombre, '−' + fmtEUR(o.x.pendienteHoy, 0)]),
            sub: prest.length ? `${prest.length === 1 ? esc(prest[0].d.nombre) : `${prest.length} préstamos`} · ${fmtEUR(sum(prest, o => o.x.cuota), 0)}/mes` : 'Sin préstamos' })}
        </div></div>
        <div class="card pz-list"><div class="pz-lh"><span>Protección y seguimiento</span></div><div class="pz-tiles">
          ${S.v4 ? (act => fila({ k: 'seguros', tab: 'seguros', ico: icono('shield'), t: 'Seguros', v: act.length ? fmtEUR(sum(act, x => num(x.prima_anual)), 0) + '<small>/año</small>' : '—', datos: act.length ? [['Pólizas', String(act.length)], ['Al mes', fmtEUR(sum(act, x => num(x.prima_anual)) / 12, 0)], ['Capital asegurado', fmtEUR(sum(act, x => num(x.capital_asegurado)), 0)]] : [], det: porValor(act, x => num(x.prima_anual)).map(x => [x.nombre || x.tipo || 'Póliza', fmtEUR(num(x.prima_anual), 0) + '/año']),
            sub: act.length ? `${act.length} póliza${act.length === 1 ? '' : 's'}` : 'Sin seguros apuntados' }))(S.seguros.filter(x => x.activo !== false)) : ''}
          ${fila({ k: 'evolucion', tab: 'auditoria', ico: icono('chart'), t: 'Evolución del patrimonio', cls: varMes === null ? '' : varMes >= 0 ? 'pz-sube' : 'pz-baja', v: varMes !== null ? signed(round2(varMes), 0) : '—', datos: prev ? [[`Cierre de ${ymLabel(prev.anio_mes)}`, fmtEUR(num(prev.patrimonio_neto), 0)], ['Hoy', fmtEUR(P.neto, 0)], ['Variación', num(prev.patrimonio_neto) ? `${varMes >= 0 ? '+' : ''}${fmtPct(varMes / num(prev.patrimonio_neto), 1)}` : '—', varMes >= 0 ? 'pos' : 'neg']] : [], 
            sub: prev ? `desde ${ymLabel(prev.anio_mes)}` : 'Histórico y fotos trimestrales' })}
        </div></div>
      </div>
    </div>`;
}

Views.patrimonio = renderResumenPatrimonio;

/* Móvil: «Lo que tenéis» crece (filas más altas y letra algo mayor) hasta quedar justo encima de la barra de abajo,
   con un pequeño margen, igual que Liquidez y Patrimonio en Inicio. */
const PZ_MARGEN = 10, PZ_MAX_FILA = 80;
function ajustarPatrimonioMovil() {
  const lista = document.querySelector('#tab-patrimonio .pz-cols > .pz-list'), bn = $('#bottomnav'), cols = lista && lista.parentNode;
  if (!lista) return;
  if (window.innerWidth > 900 && (!bn || !bn.offsetHeight)) return;   // ordenador: secciones a todo el ancho, sin estirar
  const filas = [...lista.querySelectorAll('.pz-row')];
  lista.classList.remove('pz-grande'); filas.forEach(f => { f.style.minHeight = ''; });
  if (S.tab !== 'patrimonio' || !bn || !bn.offsetHeight || !filas.length) return;
  const limite = () => (window.innerHeight - bn.offsetHeight) - PZ_MARGEN, fondo = () => lista.getBoundingClientRect().bottom + window.scrollY;
  if (limite() - fondo() < filas.length * 8) return;          // apenas sobra sitio: se deja como está
  lista.classList.add('pz-grande');                            // letra e iconos algo mayores
  const hueco = limite() - fondo();
  if (hueco < 0) { lista.classList.remove('pz-grande'); return; }
  const extra = Math.min(PZ_MAX_FILA, hueco / filas.length);
  filas.forEach(f => { f.style.minHeight = (f.offsetHeight + extra) + 'px'; });
  // Corrección final por redondeos (en la última fila)
  const resto = limite() - fondo(), ult = filas[filas.length - 1];
  if (Math.abs(resto) > 0.5 && extra < PZ_MAX_FILA) ult.style.minHeight = Math.max(0, parseFloat(ult.style.minHeight) + resto) + 'px';
}
window.addEventListener('resize', debounce(() => { if (S.tab === 'patrimonio') ajustarPatrimonioMovil(); }, 150));

/* Barra de composición: al tocar un tramo (o su leyenda) se ve su % y su importe sobre lo que tenéis */
Actions['pz-seg'] = el => {
  const hero = el.closest('.pz-hero'), box = hero.querySelector('.pz-sel'), i = el.dataset.i;
  const yaSel = box.dataset.i === i && !box.hidden;
  hero.querySelectorAll('.pz-seg,.pz-legi').forEach(x => x.classList.toggle('on', !yaSel && x.dataset.i === i));
  hero.querySelector('.pz-bar').classList.toggle('con-sel', !yaSel);
  if (yaSel) { box.hidden = true; box.dataset.i = ''; return; }
  const seg = hero.querySelector(`.pz-seg[data-i="${i}"]`);
  box.dataset.i = i; box.hidden = false; box.style.setProperty('--c', seg.style.background);
  box.innerHTML = `<i></i><span class="n">${esc(el.dataset.n)}</span><b class="p">${fmtPct(num(el.dataset.p), 1)}</b><span class="v">${fmtEUR(num(el.dataset.v), 0)}</span><span class="t">de ${fmtEUR(num(hero.dataset.activos), 0)}</span>`;
};
