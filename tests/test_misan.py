"""MISAN: el hub es la primera pantalla y da paso a cada aplicación de la familia."""


def test_abre_en_el_hub(abrir):
    # Sin la marca de sesión (como al tocar el icono del móvil, que abre «#dashboard») se empieza en el hub
    a = abrir("sessionStorage.removeItem('misan_vivo');", 390, 844)
    assert a.ev('S.tab') == 'hub' and a.ev('location.hash') == '#hub'
    assert a.ev("document.body.classList.contains('en-hub')")


def test_hub_y_aplicaciones(movil):
    a = movil
    a.ir('hub')
    t = a.texto('#tab-hub')
    for app in ['Finanzas', 'Alimentación', 'Bebé', 'Casa', 'Documentos', 'Personal', 'Lo próximo']:
        assert app in t
    assert a.page.locator('.hb-app').count() == 6
    assert a.ev("getComputedStyle(document.querySelector('#bottomnav')).display") == 'none'   # el menú de abajo es de Finanzas
    assert a.ev("document.documentElement.scrollWidth") <= 392
    # Finanzas: vuelve a su menú de siempre
    a.page.click('.hb-app[data-app="finanzas"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'dashboard' and a.ev("getComputedStyle(document.querySelector('#bottomnav')).display") != 'none'
    assert not a.page.locator('#hub-btn').is_hidden()
    # Volver al hub desde la cabecera
    a.page.click('#hub-btn'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'hub' and a.page.locator('#hub-btn').is_hidden()
    # Una app en esqueleto
    a.page.click('.hb-app[data-app="casa"]'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'casa' and 'en construcción' in a.texto('#tab-casa').lower()


def test_hub_lo_proximo_lleva_a_su_app(app):
    a = app
    a.ir('hub')
    a.page.locator('.hb-it', has_text='Pechuga de pollo').click(); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'despensa'
