"""Bloqueo con Face ID (WebAuthn): con un autenticador virtual de Chromium sobre http://localhost (contexto seguro)."""
import mimetypes
from conftest import RAIZ, STUB, INICIO


def test_faceid_activar_bloquear_y_desbloquear(navegador):
    page = navegador.new_page(viewport={'width': 390, 'height': 844})
    errores = []
    page.on('pageerror', lambda e: errores.append(str(e)))

    def ruta(r):
        u = r.request.url
        if 'supabase-js' in u: return r.fulfill(path=str(STUB / 'supabase.js'), content_type='text/javascript')
        if 'chart' in u and 'jsdelivr' in u: return r.fulfill(path=str(STUB / 'chart.js'), content_type='text/javascript')
        if u.startswith('http://localhost:8765/'):
            rel = u.split('localhost:8765/', 1)[1].split('?')[0].split('#')[0] or 'index.html'
            f = RAIZ / rel
            if f.is_file(): return r.fulfill(path=str(f), content_type=mimetypes.guess_type(str(f))[0] or 'text/plain')
            return r.fulfill(status=404, body='')
        r.fulfill(body='', content_type='text/plain')
    page.route('**/*', ruta)
    page.add_init_script(INICIO + "navigator.serviceWorker && (navigator.serviceWorker.register = () => Promise.resolve());")
    cdp = page.context.new_cdp_session(page)
    cdp.send('WebAuthn.enable')
    cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})
    page.goto('http://localhost:8765/index.html#ajustes')
    page.wait_for_function("typeof S !== 'undefined' && S.connected", timeout=15000)
    page.evaluate("S.ajOpen={faceid:true}; S.tab='misan-ajustes'; render()"); page.wait_for_timeout(200)
    page.click('[data-action="fid-on"]'); page.wait_for_timeout(800)
    assert page.evaluate("!!lockCfg() && !!lockCfg().id")
    page.evaluate("mostrarBloqueo()"); page.wait_for_timeout(1200)   # se lanza solo y el autenticador virtual verifica
    assert page.locator('#fid-lock').count() == 0
    # Justo después de desbloquear, un cambio de visibilidad (la propia ventana de Face ID) no vuelve a pedirlo
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); page.wait_for_timeout(300)
    assert page.locator('#fid-lock').count() == 0
    assert page.evaluate("desbloqueoReciente()")          # y tampoco tras recargar la app en ese momento
    page.evaluate("_desbloqueoTs = 0; _bloqueada = false; mostrarBloqueo()")
    page.evaluate("document.getElementById('fid-go').onclick = null"); page.wait_for_timeout(1200)
    assert not page.evaluate("document.body.classList.contains('fid-on')")
    page.close()
    assert not errores, errores
