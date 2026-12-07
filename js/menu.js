'use strict';
/* =====================================================================
   ALIMENTACIÓN · MENÚ SEMANAL
   ---------------------------------------------------------------------
   La semana de lunes a domingo con desayuno, comida, merienda y cena.
   Arriba, el día de hoy en grande para seguirlo: qué toca, sus kcal y
   «hecho». Cada hueco se rellena con una receta del recetario (sabe si
   tenéis los ingredientes), con algo que ya habéis comido o con texto
   libre. Las kcal son aproximadas por ración de adulto.
   «Proponer semana» rellena los huecos vacíos: recetas que aprovechan lo
   que caduca, sin repetir y alternando carne, pescado, legumbre y verdura.
   «Lo que falta» lleva a la Compra los ingredientes que no hay en casa.
   Tabla: menu. Ajuste: menu_cfg (kcal objetivo por persona, momentos).
   Depende de: recetas.js (RECETAS, ING, recetasPosibles), despensa.js
   ===================================================================== */

const MOMENTOS = [['desayuno', 'Desayuno', '☕'], ['comida', 'Comida', '🍽️'], ['merienda', 'Merienda', '🍎'], ['cena', 'Cena', '🌙']];
const MOM = Object.fromEntries(MOMENTOS.map(m => [m[0], m]));
const menuOk = () => !(S.missing && S.missing.has('menu'));
const menuCfg = () => ({ kcal: 2000, merienda: true, ...((typeof ajV === 'function' && ajV('menu_cfg')) || {}) });
const momentosActivos = () => MOMENTOS.filter(m => m[0] !== 'merienda' || menuCfg().merienda);

/* kcal aproximadas por ración de adulto de cada receta del recetario */
const KCAL_RECETA = {
  'Tortilla de patatas': 420, 'Revuelto de champiñones': 280, 'Revuelto de espárragos': 260, 'Huevos rotos con jamón': 620, 'Huevos a la flamenca': 450,
  'Pollo al ajillo': 480, 'Pollo al horno con patatas': 620, 'Pollo a la plancha con ensalada': 380, 'Fajitas de pollo': 560, 'Salteado de pollo con verduras': 450,
  'Arroz con pollo': 600, 'Arroz a la cubana': 620, 'Arroz con verduras': 450, 'Arroz con leche': 320, 'Macarrones con tomate': 560, 'Espaguetis carbonara': 680,
  'Ensalada de pasta': 480, 'Sopa de fideos': 250, 'Lentejas con verduras': 450, 'Garbanzos con espinacas': 420, 'Potaje de alubias': 520,
  'Merluza en salsa verde': 330, 'Pescado a la plancha con patatas': 420, 'Bacalao con tomate': 380, 'Salmón al horno con verduras': 520, 'Gambas al ajillo': 300,
  'Atún con tomate': 350, 'Albóndigas en salsa': 560, 'Hamburguesas caseras': 600, 'Berenjenas rellenas': 450, 'Calabacín relleno': 400, 'Lomo con pimientos': 480,
  'Ternera guisada con patatas': 620, 'Pisto con huevo': 380, 'Crema de calabacín': 200, 'Crema de calabaza': 220, 'Puré de verduras': 200,
  'Judías verdes con patata': 280, 'Brócoli salteado con ajo': 160, 'Ensalada mixta': 250, 'Gazpacho': 180, 'Sándwich mixto': 380, 'Quesadillas': 480,
  'Tostadas con tomate': 260, 'Pizza casera': 700, 'Croquetas con ensalada': 480, 'Yogur con fruta y avena': 280, 'Batido de plátano': 260
};
/* Desayunos y meriendas típicos, con kcal aproximadas */
const LIGEROS = [
  ['Café con leche y tostada con tomate y aceite', 330], ['Café con leche y galletas', 300], ['Yogur con fruta y avena', 280], ['Tostadas con aceite y jamón', 380],
  ['Cereales con leche', 300], ['Fruta', 90], ['Fruta y un puñado de frutos secos', 250], ['Yogur natural', 90], ['Bocadillo pequeño de jamón o queso', 350],
  ['Tostada con aguacate y huevo', 380], ['Batido de plátano', 260], ['Infusión y galletas', 180], ['Tortitas de arroz con pavo', 180]
];
/* kcal de algunos platos sueltos que no están en el recetario (para el texto libre) */
const KCAL_TXT = [[/ensalada/, 250], [/sopa|caldo/, 200], [/crema|pure/, 210], [/pizza/, 700], [/hamburguesa/, 600], [/bocadillo|sandwich/, 400], [/pasta|macarron|espagueti|lasana/, 580],
  [/arroz|paella/, 600], [/lenteja|garbanzo|alubia|potaje|cocido/, 480], [/pollo/, 450], [/pescado|merluza|salmon|bacalao|dorada|lubina/, 400], [/tortilla/, 400], [/huevo/, 300],
  [/fruta/, 90], [/yogur/, 100], [/verdura/, 200], [/carne|filete|lomo|ternera/, 500], [/sushi/, 550], [/kebab/, 750], [/burger|mcdonald|telepizza/, 800]];
const kcalDe = plato => { if (KCAL_RECETA[plato]) return KCAL_RECETA[plato]; const l = LIGEROS.find(x => x[0] === plato); if (l) return l[1]; const n = dspNorm(plato); const k = KCAL_TXT.find(([re]) => re.test(n)); return k ? k[1] : null; };
const recetaPorNombre = n => RECETAS.find(r => r[1] === n);

/* ---------- Fechas ---------- */
const lunesMenu = iso => { const d = new Date(iso + 'T12:00:00'); const dw = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dw); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const diasSemana = lunes => Array.from({ length: 7 }, (_, i) => addDiasDsp(lunes, i));
const DIA_L = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const menuDe = (fecha, mom) => (S.menu || []).filter(x => x.fecha === fecha && x.momento === mom);

/** Ingredientes principales que faltan en casa para las recetas del menú desde hoy hasta el domingo. */
function faltanParaMenu() {
  if (!menuOk() || typeof recetasPosibles !== 'function') return [];
  const hoy = todayISO(), fin = addDiasDsp(lunesMenu(hoy), 6), pos = recetasPosibles(), out = new Set();
  for (const x of (S.menu || []).filter(x => x.fecha >= hoy && x.fecha <= fin && !x.hecho)) {
    const r = pos.find(p => p.nombre === (x.receta || x.plato)); if (!r) continue;
    for (const k of r.falta) out.add(ING[k][0].split(' o ')[0].split(' (')[0]);
  }
  return [...out];
}

/* ---------- Pantalla ---------- */
function huecoMenu(fecha, mom, grande) {
  const L = menuDe(fecha, mom[0]);
  return `<div class="mn-h ${L.length ? '' : 'vacio'} ${grande ? 'g' : ''}">
    <div class="mn-hm"><span>${mom[2]}</span>${mom[1]}</div>
    ${L.map(x => { const rc = recetaPorNombre(x.receta || x.plato);
      return `<div class="mn-pl ${x.hecho ? 'hecho' : ''}">
        ${grande ? `<button class="mn-chk" data-action="mn-hecho" data-id="${x.id}" aria-label="Hecho">${x.hecho ? '✓' : ''}</button>` : ''}
        <button class="mn-pn" data-action="mn-ver" data-id="${x.id}"><b>${rc ? rc[0] + ' ' : ''}${esc(x.plato)}</b>${x.kcal ? `<small>${x.kcal} kcal</small>` : ''}</button></div>`; }).join('')}
    <button class="mn-add" data-action="mn-add" data-f="${fecha}" data-m="${mom[0]}" aria-label="Añadir a ${mom[1]}">${L.length ? '＋' : '＋ Añadir'}</button>
  </div>`;
}
const kcalDia = f => sum((S.menu || []).filter(x => x.fecha === f), x => num(x.kcal));

Views.menu = () => {
  const el = $('#tab-menu'); if (!el) return;
  if (!menuOk()) { el.innerHTML = `<div class="section-head"><div><h2>📅 Menú</h2></div></div><div class="banner amber">Para usar el menú semanal, ejecuta entero <code>sql/esquema_completo.sql</code> en Supabase (bloque 18) y recarga.</div>`; return; }
  const hoy = todayISO(), lunes = S.mnLunes || lunesMenu(hoy), dias = diasSemana(lunes), cfg = menuCfg(), moms = momentosActivos();
  const esEsta = lunes === lunesMenu(hoy), kHoy = kcalDia(hoy), pct = Math.min(100, Math.round(kHoy / cfg.kcal * 100));
  const falta = faltanParaMenu(), vacios = dias.filter(d => d >= hoy).reduce((n, d) => n + ['comida', 'cena'].filter(m => !menuDe(d, m).length).length, 0);
  const hFin = `${+dias[6].slice(8, 10)} ${MES_AG[+dias[6].slice(5, 7) - 1]}`;
  el.innerHTML = `<div class="section-head"><div><h2>📅 Menú semanal</h2><div class="sub">Kcal aproximadas por ración de adulto · objetivo ${cfg.kcal} kcal/día</div></div></div>
    ${esEsta ? `<div class="card mn-hoy"><div class="mn-hoy-h"><div><span class="mn-hoy-d">Hoy · ${DIA_L[(new Date(hoy + 'T12:00:00').getDay() + 6) % 7]}</span><b>${kHoy ? `${kHoy} kcal` : 'Sin menú'}</b></div>
        <div class="mn-ring" style="--p:${pct}"><span>${pct}%</span></div></div>
      <div class="mn-hoy-l">${moms.map(m => huecoMenu(hoy, m, true)).join('')}</div></div>` : ''}
    <div class="mn-nav"><button class="btn sm ghost" data-action="mn-sem" data-d="-7" aria-label="Semana anterior">‹</button>
      <b>${esEsta ? 'Esta semana' : `Semana del ${+lunes.slice(8, 10)} ${MES_AG[+lunes.slice(5, 7) - 1]}`}<small>${+lunes.slice(8, 10)} ${MES_AG[+lunes.slice(5, 7) - 1]} – ${hFin}</small></b>
      <button class="btn sm ghost" data-action="mn-sem" data-d="7" aria-label="Semana siguiente">›</button></div>
    <div class="mn-acc">
      ${vacios ? `<button class="btn sm primary" data-action="mn-proponer">✨ Proponer ${vacios} hueco${vacios === 1 ? '' : 's'}</button>` : ''}
      <button class="btn sm" data-action="mn-copiar">⧉ Copiar semana anterior</button>
      ${falta.length ? `<button class="btn sm" data-action="mn-falta">🛒 Lo que falta (${falta.length})</button>` : ''}
      ${(S.menu || []).some(x => dias.includes(x.fecha)) ? '<button class="btn sm ghost" data-action="mn-vaciar">Vaciar semana</button>' : ''}
    </div>
    ${tarjetaSalud(dias)}
    <div class="mn-sem">${dias.map((d, i) => { const k = kcalDia(d);
      return `<div class="card mn-dia ${d === hoy ? 'hoy' : ''} ${d < hoy ? 'pasado' : ''}"><div class="mn-dh"><b>${DIA_L[i]}</b><small>${+d.slice(8, 10)} ${MES_AG[+d.slice(5, 7) - 1]}</small>${k ? `<span class="mn-k ${k > cfg.kcal * 1.15 ? 'alto' : ''}">${k} kcal</span>` : ''}</div>
        ${moms.map(m => huecoMenu(d, m, false)).join('')}</div>`; }).join('')}</div>`;
};

/* ---------- Elegir plato ---------- */
function elegirPlato(fecha, mom, alElegir) {
  const ligero = mom === 'desayuno' || mom === 'merienda';
  const pos = typeof recetasPosibles === 'function' ? recetasPosibles() : [];
  const prev = [...new Set((S.menu || []).filter(x => x.momento === mom).map(x => x.plato))].slice(-12).reverse();
  const opRec = pos.filter(r => !r.falta.length).sort((a, b) => b.urg - a.urg).slice(0, 8).map(r => r.nombre);
  const todas = RECETAS.map(r => r[1]);
  const item = (n, extra) => `<button type="button" class="mn-op" data-n="${esc(n)}"><span>${(recetaPorNombre(n) || ['🍽️'])[0]} ${esc(n)}</span><small>${extra || ''}${kcalDe(n) ? ` ${kcalDe(n)} kcal` : ''}</small></button>`;
  const m = modal(`<h3>${MOM[mom][2]} ${MOM[mom][1]} · ${DIA_L[(new Date(fecha + 'T12:00:00').getDay() + 6) % 7]} ${+fecha.slice(8, 10)}</h3>
    <form id="mn-f" class="cp-add" autocomplete="off"><input id="mn-q" placeholder="Escribe un plato o busca una receta…"><button class="btn primary" type="submit">OK</button></form>
    <div id="mn-ops" class="mn-ops"></div>`);
  m.el.classList.add('dsp-modal');
  const q = m.el.querySelector('#mn-q'), ops = m.el.querySelector('#mn-ops');
  const pinta = () => {
    const t = dspNorm(q.value);
    if (t) { const L = [...new Set([...todas, ...LIGEROS.map(x => x[0]), ...prev])].filter(n => dspNorm(n).includes(t)).slice(0, 15); ops.innerHTML = L.map(n => item(n)).join('') || '<div class="small muted">Pulsa OK para ponerlo tal cual.</div>'; return; }
    ops.innerHTML = (ligero ? `<div class="mn-ot">Ideas</div>${LIGEROS.map(([n]) => item(n)).join('')}` : `${opRec.length ? `<div class="mn-ot">Con lo que tenéis en casa</div>${opRec.map(n => item(n, '✓')).join('')}` : ''}`)
      + (prev.length ? `<div class="mn-ot">Ya lo habéis comido</div>${prev.map(n => item(n)).join('')}` : '')
      + (ligero ? '' : `<div class="mn-ot">Todo el recetario</div>${todas.filter(n => !opRec.includes(n)).map(n => item(n)).join('')}`);
  };
  q.addEventListener('input', pinta);
  ops.addEventListener('click', e => { const b = e.target.closest('.mn-op'); if (!b) return; m.close(); alElegir(b.dataset.n); });
  m.el.querySelector('#mn-f').addEventListener('submit', e => { e.preventDefault(); const v = q.value.trim(); if (v) { m.close(); alElegir(v.charAt(0).toUpperCase() + v.slice(1)); } });
  pinta(); setTimeout(() => q.focus(), 50);
}
async function guardarPlato(fecha, mom, plato) {
  const autor = typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null;
  const r = await withSaving(null, async () => { await DB.insert('menu', [{ fecha, momento: mom, plato, kcal: kcalDe(plato), receta: recetaPorNombre(plato) ? plato : null, autor }]); await reloadTable('menu'); });
  if (r !== FAIL) render();
}

/** Rellena los huecos vacíos de comida y cena desde hoy: aprovecha lo que caduca y alterna tipos. */
function proponerSemana() {
  const hoy = todayISO(), lunes = S.mnLunes || lunesMenu(hoy), dias = diasSemana(lunes).filter(d => d >= hoy);
  const pos = recetasPosibles().filter(r => KCAL_RECETA[r.nombre] && !['Arroz con leche', 'Yogur con fruta y avena', 'Batido de plátano', 'Tostadas con tomate'].includes(r.nombre));
  const usados = new Set((S.menu || []).filter(x => x.fecha >= addDiasDsp(lunes, -7)).map(x => x.plato));
  const tipo = n => /merluza|pescado|bacalao|salmon|gamba|atun/i.test(dspNorm(n)) ? 'pescado' : /lenteja|garbanzo|alubia/i.test(dspNorm(n)) ? 'legumbre' : /pollo|carne|lomo|ternera|albondiga|hamburguesa|picada|fajita/i.test(dspNorm(n)) ? 'carne' : 'verdura';
  const ligeraCena = n => (KCAL_RECETA[n] || 500) <= 480;
  const plan = []; let ult = '';
  for (const d of dias) for (const mom of ['comida', 'cena']) {
    if (menuDe(d, mom).length) continue;
    const cand = pos.filter(r => !usados.has(r.nombre) && tipo(r.nombre) !== ult && (mom !== 'cena' || ligeraCena(r.nombre)))
      .sort((a, b) => (a.falta.length - b.falta.length) || (b.urg - a.urg) || (Math.random() - .5));
    const r = cand[0] || pos.find(x => !usados.has(x.nombre)); if (!r) continue;
    usados.add(r.nombre); ult = tipo(r.nombre); plan.push({ fecha: d, momento: mom, plato: r.nombre });
  }
  return plan;
}

Object.assign(Actions, {
  'mn-sem': el => { S.mnLunes = addDiasDsp(S.mnLunes || lunesMenu(todayISO()), +el.dataset.d); render(); },
  'mn-add': el => elegirPlato(el.dataset.f, el.dataset.m, p => guardarPlato(el.dataset.f, el.dataset.m, p)),
  'mn-hecho': async el => { const x = (S.menu || []).find(m => m.id === el.dataset.id); if (!x) return; x.hecho = !x.hecho; render();
    try { await DB.update('menu', x.id, { hecho: x.hecho }); } catch (e) { x.hecho = !x.hecho; render(); toast('No se ha podido guardar', 'err'); } },
  'mn-ver': el => {
    const x = (S.menu || []).find(m => m.id === el.dataset.id); if (!x) return;
    const r = typeof recetasPosibles === 'function' ? recetasPosibles().find(p => p.nombre === (x.receta || x.plato)) : null;
    const m = modal(`<h3>${r ? r.emo + ' ' : ''}${esc(x.plato)}</h3>
      <div class="small muted">${MOM[x.momento][1]} · ${DIA_L[(new Date(x.fecha + 'T12:00:00').getDay() + 6) % 7]} ${+x.fecha.slice(8, 10)}${r ? ` · ⏱ ${r.min} min` : ''}</div>
      ${r ? `<div class="rc-ings" style="margin-top:10px">${[...r.usa, ...r.opc].map(u => `<span class="rc-ing">${estimarProducto(u.o.x.nombre).emoji} ${esc(ING[u.k][0])}</span>`).join('')}${r.falta.map(k => `<span class="rc-ing falta">Falta: ${esc(ING[k][0])}</span>`).join('')}</div>
        <ol class="rc-pasos">${r.pasos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
      <div class="form-grid"><div><label for="mnv-k">Kcal (ración)</label><input id="mnv-k" type="number" inputmode="numeric" value="${x.kcal || ''}"></div></div>
      <div class="actions"><button class="btn danger ghost" id="mnv-del">Quitar</button><button class="btn" id="mnv-cam">Cambiar plato</button><button class="btn primary" id="mnv-ok">Guardar</button></div>`);
    m.el.classList.add('dsp-modal');
    m.el.querySelector('#mnv-del').addEventListener('click', async () => { const rr = await withSaving(null, async () => { await DB.remove('menu', x.id); await reloadTable('menu'); }); if (rr !== FAIL) { m.close(); render(); } });
    m.el.querySelector('#mnv-cam').addEventListener('click', () => { m.close(); elegirPlato(x.fecha, x.momento, async p => { const rr = await withSaving(null, async () => { await DB.update('menu', x.id, { plato: p, kcal: kcalDe(p), receta: recetaPorNombre(p) ? p : null }); await reloadTable('menu'); }); if (rr !== FAIL) render(); }); });
    m.el.querySelector('#mnv-ok').addEventListener('click', async e => { const k = Math.round(num(m.el.querySelector('#mnv-k').value)) || null; const rr = await withSaving(e.target, async () => { await DB.update('menu', x.id, { kcal: k }); await reloadTable('menu'); }); if (rr !== FAIL) { m.close(); render(); } });
  },
  'mn-proponer': async () => {
    const plan = proponerSemana(); if (!plan.length) { toast('No hay recetas que proponer con lo que hay', 'warn'); return; }
    const m = modal(`<h3>✨ Propuesta</h3><p class="small muted">Aprovecha lo que caduca antes, no repite y alterna carne, pescado, legumbre y verdura. Las cenas, más ligeras.</p>
      <div class="mn-prop">${plan.map(p => `<div><span>${DIA_L[(new Date(p.fecha + 'T12:00:00').getDay() + 6) % 7].slice(0, 3)} · ${MOM[p.momento][1]}</span><b>${recetaPorNombre(p.plato)[0]} ${esc(p.plato)}</b><small>${kcalDe(p.plato)} kcal</small></div>`).join('')}</div>
      <div class="actions"><button class="btn ghost" id="mp-otra">Otra propuesta</button><button class="btn primary" id="mp-ok">Poner en el menú</button></div>`);
    m.el.classList.add('dsp-modal');
    m.el.querySelector('#mp-otra').addEventListener('click', () => { m.close(); Actions['mn-proponer'](); });
    m.el.querySelector('#mp-ok').addEventListener('click', async e => {
      const autor = typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null;
      const r = await withSaving(e.target, async () => { await DB.insert('menu', plan.map(p => ({ ...p, kcal: kcalDe(p.plato), receta: p.plato, autor }))); await reloadTable('menu'); }, 'Menú listo ✓');
      if (r !== FAIL) { m.close(); render(); }
    });
  },
  'mn-copiar': async () => {
    const lunes = S.mnLunes || lunesMenu(todayISO()), ant = diasSemana(addDiasDsp(lunes, -7));
    const src = (S.menu || []).filter(x => ant.includes(x.fecha));
    if (!src.length) { toast('La semana anterior está vacía', 'warn'); return; }
    const autor = typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null;
    const rows = src.map(x => ({ fecha: addDiasDsp(x.fecha, 7), momento: x.momento, plato: x.plato, kcal: x.kcal, receta: x.receta, autor })).filter(x => !menuDe(x.fecha, x.momento).some(y => y.plato === x.plato));
    const r = await withSaving(null, async () => { if (rows.length) await DB.insert('menu', rows); await reloadTable('menu'); }, `${rows.length} platos copiados`); if (r !== FAIL) render();
  },
  'mn-vaciar': async () => {
    const dias = diasSemana(S.mnLunes || lunesMenu(todayISO())), ids = (S.menu || []).filter(x => dias.includes(x.fecha)).map(x => x.id);
    if (!(await confirmDlg(`¿Quitar los ${ids.length} platos de esta semana?`))) return;
    const r = await withSaving(null, async () => { for (const id of ids) await DB.remove('menu', id); await reloadTable('menu'); }, 'Semana vacía'); if (r !== FAIL) render();
  },
  'mn-falta': () => Actions.tab({ dataset: { tab: 'compra' } })
});

/* ---------- Salud del menú: equilibrio semanal (dieta mediterránea, recomendaciones AESAN) ----------
   Clasifica cada plato por su nombre y los ingredientes de la receta y avisa de lo que se sale de lo
   recomendable: pescado ≥3, legumbre ≥3, carne roja ≤2, procesados y fritos pocos, verdura a diario… */
const GRUPOS_SALUD = [
  ['pescado', /pescad|merluza|salmon|bacalao|atun|sardina|caballa|boqueron|dorada|lubina|gamba|marisco|calamar|sepia|pulpo|mejillon|rape|emperador|trucha|lenguado/],
  ['azul', /salmon|atun|sardina|caballa|boqueron|trucha|emperador|bonito|anchoa/],
  ['legumbre', /lenteja|garbanzo|alubia|judion|potaje|cocido|fabada|hummus|guisante/],
  ['roja', /ternera|cerdo|lomo|cordero|buey|chuleta|costilla|solomillo|albondiga|hamburguesa|carne picada|filete|entrecot|secreto|presa/],
  ['procesada', /embutido|salchicha|chorizo|jamon york|bacon|beicon|fiambre|nugget|san jacobo|pizza|precocinad|lasana congelada|kebab|burger|mcdonald|telepizza|perrito/],
  ['blanca', /pollo|pavo|conejo/],
  ['huevo', /huevo|tortilla|revuelto/],
  ['verdura', /verdura|ensalada|brocoli|calabacin|calabaza|berenjena|espinaca|judias verdes|acelga|pisto|gazpacho|crema de|pure de verd|pimiento|champi|esparrago|coliflor|alcachofa|puerro|zanahoria|pepino|lechuga|cebolla|judia/],
  ['frito', /frit|rebozad|empanad|croqueta|patatas fritas|churro|tempura|nugget|san jacobo/],
  ['fruta', /fruta|manzana|platano|naranja|pera|kiwi|fresa|mandarina|uva|melon|sandia|melocoton/],
  ['dulce', /bolleria|galleta|donut|croissant|magdalena|napolitana|chocolate|tarta|bizcocho|helado|cereales azucar|cola cao/],
];
function gruposDePlato(x) {
  const r = typeof recetaPorNombre === 'function' ? recetaPorNombre(x.receta || x.plato) : null;
  const ing = r ? r[3].filter(i => typeof i === 'string').join(' ') : '';
  const t = dspNorm(`${x.plato || ''} ${x.receta || ''} ${ing}`).replace(/\btfrito\b/g, 'salsa de tomate');
  const g = new Set(GRUPOS_SALUD.filter(([, re]) => re.test(t)).map(([k]) => k));
  if (/patata/.test(t) && /frei|frit|rotos/.test(dspNorm(r ? r[4].join(' ') + ' ' + x.plato : x.plato))) g.add('frito');
  if (/casera|casero/.test(t)) g.delete('procesada');
  return g;
}
function saludMenu(dias) {
  const cfg = menuCfg(), P = (S.menu || []).filter(x => dias.includes(x.fecha));
  const principales = P.filter(x => x.momento === 'comida' || x.momento === 'cena');
  if (principales.length < 4) return null;
  const n = k => principales.filter(x => gruposDePlato(x).has(k)).length;
  const nTodo = k => P.filter(x => gruposDePlato(x).has(k)).length;
  const diasCon = dias.filter(d => P.some(x => x.fecha === d && (x.momento === 'comida' || x.momento === 'cena')));
  const sinVerdura = diasCon.filter(d => !P.some(x => x.fecha === d && gruposDePlato(x).has('verdura')));
  const pes = n('pescado'), azul = n('azul'), leg = n('legumbre'), roja = n('roja'), proc = nTodo('procesada'), frito = n('frito'), huevo = nTodo('huevo'), fruta = nTodo('fruta'), dulce = nTodo('dulce');
  // Escala los mínimos a los días que hay planificados (si solo hay 4 días, 3 pescados sería mucho pedir)
  const f = Math.min(1, diasCon.length / 7), min = v => Math.max(1, Math.round(v * f));
  const rep = Object.entries(principales.reduce((o, x) => (o[x.plato] = (o[x.plato] || 0) + 1, o), {})).filter(([, c]) => c >= 3);
  const altos = diasCon.filter(d => kcalDia(d) > cfg.kcal * 1.2), cenasPesadas = P.filter(x => x.momento === 'cena' && (x.kcal || kcalDe(x.plato) || 0) >= 650);
  const A = [];   // [nivel, texto]  nivel: mal | ojo | bien
  pes < min(3) ? A.push(['mal', `🐟 ${pes ? `Solo ${pes} de pescado` : 'No hay pescado'}. Lo recomendable son 3–4 a la semana${azul ? '' : ', alguna de pescado azul (salmón, sardinas, caballa)'}.`]) : A.push(['bien', `🐟 Pescado ${pes} veces${azul ? `, ${azul} azul` : ''}.`]);
  if (pes >= min(3) && !azul) A.push(['ojo', '🐟 Ningún pescado azul: cambia uno por salmón, sardinas, caballa o atún (omega-3).']);
  leg < min(3) ? A.push(['mal', `🫘 ${leg ? `Legumbre ${leg} ${leg === 1 ? 'vez' : 'veces'}` : 'No hay legumbre'}. Mejor 3–4 platos de lentejas, garbanzos o alubias.`]) : A.push(['bien', `🫘 Legumbre ${leg} veces.`]);
  if (roja > 2) A.push(['mal', `🥩 Carne roja ${roja} veces: no más de 2 a la semana. Cambia alguna por pollo, pavo o pescado.`]);
  if (proc > 1) A.push([proc > 2 ? 'mal' : 'ojo', `🌭 ${proc} comidas con procesados (embutido, pizza, precocinados…). Mejor 1 como mucho.`]);
  if (frito > 2) A.push(['ojo', `🍟 ${frito} platos fritos o rebozados. Prueba horno, plancha o air fryer en alguno.`]);
  sinVerdura.length ? A.push([sinVerdura.length > 2 ? 'mal' : 'ojo', `🥦 Sin verdura ${sinVerdura.length === 1 ? 'el' : 'los días'} ${sinVerdura.map(d => DIA_L[(new Date(d + 'T12:00:00').getDay() + 6) % 7].toLowerCase()).join(', ')}. Añade una ensalada o un primero de verdura.`]) : A.push(['bien', '🥦 Verdura todos los días.']);
  if (huevo > 7) A.push(['ojo', `🥚 ${huevo} comidas con huevo: es mucho, alterna con otras proteínas.`]);
  if (P.some(x => x.momento === 'desayuno' || x.momento === 'merienda') && fruta < Math.max(2, Math.round(diasCon.length * .7))) A.push(['ojo', `🍎 Poca fruta (${fruta}). Lo ideal son 2–3 piezas al día: ponla en desayunos y meriendas.`]);
  if (dulce > 3) A.push(['ojo', `🍪 Bollería o dulces ${dulce} veces. Cámbialos por fruta, yogur o tostada.`]);
  rep.forEach(([p, c]) => A.push(['ojo', `🔁 «${p}» se repite ${c} veces: varía para cubrir más nutrientes.`]));
  if (altos.length) A.push(['ojo', `🔥 ${altos.length === 1 ? 'Un día pasa' : `${altos.length} días pasan`} bastante de ${cfg.kcal} kcal. Aligera la cena de esos días.`]);
  if (cenasPesadas.length > 1) A.push(['ojo', `🌙 ${cenasPesadas.length} cenas muy contundentes. Por la noche mejor algo ligero: crema, ensalada, pescado, tortilla.`]);
  const malos = A.filter(a => a[0] === 'mal').length, ojos = A.filter(a => a[0] === 'ojo').length;
  return { A, nota: malos ? 'mal' : ojos ? 'ojo' : 'bien', malos, ojos };
}
function tarjetaSalud(dias) {
  const R = saludMenu(dias);
  if (!R) return `<div class="card mn-salud vacia"><div class="ms-h"><span>🩺</span><div><b>Salud del menú</b><small>Planifica al menos 4 comidas o cenas y te digo si la semana está equilibrada.</small></div></div></div>`;
  const tit = R.nota === 'bien' ? 'Semana equilibrada' : R.nota === 'ojo' ? `${R.ojos} cosa${R.ojos === 1 ? '' : 's'} a mejorar` : `${R.malos + R.ojos} aviso${R.malos + R.ojos === 1 ? '' : 's'} importantes`;
  const orden = { mal: 0, ojo: 1, bien: 2 }, L = [...R.A].sort((a, b) => orden[a[0]] - orden[b[0]]);
  return `<div class="card mn-salud ${R.nota}"><div class="ms-h"><span>${R.nota === 'bien' ? '💚' : R.nota === 'ojo' ? '🩺' : '⚠️'}</span><div><b>Salud del menú · ${tit}</b><small>Equilibrio de la semana según la dieta mediterránea</small></div></div>
    <ul class="ms-l">${L.map(([k, t]) => `<li class="${k}">${esc(t)}</li>`).join('')}</ul>
    <div class="ms-pie">Orientativo, basado en las recomendaciones de la AESAN para adultos. Si alguien tiene una dieta especial, manda lo que diga su médico.</div></div>`;
}
