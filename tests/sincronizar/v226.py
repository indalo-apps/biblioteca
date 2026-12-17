# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.26: «_subrayados» cuenta como copia de seguridad (también en otros dispositivos, por la sincronización)
# y el aviso de copia ya no dice «solo en este móvil» si hay servidor.
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/sincronizar/v226.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"
D = 864e5
AVISO = "()=>document.querySelector('#aviso-copia').textContent"
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(bypass_csp=True, viewport={"width": 390, "height": 844})
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>VERSION") >= "2.26", "versión 2.26 o posterior")
    ant = f"Date.now()-8*{D}"
    pg.evaluate(f"()=>{{localStorage.removeItem('bib.ultima-copia');localStorage.removeItem('bib.copia-carp');avisoCopia(12,{ant})}}")
    t = pg.evaluate(AVISO)
    ok("Aún no has guardado ninguna copia" in t and "solo están en este dispositivo" in t and "móvil" not in t, "sin copias: sale el aviso, sin decir «móvil»")
    pg.evaluate("()=>{NUBE.conf={url:'https://x.example',token:'t'}}")
    pg.evaluate(f"()=>avisoCopia(12,{ant})")
    t = pg.evaluate(AVISO)
    ok("servidor de sincronización" in t and "solo están" not in t, "con servidor: dice que están también en el servidor")
    pg.evaluate("()=>{NUBE.conf=null}")
    pg.evaluate(f"()=>{{store.set('bib.copia-carp',Date.now()-{D});avisoCopia(12,{ant})}}")
    ok(pg.evaluate(AVISO) == "", "con «_subrayados» al día: no sale el aviso")
    pg.evaluate(f"()=>{{store.set('bib.copia-carp',Date.now()-40*{D});avisoCopia(12,{ant})}}")
    ok("_subrayados" in pg.evaluate(AVISO) and "40 días" in pg.evaluate(AVISO), "«_subrayados» de hace 40 días: avisa de la carpeta")
    # la fecha viaja en la copia y la sincronización, y gana la más reciente
    ok(pg.evaluate("async()=>(await datosCopia()).copiaCarp") > 0, "la copia lleva la fecha de «_subrayados»")
    reciente = pg.evaluate("()=>Date.now()-1000")
    pg.evaluate("async t=>{await fusionarDatos({libros:[],marcas:[],copiaCarp:t})}", reciente)
    ok(pg.evaluate("()=>store.get('bib.copia-carp',0)") == reciente, "al fusionar, se queda la fecha más reciente del otro dispositivo")
    pg.evaluate("async()=>{await fusionarDatos({libros:[],marcas:[],copiaCarp:1})}")
    ok(pg.evaluate("()=>store.get('bib.copia-carp',0)") == reciente, "una fecha más vieja no la pisa")
    # escribir en la carpeta la apunta (como mucho cada 6 horas)
    pg.evaluate("()=>localStorage.removeItem('bib.copia-carp')")
    pg.evaluate("async()=>{const r=await navigator.storage.getDirectory();const b=await r.getDirectoryHandle('Biblioteca',{create:true});CARP.h=b;CARP.permiso='granted';await carpEscribir()}")
    c1 = pg.evaluate("()=>store.get('bib.copia-carp',0)")
    ok(c1 > 0, "al poner al día «_subrayados» se apunta como copia")
    pg.wait_for_timeout(50); pg.evaluate("()=>carpEscribir()")
    ok(pg.evaluate("()=>store.get('bib.copia-carp',0)") == c1, "no se vuelve a apuntar antes de 6 horas")
    pg.evaluate("()=>abrirAjustes&&abrirAjustes()") if pg.evaluate("()=>typeof abrirAjustes==='function'") else None
    pg.wait_for_timeout(300)
    txt = pg.evaluate("()=>document.body.textContent")
    ok("se puso al día por última vez" in txt, "Ajustes dice cuándo se puso al día «_subrayados»")
    if os.path.exists(AXE):
        pg.add_script_tag(path=AXE)
        v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Ajustes {v}")
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
