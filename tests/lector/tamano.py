# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 2.12: cada libro puede tener su propio tamaño de letra (Aa › «Solo en este libro»).
# El otro libro sigue con el general, y al quitar la marca el libro vuelve al general. Servir la carpeta en 8123.
import zipfile, tempfile, os, sys
from playwright.sync_api import sync_playwright

# segundo libro: el de prueba con otro título (así tiene otra huella)
otro = os.path.join(tempfile.mkdtemp(), "otro.epub")
with zipfile.ZipFile("tests/datos/prueba.epub") as zi, zipfile.ZipFile(otro, "w") as zo:
    for it in zi.infolist():
        d = zi.read(it.filename)
        if it.filename.endswith(".opf"):
            d = d.decode("utf8").replace("<dc:title>", "<dc:title>Otro · ", 1).encode("utf8")
        zo.writestr(it, d)

fallos = []
def ok(c, t): print(("bien " if c else "FALLA ") + t); c or fallos.append(t)

with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(bypass_csp=True, viewport={"width": 393, "height": 852})
    errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:8123/"); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    for f in ("tests/datos/prueba.epub", otro):
        n = pg.evaluate("()=>DB.todos('libros').then(l=>l.length)")
        pg.set_input_files("#f-libro", f); pg.wait_for_function(f"()=>DB.todos('libros').then(l=>l.length>{n})", timeout=20000); pg.wait_for_timeout(500)
    ids = pg.evaluate("()=>DB.todos('libros').then(l=>l.map(x=>x.id))")
    ok(len(ids) == 2, "dos libros")
    fsV = "()=>parseFloat(getComputedStyle(document.querySelector('#lt-view')).getPropertyValue('--fs')||getComputedStyle(document.documentElement).getPropertyValue('--fs'))"
    def abre(i):
        pg.evaluate(f"()=>{{location.hash='#leer/{ids[i]}'}}"); pg.wait_for_timeout(1500)
    def aa(): pg.evaluate("()=>{abrirTexto();document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}"); pg.wait_for_timeout(300)
    def cierra(): pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(200)
    def sal(): pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800)

    abre(0); aa()
    ok(pg.locator("#aa-fsl").count() == 1 and not pg.locator("#aa-fsl").is_checked(), "casilla «Solo en este libro» sin marcar")
    pg.locator("#aa-fsl").check(); pg.wait_for_timeout(200)
    for _ in range(3): pg.click("[data-fs='1']"); pg.wait_for_timeout(150)
    ok(pg.evaluate("()=>PREF.lector.fs") == 20, "el general sigue en 20")
    ok(pg.evaluate(f"()=>PREF.lector.fsLibro['{ids[0]}']") == 26, "el libro 1 tiene 26 px")
    ok(pg.evaluate("()=>lector.pref.fs") == 26, "el lector usa 26 px")
    ok("Los demás usan 20 px" in pg.inner_text("#aa-fsl-h"), "texto de ayuda con el general")
    cierra(); sal()

    abre(1); aa()
    ok(pg.evaluate("()=>lector.pref.fs") == 20 and pg.inner_text("#v-fs") == "20 px", "el libro 2 sigue en 20 px")
    pg.click("[data-fs='-1']"); pg.wait_for_timeout(150)
    ok(pg.evaluate("()=>PREF.lector.fs") == 18, "sin la marca, se cambia el general (18)")
    cierra(); sal()

    abre(0)
    ok(pg.evaluate("()=>lector.pref.fs") == 26, "el libro 1 conserva 26 px al volver")
    aa(); ok(pg.locator("#aa-fsl").is_checked(), "casilla marcada en el libro 1")
    pg.locator("#aa-fsl").uncheck(); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>lector.pref.fs") == 18 and pg.inner_text("#v-fs") == "18 px", "al quitar la marca vuelve al general (18)")
    ok(pg.evaluate(f"()=>!PREF.lector.fsLibro['{ids[0]}']"), "se borra el tamaño propio")
    pg.reload(); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>JSON.parse(localStorage.getItem('bib.pref')||'{}').lector?.fs ?? PREF.lector.fs") == 18, "se guarda tras recargar")
    ok(not errs, "sin errores de JS " + str(errs))
    b.close()
print("TODO BIEN" if not fallos else "FALLA: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
