"""Cada pestaña se dibuja sin errores, en ordenador y en móvil, y sin desbordar el ancho de la pantalla."""
import pytest

TABS_JS = "TABS.map(t => t[0])"


def _recorrer(a, ancho):
    tabs = a.ev(TABS_JS)
    assert len(tabs) >= 10
    for t in tabs:
        a.ir(t)
        assert a.ev(f"document.querySelector('#tab-{t}').innerHTML.length") > 50, f'La pestaña {t} está vacía'
        anchura = a.ev("document.documentElement.scrollWidth")
        assert anchura <= ancho + 2, f'La pestaña {t} desborda: {anchura}px de ancho'


def test_todas_las_pestanas_ordenador(app):
    _recorrer(app, 1300)


def test_todas_las_pestanas_movil(movil):
    _recorrer(movil, 390)


def test_detalles_y_subvistas(app):
    a = app
    a.ir('dashboard')
    for k in ['ingresos', 'gastos']:
        a.page.click(f'.kpi.clickable[data-k="{k}"]'); a.page.wait_for_timeout(150)
        assert a.page.locator('.det-mov').count() > 0
        a.page.click('[data-action="det-close"]'); a.page.wait_for_timeout(100)
    a.page.click('[data-action="cal-open"]'); a.page.wait_for_timeout(150)
    assert a.ev('S.tab') == 'calendario' and a.page.locator('.cal-month').count() == 1
    a.ir('dashboard')
    for k in ['ingresos', 'gastos', 'ahorro', 'tasa-ahorro', 'inversion', 'patrimonio', 'liquidez', 'presupuesto', 'anio']:
        a.page.click(f'[data-action="kpi-info"][data-k="{k}"]'); a.page.wait_for_timeout(80)
        assert a.page.locator('.modal .exp').count() == 1, k
        a.page.click('.modal [data-close]'); a.page.wait_for_timeout(80)
    a.ir('inversiones')
    a.page.click('.inv-card2[data-id="d"]'); a.page.wait_for_timeout(200)
    assert a.page.locator('.iv-prods-d .iv-pr[data-sort-id]').count() == 2 and a.ev("document.querySelector('.iv-prods-d').open")
    a.ir('deudas')
    a.ev("S.deudaSel = S.deudas[0].id; render()")
    assert 'Cuotas desde el último dato del banco' not in a.texto('#tab-deudas') and 'Tabla de amortización' in a.texto('#tab-deudas')


def test_estructura_dashboard(app):
    """Evita volver a publicar la tarjeta de balance descolocada (un </div> de menos la rompió una vez)."""
    a = app
    a.ir('dashboard')
    assert a.ev("[...document.querySelectorAll('.kpi-grid > .kpi')].length") == 7   # ingresos, gastos (total + sin capital), balance doble + 4
    assert a.ev("document.querySelector('.kpi-grid > .kpi-wide > .bal-calc') !== null")
    assert a.ev("document.querySelector('.kpi-grid > .kpi-gas .kg-op') !== null")
    assert a.ev("document.querySelector('.ytd') !== null")


def test_navegacion_movil(movil):
    """En el móvil: barra inferior con 4 secciones + botón de añadir. Patrimonio abre su resumen y desde sus recuadros cada apartado."""
    a = movil
    assert a.page.locator('#bottomnav .bn-item').count() == 4
    assert a.page.locator('#bottomnav .bn-plus').count() == 1
    a.page.click('#bottomnav [data-action="sec"][data-sec="patrimonio"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'patrimonio'
    assert a.page.locator('#subtabs').is_hidden()        # Patrimonio: sin menú de pestañas, todo está en el Resumen
    a.page.click('.pz-box[data-k="vehiculos"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'vehiculos'
    assert [x.strip() for x in a.page.locator('#subtabs button').all_inner_texts()] == ['‹ Resumen'] and 'Vehículos' in a.texto('#subtabs')
    a.page.click('#subtabs button'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'patrimonio'
    a.page.click('.pz-box[data-k="seguros"]'); a.page.wait_for_timeout(200)
    a.page.click('#bottomnav [data-action="sec"][data-sec="patrimonio"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'patrimonio'               # el botón Patrimonio vuelve al Resumen
    a.page.click('#bottomnav [data-action="sec"][data-sec="inicio"]'); a.page.wait_for_timeout(200)
    assert [x.strip() for x in a.page.locator('#subtabs button').all_inner_texts()] == ['Resumen', 'Análisis', 'Cierre de mes']   # el frigorífico es ahora la app Alimentación
    a.page.click('#bottomnav [data-action="sec"][data-sec="movimientos"]'); a.page.wait_for_timeout(200)
    assert [x.strip() for x in a.page.locator('#subtabs button').all_inner_texts()] == ['Movimientos', 'Presupuestos', 'Te deben']
    a.page.click('#bottomnav [data-action="sec"][data-sec="planificar"]'); a.page.wait_for_timeout(200)
    assert [x.strip() for x in a.page.locator('#subtabs button').all_inner_texts()] == ['Vencimientos', 'Metas y previsión', 'Proyección', 'Renta', 'Calculadoras', 'Notas']
    assert 'Futuro' in a.texto('#bottomnav')
    # Menú «+» y buscador «Ir a…»
    a.page.click('#bottomnav .bn-plus'); a.page.wait_for_timeout(150)
    assert a.page.locator('.mm-it').count() == 10
    a.page.click('.modal-x'); a.page.wait_for_timeout(100)
    a.ev("Actions['ir-a']()"); a.page.wait_for_timeout(100)
    # «Ir a» es ahora el buscador global de MISAN (js/buscador.js)
    a.page.fill('#bg-q', 'anualidades'); a.page.wait_for_timeout(250)
    assert 'Anualidades' in a.texto('#bg-res')
    a.page.fill('#bg-q', 'vehic'); a.page.wait_for_timeout(250); a.page.keyboard.press('Enter'); a.page.wait_for_timeout(300)
    assert a.ev('S.tab') == 'vehiculos'


def test_modo_oscuro(abrir):
    a = abrir("localStorage.setItem('pf_tema','dark');")
    assert a.ev("document.documentElement.dataset.theme") == 'dark'
    fondo = a.ev("getComputedStyle(document.querySelector('.card')).backgroundColor")
    assert fondo != 'rgb(255, 255, 255)', 'Las tarjetas deben oscurecerse'
    a.ir('misan-ajustes')
    a.page.click('[data-action="tema"][data-v="light"]'); a.page.wait_for_timeout(150)
    assert a.ev("document.documentElement.dataset.theme") == 'light'
    assert a.ev("getComputedStyle(document.querySelector('.card')).backgroundColor") == 'rgb(255, 255, 255)'


def test_ajustes_desde_el_circulo_de_usuario(movil):
    a = movil
    a.page.click('#user-chip'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'ajustes'


def test_carruseles(app):
    """Alertas de Inicio en carrusel infinito, en orden (alertas rojas primero); Patrimonio sin carrusel."""
    a = app
    a.ir('dashboard'); a.page.wait_for_timeout(300)
    niveles = a.ev("[...document.querySelectorAll('.crs-alertas .crs-it:not([aria-hidden]) .alert')].map(x => x.classList[1])")
    orden = {'red': 0, 'amber': 1, 'blue': 2, 'green': 3}
    assert niveles and [orden[n] for n in niveles] == sorted(orden[n] for n in niveles)
    assert a.page.locator('#tab-patrimonio [data-crs]').count() == 0


def test_mayores_gastos_sin_fijos(app):
    a = app
    a.ir('dashboard')
    hip = a.ev("S.movimientos.filter(m => m.tipo === 'gasto' && esGastoFijo(m.categoria_id, mesActual())).map(m => m.id)")
    assert hip, 'el stub debería tener algún gasto fijo (cuota de la hipoteca)'
    ids = a.ev("[...document.querySelectorAll('.top-list .it')].map(x => x.dataset.id)")
    assert ids and not set(ids) & set(hip)


def test_inicio_flujo_de_caja_sankey(app):
    a = app
    a.ir('dashboard')
    assert a.page.locator('.sk-card svg path').count() >= 3
    t = a.texto('.sk-card')
    assert 'Flujo de caja' in t and 'Nómina' in t and 'NaN' not in t
    # Lo que sale por la derecha suma lo que entra por la izquierda
    r = a.ev("""(() => { const ys = [...document.querySelectorAll('.sk-card rect')].map(r => [+r.getAttribute('x'), +r.getAttribute('height')]);
      const xs = [...new Set(ys.map(y => y[0]))].sort((a, b) => a - b); const h = x => ys.filter(y => y[0] === x).reduce((s, y) => s + y[1], 0);
      return [h(xs[0]), h(xs[xs.length - 1])]; })()""")
    assert abs(r[0] - r[1]) < 3


def test_ampliar_graficos_de_inicio(app):
    a = app
    a.ir('dashboard')
    a.page.click('[data-action="sk-zoom"]'); a.page.wait_for_timeout(250)
    assert a.page.locator('.modal-full .sk-svg').count() == 1
    a.page.locator('.modal-full .sk-node[data-side="r"]').first.click(); a.page.wait_for_timeout(150)
    assert 'Ver movimientos' in a.texto('#sk-info')
    a.page.click('.modal-full .modal-x'); a.page.wait_for_timeout(150)
    a.page.click('[data-action="dv-zoom"]'); a.page.wait_for_timeout(300)
    a.page.locator('.dz-leg button').first.click(); a.page.wait_for_timeout(150)
    assert '€' in a.texto('#dz-info') and a.page.locator('.dz-leg button.on').count() == 1


def test_flujo_de_caja_ampliado_en_horizontal(app):
    a = app
    a.page.set_viewport_size({'width': 956, 'height': 440})
    a.ir('dashboard')
    a.page.click('[data-action="sk-zoom"]'); a.page.wait_for_timeout(250)
    assert a.page.locator('.modal-full.sk-horiz').count() == 1
    svg, inf = a.page.locator('.modal-full .sk-zoom').bounding_box(), a.page.locator('#sk-info').bounding_box()
    assert inf['x'] > svg['x'] + svg['width'] - 2  # el detalle, a la derecha
    a.page.set_viewport_size({'width': 440, 'height': 956}); a.page.wait_for_timeout(300)
    assert a.page.locator('.modal-full.sk-horiz').count() == 0


def test_seguros_coste_mensual_a_apartar(app):
    a = app
    a.ir('seguros')
    t = a.texto('#tab-seguros')
    assert 'APARTAR CADA MES' in t.upper()
    esperado = a.ev("sum(S.seguros.filter(s => s.activo !== false && (FREQ_PAGO[s.forma_pago] || 1) < 12), s => seguroInfo(s).prima) / 12")
    assert a.ev(f"fmtEUR({esperado}, 0)") in t


def test_menu_lateral_en_ordenador(app):
    a = app
    a.page.set_viewport_size({'width': 1400, 'height': 900}); a.ir('dashboard'); a.page.wait_for_timeout(200)
    assert a.page.locator('#sidenav').is_visible() and not a.page.locator('#tabs').is_visible()
    assert a.page.locator('#sidenav .sn-t').count() >= 20   # todas las pestañas, también las de Patrimonio
    assert a.page.locator('#sidenav .sn-buscar').count() == 0
    x0 = a.ev("document.getElementById('sidenav').getBoundingClientRect().right")
    assert x0 < 30                                              # escondido: solo asoma el borde
    a.page.hover('#sidenav'); a.page.wait_for_timeout(400)
    assert a.ev("document.getElementById('sidenav').getBoundingClientRect().right") > 200   # aparece al acercar el cursor
    a.page.click('#sidenav .sn-t[data-tab="vencimientos"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'vencimientos'
    for t in ['calendario', 'cierre', 'pendientes', 'simuladores']:
        a.ir(t); assert 'Error al pintar' not in a.texto(f'#tab-{t}')


def test_presupuesto_inicio_solo_con_gasto(app):
    a = app
    a.ir('dashboard')
    a.ev("S.categorias.push({id:'gZ',nombre:'Mascotas',tipo:'gasto',presupuesto_mensual:50,parent_id:null}); render()")
    a.page.wait_for_timeout(150)
    assert 'Mascotas' not in a.texto('#tab-dashboard')


def test_cuentas_respetan_el_orden(app):
    a = app
    a.ev("S.cuentas.push({id:'tre', nombre:'Trade Republic efectivo', tipo:'corriente', saldo_inicial:0, fecha_saldo_inicial:'2026-11-30', activa:true, orden:99})")
    a.ir('cuentas')
    nombres = a.page.locator('.acc-card .acc-name').all_inner_texts()
    assert nombres[-1] == 'Trade Republic efectivo'
    a.ev("S.cuentas.find(c => c.id === 'tre').orden = -1"); a.ir('cuentas')
    assert a.page.locator('.acc-card .acc-name').all_inner_texts()[0] == 'Trade Republic efectivo'


def test_presupuesto_inicio_solo_partidas_con_presupuesto(app):
    """Inicio › Presupuesto vs. gastado: solo partidas con presupuesto asignado y con gasto en el periodo."""
    a = app
    a.ev("""S.categorias.push({id:'gS',nombre:'Panadería',tipo:'gasto',parent_id:'g3',presupuesto_mensual:0});
      S.movimientos.push({id:'pn1',cuenta_id:'a',fecha:'2026-11-12',mes_imputacion:'2026-11-01',concepto:'Panadería Paco',importe:-9,tipo:'gasto',categoria_id:'gS'},
                         {id:'al1',cuenta_id:'a',fecha:'2026-11-13',mes_imputacion:'2026-11-01',concepto:'Frutería',importe:-14,tipo:'gasto',categoria_id:'g3'});
      S.movimientos = [...S.movimientos];
      S.period = { mode: 'mes', ref: '2026-11', from: '2026-09', to: '2026-11' }; S.tab = 'dashboard'; render()""")
    a.page.wait_for_timeout(150)
    for orden in ('cerca', 'gasto'):
        a.page.select_option('#bud-orden', orden); a.page.wait_for_timeout(150)
        t = a.texto('.bud-tbl')
        assert 'Panadería' not in t and 'general' not in t and 'Sin categoría' not in t, t
        assert 'Restaurantes y bares' in t and 'Supermercado' in t
        assert a.page.locator('.bud-tbl td[data-l="Presupuesto"] .muted').count() == 0   # ninguna fila con «—»


def test_inicio_movil_acaba_en_patrimonio(navegador):
    """Móvil grande (iPhone Pro Max): Liquidez y Patrimonio quedan justo encima de la barra de abajo, con un pequeño margen."""
    from conftest import _abrir
    page, errores = _abrir(navegador, 440, 956)
    page.evaluate("S.tab = 'dashboard'; render()"); page.wait_for_timeout(300)
    r = page.evaluate("""(() => { const u = [...document.querySelectorAll('#tab-dashboard .kpi-grid .kpi')].pop(), bn = document.querySelector('#bottomnav');
      return [u.textContent.includes('Patrimonio') || u.textContent.includes('PATRIMONIO'), bn.getBoundingClientRect().top - u.getBoundingClientRect().bottom]; })()""")
    assert r[0] and 6 <= r[1] <= 14, r
    page.close(); assert not errores


def test_patrimonio_resumen_conciso(app):
    a = app
    a.ir('patrimonio')
    assert a.page.locator('.pz-hero-side').count() == 0 and 'Lo que tenéis' in a.texto('.pz-cols')
    # Cada fila: una sola línea de detalle, corta
    for t in a.page.locator('.pz-rs').all_inner_texts():
        assert len(t) <= 45 and '\n' not in t, t
    assert 'Coche y Autocaravana' in a.texto('.pz-box[data-k="vehiculos"]')


def test_patrimonio_movil_lo_que_teneis_hasta_la_barra(navegador):
    """Móvil: «Lo que tenéis» crece hasta quedar justo encima de la barra de abajo, con un pequeño margen."""
    from conftest import _abrir
    for ancho, alto in ((440, 956), (390, 844)):
        page, errores = _abrir(navegador, ancho, alto)
        page.evaluate("S.tab = 'patrimonio'; render()"); page.wait_for_timeout(300)
        hueco = page.evaluate("""(() => { const l = document.querySelector('#tab-patrimonio .pz-cols > .pz-list'), bn = document.querySelector('#bottomnav');
          return bn.getBoundingClientRect().top - l.getBoundingClientRect().bottom; })()""")
        assert 6 <= hueco <= 14, (ancho, hueco)
        page.close(); assert not errores


def test_patrimonio_movil_nombres_largos_no_desbordan(movil):
    """Con nombres largos (inmueble, vehículos…) las filas cortan el texto con «…» y nada se sale por la derecha."""
    a = movil
    a.ev("""S.inmuebles[0].nombre = 'Vivienda habitual La Zubia con parking y trastero';
      S.vehiculos.push({id:'v3',tipo:'moto',nombre:'Moto de carretera grande',valor_actual:9000,valor_compra:12000}); S.tab = 'patrimonio'; render()""")
    a.page.wait_for_timeout(250)
    fuera = a.ev("""[...document.querySelectorAll('#tab-patrimonio .pz-list, #tab-patrimonio .pz-row, #tab-patrimonio .pz-rv')]
      .filter(e => e.getBoundingClientRect().right > innerWidth - 4).length""")
    assert fuera == 0


def test_inicio_movil_compacta_si_no_cabe(navegador):
    """Móvil normal (sin aviso de cierre): con la barra de capital en Gastos, Liquidez y Patrimonio siguen cabiendo encima de la barra."""
    from conftest import _abrir
    page, errores = _abrir(navegador, 395, 799)
    page.evaluate("S.tab = 'dashboard'; render(); document.querySelectorAll('#tab-dashboard .cz-banner').forEach(e => e.remove()); ajustarInicioMovil()")
    page.wait_for_timeout(300)
    r = page.evaluate("""(() => { const u = [...document.querySelectorAll('#tab-dashboard .kpi-grid .kpi')].pop(), bn = document.querySelector('#bottomnav');
      return [!!document.querySelector('.kg-bar'), document.querySelector('#tab-dashboard').className, bn.getBoundingClientRect().top - u.getBoundingClientRect().bottom]; })()""")
    assert r[0] and 'ini-c1' in r[1] and 6 <= r[2] <= 14, r
    page.close(); assert not errores


def test_patrimonio_recuadros_y_colores_ahorro(navegador):
    """Resumen de patrimonio: cada apartado es un recuadro aparte; en el ordenador llenan la pantalla sin pasarse. Ahorro e inversión en verdes distintos."""
    from conftest import _abrir
    page, errores = _abrir(navegador, 1440, 900)
    page.evaluate("S.tab = 'patrimonio'; render()"); page.wait_for_timeout(400)
    assert page.locator('#tab-patrimonio .pz-tiles').count() == 3
    assert page.locator('#tab-patrimonio .pz-dat, #tab-patrimonio .pz-det, #tab-patrimonio .pz-share').count() == 0   # como en el móvil
    # Una sección debajo de otra, a todo el ancho
    r = page.evaluate("(() => { const l = document.querySelector('#tab-patrimonio .pz-cols > .pz-list').getBoundingClientRect(), s = document.querySelector('#tab-patrimonio .pz-side').getBoundingClientRect(); return [l.bottom <= s.top + 1, Math.abs(l.width - s.width) < 2]; })()")
    assert r == [True, True], r
    cols = page.evaluate("COLORES_DESTINO.slice(0, 3)")
    assert len(set(cols)) == 3
    page.close(); assert not errores
