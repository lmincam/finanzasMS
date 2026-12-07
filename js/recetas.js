'use strict';
/* =====================================================================
   ALIMENTACIÓN · RECETAS CON LO QUE HAY EN CASA (gratis, sin IA)
   ---------------------------------------------------------------------
   Un recetario de cocina casera española. Cada receta lista sus
   ingredientes principales (y opcionales); se cruzan con lo que hay en
   frigorífico, congelador y despensa. Salen primero las que se pueden
   hacer ya y aprovechan lo que caduca antes; después, las que solo
   necesitan una cosa más.
   Se da por hecho que en casa hay aceite, sal, pimienta, especias,
   vinagre, azúcar y agua.
   Depende de: despensa.js (dspActivos, estadoCaducidad, estimarProducto, dspNorm)
   ===================================================================== */

/* Ingredientes: [etiqueta, regex sobre el nombre normalizado (minúsculas, sin tildes)] */
const ING = {
  huevo: ['Huevos', /huevo/],
  patata: ['Patatas', /patata(?! (frita|chip))/],
  cebolla: ['Cebolla', /cebolla/],
  ajo: ['Ajo', /\bajos?\b/],
  pollo: ['Pollo', /pollo|pechuga(?! (de )?pavo)|contramuslo|muslo|alitas|jamoncito/],
  pavo: ['Pavo', /pavo/],
  picada: ['Carne picada', /picada|hamburguesa|burger/],
  cerdo: ['Lomo o cerdo', /lomo|cerdo|chuleta|secreto|presa|solomillo|magro|costilla/],
  ternera: ['Ternera', /ternera|añojo|anojo|vacuno|aguja|morcillo|carne (para )?guisar/],
  jamon: ['Jamón', /jamon(?! cocido)|serrano|taquitos/],
  cocido: ['Jamón cocido o pavo', /jamon cocido|york|pechuga (de )?pavo|pavo (braseado|cocido)|fiambre/],
  bacon: ['Bacon', /bacon|beicon|panceta/],
  chorizo: ['Chorizo', /chorizo/],
  blanco: ['Pescado blanco', /merluza|bacalao|dorada|lubina|lenguado|rape|abadejo|panga|gallo|pescadilla/],
  merluza: ['Merluza', /merluza|pescadilla/],
  bacalao: ['Bacalao', /bacalao/],
  salmon: ['Salmón', /salmon(?! ahumado)/],
  gamba: ['Gambas o langostinos', /gamba|langostino/],
  atun: ['Atún', /atun|bonito/],
  arroz: ['Arroz', /arroz(?! con leche)/],
  pasta: ['Pasta', /pasta|macarron|espagueti|spaghetti|tallarin|penne|tiburon|hélice|helice|fusilli|lazo|plumas/],
  fideo: ['Fideos', /fideo/],
  lenteja: ['Lentejas', /lenteja/],
  garbanzo: ['Garbanzos', /garbanzo/],
  alubia: ['Alubias', /alubia|judion|frijol/],
  tfrito: ['Tomate frito o triturado', /tomate (frito|triturado|natural)|salsa de tomate/],
  tomate: ['Tomate', /tomate(?! (frito|triturado|natural))/],
  lechuga: ['Lechuga o ensalada', /lechuga|ensalada|cogollo|canonigo|rucula|brotes|mezclum|iceberg|escarola/],
  pepino: ['Pepino', /pepino/],
  pimiento: ['Pimiento', /pimiento/],
  calabacin: ['Calabacín', /calabacin/],
  berenjena: ['Berenjena', /berenjena/],
  calabaza: ['Calabaza', /calabaza/],
  zanahoria: ['Zanahoria', /zanahoria/],
  puerro: ['Puerro', /puerro/],
  brocoli: ['Brócoli', /brocoli/],
  judia: ['Judías verdes', /judias? verdes?/],
  espinaca: ['Espinacas', /espinaca/],
  champi: ['Champiñones o setas', /champi|seta/],
  esparrago: ['Espárragos', /esparrago/],
  guisante: ['Guisantes', /guisante/],
  maiz: ['Maíz', /maiz/],
  queso: ['Queso', /queso|mozzarella|^q /],
  nata: ['Nata', /nata/],
  leche: ['Leche', /leche(?! (infantil|de continuacion|de crecimiento))|bebida (de )?(avena|soja|almendra)/],
  yogur: ['Yogur', /yogur|kefir|skyr/],
  pan: ['Pan', /\bpan\b|baguette|barra|chapata|hogaza|mollete/],
  molde: ['Pan de molde', /pan (de )?molde|bimbo/],
  tortillatrigo: ['Tortillas de trigo', /tortillas? de trigo|wrap|fajita/],
  masapizza: ['Masa de pizza', /masa (de )?pizza/],
  croqueta: ['Croquetas', /croqueta/],
  limon: ['Limón', /limon/],
  platano: ['Plátano', /platano|banana/],
  fruta: ['Fruta', /fresa|platano|banana|manzana|pera|kiwi|arandano|frambuesa|melocoton|mango|naranja|mandarina|uva|pina|melon|sandia/],
  avena: ['Avena o cereales', /avena|cereal|muesli|granola/],
  caldo: ['Caldo', /caldo/],
  verdura: ['Verdura (calabacín, pimiento, zanahoria, brócoli…)', /calabacin|pimiento|zanahoria|brocoli|judias? verdes?|berenjena|champi|seta|guisante|esparrago|coliflor|puerro/]
};
const O = k => ({ k, opt: true });   // ingrediente opcional

/* [emoji, nombre, minutos, ingredientes (clave o O(clave)), pasos] */
const RECETAS = [
  ['🍳', 'Tortilla de patatas', 35, ['huevo', 'patata', O('cebolla')], ['Pela y corta las patatas (y la cebolla) en láminas finas.', 'Fríelas a fuego medio en abundante aceite hasta que estén tiernas; escúrrelas.', 'Mézclalas con los huevos batidos y sal.', 'Cuaja en la sartén 3-4 min por cada lado, dándole la vuelta con un plato.']],
  ['🍄', 'Revuelto de champiñones', 10, ['huevo', 'champi', O('ajo'), O('jamon')], ['Saltea los champiñones laminados con un poco de ajo.', 'Añade el jamón si tienes.', 'Echa los huevos batidos y remueve a fuego suave hasta que cuajen jugosos.']],
  ['🌿', 'Revuelto de espárragos', 10, ['huevo', 'esparrago', O('ajo')], ['Trocea los espárragos y saltéalos 5 min.', 'Añade los huevos batidos con sal y remueve hasta que cuajen.']],
  ['🍳', 'Huevos rotos con jamón', 25, ['huevo', 'patata', O('jamon'), O('chorizo')], ['Fríe las patatas en bastones o rodajas.', 'Fríe los huevos dejando la yema líquida.', 'Pon los huevos sobre las patatas, añade el jamón o el chorizo y rómpelos.']],
  ['🍅', 'Huevos a la flamenca', 25, ['huevo', 'tfrito', O('guisante'), O('chorizo'), O('jamon')], ['Calienta el tomate en una cazuela de barro o sartén con los guisantes.', 'Añade el chorizo o el jamón en trocitos.', 'Casca los huevos encima, tapa y cocina hasta que cuaje la clara.']],
  ['🧄', 'Pollo al ajillo', 30, ['pollo', 'ajo', O('limon')], ['Trocea el pollo, salpimienta y dóralo bien en aceite.', 'Añade los ajos laminados cuando el pollo esté casi hecho.', 'Un chorrito de vino o limón y 5 min más tapado.']],
  ['🍗', 'Pollo al horno con patatas', 50, ['pollo', 'patata', O('cebolla'), O('limon'), O('pimiento')], ['Pon en la bandeja las patatas y la cebolla en rodajas con aceite y sal.', 'Encima el pollo salpimentado con especias y limón.', 'Hornea a 200 °C unos 45 min, dándole la vuelta a mitad.']],
  ['🥗', 'Pollo a la plancha con ensalada', 15, ['pollo', 'lechuga', O('tomate'), O('maiz')], ['Haz la pechuga a la plancha con sal y especias.', 'Prepara la ensalada con lo que tengas y aliña.', 'Sirve el pollo en tiras sobre la ensalada.']],
  ['🌯', 'Fajitas de pollo', 25, ['pollo', 'pimiento', 'tortillatrigo', O('cebolla'), O('queso')], ['Corta el pollo, el pimiento y la cebolla en tiras.', 'Saltéalo todo a fuego fuerte con especias (comino, pimentón).', 'Calienta las tortillas, rellénalas y enróllalas.']],
  ['🥢', 'Salteado de pollo con verduras', 20, ['pollo', 'verdura', O('arroz'), O('ajo')], ['Corta el pollo y las verduras en trozos pequeños.', 'Saltea primero el pollo y reserva; luego la verdura a fuego fuerte.', 'Junta todo con un chorrito de soja. Con arroz blanco, plato completo.']],
  ['🍚', 'Arroz con pollo', 40, ['arroz', 'pollo', O('pimiento'), O('guisante'), O('tomate'), O('ajo')], ['Dora el pollo troceado en una cazuela y añade el pimiento y el ajo.', 'Rehoga el arroz, añade el doble de agua o caldo caliente y sal.', 'Cuece 18 min, añade los guisantes al final y deja reposar.']],
  ['🍳', 'Arroz a la cubana', 25, ['arroz', 'huevo', 'tfrito', O('platano')], ['Cuece el arroz blanco con un ajo y sal.', 'Calienta el tomate frito.', 'Sirve con un huevo frito (y plátano frito si tienes).']],
  ['🥘', 'Arroz con verduras', 35, ['arroz', 'verdura', O('tomate'), O('cebolla'), O('ajo')], ['Sofríe la cebolla, el ajo y la verdura troceada.', 'Añade el tomate, luego el arroz y rehógalo.', 'Cubre con el doble de agua o caldo caliente y cuece 18 min.']],
  ['🍮', 'Arroz con leche', 50, ['arroz', 'leche', O('limon')], ['Cuece el arroz en la leche con canela y piel de limón a fuego muy suave, removiendo.', 'A los 40 min añade azúcar y cuece 5 min más.', 'Deja enfriar y espolvorea canela.']],
  ['🍝', 'Macarrones con tomate', 20, ['pasta', 'tfrito', O('picada'), O('chorizo'), O('queso'), O('atun')], ['Cuece la pasta en agua con sal.', 'Mientras, haz la carne o el chorizo y añade el tomate.', 'Mezcla con la pasta y, si quieres, gratina con queso.']],
  ['🍝', 'Espaguetis carbonara', 20, ['pasta', 'bacon', 'huevo', O('queso'), O('nata')], ['Cuece la pasta.', 'Dora el bacon en la sartén.', 'Fuera del fuego, mezcla la pasta con el bacon, las yemas batidas con queso y un poco del agua de cocer.']],
  ['🥗', 'Ensalada de pasta', 20, ['pasta', 'atun', O('tomate'), O('maiz'), O('huevo'), O('cocido')], ['Cuece la pasta y enfríala con agua fría.', 'Mezcla con el atún y lo que tengas (tomate, maíz, huevo cocido…).', 'Aliña con aceite, vinagre y sal.']],
  ['🍜', 'Sopa de fideos', 20, ['fideo', O('caldo'), O('pollo'), O('huevo')], ['Calienta el caldo (o cuece el pollo con verdura 30 min para hacerlo).', 'Echa los fideos y cuece 5-6 min.', 'Puedes añadir huevo duro picado.']],
  ['🫘', 'Lentejas con verduras', 40, ['lenteja', 'zanahoria', O('cebolla'), O('pimiento'), O('chorizo'), O('patata')], ['Sofríe la cebolla, el pimiento y la zanahoria.', 'Añade las lentejas, la patata y el chorizo; cubre de agua.', 'Cuece 30-40 min (si son de bote, 10 min).']],
  ['🥬', 'Garbanzos con espinacas', 20, ['garbanzo', 'espinaca', O('ajo'), O('huevo')], ['Sofríe ajo, añade las espinacas y deja que se reduzcan.', 'Añade los garbanzos cocidos con pimentón y comino.', 'Un poco de agua y 10 min. Con huevo duro, plato completo.']],
  ['🫘', 'Potaje de alubias', 45, ['alubia', O('chorizo'), O('patata'), O('zanahoria'), O('cebolla')], ['Sofríe la cebolla y la zanahoria.', 'Añade las alubias, el chorizo y la patata; cubre de agua.', 'Cuece hasta que esté todo tierno (con alubias de bote, 15 min).']],
  ['🐟', 'Merluza en salsa verde', 25, ['merluza', O('ajo'), O('guisante'), O('esparrago')], ['Dora ajo picado, añade una cucharadita de harina y un vaso de agua o caldo.', 'Pon la merluza y mueve la cazuela para que espese la salsa.', 'Añade perejil y los guisantes; 6-8 min.']],
  ['🐟', 'Pescado a la plancha con patatas', 25, ['blanco', 'patata', O('limon')], ['Cuece o asa las patatas.', 'Haz el pescado a la plancha con sal.', 'Aliña con aceite, ajo y perejil o limón.']],
  ['🍅', 'Bacalao con tomate', 30, ['bacalao', 'tfrito', O('pimiento'), O('cebolla')], ['Sofríe la cebolla y el pimiento y añade el tomate.', 'Pon el bacalao encima y cocina tapado 10 min.']],
  ['🍣', 'Salmón al horno con verduras', 25, ['salmon', 'verdura', O('limon'), O('patata')], ['Pon la verdura troceada en la bandeja con aceite y sal; hornea 10 min a 200 °C.', 'Añade el salmón con limón y hornea 12 min más.']],
  ['🦐', 'Gambas al ajillo', 10, ['gamba', 'ajo'], ['Calienta aceite con ajo laminado y guindilla.', 'Añade las gambas peladas y saltea 2-3 min.']],
  ['🥫', 'Atún con tomate', 15, ['atun', 'tfrito', O('cebolla'), O('pimiento')], ['Sofríe la cebolla y el pimiento.', 'Añade el tomate y, al final, el atún.', 'Con arroz blanco o pasta.']],
  ['🧆', 'Albóndigas en salsa', 40, ['picada', 'tfrito', O('huevo'), O('cebolla'), O('pan')], ['Mezcla la carne con huevo, ajo, perejil y pan mojado; forma bolitas y enharínalas.', 'Fríelas o dóralas al horno.', 'Cuécelas 15 min en el tomate con cebolla pochada.']],
  ['🍔', 'Hamburguesas caseras', 20, ['picada', O('pan'), O('lechuga'), O('tomate'), O('queso'), O('cebolla')], ['Forma las hamburguesas con la carne y sal.', 'Hazlas a la plancha 3-4 min por lado; el queso encima al final.', 'Monta con lo que tengas.']],
  ['🍆', 'Berenjenas rellenas', 50, ['berenjena', 'picada', 'tfrito', O('queso'), O('cebolla')], ['Parte las berenjenas, vacíalas y ásalas 15 min.', 'Haz un sofrito con la carne, la cebolla, la pulpa y el tomate.', 'Rellena, pon queso y gratina 10 min.']],
  ['🥒', 'Calabacín relleno', 40, ['calabacin', 'picada', O('tfrito'), O('queso')], ['Vacía los calabacines y ásalos 10 min.', 'Mezcla la carne hecha con la pulpa y el tomate.', 'Rellena, pon queso y gratina.']],
  ['🥩', 'Lomo con pimientos', 20, ['cerdo', 'pimiento', O('ajo'), O('patata')], ['Fríe los pimientos a fuego lento.', 'Haz los filetes a la plancha con sal y ajo.', 'Sirve juntos.']],
  ['🍲', 'Ternera guisada con patatas', 90, ['ternera', 'patata', O('zanahoria'), O('cebolla'), O('guisante')], ['Dora la carne en trozos y reserva.', 'Sofríe la cebolla y la zanahoria, vuelve la carne, añade agua o vino y cuece 1 h.', 'Añade la patata y los guisantes y 20 min más.']],
  ['🫑', 'Pisto con huevo', 40, ['calabacin', 'pimiento', 'tomate', O('cebolla'), O('berenjena'), O('huevo')], ['Pocha la cebolla y el pimiento a fuego lento.', 'Añade el calabacín y la berenjena en daditos y, al final, el tomate.', 'Cocina 25 min. Con un huevo frito encima.']],
  ['🥣', 'Crema de calabacín', 30, ['calabacin', O('patata'), O('puerro'), O('cebolla'), O('queso')], ['Rehoga la cebolla o el puerro y añade el calabacín y la patata.', 'Cubre de agua y cuece 20 min.', 'Tritura con un quesito o un chorrito de aceite.']],
  ['🎃', 'Crema de calabaza', 35, ['calabaza', O('zanahoria'), O('cebolla'), O('patata'), O('nata')], ['Rehoga la cebolla, añade la calabaza y la zanahoria.', 'Cubre de agua y cuece 25 min.', 'Tritura y ajusta de sal.']],
  ['👶', 'Puré de verduras', 30, ['patata', 'zanahoria', 'verdura', O('pollo'), O('puerro')], ['Pela y trocea las verduras (y el pollo si quieres).', 'Cuécelas en agua 25 min.', 'Tritura con un poco del caldo y un chorrito de aceite. Sin sal para el bebé.']],
  ['🫛', 'Judías verdes con patata', 25, ['judia', 'patata', O('jamon'), O('ajo')], ['Cuece las judías y la patata en agua con sal 20 min.', 'Escurre y saltea con ajo y jamón.']],
  ['🥦', 'Brócoli salteado con ajo', 15, ['brocoli', O('ajo'), O('jamon')], ['Cuece el brócoli 4 min y escúrrelo.', 'Saltéalo con ajo laminado (y jamón) 3 min.']],
  ['🥗', 'Ensalada mixta', 10, ['lechuga', 'tomate', O('atun'), O('huevo'), O('cebolla'), O('maiz')], ['Lava y corta la lechuga y el tomate.', 'Añade lo demás que tengas.', 'Aliña con aceite, vinagre y sal.']],
  ['🍅', 'Gazpacho', 15, ['tomate', 'pepino', 'pimiento', O('ajo'), O('pan'), O('cebolla')], ['Tritura los tomates con el pepino, el pimiento y el ajo.', 'Añade aceite, vinagre, sal y un poco de pan si quieres.', 'Cuela y enfría.']],
  ['🥪', 'Sándwich mixto', 10, ['molde', 'cocido', 'queso'], ['Monta el sándwich con jamón cocido y queso.', 'Tuéstalo en la sartén con un poco de mantequilla, 2 min por lado.']],
  ['🌮', 'Quesadillas', 15, ['tortillatrigo', 'queso', O('pollo'), O('cocido'), O('pimiento')], ['Pon queso y relleno sobre media tortilla y dóblala.', 'Dórala en la sartén 2 min por lado.']],
  ['🍞', 'Tostadas con tomate', 5, ['pan', 'tomate', O('jamon'), O('ajo')], ['Tuesta el pan.', 'Ralla el tomate, ponlo encima con aceite y sal (y jamón).']],
  ['🍕', 'Pizza casera', 25, ['masapizza', 'tfrito', 'queso', O('cocido'), O('champi'), O('atun'), O('pimiento')], ['Extiende la masa y pon el tomate.', 'Añade el queso y lo que tengas por encima.', 'Hornea a 220 °C unos 12-15 min.']],
  ['🥗', 'Croquetas con ensalada', 15, ['croqueta', 'lechuga', O('tomate')], ['Fríe u hornea las croquetas.', 'Acompaña con ensalada.']],
  ['🥣', 'Yogur con fruta y avena', 5, ['yogur', 'fruta', O('avena')], ['Pon el yogur en un bol.', 'Añade la fruta troceada y la avena o los cereales.']],
  ['🥤', 'Batido de plátano', 5, ['leche', 'platano', O('yogur'), O('avena')], ['Tritura el plátano con la leche (y yogur o avena).', 'Sírvelo frío.']]
];

/* ---------- Cruce con lo que hay en casa ---------- */
const PESO_URG = { caducado: 1, hoy: 6, pronto: 5, semana: 2, luego: 0.5, sin: 0.3 };
function recetasPosibles() {
  const A = dspActivos().map(x => ({ x, n: ' ' + dspNorm(x.nombre + ' ' + (x.original || '')) + ' ', e: estadoCaducidad(x) }));
  const buscar = k => A.filter(o => ING[k][1].test(o.n)).sort((a, b) => String(a.x.caduca || '9999').localeCompare(String(b.x.caduca || '9999')))[0] || null;
  return RECETAS.map(([emo, nombre, min, ings, pasos]) => {
    const usa = [], falta = [], opc = [];
    for (const i of ings) {
      const k = typeof i === 'string' ? i : i.k, opt = typeof i !== 'string', o = buscar(k);
      if (o) (opt ? opc : usa).push({ k, o }); else if (!opt) falta.push(k);
    }
    const todos = [...usa, ...opc];
    const urg = todos.reduce((s, u) => s + (PESO_URG[u.o.e.k] || 0), 0);
    return { emo, nombre, min, pasos, usa, opc, falta, urg, nPri: usa.length + falta.length };
  });
}

function tarjetaReceta(r, i) {
  const chip = u => { const k = u.o.e.k, cong = u.o.x.ubicacion === 'congelador';
    return `<span class="rc-ing ${['hoy', 'pronto', 'caducado'].includes(k) ? 'urg' : ''}" title="${esc(u.o.x.nombre)}">${estimarProducto(u.o.x.nombre).emoji} ${esc(ING[u.k][0])}${cong ? ' <i>❄️ descongelar</i>' : ''}${['hoy', 'pronto'].includes(k) ? ` <i>${esc(u.o.e.txt.replace('Caduca ', ''))}</i>` : ''}</span>`; };
  const abierta = S.recAbierta === r.nombre;
  return `<div class="card rc ${abierta ? 'open' : ''}">
    <button class="rc-h" data-action="rc-abrir" data-n="${esc(r.nombre)}"><span class="rc-emo">${r.emo}</span><span class="rc-t"><b>${esc(r.nombre)}</b><small>⏱ ${r.min} min${r.urg >= 5 ? ' · aprovecha lo que caduca' : ''}</small></span><span class="iv-pd-ch" aria-hidden="true">${abierta ? '⌃' : '›'}</span></button>
    <div class="rc-ings">${[...r.usa, ...r.opc].map(chip).join('')}${r.falta.map(k => `<span class="rc-ing falta">Falta: ${esc(ING[k][0])}</span>`).join('')}</div>
    ${abierta ? `<ol class="rc-pasos">${r.pasos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
  </div>`;
}

Views.recetas = () => {
  const el = $('#tab-recetas'); if (!el) return;
  if (!despensaOk()) { el.innerHTML = '<div class="banner amber">Primero hay que activar el frigorífico (bloque 17 del SQL).</div>'; return; }
  const F = S.recF || (S.recF = 'todas');
  let R = recetasPosibles();
  if (F === 'rapidas') R = R.filter(r => r.min <= 20);
  const orden = (a, b) => b.urg - a.urg || a.min - b.min;
  const ya = R.filter(r => !r.falta.length).sort(orden);
  const casi = R.filter(r => r.falta.length === 1 && r.nPri >= 2).sort(orden);
  const urg = dspActivos().filter(x => ['hoy', 'pronto'].includes(estadoCaducidad(x).k));
  const chip = (k, l) => `<button class="${F === k ? 'active' : ''}" data-action="rc-filtro" data-v="${k}">${l}</button>`;
  el.innerHTML = `<div class="section-head"><div><h2>🍳 Recetas</h2><div class="sub">Con lo que tenéis en frigorífico, congelador y despensa</div></div></div>
    ${urg.length ? `<div class="card dsp-urg"><div class="card-head"><h3>⏰ Aprovecha primero</h3></div><div class="dsp-urg-l">${urg.map(x => `<span>${estimarProducto(x.nombre).emoji} ${esc(x.nombre)} <small>${estadoCaducidad(x).txt.replace('Caduca ', '')}</small></span>`).join('')}</div>
      <div class="small muted" style="margin-top:8px">Las recetas que los usan salen primero.</div></div>` : ''}
    <div class="per-chips dsp-chips" style="margin-bottom:12px">${chip('todas', 'Todas')}${chip('rapidas', '⚡ Rápidas (20 min o menos)')}</div>
    ${ya.length ? `<h3 class="rc-sec">Puedes hacerlas ya <span>${ya.length}</span></h3>${ya.map(tarjetaReceta).join('')}` : ''}
    ${casi.length ? `<h3 class="rc-sec">Te falta solo una cosa <span>${casi.length}</span></h3>${casi.slice(0, 12).map(tarjetaReceta).join('')}` : ''}
    ${!ya.length && !casi.length ? `<div class="card"><div class="empty">${dspActivos().length ? 'Con lo que hay ahora no sale ninguna receta del recetario.' : 'Aún no hay nada en casa apuntado. Haz una foto al ticket de la compra y aquí saldrán ideas.'}</div></div>` : ''}
    <p class="small muted">Recetario de cocina casera. Se da por hecho que tenéis aceite, sal, especias, vinagre y azúcar. Si algo está en el congelador, sácalo con tiempo.</p>`;
};

Object.assign(Actions, {
  'rc-abrir': el => { S.recAbierta = S.recAbierta === el.dataset.n ? null : el.dataset.n; render(); },
  'rc-filtro': el => { S.recF = el.dataset.v; render(); },
  // «¿Qué cocino con esto?» ya no usa la IA: lleva al recetario
  'dsp-recetas': () => Actions.tab({ dataset: { tab: 'recetas' } })
});
