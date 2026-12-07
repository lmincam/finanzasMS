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
    a.ir('despensa')
    t = a.texto('#tab-despensa')
    assert 'Mi frigorífico' in t and 'Pechuga de pollo' in t and 'Cómelo primero' in t
    assert 'Fresas' not in a.texto('.dsp-list')                     # lo tirado no está en casa
    a.page.click('[data-action="dsp-ver"][data-v="pronto"]'); a.page.wait_for_timeout(100)
    assert a.page.locator('.dsp-it').count() == 1
    a.page.click('[data-action="dsp-ver"][data-v="caducado"]'); a.page.wait_for_timeout(100)
    assert 'Lechuga' in a.texto('.dsp-list') and a.page.locator('.dsp-it').count() == 1
    a.page.click('[data-action="dsp-ver"][data-v="todo"]'); a.page.click('[data-action="dsp-ubi"][data-v="congelador"]'); a.page.wait_for_timeout(100)
    assert a.page.locator('.dsp-it').count() == 1 and 'Merluza' in a.texto('.dsp-list')


def test_tirar_y_usar(app):
    a = app
    a.ir('despensa')
    a.page.click('[data-action="dsp-usar"][data-id="dp2"]'); a.page.wait_for_timeout(250)
    assert a.ev("S.despensa.find(x => x.id === 'dp2').cantidad") == 3
    a.page.click('[data-action="dsp-tirar"][data-id="dp2"]'); a.page.wait_for_timeout(150)
    a.page.click('.modal [data-n="1"]'); a.page.wait_for_timeout(300)
    tir = a.ev("S.despensa.filter(x => x.estado === 'tirado' && x.nombre === 'Yogur griego').map(x => x.valor_tirado)")
    assert tir == [0.65]                                             # 3,90 € / 6 yogures
    assert a.ev("S.despensa.find(x => x.id === 'dp2').cantidad") == 2
    a.page.click('[data-action="dsp-fin"][data-id="dp1"]'); a.page.wait_for_timeout(250)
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
    assert 'Guardar 4 productos' in a.texto('#rv-ok')
    a.page.click('#rv-ok'); a.page.wait_for_timeout(400)
    assert a.ev("S.tab") == 'despensa' and a.ev("dspActivos().length") == antes + 4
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
    tarjeta = '.hb-app[data-app="alimentacion"]'
    assert 'Pechuga de pollo' in a.texto(tarjeta)
    a.page.click(tarjeta); a.page.wait_for_function("S.tab === 'despensa'"); a.page.wait_for_timeout(700)
    assert a.ev('S.tab') == 'despensa' and a.ev("document.body.classList.contains('app-alimentacion')")
    a.ev("Actions['dsp-scan']()"); a.page.wait_for_timeout(100)
    assert a.ev("document.documentElement.scrollWidth") <= 392
