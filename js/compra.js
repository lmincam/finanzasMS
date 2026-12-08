'use strict';
/* =====================================================================
   ALIMENTACIÓN · LISTA DE LA COMPRA (por pasillos del Mercadona)
   ---------------------------------------------------------------------
   Lista compartida de la familia. Al escribir un producto se coloca solo
   en su sección, y las secciones van en el orden en que se recorre un
   Mercadona: fruta y verdura a la entrada, frescos (horno, carne,
   charcutería, pescado), pasillos de alimentación, bebidas, droguería,
   lácteos y congelados al final. Cada tienda es un poco distinta, así que
   el orden de los pasillos se puede cambiar («Ordenar pasillos») y, si
   mueves un producto de sección, la app lo aprende para la próxima vez.
   Sugerencias: lo que se ha acabado en casa y lo que falta para el menú.
   Tabla: compra. Ajustes: compra_orden (orden de pasillos), compra_aprendido.
   Depende de: despensa.js (dspNorm, estimarProducto, dspActivos)
   ===================================================================== */

/* [clave, nombre, emoji, palabras (regex sobre el nombre normalizado)] — en el orden del recorrido */
const PASILLOS = [
  ['fruta', 'Fruta y verdura', '🥬', /fruta|verdura|manzana|pera|platano|banana|naranja|mandarina|limon|lima|kiwi|uva|fresa|frambuesa|arandano|melocoton|nectarina|ciruela|pina|melon|sandia|mango|aguacate|tomate(?! (frito|triturado|natural))|lechuga|ensalada|canonigo|rucula|espinaca|brotes|cogollo|iceberg|patata(?! (frita|chip))|cebolla|ajo\b|ajos|zanahoria|calabacin|calabaza|pepino|pimiento|berenjena|brocoli|coliflor|judia verde|judias verdes|champi|seta|puerro|apio|repollo|\bcol\b|alcachofa|esparrago|remolacha|boniato|perejil|cilantro|hierbabuena|albahaca|jengibre|granada|caqui|higo|cereza|papaya|maiz dulce/],
  ['horno', 'Horno y panadería', '🥖', /\bpan\b|baguette|barra|chapata|hogaza|panecillo|mollete|croissant|napolitana|magdalena|bizcocho|donut|palmera|bolleria|empanada|ensaimada|pan de molde|molde|bimbo|pan tostado|tostas|picos|regañas|biscote|pan rallado/],
  ['carne', 'Carnicería', '🥩', /pollo|pechuga(?! (de )?pavo)|contramuslo|muslo|alitas|ternera|cerdo|lomo|filete|chuleta|costilla|cordero|solomillo|secreto|presa|carrillada|carne|picada|hamburguesa|albondiga|salchicha|chistorra|longaniza fresca|conejo|magro|pluma|abanico|pavo(?! (braseado|cocido|lonchas))/],
  ['charcu', 'Charcutería y quesos', '🧀', /jamon|serrano|iberico|chorizo|salchichon|fuet|lomo embuchado|sobrasada|cecina|morcilla|mortadela|chopped|york|fiambre|pavo (braseado|cocido|lonchas)|bacon|beicon|panceta|queso|mozzarella|burrata|requeson|paté|pate|foie/],
  ['pescado', 'Pescadería', '🐟', /merluza|salmon|bacalao|dorada|lubina|pescado|gamba|langostino|calamar|sepia|mejillon|almeja|boqueron|sardina(?! en)|pulpo|rape|emperador|lenguado|caballa|trucha|marisco|chirla|navaja|pescadilla|surimi|gulas|ahumado/],
  ['prepa', 'Platos preparados', '🍱', /hummus|guacamole|gazpacho|salmorejo|tortilla (de )?patata|plato preparado|sandwich|ensaladilla|croqueta|lasana|canelon|pizza(?! congel)|empanadilla|masa (de )?(pizza|hojaldre|quebrada|empanada)|tofu|tempeh|seitan|sushi|pasta fresca|tortellini|ravioli/],
  ['lacteos', 'Lácteos, huevos y postres', '🥛', /yogur|kefir|natilla|flan|cuajada|petit|postre|griego|skyr|mantequilla|margarina|nata|huevo|leche fresca|batido|queso fresco|queso batido|arroz con leche|mousse|actimel|bifidus/],
  ['aceite', 'Aceite, salsas y especias', '🫒', /aceite|vinagre|sal\b|pimienta|especia|oregano|pimenton|comino|canela|curry|ketchup|mayonesa|mostaza|salsa(?! de tomate)|alioli|pesto|soja|caldo en pastilla|avecrem|sazonador/],
  ['pasta', 'Arroz, pasta y legumbres', '🍝', /arroz|pasta(?! fresca)|macarron|espagueti|spaghetti|fideo|tallarin|penne|helice|lazo|garbanzo|lenteja|alubia|judion|legumbre|quinoa|cuscus|harina|levadura|pure de patata/],
  ['conservas', 'Conservas, caldos y cremas', '🥫', /atun|bonito|sardinas? en|mejillones en|berberecho|anchoa|conserva|\blata\b|tomate (frito|triturado|natural)|salsa de tomate|caldo|crema de|sopa|maiz|aceituna|pepinillo|pimiento (asado|del piquillo)|esparragos en|melocoton en almibar/],
  ['desayuno', 'Desayuno: cereales, galletas y café', '🥣', /cereal|avena|muesli|copos|granola|galleta|cafe|capsula|cacao|cola cao|colacao|nesquik|\bte\b|infusion|manzanilla|poleo|leche(?! fresca)|bebida (de )?(avena|soja|almendra|arroz)|mermelada|miel|crema de cacao|nocilla|tortitas de arroz/],
  ['dulces', 'Dulces, aperitivos y frutos secos', '🍫', /chocolate|bombon|caramelo|chicle|gominola|turron|polvoron|patatas fritas|patatas chips|snack|aperitivo|frutos secos|almendra|nuez|nueces|cacahuete|pistacho|anacardo|pipas|palomitas|nachos|azucar|edulcorante/],
  ['bebidas', 'Agua, refrescos y zumos', '🥤', /agua|refresco|cola\b|coca cola|fanta|sprite|aquarius|isotonica|tonica|gaseosa|zumo|nectar|limonada|te frio/],
  ['bodega', 'Bodega', '🍷', /vino|cerveza|cava|sidra|vermut|licor|ginebra|whisky|\bron\b|tinto|rioja|ribera|sangria|tinto de verano/],
  ['bebe', 'Bebé', '🍼', /panal|toallitas|potito|papilla|tarrito|leche infantil|leche de continuacion|leche de crecimiento|biberon|chupete|crema del panal|bebe/],
  ['higiene', 'Higiene y perfumería', '🧴', /gel|champu|acondicionador|desodorante|pasta de dientes|dentifrico|cepillo|colutorio|crema|maquillaje|colonia|perfume|compresa|tampon|salvaslip|cuchilla|maquinilla|algodon|bastoncillo|papel higienico|panuelo|clinex|tirita|protector solar|jabon de manos/],
  ['limpieza', 'Limpieza y hogar', '🧽', /detergente|suavizante|lejia|friegasuelos|sal (para |de )?lavavajillas|pastillas (de |para )?lavavajillas|lavavajillas|abrillantador|quitagrasas|desatascador|lavadora|quitamanchas|fregasuelos|vinagre de limpieza|fregona|bayeta|estropajo|papel (de )?cocina|servilleta|bolsa (de )?basura|bolsas|limpiador|limpiacristales|ambientador|insecticida|pilas|bombilla|papel aluminio|papel film|papel horno|vela|cerillas|mechero/],
  ['mascotas', 'Mascotas', '🐾', /pienso|comida (de )?(perro|gato)|arena (de )?gato|snack (para )?(perro|gato)/],
  ['congelados', 'Congelados', '🧊', /congelad|ultracongel|helados? de [a-z]+|helado|hielo|polo |pizza congel|guisantes congel|verdura congel|croquetas congel|varitas|empanadillas congel|sorbete|lasana congel/],
  ['otros', 'Otros', '🛒', /$^/]
];
const PAS = Object.fromEntries(PASILLOS.map(p => [p[0], p]));
const compraOk = () => !(S.missing && S.missing.has('compra'));
const ordenPasillos = () => { const o = (typeof ajV === 'function' && ajV('compra_orden')) || null; const base = PASILLOS.map(p => p[0]); return Array.isArray(o) ? [...o.filter(k => PAS[k]), ...base.filter(k => !o.includes(k))] : base; };
const aprendido = () => (typeof ajV === 'function' && ajV('compra_aprendido')) || {};
const PRIORIDAD_PAS = ['congelados', 'bebe', 'prepa', 'conservas', 'lacteos', 'charcu', 'pescado', 'carne', 'horno', 'fruta', 'limpieza', 'higiene', 'mascotas', 'aceite', 'pasta', 'desayuno', 'dulces', 'bebidas', 'bodega'];
const PAS_G = Object.fromEntries(PRIORIDAD_PAS.map(k => [k, new RegExp(PAS[k][3].source, 'g')]));
/** Sección de un producto: la que aprendió la app o la que dicen sus palabras. */
function pasilloDe(nombre) {
  const n = dspNorm(nombre); if (!n) return 'otros';
  const ap = aprendido(); if (ap[n]) return ap[n];
  // Gana la palabra más larga (la más concreta): en «sal lavavajillas» pesa más «lavavajillas» que «sal»;
  // a igualdad, decide este orden («tomate frito» es conserva, «leche fresca» lácteos, «pizza congelada» congelados)
  const txt = ' ' + n + ' '; let mejor = null, largo = 0;
  for (const k of PRIORIDAD_PAS) {
    for (const m of txt.matchAll(PAS_G[k])) if (m[0].length > largo) { largo = m[0].length; mejor = k; }
  }
  if (mejor) return mejor;
  return 'otros';
}
/** «2 leche», «leche x2», «3 kg naranjas» → { nombre, cantidad } */
function leerEntrada(txt) {
  let t = String(txt || '').trim().replace(/\s+/g, ' '), cant = '';
  let m = t.match(/^(\d+(?:[.,]\d+)?\s*(?:kg|g|gr|l|litros?|ud|uds|unidades|paquetes?|botes?|latas?|docenas?)?)\s+(.+)$/i);
  if (m) { cant = m[1]; t = m[2]; }
  else if ((m = t.match(/^(.+?)\s*[x×]\s*(\d+)$/i))) { t = m[1]; cant = m[2]; }
  // «carton leche 3», «yogures 2 packs», «agua 6 botellas», «pan 2 uds»: el número del final también es la cantidad
  // («coca cola 2l» o «aceite 1 l» no: los litros del final son el formato del producto)
  else if ((m = t.match(/^(.*\D)\s+(\d{1,3}(?:[.,]\d+)?)\s*(kg|g|gr|ud|uds|unidades|paquetes?|packs?|botes?|latas?|botellas?|docenas?|cartones?|bolsas?)?$/i)) && m[1].trim().length > 1) { t = m[1].trim(); cant = m[3] ? `${m[2]} ${m[3]}` : m[2]; }
  t = t.charAt(0).toUpperCase() + t.slice(1);
  return { nombre: t, cantidad: cant || null };
}
const compraActivos = () => (S.compra || []).filter(x => !x.hecho);

/** Sugerencias: lo que se ha acabado en casa en las últimas semanas y no está en la lista. */
function sugerenciasCompra() {
  const enLista = new Set(compraActivos().map(x => dspNorm(x.nombre)));
  const enCasa = new Set(dspActivos().map(x => dspNorm(x.nombre)));
  const hace = addDiasDsp(todayISO(), -21), vistos = new Set(), out = [];
  for (const x of [...(S.despensa || [])].filter(x => x.estado === 'consumido' && (x.fecha_fin || '') >= hace).sort((a, b) => String(b.fecha_fin).localeCompare(String(a.fecha_fin)))) {
    const k = dspNorm(x.nombre); if (vistos.has(k) || enLista.has(k) || enCasa.has(k)) continue;
    vistos.add(k); out.push(x.nombre); if (out.length >= 10) break;
  }
  return out;
}
/** Historial de productos que se han comprado (para autocompletar). */
function historialCompra() {
  const c = {};
  for (const x of [...(S.compra || []), ...(S.despensa || [])]) { const n = String(x.nombre || '').trim(); if (n) c[n] = (c[n] || 0) + 1; }
  return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([n]) => n);
}

function filaCompra(x) {
  return `<div class="cp-it ${x.hecho ? 'ok' : ''}" data-id="${x.id}">
    <button class="cp-chk" data-action="cp-tog" data-id="${x.id}" aria-label="${x.hecho ? 'Quitar del carro' : 'Al carro'}">${x.hecho ? '✓' : ''}</button>
    <button class="cp-n" data-action="cp-edit" data-id="${x.id}"><b>${esc(x.nombre)}</b>${x.cantidad ? `<small>${esc(x.cantidad)}</small>` : ''}</button>
    ${(pr => pr ? `<span class="cp-pr ${pr.fuente}" title="${pr.fuente === 'ticket' ? 'Lo que pagasteis la última vez' : pr.fuente === 'manual' ? 'Precio puesto a mano' : 'Precio orientativo'}">${pr.fuente === 'ref' ? '≈' : ''}${fmtEUR(pr.total)}</span>` : '')(typeof precioLinea === 'function' ? precioLinea(x) : null)}
  </div>`;
}

Views.compra = () => {
  const el = $('#tab-compra'); if (!el) return;
  if (!compraOk()) { el.innerHTML = `<div class="section-head"><div><h2>Lista de la compra</h2></div></div><div class="banner amber">Para usar la lista de la compra, ejecuta entero <code>sql/esquema_completo.sql</code> en Supabase (bloque 18) y recarga.</div>`; return; }
  const act = compraActivos(), hechos = (S.compra || []).filter(x => x.hecho), orden = ordenPasillos();
  const grupos = orden.map(k => [k, act.filter(x => pasilloDe(x.nombre) === k).sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'))]).filter(([, l]) => l.length);
  const sug = sugerenciasCompra();
  const faltaMenu = typeof faltanParaMenu === 'function' ? faltanParaMenu().filter(n => !act.some(x => dspNorm(x.nombre) === dspNorm(n))) : [];
  el.innerHTML = `${tarjetaPrecioCompra(act, hechos)}<div class="section-head"><div><h2>Lista de la compra</h2><div class="sub">${act.length ? `${act.length} por comprar · ordenado por pasillos del Mercadona` : 'Ordenada por pasillos del Mercadona'}</div></div>
      <div class="btn-row"><button class="btn sm ghost" data-action="cp-orden">↕ Pasillos</button></div></div>
    <form class="cp-add" id="cp-form" autocomplete="off"><input id="cp-q" list="cp-hist" placeholder="Añadir: leche, 2 pechugas, pan…" enterkeyhint="done"><button class="btn primary" type="submit" aria-label="Añadir">＋</button>
      <datalist id="cp-hist">${historialCompra().slice(0, 150).map(n => `<option value="${esc(n)}">`).join('')}</datalist></form>
    <div id="cp-prev" class="small muted cp-prev"></div>
    ${sug.length ? `<div class="cp-sug"><span>Se ha acabado en casa:</span>${sug.map(n => `<button data-action="cp-sug" data-n="${esc(n)}">＋ ${esc(n)}</button>`).join('')}</div>` : ''}
    ${faltaMenu.length ? `<div class="cp-sug cp-sug-m"><span>Falta para el menú de la semana:</span>${faltaMenu.slice(0, 12).map(n => `<button data-action="cp-sug" data-n="${esc(n)}">＋ ${esc(n)}</button>`).join('')}<button class="cp-todo" data-action="cp-sug-todo">Añadir todo</button></div>` : ''}
    ${grupos.length ? grupos.map(([k, l]) => `<div class="card cp-g"><div class="cp-gh"><span>${PAS[k][2]}</span><b>${PAS[k][1]}</b><small>${l.length}</small></div>${l.map(filaCompra).join('')}</div>`).join('')
      : `<div class="card"><div class="empty">${hechos.length ? '✓ Todo en el carro.' : 'La lista está vacía. Escribe arriba lo que necesitas: se coloca solo en su pasillo.'}</div></div>`}
    ${hechos.length ? `<details class="card cp-hechos" ${S.cpHechos ? 'open' : ''}><summary><b>En el carro</b> <span class="muted">${hechos.length}</span></summary>${hechos.map(filaCompra).join('')}
      <div class="btn-row" style="margin-top:10px"><button class="btn sm" data-action="cp-vaciar">Quitar lo comprado de la lista</button></div></details>` : ''}`;
  const f = el.querySelector('#cp-form'), q = el.querySelector('#cp-q'), prev = el.querySelector('#cp-prev');
  q.addEventListener('input', () => { const e = leerEntrada(q.value); prev.textContent = e.nombre ? `→ ${PAS[pasilloDe(e.nombre)][2]} ${PAS[pasilloDe(e.nombre)][1]}` : ''; });
  f.addEventListener('submit', async e => { e.preventDefault(); const v = q.value.trim(); if (!v) return; q.value = ''; prev.textContent = ''; await anadirCompra(v.split(/\s*[,;]\s*|\n/)); setTimeout(() => { const q2 = $('#cp-q'); if (q2) q2.focus(); }, 30); });
  const det = el.querySelector('.cp-hechos'); if (det) det.addEventListener('toggle', () => { S.cpHechos = det.open; });
  vigilarCompra();
};

async function anadirCompra(lista) {
  const autor = typeof Auth !== 'undefined' && Auth.user ? Auth.user.email : null;
  const ya = new Set(compraActivos().map(x => dspNorm(x.nombre)));
  const rows = lista.map(leerEntrada).filter(e => e.nombre && !ya.has(dspNorm(e.nombre))).map(e => ({ nombre: e.nombre, cantidad: e.cantidad, seccion: pasilloDe(e.nombre), autor }));
  if (!rows.length) { toast('Ya está en la lista', 'ok'); return; }
  const r = await withSaving(null, async () => { await DB.insert('compra', rows); await reloadTable('compra'); });
  if (r !== FAIL) render();
}
/* Se recarga sola cada 20 s mientras está abierta, para ver lo que añade o marca la otra persona. */
let _cpTimer = null;
function vigilarCompra() {
  clearInterval(_cpTimer);
  _cpTimer = setInterval(async () => {
    if (S.tab !== 'compra') { clearInterval(_cpTimer); return; }
    if (document.hidden || document.activeElement && document.activeElement.id === 'cp-q' && document.activeElement.value) return;
    const antes = JSON.stringify(S.compra);
    try { await reloadTable('compra'); } catch (e) { return; }
    if (JSON.stringify(S.compra) !== antes && !document.querySelector('.modal')) render();
  }, 20000);
}

Object.assign(Actions, {
  'cp-tog': async el => { const x = (S.compra || []).find(c => c.id === el.dataset.id); if (!x) return;
    x.hecho = !x.hecho; render();   // al momento, sin esperar a la red
    try { await DB.update('compra', x.id, { hecho: x.hecho, hecho_en: x.hecho ? new Date().toISOString() : null }); } catch (e) { x.hecho = !x.hecho; render(); toast('No se ha podido guardar', 'err'); } },
  'cp-sug': el => anadirCompra([el.dataset.n]),
  'cp-sug-todo': () => anadirCompra(faltanParaMenu()),
  'cp-vaciar': async () => { const ids = (S.compra || []).filter(x => x.hecho).map(x => x.id);
    const r = await withSaving(null, async () => { for (const id of ids) await DB.remove('compra', id); await reloadTable('compra'); }, 'Lista limpia ✓'); if (r !== FAIL) render(); },
  'cp-edit': el => {
    const x = (S.compra || []).find(c => c.id === el.dataset.id); if (!x) return;
    const sec = pasilloDe(x.nombre);   // lo aprendido manda; si no, se recalcula (así las mejoras del clasificador llegan también a lo ya apuntado)
    const m = modal(`<h3>${esc(x.nombre)}</h3>
      <div class="form-grid"><div class="full"><label for="cpe-n">Producto</label><input id="cpe-n" value="${esc(x.nombre)}"></div>
        <div class="full"><label for="cpe-c">Cantidad</label><input id="cpe-c" value="${esc(x.cantidad || '')}" placeholder="2, 1 kg, 6 latas…"></div>
        <div class="full"><label for="cpe-p">Precio por unidad (€)</label><input id="cpe-p" inputmode="decimal" value="${precioAjustes()[dspNorm(x.nombre)] ?? ''}" placeholder="${(pl => pl ? `${pl.fuente === 'ticket' ? 'Último ticket' : 'Aprox.'}: ${String(pl.unidad).replace('.', ',')}` : 'Opcional')(precioLinea({ nombre: x.nombre }))}"><small class="muted">Vacío = se usa el de vuestros tickets o uno orientativo.</small></div>
        ${(() => { const M = memPrecios(), ks = Object.keys(M).filter(k => k !== '_cal').sort((a, b) => a.localeCompare(b, 'es')); if (!ks.length) return ''; const P = productoConocido(x.nombre), sel = P ? P.k : '-';
          return `<div class="full"><label for="cpe-a">Es este producto de vuestros tickets</label><select id="cpe-a"><option value="-" ${sel === '-' ? 'selected' : ''}>— Ninguno (precio orientativo)</option>${ks.map(k => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(nombreLegible(k))} · ${fmtEUR(M[k][0])}</option>`).join('')}</select><small class="muted">La app lo reconoce sola; cámbialo si se ha equivocado y lo recordará.</small></div>`; })()}
        <div class="full"><label>Pasillo</label><div class="cp-secs">${ordenPasillos().map(k => `<button type="button" class="${k === sec ? 'on' : ''}" data-s="${k}">${PAS[k][2]} ${PAS[k][1]}</button>`).join('')}</div></div></div>
      <div class="actions"><button class="btn danger ghost" id="cpe-del">Borrar</button><button class="btn primary" id="cpe-ok">Guardar</button></div>`);
    let elegido = sec;
    m.el.querySelector('.cp-secs').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; elegido = b.dataset.s; m.el.querySelectorAll('.cp-secs button').forEach(o => o.classList.toggle('on', o === b)); });
    m.el.querySelector('#cpe-del').addEventListener('click', async () => { const r = await withSaving(null, async () => { await DB.remove('compra', x.id); await reloadTable('compra'); }); if (r !== FAIL) { m.close(); render(); } });
    m.el.querySelector('#cpe-ok').addEventListener('click', async e => {
      const nombre = m.el.querySelector('#cpe-n').value.trim() || x.nombre, cantidad = m.el.querySelector('#cpe-c').value.trim() || null;
      const r = await withSaving(e.target, async () => {
        await DB.update('compra', x.id, { nombre, cantidad, seccion: elegido }); await reloadTable('compra');
        // Si lo mueves de pasillo, se aprende para la próxima vez
        if (elegido !== pasilloDe(nombre)) await ajGuardar('compra_aprendido', { ...aprendido(), [dspNorm(nombre)]: elegido });
        const pv = m.el.querySelector('#cpe-p').value.trim().replace(',', '.'), P = { ...precioAjustes() }, k = dspNorm(nombre), antes = P[k];
        if (pv && !isNaN(+pv)) P[k] = +pv; else delete P[k];
        if (P[k] !== antes) await ajGuardar('compra_precios', P);
        const sa = m.el.querySelector('#cpe-a');
        if (sa) { const Al = { ...((typeof ajV === 'function' && ajV('compra_alias')) || {}) }, prev = Al[k]; delete Al[k]; const auto = productoConocido(nombre, true), autoK = auto ? auto.k : '-';
          if (sa.value !== autoK) Al[k] = sa.value; if (Al[k] !== prev) await ajGuardar('compra_alias', Al); }
      });
      if (r !== FAIL) { m.close(); render(); }
    });
  },
  'cp-orden': () => {
    let o = ordenPasillos();
    const m = modal(`<h3>Orden de los pasillos</h3><p class="small muted">Ponlos en el orden en que recorres tu Mercadona. La lista se ordenará así.</p><div id="cpo-l" class="cpo-l"></div>
      <div class="actions"><button class="btn ghost" id="cpo-reset">Orden típico</button><button class="btn primary" id="cpo-ok">Guardar</button></div>`);
    const pinta = () => { m.el.querySelector('#cpo-l').innerHTML = o.map((k, i) => `<div class="cpo-it"><span>${PAS[k][2]} ${PAS[k][1]}</span><button data-i="${i}" data-d="-1" ${i ? '' : 'disabled'} aria-label="Subir">↑</button><button data-i="${i}" data-d="1" ${i < o.length - 1 ? '' : 'disabled'} aria-label="Bajar">↓</button></div>`).join(''); };
    m.el.querySelector('#cpo-l').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; const i = +b.dataset.i, j = i + +b.dataset.d; [o[i], o[j]] = [o[j], o[i]]; pinta(); });
    m.el.querySelector('#cpo-reset').addEventListener('click', () => { o = PASILLOS.map(p => p[0]); pinta(); });
    m.el.querySelector('#cpo-ok').addEventListener('click', async e => { const r = await withSaving(e.target, () => ajGuardar('compra_orden', o), 'Orden guardado ✓'); if (r !== FAIL) { m.close(); render(); } });
    pinta();
  }
});

/* ---------- Precio estimado de la lista ----------
   Orden de preferencia para cada artículo:
   1. Lo que pagasteis la última vez (tickets escaneados en Alimentación).
   2. El precio que pongas tú a mano al editar el artículo (ajuste compra_precios).
   3. Una tabla orientativa de precios típicos de supermercado (aprox., para hacerse una idea). */
const PRECIO_REF = [
  [/leche/, 0.95, 'litro'], [/yogur/, 1.8, 'pack'], [/queso fresco|burgos/, 1.6], [/queso/, 2.6], [/mantequilla/, 2.2], [/nata/, 1.1], [/huevo/, 2.6, 'docena'],
  [/pan (?:de )?molde|molde/, 1.3], [/barra|baguette|\bpan\b/, 0.6], [/tostada|biscote/, 1.4], [/galleta/, 1.3], [/cereal/, 1.9], [/avena/, 1.2], [/magdalena|bolleria|croissant/, 1.8],
  [/cafe/, 3.6], [/cola ?cao|cacao/, 3.2], [/infusion|te\b/, 1.3], [/azucar/, 1.1], [/harina/, 0.8], [/sal\b/, 0.4], [/aceite (?:de )?oliva|aceite/, 6.5, 'litro'], [/vinagre/, 0.8],
  [/arroz/, 1.4, 'kg'], [/macarron|espagueti|pasta|fideo|tallarin/, 1.0], [/lenteja|garbanzo|alubia/, 1.3], [/tomate frito|tomate triturado/, 0.9], [/atun/, 3.2], [/sardina|caballa|conserva/, 1.6],
  [/pechuga|pollo/, 5.5], [/pavo/, 2.2], [/carne picada|picada/, 4.5], [/lomo/, 5.5], [/ternera|filete/, 7.5], [/hamburguesa/, 3.5], [/salchicha/, 1.8], [/jamon york|york|pavo loncha/, 1.9],
  [/jamon/, 3.2], [/chorizo|salchichon|fuet|embutido/, 2.2], [/merluza/, 5.5], [/salmon/, 7.5], [/bacalao/, 6], [/gamba|langostino/, 6.5], [/pescado/, 5.5],
  [/platano|banana/, 1.9, 'kg'], [/manzana/, 2.2, 'kg'], [/naranja/, 1.8, 'kg'], [/mandarina/, 2.2, 'kg'], [/pera/, 2.3, 'kg'], [/kiwi/, 3.2, 'kg'], [/fresa/, 2.8], [/uva/, 2.8, 'kg'], [/fruta/, 2.2, 'kg'],
  [/patata/, 1.6, 'kg'], [/cebolla/, 1.4, 'kg'], [/ajo/, 0.9], [/tomate/, 2.3, 'kg'], [/lechuga|ensalada/, 1.1], [/zanahoria/, 1.0, 'kg'], [/pimiento/, 2.6, 'kg'], [/calabacin/, 1.8, 'kg'],
  [/berenjena/, 2.0, 'kg'], [/brocoli/, 1.6], [/espinaca/, 1.5], [/champi/, 1.6], [/pepino/, 1.4, 'kg'], [/aguacate/, 2.6], [/limon/, 1.9, 'kg'], [/verdura/, 1.8],
  [/agua/, 0.6, 'botella'], [/zumo/, 1.4], [/refresco|coca|fanta/, 1.2], [/cerveza/, 0.5, 'lata'], [/vino/, 3],
  [/papel higienico|higienico/, 3.8], [/rollo|papel (?:de )?cocina|servilleta/, 2.2], [/detergente/, 6], [/suavizante/, 2.5], [/lavavajillas|fairy/, 2.2], [/lejia/, 1.0], [/friegasuelos|limpiador/, 1.6],
  [/gel|champu/, 1.8], [/pasta (?:de )?dientes|dentifrico/, 1.6], [/desodorante/, 1.8], [/panal|toallita/, 4.5], [/bolsa (?:de )?basura|basura/, 1.5], [/pizza/, 2.6], [/congelad/, 2.5], [/helado/, 2.8],
  [/papel (?:de )?aluminio|aluminio|papel film|film/, 1.8], [/papel (?:de )?horno|papel vegetal/, 1.5], [/estropajo|bayeta|fregona/, 1.5], [/sal (?:para |de )?lavavajillas|abrillantador/, 1.4], [/pastillas? lavavajillas/, 4.5],
  [/ambientador/, 2], [/pila/, 3.5], [/bombilla/, 2.5], [/mascarilla|tirita/, 2], [/compresa|tampon|salvaslip/, 2], [/cuchilla|maquinilla/, 3.5], [/algodon|bastoncillo/, 1.2], [/crema/, 3], [/colonia|perfume/, 5],
  [/mayonesa/, 1.4], [/ketchup|mostaza/, 1.3], [/salsa/, 1.5], [/especia|oregano|pimenton|pimienta|comino|canela|curry/, 1.1], [/caldo/, 1.3], [/aceituna/, 1.2], [/maiz/, 0.9], [/pepinillo/, 1.3],
  [/mermelada/, 1.6], [/miel/, 3.2], [/nocilla|crema (?:de )?cacao/, 2.6], [/tortita/, 1.2], [/patatas fritas|patatas chips|snack|nachos/, 1.3], [/frutos secos|almendra|nuez|nueces|cacahuete|pistacho|anacardo/, 2.8], [/pipas/, 1.1], [/palomitas/, 1.2],
  [/chocolate/, 1.6], [/turron|polvoron/, 3], [/chicle|caramelo|gominola/, 1.2], [/edulcorante/, 1.8], [/levadura/, 0.9], [/pan rallado/, 0.8], [/quinoa|cuscus/, 1.8], [/pure/, 1.4],
  [/natilla|flan|cuajada|postre|mousse/, 1.4], [/kefir|skyr|actimel|bifidus/, 2.4, 'pack'], [/margarina/, 1.6], [/bebida (?:de )?(avena|soja|almendra|arroz)/, 1.3],
  [/bacon|beicon|panceta/, 2], [/pechuga (?:de )?pavo|pavo/, 2.2], [/morcilla|sobrasada|mortadela|chopped|fiambre/, 1.6], [/costilla|chuleta|cerdo|secreto|presa|pluma|magro/, 5], [/conejo|cordero/, 7], [/alitas|muslo|contramuslo/, 3.8],
  [/calamar|sepia|pulpo|mejillon|almeja|boqueron|dorada|lubina|caballa|trucha|rape|emperador|lenguado|pescadilla/, 6], [/surimi|gulas/, 2.2], [/ahumado/, 3.5],
  [/hummus|guacamole|gazpacho|salmorejo/, 2.2], [/ensaladilla|croqueta|lasana|canelon|empanadilla/, 3], [/masa (?:de )?(pizza|hojaldre|empanada|quebrada)|masa/, 1.3], [/tofu|seitan|tempeh/, 2], [/tortilla/, 2.8], [/sandwich/, 2.2],
  [/pasta fresca|tortellini|ravioli/, 2.5], [/sushi/, 5], [/guisante|varitas|empanadillas/, 2], [/hielo/, 1],
  [/tonica|gaseosa|aquarius|isotonica|nestea|te frio/, 1.2], [/nectar|limonada/, 1.3], [/cava|sidra|vermut|sangria|tinto (?:de )?verano/, 3.5], [/ginebra|whisky|ron|licor/, 12],
  [/potito|tarrito|papilla/, 1.3], [/leche (?:de )?(continuacion|crecimiento|infantil)/, 12], [/biberon|chupete/, 6], [/pienso|comida (?:de )?(perro|gato)|arena/, 6],
  [/seta|puerro|apio|repollo|col|coliflor|alcachofa|esparrago|remolacha|boniato/, 2.2], [/perejil|cilantro|hierbabuena|albahaca/, 0.9], [/jengibre/, 0.8], [/melocoton|nectarina|ciruela|pina|melon|sandia|mango|granada|caqui|higo|cereza|frambuesa|arandano|lima/, 2.8],
  [/judia|judias verdes/, 3], [/canonigo|rucula|brotes|cogollo|iceberg/, 1.3]
];
/* Marcas de fabricante: suelen costar bastante más que la marca blanca de la tabla */
const MARCAS = /\b(danone|activia|actimel|oikos|danacol|alpro|nestle|la lechera|pascual|puleva|central lechera|kaiku|asturiana|president|philadelphia|babybel|coca cola|cocacola|pepsi|fanta|schweppes|aquarius|nestea|kellogg|special k|cola cao|colacao|nesquik|nocilla|nutella|bimbo|oreo|chips ahoy|lays|ruffles|pringles|doritos|campofrio|elpozo|el pozo|navidul|calvo|isabel|gallo|barilla|hellmann|heinz|fairy|finish|ariel|dixan|skip|ausonia|evax|dodot|colgate|sensodyne|nivea|dove|pantene|h&s|gillette|estrella galicia|mahou|cruzcampo|alhambra|heineken|san miguel|font vella|lanjaron|bezoya|don simon|granini|marcilla|nescafe|dolce gusto|nespresso|tassimo|lindt|milka|kinder|ferrero)\b/;
/** Entrada de la tabla orientativa que mejor encaja: gana la coincidencia más larga («sal lavavajillas» no es «sal») */
function refPrecio(nombre) {
  const n = ' ' + dspNorm(nombre) + ' '; let mejor = null, largo = 0;
  for (const r of PRECIO_REF) { const m = n.match(r[0]); if (m && m[0].length > largo) { largo = m[0].length; mejor = r; } }
  return mejor;
}
const precioAjustes = () => (typeof ajV === 'function' && ajV('compra_precios')) || {};
const tokCompra = s => dspNorm(s).replace(/[^a-z0-9ñ ]/g, ' ').split(' ').filter(w => w.length > 2 && !['con', 'sin', 'para', 'del', 'las', 'los', 'una', 'uno'].includes(w)).map(w => w.replace(/(es|s)$/, ''));
/* Memoria de precios (ajuste «precios_ticket»): { nombre normalizado: [precio unidad, precio kg|null, fecha, veces] }.
   Se alimenta sola con cada ticket que escaneáis; solo guarda números, nunca la foto. Unos pocos KB. */
const memPrecios = () => (typeof ajV === 'function' && ajV('precios_ticket')) || {};
async function aprenderPreciosTicket(lineas, fecha) {
  const M = { ...memPrecios() }; let n = 0;
  for (const l of lineas) {
    const p = num(l.precio), c = num(l.cantidad) || 1; if (!(p > 0) || !l.nombre) continue;
    const kg = l.peso ? parseFloat(String(l.peso).replace(',', '.')) : null;
    const k = dspNorm(l.nombre), prev = M[k];
    M[k] = [round2(p / c), kg > 0 ? round2(p / kg) : (prev ? prev[1] : null), fecha || todayISO(), (prev ? prev[3] : 0) + 1]; n++;
  }
  if (!n) return;
  // Tope de 800 productos: se olvidan los que hace más tiempo que no se compran
  const E = Object.entries(M); if (E.length > 800) { E.sort((a, b) => String(b[1][2]).localeCompare(String(a[1][2]))); for (const [k] of E.slice(800)) delete M[k]; }
  M._cal = calibrarReferencia(M);
  await ajGuardar('precios_ticket', M);
}
/** Cuánto se desvía la tabla orientativa de vuestros precios reales (mediana): corrige los artículos que aún no tienen ticket */
function calibrarReferencia(M) {
  const r = Object.entries(M).filter(([k]) => k !== '_cal').map(([k, v]) => { const ref = refPrecio(k); return ref && !ref[2] ? v[0] / ref[1] : null; }).filter(x => x && x > .3 && x < 3).sort((a, b) => a - b);
  return r.length >= 5 ? Math.round(r[r.length >> 1] * 100) / 100 : 1;
}
const coincideCp = (q, t) => q.every(w => t.some(x => x.startsWith(w) || w.startsWith(x)));
/** Último precio por unidad pagado por algo con ese nombre (memoria de tickets y, si no, la despensa) */
/* ---------- Reconocer un producto aunque se escriba distinto ----------
   «yogures danone», «yogur danone natural» y «YOG.DANONE NAT 4X125» son lo mismo:
   plurales, abreviaturas de ticket, tildes, faltas de una letra y palabras de relleno no importan. */
const ABREV_CP = { q: 'queso', yog: 'yogur', sem: 'semidesnatada', semi: 'semidesnatada', desn: 'desnatada', ent: 'entera', nat: 'natural', rall: 'rallado', choc: 'chocolate', pech: 'pechuga',
  coc: 'cocido', hac: '', bdv: '', deliplus: '', hacendado: '', papel: '', bote: '', bolsa: '', paquete: '', pack: '', bandeja: '', malla: '', brik: '', botella: '', lata: '', tarro: '', unidad: '', unidades: '' };
const SINON_CP = { yogourt: 'yogur', yogurt: 'yogur', yoghurt: 'yogur', iogur: 'yogur', rollo: 'cocina', servilleta: 'cocina', refresco: 'cola', patatilla: 'patata frita', chuche: 'gominola', huevo: 'huevo', pollo: 'pollo', pechuguita: 'pechuga', platano: 'platano', banana: 'platano', jitomate: 'tomate', judia: 'judia', alubia: 'alubia', papa: 'patata', zumo: 'zumo', jugo: 'zumo' };
const RELLENO_CP = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'para', 'en', 'y', 'al', 'a', 'un', 'una', 'uno', 'x', 'g', 'gr', 'kg', 'ml', 'l', 'cl', 'ud', 'uds']);
function singularCp(w) {
  if (w.length > 4 && /(r|n|l|d)es$/.test(w)) return w.slice(0, -2);     // yogures, limones, panes, caracoles
  if (w.length > 4 && /ces$/.test(w)) return w.slice(0, -3) + 'z';       // nueces → nuez
  if (w.length > 3 && /s$/.test(w) && !/(is|us)$/.test(w)) return w.slice(0, -1);
  return w;
}
function tokensCp(s) {
  const out = [];
  for (let w of dspNorm(s).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/)) {
    if (!w || RELLENO_CP.has(w) || /^\d/.test(w)) continue;
    if (w in ABREV_CP) { if (ABREV_CP[w]) out.push(...ABREV_CP[w].split(' ')); continue; }
    w = singularCp(w); if (SINON_CP[w]) w = SINON_CP[w];
    out.push(...w.split(' '));
  }
  return [...new Set(out)];
}
/** Distancia de edición pequeña (para faltas de una letra) */
function casiIgual(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
  let i = 0, j = 0, err = 0;
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++err > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } }
  return err + (a.length - i) + (b.length - j) <= 1;
}
const tokIgual = (q, t) => q === t || (q.length >= 3 && t.length >= 3 && (t.startsWith(q) || q.startsWith(t))) || casiIgual(q, t);
/** Parecido entre lo que escribes y un producto conocido: 0 a 1 */
function parecidoCp(qT, kT) {
  if (!qT.length || !kT.length) return 0;
  const esMarca = w => MARCAS.test(' ' + w + ' ');
  let peso = 0, ok = 0, fuerte = false;
  for (const q of qT) { const w = esMarca(q) ? .6 : q.length >= 4 ? 1.2 : 1; peso += w; if (kT.some(t => tokIgual(q, t))) { ok += w; if (!esMarca(q) && q.length >= 4) fuerte = true; } }
  if (!fuerte) return 0;   // tiene que coincidir al menos una palabra «de verdad» (no solo la marca)
  const extra = kT.filter(t => !qT.some(q => tokIgual(q, t))).length;
  return ok / peso - Math.min(.25, extra * .04);   // palabras de más en el producto restan un poco
}
/** Producto conocido (de los tickets) que mejor encaja con lo que has escrito, o null */
function productoConocido(nombre, sinAlias) {
  const M = memPrecios(), alias = sinAlias ? null : ((typeof ajV === 'function' && ajV('compra_alias')) || {})[dspNorm(nombre)];
  if (alias === '-') return null;                       // «no lo asocies a nada»
  if (alias && M[alias]) return { k: alias, v: M[alias], s: 1, manual: true };
  if (M[dspNorm(nombre)]) return { k: dspNorm(nombre), v: M[dspNorm(nombre)], s: 1 };
  const qT = tokensCp(nombre); let mejor = null;
  for (const [k, v] of Object.entries(M)) { if (k === '_cal') continue;
    const sc = parecidoCp(qT, tokensCp(k));
    if (sc >= .6 && (!mejor || sc > mejor.s + .001 || (Math.abs(sc - mejor.s) <= .001 && String(v[2]) > String(mejor.v[2])))) mejor = { k, v, s: sc };
  }
  return mejor;
}
/** Último precio pagado por algo que encaja con ese nombre (memoria de tickets y, si no, la despensa) */
function precioTicket(nombre) {
  const P = productoConocido(nombre);
  if (P) return { p: P.v[0], kg: P.v[1], fuente: 'ticket', fecha: P.v[2], prod: P.k };
  const qT = tokensCp(nombre); let mejor = null;
  for (const x of S.despensa || []) { if (x.precio == null || !(num(x.precio) > 0)) continue;
    const sc = Math.max(parecidoCp(qT, tokensCp(x.nombre || '')), parecidoCp(qT, tokensCp(x.original || '')));
    if (sc >= .6 && (!mejor || sc > mejor.s || (sc === mejor.s && String(x.fecha_compra || x.created_at) > String(mejor.x.fecha_compra || mejor.x.created_at)))) mejor = { x, s: sc };
  }
  return mejor ? { p: round2(precioUnidad(mejor.x)), fuente: 'ticket', fecha: mejor.x.fecha_compra || null, prod: mejor.x.nombre } : null;
}
/** Precio estimado de una línea de la lista: { total, unidad, fuente } o null */
function precioLinea(it) {
  if (!it.cantidad && /\s\d{1,3}$/.test(String(it.nombre || '').trim())) it = { ...it, ...leerEntrada(it.nombre) };   // filas antiguas: «carton leche 3»
  const man = precioAjustes()[dspNorm(it.nombre)];   // precio a mano: solo para ese nombre exacto
  const base = man != null ? { p: num(man), fuente: 'manual' } : precioTicket(it.nombre) || (() => { const r = refPrecio(it.nombre); return r ? { p: round2(r[1] * ((memPrecios()._cal) || 1) * (MARCAS.test(' ' + dspNorm(it.nombre) + ' ') ? 1.5 : 1)), fuente: 'ref', ud: r[2] } : null; })();
  if (!base) return null;
  const c = String(it.cantidad || '').trim().toLowerCase().replace(',', '.');
  let mult = 1, m;
  if ((m = c.match(/^(\d+(?:\.\d+)?)\s*(kg|kilo|kilos|g|gr|gramos)$/))) { const kgs = /^g/.test(m[2]) ? +m[1] / 1000 : +m[1]; if (base.kg) return { total: round2(base.kg * kgs), unidad: base.kg, fuente: base.fuente }; mult = kgs; }
  else if ((m = c.match(/^(\d+(?:\.\d+)?)/))) mult = +m[1];
  return { total: round2(base.p * Math.max(mult, 0)), unidad: base.p, fuente: base.fuente };
}
function tarjetaPrecioCompra(act, hechos) {
  const L = act.map(x => [x, precioLinea(x)]), H = hechos.map(x => [x, precioLinea(x)]);
  if (!L.length && !H.length) return '';
  const tot = round2(sum(L.filter(l => l[1]), l => l[1].total)), carro = round2(sum(H.filter(l => l[1]), l => l[1].total));
  const con = L.filter(l => l[1]).length, tick = L.filter(l => l[1] && l[1].fuente === 'ticket').length;
  return `<div class="cp-precio"><div class="cpp-i">🧾</div><div class="cpp-t"><small>Precio estimado</small><b>≈ ${fmtEUR(tot)}</b>
    <span>${con} de ${L.length} con precio${tick ? ` · ${tick} de vuestros tickets` : ''}${L.length - con ? ` · ${L.length - con} sin precio` : ''}</span></div>
    ${H.length ? `<div class="cpp-c"><small>En el carro</small><b>${fmtEUR(carro)}</b></div>` : ''}</div>`;
}
