# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la red de seguridad (2.8): copias automáticas, historial del servidor y «Recuperar lo perdido».
# Lo que se comprueba es que NO se pierde nada: lo recuperado vuelve, llega al otro dispositivo y no se vuelve a borrar.
# Uso (igual que tests/sincronizar/nube.py, con el servidor local vacío):
#   python3 tests/hacer_epub.py tests/datos/prueba.epub
#   python3 -m http.server 8123 &
#   (cd servidor && npx wrangler dev --port 8787 --persist-to /tmp/nube-seg) &
#   AXE=/ruta/a/axe.min.js python3 tests/sincronizar/seguridad.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
NUBE = os.environ.get("NUBE", "http://127.0.0.1:8787")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
CLAVE = "clave de la red de seguridad"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
MARCAS = "()=>DB.todos('marcas').then(m=>Object.fromEntries(m.map(x=>[x.id,x])))"
SINC = "()=>nubeSincronizar(true).then(c=>c&&({...c}))"
MKS = "id=>DB.get('libros',id).then(m=>(m.marcadores||[]).map(x=>x.id).sort())"
def axe(pg, nombre):
    if not pg.evaluate("()=>!!window.axe"): pg.add_script_tag(path=AXE)
    r = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not r, f"axe sin avisos en {nombre}" + ("" if not r else " → " + "; ".join(r)))
def conectar(pg, primera=False):
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400)
    pg.evaluate("u=>{document.querySelector('#n-url').value=u}", NUBE)
    pg.fill("#n-clave", CLAVE); pg.click("[data-x=n-conectar]"); pg.wait_for_timeout(900)
    if primera: pg.click("[data-x=n-nueva]")
    pg.wait_for_function("()=>!NUBE.corre&&nubeConectada()", timeout=30000); pg.wait_for_timeout(300)
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
def abrir_perdido(pg):
    pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(200)
    pg.click("#b-ajustes"); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(400); pg.click("[data-x=perdido]"); pg.wait_for_timeout(700)

with sync_playwright() as p:
    b = p.chromium.launch()
    A = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}).new_page()
    B = b.new_context(bypass_csp=True, viewport={"width": 1280, "height": 900}).new_page()
    for pg, n in ((A, "A"), (B, "B")):
        pg.on("pageerror", lambda e, n=n: ok(False, f"error de página en {n}: {e}"))
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("()=>store.set('bib.inst-oculto',1)")

    print("  -- copia al actualizar --")
    A.set_input_files("#f-libro", EPUB); A.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); A.wait_for_timeout(500)
    lib = A.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
    mk = lambda i, **k: dict(dict(id=i, libro=lib, cap=0, ini=10 * (ord(i) - 64), fin=10 * (ord(i) - 64) + 5, texto="texto " + i, color="amarillo", nota="", fecha=1000, incluir=True), **k)
    A.evaluate("async m=>{await DB.cambiarMarcas(m,[])}", [mk("A", nota="nota de A"), mk("B"), mk("C")])
    A.evaluate("async id=>{const m=await DB.get('libros',id);m.marcadores=[{id:'mk1',cap:1,off:0,fecha:Date.now()},{id:'mk2',cap:2,off:0,fecha:Date.now()}];m.pos={cap:3,off:0};m.prog=0.6;m.ultimo=Date.now();m.resumen={...m.resumen,intro:'Mi introducción'};await DB.put('libros',m)}", lib)
    A.evaluate("()=>store.set('bib.version','2.7')"); A.reload(); A.wait_for_timeout(1500)
    cs = A.evaluate("()=>segLista().then(l=>l.map(c=>({m:c.motivo,de:c.de,n:c.n})))")
    act = [c for c in cs if c["m"] == "actualizacion"]
    ok(act and act[0]["de"] == "2.7" and act[0]["n"]["marcas"] == 3 and act[0]["n"]["marcadores"] == 2, f"al actualizar desde la 2.7 se guarda una copia con lo de antes ({act[:1]})")
    A.reload(); A.wait_for_timeout(1200)
    ok(len([c for c in A.evaluate("()=>segLista().then(l=>l.map(c=>c.motivo))") if c == "actualizacion"]) == 1, "al abrir otra vez sin actualizar no se repite")
    A.wait_for_timeout(2500)
    ok("diaria" in A.evaluate("()=>segLista().then(l=>l.map(c=>c.motivo))"), "y se guarda la copia del día")
    ok(A.evaluate("()=>segDiaria()") is False, "la del día no se repite el mismo día")

    print("  -- se pierde algo y se recupera de una copia de este dispositivo --")
    A.evaluate("()=>DB.cambiarMarcas([],['B'])")
    A.evaluate("async()=>{const m=(await DB.todos('marcas')).find(x=>x.id==='A');m.nota='';await DB.cambiarMarcas([m],[])}")
    A.evaluate("async id=>{const m=await DB.get('libros',id);apuntaBorrado('mk2');m.marcadores=m.marcadores.filter(x=>x.id!=='mk2');m.pos={cap:0,off:0};m.prog=0.05;m.ultimo=Date.now();m.resumen={...m.resumen,intro:''};await DB.put('libros',m)}", lib)
    abrir_perdido(A)
    ok(A.locator("[data-segl]").count() >= 2, "Recuperar lo perdido lista las copias del dispositivo")
    axe(A, "Recuperar lo perdido (móvil)")
    A.locator("[data-segl]").first.click(); A.wait_for_timeout(700)
    t = A.text_content("#sheet")
    ok("1 subrayado que ya no está" in t and "1 nota que ahora está vacía" in t and "1 marcador" in t and "introducción" in t, "enseña qué falta: subrayado, nota, marcador e introducción")
    ok("60 %" in t and "en vez de 5 %" in t, "y ofrece volver a la página más avanzada")
    axe(A, "qué falta de una copia (móvil)")
    A.check("#seg-pag"); A.click("[data-x=seg-ok]"); A.wait_for_timeout(900)
    M = A.evaluate(MARCAS)
    ok("B" in M and M["A"]["nota"] == "nota de A" and "C" in M, "vuelven el subrayado borrado y la nota, y lo demás sigue")
    ok(A.evaluate(MKS, lib) == ["mk1", "mk2"], "vuelve el marcador")
    ok(A.evaluate("id=>DB.get('libros',id).then(m=>m.pos.cap===3&&m.prog===0.6&&m.resumen.intro==='Mi introducción')", lib), "vuelven la página y la introducción")
    ok(A.evaluate("()=>{const b=store.get('bib.borradas',{});return !b.B&&!b.mk2}"), "y dejan de estar apuntados como borrados")
    ok("antes" in A.evaluate("()=>segLista().then(l=>l.map(c=>c.motivo))"), "antes de recuperar se guarda otra copia")
    abrir_perdido(A); A.locator("[data-segl]").last.click(); A.wait_for_timeout(700)
    ok("No falta nada" in A.text_content("#sheet"), "si no falta nada, lo dice")
    A.evaluate("()=>cerrarHoja(true)")

    print("  -- historial del servidor y otro dispositivo --")
    conectar(A, primera=True); conectar(B)
    ok(set(B.evaluate(MARCAS)) == {"A", "B", "C"}, "B tiene los tres subrayados")
    A.evaluate("()=>DB.cambiarMarcas([],['C'])")
    A.evaluate("async id=>{const m=await DB.get('libros',id);apuntaBorrado('mk1');m.marcadores=m.marcadores.filter(x=>x.id!=='mk1');await DB.put('libros',m)}", lib)
    A.evaluate(SINC); B.evaluate(SINC)
    ok("C" not in B.evaluate(MARCAS) and B.evaluate(MKS, lib) == ["mk2"], "el subrayado y el marcador borrados en A se borran en B")
    vs = B.evaluate("()=>nubeHistorial()")
    ok(len(vs) >= 2 and vs[0]["v"] > vs[-1]["v"], f"el servidor guarda el historial ({len(vs)} versiones)")
    abrir_perdido(B)
    B.wait_for_selector("[data-segs]", timeout=10000)
    axe(B, "Recuperar lo perdido con historial del servidor (Mac)")
    B.locator("[data-segs]").last.click(); B.wait_for_timeout(1000)
    t = B.text_content("#sheet")
    ok("1 subrayado que ya no está" in t and "1 marcador" in t, "B ve qué falta en una versión anterior del servidor")
    B.click("[data-x=seg-ok]"); B.wait_for_timeout(800)
    ok("C" in B.evaluate(MARCAS) and B.evaluate(MKS, lib) == ["mk1", "mk2"], "B recupera el subrayado y el marcador")
    B.evaluate(SINC); A.evaluate(SINC); B.evaluate(SINC); A.evaluate(SINC)
    ok("C" in A.evaluate(MARCAS) and A.evaluate(MKS, lib) == ["mk1", "mk2"], "lo recuperado llega a A")
    ok("C" in B.evaluate(MARCAS) and B.evaluate(MKS, lib) == ["mk1", "mk2"], "y A no lo vuelve a borrar en B")
    A.evaluate("()=>DB.cambiarMarcas([],['C'])"); A.evaluate(SINC); B.evaluate(SINC)
    ok("C" not in B.evaluate(MARCAS), "borrarlo otra vez después sí lo borra en los dos")
    B.evaluate("()=>{PREF.tema='oscuro';aplicaTema()}"); abrir_perdido(B); B.wait_for_selector("[data-segs]", timeout=10000)
    axe(B, "Recuperar lo perdido (Mac, oscuro)")
    b.close()

print("\nTODO BIEN" if not fallos else f"\nFALLAN {len(fallos)}: " + "; ".join(fallos))
sys.exit(1 if fallos else 0)
