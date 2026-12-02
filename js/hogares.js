'use strict';
/* =====================================================================
   ANÁLISIS › HOGARES COMO EL VUESTRO
   ---------------------------------------------------------------------
   Vuestro gasto mensual (últimos 12 meses cerrados, sin la parte de
   capital de los préstamos) frente al de un hogar de referencia de la
   Encuesta de Presupuestos Familiares del INE.
   Referencia: pareja con hijos (44.438 €/año en España, EPF 2025),
   ajustada a Andalucía con su índice de gasto por persona (86,7) y SIN
   el alquiler imputado (el «alquiler» que el INE asigna a quien vive en
   casa propia, 18,59 % del gasto, que nadie paga de verdad).
   El reparto por grupos es el de la media de hogares (no se publica por
   tipo de hogar y comunidad a la vez): es orientativo.
   ===================================================================== */

const EPF = { anio: 2025, parejaHijos: 44438, indiceAnd: 0.867, imputado: 0.1859,
  fuente: 'INE · Encuesta de Presupuestos Familiares 2025 (publicada el 25/06/2026)' };
/** Grupos comparables: % del gasto total del INE (COICOP 2018) y cómo se reconocen vuestras categorías principales. */
const EPF_GRUPOS = [
  { k: 'casa', ns: 'Vivienda y suministros', n: 'Vivienda, suministros y telecomunicaciones', pct: 33.2 - 18.59 + 3.1, re: /vivienda|hipoteca|alquiler|suministro|luz|agua|gas|internet|telefon|movil|comunidad/, nota: 'sin alquiler imputado; incluye intereses de la hipoteca' },
  { k: 'comida', ns: 'Alimentación', n: 'Alimentación y bebidas', pct: 16.0 + 1.2, re: /aliment|supermerc|comida/ },
  { k: 'transporte', ns: 'Transporte', n: 'Transporte', pct: 11.5, re: /transporte|coche|vehicul|gasolin|autocaravana|moto/ },
  { k: 'ocio', ns: 'Ocio y viajes', n: 'Ocio, restaurantes y viajes', pct: 5.0 + 9.3, re: /ocio|restaura|viaje|vacacion|suscrip|regalo|celebra|deporte|cultura/ },
  { k: 'personal', ns: 'Ropa, hogar y otros', n: 'Ropa, hogar, cuidado personal y otros', pct: 4.0 + 3.6 + 3.7, re: /ropa|cuidado|hogar|mueble|compras|mascota|perr|imprevist|otros/ },
  { k: 'salud', ns: 'Salud', n: 'Salud', pct: 4.0, re: /salud|medic|farmac|dentist|optic/ },
  { k: 'educ', ns: 'Educación e hijos', n: 'Educación e hijos', pct: 1.6, re: /hijo|beb|nin|educa|formaci|colegio|guarder/, nota: 'el INE reparte lo de los niños entre los demás grupos' },
  { k: 'fin', ns: 'Seguros y finanzas', n: 'Seguros y servicios financieros', pct: 3.7, re: /seguro|impuesto|finanz|banco|comision|deuda|prestamo/ }
];
const grupoEPF = cat => { const n = normText(cat ? cat.nombre : ''); return (EPF_GRUPOS.find(g => g.re.test(n)) || EPF_GRUPOS.find(g => g.k === 'personal')).k; };

function compararHogares() {
  const ms = mesesCerrados(12); if (!ms.length) return null;
  const st = periodStats(ms), n = ms.length, por = Object.fromEntries(EPF_GRUPOS.map(g => [g.k, 0]));
  for (const m of st.movs) if (m.tipo === 'gasto') { const r = rootOf(catById(m.categoria_id)); por[grupoEPF(r)] += -num(m.importe) - capitalDeMovimiento(m); }
  const refMes = EPF.parejaHijos * EPF.indiceAnd / 12;
  const filas = EPF_GRUPOS.map(g => ({ ...g, vuestro: Math.max(0, por[g.k] / n), ref: refMes * g.pct / 100 }));
  const vuestro = sum(filas, 'vuestro'), ref = refMes * (1 - EPF.imputado);
  return { ms, n, filas, vuestro, ref, refMes };
}

function seccionHogares() {
  const C = compararHogares();
  if (!C) return '<div class="card"><div class="empty">Hace falta al menos un mes cerrado de movimientos para comparar.</div></div>';
  const dif = C.ref ? C.vuestro / C.ref - 1 : 0, txtDif = d => `${d >= 0 ? '+' : '−'}${fmtPct(Math.abs(d), 0)}`;
  const masAlto = [...C.filas].filter(f => f.ref > 0).sort((a, b) => Math.abs(b.vuestro - b.ref) - Math.abs(a.vuestro - a.ref))[0];
  return `<div class="iv-stats dl-tot hg-stats">
      <div><span>Vuestro gasto</span><b>${fmtEUR(C.vuestro, 0)}<small>/mes</small></b><small>media de ${C.n} mes${C.n === 1 ? '' : 'es'}, sin el capital de los préstamos</small></div>
      <div><span>Hogar de referencia</span><b>${fmtEUR(C.ref, 0)}<small>/mes</small></b><small>pareja con hijos en Andalucía</small></div>
      <div><span>Diferencia</span><b class="${dif <= 0 ? 'pos' : 'neg'}">${txtDif(dif)}</b><small>${dif <= 0 ? 'gastáis menos que la referencia' : 'gastáis más que la referencia'}</small></div>
      <div><span>Donde más os separáis</span><b>${masAlto ? esc(masAlto.ns) : '—'}</b><small>${masAlto ? `${fmtEUR(Math.abs(masAlto.vuestro - masAlto.ref), 0)}/mes ${masAlto.vuestro >= masAlto.ref ? 'más' : 'menos'} que la referencia` : ''}</small></div>
    </div>
    <div class="card"><div class="card-head"><div><h3>Grupo a grupo</h3><span class="sub">Euros al mes · vuestras categorías agrupadas como las del INE</span></div></div>
      <div class="tbl-wrap"><table class="tbl hg-tabla"><thead><tr><th>Grupo</th><th class="right">Vosotros</th><th class="right">Referencia</th><th class="right">Diferencia</th></tr></thead><tbody>
      ${C.filas.map(f => { const d = f.ref ? f.vuestro / f.ref - 1 : 0, mucho = Math.abs(d) >= 0.25 && Math.abs(f.vuestro - f.ref) >= 30;
        return `<tr><td><b class="hg-n">${esc(f.n)}</b><b class="hg-ns">${esc(f.ns)}</b>${f.nota ? `<div class="small muted hg-nt">${esc(f.nota)}</div>` : ''}</td><td class="right num">${fmtEUR(f.vuestro, 0)}</td><td class="right num muted">${fmtEUR(f.ref, 0)}</td>
          <td class="right num ${mucho ? (d > 0 ? 'neg' : 'pos') : ''}">${Math.abs(f.vuestro - f.ref) < 1 ? '=' : f.vuestro || f.ref ? `${f.vuestro >= f.ref ? '+' : '−'}${fmtEUR(Math.abs(f.vuestro - f.ref), 0)}<small class="muted hg-p"> · ${txtDif(d)}</small>` : '—'}</td></tr>`; }).join('')}
      <tr class="hg-tot"><td><b>Total</b></td><td class="right num"><b>${fmtEUR(C.vuestro, 0)}</b></td><td class="right num"><b>${fmtEUR(C.ref, 0)}</b></td><td class="right num ${dif <= 0 ? 'pos' : 'neg'}"><b>${C.vuestro >= C.ref ? '+' : '−'}${fmtEUR(Math.abs(C.vuestro - C.ref), 0)}</b></td></tr>
      </tbody></table></div>
      <p class="small muted hg-nota">Referencia: ${EPF.fuente}. Gasto medio de una pareja con hijos en España (${fmtEUR(EPF.parejaHijos, 0)}/año), ajustado a Andalucía (se gasta un ${fmtPct(1 - EPF.indiceAnd, 1)} menos por persona que la media) y sin el alquiler imputado, que es lo que el INE calcula que pagaría de alquiler quien vive en casa propia: no es un gasto real. El reparto por grupos es el de la media de hogares, porque el INE no lo publica por tipo de hogar y comunidad a la vez. La referencia incluye hogares con hijos mayores, que gastan más: tomadla como orientación, no como objetivo. Si una categoría vuestra cae en un grupo que no es, cambia su nombre o dímelo.</p>
    </div>`;
}
