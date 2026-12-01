'use strict';
/* =====================================================================
   CARGOS RAROS
   ---------------------------------------------------------------------
   Etiqueta automática «⚠ raro» en los gastos que conviene mirar dos veces:
     · dup       posible cargo duplicado (misma cuenta, mismo importe y comercio en ≤ 3 días)
     · inusual   importe muy por encima de lo habitual en un comercio de siempre
     · nuevo     primera vez en un comercio (últimos 90 días), con un importe que no es calderilla
     · sincat    importe considerable que no se ha podido categorizar
     · comision  comisión, descubierto o recargo del banco
     · divisa    cargo en moneda extranjera
   No se guarda nada en la base de datos: se calcula al vuelo. «Es normal» lo
   descarta para siempre (ajustes.raros_ok, lista de ids).
   Dónde sale: insignia en la lista de movimientos, filtro «⚠ Cargos raros» en
   Movimientos, opción en el menú ⋯ y aviso en Inicio.
   Depende de: calculos.js, comercios.js, analisis.js (anCfg/anGuardar)
   ===================================================================== */

const RARO_TXT = {
  dup: ['duplicado?', 'Posible cargo duplicado'], inusual: ['importe inusual', 'Importe inusual en este comercio'], nuevo: ['comercio nuevo', 'Primera vez en este comercio'],
  sincat: ['sin identificar', 'Importe considerable sin categoría'], comision: ['comisión', 'Comisión o recargo del banco'], divisa: ['divisa', 'Cargo en moneda extranjera']
};
const RARO_UMBRAL = { nuevo: 30, sincat: 40, inusualMin: 25, inusualX: 2.5, dupDias: 3, historia: 90, recienteNuevo: 90 };
let _raros = { ref: null, n: -1, ok: null, map: new Map() };

const rarosOk = () => { const v = typeof anCfg === 'function' ? anCfg('raros_ok', []) : []; return new Set(Array.isArray(v) ? v : []); };
const mediana = xs => { const a = [...xs].sort((x, y) => x - y), k = a.length >> 1; return a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; };
const claveRaro = m => (typeof claveComercio === 'function' && claveComercio(m.concepto)) || normConcept(m.concepto) || null;

/** Mapa id → [{ k, txt() }] (el texto se monta al mostrarlo, así respeta el modo «ocultar números») con los motivos de cada gasto raro. Se recalcula solo si cambian los movimientos o los descartes. */
function cargosRaros() {
  const okRaw = JSON.stringify(typeof anCfg === 'function' ? anCfg('raros_ok', []) : []);
  if (_raros.ref === S.movimientos && _raros.n === S.movimientos.length && _raros.ok === okRaw) return _raros.map;
  const ok = rarosOk(), map = new Map(), add = (m, k, txt) => { if (ok.has(m.id)) return; const l = map.get(m.id) || []; if (!l.some(x => x.k === k)) l.push({ k, txt }); map.set(m.id, l); };
  const primera = S.movimientos.reduce((a, m) => (!a || (m.fecha && m.fecha < a) ? m.fecha : a), null);
  const gastos = S.movimientos.filter(m => m.tipo === 'gasto' && num(m.importe) < 0 && !String(m.hash_import || '').startsWith('auto|'))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : String(a.created_at || '').localeCompare(String(b.created_at || ''))));
  const hoy = todayISO(), cuotas = new Set((S.deudas || []).map(d => { try { return categoriaCuota(d); } catch (e) { return null; } }).filter(Boolean));
  const porClave = new Map();
  for (const m of gastos) { const k = claveRaro(m); if (!k) continue; (porClave.get(k) || porClave.set(k, []).get(k)).push(m); }
  for (const [, lista] of porClave) {
    lista.forEach((m, i) => {
      const imp = -num(m.importe);
      // Comercio nuevo: primera vez, con historial suficiente antes para saberlo
      if (i === 0 && primera && diasEntre(primera, m.fecha) >= RARO_UMBRAL.historia && diasEntre(m.fecha, hoy) <= RARO_UMBRAL.recienteNuevo && imp >= RARO_UMBRAL.nuevo && !cuotas.has(m.categoria_id))
        add(m, 'nuevo', () => `Primera vez que aparece este comercio (${fmtEUR(imp)}).`);
      // Importe inusual: al menos 3 cargos en el último año para saber lo normal
      const prev = lista.slice(0, i).filter(x => diasEntre(x.fecha, m.fecha) <= 365);
      if (prev.length >= 3) {
        const med = mediana(prev.map(x => -num(x.importe)));
        if (imp > med * RARO_UMBRAL.inusualX && imp - med >= RARO_UMBRAL.inusualMin)
          add(m, 'inusual', () => `Aquí soléis pagar unos ${fmtEUR(med)} y este cargo es de ${fmtEUR(imp)} (${fmtNum(imp / med, 1)} veces más).`);
      }
      // Duplicado: mismo importe, misma cuenta y comercio, pocos días antes
      const gemelo = lista.slice(0, i).reverse().find(x => x.cuenta_id === m.cuenta_id && Math.abs(num(x.importe) - num(m.importe)) < 0.005 && diasEntre(x.fecha, m.fecha) <= RARO_UMBRAL.dupDias);
      if (gemelo) add(m, 'dup', () => `Hay otro cargo igual (${fmtEUR(imp)}) el ${fmtDate(gemelo.fecha)} en la misma cuenta. Si no compraste dos veces, reclámalo.`);
    });
  }
  // Cargo que ya está dividido en partes y se ha vuelto a importar entero (p. ej. 100 € junto a sus partes de 70 y 30)
  if (typeof gruposDivididos === 'function') {
    const G = gruposDivididos(S.movimientos);
    for (const m of gastos) {
      if (claveDivision(m) || (m.hash_import && S.movimientos.some(x => x.hash_import === m.hash_import + '~parte2'))) continue;
      const g = G.find(x => x.cuenta_id === m.cuenta_id && Math.abs(x.total - num(m.importe)) < 0.005 && Math.abs(diasEntre(x.fecha, m.fecha)) <= 4 && !x.ids.includes(m.id));
      if (g) add(m, 'dup', () => `Este cargo ya lo dividiste en ${g.ids.length} partes (${fmtDate(g.fecha)}): se ha vuelto a importar entero. Bórralo para no contarlo dos veces.`);
    }
  }
  for (const m of gastos) {
    const imp = -num(m.importe), t = normText(`${m.concepto || ''} ${m.notas || ''}`);
    if (!m.categoria_id && imp >= RARO_UMBRAL.sincat) add(m, 'sincat', () => `Cargo de ${fmtEUR(imp)} que no encaja en ninguna categoría. Revisa qué es.`);
    if (/comision|com\. mant|mantenimiento cuenta|intereses deudores|descubierto|penalizac|recargo|reclamacion de posiciones deudoras/.test(t)) add(m, 'comision', () => 'Comisión o recargo del banco: muchas se pueden reclamar o evitar.');
    if (/\b(usd|gbp|chf|sek|nok|dkk|pln|divisa|tipo de cambio|cambio de moneda)\b/.test(t)) add(m, 'divisa', () => 'Cargo en moneda extranjera: revisa la comisión por cambio de divisa.');
  }
  _raros = { ref: S.movimientos, n: S.movimientos.length, ok: okRaw, map };
  return map;
}
const motivosRaro = m => (m && cargosRaros().get(m.id)) || null;
const esRaro = m => !!motivosRaro(m);
/** Insignia para la fila del movimiento. */
function badgeRaro(m) {
  const r = motivosRaro(m); if (!r) return '';
  return `<span class="badge raro" title="${esc(r.map(x => x.txt()).join(' · '))}">⚠ ${esc(RARO_TXT[r[0].k][0])}${r.length > 1 ? ` +${r.length - 1}` : ''}</span>`;
}
/** Raros de unos meses (para el aviso de Inicio). */
const rarosDeMeses = months => { const set = new Set(months); return S.movimientos.filter(m => esRaro(m) && set.has(mesDe(m))); };

async function marcarNormal(m) {
  const l = [...rarosOk(), m.id];
  await anGuardar('raros_ok', l.slice(-2000));
  toast('Aviso quitado: no se volverá a marcar', 'ok');
}

Object.assign(Actions, {
  'mov-raro': el => {
    const m = S.movimientos.find(x => x.id === el.dataset.id), r = motivosRaro(m); if (!r) return;
    const md = modal(`<h3>⚠ Cargo raro</h3><div class="small muted" style="margin-bottom:10px">${esc(m.concepto || '')} · ${fmtDate(m.fecha)} · <b class="neg">${signed(num(m.importe))}</b></div>
      <ul class="raro-list">${r.map(x => `<li><b>${esc(RARO_TXT[x.k][1])}</b><span>${esc(x.txt())}</span></li>`).join('')}</ul>
      <div class="actions" style="margin-top:12px"><button class="btn ghost" data-r="edit">Editar movimiento</button><button class="btn primary" data-r="ok">Es normal, quitar aviso</button></div>`);
    md.el.addEventListener('click', async e => {
      const b = e.target.closest('[data-r]'); if (!b) return; md.close();
      if (b.dataset.r === 'edit') openMovEdit(m);
      else { await withSaving(null, () => marcarNormal(m)); render(); }
    });
  },
  'raros-ver': (el, ev) => { if (ev && ev.preventDefault) ev.preventDefault(); S.movFilter = { ...S.movFilter, tipo: 'raro', mes: el.dataset.mes || S.movFilter.mes, q: '' }; S.movLimit = 150; Actions.tab({ dataset: { tab: 'cuentas' } }); }
});
