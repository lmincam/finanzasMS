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
    for app in ['Finanzas', 'Alimentación', 'Bebé', 'Casa', 'Documentos', 'Autocaravana', 'Personal', 'Esta semana']:
        assert app in t
    assert a.page.locator('.hb-ico').count() == 7
    assert a.ev("getComputedStyle(document.querySelector('#bottomnav')).display") == 'none'   # el menú de abajo es de Finanzas
    assert a.ev("document.documentElement.scrollWidth") <= 392
    # Finanzas: vuelve a su menú de siempre
    a.page.click('.hb-ico[data-app="finanzas"]'); a.page.wait_for_function("S.tab === 'dashboard'"); a.page.wait_for_timeout(700)
    assert a.ev('S.tab') == 'dashboard' and a.ev("getComputedStyle(document.querySelector('#bottomnav')).display") != 'none'
    assert not a.page.locator('#hub-btn').is_hidden()
    # Volver al hub desde la cabecera
    a.page.click('#hub-btn'); a.page.wait_for_function("S.tab === 'hub'"); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'hub' and a.page.locator('#hub-btn').is_hidden()
    # Una app en esqueleto
    a.page.click('.hb-ico[data-app="casa"]'); a.page.wait_for_function("S.tab === 'casa'"); a.page.wait_for_timeout(700)
    assert a.ev('S.tab') == 'casa' and 'en construcción' in a.texto('#tab-casa').lower()


def test_hub_lo_proximo_lleva_a_su_app(app):
    a = app
    a.ir('hub')
    a.ev('S.semDia = 1; render()')   # mañana
    a.page.locator('.wk-it:visible', has_text='Pechuga de pollo').first.click(); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'frigo'


def test_animacion_al_entrar(movil):
    a = movil
    a.ir('hub')
    a.page.click('.hb-ico[data-app="alimentacion"]'); a.page.wait_for_timeout(120)
    assert a.page.locator('.app-portal').count() == 1          # la tarjeta se expande con los colores de la app
    a.page.wait_for_function("S.tab === 'frigo'"); a.page.wait_for_timeout(900)
    assert a.page.locator('.app-portal').count() == 0          # y desaparece al entrar


def test_cada_app_con_sus_ajustes(movil):
    a = movil
    # En el hub, el círculo del usuario abre los ajustes de MISAN (perfil, copias, usuarios, conexión…)
    a.ir('hub'); a.page.click('#user-chip'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'misan-ajustes'
    t = a.texto('#tab-misan-ajustes')
    for x in ['Ajustes de MISAN', 'Copias de seguridad', 'Usuarios con acceso', 'Conexión con Supabase', 'Ajustes de cada aplicación']:
        assert x.lower() in t.lower()
    assert 'Mes de nómina' not in t and 'Banco conectado' not in t
    # Los de Finanzas ya no llevan lo común
    a.ir('ajustes'); t = a.texto('#tab-ajustes')
    assert 'Mes de nómina' in t and 'Conexión con Supabase' not in t and 'Copias de seguridad' not in t
    # Dentro de Alimentación, el círculo abre los suyos
    a.ir('frigo'); a.page.click('#user-chip'); a.page.wait_for_timeout(200)
    assert a.ev('S.tab') == 'ali-ajustes' and 'Leer tickets con IA' in a.texto('#tab-ali-ajustes')
    assert a.ev("document.body.classList.contains('app-alimentacion')")
    a.page.fill('#ali-pronto', '5'); a.page.click('[data-action="ali-save-pronto"]'); a.page.wait_for_timeout(400)
    assert a.ev('dspPronto()') == 5
    assert a.ev("document.documentElement.scrollWidth") <= 392
