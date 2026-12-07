"""Flujos de uso: registrar, conciliar, calendario, cierre de mes, menú de movimientos, acceso e historial."""


def test_gasto_tras_conciliar_resta(app):
    a = app
    a.ir('cuentas')
    a.page.click('.acc-card[data-id="c"]'); a.page.click('.modal [data-op="cuenta-conciliar"]'); a.page.fill('.modal [name="saldo"]', '150'); a.page.click('.modal [type=submit]'); a.page.wait_for_timeout(250)
    a.ev("Actions['plus-menu']()"); a.page.click('.mm-it[data-i="0"]'); a.page.fill('#q-imp', '12,50'); a.page.fill('#q-concepto', 'Panadería'); a.page.click('#q-form [type=submit]'); a.page.wait_for_timeout(250)
    assert a.ev("Calc.saldo(cuentaById('c'))") == 137.5


def test_calendario_sin_fijos(app):
    a = app
    a.page.click('[data-action="cal-open"]'); a.page.wait_for_timeout(200)
    assert a.page.locator('.cal-item:has-text("Hipoteca")').count() == 0
    a.page.check('#cal-fijos'); a.page.wait_for_timeout(200)
    assert a.page.locator('.cal-item:has-text("Hipoteca")').count() == 1


def test_cierre_de_mes(app):
    a = app
    a.ir('dashboard')
    assert a.page.locator('.cz-banner [data-action="cierre-open"]').count() == 1
    a.page.click('.cz-banner [data-action="cierre-open"]'); a.page.wait_for_timeout(250)
    assert a.page.locator('.cz-paso').count() >= 5
    a.page.click('[data-action="cierre-cerrar"]'); a.page.wait_for_timeout(300)
    assert a.ev('S.tab') == 'cierre' and 'Mes cerrado' in a.texto('#tab-cierre')


def test_menu_de_movimiento(movil):
    a = movil
    a.ir('cuentas')
    a.ev("S.movFilter.mes=''; renderMovList()")
    assert a.page.locator('.mv .mv-more').count() == 0                     # sin «⋯»: se toca la fila
    a.page.click('.mv >> nth=0'); a.page.wait_for_timeout(200)
    assert 'Editar movimiento' in a.texto('.modal h3')
    acts = a.ev("[...document.querySelectorAll('.me [data-me-act]')].map(b => b.dataset.meAct)")
    assert 'mov-icono' in acts and 'mov-hist' in acts and a.page.locator('.me-del').count() == 1


def test_historial(app):
    a = app
    a.ir('misan-ajustes'); a.page.wait_for_timeout(300)   # el historial es de MISAN
    t = a.texto('#hist-list')
    assert 'cambió' in t and 'categoría' in t


def test_usuario_no_autorizado(abrir, navegador):
    page = navegador.new_page()
    errores = []
    page.on('pageerror', lambda e: errores.append(str(e)))
    from conftest import STUB, RAIZ, INICIO
    page.route('**/*', lambda r: r.fulfill(path=str(STUB / 'supabase.js'), content_type='text/javascript') if 'supabase-js' in r.request.url
               else (r.continue_() if r.request.url.startswith('file:') else r.fulfill(body='', content_type='text/plain')))
    page.add_init_script(INICIO + "localStorage.setItem('stub_deny','1');")
    page.goto((RAIZ / 'index.html').as_uri())
    page.wait_for_timeout(1500)
    assert page.evaluate('window.__signedOut') is True
    assert page.evaluate('S.movimientos.length') == 0
    page.close()
    assert not errores


def test_importar_desde_icono(app):
    """Ya no hay tarjeta fija de importación: el icono pide la cuenta y el archivo en una ventana."""
    a = app
    a.ir('cuentas')
    assert a.ev("document.querySelector('#import-card').hidden") is True
    assert a.page.locator('.acc-btns').count() == 0 and a.page.locator('#tab-cuentas .acc-new').count() == 1   # solo «+ Cuenta», discreto
    a.ev("Actions['imp-open']()"); a.page.wait_for_timeout(150)                # importar sigue en el menú «+»
    assert a.page.locator('.modal #imp-cuenta').count() == 1
    assert a.page.locator('.modal #imp-file').count() == 1
    a.page.click('.modal [data-close]'); a.page.wait_for_timeout(100)
    assert a.page.locator('.modal').count() == 0


def test_devolucion_indica_el_gasto(app):
    a = app
    a.ev("""(() => { const g = S.movimientos.find(m => /Tasca/.test(m.concepto)); S.v6 = true;
        S.movimientos.push({ ...g, id: 'dv1', concepto: 'Bizum de Ana', importe: 66.5, reembolso_de: g.id, fecha: '2026-11-08', mes_imputacion: '2026-11-01' }); })()""")
    a.ir('cuentas')
    fila = a.texto('.mv[data-id="dv1"]')
    assert 'Devolución de' in fila and 'Restaurante La Tasca' in fila
    assert 'Te devolvieron' in a.texto(f".mv[data-id=\"{a.ev('S.movimientos.find(m => /Tasca/.test(m.concepto)).id')}\"]")


def test_mantenimiento_de_vehiculo(app):
    app.ev("S.assetOpen = new Proxy({}, { get: () => true })")   # tarjetas desplegadas
    a = app
    a.ir('vehiculos')
    assert a.page.locator('.mant-row').count() == 2
    a.page.click('[data-action="mant-new"][data-id="v1"]'); a.page.wait_for_timeout(150)
    a.page.click('.modal .mt-op[data-t="neumaticos"]'); a.page.click('.modal .mt-op[data-t="frenos"]')   # revisión viene marcada: tres a la vez
    a.page.fill('.modal [name="km"]', '64000'); a.page.fill('.modal [name="coste"]', '320'); a.page.fill('.modal [name="descripcion"]', 'Revisión, 4 neumáticos y pastillas')
    a.page.dispatch_event('.modal [name="km"]', 'change')
    assert 'Revisión y aceite: 1 año' in a.texto('.modal .mt-sug')            # sugiere la próxima
    a.page.click('.modal .mt-sug [data-s="0"]')
    a.page.click('.modal [type=submit]'); a.page.wait_for_timeout(300)
    assert a.page.locator('.veh-card2').first.locator('.mant-row').count() == 3
    m = a.ev("S.mantenimientos.find(m => m.descripcion === 'Revisión, 4 neumáticos y pastillas')")
    assert m['tipo'] == 'revision,neumaticos,frenos' and m['proximo_km'] == 79000 and m['proxima_fecha'].startswith(str(int(a.ev("todayISO().slice(0,4)")) + 1))
    t = a.texto('.veh-card2')
    assert 'Neumáticos' in t and 'Frenos' in t and 'km recorridos' in t
    a.page.locator('.veh-card2').first.locator('.mt-filtro [data-k="frenos"]').click(); a.page.wait_for_timeout(150)
    assert a.page.locator('.veh-card2').first.locator('.mant-row').count() == 1
    assert a.ev("S.vehiculos.find(v => v.id === 'v1').km") == 64000       # actualiza los km del coche
    a.ir('dashboard')
    assert 'Coche: ITV' in a.texto('#tab-dashboard')                       # la ITV vence en menos de 45 días


def test_editar_inmueble_mantiene_precio_actualizado(app):
    """El formulario enseña el €/m² de referencia; guardarlo sin tocarlo no deshace la actualización trimestral."""
    app.ev("S.assetOpen = new Proxy({}, { get: () => true })")   # tarjetas desplegadas
    a = app
    a.ir('inmuebles')
    antes = a.ev("S.inmuebles[0].precio_m2_venta")
    a.page.click('[data-action="inm-edit"]'); a.page.wait_for_timeout(150)
    assert a.page.input_value('.modal [name="precio_m2_venta"]') in ('2500', '2500,00', '2.500,00')
    a.page.click('.modal [type=submit]'); a.page.wait_for_timeout(300)
    assert a.ev("S.inmuebles[0].precio_m2_venta") == antes and a.ev("S.inmuebles[0].precio_m2_base") == 2500
    # Un €/m² nuevo pasa a ser la referencia
    a.page.click('[data-action="inm-edit"]'); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="precio_m2_venta"]', '2900'); a.page.select_option('.modal #f_fecha_precio_m2__d', '17'); a.page.select_option('.modal [name="fecha_precio_m2"] ~ .ds-m, .modal #f_fecha_precio_m2__d ~ .ds-m', '11'); a.page.select_option('.modal #f_fecha_precio_m2__d ~ .ds-y', '2026')
    a.page.click('.modal [type=submit]'); a.page.wait_for_timeout(300)
    assert a.ev("S.inmuebles[0].precio_m2_base") == 2900 and a.ev("S.inmuebles[0].trimestre_ipv") == '2026T4'


def test_movimientos_solo_cuentas_y_lista(app):
    """Anualidades dentro de su cuenta (y su detalle en una ventana); nada entre las cuentas y la lista de movimientos."""
    a = app
    a.ev("S.categorias.find(c => c.nombre === 'Alimentación').presupuesto_anual = 600; S.ajustesRows.push({ clave: 'cuenta_anualidades', valor: { id: 'b' } })")
    a.ir('cuentas')
    assert a.page.locator('#tab-cuentas .anual-card').count() == 0
    a.page.click('.acc-card[data-id="b"]'); a.page.wait_for_timeout(150)
    assert a.page.locator('.modal .acc-anual').count() == 1
    a.page.click('.modal .acc-anual'); a.page.wait_for_timeout(200)
    assert a.page.locator('.modal .anual-card').count() == 1


def test_iconos_de_comercio(app):
    """Comercio conocido → su icono; sin conocer → el de su categoría; y se puede elegir uno propio que se aplica a todo el comercio."""
    a = app
    a.ir('cuentas')
    ids = a.ev("Object.fromEntries(S.movimientos.map(m => [m.concepto, m.id]))")
    assert 'icon-cart' in a.page.inner_html(f'.mv[data-id="{ids["Mercadona"]}"] .mv-ico') or a.page.locator(f'.mv[data-id="{ids["Mercadona"]}"] .mv-ico svg').count() == 1
    assert a.page.inner_text(f'.mv[data-id="{ids["NETFLIX.COM"]}"] .mv-ico').strip() == 'N'
    assert a.ev("claveComercio('COMPRA TARJ. 4512XXXX MERCADONA GRANADA 12/11')") == 'mercadona granada'
    assert a.ev("iconoCategoria(S.movimientos.find(m => /Tasca/.test(m.concepto)).categoria_id)") == 'fork'
    # Elegir icono propio para "Lavadora nueva"
    a.page.click(f'.mv[data-id="{ids["Lavadora nueva"]}"]'); a.page.wait_for_timeout(150)
    a.page.click('.me [data-me-act="mov-icono"]'); a.page.wait_for_timeout(150)
    a.page.fill('#ico-letras', 'LV'); a.page.click('.modal [data-guardar]'); a.page.wait_for_timeout(300)
    assert a.page.inner_text(f'.mv[data-id="{ids["Lavadora nueva"]}"] .mv-ico').strip() == 'LV'


def test_selector_de_mes(movil):
    """Movimientos: ‹ mes › con selector propio (sin <input type=month>), incluido "Todos los meses"."""
    a = movil
    a.ir('cuentas')
    assert a.page.locator('#tab-cuentas input[type=month]').count() == 0
    a.page.click('[data-action="mf-mes-pick"]'); a.page.wait_for_timeout(150)
    a.page.click('.modal [data-ym="2026-09"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.movFilter.mes') == '2026-09'
    a.page.click('[data-action="mf-mes-shift"][data-d="1"]'); a.page.wait_for_timeout(150)
    assert a.ev('S.movFilter.mes') == '2026-10'
    a.page.click('[data-action="mf-mes-pick"]'); a.page.wait_for_timeout(150)
    a.page.click('.modal [data-todos]'); a.page.wait_for_timeout(200)
    assert a.ev('S.movFilter.mes') == ''
    assert 'Todos los meses' in a.texto('[data-action="mf-mes-pick"]')
    # Inicio: el mismo selector
    a.ir('dashboard')
    a.page.click('[data-action="mes-pick"]'); a.page.wait_for_timeout(150)
    a.page.click('.modal [data-ym="2026-08"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.period.ref') == '2026-08'


def test_cuentas_liquidez_2x2(app):
    """Cuadrícula de 2 columnas ordenada por el campo «Orden» de cada cuenta."""
    a = app
    a.ir('cuentas')
    nombres = a.ev("[...document.querySelectorAll('.acc-liq .acc-name')].map(x => x.textContent)")
    esperado = a.ev("[...S.cuentas].filter(c => c.tipo !== 'inversion').sort((x, y) => num(x.orden) - num(y.orden)).map(c => c.nombre)")
    assert [n for n in nombres] == [n for n in esperado if n in nombres]
    assert a.ev("getComputedStyle(document.querySelector('.acc-liq')).gridTemplateColumns.split(' ').length") == 2


def test_pertenencias(app):
    """No suman al neto; venta estimada con depreciación por categoría; aviso si el contenido del seguro no cubre la reposición."""
    a = app
    neto = a.ev("Calc.patrimonio().neto")
    T = a.ev("pertTotales()")
    assert T['n'] == 4 and T['repo'] == 2600 + 1599 + 450 + 700
    assert a.ev("pertInfo(S.pertenencias.find(p => p.id === 'pe3')).venta") == 300         # valor de venta puesto a mano
    assert a.ev("pertInfo(S.pertenencias.find(p => p.id === 'pe4')).venta") < 700 * 0.7     # se deprecia sola
    assert a.ev("Calc.patrimonio().neto") == neto                                          # el neto no cambia
    a.ir('pertenencias')
    assert 'faltan' in a.texto('#tab-pertenencias')
    a.ir('patrimonio')
    assert 'Con pertenencias' in a.texto('#tab-patrimonio')
    a.ir('dashboard')
    assert 'Contenido infraasegurado' in a.ev("document.querySelector('.crs-alertas').textContent")
    # Alta nueva
    a.ir('pertenencias')
    a.page.click('[data-action="pert-new"]'); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="nombre"]', 'Apple Watch'); a.page.fill('.modal [name="cantidad"]', '2'); a.page.fill('.modal [name="precio_compra"]', '900')
    a.page.click('.modal [type=submit]'); a.page.wait_for_timeout(300)
    assert a.ev("pertTotales().n") == 5


COLORES = ['#16a34a', '#15803d', '#22c55e', '#65a30d', '#059669', '#047857', '#4d7c0f', '#10b981', '#166534', '#84cc16', '#3f6212', '#34d399']


def test_presupuestos_menu_categoria(app):
    a = app
    a.ir('categorias')
    assert a.page.locator('#tab-categorias .cat-r').count() >= 5
    assert a.page.locator('#tab-categorias .cat-r [data-action="cat-del"]').count() == a.page.locator('#tab-categorias .cat-r').count()
    a.page.click('.cat-r [data-action="cat-edit"] >> nth=0'); a.page.wait_for_timeout(150)
    assert a.page.locator('.modal [name="nombre"]').count() == 1
    assert a.page.locator('.modal [name="color"]').count() == 0                       # el color lo pone la app
    cols = a.ev("S.categorias.filter(c => c.tipo === 'gasto' && !c.parent_id).map(c => c.color)")
    assert len(set(cols)) == len(cols) and not any(c in COLORES for c in cols)


def test_donde_va_el_dinero(app):
    a = app
    a.ir('dashboard')
    assert 'Dónde va vuestro dinero' in a.texto('#tab-dashboard')
    izq = a.page.locator('.dv-col:not(.dv-r) .dv-leg li').all_inner_texts()
    assert izq and izq[0].strip()[0].isdigit()                       # el % va delante
    der = a.page.locator('.dv-r .dv-leg li').all_inner_texts()
    assert der and der[-1].strip().endswith('%')                     # el % va al final
    r = a.ev("(() => { const st = periodStats(periodMonths()); const d = destinosAhorro(st); return [st.ingresos, st.gastosCaja + d.reduce((x, y) => x + y.v, 0)] })()")
    assert abs(r[0] - r[1]) < 0.01                                   # gastos + ahorro + lo que queda = 100 % de lo ingresado


def test_foto_de_perfil(app, tmp_path):
    import base64
    a = app
    png = tmp_path / 'yo.png'
    png.write_bytes(base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDK+mmyAAAAABJRU5ErkJggg=='))
    a.ir('hub'); a.page.click('#user-chip'); a.page.wait_for_timeout(200)   # en el hub, el círculo abre los ajustes de MISAN
    a.page.set_input_files('#av-file', str(png)); a.page.wait_for_timeout(600)
    assert a.page.locator('#user-chip img').count() == 1                  # la foto sale en el círculo de arriba
    a.ir('dashboard')
    assert a.page.locator('#tabs [data-sec="ajustes"]').count() == 0      # Ajustes ya no está en la barra
    assert a.page.locator('[data-action="plus-menu"]').count() >= 1      # botón «+ Añadir»


def test_notas(app):
    a = app
    a.ir('notas')
    assert 'Notas' in a.texto('#tab-notas')
    for t in ('Primera nota\nCambiar de tarifa de luz', 'Segunda nota\nRevisar seguro del coche en enero'):
        a.page.click('[data-action="nota-new"]'); a.page.fill('.modal [name="texto"]', t)
        a.page.click('.modal [type="submit"]'); a.page.wait_for_timeout(300)
    tit = a.page.locator('.nota-card .nota-tit').all_inner_texts()
    assert tit[:2] == ['Segunda nota', 'Primera nota']                    # de la más nueva a la más antigua
    assert 'Revisar seguro del coche' in a.texto('#tab-notas')         # se ve el principio del texto


def test_presupuesto_descuenta_bizum_pendiente(app):
    a = app
    r = a.ev("""(() => {
      const c = S.categorias.find(x => x.tipo === 'gasto' && x.parent_id && !presAnual(x) && !presAnual(catById(x.parent_id)));
      const g = { id: 'gx', tipo: 'gasto', importe: -150, a_cobrar: 75, categoria_id: c.id, fecha: todayISO(), cuenta_id: S.cuentas[0].id };
      const ant = budgetRows([g], 1, [mesActual()]).find(x => x.catId === c.id);
      const dev = { id: 'dx', tipo: 'gasto', importe: 50, reembolso_de: 'gx', categoria_id: c.id, fecha: todayISO(), cuenta_id: S.cuentas[0].id };
      S.movimientos.push(g, dev);
      const des = budgetRows([g, dev], 1, [mesActual()]).find(x => x.catId === c.id);
      S.movimientos = S.movimientos.filter(m => m.id !== 'gx' && m.id !== 'dx');
      return [ant.spent, ant.pend, des.spent, des.pend];
    })()""")
    assert r[0] == 75 and r[1] == 75          # 150 gastados, 75 por cobrar → cuentan 75
    assert r[2] == 75 and r[3] == 25          # cobrados 50 por Bizum: siguen contando 75 (25 aún por cobrar)


def test_presupuesto_ver_movimientos(app):
    a = app
    a.ir('dashboard')
    filas = a.page.locator('#tab-dashboard tr.bud-click')
    assert filas.count() > 0
    for i in range(min(filas.count(), 6)):
        f = filas.nth(i); esperado = float(f.get_attribute('data-spent'))
        f.click(); a.page.wait_for_timeout(150)
        tot = a.page.locator('.modal .bv-sum .tot b').inner_text()
        n = float(tot.replace('€', '').replace('.', '').replace(',', '.').replace('\u2212', '-').strip())
        assert abs(n - esperado) < 0.01, (f.get_attribute('data-nombre'), n, esperado)   # el detalle cuadra con la fila
        a.page.click('.modal [data-close]'); a.page.wait_for_timeout(100)


def test_actualizar_cartera_pide_token(app):
    a = app
    a.ir('inversiones')
    a.page.click('[data-action="inv-actualizar"]'); a.page.wait_for_timeout(200)
    assert a.page.locator('.modal #gh-tok').count() == 1                 # sin token, explica cómo crearlo
    a.page.click('.modal [data-x]')


def test_movimiento_fuera_de_saldo(app):
    """Un reajuste apuntado tras conciliar pero con fecha anterior no sumaba: ahora se avisa y se puede contar."""
    a = app
    a.ir('cuentas')
    cid = a.ev("(() => { const c = S.cuentas.find(x => x.tipo === 'corriente'); c.fecha_saldo_inicial = diaAnterior(todayISO()); c.saldo_actualizado = new Date().toISOString(); return c.id; })()")
    base = a.ev(f"num(cuentaById('{cid}').saldo_inicial)")
    antes = a.ev(f"Calc.saldo(cuentaById('{cid}'))")
    a.ev(f"S.movimientos.push({{ id: 'fx', cuenta_id: '{cid}', fecha: diaAnterior(diaAnterior(todayISO())), importe: -100, tipo: 'gasto', concepto: 'Reajuste', created_at: new Date(Date.now() + 5000).toISOString(), mes_imputacion: todayISO() }}); renderCuentas()")
    assert a.ev(f"Calc.saldo(cuentaById('{cid}'))") == antes                       # no suma (comportamiento de siempre)
    assert 'no suma al saldo' in a.texto('#tab-cuentas')
    a.page.click(f'.acc-card[data-id="{cid}"]'); a.page.wait_for_timeout(150)
    assert a.page.locator('.modal .acc-fuera').count() == 1
    a.page.click('.modal [data-op="cuenta-contar-fuera"]'); a.page.wait_for_timeout(400)
    assert abs(a.ev(f"num(cuentaById('{cid}').saldo_inicial)") - (base - 100)) < 0.01         # el saldo de partida ya lo incluye


def test_formulario_seguro_segun_tipo(app):
    a = app
    a.ir('seguros')
    a.ev("Actions['seg-new']()"); a.page.wait_for_timeout(150)
    vis = lambda n: a.page.locator(f'.modal [name="{n}"]').is_visible()
    assert vis('vehiculo_id') and not vis('capital_contenido') and not vis('inmueble_id')    # coche: sin contenido
    a.page.select_option('.modal [name="tipo"]', 'hogar')
    assert vis('inmueble_id') and not vis('vehiculo_id')
    if a.page.locator('.modal [name="capital_contenido"]').count(): assert vis('capital_contenido')
    a.page.select_option('.modal [name="tipo"]', 'salud')
    assert vis('asegurado') and not vis('capital_asegurado')


def test_selector_fecha_tres_partes(app):
    a = app
    a.ir('pertenencias')
    a.page.click('[data-action="pert-new"]'); a.page.wait_for_timeout(150)
    a.page.select_option('.modal #f_fecha_compra__d', '31')
    a.page.select_option('.modal #f_fecha_compra__d ~ .ds-m', '2')       # febrero: el 31 se ajusta al 28
    a.page.select_option('.modal #f_fecha_compra__d ~ .ds-y', 'otro'); a.page.select_option('.modal #f_fecha_compra__d ~ .ds-y', '1998')
    assert a.page.input_value('.modal [name="fecha_compra"]') == '1998-02-28'
    a.page.click('.modal [name="fecha_compra"] ~ .ds-hoy')
    assert a.page.input_value('.modal [name="fecha_compra"]') == a.ev("todayISO()")


def test_mayores_gastos_netos_de_devoluciones(app):
    a = app
    a.ev("""(() => { const c = S.categorias.find(x => x.tipo === 'gasto' && !x.gasto_fijo && !(x.parent_id && (catById(x.parent_id) || {}).gasto_fijo)); const cu = S.cuentas[0].id, f = todayISO();
      S.movimientos.push({ id: 'g100', tipo: 'gasto', importe: -1000, concepto: 'Cena grande', categoria_id: c.id, fecha: f, cuenta_id: cu, mes_imputacion: f },
        { id: 'd50', tipo: 'gasto', importe: 500, reembolso_de: 'g100', concepto: 'Bizum', categoria_id: c.id, fecha: f, cuenta_id: cu, mes_imputacion: f },
        { id: 'g75', tipo: 'gasto', importe: -750, concepto: 'Compra mayor', categoria_id: c.id, fecha: f, cuenta_id: cu, mes_imputacion: f }); })()""")
    a.ir('dashboard')
    top = a.page.locator('.top-list .it b').all_inner_texts()
    assert top.index('Compra mayor') < top.index('Cena grande')      # 750 > 1000 − 500
    assert 'Bizum' not in top


def test_amortizacion_sin_actualizar_baja_el_pendiente(app):
    """Una amortización anticipada registrada después del dato del banco tiene que bajar el capital pendiente (y subir el patrimonio)."""
    a = app
    r = a.ev("""(() => { const d = S.deudas.find(x => x.activa !== false && num(x.interes) > 0); if (!d) return null;
      _deudaCache = new Map(); const antes = deudaInfo(d).pendienteHoy;
      S.amortizaciones = (S.amortizaciones || []).concat([{ id: 'ax', deuda_id: d.id, fecha: todayISO(), importe: 3000 }]);
      _deudaCache = new Map(); const despues = deudaInfo(d).pendienteHoy;
      S.amortizaciones = S.amortizaciones.filter(x => x.id !== 'ax'); _deudaCache = new Map();
      return [antes, despues]; })()""")
    assert r is not None
    assert abs((r[0] - r[1]) - 3000) < 1


def test_chequeo_de_datos(app):
    a = app
    r = a.ev("""(() => { const m = S.movimientos.find(x => x.tipo === 'gasto');
      S.movimientos.push({ ...m, id: 'dup1' });
      const sec = chequeoDatos(); S.movimientos = S.movimientos.filter(x => x.id !== 'dup1');
      return sec.find(s => s.titulo.startsWith('Posibles movimientos duplicados')).items.length; })()""")
    assert r >= 1
    a.ir('ajustes'); a.page.click('[data-action="chequeo-datos"]'); a.page.wait_for_timeout(200)
    assert 'Revisión de tus datos' in a.page.locator('.modal').inner_text()

def test_garantia_sin_desfase_horario(app):
    assert app.ev("garantiaDe({ fecha_compra: '2025-03-10' })") == '2028-03-10'
    assert app.ev("garantiaDe({ fecha_compra: '2024-02-29' })") == '2027-02-28'


def test_tabla_amortizacion_incluye_mes_en_curso(app):
    a = app
    r = a.ev("""(() => { const d = S.deudas[0], orig = ledgerDeuda, hoy = ymOf(todayISO());
      window.ledgerDeuda = (x, ...k) => { const L = orig(x, ...k); return { ...L, pagos: L.pagos.filter(p => ymOf(p.fecha) < hoy) }; };
      const yms = filasAmortizacion(d).map(f => f.ym); window.ledgerDeuda = orig;
      return { hoy, tiene: yms.includes(hoy), unicos: new Set(yms).size === yms.length }; })()""")
    assert r['tiene'] and r['unicos']


def test_calendario_rejilla_y_detalle_del_dia(movil):
    a = movil
    a.page.click('[data-action="cal-open"]'); a.page.wait_for_timeout(200)
    assert a.page.locator('.cm-cell[data-f]').count() >= 28
    assert 'Lo que dice el mes' in a.texto('.cr-card')
    a.page.click('.cm-cell[data-f="2026-11-05"]'); a.page.wait_for_timeout(200)
    assert a.page.locator('.cd-dia').count() == 1 and 'Mercadona' in a.texto('.cd-card')
    a.page.click('.cd-card [data-action="cal-dia"]'); a.page.wait_for_timeout(200)
    assert a.page.locator('.cd-dia').count() > 1


def test_exportar_informe_csv_y_cambios(app):
    a = app
    md = a.ev("informeClaude({movimientos:true})")
    import re
    nums = [int(n) for n in re.findall(r'^## (\d+)\. ', md, re.M)]
    assert nums == list(range(1, len(nums) + 1))  # numeración sin huecos
    assert 'primera exportación' in md and 'fuera de medias' in md and 'Calidad de los datos' in md
    assert 'NaN' not in md and 'undefined' not in md
    # Al exportar se guardan los indicadores; la siguiente exportación compara
    a.ev("S._expInd = indicadoresExport([addMonths(mesActual(), -1)]); S._expInd.neto -= 1000; S._expInd.fecha = '2026-10-01'; guardarIndicadoresExport()")
    a.page.wait_for_timeout(200)
    md2 = a.ev("informeClaude()")
    assert 'Cambios desde la última exportación' in md2 and '+1.000 €' in md2
    csv = a.ev("movimientosCSV()")
    lineas = csv.strip().split('\n')
    assert lineas[0].lstrip('﻿').startswith('fecha,mes_nomina,tipo,categoria')
    assert len(lineas) == a.ev("S.movimientos.length") + 1


def test_guia_categorias_buscador(app):
    a = app
    a.ir('categorias')
    a.page.fill('#gc-q', 'itv'); a.page.wait_for_timeout(100)
    assert 'ITV e impuesto de circulación' in a.texto('#gc-res')
    a.page.fill('#gc-q', 'glovo'); a.page.wait_for_timeout(100)
    assert 'Comida a domicilio' in a.texto('#gc-res')
    assert a.page.locator('[data-action="guia-completar"]').count() == 0
    assert 'árbol recomendado' not in a.texto('.gc-card')


def test_vencimientos_y_calendario_ics(app):
    a = app
    a.ir('vencimientos')
    t = a.texto('#tab-vencimientos')
    assert 'ITV · Coche' in t and 'Fin de garantía' in t
    a.page.click('[data-action="venc-new"]'); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="titulo"]', 'Fin permanencia fibra')
    a.ev("(() => { const f = document.querySelector('.modal form'); const h = f.querySelector('[name=fecha]'); h.value = addDias(todayISO(), 20); h.dispatchEvent(new Event('change', {bubbles:true})); })()")
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(400)
    assert 'Fin permanencia fibra' in a.texto('#tab-vencimientos')
    ics = a.ev("vencimientosICS()")
    assert ics.startswith('BEGIN:VCALENDAR') and 'Fin permanencia fibra' in ics and 'TRIGGER:-P30D' in ics and ics.count('BEGIN:VEVENT') >= 2   # la ITV de prueba (30/11/2026) ya ha pasado


def test_fondo_de_emergencia_en_inicio(app):
    a = app
    a.ir('dashboard')
    assert a.page.locator('.fe-card').count() == 1
    F = a.ev("fondoEmergencia()")
    assert F['esencialMes'] > 0 and abs(F['cubiertos'] - F['disponible'] / F['esencialMes']) < 0.01
    # Encima de los datos del año
    assert a.ev("document.querySelector('.fe-card').compareDocumentPosition(document.querySelector('.ytd-sep')) & Node.DOCUMENT_POSITION_FOLLOWING") > 0
    a.page.click('.fe-card'); a.page.wait_for_timeout(150)
    a.page.select_option('.modal select[name="meses"]', '12'); a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(300)
    assert a.ev("cfgFondo().meses") == 12 and '12 meses' in a.texto('.fe-card')


def test_analisis_salud_comercios_hijos_simuladores(app):
    a = app
    a.ir('analisis')
    H = a.ev("saludFinanciera()")
    assert 0 <= H['nota'] <= 100 and len(H['comps']) == 6
    t = a.texto('#tab-analisis')
    assert 'Reparto ideal frente al real' in t and 'Coste de vida' in t and 'Lo que más sube la nota' in t
    assert a.page.locator('.hs-t').count() == 6 and a.page.locator('.an-nav button svg').count() == 7
    for sec, txt in [('comercios', 'Comercio a comercio'), ('hijos', 'Hijos')]:
        a.page.click(f'.an-nav [data-k="{sec}"]'); a.page.wait_for_timeout(150)
        assert txt in a.texto('#tab-analisis')
    # Al elegir una sección, la barra no vuelve al principio
    a.page.set_viewport_size({'width': 395, 'height': 852}); a.ev("render()"); a.page.wait_for_timeout(150)
    a.page.click('.an-nav [data-k="hogares"]'); a.page.wait_for_timeout(150)
    assert a.ev("document.querySelector('.an-nav').scrollLeft") > 0
    a.page.set_viewport_size({'width': 1280, 'height': 900})
    a.ir('simuladores')
    assert 'Mercadona' in a.ev("analisisComercios(12).map(o => o.n).join(',')")
    a.page.click('.calc-card[data-k="amort"]'); a.page.wait_for_timeout(150)
    assert 'intereses ahorrados' in a.texto('.sm-res')
    for k, txt in [('coche', 'Cuota'), ('jornada', 'Balance mensual'), ('casa2', 'Hipoteca')]:
        a.page.click('[data-action="calc-volver"]'); a.page.wait_for_timeout(100)
        a.page.click(f'.calc-card[data-k="{k}"]'); a.page.wait_for_timeout(150)
        assert txt in a.texto('.sm-res') and 'NaN' not in a.texto('.sm-res')
    a.ir('dashboard')
    assert a.page.locator('.an-mini').count() == 1


def test_informe_pdf_directo_sin_vista_previa(app):
    a = app
    a.ir('dashboard')
    a.ev("window.print = () => { window._impreso = true; }")
    a.page.click('[data-action="informe-pdf"]'); a.page.wait_for_timeout(300)
    if a.page.locator('[data-inf="periodo"]').count():                   # con un año de datos, deja elegir periodo o año
        a.page.click('[data-inf="periodo"]')
    a.page.wait_for_timeout(1200)
    assert a.page.locator('.modal-full').count() == 0  # sin vista previa
    # Sin las librerías (aquí no hay internet) cae a la impresión, con las 2 páginas en oscuro
    assert a.ev("window._impreso === true") or a.page.locator('.inf-off .ip').count() == 2
    html = a.ev("htmlInforme(periodMonths())")
    assert html.count('class="ip"') == 2 and 'NaN' not in html and 'undefined' not in html
    assert '¿A dónde fue cada euro?' in html and 'Indicadores clave' in html and 'Para entender el informe' in html
    # Nada pisa el pie de página, ni con muchos préstamos y vencimientos
    fondo = a.ev("""(() => { const c = document.createElement('div'); c.className = 'inf-root'; c.innerHTML = htmlInforme(periodMonths()); document.body.appendChild(c); ajustarPaginasInforme(c);
      const r = [...c.querySelectorAll('.ip')].map(p => { const f = p.querySelector('.ip-f'); return Math.max(...[...p.querySelector('.ip-in').children].filter(x => x !== f).map(x => x.getBoundingClientRect().bottom)) <= f.getBoundingClientRect().top; }); c.remove(); return r; })()""")
    assert fondo == [True, True]
    assert a.ev("getComputedStyle(Object.assign(document.body.appendChild(document.createElement('div')), {className: 'ip'})).backgroundColor") == 'rgb(11, 18, 32)'


def test_fondo_emergencia_cuenta_femer(app):
    a = app
    a.ev("S.cuentas.forEach(c => { if (/emergencia/i.test(c.nombre)) c.nombre = 'Ahorro viejo'; }); S.cuentas.push({id:'fem', nombre:'FEMER', tipo:'ahorro', saldo_inicial:6000, fecha_saldo_inicial:'2026-01-01', activa:true}); render()")
    F = a.ev("fondoEmergencia()")
    assert F['cuenta']['nombre'] == 'FEMER' and abs(F['disponible'] - a.ev("Calc.valor(S.cuentas.find(c => c.id === 'fem'))")) < 0.01
    assert 'en FEMER' in a.texto('.fe-card')


def test_mes_en_curso_sigue_a_la_nomina(app):
    a = app
    a.ir('dashboard')
    m0 = a.ev("mesActual()")
    assert a.ev("S.period.ref") == m0 and a.ev("S.movFilter.mes") == m0
    # Llega (p. ej. del banco) la nómina que abre el mes siguiente
    a.ev("""(() => { const sig = addMonths(mesActual(), 1); S.movimientos.push({id:'nomx', cuenta_id:'a', fecha: todayISO(), mes_imputacion: sig + '-01', concepto:'NOMINA', importe:3200, tipo:'ingreso', categoria_id:'i1'}); _ciclos = null; render(); })()""")
    m1 = a.ev("mesActual()")
    assert m1 > m0 and a.ev("S.period.ref") == m1 and a.ev("S.movFilter.mes") == m1


def test_selector_categoria_en_dos_pasos(app):
    a = app
    a.ev("openQuick('gasto')"); a.page.wait_for_timeout(200)
    raices = a.ev("[...document.querySelector('.cp-raiz').options].map(o => o.value).filter(Boolean)")
    assert raices and all(a.ev(f"catById('{r}').tipo") == 'gasto' and not a.ev(f"catById('{r}').parent_id") for r in raices)
    padre = a.ev("S.categorias.find(c => c.tipo === 'gasto' && !c.parent_id && childrenOf(c.id).length).id")
    a.page.select_option('.cp-raiz', padre); a.page.wait_for_timeout(100)
    subs = a.ev("[...document.querySelector('.cp-sub').options].map(o => o.value)")
    hijo = a.ev(f"childrenOf('{padre}')[0].id")
    assert hijo in subs and len(subs) == a.ev(f"childrenOf('{padre}').length") + 1
    a.page.select_option('.cp-sub', hijo)
    assert a.ev("document.querySelector('#q-cat').value") == hijo
    # En ingresos solo categorías de ingreso
    a.page.click('#q-seg [data-q="ingreso"]'); a.page.wait_for_timeout(200)
    assert all(a.ev(f"catById('{r}').tipo") == 'ingreso' for r in a.ev("[...document.querySelector('.cp-raiz').options].map(o => o.value).filter(Boolean)"))


def test_cierre_categoria_y_subcategoria(app):
    a = app
    # Un gasto sin categoría en el mes en curso y una categoría con subcategorías
    a.ev("""(()=>{const r=S.categorias.find(c=>c.tipo==='gasto'&&!c.parent_id&&childrenOf(c.id).length);
      window._r=r.id; window._h=childrenOf(r.id)[0].id;})()""")
    a.ev("""(async()=>{const [m]=await DB.insert('movimientos',[{id:'sc1',tipo:'gasto',importe:-9,fecha:rangoCiclo(mesActual()).ini,concepto:'Sin cat',cuenta_id:'c'}]); S.movimientos.push(m);})()""")
    a.ev("S.dashCierre=mesActual(); Actions.tab({dataset:{tab:'cierre'}})"); a.page.wait_for_timeout(200)
    raiz = a.page.locator('.cz-pick .cp-raiz')
    assert raiz.count() == 1
    raiz.select_option(a.ev('window._r')); a.page.wait_for_timeout(200)
    # No se guarda todavía: sigue en la lista y aparece el selector de subcategoría habilitado
    assert a.ev("S.movimientos.find(m=>m.id==='sc1').categoria_id") in (None, '')
    sub = a.page.locator('.cz-pick .cp-sub')
    assert sub.is_enabled()
    assert a.page.locator('.toast:has-text("Categoría guardada")').count() == 0
    sub.select_option(a.ev('window._h')); a.page.wait_for_timeout(300)
    assert a.page.locator('.toast:has-text("Categoría guardada")').count() == 1


def _arrastrar(a, origen, destino):
    o = a.page.locator(origen).bounding_box(); d = a.page.locator(destino).bounding_box()
    a.page.mouse.move(o['x'] + o['width'] / 2, o['y'] + o['height'] / 2); a.page.mouse.down(); a.page.wait_for_timeout(550)
    for k in range(1, 9):
        a.page.mouse.move(o['x'] + o['width'] / 2 + (d['x'] - o['x']) * k / 8, o['y'] + o['height'] / 2 + (d['y'] + d['height'] * .8 - o['y'] - o['height'] / 2) * k / 8); a.page.wait_for_timeout(30)
    a.page.mouse.up(); a.page.wait_for_timeout(300)


def test_ordenar_cuentas_arrastrando(app):
    a = app
    a.ir('cuentas')
    ids = a.ev("[...document.querySelectorAll('.acc-liq > [data-sort-id]')].map(n=>n.dataset.sortId)")
    assert len(ids) >= 2 and a.page.locator('.ord-hint').count() == 1
    _arrastrar(a, f'.acc-liq > [data-sort-id="{ids[0]}"]', f'.acc-liq > [data-sort-id="{ids[-1]}"]')
    nuevo = a.ev("[...document.querySelectorAll('.acc-liq > [data-sort-id]')].map(n=>n.dataset.sortId)")
    assert nuevo[-1] == ids[0] and sorted(nuevo) == sorted(ids)
    assert a.page.locator('.modal').count() == 0  # el arrastre no abre el menú de la cuenta
    # El formulario de cuenta ya no tiene «Orden»
    a.ev("Actions['cuenta-new']()"); a.page.wait_for_timeout(150)
    assert a.page.locator('.modal [name="orden"]').count() == 0


def test_ordenar_categorias_arrastrando(app):
    a = app
    a.ir('categorias')
    lista = '.cat-list[data-sort] >> nth=0'
    ids = a.ev("[...document.querySelector('.cat-list').children].filter(n=>n.dataset.sortId).map(n=>n.dataset.sortId)")
    assert len(ids) >= 2
    _arrastrar(a, f'.cat-grp[data-sort-id="{ids[0]}"] .cat-r.lvl0', f'.cat-grp[data-sort-id="{ids[1]}"]')
    nuevo = a.ev("[...document.querySelector('.cat-list').children].filter(n=>n.dataset.sortId).map(n=>n.dataset.sortId)")
    assert nuevo[:2] == [ids[1], ids[0]]
    assert a.ev(f"catById('{ids[0]}').orden") == 2


def test_presupuestos_categorias_plegables(app):
    a = app
    a.ev("localStorage.removeItem('pf_cat_abiertas')")
    a.ir('categorias')
    r = a.ev("S.categorias.find(c=>c.tipo==='gasto'&&!c.parent_id&&childrenOf(c.id).length).id")
    sub = f'.cat-grp[data-sort-id="{r}"] .cat-r.lvl1 >> nth=0'
    assert not a.page.locator(sub).is_visible()          # plegadas por defecto
    a.page.click(f'.cat-grp[data-sort-id="{r}"] .cat-r.lvl0 .cr-name'); a.page.wait_for_timeout(100)
    assert a.page.locator(sub).is_visible()
    a.ev("render()"); a.page.wait_for_timeout(100)
    assert a.page.locator(sub).is_visible()              # se recuerda
    a.page.click(f'.cat-grp[data-sort-id="{r}"] .cat-r.lvl0 .cr-name'); a.page.wait_for_timeout(100)
    assert not a.page.locator(sub).is_visible()


def test_conciliar_inversion_con_broker(app):
    a = app
    if not a.ev("S.v10 && !!valorAutoCuenta(cuentaById('d'))"):
        return
    antes = a.ev("Calc.valor(cuentaById('d'))")
    real = round(antes * 0.97, 2)
    a.ir('inversiones'); a.ev("Actions['inv-open']({dataset:{id:'d'}})"); a.page.wait_for_timeout(200)
    a.page.click('[data-action="cuenta-valor"][data-id="d"] >> nth=0'); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="valor"]', str(real)); a.page.wait_for_timeout(50)
    assert 'Diferencia con la app' in a.texto('.modal')
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(400)
    assert abs(a.ev("Calc.valor(cuentaById('d'))") - real) < 0.02
    # El cálculo por participaciones × precio ya da lo mismo que el valor conciliado
    assert abs(a.ev("valorAutoCuenta(cuentaById('d')).valor - num(cuentaById('d').valor_mercado)")) < 0.02
    # Las participaciones se han ajustado en la misma proporción y siguen al precio
    assert a.ev("S.posiciones.find(p=>p.id==='ps1').participaciones") != 250


def test_dividir_movimiento(app):
    a = app
    a.ev("S.tab='cuentas'; render()"); a.page.wait_for_timeout(100)
    n0 = a.ev("S.movimientos.length"); sa = a.ev("Calc.saldo(cuentaById('a'))")
    a.ev("abrirDividir(S.movimientos.find(m=>m.id==='m3'))"); a.page.wait_for_timeout(150)   # Mercadona −120,50
    imps = a.page.locator('.modal .dv-imp')
    imps.nth(1).fill('30'); a.page.wait_for_timeout(50)
    assert imps.nth(0).input_value() == '90.50'           # la primera se ajusta sola
    cat = a.ev("S.categorias.find(c=>c.tipo==='gasto' && c.id!=='g4').id")
    a.ev(f"(()=>{{const s=document.querySelectorAll('.modal select.dv-cat')[1]; s.value='{cat}'; s.dispatchEvent(new Event('change',{{bubbles:true}}));}})()")
    a.page.click('.modal .dv-ok'); a.page.wait_for_timeout(400)
    assert a.ev("S.movimientos.length") == n0 + 1
    assert a.ev("Calc.saldo(cuentaById('a'))") == sa      # el saldo no cambia
    partes = a.ev("S.movimientos.filter(m=>m.concepto==='Mercadona' && m.fecha==='2026-11-05').map(m=>[m.importe, m.categoria_id]).sort()")
    assert sorted(p[0] for p in partes) == [-90.5, -30]


def test_cambiar_dia_plan_quita_aportacion_adelantada(app):
    a = app
    a.ev("""(async () => { const hoy = todayISO();
      const [p] = await DB.insert('aportaciones_periodicas', [{id:'apX', cuenta_id:'d', cuenta_origen_id:'a', importe:100, dia_mes:+hoy.slice(8,10), desde: hoy, activo:true}]);
      await reloadTable('aportaciones_periodicas'); await generarAportaciones(); })()""")
    a.page.wait_for_timeout(300)
    assert a.ev("S.movimientos.filter(m => (m.hash_import||'').startsWith('auto|apX|')).length") == 1
    vd = a.ev("Calc.valor(cuentaById('d'))")
    nuevo = a.ev("Math.min(28, +todayISO().slice(8,10) + 1)")
    if nuevo <= a.ev("+todayISO().slice(8,10)"):
        return  # día 28: no hay «mañana» en el mismo mes para el plan
    a.ev(f"guardarAportPeriodica('d', 'apX', {{cuenta_origen_id:'a', importe:100, dia_mes:{nuevo}, desde: todayISO(), activo:true}})")
    a.page.wait_for_timeout(400)
    assert a.ev("S.movimientos.filter(m => (m.hash_import||'').startsWith('auto|apX|')).length") == 0
    assert abs(a.ev("Calc.valor(cuentaById('d'))") - (vd - 100)) < 0.01


def test_presupuesto_bimensual(app):
    """Pienso: 60 € cada 2 meses. El mes que compras el saco no salta «presupuesto superado»: se compara con los últimos 2 meses."""
    a = app
    a.ev("""(async () => { await DB.insert('categorias', [{ id: 'gP', nombre: 'Pienso', tipo: 'gasto', parent_id: 'g3', presupuesto_mensual: 30 }]); await reloadTable('categorias'); })()""")
    a.page.wait_for_timeout(200)
    a.ev("openCatForm(catById('gP'), 'gasto')"); a.page.wait_for_timeout(200)
    assert a.page.locator('.modal [name="periodo"] option[value="2"]').count() == 1
    a.page.select_option('.modal [name="periodo"]', '2')
    assert 'cada 2 meses' in a.texto('.modal')
    a.page.fill('.modal [name="importe"]', '60')
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(400)
    assert a.ev("catById('gP').presupuesto_mensual") == 30 and a.ev("presPeriodo(catById('gP'))") == 2
    # Al reabrir, se ve como «Bimensual · 60 €»
    a.ev("openCatForm(catById('gP'), 'gasto')"); a.page.wait_for_timeout(200)
    assert a.page.input_value('.modal [name="periodo"]') == '2' and float(a.page.input_value('.modal [name="importe"]')) == 60
    a.page.keyboard.press('Escape'); a.page.wait_for_timeout(150)
    # Compro un saco de 60 € este mes
    a.ev("""(async () => { const ym = periodMonths()[0]; const f = rangoCiclo(ym).ini;
      await DB.insert('movimientos', [{ id: 'saco', cuenta_id: 'a', fecha: f, mes_imputacion: ym + '-01', concepto: 'Saco pienso', importe: -60, tipo: 'gasto', categoria_id: 'gP' }]); await reloadTable('movimientos'); })()""")
    a.page.wait_for_timeout(300)
    r = a.ev("""(() => { const ms = periodMonths(), st = periodStats(ms), rows = budgetRows(st.movs.filter(m => m.tipo === 'gasto'), 1, ms);
      const f = rows.find(x => x.catId === 'gP'); const A = buildAlertas(ms, st, Calc.patrimonio(), rows).map(x => x.t);
      return [f && f.periodo, f && f.bud, f && f.spent, A.filter(t => t.includes('Pienso'))]; })()""")
    assert r == [2, 60, 60, []], r
    a.ir('dashboard')
    t = a.texto('#tab-dashboard')
    assert 'bimensual' in t
    # Si en esos 2 meses se gasta más de 60 €, sí avisa
    a.ev("""(async () => { const ym = periodMonths()[0];
      await DB.insert('movimientos', [{ id: 'saco2', cuenta_id: 'a', fecha: rangoCiclo(ym).ini, mes_imputacion: ym + '-01', concepto: 'Otro saco', importe: -40, tipo: 'gasto', categoria_id: 'gP' }]); await reloadTable('movimientos'); })()""")
    a.page.wait_for_timeout(300)
    r = a.ev("""(() => { const ms = periodMonths(), st = periodStats(ms), rows = budgetRows(st.movs.filter(m => m.tipo === 'gasto'), 1, ms);
      return buildAlertas(ms, st, Calc.patrimonio(), rows).map(x => x.t).filter(t => t.includes('Pienso')); })()""")
    assert len(r) == 1 and 'bimensual' in r[0], r


def test_movimientos_solo_cuentas_dia_a_dia(app):
    """Movimientos, por defecto: solo Principal y Efectivo. 100 € de la Principal al Fondo de emergencia sale una vez (−100 → Fondo)."""
    a = app
    a.ev("""(async () => { const ym = periodMonths()[0], f = rangoCiclo(ym).ini;
      await guardarMovimiento({ tipo: 'transferencia', fecha: f, concepto: 'Al fondo', importe: -100, cuenta_id: 'a', cuenta_contraria_id: 'b', subtipo_transferencia: 'ahorro' }); })()""")
    a.page.wait_for_timeout(400)
    assert a.ev("S.movimientos.filter(m => m.concepto === 'Al fondo').length") == 2      # en la base siguen las dos patas
    a.ir('cuentas')
    assert a.page.input_value('#mf-cuenta') == '' and 'Día a día' in a.page.locator('#mf-cuenta option').first.inner_text()
    filas = a.ev("filteredMovs().filter(m => m.concepto === 'Al fondo').map(m => [m.cuenta_id, m.importe])")
    assert filas == [['a', -100]], filas
    assert a.ev("filteredMovs().every(m => m.cuenta_id === 'a' || m.cuenta_id === 'c')")
    a.page.select_option('#mf-cuenta', '_todas'); a.page.wait_for_timeout(150)
    assert len(a.ev("filteredMovs().filter(m => m.concepto === 'Al fondo')")) == 2
    a.page.select_option('#mf-cuenta', 'b'); a.page.wait_for_timeout(150)
    assert a.ev("filteredMovs().filter(m => m.concepto === 'Al fondo').map(m => m.importe)") == [100]


def test_movimientos_sin_el_efectivo_del_broker(app):
    """«Inversión niños (efectivo)» solo alimenta el plan automático: su −100 → Inversión niños no sale en el día a día."""
    a = app
    a.ev("""(async () => {
      await DB.insert('cuentas', [{ id: 'e2', nombre: 'Inversión niños (efectivo)', tipo: 'efectivo', saldo_inicial: 0, fecha_saldo_inicial: '2026-10-01', orden: 5, activa: true }]); await reloadTable('cuentas');
      S.aportaciones_periodicas[0].cuenta_origen_id = 'e2';
      const ym = periodMonths()[0], f = rangoCiclo(ym).ini;
      await guardarMovimiento({ tipo: 'transferencia', fecha: f, concepto: 'Plan niños', importe: -100, cuenta_id: 'e2', cuenta_contraria_id: 'd', subtipo_transferencia: 'inversion' });
    })()""")
    a.page.wait_for_timeout(400)
    a.ir('cuentas')
    assert a.ev("filteredMovs().filter(m => m.concepto === 'Plan niños').length") == 0
    assert a.ev("[...cuentasDiario()].sort()") == ['a', 'c']
    assert 'Inversión niños (efectivo)' not in a.page.locator('#mf-cuenta option').first.inner_text()


def test_transferencia_importada_al_fondo_cuenta_como_ahorro(app):
    """Una transferencia de la Principal al fondo que llegó del banco como «reajuste de liquidez» cuenta en la tasa de ahorro."""
    a = app
    r = a.ev("""(async () => { const ms = periodMonths(), antes = periodStats(ms).aport.ahorro, f = rangoCiclo(ms[0]).ini;
      await guardarMovimiento({ tipo: 'transferencia', fecha: f, concepto: 'Traspaso banco', importe: -250, cuenta_id: 'a', cuenta_contraria_id: 'b', subtipo_transferencia: 'liquidez' });
      const st = periodStats(ms); return [round2(st.aport.ahorro - antes), st.aport.liquidez]; })()""")
    assert r[0] == 250, r


def test_aportacion_actualizada_con_ipc(app):
    """Plan de 100 €/mes desde octubre de 2026 con «subir con el IPC»: al publicarse el IPC de diciembre (2,9 %)
    se propone 3/12 de esa subida el primer año; al aplicarla cambia el plan y queda en el registro."""
    a = app
    a.ev("S.ajustesRows = (S.ajustesRows || []).filter(r => r.clave !== 'ipc').concat([{ clave: 'ipc', valor: { series: { general: { '2026-11': 3.1 } } } }])")
    a.ir('inversiones'); a.ev("Actions['inv-open']({dataset:{id:'d'}})"); a.page.wait_for_timeout(200)
    a.page.click('[data-action="ipa-on"]'); a.page.wait_for_timeout(300)
    t = a.texto('#tab-inversiones')
    assert 'Actualizada con el IPC' in t and 'enero de 2027' in t and '3/12' in t
    assert a.ev("planesIpcPendientes().length") == 0                      # el IPC de diciembre aún no está
    a.ev("S.ajustesRows.find(r => r.clave === 'ipc').valor.series.general['2026-12'] = 2.9; render()"); a.page.wait_for_timeout(200)
    r = a.ev("revisionIpc(S.aportaciones_periodicas[0])")
    assert r['pendiente'] and r['despues'] == 100.73, r
    al = a.ev("buildAlertas(periodMonths(), periodStats(periodMonths()), Calc.patrimonio(), []).filter(x => x.ic === '📈').map(x => x.t)")
    assert len(al) == 1
    a.page.click('#tab-inversiones [data-action="ipa-aplicar"]'); a.page.wait_for_timeout(400)
    assert a.ev("S.aportaciones_periodicas[0].importe") == 100.73
    assert a.ev("ipcAportDe('ap1').hist.length") == 1 and a.ev("planesIpcPendientes().length") == 0
    assert '100,73' in a.texto('.ipa-hist')
    # El formulario del plan muestra la casilla marcada
    a.ev("Actions['ap-edit']({dataset:{id:'ap1'}})"); a.page.wait_for_timeout(200)
    assert a.page.is_checked('.modal [name="ipc"]')


def test_aportacion_ipc_cantidad_propia(app):
    """«Otra cantidad…»: con el IPC delante, eliges tu importe (p. ej. redondear a 105 €) y queda marcado como tuyo."""
    a = app
    a.ev("""S.ajustesRows = (S.ajustesRows || []).filter(r => r.clave !== 'ipc' && r.clave !== 'ipc_aport')
      .concat([{ clave: 'ipc', valor: { series: { general: { '2026-12': 4 } } } }, { clave: 'ipc_aport', valor: { ap1: { on: true, desde: '2026-01', hist: [] } } }])""")
    a.ir('inversiones'); a.ev("Actions['inv-open']({dataset:{id:'d'}})"); a.page.wait_for_timeout(200)
    assert 'Aplicar 104,00' in a.texto('.ipa')
    a.page.click('.ipa [data-action="ipa-otro"]'); a.page.wait_for_timeout(200)
    t = a.texto('.modal')
    assert 'IPC 2026' in t and '104,00' in t
    assert a.page.input_value('.modal [name="importe"]') in ('104', '104.00', '104.0')
    a.page.click('.modal [data-ipa-v="105"]'); a.page.wait_for_timeout(50)
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(500)
    assert a.ev("S.aportaciones_periodicas[0].importe") == 105
    h = a.ev("ipcAportDe('ap1').hist[0]")
    assert h['despues'] == 105 and h['calculado'] == 104 and h['propio'] and h['aplicado']
    assert 'tuyo' in a.texto('.ipa-hist')


def test_tabla_amortizacion_por_anios_y_amortizacion(app):
    """Tabla por años con selector; una amortización registrada aparece en su año y, con la misma cuota, baja el pendiente y los intereses."""
    a = app
    a.ir('deudas'); a.ev("S.deudaSel = S.deudas[0].id; render()"); a.page.wait_for_timeout(300)
    t = a.texto('#tab-deudas').lower()
    assert 'total interés' in t and 'intereses ahorrados' in t and 'rentab' not in t and 'Banco' not in a.texto('.ta-tbl thead')
    assert a.page.locator('.ta-tbl .ta-in').count() == 0 and a.page.locator('#sim-desde[type="date"]').count() == 1
    anio = a.page.input_value('.ta-anio-s')
    a.page.click('.ta-sel [data-action="ta-anio"] >> nth=1'); a.page.wait_for_timeout(200)
    assert a.page.input_value('.ta-anio-s') == str(int(anio) + 1)
    d = a.ev("S.deudas[0].id")
    antes = a.ev(f"filasAmortizacion(S.deudas[0]).filter(x => x.tipo === 'prevista').slice(0, 1)[0]")
    a.ev(f"openAmortizacion(S.deudas[0], 5000)"); a.page.wait_for_timeout(200)
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(600)
    rows = a.ev("filasAmortizacion(S.deudas[0])")
    ex = [r for r in rows if r['tipo'] == 'extra']
    assert len(ex) == 1 and ex[0]['capital'] == 5000
    desp = [r for r in rows if r['tipo'] == 'prevista'][0]
    assert desp['interes'] < antes['interes'] and abs((desp['interes'] + desp['capital']) - (antes['interes'] + antes['capital'])) < 0.05   # misma cuota
    a.ev("S.deudaAnio = {}; render()"); a.page.wait_for_timeout(200)
    assert 'Amortización' in a.texto('.ta-tbl tbody')


def test_simulador_amortizaciones_y_calculadora(app):
    """«Simulador de amortizaciones» en el préstamo con enlace a la calculadora completa (resumen, gráfico y año a año)."""
    a = app
    a.ir('deudas'); a.ev("S.deudaSel = S.deudas[0].id; render()"); a.page.wait_for_timeout(200)
    assert 'Simulador de amortizaciones' in a.texto('#tab-deudas') and '¿amortizo' not in a.texto('#tab-deudas')
    a.page.click('[data-action="deu-calc"]'); a.page.wait_for_timeout(300)
    assert a.ev("S.tab") == 'simuladores' and a.ev("S.calc") == 'prestamo'
    a.page.fill('#sim-imp', '3000'); a.page.click('[data-action="deu-sim"]'); a.page.wait_for_timeout(300)
    assert a.page.locator('.sa-res').count() == 1 and a.page.locator('#ch-sa').count() == 1 and a.page.locator('.sa-anual tbody tr').count() > 5
    # Mismo alto en todas las casillas del formulario
    altos = a.ev("[...document.querySelectorAll('.sa-form input:not([hidden]), .sa-form select')].filter(e => e.offsetParent).map(e => e.offsetHeight)")
    assert len(set(altos)) == 1, altos


def test_inmueble_coste_real_y_referencias(app):
    """Inmuebles: los gastos salen de tus movimientos (comunidad), el seguro de la póliza y, si no hay pagos, lo escrito a mano."""
    app.ev("S.assetOpen = new Proxy({}, { get: () => true })")   # tarjetas desplegadas
    a = app
    a.ev("""(async () => { await DB.insert('categorias', [{ id: 'gC', nombre: 'Comunidad', tipo: 'gasto', parent_id: 'g1', presupuesto_mensual: 0 }]); await reloadTable('categorias');
      const f = addDias(todayISO(), -20), f2 = addDias(todayISO(), -50);
      await DB.insert('movimientos', [{ id: 'cm1', cuenta_id: 'a', fecha: f, mes_imputacion: ymOf(f) + '-01', concepto: 'Comunidad', importe: -55, tipo: 'gasto', categoria_id: 'gC' },
        { id: 'cm2', cuenta_id: 'a', fecha: f2, mes_imputacion: ymOf(f2) + '-01', concepto: 'Comunidad', importe: -55, tipo: 'gasto', categoria_id: 'gC' }]); await reloadTable('movimientos'); })()""")
    a.page.wait_for_timeout(300)
    r = a.ev("(() => { const i = S.inmuebles[0], C = costeVivienda(i); return Object.fromEntries(C.gastos.map(o => [o.g[0], [o.fuente, o.v]])); })()")
    assert r['comunidad'][0] == 'movimientos' and r['comunidad'][1] >= 110
    assert r['seguro'][0] == 'póliza' and r['ibi'][0] == 'a mano'
    a.ir('inmuebles')
    assert 'Os cuesta vivir en ella' in a.texto('#tab-inmuebles') and 'tus movimientos' in a.texto('.inm-lines')
    a.page.click('.inm-acts [data-action="inm-refs"]'); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="tasacion"]', '260000'); a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(400)
    assert 'Tasación del banco' in a.texto('.inm-refs')


def test_vehiculo_gastos_por_categoria_precio_y_prestamo(app):
    """Vehículos: cuenta su categoría por el nombre («Gasoil Autocaravana»), precio de venta con anuncios y préstamo vinculado."""
    app.ev("S.assetOpen = new Proxy({}, { get: () => true })")   # tarjetas desplegadas
    a = app
    a.ev("""(async () => { await DB.insert('categorias', [{ id: 'gGA', nombre: 'Gasoil Autocaravana', tipo: 'gasto', parent_id: 'g3', presupuesto_mensual: 0 }]); await reloadTable('categorias');
      const f = addDias(todayISO(), -10);
      await DB.insert('movimientos', [{ id: 'ga1', cuenta_id: 'a', fecha: f, mes_imputacion: ymOf(f) + '-01', concepto: 'Repsol', importe: -90, tipo: 'gasto', categoria_id: 'gGA' }]); await reloadTable('movimientos');
      await guardarVehCfg('deuda_veh', S.deudas[0].id, 'v2'); })()""")
    a.page.wait_for_timeout(300)
    M = a.ev("costeMesVehiculo(S.vehiculos.find(v => v.id === 'v2')).partes")
    assert M['combustible'] == 90
    a.ir('vehiculos')
    assert 'pendiente' in a.texto('.veh-card2 >> nth=1')                     # préstamo vinculado en su ficha
    a.page.click('[data-action="veh-valor"][data-id="v2"] >> nth=0'); a.page.wait_for_timeout(200)
    for k, p in enumerate((50000, 52000, 56000)): a.page.fill(f'.modal [name="p{k}"]', str(p))
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(500)
    v = a.ev("S.vehiculos.find(v => v.id === 'v2')")
    assert v['valor_actual'] == 49400 and v['fecha_valoracion']              # mediana 52.000 − 5 %
    assert len(a.ev("vehCfg('veh_anuncios', 'v2')")) == 3


def test_futuro_vencimientos_iconos_y_datos(app):
    a = app
    a.ir('vencimientos')
    t = a.texto('#tab-vencimientos')
    assert 'Por confirmar' in t and 'El pago más grande' in t
    assert 'no tiene fecha de vencimiento' in t                          # el seguro de prueba no tiene fecha
    assert a.page.locator('#tab-vencimientos .vz-row .vz-ico svg').count() >= 2
    assert '🚗' not in t and '🧾' not in t
    # La ITV vencida pide anotarla, no repite la descripción de la anterior
    assert 'Anótala en el libro del vehículo' in t
    a.page.locator('#tab-vencimientos .vz-row', has_text='Revisión y aceite · Coche').click(); a.page.wait_for_timeout(200)
    assert a.ev("S.tab") == 'vehiculos'


def test_prevision_paga_extra_y_tabla(app):
    a = app
    a.ev("(() => { const m = S.movimientos.find(x => x.fecha === '2026-06-27' && /NOMINA/.test(x.concepto)); m.importe = 4800; })()")
    P = a.ev("(() => { const P = calcularPrevision(12, false); return { extras: P.extras, jun: P.meses.find(m => m.ym === '2027-06').items.filter(x => x.concepto === 'Paga extra').map(x => x.importe), ene: P.meses.find(m => m.ym === '2027-01').ingresos }; })()")
    assert P['extras'] and P['extras'][0]['mes'] == '06'
    assert P['jun'] == [1600] and P['ene'] == 3200
    a.ir('planificacion')
    t = a.texto('#tab-planificacion')
    assert 'Entra en un mes normal' in t and 'Sale en un mes normal' in t and 'paga extra en jun' in t
    assert a.page.locator('.pv-mes').count() == 6 and 'De dónde salen estas cifras' in t


def test_proyeccion_coherente(app):
    a = app
    a.ir('futuro')
    t = a.texto('#tab-futuro')
    assert 'Camino a vivir de rentas' in t and 'Capital que da rentas hoy' in t
    assert a.page.locator('#tab-futuro .bar').count() == 0                # sin barra de progreso repetida
    assert 'habéis ahorrado' in t                                         # avisa de lo que se ahorra y no se invierte
    # La tabla cuadra: inversiones + vivienda + otros − deudas = neto (en euros de hoy)
    ok = a.ev("""(() => { const sup = supuestos(), ME = proyectar(sup.rentM, sup); return ME.every(r => Math.abs(r.liquidez + r.inversiones + r.inmuebles + r.vehiculos - r.deudas - r.neto) < 1); })()""")
    assert ok
    a.ir('simuladores')
    assert a.page.locator('.calc-card .calc-i svg').count() == a.page.locator('.calc-card').count()


def test_informe_anual(app):
    a = app
    assert a.ev("aniosInforme()")[0] == 2026
    html = a.ev("htmlInformeAnual(2026)")
    assert html.count('class="ip"') == 3 and 'NaN' not in html and 'undefined' not in html
    assert 'Vuestro 2026' in html and 'En qué se fue el dinero' in html and 'Lo mejor del año' in html
    fondo = a.ev("""(() => { const c = document.createElement('div'); c.className = 'inf-root'; c.innerHTML = htmlInformeAnual(2026); document.body.appendChild(c); ajustarPaginasInforme(c);
      const r = [...c.querySelectorAll('.ip')].map(p => { const f = p.querySelector('.ip-f'); return Math.max(...[...p.querySelector('.ip-in').children].filter(x => x !== f).map(x => x.getBoundingClientRect().bottom)) <= f.getBoundingClientRect().top; }); c.remove(); return r; })()""")
    assert fondo == [True, True, True]
    a.ir('dashboard')
    a.page.click('[data-action="informe-pdf"]'); a.page.wait_for_timeout(200)
    assert a.page.locator('[data-inf="2026"]').count() == 1


def test_os_deben_y_libro_casa(app):
    a = app
    neto0 = a.ev("Calc.patrimonio().neto")
    a.ir('prestados')
    a.page.click('[data-action="pr-new"]'); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="persona"]', 'Mi hermano'); a.page.fill('.modal [name="importe"]', '1500')
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(400)
    assert abs(a.ev("Calc.patrimonio().neto") - neto0) < 0.01           # no suma al patrimonio
    a.page.click('[data-action="pr-dev"]'); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="importe"]', '500'); a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(400)
    t = a.texto('#tab-prestados')
    assert 'Mi hermano' in t and 'Han devuelto' in t and abs(a.ev("totalPrestado()") - 1000) < 0.01
    a.ir('patrimonio')
    assert 'Os deben' in a.texto('#tab-patrimonio')
    # Libro de la casa: anotación con próxima revisión → sale en Vencimientos
    a.ev("S.assetOpen = new Proxy({}, { get: () => true })")
    a.ir('inmuebles')
    a.page.click('[data-action="casa-new"]'); a.page.wait_for_timeout(150)
    a.page.select_option('.modal [name="tipo"]', 'caldera'); a.page.fill('.modal [name="coste"]', '90')
    a.ev("(() => { const h = document.querySelector('.modal [name=proxima]'); h.value = addDias(todayISO(), 20); h.dispatchEvent(new Event('change', {bubbles:true})); })()")
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(400)
    assert 'Libro de la casa' in a.texto('#tab-inmuebles') and 'Caldera y calefacción' in a.texto('#tab-inmuebles')
    a.ir('vencimientos')
    assert 'Caldera y calefacción' in a.texto('#tab-vencimientos')


def test_conciliar_efectivo_apunta_diferencia(app):
    a = app
    c = a.ev("S.cuentas.find(c => c.tipo === 'efectivo').id")
    antes = a.ev(f"Calc.saldo(cuentaById('{c}'))")
    a.ev(f"Actions['cuenta-conciliar']({{ dataset: {{ id: '{c}' }} }})"); a.page.wait_for_timeout(150)
    a.page.fill('.modal [name="saldo"]', str(round(antes - 37, 2)))
    a.page.click('.modal button[type="submit"]'); a.page.wait_for_timeout(500)
    m = a.ev("S.movimientos.filter(m => m.concepto === 'Efectivo sin apuntar').map(m => m.importe)")
    assert m == [-37]
    assert abs(a.ev(f"Calc.saldo(cuentaById('{c}'))") - (antes - 37)) < 0.01


def test_renta_borrador(app):
    a = app
    # Escalas: 40.300 € de base y un hijo menor de 3 (a medias) → cuotas conocidas
    r = a.ev("liquidarIRPF({ trabajo: { bruto: 45000, cotiz: 2700 }, hijos: 1, hijos3: 1, mitadHijos: true, retenciones: 9000 })")
    assert abs(r['blg'] - 40300) < 0.01 and abs(r['cgE'] - (5306.25 - 774.25)) < 0.01
    assert abs(r['cgA'] - (escala := a.ev("escalaIRPF(40300, IRPF.andalucia) - escalaIRPF(8459, IRPF.andalucia)"))) < 0.01
    assert abs(r['marginal'] - 0.37) < 1e-9 and r['resultado'] < 0
    assert abs(a.ev("reduccionTrabajo(16000)") - (7302 - 1.75 * 1148)) < 0.01 and a.ev("reduccionTrabajo(25000)") == 0
    a.ir('renta')
    assert 'Rellenar datos' in a.texto('#tab-renta')
    a.ev("anGuardar('renta', {2026: {modo:'nomina', bm:3000, rm:540, cm:190, extra:1600, n_extras:2, hijos:1, hijos3:1, pareja_rn:14000, pareja_pagos:1400, pareja_mat:true}})")
    a.ev("render()"); a.page.wait_for_timeout(200)
    t = a.texto('#tab-renta')
    assert 'Individual o conjunta' in t and 'Tipo marginal' in t and 'plan de pensiones' in t
    R = a.ev("(() => { const R = calcularRenta(2026); return [R.T.bruto, R.T.ret, R.individualTotal < R.conjunta.resultado]; })()")
    assert R[0] == 39200 and R[1] == 7056 and R[2] is True


def test_resumen_semanal(app):
    a = app
    R = a.ev("resumenSemanal('2026-11-12')")          # semana del 2 al 8 de noviembre, con movimientos de prueba
    assert R['ini'] == '2026-11-02' and R['fin'] == '2026-11-08'
    assert R['n'] >= 1 and R['gastado'] > 0
    a.ev("abrirResumenSemanal()"); a.page.wait_for_timeout(200)
    assert 'Vuestra semana' in a.texto('.modal') and 'próximos 7 días' in a.texto('.modal').lower()
    # La primera vez solo se apunta la semana; la siguiente semana, sale solo
    a.ev("localStorage.removeItem('pf_semana_vista'); resumenAlAbrir()")
    assert a.ev("localStorage.getItem('pf_semana_vista')") == a.ev("lunesDe(todayISO())")


def test_menu_mas_repetir_gasto(app):
    a = app
    a.ev("const c = S.cuentas[0].id; [2.4, 2.6].forEach((v, i) => S.movimientos.push({ id: 'pz' + i, tipo: 'gasto', origen: 'manual', concepto: 'Panadería', importe: -v, fecha: addDias(todayISO(), -i - 1), cuenta_id: c, mes_imputacion: mesActual() + '-01' }))")
    a.ev("Actions['plus-menu']()"); a.page.wait_for_timeout(150)
    assert a.page.locator('.mm-p').count() == 3 and a.page.locator('.mm-r').count() == 7
    assert a.page.locator('.mm-p svg').count() == 3 and '📥' not in a.texto('.modal')
    a.page.click('.mm-chip[data-f="0"]'); a.page.wait_for_timeout(150)
    assert a.page.input_value('#q-concepto') == 'Panadería' and a.page.input_value('#q-imp') in ('2,5', '2,50')


def test_editar_movimiento_nuevo_diseno(app):
    a = app
    mid = a.ev("S.movimientos.find(m => m.tipo === 'gasto' && m.categoria_id && num(m.importe) < 0 && !S.movimientos.some(x => x.reembolso_de === m.id)).id")
    a.ev(f"openMovEdit(S.movimientos.find(m => m.id === '{mid}'))"); a.page.wait_for_timeout(200)
    assert a.page.locator('.me-tipo.on[data-t="gasto"]').count() == 1 and a.page.locator('.me-c1').input_value()
    assert a.page.locator('.me-mes').count() == 0 and 'mes de nómina' in a.texto('.me-mesinfo')   # el mes no se elige: sale de la fecha
    # Desplegables de categoría con su estilo, sin el selector automático duplicado
    assert a.page.locator('.me .catpick').count() == 0
    a.page.fill('.me [name="importe"]', '75,5')
    a.page.select_option('.me-c1', '')
    a.page.click('.me [type=submit]'); a.page.wait_for_timeout(400)
    m = a.ev(f"S.movimientos.find(m => m.id === '{mid}')")
    assert m['importe'] == -75.5 and not m['categoria_id'] and m['mes_imputacion'] == a.ev(f"ymOf(S.movimientos.find(m => m.id === '{mid}').fecha) + '-01'")
    # Compartido: el gasto puede marcarse para que os devuelvan parte (y luego asignarle los Bizum)
    a.ev(f"openMovEdit(S.movimientos.find(m => m.id === '{mid}'))"); a.page.wait_for_timeout(200)
    a.page.click('.me [data-me-act="mov-compartir"]'); a.page.wait_for_timeout(200)
    assert 'Gasto compartido' in a.texto('.modal h3')
    a.page.click('.modal-x'); a.page.wait_for_timeout(100)
    # Un ingreso positivo ofrece marcarlo como devolución (Bizum) de un gasto
    iid = a.ev("S.movimientos.find(m => m.tipo === 'ingreso' && num(m.importe) > 0 && !m.reembolso_de).id")
    a.ev(f"openMovEdit(S.movimientos.find(m => m.id === '{iid}'))"); a.page.wait_for_timeout(200)
    assert a.page.locator('.me [data-me-act="mov-reembolso"]').count() == 1
    a.page.click('.me-tipo[data-t="gasto"]')
    assert a.page.locator('.me-signo').inner_text() == '−' and a.page.locator('.me-hero.me-g').count() == 1
    a.page.click('.me [data-close]')
