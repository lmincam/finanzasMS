# Historial de versiones

## 6.29.1 — 2026-12-11
- Wrapped: solo cuentan los viajes ya terminados (antes contaba una ruta en cuanto llegaba su día de salida, y por eso salió el 11/12 antes del viaje). En el hub aparece del 28 de diciembre al 31 de enero; en Autocaravana › Histórico siguen todos los años con viajes hechos.
- Wrapped: el mapa usaba un fondo de CARTO que ahora pide clave y mostraba «API key required»; pasa a OpenStreetMap oscurecido. Las pantallas sin datos (noches a 0, viaje más largo sin paradas) ya no salen vacías.

## 6.29.0 — 2026-12-11
- Exportar para Claude: nuevo botón «Exportar base de datos completa». Lee todas las tablas de Supabase (movimientos, cuentas, categorías y reglas, inversiones con posiciones, valoraciones y precios, inmuebles, deudas y amortizaciones, vehículos y taller, seguros, metas, previsiones, patrimonio mensual y trimestral, pertenencias, banco, ajustes de finanzas, alimentación y autocaravana) y las guarda en un único JSON con una guía para Claude de qué es cada tabla y cómo se relacionan, más el informe resumido como contexto. Sin IBAN, matrículas, bastidor, pólizas, direcciones, claves ni historial de cambios. El informe en Markdown pasa a llamarse «Informe resumido».

## 6.28.4 — 2026-12-09
- Arreglado el error en rojo de Autocaravana › Rutas («gasoilViaje is not defined»): al cambiar el cálculo del gasoil se borraron por error dos funciones (gasoil de cada viaje y numeración de paradas sin contar casa).

## 6.28.3 — 2026-12-09
- Gasoil sin consultar servidores del Ministerio: fuera la tarea de GitHub y la consulta desde el móvil. Cada viaje usa una estimación del precio medio del diésel en España por meses (dic 2025 – dic 2026, de las medias del Boletín Petrolero de la UE publicadas en prensa; años anteriores con su media anual). Viajes futuros, el último mes conocido. El precio del mes en curso se puede corregir en los ajustes de la Autocaravana.

## 6.28.2 — 2026-12-09
- Ruta de la autocaravana: recuadros de Distancia, Conducción, Noches y Gasoil rediseñados, con el contenido centrado y alineado entre sí, títulos en una línea («Gasoil» y el importe como «≈ 45 €»), 2×2 en el móvil y la nota del gasoil centrada.

## 6.28.1 — 2026-12-09
- Gasoil: si la tarea de GitHub no consigue el precio (el servidor del Ministerio respondió 503 desde fuera de España), la app lo intenta desde el móvil al abrirse (media del gasóleo A en Granada, como mucho cada 6 h), incluidos días de viajes pasados. La tarea registra ahora el motivo de cada fallo.

## 6.28.0 — 2026-12-09
- Las rutas de la autocaravana salen en la semana del hub (móvil y ordenador) con diseño propio: tarjeta verde con 🚐, en qué parada estáis ese día (salida, «En Pampaneira», vuelta a casa), día X de Y, tipo de noche y una carretera que se va llenando con el avance del viaje. Al tocar se abre la ruta.
- Eventos de Google Calendar que hablan de la autocaravana (autocaravana, caravana, camper, furgo, park4night, pernocta, 🚐): si ese día hay ruta en la app, se ocultan y manda la ruta; si no, se pintan con el mismo diseño de salida.

## 6.27.0 — 2026-12-08
- Autocaravana: consumo por defecto 13 l/100 km. El gasoil de cada viaje se calcula con el precio medio real del gasóleo A en España en los días de la ruta (Ministerio, API pública), que guarda cada día la nueva tarea de GitHub «Precio del gasoil» y que rellena hacia atrás los días de viajes pasados. Viajes futuros: último precio conocido, que se ajusta solo al llegar sus fechas. La tarjeta del próximo viaje muestra el gasoil aproximado.
- La salida/llegada a casa ya no cuenta como parada: no suma en los contadores y en la lista y el mapa aparece con 🏠 en vez de número.

## 6.26.3 — 2026-12-08
- Autocaravana › Rutas: fuera el segundo botón «Nueva ruta» de la tarjeta de bienvenida (queda solo el de arriba).

## 6.26.2 — 2026-12-08
- Arranque del hub sin saltos: se pinta una sola vez con lo guardado en el móvil y solo se vuelve a pintar si del servidor llega algo distinto; lo que se actualiza al cargar (valoraciones, avisos…) se junta en un único repintado; el tiempo actualiza solo su tarjeta (con hueco reservado); las animaciones de entrada solo se ven al llegar al hub, no en cada repintado, y el fondo animado sigue donde estaba.

## 6.26.1 — 2026-12-08
- Histórico: galería «Vuestros Wrapped» con una tarjeta por cada año con viajes (km, noches, sitios, viajes y personalidad). Siempre disponibles, se pueden ver cuantas veces queráis y se actualizan solos si añadís datos.

## 6.26.0 — 2026-12-08
- MISAN Wrapped de la autocaravana: vuestro año contado en historias a pantalla completa (tocar para avanzar o volver, mantener para pausar, deslizar abajo para cerrar). Kilómetros con equivalencias, horas, gasoil, noches por tipo de pernocta, lluvia de sitios visitados, mapa nocturno con chinchetas cayendo en orden y la línea del año, mes estrella, viaje más largo, lo más lejos de casa y brújula de extremos, sitio más alto, top 5 de sitios, recuerdos, tripulación, personalidad viajera en tarjeta holográfica, comparación con el año anterior y póster final para compartir como imagen.
- Se abre desde Autocaravana › Histórico (y años anteriores), desde el hub en diciembre y enero, y con un aviso el 28 de diciembre a las 20:00.
- Datos nuevos opcionales para un Wrapped mejor: valoración ⭐ y recuerdo en cada parada; quién vino, km reales y gasto en cada viaje.

## 6.25.0 — 2026-12-08
- Autocaravana rediseñada: tarjeta grande del próximo viaje (o del que está en curso) con cuenta atrás, fechas, paradas en cadena y resumen; el resto agrupado en Próximos, Ideas sin fecha y Hechos, con un calendario pequeño por viaje. Botones en verde de la app, pestañas a todo el ancho e Inventario con selector Todo / Preparar viaje con iconos de línea.

## 6.24.2 — 2026-12-08
- Histórico de la autocaravana: nuevo selector de periodo en una tarjeta, con atajos tipo segmentado (Todo, 12 meses, años), «Desde → Hasta» con la fecha escrita en grande (al tocar se abre el calendario del móvil) y la duración del periodo. En ordenador va todo en una fila.

## 6.24.1 — 2026-12-08
- Histórico de la autocaravana: fechas «Desde / Hasta» siempre visibles (los botones de periodo las rellenan), mapa siempre a la vista (vacío si no hay sitios en ese periodo) y botón «＋ Añadir» para apuntar sitios donde ya estuvisteis, en un viaje nuevo o en uno existente. Funciona también sin cobertura pegando las coordenadas.

## 6.24.0 — 2026-12-08
- Autocaravana › Histórico: eliges el periodo (todo, últimos 12 meses, un año concreto o unas fechas) y salen todos los pueblos y ciudades visitados, con mapa de chinchetas (una por sitio, con el número de visitas), viajes, sitios, provincias y noches. Cada sitio enlaza a su viaje. El pueblo de cada parada se averigua solo por sus coordenadas y se recuerda.
- Autocaravana con la misma barra de pestañas con iconos que Alimentación (Rutas, Histórico, Inventario).

## 6.23.2 — 2026-12-08
- Fuera los botones de ajustes de las apps (engranaje de la barra y «Ajustes» del menú lateral de Finanzas). Los ajustes se abren siempre tocando la foto de perfil: dentro de una app, los de esa app; en el hub, los generales de MISAN.

## 6.23.1 — 2026-12-08
- Compra: un número al final también es la cantidad («carton leche 3» = 3 cartones, «agua 6 botellas», «pan 2 uds») y el precio estimado se multiplica por ella. Los litros del final se entienden como formato («coca cola 2l» es una botella). Lo ya apuntado así también se calcula bien.

## 6.23.0 — 2026-12-08
- Offline first en toda MISAN: sin cobertura puedes añadir, editar y borrar como siempre. Cada cambio se aplica al momento en el móvil y queda en una bandeja de salida (sobrevive a cerrar la app); al volver la conexión se envía solo, en orden, y se recargan los datos. Barra superior con los cambios pendientes y aviso al sincronizar. Las altas llevan su id desde el móvil, así se pueden editar o borrar antes de sincronizar.
- Siguen necesitando conexión: banco, gestión de usuarios, historial, copias en la nube y avisos push.

## 6.22.0 — 2026-12-08
- Compra: reconoce el producto aunque lo escribas distinto a como sale en el ticket (plurales, abreviaturas tipo «Q. RALLADO» o «YOG.», tildes, una letra mal, palabras de relleno, marcas). Al editar un artículo se ve con qué producto de vuestros tickets lo ha asociado y se puede corregir; la app lo recuerda.
- El botón «Borrar» de los diálogos vuelve a verse.

## 6.21.2 — 2026-12-08
- Precio orientativo: yogures, kéfir y similares se calculan por pack (no por unidad) y las marcas de fabricante (Danone, Puleva, Alhambra, Coca-Cola, Fairy…) cuentan un 50 % más que la marca blanca.

## 6.21.1 — 2026-12-08
- Precio orientativo de la compra: tabla ampliada de ~90 a ~200 productos, entiende nombres sin «de» («rollo papel cocina») y elige la coincidencia más concreta («sal lavavajillas» ya no cuesta como la sal, «estropajo» no se confunde con «ajo»).

## 6.21.0 — 2026-12-08
- Alimentación sin emojis en la navegación: En casa, Menú, Compra y Recetas con iconos de línea, igual que el resto de MISAN. Frigorífico, Congelador y Despensa pasan a ser un selector segmentado del mismo estilo, con su contador. Títulos de sección sin emojis y botones del ticket con iconos.

## 6.20.2 — 2026-12-08
- Compra: el pasillo lo decide la palabra más concreta del producto («sal lavavajillas» → Limpieza, no Especias; «helado de chocolate» → Congelados). Lo ya apuntado en la lista se recoloca solo; lo que hayas movido a mano se respeta.

## 6.20.1 — 2026-12-07
- Cada ticket escaneado enseña precios a la lista de la compra (todas las líneas, también lo que no va a la nevera; en productos a peso, también el €/kg). La tabla orientativa se corrige sola con la desviación media frente a vuestros precios reales. Solo se guardan números en un ajuste pequeño (máx. 800 productos); la foto no se guarda nunca.
- Ajustes de MISAN › Uso de la base de datos: estimación de lo que ocupa frente a los 500 MB gratis y consulta para ver el dato exacto en Supabase.

## 6.20.0 — 2026-12-07
- Compra: tarjeta fija arriba con el precio estimado de la lista y lo que llevas en el carro. Cada artículo muestra su precio: el último pagado según vuestros tickets, el que pongas a mano (al editarlo) o uno orientativo.
- Menú: tarjeta «Salud del menú» que revisa el equilibrio de la semana (pescado y pescado azul, legumbre, carne roja, procesados, fritos, verdura diaria, fruta, huevos, repeticiones, días y cenas muy calóricas) y avisa de lo que conviene cambiar.

## 6.19.4 — 2026-12-07
- Dentro de cada app ya no se repite su nombre: queda solo en la cabecera. La barra de la app muestra las pestañas y el engranaje de ajustes en una sola fila (en iPhone, icono encima del texto para que no se corten).

## 6.19.3 — 2026-12-07
- iPhone: «Esta semana» muestra los 7 días a la vez en una lista compacta (hora, título y responsable), sin tener que tocar cada día. Los días libres ocupan una línea.
- Los iconos de las apps ya no repiten la animación al tocar cosas dentro del hub.
- Algo menos de espacio entre los botones Hoy/Buscar y las apps.

## 6.19.2 — 2026-12-07
- Al tocar el tiempo se abre una ventana centrada con el detalle de La Zubia: ahora, avisos, próximas horas, 4 días, humedad, viento, rachas, UV, lluvia y horas de sol.

## 6.19.1 — 2026-12-07
- Semana del hub con flechas ‹ › para ir a semanas anteriores o siguientes (tocar las fechas vuelve a hoy).
- El responsable del evento va debajo del título, que ya no se parte.
- Botón «Hoy» en blanco translúcido, más discreto.

## 6.19.0 — 2026-12-07
- Tiempo de La Zubia (Open-Meteo, 740 m): ahora, próximas horas, 4 días y avisos (lluvia, calor, helada, viento, UV) en el hub y en Hoy.
- Fechas especiales (cumpleaños, aniversarios, meses del bebé, fechas únicas) en Ajustes de MISAN: ese día el hub se viste de fiesta con confeti y el día se marca en la semana. Los eventos del calendario con «cumple» o «aniversario» se marcan solos.
- Arranque rápido: abre al instante con la copia local y actualiza por detrás.
- iPhone: tira hacia abajo y suelta para actualizar (sustituye al botón de refrescar en móvil).

## 6.18.1 — 07/12/2026
- Responsable «Familia»: un dibujo de grupo en blanco dentro del cuadrado verde, en vez del emoji de familia, que en el ordenador y en algunos móviles salía como tres caras fuera del recuadro.

## 6.18.0 — 07/12/2026 · Agenda en mayúsculas
- Los eventos de Google Calendar (nombre y lugar) se ven siempre en MAYÚSCULAS en MISAN, se escriban como se escriban en el calendario: en el hub, en Hoy, en el buscador y en las notificaciones. Los responsables ya asignados se mantienen.

## 6.17.0 — 07/12/2026 · Responsable más visible
- El responsable de cada evento sale ahora en un **cuadrado de color a la derecha del evento** (azul Luis, granate Julia, verde Familia) con el emoji grande y el nombre en blanco y negrita.
- Emojis con **tono de piel claro** (👨🏻 👩🏻 👨🏻‍👩🏻‍👧🏻) en vez del amarillo.
- También en la agenda de la pantalla Hoy.

## 6.16.0 — 07/12/2026 · Ordenar apps arrastrando y responsables en la agenda
- **Ordena las apps del hub a tu gusto:** mantén pulsada una app en el móvil (o arrástrala con el ratón en el ordenador); las apps tiemblan, la llevas a su sitio y al soltar se guarda en tu inicio.
- **Responsable de cada evento:** toca un evento en «Esta semana» y elige 👨 Luis, 👩 Julia o 👨‍👩‍👧 Familia (o nadie). Se puede aplicar solo a ese día o a todas las veces que se repite. Sale debajo del nombre del evento, en el hub y en Hoy. Se guarda en MISAN, no en Google Calendar.
- En el ordenador, la barra de búsqueda del hub ocupa todo el ancho, hasta la última app.

## 6.15.0 — 07/12/2026 · «Esta semana» rediseñada
- **Nuevo diseño de la semana en el hub**, como el Calendario del iPhone: arriba, una franja roja con lo pendiente (vencido o caducado), que se despliega al tocarla; debajo, una tira con los 7 días y puntos de colores (azul = eventos, rojo/ámbar = avisos).
- **En el móvil** se toca un día y aparece su lista: avisos con el icono de su app y eventos con la hora en grande y una franja azul.
- **En el ordenador** se ven los 7 días a la vez, en columnas, con Hoy resaltado.

## 6.14.0 — 07/12/2026 · Días bien visibles en «Tu semana»
- Cada día de «Tu semana» lleva ahora una cabecera clara: un cuadradito con el día de la semana y el número (azul marino para Hoy, azul claro para Mañana, rojo para Pendiente), el nombre en grande y la fecha al lado, separado del día anterior por una línea.

## 6.13.0 — 07/12/2026 · «Tu semana»
- **Avisos y Agenda juntos en una sola tarjeta, «Tu semana»,** ordenada en el tiempo: Pendiente, Hoy, Mañana, cada día de la semana y Más adelante. Ya no queda descompensado cuando hay agenda y no avisos (o al revés).
- Arriba, un selector: Todo · 🔔 Avisos · 📅 Agenda, con cuántos hay de cada. En Mi inicio cada uno elige cuál ve al abrir.
- Se ven 8 y «Ver todo» para el resto.

## 6.12.0 — 07/12/2026 · Hoy, mi inicio, resumen del domingo y autocaravana
- **☀️ Hoy** (botón en el hub): lo de hoy en una sola pantalla: qué coméis (con «hecho» y kcal), la agenda de hoy y mañana, lo urgente, el viaje y la compra pendiente.
- **Mi inicio:** cada uno, con su cuenta, ordena sus aplicaciones, oculta las que no usa y elige si ve primero Avisos o Agenda (Ajustes de MISAN › Mi inicio). Le sigue en cualquier móvil.
- **Resumen del domingo** a las 20:00 en el móvil: eventos, vencimientos, menú, lo que caduca, la compra y lo gastado en la semana.
- **Autocaravana › Rutas:** viajes con paradas (área, camping, pernocta libre, visita, servicios), mapa, km y horas por etapa, noches, gasoil estimado y «Navegar la ruta» en Google Maps. Cada parada guarda su enlace de park4night y se le pueden pegar coordenadas.
- **Autocaravana › Inventario:** todo lo que va en la autocaravana con su zona y etiquetas (Siempre, Verano, Invierno, Playa, Montaña, Bebé, Lluvia o las tuyas) y «Preparar viaje»: eliges el tipo de viaje y sale la lista para ir cargando, con su progreso.
- Ajustes de la autocaravana: consumo, precio del gasoil y cuánto más lento va que un coche.
- Base de datos: bloque 20 de `sql/esquema_completo.sql` (ac_rutas y ac_inventario).

## 6.11.0 — 07/12/2026 · Alimentación en 4 pestañas
- **Alimentación tiene ahora 4 pestañas grandes que caben siempre en pantalla:** 🏠 En casa, 📅 Menú, 🛒 Compra y 🍳 Recetas. Los ajustes siguen en ⚙️.
- **En casa** reúne Frigorífico, Congelador y Despensa: arriba se elige uno con tres botones grandes que dicen cuántos productos hay en cada sitio. Al volver a En casa se abre el último que miraste.

## 6.10.0 — 07/12/2026 · Animaciones en toda la app
- **Cada cambio de pantalla tiene una animación suave** en toda MISAN: la pantalla nueva entra deslizándose y apareciendo (desde la derecha si vas adelante, desde la izquierda si vuelves), y la pestaña elegida hace un pequeño rebote.
- **Las ventanas y menús suben desde abajo** en el móvil (en el ordenador aparecen con un pequeño zoom), y los apartados desplegables se abren con suavidad.
- Los botones se hunden un poco al tocarlos.
- Si el móvil tiene «Reducir movimiento», no hay animaciones.

## 6.9.0 — 07/12/2026 · Hub nuevo, avisos, buscador, compra, menú y autocaravana
- **Hub rediseñado:** saludo con lo urgente del día, el menú de hoy, buscador, las 7 aplicaciones como iconos (con un número rojo si tienen algo urgente y su dato de un vistazo), **Avisos** y **Agenda** juntos (lado a lado en el ordenador) y accesos rápidos: gasto, ticket, compra y menú.
- **Avisos comunes:** lo que caduca, vencimientos (seguros, ITV, IBI, recibos…) y alertas rojas de Finanzas, juntos y por urgencia, con la app de cada uno.
- **Notificaciones en el móvil**, aunque la app esté cerrada: lo que caduca (9:00), vencimientos (3 días antes y el mismo día) y la agenda (1 h antes; todo el día, a las 8:00). Se activan en cada móvil en Ajustes de MISAN. Las envía la tarea `avisos.yml` de GitHub cada 15 minutos.
- **Buscador global:** busca a la vez en todas las apps (pantallas, movimientos por concepto o importe, cuentas, seguros, vehículos, préstamos, notas, frigorífico, compra, menú, recetas y agenda), agrupado por app, con filtros, resaltado y búsquedas recientes.
- **Compra** (Alimentación): lista compartida ordenada por pasillos del Mercadona; cada producto se coloca solo al escribirlo, se puede cambiar de pasillo (y lo aprende) y ordenar los pasillos como tu tienda. Sugiere lo que se ha acabado en casa y lo que falta para el menú. Se actualiza sola cada 20 s.
- **Menú semanal** (Alimentación): hoy en grande con sus kcal y «hecho», la semana con desayuno, comida, merienda y cena, kcal por día frente a tu objetivo, «Proponer» (aprovecha lo que caduca, no repite y alterna), copiar la semana anterior y «Lo que falta».
- **Autocaravana:** nueva aplicación, todavía vacía.
- Base de datos: bloque 18 de `sql/esquema_completo.sql` (tablas compra, menu y push_subs).

## 6.8.0 — 07/12/2026 · Agenda de la familia
- **El calendario compartido de Google sale en el hub de MISAN**, justo debajo del saludo: los 5 eventos más próximos uno detrás de otro (día, hora, lugar y «Hoy», «Mañana», «En 3 días»…) y «Ver todos» para el resto de los próximos meses.
- Lo trae cada media hora una tarea de GitHub (`calendario.yml`) con la dirección secreta iCal del calendario, guardada como secreto `GCAL_ICS_URL` (no sale de GitHub). Entiende eventos de día entero, repeticiones, excepciones y cambios de una sola repetición.
- Mientras no esté conectado, la tarjeta explica cómo hacerlo.

## 6.7.0 — 07/12/2026 · Gastar por unidades
- **✓ Gastar pregunta cuántas unidades:** con − y + o con botones rápidos (1, 2, 3… o todo) eliges cuántas has gastado; el producto se queda con las que quedan (de 6 yogures gastas 2 y quedan 4). Si gastas todas, sale de la lista.
- **Tirar** usa el mismo selector de unidades.
- **Packs:** si un producto entró como 1 y en realidad es un envase de varias unidades, en esa misma ventana dices cuántas trae («¿El envase trae varias unidades?») y el precio se reparte entre ellas.
- Al leer el ticket, si el nombre lo dice («6x125g», «pack 4», «12 huevos», «docena»…) ya se cuentan las unidades; en la confirmación se ven y se pueden cambiar.

## 6.6.0 — 07/12/2026 · Confirmar el ticket y fotos de los productos
- **Icono más sobrio:** «MS» en blanco sobre azul marino, con una fina línea dorada.
- **Siempre confirmas el ticket:** después de leerlo sale «¿Es correcto lo leído?» con cada producto, su foto, cantidad, sitio y caducidad. Puedes corregir o desmarcar y nada se guarda hasta que pulsas «Confirmar y guardar». Si las líneas suman el total del ticket, lo indica.
- **Foto de cada producto**, sacada gratis de Open Food Facts (base de datos abierta con muchos productos de Mercadona y otros súper): primero de la tienda del ticket y, si no, de cualquiera. Sale en la confirmación y en frigorífico, congelador y despensa. Al tocarla se amplía, con un botón para buscar el producto en la web de Mercadona. Las fotos se guardan en el móvil para no buscarlas otra vez.

## 6.5.0 — 07/12/2026 · Recetas y todo gratis
- **🍳 Recetas** (nueva pestaña en Alimentación): un recetario de unas 50 recetas caseras se cruza con lo que hay en frigorífico, congelador y despensa. Salen primero las que puedes hacer ya y aprovechan lo que caduca antes, luego las que solo necesitan una cosa más. Cada receta dice qué ingredientes tuyos usa, si hay que descongelar algo y cómo se hace. Filtro de rápidas (20 min o menos). Gratis y sin IA.
- **El ticket se guarda solo también sin IA:** si lo leído en el móvil (foto, PDF o texto pegado) suma exactamente el total del ticket, se guarda directamente con «Deshacer». La IA queda como opción de pago, desactivada, y así se explica en la app.
- Los ajustes de Alimentación pasan a un botón ⚙️ junto al nombre de la app.

## 6.4.0 — 07/12/2026 · Frigorífico, congelador y despensa
- **Alimentación se divide en tres:** 🧊 Frigorífico, ❄️ Congelador y 🥫 Despensa, cada uno con lo suyo, sus caducidades y su «Cómelo primero». Arriba se cambia de uno a otro; ⚙️ son los ajustes.
- **Foto al ticket y listo:** la IA lee el ticket línea a línea (unidades, productos a peso, descuentos), **comprueba que las líneas suman el total del ticket al céntimo** y, si no, lo vuelve a leer hasta dos veces para corregirse. Reparte cada producto en frigorífico, congelador o despensa con su caducidad aproximada según el alimento.
- **Si cuadra, se guarda solo** y sale un resumen por sitio con las fechas, con «Deshacer». Si no cuadra, el ticket está repetido o no hay IA, se abre la revisión como antes, avisando de por qué. Se puede desactivar en Ajustes de Alimentación.
- En el hub, la tarjeta de Alimentación muestra cuántos productos hay en cada sitio, y «Lo próximo» lleva al sitio donde está cada producto.

## 6.3.0 — 07/12/2026 · Deslizar para volver
- **En el iPhone, deslizar el dedo de izquierda a derecha vuelve atrás** en todas las pantallas de MISAN: a la pantalla anterior y, al final, al hub. Si hay una ventana o el menú abiertos, los cierra. La pantalla sigue al dedo y aparece una flecha; si no llegas lo bastante lejos, vuelve a su sitio.
- No salta al deslizar sobre algo que se mueve en horizontal (pestañas, filtros, tablas), en campos de texto ni en gráficos.

## 6.2.0 — 07/12/2026 · Icono de MISAN
- **Nuevo icono MS** para la app: monograma blanco sobre un fondo con los colores de cada aplicación y una línea arcoíris. Sale en la pantalla de inicio del móvil, en la pestaña del navegador, en la cabecera del hub, en Ajustes de MISAN y en la pantalla de bloqueo.
- **Adiós a «FIMISAN»:** la app es MISAN y Finanzas una de sus aplicaciones. La cabecera muestra siempre «MISAN» con la versión y, debajo, la aplicación en la que estás (Finanzas, Alimentación…). También cambia en los informes en PDF, el calendario de vencimientos y la pantalla de bloqueo.

## 6.1.0 — 07/12/2026 · Animaciones y ajustes por aplicación
- **Entrar en una app tiene animación:** la tarjeta del hub se expande hasta llenar la pantalla con los colores de la app, aparece su icono con su nombre y la app entra en cascada. Al volver al hub, la app se aleja y el hub entra de nuevo. Si el móvil tiene activado «Reducir movimiento», se entra sin animación.
- **Ajustes de MISAN**, separados de los de Finanzas: perfil y tema, ajustes de cada aplicación, app y avisos, bloqueo con huella o cara, copias de seguridad, usuarios con acceso, historial de cambios y conexión con Supabase.
- **Ajustes de Finanzas:** solo lo suyo (banco, atajo del iPhone, revisar datos, meses cerrados, mes de nómina, alertas y exportar para Claude), con un acceso a los de MISAN.
- **Ajustes de Alimentación** (pestaña «Ajustes» dentro de la app): con cuántos días de antelación avisar de lo que caduca (para toda la familia) y la lectura de tickets con IA.
- El círculo del usuario abre los ajustes de la app en la que estás; en el hub, los de MISAN.

## 6.0.0 — 07/12/2026 · MISAN
- **MISAN, la app de la familia.** Al abrir la app (también desde el icono del móvil) sale primero el hub de MISAN, y desde ahí se entra a cada aplicación. Mismo inicio de sesión, mismos datos de Supabase y mismos ajustes para todas.
- **Hub:** saludo con la fecha, una frase con lo que toca mirar hoy, accesos rápidos (apuntar gasto, escanear ticket, buscar), una tarjeta por aplicación con sus datos al día y «Lo próximo»: lo que caduca en el frigorífico y los vencimientos de las próximas dos semanas, juntos y por fecha. Funciona en modo claro, oscuro y con los números ocultos.
- **Finanzas (FIMISAN)** es ahora una aplicación más del hub, igual que antes por dentro. El botón de cuadritos de la cabecera (o el logo) vuelve a MISAN.
- **Alimentación:** el frigorífico sale de Finanzas › Inicio y pasa a ser su propia aplicación. La tarjeta del frigorífico ya no está en el Resumen de Finanzas, sino en el hub.
- **Bebé, Casa, Documentos y Personal:** aplicaciones preparadas, todavía sin contenido.
- Al recargar la página se mantiene la pestaña en la que estabas; los enlaces a una pestaña concreta (#cuentas…) siguen funcionando.
- No hay cambios de base de datos (el frigorífico necesita el bloque 17 de `sql/esquema_completo.sql`, de la 5.75.0).

## 5.75.0 — 07/12/2026
- **Nuevo: Mi frigorífico** (Inicio › Frigorífico). Lo que tenéis en la nevera, el congelador y la despensa, y cuándo caduca, para no tirar comida.
  - **Escanear ticket** (botón de la pestaña o menú «+»): con el **ticket digital en PDF** de Mercadona se lee solo (también los productos a peso); también vale una **foto** del ticket de papel (se lee en el propio móvil) o **pegar el texto**. Antes de guardar se revisa la lista: nombre, cantidad, dónde va y fecha.
  - **Caducidad aproximada** según el tipo de producto y dónde se guarda (pollo 2 días, yogur 3 semanas, huevos 4 semanas, congelado 3-6 meses…). Lo que no es comida (bolsas, limpieza, higiene) sale desmarcado.
  - **Filtros**: caduca pronto (hoy y 3 días), caducado, por sitio y buscador. Arriba, «Cómelo primero» con lo urgente y el botón «¿Qué cocino con esto?».
  - Por producto: **✓ gastado**, **🗑 tirado** (queda apuntado lo que valía), −1, congelar (alarga la fecha), «aguanta 2 días más», editar y borrar.
  - **Comida tirada en €**: este mes, el anterior, los últimos 6 meses y lo que más tiráis.
  - Cada ticket se **vincula con su gasto del banco** (mismo importe, ±4 días) y avisa si se mete dos veces el mismo ticket.
  - **Lectura con IA (opcional)**: con una clave de la API de Claude guardada solo en este dispositivo, el ticket lo lee Claude (cualquier súper, nombres claros, mejores fechas) y «¿Qué cocino?» da recetas en la app. Sin clave, la pregunta se copia para pegarla en Claude.
  - En Inicio, tarjeta «Frigorífico» con lo que caduca pronto y lo tirado este mes.
- **Base de datos:** tabla nueva `despensa` (bloque 17). Ejecuta entero `sql/esquema_completo.sql` en Supabase antes de usarla.

## 5.74.4 — 06/12/2026
- Inicio: con 2, 3 o 6 meses elegidos, el selector ya no se sale del recuadro. El periodo va en grande («Oct 26 – Nov 26 · 2 meses») y debajo solo las fechas de nómina; si aun así no cabe, se corta con «…». En el ordenador ya no sale el periodo repetido al lado.

## 5.74.3 — 06/12/2026
- Inversiones: el gráfico de evolución por fin sale grande (380 px en el móvil, 440 en el ordenador). La tarjeta lo encogía para igualar la altura con la de al lado. El eje deja menos margen arriba y abajo para que las líneas ocupen casi todo el alto.

## 5.74.2 — 06/12/2026
- Inversiones: el gráfico de evolución es más alto y el eje se ajusta a vuestros valores en vez de empezar en 0, así se ven bien las subidas y bajadas. Las cuentas que valen 0 (como «Inversión Familia» vacía) ya no se dibujan, porque aplastaban las demás líneas contra el suelo. «Invertido» va con línea continua.

## 5.74.1 — 05/12/2026
- Presupuestos: botón «Exportar categorías». Saca el árbol completo de categorías y subcategorías (también las que no tienen gasto) con su presupuesto y si son fijas, sin ningún movimiento. Se puede copiar o descargar como archivo .md para pegarlo en Claude.

## 5.73.2 — 05/12/2026
- «Elegir qué vigilar» (presupuestos): arreglado el solapamiento de las categorías con listas largas; filas más compactas, nombres en una línea y el presupuesto a la derecha.
- Pertenencias, más compacta: arriba, tres recuadros pequeños en una línea (reponer, venta, en garantía); textos más cortos en el aviso del seguro y en cada categoría; tarjetas más bajas.

## 5.73.1 — 05/12/2026
- Vehículos: el recuadro «Al mes» lleva un icono de recibo en vez del surtidor, porque suma todos los gastos (combustible, seguro, impuestos, taller…).

## 5.73.0 — 04/12/2026
- **Inmuebles, en dos secciones:**
  - **Vivienda principal:** la que elegís (con un solo inmueble se toma ese). Valor, lo que es vuestro, lo que cuesta vivir en ella, libro de la casa…
  - **Real estate:** el resto, gestionado como inversión. Contrato de alquiler (inquilino, renta, día de cobro, fianza, fechas), cobros de los últimos 12 meses sacados de los movimientos (cobrado, a medias o falta), gastos reales, rentabilidad neta, lo que queda al mes tras la cuota, aviso de meses sin cobrar, fin del contrato y actualización de la renta.
- **Menú de una cuenta** (Movimientos → tocar una cuenta) rediseñado: logo, saldo en grande, estado de la conciliación, lo que entra y sale este mes y las opciones en filas con icono.
- **Vehículos:** arriba, tres recuadros pequeños en una línea (valor, al mes, pendiente). Cada vehículo, con su icono, año, km y matrícula, precio de venta y una franja con lo que cuesta al mes, por km y lo próximo del taller.

## 5.72.0 — 04/12/2026
- **Presupuestos que vigilas** (Inicio), en lugar de la tabla de «Presupuesto vs. gastado»:
  - Con «Elegir» marcas las categorías o subcategorías que quieres seguir (comida a domicilio, ocio…).
  - Cada una dice cuánto te queda, cuánto puedes gastar al día hasta el próximo cobro y si, al ritmo que llevas, acabarás pasándote. La rayita de la barra marca el día del mes.
  - La tabla completa sigue debajo, plegada, en «Todos los presupuestos».
- **Metas y previsión, rehecha:**
  - Los ingresos y gastos se contrastan con lo real de los últimos 6 meses: si la nómina u otro ingreso no se detectaba, se añade como «ingresos habituales»; el gasto del día a día se calcula para que el total coincida con lo que gastáis de verdad.
  - Las metas ya no restan del saldo (es dinero que sigue en la cuenta). Se cuentan los traspasos habituales a ahorro.
  - Nueva tarjeta «¿De dónde salen estas cifras?» con lo previsto frente a lo real.
  - Gráfico nuevo: la línea es el saldo a final de mes y las barras, lo que sobra o falta cada mes.
  - «Mes a mes» en tarjetas plegables; recurrentes y partidas previstas, plegados.
- Al abrir la app, si hay movimientos nuevos del banco (o del atajo) sale un aviso con el botón «Revisar».
- Cambiar a mano la categoría de un movimiento que ya tiene regla (Mercadona → Celebraciones) es puntual: la regla no cambia salvo que marques «Cambiar también la regla». Igual al importar.
- Inversiones: en cada cuenta, los productos van uno debajo de otro, con su valor y su peso.
- Calendario en el móvil: cada día lleva el símbolo €.
- «+ Cuenta» con borde continuo. En Ajustes, «Poner/Cambiar foto» alineado con el resto.

## 5.71.1 — 04/12/2026
- Guía del atajo del iPhone, reescrita paso a paso:
  - 13 pasos plegables, cada uno con lo que hay que tocar y escribir exactamente.
  - Usa variables con nombre (Importe, Categoria, Subcategoria) para no confundir los «Elemento seleccionado».
  - Tabla con los cuatro campos del envío del gasto y una sección «Si algo falla» con los errores típicos y cómo arreglarlos.

## 5.71.0 — 04/12/2026
- Ajustes rediseñado:
  - Arriba, tu perfil en una sola tarjeta: foto, nombre, email, apariencia (automático, claro u oscuro), cambiar contraseña y cerrar sesión.
  - Debajo, cada apartado es una tarjeta plegable con su icono y una línea con cómo está («Activo», «Última copia: …», «2026: 6 de 11 meses cerrados»…). Si algo necesita atención, sale una etiqueta (permiso del banco a punto de caducar, sin copia reciente, año sin cerrar…).
  - Agrupados en: Bancos y movimientos, Cómo cuenta la app, Este dispositivo, Copias y exportar, y Acceso y control.
  - En el ordenador van en dos columnas; al abrir uno ocupa todo el ancho.

## 5.70.1 — 04/12/2026
- Revisar los movimientos nuevos, cada uno por su cuenta:
  - Lo que acepta Luis ya no desaparece para Julia (ni al revés). A cada uno le salen los movimientos nuevos hasta que los acepta él mismo.
  - Si el otro ya los aceptó, se avisa: «2 movimientos nuevos, ya aceptados por Julia», en el botón de Movimientos, en el «+» y arriba de la revisión.
  - En cada movimiento se ve «Julia ya lo aceptó» o «Julia lo cambió de X a Y», con la fecha.
  - Botón «Aceptar los N» para dar por buenos de una vez los que ya aceptó el otro.
- Ajustes › Tu cuenta: cada uno puede poner su nombre («En la app te llamas Luis · cambiar»). Si no, se saca del email.

## 5.70.0 — 04/12/2026
- Revisar los movimientos nuevos:
  - Lo que entra solo (banco conectado y atajo del iPhone) se revisa de uno en uno, con la categoría que ha puesto la app.
  - «Correcto» y al siguiente, o cambias categoría y subcategoría y «Guardar y seguir».
  - Si cambias la de un movimiento del banco, aprende la regla para la próxima vez (se puede desmarcar).
  - Se abre desde el botón «Revisar N nuevos» de Movimientos o desde el «+» de la barra de abajo.
- Meses y años cerrados:
  - Un mes cerrado queda protegido: crear, cambiar o borrar un movimiento que cuenta en ese mes pide confirmación antes de guardar.
  - Al editar un movimiento de un mes cerrado se avisa con un candado.
  - Si se confirma un cambio, el cierre queda marcado como «cambiado después de cerrar» y enseña el resumen de ahora.
  - En Ajustes › Meses cerrados se ve cada año mes a mes. «Cerrar 2026» cierra de una vez todos los meses terminados que queden abiertos.
  - Lo automático (banco, aportaciones periódicas) no pregunta.
- Atajo del iPhone para apuntar un gasto sin abrir la app:
  - Pide importe, categoría y subcategoría, y apunta el gasto con la fecha de hoy en la cuenta elegida (por defecto, el efectivo).
  - Se activa en Ajustes › Atajo del iPhone, con una guía paso a paso y los datos listos para copiar.
  - Usa una clave propia que solo sirve para esto: no deja leer movimientos ni saldos.
  - Hay que ejecutar otra vez `sql/esquema_completo.sql` en Supabase (añade el bloque 19; no toca los datos).

## 5.69.6 — 04/12/2026
- Fuera la lupa de buscar de la barra de arriba. En el ordenador sigue funcionando el atajo Ctrl K.

## 5.69.5 — 03/12/2026
- Patrimonio en el móvil: al desplegar «Puntos a revisar», el resto de la pantalla ya no cambia de tamaño. El ajuste se calcula siempre con esa tarjeta plegada, y al desplegarla lo de abajo solo baja.
- Inicio en el móvil: vuelve a acabar justo encima de la barra de abajo. Se usa el alto real de la pantalla en lugar de la medida del navegador, que en la app instalada en el iPhone es menor y dejaba hueco.

## 5.69.4 — 03/12/2026
- Icono nuevo de la app:
  - Fondo azul marino a sangre, como la cabecera, con barras crecientes y una curva verde de crecimiento.
  - Sin esquinas ni márgenes propios, para que iOS lo recorte como al resto de apps.
  - Sin transparencias, porque iOS las pinta de negro.
  - Para verlo en el iPhone hay que quitar la app de la pantalla de inicio y volver a añadirla desde Safari.

## 5.69.3 — 02/12/2026
- Inicio en el móvil: el reparto del espacio (que Liquidez y Patrimonio acaben justo encima de la barra de abajo) lo hace ahora el propio diseño, no un cálculo después de pintar.
  - Al pulsar Inicio, cambiar de mes o tocar cualquier cosa, la pantalla sale ya colocada desde el primer instante y no se mueve.
  - Solo se mide una vez dónde empieza Inicio y lo que ocupa la barra, que no cambia al tocar.

## 5.69.2 — 02/12/2026
- Movimientos: fuera la barra de botones (+ Cuenta, + Movimiento, Transferencia e importar Excel). Queda solo un «+ Cuenta» discreto junto al título. Para apuntar o importar, el «+» verde de la barra de abajo.

## 5.69.1 — 02/12/2026
- Editar movimiento:
  - Categoría y subcategoría vuelven a ser desplegables, con el estilo nuevo y el color de la categoría.
  - El mes ya no se elige: se calcula por la fecha según el mes de nómina, y se muestra en qué mes cuenta.
  - Vuelve lo de «compartido»:
    - En un gasto, «Es un gasto compartido: os tienen que devolver parte». Si ya lo es, se ve cuánto os deben, lo cobrado y lo que falta.
    - En un ingreso o Bizum, «Es la devolución de un gasto». Si ya está vinculado, se ve de qué gasto es y se puede quitar el vínculo.
  - También están aquí el aviso de cargo raro, el icono del comercio y el historial de cambios.
- Lista de movimientos: fuera el botón «⋯». Se toca el movimiento y todo se hace desde la pantalla de editar.

## 5.69.0 — 02/12/2026
- Pantalla de editar un movimiento, rediseñada con el estilo del menú «+»:
  - Arriba, el logo del comercio, el concepto y el importe en grande, con el color del tipo: rojo si es gasto, verde si es ingreso, azul si es transferencia. El botón −/+ cambia entre «sale» y «entra», por ejemplo para una devolución.
  - Tres botones grandes para el tipo. Al pasar a ingreso o gasto se ajusta el signo y salen sus categorías.
  - Categoría con botones de color: primero la principal y debajo sus subcategorías, sin desplegables.
  - El mes en que cuenta se elige entre el anterior, el de la fecha y el siguiente.
  - Etiquetas, notas y los botones Eliminar, Dividir, Cancelar y Guardar abajo.

## 5.68.0 — 02/12/2026
- Libro de mantenimiento de los vehículos, rehecho:
  - En un mismo registro se pueden marcar varias cosas a la vez (p. ej. revisión + neumáticos + frenos), con botones grandes con icono.
  - Sugiere la próxima vez según lo marcado: revisión a 1 año o 15.000 km; ITV según la antigüedad del vehículo; distribución, batería, frenos y neumáticos con sus plazos habituales. Un toque y queda puesta.
  - El taller se autocompleta con los que ya has usado.
  - En la tarjeta del vehículo:
    - «Cómo está» cada cosa: cuánto hace, cuántos km se han recorrido desde entonces y cuándo toca la próxima, en rojo si ya ha vencido.
    - Filtro por tipo e historial con todo lo que se hizo en cada visita.
    - Lo gastado este año y en total.
  - Los registros antiguos siguen igual. Los avisos, Vencimientos y Patrimonio entienden los registros con varias cosas.

## 5.67.0 — 02/12/2026
- Inicio: al pulsar Inicio en la barra de abajo, la pantalla ya no «respira» (crecía y luego se encogía).
  - Se pinta directamente con el último ajuste.
  - Solo se recoloca si cambia algo de verdad (más de 3–4 px).
- Análisis rediseñado:
  - Barra de secciones con iconos. Al elegir una sección en el móvil, la barra ya no vuelve al principio: se queda donde estaba y centra la elegida. Cada sección tiene una frase que explica qué es.
  - Salud financiera:
    - Nota grande con su nivel y «lo que más sube la nota».
    - Seis tarjetas, una por aspecto, con su icono, sus puntos y el consejo, sin barras.
    - Reparto ideal más claro, con leyenda.
    - Coste de vida en tres recuadros. La independencia financiera, que salía con cifras distintas a las de la proyección, ahora lleva a Futuro › Proyección.
  - Estadísticas, Comparar y Mi inflación: los recuadros de arriba dicen «antes X € · +Y € (+Z %)», en lugar de cifras sueltas.
  - Comercios:
    - Recuadros con el total, cuántos comercios, dónde más y el que más sube.
    - Lista numerada con logo, frecuencia, compra media y % del total, sin barras.
    - Muestra 12 comercios, con «Ver todos».
  - Hijos: recuadros nuevos para lo que cuestan y lo que les vais ahorrando, y una explicación mejor cuando falta la categoría.

## 5.66.0 — 02/12/2026
- Menú «+» rediseñado:
  - Arriba, tres botones grandes con su color: Gasto (rojo), Ingreso (verde) y Transferencia (azul).
  - «Repetir un gasto»: los gastos que apuntas a mano a menudo (panadería, café…), con su importe habitual, para apuntarlos con un toque.
  - Debajo, el resto en una lista con iconos de color: importar extracto, vencimiento, meta, seguro, dinero prestado (nuevo) y nota. Funciona en modo claro y oscuro, en el móvil y en el ordenador.

## 5.65.1 — 02/12/2026
- Os deben: lo que os deben ya no suma al patrimonio ni a la proyección, porque puede cobrarse o no. En el resumen de Patrimonio sale aparte, como las pertenencias («no suman al neto»).

## 5.65.0 — 02/12/2026
Novedades para un control más completo:
- **Borrador de la renta** (Futuro › Renta):
  - Con una nómina normal y la paga extra (o el certificado de retenciones) estima si saldrá a pagar o a devolver.
  - Usa las reglas de la renta 2025: escalas estatal y andaluza, mínimos de Andalucía, reducción por rendimientos del trabajo y base del ahorro.
  - Muestra el tipo efectivo y el marginal, y lo que aún se puede hacer antes del 31/12: plan de pensiones, donativos, maternidad y deducciones andaluzas.
  - Si se apunta el rendimiento de la pareja autónoma, compara la declaración individual con la conjunta.
- **Os deben** (Patrimonio › Os deben):
  - Dinero prestado a familia o amigos, con sus devoluciones y la fecha acordada.
  - Si se pasa la fecha acordada, sale en Vencimientos.
- **Libro de la casa** (Inmuebles): caldera, aire, averías, derramas…
  - Con coste y próxima revisión, que sale en Vencimientos.
  - Si no hay movimientos de mantenimiento, el coste de vivir en la casa usa lo apuntado en el libro.
- **Informe del año** (Inicio › Informe): un PDF de 3 páginas.
  - Entró, salió, sobró y ahorrado, mes a mes, con el mejor y el peor mes.
  - Las categorías frente al año anterior, los gastos más grandes y lo que costó la deuda.
  - El patrimonio al empezar y al acabar el año, con lo mejor y lo mejorable.
- **Hogares como el vuestro** (Análisis): vuestro gasto mensual frente al de una pareja con hijos en Andalucía, grupo a grupo.
  - Datos de la Encuesta de Presupuestos Familiares 2025 del INE, sin el alquiler imputado.
- **Resumen de la semana**:
  - La primera vez que abres la app cada semana: lo gastado frente a lo normal, en qué, lo que hay que revisar y lo que viene en 7 días.
  - Si tienes activados los avisos, también llega como notificación. Se puede abrir cuando quieras desde Análisis.
- **Efectivo:** al conciliar la cuenta de efectivo, si falta dinero, la diferencia se apunta como gasto «Efectivo sin apuntar». Así cuenta en los gastos del mes y no desaparece; se puede desmarcar y elegir la categoría.

## 5.64.0 — 02/12/2026
Módulo Futuro, revisado entero:
- Vencimientos:
  - Cabecera nueva: lo de los próximos 30 días, lo que hay que pagar en 90, lo vencido por confirmar y el pago más grande del año.
  - Aviso cuando un seguro no tiene fecha de vencimiento, porque entonces no sale ni aquí ni en la previsión.
  - Iconos en lugar de emojis.
  - Las filas automáticas llevan a su sitio: vehículo, garantía, préstamo o meta.
  - Una ITV o revisión pasada pide que la anotes en el libro, en lugar de repetir la descripción de la anterior.
- Metas y previsión:
  - Cabecera con lo que entra y lo que sale al mes (fijos, variable y aparte el ahorro) y el saldo previsto con su punto más bajo.
  - Pagas extra: si un mes cobraste bastante más nómina (junio y diciembre), la previsión cuenta la misma paga extra ese mes del año siguiente.
  - La columna «Metas» pasa a llamarse «Ahorro», porque incluye aportaciones periódicas y amortizaciones.
  - En el móvil, la tabla se queda en Entra, Sale y Saldo, sin cortarse.
  - El ejemplo del fondo de emergencia usa el mismo objetivo que en Inicio.
- Proyección:
  - Cabecera nueva y sin la barra de progreso repetida.
  - Aviso de lo que ahorráis y no invertís, que la proyección no cuenta, y de cuánto adelantaría vivir de rentas invertir parte.
  - Se explica de dónde salen el gasto de referencia y el capital que da rentas.
  - Los hitos están en la misma moneda que la tabla, que ahora cuadra con el neto gracias a la columna «Otros» (cuentas y vehículos). En el móvil la tabla va en miles.
- Calculadoras: iconos propios en lugar de emojis.

## 5.63.2 — 02/12/2026
- Patrimonio (móvil): el total dentro del gráfico circular se abrevia («358 k€») y el círculo es algo más grande, para que no choque con el anillo.
- Cuentas: los logos de los bancos se guardan en el dispositivo en una caché aparte que ya no se borra con cada versión nueva. Se descargan una vez y luego salen al instante.
- Inicio y Patrimonio (móvil): el ajuste para quedar justo encima de la barra de abajo se repite durante los primeros segundos y cuando cambia el alto visible. Así la primera vez que se abre la app ya sale bien, sin cambiar al volver a la pestaña.

## 5.63.1 — 02/12/2026
- Inmuebles: la tarjeta de cada vivienda viene desplegada por defecto (se puede plegar y la app lo recuerda mientras navegas).

## 5.63.0 — 02/12/2026
Módulo de Patrimonio, revisado entero:
- Resumen: nuevo recuadro «Puntos a revisar» que reúne lo pendiente de todo el módulo.
  - Qué entra: ITV y revisiones, precios de venta sin revisar, préstamos con datos que revisar, seguros sin vencimiento o por renovar, contenido infraasegurado, vivienda sin fecha de compra y €/m² antiguo.
  - Cada punto se explica en una línea y lleva directamente a arreglarlo. En el móvil la pantalla se compacta para que «Lo que tenéis» siga acabando encima de la barra.
- Deudas:
  - Cabecera nueva: lo que debéis, las cuotas, los intereses por pagar y cuándo quedáis libres de deudas.
  - Cada préstamo en una fila con lo que financia (vivienda, autocaravana…), el motivo concreto si hay algo que revisar y el pendiente, la cuota, el % pagado y el fin.
- Seguros:
  - Cabecera nueva y un calendario de recibos de 12 meses en lugar de dos gráficos.
  - Cada póliza en una tarjeta plegable con lo que asegura, su coste al mes y al año, y el vencimiento, con aviso si falta.
  - Comparativa de cobertura: el continente frente al valor de la vivienda, el contenido frente a vuestras pertenencias y el valor asegurado frente al del vehículo.
- Evolución:
  - Las variaciones salen de los cierres mensuales automáticos (este mes, en el año y media mensual).
  - Gráfico por apartados mes a mes.
  - Nuevo «Qué explica el cambio»: cuánto aportó cada apartado, separando el ahorro y la deuda pagada de la revalorización de bienes.
  - Tabla año a año. Las fotos trimestrales pasan a un desplegable opcional.
- Pertenencias:
  - Cabecera nueva con los objetos en garantía.
  - El estado del seguro de contenido va en una sola línea.
  - Cada categoría es plegable, con su total y su %, y cada objeto lleva su garantía.

## 5.62.0 — 02/12/2026
- Inmuebles y Vehículos: cada tarjeta es plegable y viene cerrada, con lo esencial a la vista.
  - Vivienda: valor, lo vuestro y coste al mes.
  - Vehículo: precio de venta, coste al mes y coste por km, con un aviso si hay ITV o revisión pendiente.
  - Al abrirla se ve todo el detalle, y la app recuerda cuáles dejaste abiertas.
- Vehículos con iconos de línea (coche, autocaravana, moto) en lugar de emojis, que se ven bien en modo oscuro.
- Las etiquetas de origen del dato («movimientos», «libro», «póliza», «a mano») tienen colores legibles en modo claro y oscuro.

## 5.61.0 — 02/12/2026
- Vehículos rediseñados (misma línea que Inmuebles):
  - Tres cifras por vehículo:
    - Precio de venta, con su fecha y el % que conserva.
    - Lo que os cuesta al mes (últimos 12 meses).
    - El coste por km.
  - Préstamo vinculado (pendiente, cuota, fin y lo vuestro de verdad), próximas ITV y revisiones, y el gasto al mes por concepto con su origen (movimientos, libro, póliza o a mano).
  - Gastos por categoría: cuenta solo lo de las categorías con el nombre del vehículo (p. ej. «Gasolina coche», «Gasoil Autocaravana» o toda «Autocaravana»), o las que marques en «Gastos», además de la etiqueta.
  - Precio de venta: apuntas 3–5 anuncios de segunda mano (con enlaces de búsqueda a coches.net, milanuncios, wallapop y autoscout24). La app toma la mediana ajustada por km, le resta un 5 % de negociación y te avisa cada año para revisarlo.
  - Préstamos: nuevo campo «Vehículo asociado».
  - Corregido: el seguro y el mantenimiento salían de sitios distintos en la ficha y en el coste por km; ahora todo sale de la póliza, el libro de taller y los movimientos.
- Corregido: con el modo «enseñar a otro» se veía una cifra en Patrimonio («por cada 100 €…»). Esto bloqueaba la publicación de las versiones 5.59.0, 5.59.1 y 5.60.0, que salen ahora junto con esta.

## 5.60.0 — 02/12/2026
- Inmuebles rediseñados:
  - Tres cifras grandes por inmueble:
    - Valor estimado, con la variación del último año y la plusvalía desde la compra.
    - Vuestro de verdad: valor − hipoteca, con una barra del % que ya es vuestro.
    - Os cuesta vivir en ella: €/mes en intereses de la hipoteca + gastos, sin contar el capital (que es ahorro).
  - Gráfico de evolución: valor de la vivienda, hipoteca pendiente y lo que ya es vuestro, desde la compra.
  - Coste real al mes, concepto a concepto: intereses de la hipoteca (próximos 12 meses), IBI, comunidad, seguro de hogar y mantenimiento.
    - Los gastos salen de lo que de verdad has pagado en los últimos 12 meses en su categoría (se detecta por el nombre o la eliges en «Gastos»).
    - El seguro sale de la póliza vinculada. Lo escrito a mano solo se usa si no hay pagos.
    - Cada línea indica de dónde sale el dato.
  - Referencias de valor: la estimación por €/m² frente a la tasación del banco, el valor catastral y el precio de compra, con la diferencia en %.
  - «Cómo se calcula el valor» (€/m², índice oficial, características) y «Si la alquilaseis» (rentabilidad bruta y neta, cash-flow) pasan a desplegables.

## 5.59.1 — 02/12/2026
- Patrimonio › Resumen: en el ordenador, las filas son iguales que en el móvil (icono, nombre, detalle corto, importe y %), sin las columnas de cifras, los recuadritos del desglose ni las barras de progreso.

## 5.59.0 — 02/12/2026
- Patrimonio › Resumen, más gráfico:
  - Cabecera nueva: el patrimonio neto en grande y dos barras «Tenéis / Debéis» con sus importes y «por cada 100 € que tenéis, debéis X €».
  - Al lado, un gráfico circular con el reparto de lo que tenéis (liquidez, inversiones, inmuebles, vehículos), el total en el centro y una leyenda con % e importe; cada línea abre su apartado.
  - Cada fila lleva el color de su apartado (borde e icono), el mismo del gráfico. En el ordenador, bajo el importe, una barrita con el % de lo que tenéis; en la hipoteca, el % ya pagado.

## 5.58.0 — 02/12/2026
- «Simulador de amortizaciones» (antes «¿amortizo o no?»):
  - Formulario rehecho: todas las casillas con el mismo tamaño y alineadas, la frecuencia incluida; «Calcular» a todo el ancho en el móvil.
  - En el móvil, la comparativa sale como una tarjeta por opción (sin amortizar / reducir plazo / reducir cuota), con la mejor marcada. En el ordenador, tabla con la mejor columna resaltada.
  - En cada préstamo, botón «Más detalle en Calculadoras ›».
- Calculadoras › Amortizar uno de mis préstamos (más completa):
  - Resumen con el ahorro neto reduciendo plazo y reduciendo cuota, la rentabilidad de amortizar y el coste total del préstamo.
  - Gráfico del capital pendiente año a año en los tres escenarios.
  - Tabla año a año con lo amortizado, los intereses y el pendiente de cada escenario.

## 5.57.1 — 02/12/2026
- Préstamos: debajo de «Total interés» se ve el coste total del préstamo (capital + interés), y debajo de «Intereses ahorrados» ese mismo coste descontando lo que te ahorras con tus amortizaciones.

## 5.57.0 — 02/12/2026
- Préstamos (detalle):
  - Arriba, «Total interés»: lo que pagarías en intereses en toda la vida del préstamo si no amortizas nada, calculado desde la firma con capital, plazo y TIN del contrato. Se añade «Intereses ahorrados» por las amortizaciones anticipadas.
  - Una sola tabla de amortización con selector de año (‹ 2026 ›, todos los años del préstamo). Para el año elegido, un resumen (cuotas, pagado, intereses, capital, amortizado aparte, pendiente a fin de año) y la tabla completa: mes, cobro, cuota, intereses, capital, amortización, pendiente y estado. Se quita la columna «Banco» y el segundo cuadro duplicado.
  - Las amortizaciones anticipadas registradas salen en su mes. Desde ahí la tabla sigue con la misma cuota sobre el nuevo pendiente: menos intereses, más capital y fin antes.
- Simulador «¿Amortizo o no?»: las fechas son selectores de fecha. «Última» solo aparece si la amortización se repite. Fuera «Rentabilidad alternativa» e «Impuestos ganancias». Al registrar la amortización simulada se propone su fecha.

## 5.56.2 — 02/12/2026
- Inversiones:
  - El gráfico de reparto llega a la misma altura que el de evolución.
  - «Precios automáticos y aportaciones» es un desplegable limpio con dos columnas (precios | aportaciones periódicas), sin recuadros dentro de recuadros y separado del resto.
- Inversiones › cuenta: «Tus productos» viene desplegado por defecto.
- Patrimonio › Resumen: vuelven los recuadritos de cada cuenta, vehículo o póliza, pero sin la línea discontinua.

## 5.56.1 — 02/12/2026
- Patrimonio › Resumen (ordenador): el desglose de cada apartado (cuentas, vehículos, pólizas…) va sin línea discontinua ni recuadros, solo nombre e importe.

## 5.56.0 — 02/12/2026
- Patrimonio › Resumen: vuelve a ir uno debajo de otro, sin cuadrícula: «Lo que tenéis», «Lo que debéis» y «Protección y seguimiento», cada apartado en su recuadro separado por un pequeño hueco. En el ordenador cada fila ocupa todo el ancho y suma sus cifras clave en columnas:
  - Liquidez: dinero del día a día, colchón y meses de fondo de emergencia.
  - Inversiones: invertido, ganancia, rentabilidad y aportación mensual.
  - Inmuebles: lo que costaron, revalorización, hipoteca pendiente y lo que es «vuestro de verdad».
  - Vehículos: lo que costaron, lo que han perdido y el % que conservan.
  - Hipoteca: cuota, % pagado, intereses por pagar y fin.
  - Seguros: pólizas, coste al mes y capital asegurado.
  - Evolución: cierre anterior frente a hoy.
  Debajo de cada fila, su desglose (cuentas, vehículos, pólizas…) en etiquetas.
- Inversiones › cuenta: los productos van en un desplegable «Tus productos» (cerrado, con un resumen de nombres y pesos). Al abrirlo, uno debajo de otro con columnas alineadas: participaciones, precio, % de la aportación, peso real (con su diferencia frente al objetivo) y valor. Quitadas las barras de color de cada producto.

## 5.55.1 — 02/12/2026
- Aportaciones con el IPC: al llegar la revisión anual eliges entre tres opciones.
  - «Aplicar 104,00 €» aplica lo que calcula la app con la inflación.
  - «Otra cantidad…» abre una ventana con el IPC, lo que aportas ahora y lo calculado. Trae atajos redondeados (105 €, 110 €…) y te dice cuánto sube tu importe frente al IPC.
  - «Este año no» deja la aportación como está.
- En el registro de cambios, los importes que elegiste tú salen marcados como «tuyo».

## 5.55.0 — 02/12/2026
- Aportaciones actualizadas con el IPC. En cada aportación periódica que elijas se activa con «Actualizar con el IPC», en la tarjeta Aportación mensual de la cuenta o con la casilla del formulario del plan.
  - Cada enero, en cuanto el INE publica la inflación de diciembre, sale un aviso en Inicio y en la cuenta con el nuevo importe, por ejemplo «100,00 € → 102,90 €/mes». Eliges «Aplicar» o «Este año no».
  - El primer año se aplica en proporción a los meses que lleva el plan: uno que empezó en octubre sube 3/12 del IPC.
  - Al aplicarlo solo cambia el importe de las próximas aportaciones; las ya registradas no se tocan.
  - Queda un registro de cambios por año: IPC, importe antes, importe después y fecha.

## 5.54.0 — 02/12/2026
- Inversiones rediseñadas.
  - Cabecera: el valor total y la variación del último día, una barra con qué parte es lo invertido y qué parte la ganancia, y cuatro cifras alineadas en recuadros (invertido, ganancia, TIR y aportación mensual).
  - Cuentas: sin colores de fondo, cada una con el logo de su entidad. Se ve su valor y su variación, una barra con el peso de cada producto, invertido / ganancia / rentabilidad en columnas y la aportación mensual.
  - Detalle de cada cuenta: un recuadro por fondo, ETF o acción con su valor y peso. Debajo, cuatro cifras alineadas (participaciones, precio, % de la aportación y peso real) y una barra del peso real con una marca en el objetivo.
  - Aportación mensual y últimas compras en tablas alineadas.
  - Una sola paleta en toda la pestaña: cada producto lleva el mismo color en su recuadro, en la barra de la cuenta y en el gráfico de reparto. El gráfico muestra el total en el centro.

## 5.53.0 — 02/12/2026
- Inicio: en «¿Dónde va vuestro dinero?» y en el flujo de caja, el ahorro y la inversión van en una gama de verdes, cada cuenta con un tono distinto (antes salían en rojo, con el color de la cuenta).
- Patrimonio › Resumen: cada apartado (Liquidez, Inversiones, Inmuebles, Vehículos, Hipoteca, Préstamos, Seguros, Evolución) es ahora un recuadro independiente dentro de su bloque. En el ordenador los recuadros van de dos en dos, ocupan la pantalla hasta abajo y muestran su desglose: cuentas con su saldo, inmuebles y revalorización, vehículos, cuota y fin de la hipoteca, pólizas, cierre anterior frente a hoy.

## 5.52.2 — 02/12/2026
- Movimientos (día a día): la cuenta que solo alimenta una aportación periódica (p. ej. «Inversión niños (efectivo)») ya no cuenta como del día a día. El plan automático que pasa de ahí a la inversión no sale, porque el dinero ya salió de la Principal al pasarlo a esa cuenta.
- Tasa de ahorro e inversión: una transferencia cuenta como ahorro o inversión según el tipo de las cuentas (de la Principal al fondo de emergencia = ahorro), aunque llegara del banco marcada como «reajuste de liquidez». Antes las importadas del banco no contaban.

## 5.52.1 — 02/12/2026
- Movimientos: por defecto solo se ven las cuentas del día a día (Principal y Efectivo). Una transferencia de la Principal al fondo de emergencia, anualidades o inversión sale una sola vez («−100 € → Fondo de emergencia»), sin la entrada de +100 € en la otra cuenta. En el selector de cuentas puedes elegir «Todas las cuentas» o una concreta para verlas. Los cargos raros se siguen buscando en todas.

## 5.52.0 — 01/12/2026
- Presupuestos cada N meses: en 🏷️ Categorías, «El pago es…» admite ahora Bimensual, Trimestral y Semestral además de Mensual y Anual. Pones lo que cuesta cada vez (p. ej. pienso, 60 € cada 2 meses) y la app compara lo gastado en los últimos 2 meses con esos 60 €: el mes que compras el saco ya no salta «presupuesto superado» ni el aviso de gasto disparado. Solo avisa si en esos meses te pasas. En Presupuesto vs. gastado sale con la etiqueta «bimensual» y los meses que abarca.

## 5.51.4 — 01/12/2026
- Inicio (móvil): cuando Gastos muestra la barra de capital amortizado (tras pasar la cuota de la hipoteca) o hay varios tipos de ingreso, Liquidez y Patrimonio ya no quedan tapados por la barra de abajo. La pantalla se compacta lo justo, por pasos: tasas y cálculo del balance más apretados, luego tarjetas algo más justas y, solo si aún no cabe, se oculta el desglose del balance (repite Ingresos y Gastos de arriba). Antes de la cuota puede quedar un hueco encima de la barra.

## 5.51.3 — 01/12/2026
- Gastos divididos: al sincronizar con el banco ya no se vuelve a importar el cargo original entero (100 € partido en 70 + 30 ya no acaba como 70 + 30 + 100). La app reconoce el cargo por la suma de sus partes, aunque el banco le cambie la referencia o la fecha un par de días.
- Si ya se coló alguno, aparece en Movimientos › «⚠ Cargos raros» como duplicado («Este cargo ya lo dividiste en N partes…») para borrarlo.

## 5.51.2 — 01/12/2026
- Patrimonio (móvil, en vertical): con nombres largos (inmueble, vehículos…) la lista se salía por la derecha y cortaba los importes. Ahora el texto largo se corta con «…» y los importes quedan siempre a la vista, con su margen.

## 5.51.1 — 01/12/2026
- Patrimonio (móvil): «Lo que tenéis» se agranda (filas más altas, letra e iconos algo mayores) hasta quedar justo encima de la barra de abajo, con un pequeño margen, como Liquidez y Patrimonio en Inicio. Se ajusta solo a cada pantalla.

## 5.51.0 — 01/12/2026
- Patrimonio › Resumen: cada fila dice en una sola línea corta lo que hay dentro (nº de cuentas y colchón, rentabilidad de las inversiones, el inmueble, los vehículos, la cuota y hasta cuándo, nº de pólizas…).
- Patrimonio: fuera «Lo que tenéis / Lo que debéis / Endeudamiento» de arriba (ya está desglosado debajo). La barra y sus % siguen igual.
- Ordenador: el menú lateral vuelve a mostrar todos los apartados de Patrimonio. En el móvil sigue sin menú de pestañas (se entra desde el Resumen).
- Inicio (móvil): si sobra pantalla, todo baja un poco para que Liquidez y Patrimonio queden justo encima de la barra de abajo, con un pequeño margen. Se ajusta solo al tamaño de cada pantalla.

## 5.50.1 — 01/12/2026
- Patrimonio: fuera el menú de pestañas de arriba (Inversiones, Inmuebles, Vehículos, Deudas, Seguros, Pertenencias, Evolución). Todo se abre desde el Resumen tocando su fila. Dentro de cada apartado, arriba sale «‹ Resumen» para volver, y el botón Patrimonio de la barra de abajo también vuelve al Resumen.
- El buscador (🔍) sigue llevando directo a cada apartado.

## 5.50.0 — 01/12/2026 · Patrimonio › Resumen de un vistazo
- Debajo de «Patrimonio neto de la familia» (sin cambios, salvo que ya no muestra la variación frente al mes anterior: está en Seguimiento), todo el patrimonio en filas compactas, sin tener que ir pestaña por pestaña:
  - Lo que tenéis: liquidez (corrientes, ahorro, anualidades, efectivo), inversiones (aportado y ganancia), inmuebles (cada uno y plusvalía), vehículos (cada uno y depreciación) y pertenencias. Cada fila con su importe y su % del total.
  - Lo que debéis: hipoteca (cuota y fin) y préstamos, con el total de cuotas al mes.
  - Protección y seguimiento: seguros (pólizas y coste) y evolución del patrimonio desde el último cierre.
  - Toca cualquier fila para abrir su apartado. En el ordenador cabe entero en una pantalla; en el móvil, en poco más de una.

## 5.49.1 — 01/12/2026
- Inicio › Presupuesto vs. gastado: solo salen las partidas con presupuesto asignado y con gasto en el periodo. Desaparecen las filas sin presupuesto (subcategorías sin presupuesto, «› general» de una categoría principal y «(sin fijos)» que se quedaba a 0) y las anualidades que no han tenido gasto ese mes.

## 5.49.0 — 01/12/2026 · Informe PDF en 2 páginas
- El informe del botón «📄 Informe» pasa de 4 a **2 páginas**, pensado para que cualquiera entienda de un vistazo cómo vais sin conocer vuestras finanzas.
  - Página 1 · ¿Cómo ha ido el mes?: veredicto en una frase con semáforo (buen mes / justo / en negativo); entró, salió, sobró y ahorrado e invertido, frente al mes anterior; «¿A dónde fue cada euro?» (barra de 100 € repartida entre categorías, ahorro e inversión y lo que queda en cuenta); gasto por categoría con su presupuesto (✓/✗); últimos 6 meses; lo más destacado en lenguaje llano y los 5 gastos más grandes.
  - Página 2 · Lo que tenemos y cómo vamos: patrimonio neto y su cambio desde el último cierre, reparto (cuentas, inversiones, inmuebles, vehículos y deudas), indicadores clave con semáforo y explicación (colchón, ahorro, peso de las deudas, gastos fijos, presupuestos y nota de salud), préstamos (lo que queda, deuda devuelta e intereses del mes), próximos pagos, evolución del patrimonio y un mini glosario.
  - Si algo no cabe (muchos préstamos o vencimientos), se quitan primero la gráfica de evolución y luego los próximos pagos, para que nunca se corte.
  - Fuera del informe: el flujo de caja, las subcategorías, los comercios y el reparto ideal (siguen en la app).

## 5.48.1 — 01/12/2026
- Inversiones: fuera el botón «Simulador». El simulador de interés compuesto está en Futuro › Calculadoras.
- Movimientos: fuera el botón «Regla de nómina» (con el mes de nómina ya no hacía falta). Sigue en Ajustes › Mes de nómina por si alguna vez hay que reaplicarla.

## 5.48.0 — 01/12/2026 · Estadísticas y Calculadoras
- **Análisis › 📊 Estadísticas**: ingresos, gastos y balance por **día, semana, mes o año**, frente al periodo anterior. Gasto medio de los últimos periodos y cuánto se aleja el elegido, gráfico de los últimos 14 días, 12 semanas, 12 meses o 5 años (tocar una barra la elige), gasto por categoría frente al anterior y mayores gastos. Las semanas van de lunes a domingo; mes y año, por mes de nómina.
- **Futuro › Calculadoras** (antes «Simuladores»): todas las calculadoras en un panel por temas. Las que pueden arrancan con vuestros datos, recuerdan lo que escribes y tienen «↺ Valores iniciales».
  - Préstamos y vivienda: hipoteca o préstamo (cuota, intereses y año a año), ¿cuánto me pueden prestar?, amortizar uno de mis préstamos (el simulador de Deudas), amortizar o invertir, orden para pagar deudas (avalancha o bola de nieve), ¿alquilar o comprar? y segundo hogar.
  - Ahorro e inversión: interés compuesto, meta de ahorro e independencia financiera.
  - Vuestra economía: fondo de emergencia, regla 50/30/20 (con vuestro reparto real), reducir ingresos e inflación.
  - Día a día: cambiar de coche, ¿pagar a plazos? (TAE real de una financiación), horas de trabajo y TIN ↔ TAE.
  - Cada calculadora se encuentra también con el buscador (🔍).
- Móvil: la cabecera se ajusta para que «Miñán Sánchez» quepa entero también en pantallas estrechas.

## 5.47.1 — 01/12/2026
- Todo lo que se puede pulsar (tarjetas de Salud financiera y Fondo de emergencia, filas, recuadros…) muestra la mano al pasar el ratón.
- Banco conectado: los movimientos se llaman igual que en el banco, sin el «/TXT/» que añade Enable Banking. Los ya importados se corrigen solos al abrir la app, y las reglas aprendidas con ese prefijo también.

## 5.47.0 — 01/12/2026 · Cargos raros, ocultar números y nombre en el móvil
- **Cargos raros**: la app marca sola con «⚠» los gastos que conviene revisar. No hace falta tocar la base de datos.
  - Posible cargo duplicado: mismo importe, cuenta y comercio en 3 días o menos.
  - Importe inusual en un comercio habitual: más de 2,5 veces lo normal, y al menos 25 € más.
  - Comercio nuevo: la primera vez en los últimos 90 días, desde 30 €.
  - Importe de 40 € o más sin categoría, comisiones o recargos del banco y cargos en moneda extranjera.
  - En Movimientos: la insignia en cada fila (al mantener el ratón encima se ve el motivo) y el filtro «⚠ Cargos raros» en el desplegable de tipos (también vale buscar «raro»). En el menú ⋯, la explicación y «Es normal, quitar aviso», que no vuelve a salir.
  - Inicio: aviso con los cargos raros del periodo y enlace para revisarlos.
- **Modo «ocultar números»** para enseñar la app: botón del ojo en la cabecera, al lado de Recargar. Con el ojo cerrado, todos los importes, porcentajes, km y la nota de salud salen como •••, también en los ejes y etiquetas de los gráficos y en los campos numéricos de los formularios. Se puede ir a todas las secciones. Se recuerda en el dispositivo. El informe PDF, «Exportar para Claude» y el CSV salen siempre con las cifras reales.
- **Móvil**: el nombre de la cabecera queda en dos líneas, con «PATRIMONIO» pequeño (y la versión) arriba y «Miñán Sánchez» entero debajo.

## 5.46.0 — 01/12/2026 · Comparar periodos, mi inflación, coste por km y etiquetas
> **Base de datos:** ejecuta entero `sql/esquema_completo.sql` (bloque 18: etiquetas en movimientos y km de los vehículos).
> **IPC:** lanza una vez en GitHub *Actions › IPC (INE) › Run workflow*; después se actualiza solo cada viernes.
- **Etiquetas en los movimientos** (#vacaciones, #coche, #bautizo…), aparte de la categoría. Se ponen al editar un movimiento (con las ya usadas para tocar) o desde el menú ⋯ › Etiquetas. Salen en la lista y se pueden buscar escribiendo #etiqueta.
  - Inicio: recuadro «Etiquetas» con lo gastado por cada etiqueta en el mes o periodo elegido (descontando lo devuelto por Bizum). Al tocar una, sus movimientos (del periodo o de todos los meses) y opción de renombrarla.
- **Análisis › Comparar**: un mes, un trimestre o un año frente al anterior o frente al mismo del año pasado. Ingresos, gastos y balance, lo que más ha cambiado y cada categoría con sus subcategorías. Si el periodo está en curso, compara solo hasta el mismo punto.
- **Análisis › Mi inflación**: vuestro IPC (el IPC del INE de cada grupo ponderado con lo que de verdad gastáis), frente al IPC oficial, cuántos euros al año os cuesta la subida de precios y, cuando haya historial de hace un año, cuánto ha cambiado vuestro gasto grupo a grupo. Hipoteca, préstamos e impuestos no cuentan (el IPC tampoco). Sin datos del INE se puede escribir el IPC a mano.
  - Nueva tarea de GitHub `ipc.yml` (scripts/ipc.mjs): descarga del INE la tasa anual nacional, general y por grupos, encadenando la base 2021 y la nueva base 2025.
- **Vehículos › Coste por km**: combustible, seguro, ITV, taller, impuesto y otros entre los km recorridos, con su reparto y el coste con depreciación.
  - Repostajes y otros gastos: los movimientos con la etiqueta del vehículo (por defecto, su nombre: #coche). ITV y taller salen del libro de mantenimiento (sin contar dos veces el mismo pago); seguro e impuesto anuales se prorratean.
  - Botón «Km» para apuntar los km de hoy; en la ficha, los km y la fecha de cuando empezaste a llevar la cuenta.

## 5.45.2 — 01/12/2026
- Selector de fechas: el año arranca en el año en curso y ofrece solo 10 años arriba y abajo (más el de la fecha guardada si queda fuera). «Otro año…» abre el rango amplio para fechas antiguas o muy futuras.

## 5.45.1 — 01/12/2026
- Aportaciones periódicas: al cambiar el día (o el importe) del plan, la aportación de este mes ya registrada se adapta. Si su nuevo día aún no ha llegado, se quita y se registra sola ese día; si ya pasó, se corrige su fecha e importe.
- Al borrar una aportación periódica, la app avisa de que ese mes no se volverá a registrar y sugiere cambiar el día del plan si solo era un día equivocado.

## 5.45.0 — 01/12/2026 · Conciliar inversiones y dividir movimientos
- Inversiones: botón «⚖️ Conciliar con el bróker». Pones el valor real que te muestra el bróker y la app ajusta las participaciones de cada producto en la misma proporción para que cuadre; desde ahí sigue subiendo y bajando cada día con el precio de cada fondo/ETF. Queda guardado en el histórico de valoraciones.
- Movimientos: nueva opción «✂️ Dividir en varias categorías» (menú ⋯ del movimiento y botón al editarlo). Reparte un cargo en varias partes con su categoría; la primera parte se ajusta sola para que cuadre el total y el saldo no cambia. Si era un traspaso entre cuentas, pasa a ser gasto/ingreso y se borra su otra mitad.

## 5.44.0 — 30/11/2026 · Transferencias sin duplicar
- Transferencias entre cuentas: la misma transferencia ya no cuenta dos veces aunque llegue por varias vías (a mano, aportación periódica, Excel de una u otra cuenta, banco conectado) y cada banco la feche con hasta 4 días de diferencia.
  - Banco conectado y Excel: si la transferencia ya estaba apuntada, se marca como duplicada en vez de crearla otra vez; si la cuenta de destino ya tenía ese dinero (como ingreso importado o pata suelta), se enlaza en lugar de crear otra entrada.
  - Al apuntarla a mano: si ya existe (o una de sus patas), la app pregunta si es la misma y la enlaza sin duplicar.
  - Revisar mis datos avisa de transferencias que parecen apuntadas dos veces.
- Inicio › Presupuesto vs. gastado: solo salen categorías con presupuesto asignado (y con gasto).

## 5.43.3 — 30/11/2026
- Face ID: ya no se pide dos veces al abrir tras una actualización. Si llega una versión nueva mientras está la pantalla de Face ID, la app espera a que desbloquees y recarga sin volver a pedirlo.

## 5.43.2 — 30/11/2026
- Presupuestos: fuera el aviso de «categorías del árbol recomendado». Se mantiene el buscador «¿Dónde meto este gasto?».

## 5.43.1 — 30/11/2026
- Presupuestos: las categorías salen plegadas; al tocar una se despliegan u ocultan sus subcategorías (se recuerda). Botón «Desplegar / Plegar todo».

## 5.43.0 — 30/11/2026 · Ordenar arrastrando
- Cuentas, cuentas de inversión, productos de cada cuenta de inversión, categorías y subcategorías se ordenan manteniendo pulsado y arrastrando con el dedo (o el ratón) hasta su sitio. Se guarda al soltar.
- Desaparece el campo «Orden» de los formularios; lo nuevo se añade al final.

## 5.42.1 — 30/11/2026
- Cierre de mes: al categorizar un movimiento ya no se guarda al elegir la categoría principal; se puede elegir la subcategoría y entonces se guarda. Si se quiere dejar solo con la categoría, botón ✓.

## 5.42.0 — 30/11/2026 · Categoría en dos pasos
- Al apuntar o clasificar un movimiento (gasto rápido, editar, importador, reglas…) la categoría se elige en dos desplegables cortos: Categoría y Subcategoría (solo las de esa categoría).
- Un gasto solo muestra categorías de gasto y un ingreso solo las de ingreso; al cambiar el tipo se actualiza.

## 5.41.4 — 30/11/2026
- Face ID: se pide una sola vez al abrir. La propia ventana de Face ID ya no cuenta como «salir de la app», y un desbloqueo reciente vale aunque la app se recargue al instalar una versión nueva.

## 5.41.3 — 30/11/2026
- Cuentas: el campo «Orden» de cada cuenta decide su posición (antes mandaba el tipo de cuenta y el orden no movía nada).

## 5.41.2 — 30/11/2026
- Inicio y Movimientos muestran siempre el mes de nómina en curso, también cuando la nómina llega mientras la app está abierta (p. ej. desde el banco).
- Fondo de emergencia: cuenta solo el saldo de la cuenta FEMER / «Fondo de emergencia» (se puede elegir otra al tocar la tarjeta).

## 5.41.1 — 30/11/2026
- Banco conectado: si la autorización llegó pero no se lanzó la descarga, aviso con «Completar conexión»; y opción de pegar el enlace de vuelta del banco si se abrió en otra ventana o navegador.

## 5.41.0 — 30/11/2026 · Banco conectado (open banking)
- Nueva conexión con el banco vía Enable Banking (PSD2, solo lectura; gratis para uso personal): una tarea de GitHub descarga movimientos y saldos dos veces al día.
- Al abrir la app, los movimientos nuevos de cada cuenta enlazada se clasifican con vuestras reglas (Bizum, nómina, transferencias) y se guardan solos; sin duplicar lo que ya estaba (Excel o a mano).
- Ajustes › Banco conectado: conectar/renovar, enlazar cada cuenta del banco con la de la app, saldo del banco frente al de la app («Igualar al banco»), actualizar ahora y aviso antes de que caduque el permiso (180 días).
- SQL: bloque 17 (tablas banco_cuentas y banco_mov).

## 5.40.3 — 30/11/2026
- Ordenador: la página vuelve a ocupar su ancho centrado de siempre con el menú escondido; menú algo más ancho para que «Qué ha pasado» se lea entero.

## 5.40.2 — 30/11/2026 · Menú lateral del ordenador
- Se esconde en el borde izquierdo y aparece al acercar el cursor (la página usa todo el ancho).
- Cada sección en su bloque, con la pregunta como subtítulo pequeño en la misma línea y las pestañas colgando de una guía vertical.
- Sin buscador en el ordenador (el menú ya lo enseña todo); Ctrl/⌘ K sigue funcionando.

## 5.40.1 — 29/11/2026
- Inicio: ya no aparece el aviso «mes cerrado · Ver resumen»; el resumen está en Inicio › Cierre de mes.

## 5.40.0 — 29/11/2026 · Bloqueo con Face ID
- Ajustes › Bloqueo con Face ID (Touch ID o huella en otros dispositivos): pide la cara al abrir la app y al volver tras el tiempo elegido (al salir, 1, 5 o 15 minutos). La biometría no sale del dispositivo (WebAuthn, como las llaves de acceso). Se activa por dispositivo; si falla, «Entrar con la contraseña».

## 5.39.4 — 29/11/2026
- Inicio › Presupuesto vs. gastado: solo salen las categorías con gasto en el periodo (el total de presupuesto sigue contando todas).

## 5.39.3 — 29/11/2026
- Inicio (móvil): tarjetas con su relleno original; Liquidez y Patrimonio quedan justo encima de la barra de menú.

## 5.39.2 — 29/11/2026 · Inicio entero de un vistazo
- Móvil: pestañas más compactas, el rango del mes de nómina dentro del botón del mes y tarjetas algo más ajustadas: Liquidez y Patrimonio vuelven a verse sin desplazar (≈85 px recuperados).

## 5.39.1 — 29/11/2026
- Inicio: quitada la pestaña «Calendario»; se abre con el botón 📅 del selector de periodo (y desde «Ir a…»).

## 5.39.0 — 29/11/2026 · Nueva estructura, sin laberintos
- 4 secciones, cada una responde a una pregunta y muestra siempre sus pestañas:
  - Inicio (¿cómo vamos?): Resumen · Calendario · Análisis · Cierre de mes.
  - Movimientos (¿qué ha pasado?): Movimientos · Presupuestos · Te deben.
  - Patrimonio (¿qué tenemos?): Resumen · Inversiones · Inmuebles · Vehículos · Deudas · Seguros · Pertenencias · Evolución (antes ocultas tras los recuadros).
  - Futuro (¿qué viene?): Vencimientos · Metas y previsión · Proyección · Simuladores · Notas.
- Calendario, Cierre de mes, Te deben y Simuladores pasan a ser pestañas propias.
- «+» abre un menú: gasto, ingreso, transferencia, importar extracto, vencimiento, meta, seguro o nota.
- «Ir a…» (lupa arriba o Ctrl/⌘ K): busca cualquier pantalla o acción (anualidades, informe, ITV, chequeo…).
- Ordenador ancho: menú lateral fijo con todas las secciones y pestañas a la vista.

## 5.38.1 — 29/11/2026 · Informe PDF directo y oscuro
- El informe se genera directamente, sin vista previa ni pantallas sin salida. En iPhone aparece «Informe listo» con el botón «Guardar o compartir» (Archivos, WhatsApp, Mail…); en el ordenador se descarga.
- Diseño oscuro en las 4 páginas, gráficas incluidas.

## 5.38.0 — 29/11/2026 · Análisis e informe PDF
- Planificar › Análisis (nuevo), con cuatro secciones:
  - Salud financiera: puntuación 0-100 (ahorro, endeudamiento, fondo de emergencia, presupuestos, gastos fijos e inversión) con consejo por componente; reparto ideal frente al real (editable); coste de vida mínimo y real e independencia financiera (regla del 4 %).
  - Comercios: gasto de 12 meses por comercio con veces, frecuencia semanal, ticket medio, % y tendencia.
  - Hijos: lo que cuestan (año, media mensual, por subcategoría) y su patrimonio con objetivo y aportación necesaria.
  - Simuladores: amortizar o invertir, cambiar de coche, reducir ingresos (jornada/excedencia) y segundo hogar.
- Inicio: una sola línea con la puntuación de salud financiera (enlaza al análisis).
- Informe PDF del periodo elegido (botón 📄 en Inicio y en Análisis): 4 páginas A4 con KPIs, gráficas, conclusiones automáticas, categorías frente a presupuesto y periodo anterior, flujo de caja, mayores gastos, comercios, reparto ideal, patrimonio, préstamos, salud financiera y vencimientos.

## 5.37.0 — 29/11/2026 · Vencimientos y fondo de emergencia
- Planificar › Vencimientos: calendario único con renovaciones de seguros, ITV y revisiones, fin de garantías, pagos previstos, última cuota de préstamos y metas, más los vencimientos propios que añadáis (fin de permanencia, IBI, DNI…). Filtros por tipo, avisos por urgencia y botón para llevarlos al calendario del iPhone (.ics con aviso previo y el día antes).
- Inicio: tarjeta «Fondo de emergencia» encima de los datos del año: meses de gastos esenciales que cubre la liquidez disponible (sin anualidades ni inversiones), barra hacia el objetivo y lo que falta. Al tocarla: cómo se calcula, objetivo (3–12 meses) y qué categorías son esenciales.

## 5.36.0 — 29/11/2026 · Guía de categorías
- Presupuestos: buscador «¿Dónde meto este gasto?» (escribe qué es o dónde lo compraste y te dice categoría y subcategoría).
- Guía completa: árbol detallado de 17 categorías de gasto y 5 de ingreso con qué incluye cada subcategoría, y reglas de oro para no dudar.
- «Completar mis categorías»: crea solo las que falten del árbol; nunca borra, mueve ni renombra las vuestras.

## 5.35.3 — 29/11/2026 · Coste mensual de seguros
- Seguros: nuevo recuadro «Coste mensual total» junto al coste anual: lo que hay que pasar cada mes a la cuenta de anualidades (1/12 de las pólizas anuales, semestrales o trimestrales). Las pólizas que ya se pagan cada mes se indican aparte porque se cargan directas.

## 5.35.2 — 28/11/2026 · Flujo de caja más grande
- Ampliado: el diagrama ocupa todo el hueco disponible y queda centrado en alto; el panel de detalle de la derecha es más estrecho.
- Las etiquetas ocupan solo lo que mide su texto, así las franjas entre ingresos y gastos son mucho más largas (también en la tarjeta de Inicio).

## 5.35.1 — 28/11/2026 · Flujo de caja en horizontal
- Flujo de caja ampliado optimizado para el móvil en horizontal: el diagrama ocupa todo el alto y el detalle sale en un panel a la derecha. Se redibuja solo al girar el móvil, conservando lo seleccionado.

## 5.35.0 — 28/11/2026 · Gráficos a pantalla completa
- Botón ⤢ en «¿Dónde va vuestro dinero?» y en «Flujo de caja» para verlos a pantalla completa.
- Flujo de caja ampliado: toca un ingreso, un destino o una franja para resaltarla y ver su importe, a qué destinos se reparte y sus movimientos.
- Círculos ampliados: toca un sector o la leyenda para ver importe, % de lo ingresado y del total, y sus movimientos.

## 5.34.0 — 27/11/2026 · Flujo de caja
- Inicio: nuevo diagrama «Flujo de caja» (Sankey, estilo Monarch) bajo los gráficos circulares: de dónde entra el dinero y a qué categorías de gasto, cuentas de ahorro/inversión y saldo va, con importe y % de cada flujo. Si se gasta más de lo ingresado aparece «Del saldo que había».

## 5.33.1 — 27/11/2026 · Exportación lista para analizar
- Las medias ya no cuentan meses sin ingresos registrados (el primer mes a medias las hundía); se marcan como «fuera de medias».
- Gasto por categoría con % del gasto total y desviación de la media frente al presupuesto.
- Deudas: dato del banco y, de los últimos 12 meses, cuánto se pagó en intereses y cuánto en capital.
- Vehículos: seguro real de sus pólizas e importe de mantenimiento de los últimos 12 meses (antes salía 0 €).
- TIR de inversiones avisa cuando hay menos de un año de historia.
- Nueva sección «Calidad de los datos» (duplicados, sin categoría, préstamos que no cuadran…).
- Cada exportación guarda sus indicadores; la siguiente incluye «Cambios desde la última exportación».
- Nuevo botón «Movimientos CSV» con todos los movimientos (fecha, mes de nómina, categoría, subcategoría, cuenta, importe…).
- Secciones numeradas sin huecos.

## 5.33.0 — 27/11/2026 · Exportar para Claude
- Ajustes: nueva tarjeta «🤖 Exportar para Claude». Genera un informe con toda la foto financiera (patrimonio, cuentas, inversiones y productos, inmuebles, vehículos, deudas, 12 meses de ingresos, gastos y ahorro, gasto por categoría frente al presupuesto, seguros, metas, partidas previstas, recibos recurrentes y evolución del patrimonio) listo para analizarlo con Claude.
- «Compartir» abre el menú del iPhone para mandar el archivo directamente a la app de Claude; «Copiar texto» lo deja en el portapapeles. Opción para incluir los movimientos de los últimos 3 meses.
- No incluye datos identificativos: ni IBAN, ni matrículas, ni nº de póliza, ni direcciones, ni referencias catastrales.

## 5.32.1 — 27/11/2026 · Orden de Planificar
- Seguros pasa a ser la segunda pestaña de Planificar, justo después de Presupuestos.

## 5.32.0 — 26/11/2026 · Calendario limpio
- Calendario de gastos rehecho: rejilla del mes completa también en el móvil, cada día con su total y color según lo gastado; al tocar un día se ven sus gastos debajo.
- Nuevo resumen «Lo que dice el mes»: gasto medio por día, días sin gastar, día y semana más caros, día de la semana que más gastáis y en qué se va.

## 5.31.1 — 26/11/2026 · Seguros con céntimos
- Pestaña Seguros: coste anual total, coste mensual y totales por tipo con el importe exacto (antes redondeado a euros).

## 5.31.0 — 26/11/2026 · Un único método: el del banco
- Todos los préstamos calculan los intereses como el banco: pendiente × TIN × días reales entre recibos / 365, redondeado al céntimo. Desaparece el selector TIN/12 · /360 · /365 y la «calibración» automática.

## 5.30.2 — 26/11/2026 · Préstamo de la autocaravana cuadrado
- Se ajusta una sola vez a sus recibos: TIN 8,50 %, días reales entre vencimientos (día 23) / 365, pendiente 44.466,98 € a 23/11/2026. Validado con los 10 recibos reales al céntimo.

## 5.30.1 — 26/11/2026 · Cada cuota con su interés y capital reales
- Hipoteca: se ajusta una sola vez a los recibos de Unicaja (TIN 1,90 %, días reales/365, pendiente 112.808,32 € a 01/11/2026).
- Las cuotas anteriores al dato del banco ya no se estiman con una media: se reconstruyen hacia atrás desde ese pendiente con la regla del banco, así cada cargo tiene su interés y su capital exactos (validado con 15 recibos reales, diferencia ≤ 1 céntimo). Esto corrige el «capital amortizado» de Inicio y Patrimonio.

## 5.30.0 — 26/11/2026 · Intereses calculados como el banco
- Préstamos con «Días reales / 360» (o /365): los intereses de cada recibo se calculan con los días entre vencimientos (p. ej. del 1 al 1), no entre fechas de cargo, y se redondean al céntimo cada mes, igual que el banco. Validado céntimo a céntimo con 15 recibos reales de Unicaja (TIN 1,875 %).
- La previsión de cuotas futuras y el tramo teórico de la tabla usan el mismo método.

## 5.29.2 — 26/11/2026 · Mes en curso en la tabla de amortización
- La tabla ya no se salta el mes actual cuando su cargo aún no está registrado: aparece como «por cobrar» y se puede comparar con el banco.

## 5.29.1 — 26/11/2026 · Menos ruido en Deudas
- Quitada la tarjeta «Cuotas desde el último dato del banco» (lo cubre la tabla de amortización). Se mantienen los avisos de cuadre; el botón para actualizar el pendiente pasa a la tabla.

## 5.29.0 — 26/11/2026 · Tabla de amortización mes a mes
- Deudas: en el detalle de cada préstamo, tabla francesa completa por años (nº de cuota, mes, día de cobro, cuota, intereses, capital, pendiente) desde la primera cuota hasta la última.
- Columna «Banco»: apuntas el capital del recibo y la app marca ✓ si coincide o la diferencia; se guarda por préstamo y la cabecera cuenta cuántos meses cuadran.

## 5.28.9 — 26/11/2026 · TIN a la vista
- Deudas: cada préstamo muestra su TIN y cómo se calculan sus intereses en la tarjeta («sin TIN ⚠» si falta), y en el detalle junto al nombre.

## 5.28.8 — 26/11/2026 · De dónde sale el capital amortizado
- Detalle de gastos: nueva tabla cuota a cuota con el préstamo, la cuota, los intereses y el capital que calcula la app y cómo lo calcula (TIN, base, dato del banco), para compararla con los recibos.
- Préstamos: aviso si no tienen TIN (la app contaba toda la cuota como capital).

## 5.28.7 — 26/11/2026 · Ajuste fino
- Inicio móvil: Liquidez y Patrimonio suben unos píxeles para no quedar pegados a la barra inferior.

## 5.28.6 — 26/11/2026 · Barra de patrimonio interactiva
- Patrimonio: al tocar un tramo de la barra (o su nombre en la leyenda) se resalta y aparece su % con un decimal y su importe sobre lo que tenéis; al volver a tocarlo se quita.

## 5.28.5 — 26/11/2026 · Inicio móvil a medida
- Móvil: se devuelve el relleno de las tarjetas (unos 26 px) para que Liquidez y Patrimonio queden justo encima de la barra inferior, sin hueco.

## 5.28.4 — 26/11/2026 · Inicio móvil: ajuste mínimo
- Se deshace la compactación fuerte de la 5.28.3: vuelven los tamaños de antes y solo se recorta un poco el relleno y la separación (unos 40 px en total). Vuelve la leyenda de la barra de gastos.
- Corregido: la flecha › de la tarjeta de gastos ya no se monta sobre la barra.

## 5.28.3 — 26/11/2026 · Inicio compacto en el móvil
- Móvil: Inicio más compacto (aviso de cierre, periodo y tarjetas con menos relleno y cifras algo más pequeñas) para que en un iPhone 16 Pro Max se vea hasta Liquidez y Patrimonio sin desplazarse.

## 5.28.2 — 26/11/2026 · Balance más compacto
- Inicio › Balance: la cuenta (Ingresos − Gastos) queda pegada a la cifra, sin el hueco de antes.

## 5.28.1 — 26/11/2026 · Inicio: periodo, gastos y balance
- Selector de periodo rediseñado: una sola tarjeta con el mes (‹ ›), su rango y el calendario arriba, y los periodos como pastillas (Mes · 2 · 3 · 6 meses · Año · Rango); en el móvil caben todas en una fila.
- Gastos en una sola tarjeta: en grande lo que ha salido de las cuentas y debajo el gasto sin capital amortizado, con una barra que separa gasto y capital.
- Ingresos muestra de dónde vienen (principales categorías).
- Balance vuelve a ocupar el doble, con la cuenta Ingresos − Gastos = Balance.

## 5.28.0 — 26/11/2026 · Revisión completa
- Nuevo: Ajustes › **Revisar mis datos**. Repasa tus datos reales y avisa de duplicados, transferencias sin pareja o descuadradas, devoluciones huérfanas o mayores que el gasto, gastos en positivo sin vincular, ingresos negativos, movimientos de cuentas o categorías borradas, sin categoría, con fecha futura, imputados a meses lejanos o que no suman al saldo, cuentas del día a día en negativo y préstamos que no cuadran. Cada aviso lleva al movimiento o préstamo.
- Corregido: la garantía de las pertenencias salía un día antes (desfase horario de España).
- Corregido: Inicio, el cierre de mes y las explicaciones ya no muestran un último día del mes de nómina inventado mientras no llega la siguiente nómina («27/10 – próxima nómina»).
- Revisado sin errores: todas las pestañas en ordenador y móvil, claro y oscuro (sin errores, sin NaN, sin desbordes) y las cuentas cruzadas (gastos = operativos + capital, presupuesto = gastos, gastos + ahorro = ingresos, patrimonio = activos − deudas).

## 5.27.5 — 26/11/2026 · Préstamos: capital pendiente que cuadra con Inicio
- Las amortizaciones anticipadas registradas después del último dato del banco ya bajan el capital pendiente (antes solo lo hacían si al registrarlas se marcaba «actualizar el préstamo»), y aparecen en la tabla de cuotas.
- Si dos préstamos comparten la categoría de la cuota, cada cargo se asigna al de cuota más parecida (antes los dos contaban el mismo cargo y el pendiente bajaba el doble).
- Cada préstamo avisa de lo que puede descuadrar Inicio y el pendiente: cuota sin categoría vinculada, cuotas sin cargo registrado («estimadas»), cargos mayores que la cuota en esa categoría, categoría compartida y amortizaciones pagadas sin registrar. En la lista, «⚠ revisar».

## 5.27.4 — 26/11/2026 · Barra de abajo fija en el iPhone
- Móvil: la barra de navegación inferior ya no se desplaza al llegar al final de la página (se desactiva el rebote de iOS y la barra va en su propia capa).

## 5.27.3 — 26/11/2026 · Seguros al mes
- Seguros: cada póliza muestra en grande lo que equivale al mes; bajo el coste anual total sale el total al mes, y cada grupo por tipo indica €/mes y €/año.

## 5.27.2 — 26/11/2026 · Mayores gastos netos de devoluciones
- Inicio › Mayores gastos: se ordenan por lo que de verdad habéis pagado, restando las devoluciones vinculadas (Bizum) y lo pendiente de cobrar. Debajo del importe se ve cuánto pagaste y cuánto te devolvieron. Las devoluciones ya no aparecen en la lista.

## 5.27.1 — 26/11/2026 · Fechas por día, mes y año
- Todos los formularios (y el registro rápido) eligen la fecha con tres desplegables independientes: día, mes y año (de 1940 a 40 años vista), más un botón «Hoy». Si eliges un día que no existe en ese mes (31 de febrero), se ajusta solo al último día.

## 5.27.0 — 26/11/2026 · Formulario de seguros según el tipo
- Seguros: al elegir el tipo, el formulario solo muestra lo que tiene sentido. Vehículo: vehículo asegurado, valor del vehículo y franquicia. Hogar: vivienda, continente, contenido y franquicia. Salud, vida, mascota, decesos, accidentes, viaje y RC: sus propios campos y textos de ayuda. Al guardar, lo que no corresponde al tipo se vacía.

## 5.26.9 — 26/11/2026 · Pertenencias en «Lo que tenéis»
- Patrimonio: el recuadro de Pertenencias pasa de «Seguimiento» a «Lo que tenéis», junto a liquidez, inversiones, inmuebles y vehículos, con la venta estimada y el coste de reponerlo todo. Sigue sin sumar al patrimonio neto.

## 5.26.8 — 26/11/2026 · Movimientos que no sumaban al saldo
- Un movimiento apuntado a mano después de conciliar una cuenta, pero con fecha anterior a la conciliación, no suma al saldo (se entiende que el saldo real ya lo incluía). Ahora se ve: la fila lleva «no suma al saldo» y, al abrir la cuenta, un aviso con la lista y el botón «Que cuenten en el saldo» para corregirlo en un toque.

## 5.26.7 — 26/11/2026 · Gastos totales y sin capital, cada uno en su tarjeta
- Inicio: fila de cuatro tarjetas iguales: Ingresos · Gastos (todo lo salido de cuenta) · Gastos sin capital · Balance (más compacto, con ingresos − gastos debajo).
- Detalle de gastos/ingresos: cada categoría ocupa una fila de la misma altura (nombre y, debajo, nº de movimientos y devoluciones o capital), con las barras alineadas y separadores finos.

## 5.26.6 — 26/11/2026 · Gastos con y sin capital
- Inicio: la tarjeta de gastos muestra los gastos operativos (grande) y, debajo, el total salido de cuenta con el capital amortizado que incluye.
- Detalle de gastos/ingresos: las barras por categoría quedan alineadas (columnas de ancho fijo).

## 5.26.5 — 26/11/2026 · Actualizar cartera
- Inversiones: botón «⟳ Actualizar cartera» que lanza en el momento la tarea «Precios diarios» de GitHub, espera a que termine (1-2 min) y recarga los datos. La primera vez pide un token de GitHub (solo permiso de Actions sobre finanzasMS) que se guarda únicamente en ese dispositivo.

## 5.26.4 — 26/11/2026 · Ver los movimientos de cada partida del presupuesto
- Inicio › Presupuesto vs. gastado real: al pulsar una partida se abren todos sus movimientos del periodo (o del año, si es anual), con lo gastado, lo devuelto por Bizum, lo pendiente de cobrar y el total que cuenta en el presupuesto, que cuadra con la fila.

## 5.26.3 — 26/11/2026 · Presupuesto con los Bizum por cobrar
- Inicio › Presupuesto vs. gastado real: lo que te deben de un gasto compartido (Bizum pendiente) ya no cuenta como gastado; debajo de lo gastado aparece «↩ X € por cobrar». Las devoluciones ya cobradas y vinculadas al gasto seguían descontándose.

## 5.26.2 — 26/11/2026 · Último movimiento cargado
- Movimientos: antes de la lista, dos recuadros con la fecha del último movimiento de la cuenta principal y del efectivo (hace cuántos días, concepto e importe), para saber desde qué día retomar la carga. Si pasa de una semana, se resalta en ámbar. Al pulsarlo, se filtra la lista por esa cuenta.

## 5.26.1 — 20/11/2026 · Notas sin IA
- Notas sin resumen por IA: cada tarjeta muestra el principio del texto. Se quita la tarea «Resumen de notas» y las columnas de resumen del bloque 16.

## 5.26.0 — 20/11/2026 · Notas con resumen por IA
- Nueva pestaña Planificar › Notas: notas de texto libre (título opcional), de la más nueva a la más antigua, con buscador, autor y fecha. Al pulsar una se lee entera y se puede editar o eliminar.
- Cada nota lleva un resumen breve hecho por IA. Lo genera la tarea de GitHub «Resumen de notas» (cada 10 minutos, `scripts/notas.mjs`); si cambias el texto, se vuelve a resumir. Mientras llega se ve el principio de la nota.
- **Base de datos:** ejecutar `sql/esquema_completo.sql` (bloque 16, tabla `notas`).
- **GitHub:** añadir el secreto `ANTHROPIC_API_KEY` (Settings → Secrets and variables → Actions). Sin él, las notas funcionan pero sin resumen.

## 5.25.2 — 19/11/2026 · + centrado dentro del círculo
- Ordenador: el símbolo + queda exactamente en el centro del círculo verde (heredaba el relleno de las pestañas).

## 5.25.1 — 19/11/2026 · + centrado
- Ordenador: el botón + queda exactamente en el centro de la barra de secciones.

## 5.25.0 — 19/11/2026 · Foto de perfil y barra del ordenador como la del móvil
- Ordenador: Ajustes sale de la barra y se abre desde el círculo del usuario; el botón verde + para añadir movimientos va en medio de la barra (desaparece «+ Añadir» de la cabecera).
- Foto de perfil: en Ajustes › Tu cuenta, cada usuario puede subir su foto (se recorta en cuadrado y se reduce); aparece en el círculo de arriba en todos sus dispositivos. También se puede quitar.

## 5.24.4 — 19/11/2026 · Cuentas con el logo de su banco
- Cada cuenta muestra el logo de su entidad (Unicaja, MyInvestor, Trade Republic y los bancos habituales), deducido del campo «Entidad» o, si está vacío, del nombre de la cuenta. El efectivo lleva una hucha rosa.
- Tarjetas rediseñadas: logo a la izquierda, nombre y entidad al lado y el saldo grande debajo.

## 5.24.3 — 19/11/2026 · Orden con una flecha
- Movimientos: el orden por fecha se cambia con un botón de flecha (↓ más recientes primero, ↑ más antiguos primero), a la izquierda de «Regla de nómina».

## 5.24.2 — 19/11/2026 · Mes de nómina sin adivinar el día de cobro
- El mes de nómina en curso no tiene fecha de fin hasta que llega la siguiente nómina: todo lo anterior a ese cobro cuenta en el mes («desde el 29/10»). Los meses ya cerrados muestran su rango real.
- El periodo aparece debajo del nombre del mes, sin juntarse.
- Movimientos vuelve a ordenarse de más reciente a más antiguo (la nómina queda abajo), con un botón para invertir el orden que se recuerda.

## 5.24.1 — 19/11/2026 · Movimientos por mes de nómina
- Movimientos muestra el mes de nómina elegido completo: desde el día en que entra la nómina hasta el día antes de la siguiente (por ejemplo, del 27/10 al 26/11), con las fechas bajo el nombre del mes.
- Con un mes elegido, el orden es cronológico: primero la nómina y después los gastos. Con «Todos los meses», lo más reciente primero.
- Al abrir la app, Movimientos arranca en el mes de nómina en curso.

## 5.24.0 — 19/11/2026 · ¿Dónde va vuestro dinero?
- Inicio: la tarjeta del gráfico circular muestra el 100 % de lo ingresado en el periodo. A la izquierda, los gastos por categoría; a la derecha, lo aportado a cada cuenta de ahorro e inversión, lo apartado para anualidades y lo que queda en cuenta.
- Debajo de cada gráfico, su lista con el % de los ingresos: a la izquierda con el % delante; a la derecha con el % al final.

## 5.23.9 — 19/11/2026 · Gastos en % de los ingresos
- Inicio: el gráfico circular de gastos indica junto a cada categoría qué % de los ingresos del periodo elegido se ha llevado.

## 5.23.8 — 19/11/2026 · Barra «Patrimonio › Apartado» en su sitio
- Corregido: en los apartados de Patrimonio la barra para volver quedaba encima del contenido y tapaba el título (efecto secundario del bloqueo de desplazamiento lateral de la 5.23.7).
- Pertenencias: el aviso del seguro de hogar se lee de corrido.

## 5.23.7 — 19/11/2026 · Pertenencias y formularios
- Pertenencias: la garantía ya no aparece en cada fila; se ve al abrir la pertenencia.
- Ningún formulario ni ventana se puede desplazar de lado en el móvil.

## 5.23.6 — 19/11/2026 · Presupuestos primero
- Presupuestos es la primera pestaña de Planificar, por delante de Previsión y metas.
- En las subcategorías el importe va junto al lápiz, sin dejar el hueco del +.

## 5.23.5 — 19/11/2026 · Presupuestos en el móvil
- Los botones +, editar y eliminar ya no se montan sobre el importe de la categoría.

## 5.23.4 — 19/11/2026 · Colores de categorías automáticos
- Cada categoría principal tiene su propio color, asignado por la app y sin repetir; sus subcategorías, el mismo color más claro. Los verdes quedan reservados a los ingresos. Ya no se elige el color al editar.
- Presupuestos: botones de editar (lápiz) y eliminar (papelera) a la vista, y + para añadir subcategoría, en lugar del menú ⋯.

## 5.23.3 — 19/11/2026 · Cuentas de un vistazo
- Tarjetas de cuenta con letra más grande y el saldo bien destacado; liquidez total en la cabecera.
- «Cuadra con el banco» y el resumen de anualidades pasan al detalle que se abre al pulsar cada cuenta.

## 5.23.2 — 19/11/2026 · Un solo estilo y cuentas compactas
- Los indicadores de todas las pantallas usan el estilo de Inicio: marca de color arriba y etiqueta en versalitas.
- Movimientos: tarjetas de cuenta más pequeñas y sin botones; al pulsar una cuenta se abre su menú (conciliar saldo, ver sus movimientos, editar, eliminar).

## 5.23.1 — 19/11/2026 · Inicio y Movimientos como antes
- Inicio y Movimientos recuperan el diseño de la 5.22.2 (banner de cierre, tarjetas de cuenta con Conciliar/✎/🗑, regla de nómina en Movimientos, céntimos). El resto de pantallas mantiene la revisión visual de la 5.23.0.

## 5.23.0 — 19/11/2026 · Revisión visual completa
- Sistema visual común: tarjetas de cifras con el mismo borde, sombra y etiquetas en minúscula; importes grandes sin céntimos; cabeceras de tabla alineadas con sus columnas; un solo azul para las acciones principales.
- Escritorio: botón «+ Añadir» en la cabecera (el + flotante queda solo en el móvil). Migas de pan «Patrimonio › Sección» para volver.
- Inicio: aviso de cierre de mes en una línea discreta; balance y variaciones redondeados.
- Movimientos: las transferencias salen una sola vez («A → B»); cada cuenta con menú ⋯ (conciliar, ver movimientos, editar, eliminar) y lo que ha entrado y salido este mes; la regla de nómina pasa a Ajustes.
- Previsión y metas: títulos con explicación, tabla mensual desplazable en el móvil, recurrentes con el icono del comercio y nombres legibles, botones de metas iguales.
- Proyección: supuestos como etiquetas, «Vivir de tus inversiones» en vez de «Libertad financiera» y escenarios, pensión y aceleradores plegados.
- Seguros: sin tarjetas vacías, recibo solo si difiere de la prima y continente/contenido en hogar.
- Inversiones: TIR en gris con menos de un año, leyenda del gráfico en una línea, resumen de precios con la fecha de la última descarga.
- Deudas: fechas «oct 2044», sin «Ahorro por amortizaciones» si es 0.
- Evolución: primero la mensual automática, luego las fotos trimestrales; el formulario de foto plegado al final.

## 5.22.2 — 19/11/2026 · Presupuestos más limpio
- Cada categoría con sus subcategorías en un bloque; el nombre a la izquierda con sus etiquetas debajo (cuota préstamo, fijo…), el importe alineado a la derecha y un único botón ⋯ (editar, añadir subcategoría, eliminar) en lugar de tres botones.
- Total del presupuesto destacado en la cabecera; la nota de anualidades en su propia línea.
- Reglas: cabecera corta y "Categorizar con las reglas" en una franja aparte cuando hay movimientos sin categoría.

## 5.22.1 — 19/11/2026
- Inicio: "Mayores gastos" ya no cuenta los gastos fijos (hipoteca, recibos…).
- Previsión: la **nómina** se detecta sola aunque el banco ponga un concepto distinto cada mes (y sin contar las pagas extra en el importe previsto). Si aun así los ingresos previstos salen a 0, la tarjeta enlaza a "+ Partida" para añadirla a mano.
- Previsión: el aviso de saldo negativo o bajo está bien maquetado (título, meses en etiquetas con su saldo y la recomendación).

## 5.22.0 — 19/11/2026 · Pertenencias
- Nuevo apartado **Pertenencias** en Patrimonio: inventario de lo que hay en cada vivienda (tecnología, electrodomésticos, cocina, muebles, bebé, deporte, herramientas, joyas…). **No suma al patrimonio neto**; se muestra aparte como "Con pertenencias".
- Cada objeto tiene **valor de reposición** (lo que costaría comprarlo nuevo; para el seguro) y **valor de venta estimado**, que se deprecia solo según la categoría (o el que pongas tú).
- **Seguro de hogar**: nuevo campo "Capital de contenido". Para cada vivienda la app comprueba si cubre la reposición de lo que hay dentro y avisa en Inicio si te quedas corto.
- **Garantías**: 3 años desde la compra por defecto (o la fecha que indiques); aviso en Inicio un mes antes de que venzan.
- SQL: bloque 15 (tabla `pertenencias`, columna `seguros.capital_contenido`).

## 5.21.2 — 18/11/2026
- Movimientos: las cuentas de liquidez en una cuadrícula de 2×2 — arriba la cuenta corriente y el efectivo, abajo el fondo de emergencia y la cuenta de anualidades (también en el móvil).

## 5.21.1 — 17/11/2026
- Patrimonio vuelve a sus recuadros en rejilla (Lo que tenéis · Lo que debéis · Seguimiento). El carrusel se queda solo en Alertas y consejos de Inicio.

## 5.21.0 — 17/11/2026 · Carruseles
- **Alertas y consejos** de Inicio en un carrusel infinito, en orden de importancia (alertas, avisos, consejos). Avanza despacio, se para al tocarlo o pasar el ratón y se puede arrastrar.
- **Patrimonio**: los recuadros (liquidez, inversiones, inmuebles, vehículos, hipoteca, préstamos, evolución) en el mismo carrusel justo debajo del reparto del patrimonio, con una etiqueta "Lo que tenéis / Lo que debéis".
- Si las tarjetas caben en pantalla, se quedan quietas. Respeta la opción "reducir movimiento" del sistema.

## 5.20.2 — 17/11/2026 · Selector de mes que funciona en todos los navegadores
- Movimientos: el filtro de mes es ‹ mes › con un selector propio (año y los 12 meses, "Este mes" y "Todos los meses"). Ya no se puede quedar en texto vacío.
- Inicio: el mes del periodo usa el mismo selector.

## 5.20.1 — 17/11/2026 · Vuelve el Inicio anterior, con más aire, y logos reales
- **Inicio**: vuelve el diseño anterior (rejilla de indicadores y "año en curso"), con más espacio entre recuadros y un separador del año más grande y despejado. "Mayores gastos" sigue debajo del presupuesto.
- **Logos de los comercios**: los comercios conocidos (unos 90 con web: Mercadona, Netflix, Iberdrola, Amazon, Repsol, Renfe…) muestran el icono de su propia web; si no carga, la inicial o el icono genérico. Si el concepto trae una web (p. ej. "NETFLIX.COM"), se usa esa. En ⋯ → "Icono de este comercio" puedes escribir la web de cualquier comercio (p. ej. el bar de tu barrio) para usar su logo.

## 5.20.0 — 17/11/2026 · Inicio más tranquilo, iconos de comercios y Ajustes ordenados
- **Inicio**: la misma información en dos tarjetas en lugar de nueve recuadros. Arriba el periodo (Ingresos · Gastos · Balance con su cuenta y las tasas de ahorro e inversión); debajo la situación (Liquidez · Patrimonio neto · Ingresos del año · Patrimonio en el año). Importes sin céntimos en los indicadores.
- **Mayores gastos** debajo del presupuesto también en el ordenador, con el icono de cada comercio.
- **Iconos en cada movimiento**: comercios conocidos (supermercados, plataformas, telefonía, energía, gasolineras, tiendas, transporte, seguros…) con su inicial o su icono; el resto, el icono de su categoría (restaurante, gasolina, luz…). Con ⋯ → "Icono de este comercio" eliges uno (o unas letras y un color) y se aplica a todos sus movimientos.
- **Ajustes**: tarjetas agrupadas (Tu cuenta con la apariencia · App · Mes de nómina · Alertas · Copias · Usuarios · Historial) sin textos de ayuda largos; la conexión con Supabase queda plegada cuando funciona. Fuera la "Rutina recomendada".
- La barra de secciones del ordenador va centrada.

## 5.19.2 — 17/11/2026 · Movimientos: cuentas y lista, nada más
- Las **anualidades** van dentro de la tarjeta de su cuenta (lo que toca pasar este mes y si falta); al tocarla se abre el reparto completo.
- "Te deben" (gastos compartidos) pasa a ser un botón en la cabecera de Movimientos.
- La pestaña queda: todas las cuentas con su saldo y, justo debajo, la lista de movimientos del periodo elegido.

## 5.19.1 — 17/11/2026 · Precio de la vivienda más fino
- El precio de venta se actualiza con la evolución de **tu provincia** (valor tasado del Ministerio de Vivienda, trimestral). Si no hubiera dato provincial, usa la comunidad (INE) y, en último caso, España.
- El €/m² de referencia se toma de tu **código postal** en el portal del notariado (precios reales de compraventa); la app avisa una vez al año para revisarlo.
- Formulario del inmueble más corto: provincia, m², €/m² de tu código postal y poco más. Al editar se ve tu €/m² de referencia y no se pierde la actualización trimestral.
- Nueva tarea de GitHub "Precio de la vivienda" (`.github/workflows/vivienda.yml`, los lunes o a mano).

## 5.19.0 — 17/11/2026 · Patrimonio, inmuebles automáticos, mantenimiento y simulador
- **Patrimonio** abre un **resumen**: patrimonio neto de la familia, en qué está (barra de composición) y recuadros de Liquidez (cuentas, fondo de emergencia, anualidades, efectivo), Inversiones (al cierre del día anterior), Inmuebles, Vehículos, Hipoteca y Préstamos. Cada recuadro abre su apartado y desde ahí "‹ Volver a Patrimonio". Sin pestañas arriba.
- **Seguros** pasa a **Planificar** (junto a Presupuestos y Proyección). **Inmuebles** y **Vehículos** son pestañas separadas.
- **Inmuebles**: el precio de venta se **actualiza solo cada trimestre** con el Índice de Precios de Vivienda del **INE** (segunda mano, por comunidad autónoma). Metes una vez el €/m² de tu zona y la comunidad; la app aplica la evolución oficial de cada trimestre nuevo, guarda el histórico y muestra el cálculo paso a paso. Nuevas **características del piso** (estado, planta, ascensor, exterior, terraza, garaje, año) que ajustan el precio de la zona.
- **Vehículos**: **libro de mantenimiento** por vehículo (fecha, km, qué se hizo, taller, coste, notas) con la **próxima revisión** por fecha o km; avisa en Inicio cuando se acerca o ha vencido y actualiza los km del vehículo.
- **Inversiones**: **simulador de interés compuesto** (botón junto a "+ Cuenta de inversión"): capital inicial, aportación y frecuencia, momento de la aportación, subida anual, duración, rentabilidad, capitalización, comisiones, inflación, IRPF del ahorro 2026 al rescatar, escenarios pesimista/optimista, objetivo (aportación necesaria y años) y tabla año a año. Botón "Usar mi cartera".
- SQL: bloque 14 (tabla `mantenimientos`; columnas de inmuebles `ccaa`, `caracteristicas`, `precio_m2_base`, `fecha_m2_base`, `trimestre_ipv`). Tarea de GitHub: nuevo paso `scripts/vivienda.mjs` (consulta el INE una vez por semana).

## 5.18.0 — 17/11/2026 · Inicio más limpio, calendario y movimientos
- **Inicio (ordenador)** rediseñado con la misma información: el periodo en una sola línea; indicadores en una rejilla alineada de 4 columnas (Ingresos · Gastos · Balance mensual / Tasas · Liquidez · Patrimonio); avisos en dos columnas; gráfico de ingresos vs. gastos más ancho; presupuesto y mayores gastos uno al lado del otro.
- Botón **📅 Calendario** con el emoji de nuevo.
- **Calendario**: celdas del color de la tarjeta (se ve bien en modo oscuro). El gasto del día se marca con una barra lateral y el total en una etiqueta de color (amarillo → rojo según lo alto que sea). En el ordenador cada gasto muestra el concepto completo y el importe debajo.
- La línea de **ahorro** del gráfico Ingresos vs. gastos es blanca en modo oscuro.
- **Movimientos**: las devoluciones (Bizum…) dicen a qué gasto corresponden ("↩ Devolución de Restaurante La Tasca · 07/11 · −200 €") y el gasto original muestra cuánto te han devuelto.
- Botones **+ Cuenta**, **+ Movimiento** y **⇄ Transferencia** iguales, y al lado un **icono para importar el extracto** del banco: pregunta la cuenta y abre el selector de archivo. Ya no hay tarjeta fija "Importar extracto"; la revisión aparece solo al subir un archivo.
- Móvil: filtros sin solapes (buscador arriba, después mes/cuenta y tipo/todos los meses), y en cada movimiento primero **⋯** y después el **importe**, alineado.

## 5.17.1 — 17/11/2026 · Ajustes desde el círculo de usuario
- Ajustes se abre tocando el **círculo de usuario** (arriba a la derecha), que se resalta mientras estás en Ajustes. En el móvil la barra inferior queda con 4 secciones y el **+** en el centro.

## 5.17.0 — 17/11/2026 · Nuevo diseño
- **Navegación en 5 secciones**: Inicio, Movimientos, Patrimonio (inversiones, inmuebles y vehículos, deudas, seguros, evolución), Planificar (previsión y metas, presupuestos, proyección) y Ajustes. En el móvil van en una **barra inferior** con el botón **+** en el centro; dentro de cada sección, sub-pestañas arriba. Recuerda la última sub-pestaña de cada sección.
- **Iconos propios** (SVG, mismo trazo en toda la app) en lugar de emojis en títulos, avisos y botones.
- **Menos texto en todas las pestañas**, con el mismo criterio que el Dashboard: títulos cortos, fuera notas y párrafos explicativos; los subtítulos de los indicadores van en ⓘ. Seguros sin pólizas muestra un único botón para añadir la primera.
- **Botón +**: en el móvil ya no tapa contenido (está en la barra inferior); en el ordenador queda espacio libre al final de la página. Botones pequeños (✎, papelera, ⓘ) más grandes para el dedo.
- **Modo oscuro**: automático según el móvil/ordenador, o fijo en Ajustes → Apariencia (Automático · Claro · Oscuro). Gráficos incluidos.
- Pruebas nuevas: navegación móvil y modo oscuro (25 en total).

## 5.16.0 — 17/11/2026 · Historial de cambios y pruebas automáticas
- **Historial de cambios** (bloque 13 del SQL): la base de datos anota cada alta, cambio o borrado con quién lo hizo y qué campos cambiaron, de forma que no se puede saltar desde la app. No anota la valoración automática diaria de las inversiones ni ajustes internos. Se guarda 2 años.
- ⚙️ Ajustes → **🕘 Historial de cambios**, en lenguaje normal (p. ej. "Tú cambiaste movimiento Mercadona · −120,50 €: categoría Alimentación → Supermercado"), con filtros por tipo y por persona. En el menú ⋯ de cada movimiento: "Ver historial de cambios".
- **Pruebas automáticas** en `tests/` (23 pruebas): sintaxis y versiones; todas las pantallas en ordenador y móvil; cálculos clave (mes de nómina, balance, hipoteca, participaciones, anualidades); flujos (conciliar, calendario, cierre de mes, menú, historial, usuario sin acceso); tarea de precios; y SQL en PostgreSQL real.
- Nuevo flujo `.github/workflows/pruebas.yml`: ejecuta las pruebas en cada cambio y solo publica la web si todas pasan.

## 5.15.0 — 17/11/2026 · Menos ruido
- **Dashboard**: los indicadores muestran solo el dato, más grande; las explicaciones van en ⓘ. Ingresos y Gastos llevan una flecha › para ver los movimientos. El balance mantiene su cuenta en una línea por concepto. El rango del mes de nómina va en una sola línea (📅 27/10 – 26/11).
- Fuera: la tarjeta de movimientos internos y la composición del patrimonio (están en los ⓘ y en sus pestañas), los subtítulos y notas al pie de gráficos, presupuesto y avisos. "Mayores gastos" muestra los 5 primeros y se pueden abrir.
- **Año en curso**: solo las dos cifras; el desglose del aumento de patrimonio va en su ⓘ.
- **Calendario**: sin gastos fijos (hipoteca, alquiler, cuotas…) por defecto, para que el "día de más gasto" sea útil. Casilla para incluirlos.
- **Movimientos (Cuentas)**: lista agrupada por día con el neto diario. Cada fila tiene concepto, categoría · cuenta, importe y un botón ⋯. Al tocar la fila se edita; las demás acciones (imputar a otro mes, gasto compartido, devolución, eliminar) van en el menú ⋯. Ya no se solapan botones en el móvil.

## 5.14.2 — 17/11/2026 · Versión junto al nombre
- La versión de la app aparece en la cabecera justo después de "Patrimonio Miñán Sánchez", también en el móvil.

## 5.14.1 — 17/11/2026 · Corrección del reparto de la aportación
- Si algún producto de la cuenta tenía el % vacío o a 0 (por ejemplo, un fondo al que ya no aportas), la app ignoraba todos los % y repartía la aportación según el valor de cada producto. Ahora siempre usa el % de cada producto, y el que tiene 0 % no recibe nada. Solo si ningún producto tiene % se reparte por valor.
- La tarjeta "Aportación mensual" muestra el % aplicado a cada producto.

## 5.14.0 — 17/11/2026 · Pestaña Inversiones rediseñada
- **Resumen arriba**: valor total, variación del último día, invertido de tu bolsillo, ganancia (€ y %), rentabilidad anual (TIR) y aportación mensual.
- **Avisos solo cuando hace falta**: ISIN sin precio, descarga diaria parada, productos sin participaciones, reparto que no suma 100 % o valor manual antiguo.
- Tarjetas de cuenta más claras (valor, invertido, ganancia, último día y próxima aportación). Distribución en una sola tarjeta con pestañas Producto / Clase / Región. Precios automáticos y planes, en un desplegable.
- **Detalle de cuenta**: tabla de productos con reparto de la aportación (% y €/mes), participaciones actuales (incluidas las compradas desde la fecha indicada), precio con variación del día, valor y peso real frente al reparto elegido.
- **Aportación mensual**: cuántas participaciones compra cada mes en cada producto. **Últimas compras**: participaciones y precio de cada aportación.
- Las aportaciones mensuales se convierten solas en participaciones según el % de cada producto, y actualizan tanto lo invertido como el valor de la cartera.

## 5.13.0 — 17/11/2026 · Valor de las inversiones automático por ISIN
- Tarea diaria en GitHub Actions (`.github/workflows/precios.yml` + `scripts/precios.mjs`): descarga el precio de cierre de cada ISIN de tus productos desde EODHD (clave gratuita) o Yahoo Finance, y lo guarda en la tabla `precios`. Se ejecuta de lunes a viernes por la noche (ETF y acciones) y a primera hora del día siguiente (valor liquidativo de los fondos). También se puede lanzar a mano.
- Cada producto admite **participaciones** y su fecha. Valor = participaciones × último precio. Las aportaciones y retiradas posteriores se convierten solas en participaciones al precio de su día, repartidas según el % de cada producto.
- Al abrir la app, las cuentas con todos sus productos valorables actualizan solas su valor de mercado y guardan una valoración diaria (gráficos y TIR al día).
- Tarjeta "📡 Precios automáticos" en Inversiones: último precio de cada ISIN, fuente, errores y guía de activación.
- Requiere ejecutar `sql/esquema_completo.sql` (bloque 12) y configurar 3 secretos en GitHub.

## 5.12.0 — 17/11/2026 · Cierre de mes guiado
- Al empezar un mes de nómina, el Dashboard propone **cerrar el anterior** (📋 Empezar cierre). Pasos:
  1. Movimientos al día hasta el último día del mes.
  2. Saldos cuadrados con el banco (con botón Conciliar en cada cuenta).
  3. Todo categorizado (se elige la categoría desde la propia lista).
  4. Dinero que te deben de gastos compartidos.
  5. Traspasos: lo que sobró y sigue sin mover, con botón que prepara la transferencia a ahorro con el importe exacto, y la aportación del mes a anualidades.
  6. Capital pendiente de los préstamos comparado con el recibo.
  7. Valor de las inversiones.
- Los pasos que la app puede comprobar se marcan solos; el resto con "Hecho". Al cerrar se guarda un resumen del mes (ingresos, gastos, balance, ahorro, inversión, patrimonio y presupuestos superados), que se puede consultar o reabrir.
- El registro rápido acepta importe y concepto ya rellenos.

## 5.11.0 — 17/11/2026 · Seguridad: solo vuestros usuarios
- Nueva lista **usuarios_permitidos**. Todas las tablas y las copias de seguridad solo se pueden leer o modificar con un email de esa lista, aunque alguien consiga crearse una cuenta en el proyecto de Supabase. La primera vez se rellena sola con los usuarios que ya existen.
- Si entra una cuenta que no está en la lista, la app no carga nada, cierra la sesión y lo explica.
- ⚙️ Ajustes → **Usuarios con acceso**: ver, añadir y quitar emails.
- La comprobación final del SQL muestra quién tiene acceso y avisa si queda alguna tabla abierta.
- Requiere ejecutar `sql/esquema_completo.sql` (bloque 0) y se recomienda desactivar "Allow new users to sign up" en Supabase.

## 5.10.2 — 17/11/2026 · Tasa de ahorro real y capital de la hipoteca exacto
- **Tasa de ahorro**: ahora es lo que pasas de verdad a cuentas de ahorro (neto) ÷ ingresos, no lo que sobra en la cuenta. Lo que va a la cuenta de anualidades se muestra aparte y no cuenta como ahorro.
- **Capital pendiente de los préstamos**: se calcula cuota a cuota desde el último dato del banco, con el importe y la fecha reales de cada cuota registrada. El capital amortizado del Dashboard y el pendiente salen de la misma cuenta.
- **Base de cálculo de intereses** (mensual fija, días/360 o días/365). Al copiar el capital pendiente de un recibo con "Comparar con el banco", la app mide su desfase y elige la base que lo hace cuadrar, para no tener que reajustar cada poco.
- Nueva tabla "🧾 Cuotas desde el último dato del banco" en el detalle del préstamo: intereses, capital y pendiente de cada cuota, real o estimada.
- Requiere ejecutar `sql/esquema_completo.sql` (bloque 11: `deudas.base_interes`).

## 5.10.1 — 17/11/2026 · Balance mensual
- "Capacidad de ahorro" pasa a llamarse **Balance mensual** y ocupa una tarjeta doble bajo Ingresos y Gastos, con la cuenta desglosada (ingresos − gastos operativos − capital de deuda). Verde si es positivo, rojo si es negativo.
- Debajo, **Tasa de ahorro** (nueva tarjeta, con el mismo diseño que la de inversión) y **Tasa de inversión**. Liquidez y patrimonio van a la derecha en el ordenador, y debajo en el móvil.

## 5.10.0 — 17/11/2026 · Mes de nómina
- Cada "mes" va del día en que cobras la nómina al día antes del siguiente cobro (p. ej. noviembre = 27 oct → 26 nov). Los gastos de después de cobrar cuentan en el mes de esa nómina, así que ingresos y gastos se comparan sobre el mismo tramo y la capacidad de ahorro cuadra.
- El inicio de cada mes se detecta con la fecha real de la nómina. Mientras no llega la siguiente, el fin se estima con tu día habitual de cobro, y si la nómina se retrasa, el mes sigue abierto hasta que entre.
- Se aplica en toda la app: Dashboard, presupuestos, avisos (el ritmo de gasto usa los días del mes de nómina), calendario (muestra del día de cobro al día anterior al siguiente), detalle, año en curso, anualidades, metas y proyecciones.
- Los movimientos que imputaste a mano a otro mes siguen donde los pusiste. Las devoluciones de gastos compartidos van al mes del gasto que devuelven.
- Se puede desactivar en ⚙️ Ajustes → Regla de nómina para volver a meses naturales.

## 5.9.1 — 17/11/2026 · Diseño del Dashboard
- Indicadores con fondo suave de su color: ingresos en verde, gastos en rojo, ahorro e inversión en amarillo, y liquidez y patrimonio en azul claro. Liquidez disponible va ahora antes que patrimonio neto.
- Selector de periodo rediseñado: modos arriba (en el móvil, en dos filas de tres), debajo ‹ mes › con el mes escrito como botón que abre el selector, y 📅 Calendario siempre en el mismo sitio. En "Mes" ya no se repite el nombre del mes; en el resto de modos se indica el rango.

## 5.9.0 — 17/11/2026 · Dashboard: ahorro líquido, detalle y año en curso
- **Capacidad de ahorro líquida**: ingresos − todo lo que sale en gastos, con la cuota del préstamo completa. El capital amortizado ya no se suma (no es dinero disponible: es vivienda); se muestra aparte. Gastos operativos sigue sin incluir ese capital. Las alertas de tasa de ahorro y la línea "Ahorro líquido" del gráfico usan el mismo criterio.
- **Ingresos y Gastos operativos se pueden pulsar**: abren el detalle del periodo con el resumen por categoría (cargos, devoluciones de Bizum y capital desglosados) y la lista de movimientos, que se pueden abrir para corregir.
- **Año en curso** (debajo de los indicadores, sea cual sea el periodo): ingresos de enero a hoy y aumento de patrimonio del año, con su desglose en ahorro líquido, capital amortizado y revalorización. El patrimonio a 1 de enero sale de la foto de diciembre o del Q4, o lo indicas tú con ✎.
- Capacidad de ahorro y tasa de inversión en amarillo.

## 5.8.0 — 17/11/2026 · Anualidades, gastos fijos y explicaciones
- **Presupuesto anual o mensual** por categoría (🏷️ Categorías). Un pago anual (seguro de 600 €) se reparte solo: 50 €/mes. Las anualidades se comparan con lo gastado en el año, no con el mes del cargo, y no saltan como gasto extraordinario.
- **Tarjeta 🗓️ Anualidades** en Cuentas: cuánto pasar cada mes a la cuenta de anualidades (suma de 1/12 de cada pago anual), lo que llevas pasado este mes, el saldo apartado, el último y el próximo cargo de cada pago, y aviso si el saldo no alcanza para lo que vence en 3 meses. La cuenta se elige en la tarjeta (por defecto, la que se llama "Anualidades") y su saldo ya no cuenta como fondo de emergencia.
- **Gasto fijo** por categoría: automático, sí o no. Los fijos van aparte y plegados en el Dashboard y no avisan por estar al 100 %.
- **Presupuesto vs. gastado real** con orden: más cerca del límite (por defecto), mayor gasto o por categorías. Grupos: variables, anualidades y fijos. En el móvil se ve en tarjetas, sin desplazamiento lateral.
- **ⓘ en cada indicador del Dashboard**: qué es, cómo se calcula y la cuenta hecha con tus números (p. ej., la capacidad de ahorro y a dónde ha ido ese dinero).
- Requiere ejecutar `sql/esquema_completo.sql` (bloque 10: `categorias.presupuesto_anual` y `gasto_fijo`).

## 5.7.4 — 16/11/2026 · iPhone (app instalada): título nítido
- En la app instalada, el contenido de la cabecera baja un poco para quedar fuera del difuminado que iOS 26 aplica bajo la barra de estado. En el navegador y en el ordenador no cambia nada.

## 5.7.3 — 16/11/2026 · iPhone (app instalada): franja superior sin neblina
- El fondo de la página pasa a ser el azul de la cabecera y el gris claro va en una capa fija detrás del contenido. iOS 26 difumina la zona de la isla con el color de fondo de la página: ahora ese color es el mismo azul, así que no se nota.

## 5.7.2 — 16/11/2026 · iPhone: franja superior sin neblina
- La cabecera pasa a ser fija (antes "sticky"). Safari en iOS 26 solo toma el color de la zona de la isla de un elemento fijo pegado arriba; si no lo encuentra, pinta una sombra difuminada con el fondo claro de la página.

## 5.7.1 — 16/11/2026 · Nombre e iPhone
- La app pasa a llamarse **Patrimonio Miñán Sánchez** (cabecera, menú, acceso, pestaña del navegador y app instalada).
- iPhone: la franja de la isla dinámica ya no se ve borrosa. La cabecera fija tiene fondo sólido y el rebote al tirar hacia abajo toma el mismo azul.

## 5.7.0 — 16/11/2026 · Calendario de gastos
- Botón **📅 Calendario** en el Dashboard: muestra el mes o periodo seleccionado con cada gasto en su día (por fecha de operación) y el total diario. Los días se colorean según cuánto se gastó.
- Total y media diaria de cada mes, y día de más gasto del periodo. Pulsando un gasto se abre para verlo o corregirlo. Flechas ‹ › para cambiar de mes sin salir.
- En el móvil se ve como una lista de los días con gastos.
- No incluye transferencias internas ni amortizaciones de deuda; las devoluciones de gastos compartidos restan del día.

## 5.6.0 — 16/11/2026 · Avisos útiles, no avisos por avisar
- **Gastos fijos** (cuota de un préstamo, o importe casi idéntico cada mes: hipoteca, alquiler, gimnasio…): ya no avisan por estar al 100 % del presupuesto. Solo avisan si el cargo sube por encima de lo presupuestado.
- Eliminado el aviso "cerca del límite". En gastos variables queda: presupuesto superado, o "a este ritmo te pasarás" con lo que puedes gastar al día los días que quedan. La proyección ya no extrapola los cargos fijos.
- "Gastas más que tu media" compara solo el gasto variable, y no se repite si esa categoría ya tiene aviso de presupuesto o un gasto extraordinario.
- Gastos extraordinarios: no cuentan las amortizaciones de deuda, los cargos anuales que ya se repitieron hace un año por un importe parecido (IBI, seguros…) ni los gastos sin categoría (ya tienen su propio aviso).
- Tasa de ahorro y destino del ahorro: solo con meses cerrados (con el mes a medias no tienen sentido). Dinero ocioso: también se mira el saldo a fin del mes pasado, no solo justo después de cobrar.
- Quitadas las felicitaciones fijas (fondo completo, buena tasa de inversión…).
- Cada aviso tiene ✕ para ocultarlo un tiempo (30 días; 90-180 en los consejos generales). Vuelve si la situación sigue igual. Se comparte con tu pareja.

## 5.5.3 — 16/11/2026 · Corrección definitiva del saldo tras conciliar
- Al conciliar una cuenta (o fijar el saldo del banco al importar), el saldo se guarda como el del día anterior, descontando los movimientos ya apuntados ese día. Así cuentan todos los movimientos de ese día, los apuntados antes y después, sin depender de la hora del móvil ni del SQL nuevo.
- Lectura de fechas de Supabase compatible con Safari (iPhone).

## 5.5.2 — 16/11/2026 · Corrección: gastos del mismo día que una conciliación
- Si fijabas el saldo de una cuenta (conciliar, editar el saldo de partida o fijar el del banco al importar) y después apuntabas un movimiento con esa misma fecha, el movimiento no se sumaba ni restaba. Ahora la app guarda el momento exacto en que fijas el saldo y cuenta los movimientos de ese día apuntados después. Lo mismo para la valoración de mercado de las inversiones.
- Requiere ejecutar `sql/esquema_completo.sql` (bloque 9: columnas `cuentas.saldo_actualizado` y `valor_actualizado`). Sin él la app funciona como antes.

## 5.5.1 — 16/11/2026 · Bizum enviados
- Los Bizum enviados siguen siendo gastos que categorizas tú. Por defecto no se recuerdan, pero si marcas "Recordar" sí se crea la regla (antes la casilla no tenía efecto).
- Para los Bizum la palabra clave propuesta es el nombre completo (p. ej. "maria ruiz limpieza") y no solo el primer nombre.

## 5.5.0 — 16/11/2026 · Gastos compartidos y Bizum
- **Gastos compartidos** (👥 en un gasto): indicas entre cuántas personas se reparte o cuánto te deben. Tarjeta "Te deben" en Cuentas, con lo cobrado y lo pendiente, y opción de darlo por saldado.
- **Reembolsos**: un Bizum o transferencia recibida se puede vincular al gasto que te devuelven (↩). Resta de la categoría de ese gasto y en su mes, y no cuenta como ingreso.
- **Importador**: los Bizum recibidos van a una tarjeta propia. Se proponen solos como reembolso cuando su importe coincide con la parte de una o varias personas de un gasto compartido; si no, te pregunta (reembolso de un gasto, también de uno del mismo Excel, o ingreso).
- **Los Bizum nunca generan reglas** ni se aprenden por el nombre de la persona.
- La previsión de tesorería ignora las devoluciones al detectar recurrentes. Alerta en el Dashboard de lo que te deben desde hace más de 10 días.
- Nuevo módulo `js/compartidos.js`. SQL: ejecutar de nuevo `sql/esquema_completo.sql` (bloque 8).

## 5.4.0 — 16/11/2026 · App instalable, sin conexión y avisos
- **App instalable (PWA)**: icono propio, se abre a pantalla completa y arranca al instante (`manifest.json`, `sw.js`, carpeta `icons/`).
- **Sin cobertura**: abre con los últimos datos guardados en el dispositivo, en modo solo lectura y con una barra que lo indica. La copia local se borra al cerrar sesión.
- **Avisos al abrir la app** con las alertas importantes (máximo 3 al día, sin repetir el mismo en una semana). Se activan por dispositivo en ⚙️ Ajustes → App en el móvil.
- Las versiones nuevas se aplican solas al abrir la app.
- Nuevo módulo `js/pwa.js`. Sin cambios de SQL.

## 5.3.1 — 16/11/2026 · Corrección
- Al abrir un formulario, el cursor ya no salta al primer campo si has empezado a escribir en otro (podía hacer que lo tecleado acabara en el campo equivocado). Ajuste visual en el recuadro de supuestos de la proyección.

## 5.3.0 — 16/11/2026 · Fase 4: proyección, libertad financiera, TIR e inflación
- Nueva pestaña **🚀 Proyección y libertad financiera**: patrimonio neto proyectado a N años en tres escenarios (prudente/medio/optimista), con aportación creciente, cuota de los préstamos reinvertida al terminar, revalorización de la vivienda, depreciación de vehículos y calendario real de las deudas. Vista **en euros de hoy** (descontada la inflación) o nominal. Hitos previstos y tabla cada 5 años.
- **Independencia financiera**: capital necesario según tu gasto y la tasa de retiro, progreso, años y edad estimados por escenario, efecto de la pensión pública y qué la acelera (aportar más, rentar más, gastar menos).
- **Rentabilidad real (TIR/XIRR)** de cada cuenta de inversión y de toda la cartera, nominal y descontada la inflación, teniendo en cuenta cuándo aportaste cada euro.
- Supuestos editables (rentabilidades, inflación, revalorización, tasa de retiro, año de nacimiento, pensión). Sin cambios de SQL.

## 5.2.0 — 16/11/2026 · Fase 3: previsión de tesorería y metas
- Nueva pestaña **🎯 Previsión y metas**.
- **Previsión de tesorería** a 3, 6 o 12 meses del dinero en cuentas operativas: detecta los ingresos y recibos recurrentes de tu historial (nómina, luz, suscripciones, colegio…) y los combina con cuotas de préstamos, recibos de seguros, aportaciones periódicas, plan de amortizaciones, gasto variable estimado y aportación a metas. Gráfico, detalle por mes, próximos 30 días y aviso de meses en los que la cuenta se queda corta.
- **Partidas previstas** manuales (pagas extra, IBI, matrícula…) y posibilidad de descartar recurrentes detectados.
- **Metas de ahorro** como hucha virtual o vinculadas a una cuenta: progreso, aportación mensual necesaria, ritmo real, fecha estimada y estado. Botón para crear la meta del fondo de emergencia con el importe calculado.
- Alertas nuevas en el Dashboard: meses con saldo previsto bajo o negativo, metas retrasadas o conseguidas, metas que piden más de lo que ahorras.
- SQL: ejecutar de nuevo `sql/esquema_completo.sql` (bloque 7).

## 5.1.0 — 16/11/2026 · Fase 2: números exactos
- **Conciliación con el saldo del banco**: el importador lee la columna Saldo del Excel y comprueba que el saldo calculado coincide con el del banco tras el último movimiento. Si no cuadra, lo avisa con la diferencia y permite fijar el saldo del banco como punto de control. Cada cuenta muestra si cuadra.
- **Cuotas de préstamos separadas en intereses y capital**: los intereses cuentan como gasto operativo y el capital como ahorro (reduce deuda). Categoría de la cuota configurable en cada préstamo (por defecto "Hipoteca"). Nueva subcategoría "Amortización anticipada" que cuenta entera como ahorro. Desglose de la cuota del mes en el detalle del préstamo.
- **Evolución mensual automática del patrimonio**: se guarda una foto cada mes al abrir la app; gráfico, tabla y variación vs. mes anterior en el Dashboard y en Auditoría.
- SQL: ejecutar de nuevo `sql/esquema_completo.sql` (bloque 6).

## 5.0.0 — 16/11/2026 · Fase 1: seguridad y copias de seguridad
- **Acceso con email y contraseña** (Supabase Auth) para los usuarios que crees en Supabase. Sesión recordada en cada dispositivo, recuperación de contraseña por email, cambio de contraseña y cierre de sesión en ⚙️ Ajustes.
- **Base de datos cerrada al acceso anónimo**: solo los usuarios con sesión pueden leer o escribir.
- **Copias de seguridad automáticas semanales** en un espacio privado de Supabase (se guardan las 12 últimas), copia manual en la nube o descargada, y **restauración** desde la nube o desde archivo (modo fusionar, con copia previa automática). Acepta copias de versiones anteriores.
- Nuevos módulos: `js/auth.js`, `js/copias.js`.
- SQL: ejecutar de nuevo `sql/esquema_completo.sql` (bloque 5: seguridad y espacio de copias).

## 4.2.0 — 16/11/2026 · Menú de secciones en el móvil
- En pantallas estrechas las pestañas se sustituyen por una barra con la sección actual y un menú lateral (☰) con todas las secciones y un acceso a "Registrar movimiento".
- Se cierra al elegir sección, al tocar fuera o con Escape. En el ordenador se mantienen las pestañas.
- Archivos: `index.html`, `css/estilos.css`, `js/app.js`, `js/config.js`, `js/cuentas.js`.
- SQL unificado: los 4 scripts anteriores pasan a ser **`sql/esquema_completo.sql`**, ejecutable siempre (crea lo que falte y nunca borra datos). Termina con una tabla de comprobación ✅/❌.

## 4.1.0 — 16/11/2026 · Categorización automática que aprende
- Motor de reglas "si el concepto contiene X → categoría Y" (nuevo módulo `js/reglas.js`).
- Al importar el Excel, la app categoriza sola con: tus reglas → conceptos ya categorizados → transferencias internas → nómina → ~200 reglas predefinidas de comercios españoles.
- Lo que no sabe te lo pregunta agrupado por comercio, con palabra clave propuesta; puedes crear categorías nuevas desde ahí mismo.
- Lo que categorizas o corriges se guarda como regla (aprendida) y la próxima importación ya lo hace sola. Indicador "% categorizado automáticamente".
- Gestión de reglas en 🏷️ Categorías (buscar, editar, desactivar) y botón para aplicar las reglas a movimientos antiguos sin categoría.
- SQL: `sql/04_migracion_reglas.sql` (tabla de reglas + subcategoría "Comida a domicilio").

## 4.0.0 — 16/11/2026 · Seguros, préstamos en detalle, cartera por producto y m²
- **Nueva pestaña 🛡️ Seguros**: pólizas de vehículos, hogar, salud, vida, mascota, decesos… con prima, recibos, vencimientos, renovación, coberturas y vínculo a vehículos/inmuebles. Alertas de vencimiento en el Dashboard.
- **🏦 Deudas**: vista general + detalle de cada préstamo con cuadro de amortización mensual/anual, simulador exacto (sin amortizar / reducir plazo / reducir cuota / invertir), comisión, amortizaciones realizadas con ahorro previsto y ya conseguido, y plan de amortizaciones periódicas.
- **📈 Inversiones**: visión global + detalle por cuenta; productos por ISIN (con validación) y % o €; gráfico Asset Location por cuenta y global, por clase de activo y por región; aportaciones periódicas automáticas (con control de duplicados en el importador).
- **🏠 Inmuebles**: m², €/m² de venta y alquiler de la zona, ajuste propio y anejos; cálculo automático de precio de venta y alquiler; histórico trimestral del €/m².
- Paginación estable al cargar más de 1.000 movimientos.
- SQL: `sql/03_migracion_v4.sql` (solo añade tablas y columnas).

## 3.0.0 — 16/11/2026 · Reorganización en módulos
- El código pasa de un único `index.html` a `index.html` + `css/` + `js/` (18 módulos).
- Sin cambios funcionales ni de datos: misma base de datos, mismas pantallas, mismos cálculos.
- Número de versión visible en la cabecera y en ⚙️ Ajustes.
- Los archivos se cargan con `?v=3.0.0` para que el navegador no use copias antiguas al actualizar.
- SQL: no requiere ningún script nuevo.

## 2.0.0 — 16/11/2026 · Inversiones y alertas
- Nueva pestaña 📈 Inversiones (cartera, valoraciones, aportaciones, evolución).
- Alertas y consejos en el Dashboard (presupuestos, gastos extraordinarios, fondo de emergencia, ahorro, hipoteca…).
- SQL: `sql/02_migracion_v2_inversiones.sql` (añade la tabla `valoraciones`).

## 1.0.0 — 16/11/2026 · Primera versión
- Dashboard, cuentas y movimientos, importador de Unicaja, inmuebles y vehículos, deudas, auditoría trimestral, categorías.
- SQL: `sql/01_esquema_inicial.sql`.
