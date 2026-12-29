# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.21.1 (auditoría técnica de la 2.19):
#  1. un cambio pendiente de subir no se olvida si la sincronización falla antes de subir;
#  2. la barra de Subrayar no tapa texto en el iPhone (dos tamaños) ni en el iPad;
#  3. aviso en la biblioteca cuando la sincronización lleva más de un día fallando, o la clave ya no vale.
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/general/v2211.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"
with sync_playwright() as p:
    b = p.chromium.launch()
    print("== cambios pendientes y aviso ==")
    pg = b.new_page(bypass_csp=True, viewport={"width": 390, "height": 844}); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    # servidor que no existe: la sincronización falla antes de subir
    r = pg.evaluate("""async()=>{NUBE.conf={url:'http://127.0.0.1:9',token:'a'.repeat(64),v:3};nubeGuarda();NUBE.sucio=true;store.set('bib.nube-sucio',1);
      await nubeSincronizar();clearTimeout(NUBE.t);
      return {mem:NUBE.sucio,disco:store.get('bib.nube-sucio',0),fallo:store.get('bib.nube-fallo',null),aviso:document.getElementById('aviso-nube').textContent}}""")
    ok(r["mem"] is True and r["disco"] == 1, "tras fallar la red, el cambio sigue pendiente de subir (en memoria y guardado)")
    ok(r["fallo"] and r["fallo"]["tipo"] == "red" and r["aviso"] == "", "un fallo suelto se apunta pero no se avisa todavía")
    pg.reload(); pg.wait_for_timeout(900)
    ok(pg.evaluate("()=>!!store.get('bib.nube-sucio',0)"), "al volver a abrir la app sigue pendiente")
    pg.evaluate("()=>{clearTimeout(NUBE.t);const f=store.get('bib.nube-fallo');f.t=Date.now()-3*864e5;store.set('bib.nube-fallo',f);return renderBiblio()}"); pg.wait_for_timeout(300)
    t = pg.evaluate("()=>document.getElementById('aviso-nube').textContent")
    ok("Sin sincronizar desde hace 3 días" in t and "Reintentar" in t, "a los tres días fallando sale el aviso en la biblioteca, con Reintentar")
    pg.add_script_tag(path=AXE)
    for tema in ("claro", "oscuro"):
        pg.evaluate("t=>{document.documentElement.dataset.t=t}", tema); v = pg.evaluate(AXEJS)
        ok(not v, f"axe sin avisos con el aviso a la vista ({tema})" + ("" if not v else " → " + "; ".join(v)))
    # la sincronización programada al abrir puede estar en marcha: que acabe antes, o su fallo de red pisaría el de la clave
    pg.wait_for_timeout(1600); pg.evaluate("async()=>{while(NUBE.corre)await NUBE.corre;clearTimeout(NUBE.t)}")
    pg.evaluate("()=>{store.set('bib.nube-fallo',{t:Date.now(),tipo:'clave',m:''});NUBE.conf=null;nubeGuarda();nubeAvisoBiblio()}")
    t = pg.evaluate("()=>document.getElementById('aviso-nube').textContent")
    ok("su clave ya no vale" in t and "Abrir Ajustes" in t, "si la clave deja de valer, el aviso sale en seguida y lleva a Ajustes")
    pg.click("#aviso-nube [data-nb=ajustes]"); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>!document.getElementById('sheet').hidden&&/Dispositivos conectados|Sincronizar/.test(document.getElementById('sheet').textContent)"), "«Abrir Ajustes» abre Ajustes")
    pg.evaluate("()=>{cerrarHoja(true);nubeFallo(null)}")
    ok(pg.evaluate("()=>document.getElementById('aviso-nube').textContent===''"), "cuando vuelve a ir bien, el aviso se quita")
    ok(not errs, "sin errores de JavaScript" + ("" if not errs else " → " + "; ".join(errs[:3])))
    pg.close()
    print("== la barra de Subrayar no tapa texto ==")
    for nom, (w, h) in {"iPhone 393×852": (393, 852), "iPhone 375×667": (375, 667), "iPad 820×1180": (820, 1180), "iPhone tumbado 852×393": (852, 393)}.items():
        pg = b.new_page(bypass_csp=True, viewport={"width": w, "height": h})
        pg.goto(URL); pg.wait_for_timeout(700); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})"); pg.wait_for_timeout(1500)
        pg.evaluate("()=>lector.irACap(2)"); pg.wait_for_timeout(700)
        pg.evaluate("()=>modoSubrayar(true)"); pg.wait_for_timeout(600)
        m = pg.evaluate("()=>({vista:Math.round($('#lt-view').getBoundingClientRect().bottom),barra:Math.round($('#lt-bot').getBoundingClientRect().top)})")
        ok(m["vista"] <= m["barra"], f"{nom}: el texto acaba ({m['vista']}) encima de la barra ({m['barra']})")
        pg.close()
    b.close()
print("TODO BIEN" if not fallos else "FALLOS: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
