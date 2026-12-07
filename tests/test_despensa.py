"""Mi frigorífico: lectura del ticket, caducidades, filtros, comida tirada y tarjeta de Inicio."""

TICKET = """MERCADONA, S.A. A-46103834
05/12/2026 19:42 OP: 1234567
FACTURA SIMPLIFICADA: 2345-012-123456
Descripción P. Unit Importe
1 HUEVOS FRESCOS L 2,15
6 LECHE ENTERA 0,89 5,34
1 PECHUGA POLLO FILETES 4,85
1 PLATANO
1,234 kg 1,99 €/kg 2,46
1 BOLSA PLASTICO 0,15
1 DETERGENTE LIQUIDO 6,50
TOTAL (€) 21,45
TARJ. BANCARIA: **** 1234
10% 20,00 2,00"""


def test_lee_ticket_mercadona(app):
    a = app
    r = a.page.evaluate("t => parseTicketTexto(t)", TICKET)
    assert r['tienda'] == 'Mercadona' and r['fecha'] == '2026-12-05' and abs(r['total'] - 21.45) < 0.001
    nombres = [x['original'] for x in r['items']]
    assert nombres == ['HUEVOS FRESCOS L', 'LECHE ENTERA', 'PECHUGA POLLO FILETES', 'PLATANO', 'BOLSA PLASTICO', 'DETERGENTE LIQUIDO']
    leche = r['items'][1]; assert leche['cantidad'] == 6 and abs(leche['precio'] - 5.34) < 0.001
    assert abs(r['items'][3]['precio'] - 2.46) < 0.001       # a peso: el importe viene en la línea siguiente
    est = a.page.evaluate("['PECHUGA POLLO FILETES','HUEVOS FRESCOS L','DETERGENTE LIQUIDO','ENSALADA BOLSA','PLATANO'].map(n => estimarProducto(n))")
    assert est[0]['ubicacion'] == 'nevera' and est[0]['dias'] <= 3
    assert est[1]['dias'] >= 20 and est[2]['comida'] is False
    assert est[3]['comida'] is True and est[4]['categoria'] == 'Fruta'   # «bolsa» de ensalada sí es comida; «platano» no es una lata


def test_pantalla_y_filtros(app):
    a = app
    a.ir('frigo')
    t = a.texto('#tab-frigo')
    assert 'Frigorífico' in t and 'Pechuga de pollo' in t and 'Cómelo primero' in t
    assert 'Fresas' not in a.texto('.dsp-list')                     # lo tirado no está en casa
    a.page.click('[data-action="dsp-ver"][data-v="pronto"]'); a.page.wait_for_timeout(100)
    assert a.page.locator('.dsp-it').count() == 1
    a.page.click('[data-action="dsp-ver"][data-v="caducado"]'); a.page.wait_for_timeout(100)
    assert 'Lechuga' in a.texto('.dsp-list') and a.page.locator('.dsp-it').count() == 1
    a.page.click('[data-action="dsp-ver"][data-v="todo"]'); a.ir('congela')            # cada sitio, su pestaña
    assert a.page.locator('#tab-congela .dsp-it').count() == 1 and 'Merluza' in a.texto('#tab-congela .dsp-list')
    assert 'Merluza' not in a.texto('#tab-frigo')


def test_tirar_y_usar(app):
    a = app
    a.ir('frigo')
    a.page.click('[data-action="dsp-usar"][data-id="dp2"]'); a.page.wait_for_timeout(250)
    assert a.ev("S.despensa.find(x => x.id === 'dp2').cantidad") == 3
    a.page.click('[data-action="dsp-tirar"][data-id="dp2"]'); a.page.wait_for_timeout(150)
    a.page.click('#du-ok'); a.page.wait_for_timeout(300)
    tir = a.ev("S.despensa.filter(x => x.estado === 'tirado' && x.nombre === 'Yogur griego').map(x => x.valor_tirado)")
    assert tir == [0.65]                                             # 3,90 € / 6 yogures
    assert a.ev("S.despensa.find(x => x.id === 'dp2').cantidad") == 2
    a.page.click('[data-action="dsp-gastar"][data-id="dp2"]'); a.page.wait_for_timeout(150)   # gastar unidades: de 2 yogures, 1
    a.page.click('#du-ok'); a.page.wait_for_timeout(300)
    assert a.ev("S.despensa.find(x => x.id === 'dp2').cantidad") == 1
    a.page.click('[data-action="dsp-gastar"][data-id="dp1"]'); a.page.wait_for_timeout(150)
    a.page.click('.dsp-u-env summary'); a.page.fill('#du-env', '6'); a.page.click('#du-env-ok'); a.page.wait_for_timeout(300)   # era un pack de 6
    assert a.ev("S.despensa.find(x => x.id === 'dp1').cantidad") == 6
    a.page.click('[data-k="6"]'); a.page.click('#du-ok'); a.page.wait_for_timeout(300)
    assert a.ev("S.despensa.find(x => x.id === 'dp1').estado") == 'consumido'
    assert abs(a.ev("resumenMesDsp(ymOf(todayISO())).tirado") - 3.15) < 0.001


def test_pegar_ticket_revisar_y_guardar(app):
    a = app
    antes = a.ev("dspActivos().length")
    a.ev("Actions['dsp-scan']()"); a.page.wait_for_timeout(100)
    a.page.click('#dsp-f-txt'); a.page.wait_for_timeout(100)
    a.page.fill('#dsp-txt', TICKET); a.page.click('#dsp-txt-ok'); a.page.wait_for_timeout(150)
    assert a.page.locator('.dsp-rv').count() == 6
    assert a.page.locator('.dsp-rv.off').count() == 2               # bolsa y detergente, desmarcados
    assert 'guardar 4 productos' in a.texto('#rv-ok')
    a.page.click('#rv-ok'); a.page.wait_for_timeout(400)
    assert a.ev("S.tab") == 'frigo' and a.ev("dspActivos().length") == antes + 4
    pollo = a.ev("S.despensa.find(x => x.original === 'PECHUGA POLLO FILETES')")
    assert pollo['ubicacion'] == 'nevera' and pollo['caduca'] == '2026-12-07' and pollo['tienda'] == 'Mercadona'
    # El mismo ticket otra vez: avisa de que está repetido
    a.ev("revisarTicket(parseTicketTexto(%r))" % TICKET); a.page.wait_for_timeout(150)
    assert 'ya se había metido' in a.texto('.modal')


def test_tarjeta_en_el_hub(movil):
    """El frigorífico ya no está en Finanzas: es la app Alimentación, con su tarjeta en el hub de MISAN."""
    a = movil
    a.ir('dashboard')
    assert a.page.locator('.dsp-card').count() == 0
    a.ir('hub')
    tarjeta = '.hb-ico[data-app="alimentacion"]'
    assert 'caducan pronto' in a.texto(tarjeta) and a.ev("avisosMisan().some(x => x.t === 'Pechuga de pollo')")
    a.page.click(tarjeta); a.page.wait_for_function("S.tab === 'frigo'"); a.page.wait_for_timeout(700)
    assert a.ev('S.tab') == 'frigo' and a.ev("document.body.classList.contains('app-alimentacion')")
    a.ev("Actions['dsp-scan']()"); a.page.wait_for_timeout(100)
    assert a.ev("document.documentElement.scrollWidth") <= 392


def test_ticket_que_cuadra_se_guarda_solo(app):
    a = app
    a.ir('frigo')
    antes = a.ev("dspActivos().length")
    a.ev("""guardarTicketAuto({ tienda: 'Mercadona', fecha: todayISO(), total: 9.5, ia: true, cuadra: true, items: [
      { nombre: 'Leche entera', original: 'LECHE ENTERA', cantidad: 2, precio: 1.8, ia: { comida: true, ubicacion: 'nevera', dias: 10 } },
      { nombre: 'Guisantes congelados', original: 'GUISANTES', cantidad: 1, precio: 2.2, ia: { comida: true, ubicacion: 'congelador', dias: 180 } },
      { nombre: 'Arroz redondo', original: 'ARROZ', cantidad: 1, precio: 1.5, ia: { comida: true, ubicacion: 'despensa', dias: 365 } },
      { nombre: 'Lejía', original: 'LEJIA', cantidad: 1, precio: 4.0, ia: { comida: false } }] })""")
    a.page.wait_for_selector('.dsp-ok-h'); a.page.wait_for_timeout(200)
    assert a.ev("dspActivos().length") == antes + 3
    assert a.ev("dspActivos().find(x => x.nombre === 'Guisantes congelados').ubicacion") == 'congelador'
    assert 'cuadra al céntimo' in a.texto('.modal')
    a.page.click('#dsp-undo'); a.page.wait_for_timeout(400)
    assert a.ev("dspActivos().length") == antes


def test_unidades_por_envase(app):
    a = app
    assert a.ev("unidadesEnvase('YOGUR NATURAL 6X125G')") == 6
    assert a.ev("unidadesEnvase('Huevos docena')") == 12
    assert a.ev("unidadesEnvase('Leche entera')") == 1
