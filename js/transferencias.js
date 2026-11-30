'use strict';
/* =====================================================================
   TRANSFERENCIAS ENTRE CUENTAS PROPIAS: una sola transferencia, nunca dos
   ---------------------------------------------------------------------
   La misma transferencia puede llegar por varias vías: apuntada a mano,
   generada por una aportación periódica, importada del Excel de una
   cuenta o de la otra, o descargada del banco conectado (y cada banco
   puede fecharla con 1-4 días de diferencia). Si cada vía crea sus dos
   patas, el dinero aparece duplicado en una cuenta. Aquí se buscan las
   patas que ya existen para enlazarlas en vez de crear otras nuevas.
   ===================================================================== */
const TR_DIAS = 4;

/** Nº de patas por transfer_id. */
function gruposTransfer(mem) { const g = new Map(); for (const m of mem) if (m.transfer_id) g.set(m.transfer_id, (g.get(m.transfer_id) || 0) + 1); return g; }
const cercania = (a, b) => Math.abs(diasEntre(a, b));
const mejorPorFecha = (xs, fecha) => xs.sort((a, b) => cercania(a.fecha, fecha) - cercania(b.fecha, fecha))[0] || null;

/** Pata de transferencia que ya existe en la cuenta con ese importe (±4 días) y que aún no viene del banco conectado.
 *  Sirve para no volver a meter lo que ya se apuntó a mano, por aportación periódica o como pata creada desde la otra cuenta. */
function pataExistente(mem, cuentaId, imp, fecha, usados = new Set()) {
  return mejorPorFecha(mem.filter(m => m.cuenta_id === cuentaId && m.tipo === 'transferencia' && !usados.has(m.id)
    && Math.abs(num(m.importe) - imp) < 0.005 && cercania(m.fecha, fecha) <= TR_DIAS
    && !(m.hash_import && m.hash_import.startsWith('banco|'))), fecha);
}

/** En la cuenta de destino, un movimiento que ya representa esta transferencia y al que le falta su pareja:
 *  una pata suelta, o un ingreso/gasto importado sin vincular (el banco de destino lo trajo como ingreso).
 *  Si existe, se convierte en la pata de destino en lugar de crear otra (que duplicaría el dinero). */
function pataParaEnlazar(mem, cuentaId, imp, fecha, contraId, usados = new Set(), grupos = gruposTransfer(mem)) {
  const base = mem.filter(m => m.cuenta_id === cuentaId && !usados.has(m.id) && Math.abs(num(m.importe) - imp) < 0.005 && cercania(m.fecha, fecha) <= TR_DIAS);
  // 1º una pata de transferencia suelta; 2º un ingreso importado (o un gasto importado sin categoría) sin vincular
  return mejorPorFecha(base.filter(m => m.tipo === 'transferencia' && (!m.transfer_id || (grupos.get(m.transfer_id) || 0) < 2) && (!m.cuenta_contraria_id || m.cuenta_contraria_id === contraId)), fecha)
    || mejorPorFecha(base.filter(m => m.tipo !== 'transferencia' && m.origen === 'import' && !m.reembolso_de && !num(m.a_cobrar) && (m.tipo === 'ingreso' || !m.categoria_id)), fecha);
}
/** Cambios para que un movimiento existente pase a ser la pata de una transferencia. */
const comoPata = (tid, contraId, subtipo) => ({ tipo: 'transferencia', categoria_id: null, cuenta_contraria_id: contraId, transfer_id: tid, subtipo_transferencia: subtipo || 'liquidez', reembolso_de: null });

/** Al apuntar a mano una transferencia nueva: ¿ya hay algo en alguna de las dos cuentas que parezca ser ella? */
function coincidenciasTransfer(d) {
  const imp = round2(num(d.importe)), mem = S.movimientos, g = gruposTransfer(mem);
  const entre = (m, otra) => m && (!m.cuenta_contraria_id || m.cuenta_contraria_id === otra) ? m : null;
  const busca = (cid, x, otra) => entre(pataExistente(mem, cid, x, d.fecha), otra) || pataParaEnlazar(mem, cid, x, d.fecha, otra, new Set(), g);
  const enOrigen = busca(d.cuenta_id, imp, d.cuenta_contraria_id), enDestino = busca(d.cuenta_contraria_id, -imp, d.cuenta_id);
  const completa = !!(enOrigen && enDestino && enOrigen.transfer_id && enOrigen.transfer_id === enDestino.transfer_id);
  return { enOrigen, enDestino, completa };
}
function elegirDlg(html, ops) {
  return new Promise(res => {
    const m = modal(`<h3>¿Es la misma transferencia?</h3><div style="line-height:1.5">${html}</div><div class="actions" style="flex-wrap:wrap">${ops.map(([v, l, cls]) => `<button class="btn ${cls || ''}" data-c="${v}">${l}</button>`).join('')}</div>`, { onClose: () => res(null) });
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; res(b.dataset.c); m.close(); });
  });
}
const descMov = m => `<b>${esc(cuentaById(m.cuenta_id)?.nombre || '')}</b>: «${esc(m.concepto || '—')}» del ${fmtDate(m.fecha)} por <b>${fmtEUR(num(m.importe))}</b>${m.tipo !== 'transferencia' ? ` (apuntado como ${TIPO_MOV[m.tipo] || m.tipo})` : ''}`;

/* ---------- Transferencias duplicadas (para el chequeo de datos) ---------- */
/** Parejas de transferencias entre las mismas dos cuentas, mismo importe y fechas a ≤4 días: casi seguro la misma, apuntada dos veces. */
function transferenciasDuplicadas(M = S.movimientos) {
  const salidas = M.filter(m => m.tipo === 'transferencia' && num(m.importe) < 0 && m.transfer_id).sort((a, b) => a.fecha < b.fecha ? -1 : 1), out = [], vistos = new Set();
  for (let i = 0; i < salidas.length; i++) {
    const a = salidas[i]; if (vistos.has(a.id)) continue;
    for (let j = i + 1; j < salidas.length && diasEntre(a.fecha, salidas[j].fecha) <= TR_DIAS; j++) {
      const b = salidas[j];
      if (!vistos.has(b.id) && b.cuenta_id === a.cuenta_id && b.cuenta_contraria_id === a.cuenta_contraria_id && Math.abs(num(a.importe) - num(b.importe)) < 0.005 && b.transfer_id !== a.transfer_id) { out.push(b); vistos.add(b.id); vistos.add(a.id); break; }
    }
  }
  return out;
}
