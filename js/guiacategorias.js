/* =====================================================================
   Guía de categorías: árbol detallado + buscador «¿Dónde meto este gasto?»
   - GUIA_CAT: categorías principales y subcategorías con qué incluye cada una
     y palabras clave para el buscador.
   - «Completar mis categorías» crea SOLO las que falten (nunca borra, mueve
     ni renombra las vuestras); se emparejan por nombre o alias.
   ===================================================================== */

/* [nombre, qué incluye, palabras clave] */
const GUIA_CAT = {
  gasto: [
    { n: 'Vivienda', a: ['casa', 'hogar y vivienda'], subs: [
      ['Hipoteca', 'Cuota mensual de la hipoteca (la app separa intereses y capital).', 'préstamo hipotecario cuota unicaja'],
      ['Comunidad', 'Cuota de la comunidad de propietarios y derramas.', 'administrador derrama vecinos'],
      ['IBI y tasas municipales', 'IBI, basuras, vado y otras tasas del ayuntamiento por la vivienda.', 'ibi basura vado ayuntamiento contribución'],
      ['Seguro de hogar', 'Seguro de la vivienda (continente y contenido).', 'seguro casa mapfre hogar'],
      ['Reparaciones y mantenimiento', 'Fontanero, electricista, pintura, cerrajero, pequeñas reparaciones.', 'fontanero electricista pintor reparación avería ferretería leroy'],
      ['Reformas', 'Obras y mejoras importantes de la vivienda.', 'obra reforma albañil cocina baño'],
      ['Limpieza y empleada del hogar', 'Servicio de limpieza o empleada del hogar.', 'limpieza asistenta'],
    ] },
    { n: 'Suministros', a: ['facturas', 'servicios'], subs: [
      ['Luz', 'Factura de electricidad.', 'iberdrola endesa electricidad luz naturgy'],
      ['Agua', 'Factura del agua.', 'emasagra aguas agua'],
      ['Gas', 'Gas natural o bombona.', 'gas butano bombona'],
      ['Internet y TV', 'Fibra, router, TV de pago del operador.', 'fibra movistar vodafone orange digi internet'],
      ['Móviles', 'Líneas móviles.', 'móvil teléfono tarifa línea'],
    ] },
    { n: 'Alimentación', a: ['comida', 'alimentacion'], subs: [
      ['Supermercado', 'Compra de comida y bebida para casa, aunque el ticket lleve algo de droguería.', 'mercadona carrefour lidl dia aldi supermercado compra'],
      ['Mercado y tiendas', 'Frutería, carnicería, panadería, pescadería.', 'frutería carnicería panadería pescadería mercado'],
      ['Comida a domicilio', 'Glovo, Just Eat, Uber Eats, pedidos a domicilio.', 'glovo just eat uber eats domicilio pizza pedido'],
    ] },
    { n: 'Transporte', a: ['coche', 'vehículos', 'vehiculos', 'transportes'], subs: [
      ['Combustible', 'Gasolina, diésel o recarga eléctrica.', 'gasolina gasoil diesel repsol cepsa galp gasolinera carga'],
      ['Mantenimiento y taller', 'Revisiones, ruedas, reparaciones del coche.', 'taller revisión neumáticos ruedas aceite norauto midas'],
      ['Seguro del coche', 'Seguro de los vehículos.', 'seguro coche mutua'],
      ['ITV e impuesto de circulación', 'ITV e IVTM (impuesto de circulación).', 'itv ivtm impuesto circulación'],
      ['Parking y peajes', 'Aparcamiento, ORA, peajes, multas de aparcamiento no.', 'parking ora aparcamiento peaje autopista'],
      ['Transporte público y taxi', 'Bus, metro, tren, taxi, VTC.', 'bus metro renfe tren taxi cabify uber'],
      ['Autocaravana', 'Todo lo de la autocaravana salvo la cuota del préstamo: camping, áreas, vaciado, taller, seguro.', 'autocaravana camping área vaciado'],
    ] },
    { n: 'Hijos', a: ['bebé', 'bebe', 'niños', 'niños y bebé'], subs: [
      ['Guardería y colegio', 'Guardería, colegio, comedor, matrícula.', 'guardería escuela colegio comedor matrícula'],
      ['Pañales e higiene bebé', 'Pañales, toallitas, cremas, leche de fórmula.', 'pañales toallitas dodot leche fórmula biberón'],
      ['Ropa y calzado infantil', 'Ropa y zapatos de los niños.', 'ropa niño zapatos bebé'],
      ['Juguetes y material', 'Juguetes, libros, carrito, cuna, material escolar.', 'juguete libro carrito cuna material escolar'],
      ['Actividades y extraescolares', 'Natación, música, campamentos.', 'natación extraescolar campamento'],
      ['Salud infantil', 'Pediatra privado, farmacia y vacunas de los niños.', 'pediatra vacuna farmacia bebé niño medicina infantil'],
    ] },
    { n: 'Salud', a: ['salud y seguros', 'médicos'], subs: [
      ['Farmacia', 'Medicamentos y parafarmacia de los adultos.', 'farmacia medicamento parafarmacia'],
      ['Médicos y dentista', 'Consultas privadas, dentista, fisio, psicólogo.', 'dentista médico consulta fisio fisioterapeuta psicólogo clínica'],
      ['Óptica', 'Gafas, lentillas, revisión de la vista.', 'gafas lentillas óptica'],
      ['Seguro de salud', 'Seguro médico privado.', 'sanitas adeslas asisa dkv seguro médico'],
      ['Seguro de vida', 'Seguros de vida y accidentes.', 'seguro vida unisegur'],
      ['Gimnasio y deporte', 'Cuota de gimnasio, material y carreras.', 'gimnasio altafit deporte zapatillas running carrera inscripción decathlon'],
    ] },
    { n: 'Ropa y cuidado personal', a: ['ropa', 'cuidado personal'], subs: [
      ['Ropa y calzado', 'Ropa y zapatos de los adultos.', 'zara primark ropa zapatos calzado'],
      ['Peluquería y estética', 'Peluquería, barbería, estética.', 'peluquería barbería estética uñas'],
      ['Cosmética e higiene', 'Cremas, perfumes, higiene personal comprada aparte.', 'perfume crema cosmética druni primor'],
    ] },
    { n: 'Ocio', a: ['ocio y restaurantes', 'restaurantes', 'ocio y tiempo libre'], subs: [
      ['Restaurantes y bares', 'Comer o tomar algo fuera en el día a día (en viaje, a Viajes).', 'restaurante bar cafetería café tapas cervezas'],
      ['Planes y espectáculos', 'Cine, conciertos, museos, parques, eventos.', 'cine concierto museo entradas parque teatro'],
      ['Hobbies', 'Material para aficiones.', 'hobby afición'],
      ['Libros y juegos', 'Libros, videojuegos, juegos de mesa de adultos.', 'libro videojuego juego'],
    ] },
    { n: 'Viajes', a: ['vacaciones'], subs: [
      ['Alojamiento', 'Hotel, apartamento, camping de viaje.', 'hotel booking airbnb apartamento alojamiento'],
      ['Transporte de viaje', 'Vuelos, trenes y alquiler de coche del viaje.', 'vuelo ryanair vueling iberia avión alquiler coche'],
      ['Comidas y actividades en viaje', 'Todo lo que se gasta en destino.', 'excursión actividad viaje'],
    ] },
    { n: 'Compras y hogar', a: ['compras', 'hogar'], subs: [
      ['Electrodomésticos y tecnología', 'Electrodomésticos, móviles, ordenadores, accesorios.', 'lavadora frigorífico móvil ordenador tablet mediamarkt apple tecnología electrodoméstico'],
      ['Muebles y decoración', 'Muebles, textil del hogar, decoración.', 'ikea mueble sofá decoración cortinas'],
      ['Menaje y droguería', 'Utensilios de cocina, productos de limpieza comprados aparte.', 'menaje droguería limpieza detergente'],
      ['Compras online varias', 'Amazon y similares cuando no encaja en otra categoría (si sabes qué es, ve a su categoría).', 'amazon aliexpress shein compra online'],
    ] },
    { n: 'Suscripciones', a: ['suscripciones y apps'], subs: [
      ['Streaming', 'Netflix, HBO, Disney+, Spotify, DAZN…', 'netflix hbo max disney spotify prime video dazn'],
      ['Apps y nube', 'iCloud, Google One, apps, software, IA.', 'icloud google one app software claude chatgpt'],
      ['Prensa y otras cuotas', 'Periódicos, revistas, asociaciones.', 'periódico revista suscripción'],
    ] },
    { n: 'Regalos y celebraciones', a: ['regalos'], subs: [
      ['Regalos', 'Regalos para otras personas.', 'regalo cumpleaños navidad reyes'],
      ['Celebraciones', 'Bodas, bautizos, comuniones, cenas de empresa.', 'boda bautizo comunión celebración'],
      ['Donativos', 'ONG, iglesia, donaciones.', 'donativo ong donación'],
    ] },
    { n: 'Educación y formación', a: ['formación', 'educación'], subs: [
      ['Cursos y formación', 'Cursos, idiomas, oposiciones, certificaciones de adultos.', 'curso idiomas academia formación'],
      ['Libros y material de estudio', 'Material de estudio de adultos.', 'libro estudio'],
    ] },
    { n: 'Impuestos y finanzas', a: ['impuestos', 'bancos', 'finanzas'], subs: [
      ['IRPF y Hacienda', 'Pago de la Renta u otros impuestos.', 'hacienda irpf renta aeat impuesto'],
      ['Comisiones bancarias', 'Comisiones de cuentas y tarjetas.', 'comisión mantenimiento tarjeta banco'],
      ['Multas', 'Multas de tráfico y sanciones.', 'multa dgt sanción'],
      ['Gestoría y trámites', 'Gestoría, notaría, tasas de trámites.', 'gestoría notaría trámite tasa'],
    ] },
    { n: 'Deudas', a: ['préstamos', 'prestamos', 'deudas y préstamos'], subs: [
      ['Préstamo autocaravana', 'Cuota mensual del préstamo de la autocaravana.', 'préstamo autocaravana cuota'],
      ['Otros préstamos', 'Cuotas de otros préstamos o financiaciones.', 'préstamo financiación cuota aplazado'],
    ] },
    { n: 'Mascotas', a: [], subs: [
      ['Comida y accesorios', 'Pienso, arena, juguetes.', 'pienso mascota perro gato tiendanimal'],
      ['Veterinario', 'Veterinario, vacunas, seguro de mascota.', 'veterinario vacuna mascota'],
    ] },
    { n: 'Imprevistos y otros', a: ['otros', 'varios', 'otros gastos'], subs: [
      ['Imprevistos', 'Gastos inesperados que no encajan en ninguna otra.', 'imprevisto'],
      ['Efectivo sin justificar', 'Retiradas de cajero que no sabes en qué se gastaron.', 'cajero efectivo retirada'],
    ] },
  ],
  ingreso: [
    { n: 'Salarios', a: ['nómina', 'nomina', 'sueldo'], subs: [
      ['Nómina', 'Sueldo mensual.', 'nómina sueldo salario'],
      ['Pagas extra', 'Pagas extraordinarias.', 'paga extra extraordinaria'],
      ['Complementos y dietas', 'Dietas, gratificaciones, horas extra, comisiones de servicio.', 'dietas gratificación productividad comisión servicio'],
    ] },
    { n: 'Ayudas y prestaciones', a: ['ayudas', 'prestaciones'], subs: [
      ['Prestación por nacimiento', 'Prestación de la Seguridad Social por nacimiento y cuidado.', 'seguridad social nacimiento maternidad paternidad'],
      ['Ayudas familiares', 'Deducción por maternidad, cheque bebé, becas.', 'ayuda beca deducción maternidad'],
    ] },
    { n: 'Rentas e inversiones', a: ['intereses', 'rentas'], subs: [
      ['Intereses de cuentas', 'Intereses de cuentas remuneradas y depósitos.', 'intereses cuenta remunerada depósito myinvestor trade republic'],
      ['Dividendos', 'Dividendos de acciones o fondos.', 'dividendo'],
      ['Alquileres', 'Rentas de alquiler.', 'alquiler inquilino renta'],
    ] },
    { n: 'Devoluciones', a: ['reembolsos'], subs: [
      ['Devolución de Hacienda', 'Renta a devolver.', 'hacienda devolución renta aeat'],
      ['Otras devoluciones', 'Reembolsos que no son de una compra concreta (las devoluciones de compras van en la categoría del gasto).', 'reembolso devolución'],
    ] },
    { n: 'Otros ingresos', a: ['otros'], subs: [
      ['Ventas de segunda mano', 'Wallapop, Vinted, venta de cosas.', 'wallapop vinted venta segunda mano'],
      ['Regalos recibidos', 'Dinero recibido como regalo.', 'regalo bizum regalo'],
      ['Premios', 'Lotería, sorteos.', 'lotería premio sorteo'],
    ] },
  ],
};

/** Reglas para no dudar nunca. */
const REGLAS_CAT = [
  'Clasifica por <b>para qué es</b>, no por la tienda: unas pilas de Amazon van a Menaje; un libro, a Libros.',
  'Un <b>seguro</b> va con lo que asegura: el del coche a Transporte, el de la casa a Vivienda, el de vida o salud a Salud.',
  'Comer fuera en el día a día es <b>Ocio › Restaurantes</b>; si es durante un viaje, <b>Viajes</b>.',
  'Todo lo del <b>bebé o los niños</b> va a Hijos (también su farmacia y su ropa).',
  'Un ticket mixto del súper va entero a <b>Supermercado</b>; no merece la pena dividirlo.',
  'La <b>cuota de un préstamo</b> va a su categoría de Deudas o Vivienda › Hipoteca: la app separa intereses (gasto) y capital (ahorro).',
  'Una <b>devolución</b> de una compra se apunta en la misma categoría que el gasto, en positivo: así se descuenta.',
  'Pasar dinero entre vuestras cuentas (Anualidades, inversión, efectivo) es <b>Transferencia</b>, no gasto.',
  'Si dudas entre dos, elige la que usarías para <b>decidir recortar</b>: la que te dirá algo útil al revisar el mes.',
];

const normCat = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Busca en la guía: devuelve [{tipo, root, sub, desc, puntos}] ordenado por relevancia. */
function buscarGuiaCat(q) {
  const t = normCat(q); if (t.length < 2) return [];
  const palabras = t.split(' ').filter(w => w.length >= 2), out = [];
  for (const tipo of ['gasto', 'ingreso']) for (const r of GUIA_CAT[tipo]) for (const [sub, desc, kw] of r.subs) {
    const hay = normCat(`${sub} ${kw}`), hayD = normCat(desc), hayR = normCat(r.n);
    let p = 0;
    for (const w of palabras) { if (hay.split(' ').some(x => x.startsWith(w))) p += 3; else if (hay.includes(w)) p += 2; else if (hayD.includes(w)) p += 1; else if (hayR.includes(w)) p += 1; }
    if (p > 0) out.push({ tipo, root: r.n, sub, desc, puntos: p });
  }
  return out.sort((a, b) => b.puntos - a.puntos).slice(0, 6);
}

/** Categoría de la app que corresponde a una raíz de la guía (por nombre o alias). */
function catRaizGuia(tipo, r) {
  const nombres = [r.n, ...(r.a || [])].map(normCat);
  return S.categorias.find(c => c.tipo === tipo && !c.parent_id && nombres.includes(normCat(c.nombre)));
}
const subGuia = (raiz, nombre) => raiz ? childrenOf(raiz.id).find(c => normCat(c.nombre) === normCat(nombre)) : null;
/** ¿Existe ya una subcategoría con este nombre en cualquier sitio? (p. ej. «Hipoteca» la tenéis dentro de Vivienda). */
const subEnCualquierRaiz = (tipo, nombre) => S.categorias.find(c => c.tipo === tipo && c.parent_id && normCat(c.nombre) === normCat(nombre));

/** Lo que falta para tener el árbol completo. */
function faltanCategorias() {
  const nuevasRaices = [], nuevasSubs = [];
  for (const tipo of ['gasto', 'ingreso']) for (const r of GUIA_CAT[tipo]) {
    const raiz = catRaizGuia(tipo, r);
    if (!raiz) nuevasRaices.push({ tipo, r });
    for (const [sub] of r.subs) if (!subGuia(raiz, sub) && !subEnCualquierRaiz(tipo, sub)) nuevasSubs.push({ tipo, r, sub, raiz });
  }
  return { nuevasRaices, nuevasSubs };
}

function renderGuiaCatCard() {
  const f = faltanCategorias(), n = f.nuevasRaices.length + f.nuevasSubs.length;
  return `<div class="card gc-card"><div class="card-head"><div><h3>🧭 ¿Dónde meto este gasto?</h3><div class="small muted">Escribe qué es o dónde lo compraste</div></div>
    <button class="btn sm ghost" data-action="guia-cat">Ver guía completa</button></div>
    <input type="search" id="gc-q" class="gc-q" placeholder="p. ej. farmacia, ITV, Glovo, regalo, pañales…" autocomplete="off">
    <div id="gc-res" class="gc-res"></div>
    ${n ? `<div class="gc-falta"><span>Os faltan <b>${n}</b> categorías del árbol recomendado.</span><button class="btn sm primary" data-action="guia-completar">Completar mis categorías</button></div>` : '<div class="small muted" style="margin-top:8px">✓ Tenéis todas las categorías del árbol recomendado.</div>'}</div>`;
}
function pintarResultadosGuia(q, el) {
  const rs = buscarGuiaCat(q);
  el.innerHTML = !q || normCat(q).length < 2 ? '' : rs.length ? rs.map(x => {
    const raiz = catRaizGuia(x.tipo, GUIA_CAT[x.tipo].find(r => r.n === x.root)), sub = subGuia(raiz, x.sub) || subEnCualquierRaiz(x.tipo, x.sub);
    const donde = sub ? `${esc(catById(sub.parent_id)?.nombre || x.root)} › ${esc(sub.nombre)}` : `${esc(x.root)} › ${esc(x.sub)}`;
    return `<div class="gc-hit"><div><b>${donde}</b>${x.tipo === 'ingreso' ? ' <span class="badge green">ingreso</span>' : ''}${sub ? '' : ' <span class="badge" title="Aún no existe en vuestras categorías">falta</span>'}</div><div class="small muted">${esc(x.desc)}</div></div>`;
  }).join('') : '<div class="small muted">No lo encuentro. Mira las reglas de la guía completa o usa «Imprevistos y otros».</div>';
}
document.addEventListener('input', e => { if (e.target && e.target.id === 'gc-q') pintarResultadosGuia(e.target.value, document.getElementById('gc-res')); });

Object.assign(Actions, {
  'guia-cat': () => {
    const col = tipo => GUIA_CAT[tipo].map(r => `<details class="gc-grp"><summary><b>${esc(r.n)}</b><span class="small muted">${r.subs.length}</span></summary>
      ${r.subs.map(([s, d]) => `<div class="gc-sub"><b>${esc(s)}</b><span>${esc(d)}</span></div>`).join('')}</details>`).join('');
    const m = modal(`<h3>Guía de categorías</h3><div class="small muted" style="margin-bottom:10px">Qué va en cada sitio, para no dudar nunca.</div>
      <div class="gc-reglas"><b>Reglas de oro</b><ol>${REGLAS_CAT.map(r => `<li>${r}</li>`).join('')}</ol></div>
      <h4>Gastos</h4>${col('gasto')}<h4>Ingresos</h4>${col('ingreso')}`);
    m.el.classList.add('modal-wide');
  },
  'guia-completar': async () => {
    const f = faltanCategorias();
    const lista = [...f.nuevasRaices.map(x => `<li><b>${esc(x.r.n)}</b> <span class="small muted">(${x.tipo}, nueva principal)</span></li>`),
      ...Object.entries(f.nuevasSubs.reduce((g, x) => ((g[x.r.n] = g[x.r.n] || []).push(x.sub), g), {})).map(([r, ss]) => `<li>${esc(r)} › ${ss.map(esc).join(', ')}</li>`)].join('');
    if (!(await confirmDlg(`Se crearán estas categorías (las vuestras no se tocan: ni se borran, ni se mueven, ni se renombran):<ul class="gc-lista">${lista}</ul>`, 'Crear categorías', false))) return;
    try {
      let orden = Math.max(0, ...S.categorias.map(c => num(c.orden))) + 1;
      if (f.nuevasRaices.length) {
        const rows = await DB.insert('categorias', f.nuevasRaices.map(x => ({ nombre: x.r.n, tipo: x.tipo, parent_id: null, presupuesto_mensual: 0, orden: orden++ })));
        S.categorias.push(...rows);
      }
      const subs = faltanCategorias().nuevasSubs.filter(x => x.raiz || catRaizGuia(x.tipo, x.r));
      if (subs.length) {
        const rows = await DB.insert('categorias', subs.map(x => ({ nombre: x.sub, tipo: x.tipo, parent_id: (x.raiz || catRaizGuia(x.tipo, x.r)).id, presupuesto_mensual: 0, orden: orden++ })));
        S.categorias.push(...rows);
      }
      colorearCategorias(); toast(`Categorías creadas ✓ (${f.nuevasRaices.length + subs.length})`, 'ok', 5000); render();
    } catch (e) { toast('No se pudieron crear: ' + (e.message || e), 'err', 7000); }
  },
});
