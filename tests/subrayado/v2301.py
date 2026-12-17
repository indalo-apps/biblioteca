# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.30.1: el subrayado se pinta antes de terminar de guardarse (y se quita si no se guarda),
# y el registro de parones apunta una pausa de la pantalla con lo que estaba en marcha, y se copia y se borra desde Ajustes.
#   AXE=/ruta/a/axe.min.js python3 tests/subrayado/v2301.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 1024, "height": 1366})
    ctx.grant_permissions(["clipboard-read", "clipboard-write"])
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>VERSION") >= "2.30.1", "versión 2.30.1 o posterior")
    pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
    pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
    pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
    # base de datos lenta: el subrayado tiene que verse antes de que termine de guardarse
    r = pg.evaluate("""async()=>{const orig=DB.cambiarMarcas;let suelta;DB.cambiarMarcas=(...a)=>new Promise(r=>{suelta=()=>r(orig.apply(DB,a))});
        const s=lector.tok.s,e=lector.tok.e,p=aplicarMarca(lector.cap,s[10],e[14],'amarillo');await new Promise(r=>setTimeout(r,300));
        const antes=lector.marcas?lector.marcas.length:(MARC.get(lector.cap)||[]).length,pint=document.querySelectorAll('#lt-cols .sb, #lt-cols [data-m], .lt-sub, #lt-cols .marca').length;
        suelta();await p;DB.cambiarMarcas=orig;return [antes,(await DB.marcasDe(L.id)).length]}""")
    ok(r[0] >= 1 and r[1] >= 1, f"el subrayado está en el lector antes de guardarse y luego queda guardado ({r})")
    r = pg.evaluate("""async()=>{const orig=DB.cambiarMarcas;DB.cambiarMarcas=()=>Promise.reject(new Error('lleno'));
        const n0=(MARC.get(lector.cap)||[]).length,s=lector.tok.s,e=lector.tok.e;await aplicarMarca(lector.cap,s[40],e[44],'azul');
        DB.cambiarMarcas=orig;return [n0,(MARC.get(lector.cap)||[]).length,document.querySelector('#toast').textContent]}""")
    ok(r[0] == r[1] and "No se ha podido guardar" in r[2], f"si no se guarda, se quita y avisa ({r})")
    # parón provocado: medio segundo largo bloqueando dentro de algo medido
    pg.wait_for_timeout(1200)
    pg.evaluate("()=>{store.set('bib.diag',[]);const o={f(){const t=performance.now();while(performance.now()-t<900){}}};diagEnvuelve(o,'f','prueba.bloqueo');o.f()}")
    pg.wait_for_timeout(600)
    d = pg.evaluate("()=>store.get('bib.diag',[])")
    ok(len(d) >= 1 and d[-1]["tipo"] == "paron" and d[-1]["ms"] >= 600 and d[-1]["en"] == "lector", f"el parón queda apuntado ({d[-1] if d else d})")
    ok("prueba.bloqueo 0,9 s" in d[-1]["que"], f"con lo que estaba haciendo ({d[-1]['que'] if d else ''})")
    # base de datos lenta sin parar la pantalla
    pg.evaluate("async()=>{const orig=DB.get;const lento=(...a)=>new Promise(r=>setTimeout(()=>r(orig.apply(DB,a)),1000));DB.get=lento;diagEnvuelve(DB,'get','DB.get');await DB.get('libros',L.id);DB.get=orig}")
    d = pg.evaluate("()=>store.get('bib.diag',[])")
    ok(any(x["tipo"] == "lento" and x["que"] == "DB.get" for x in d), "lo que tarda más de 0,8 s también se apunta")
    # Ajustes
    pg.evaluate("()=>{location.hash='';}"); pg.wait_for_timeout(600)
    pg.click("#b-ajustes"); pg.wait_for_timeout(300)
    det = pg.locator("#sheet details.aj-d", has=pg.locator("[data-diag]"))
    ok(det.count() == 1 and "Registro de parones" in det.locator("summary").inner_text(), "el registro tiene su apartado (3.12: en Mantenimiento)")
    det.locator("summary").click(); pg.wait_for_timeout(200)
    pg.click("#sheet [data-diag=copiar]"); pg.wait_for_timeout(300)
    t = pg.evaluate("()=>navigator.clipboard.readText()")
    ok(t.startswith("Biblioteca ") and "parón de" in t and "prueba.bloqueo" in t, f"«Copiar registro» lo copia ({t[:80]!r}…)")
    if os.path.exists(AXE):
        pg.add_script_tag(path=AXE)
        v = pg.evaluate("()=>axe.run('#sheet',{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id))")
        ok(not v, f"axe sin avisos en Ajustes {v}")
    pg.click("#sheet [data-diag=borrar]"); pg.wait_for_timeout(200)
    ok(pg.evaluate("()=>store.get('bib.diag',[]).length") == 0, "«Borrar registro» lo vacía")
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
