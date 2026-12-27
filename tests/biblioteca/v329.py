# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.29: arrastrar un libro, o varios elegidos, a una colección.
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v329.py      (con «python3 -m http.server 8123» en marcha)
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def espera(pg, js, t=30):
    fin = time.time() + t
    while time.time() < fin:
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    raise TimeoutError("espera: " + js)
cols = "async()=>Object.fromEntries((await DB.todos('libros')).map(m=>[m.titulo,(m.colecciones||[]).slice().sort()]))"
aviso = "()=>document.querySelector('#toast').classList.contains('on')?document.querySelector('#toast').textContent:''"
L = lambda t: f"#estante .lib-p[aria-label*='{t}']"
C = lambda c: f"#lateral .lat-i[data-nav=col][data-ncol='{c}']"

with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(bypass_csp=True, viewport={"width": 1180, "height": 820}); pg = ctx.new_page(); errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(900); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", EPUB); espera(pg, "()=>LIBROS.length>0"); pg.wait_for_timeout(500)
    # tres libros más, fichas copiadas del primero; el primero lleva una portada de imagen
    pg.evaluate("""async()=>{const m=(await DB.todos('libros'))[0];
      for(const t of ['Uno','Dos','Tres'])await DB.put('libros',{...m,id:'x'+t,titulo:t,colecciones:t==='Dos'?['Novela']:[]});
      store.set('bib.colecciones',['Arte','Derecho','Derecho › Civil','Novela','Leídos en 2020']);await renderBiblio();irVista('todo','')}""")
    pg.wait_for_timeout(500)
    def lleva(a, z):
        pg.drag_and_drop(a, z); pg.wait_for_timeout(500)

    print("  -- un libro --")
    lleva(L("Uno"), C("Arte"))
    ok(pg.evaluate(cols)["Uno"] == ["Arte"], f"Uno entra en Arte ({pg.evaluate(cols)['Uno']})")
    ok("«Uno», en «Arte»" in pg.evaluate(aviso), f"y lo dice ({pg.evaluate(aviso)})")
    ok(pg.evaluate("()=>$('#lector').hidden&&(!$('#suelta')||$('#suelta').hidden)"), "no abre el libro ni sale «Suelta aquí tus libros»")
    ok(pg.locator(L("El método") + " img").count() == 1, "hay un libro con portada de imagen")
    pg.evaluate("()=>{window.TIPOS=[];document.addEventListener('dragover',e=>TIPOS.push(...e.dataTransfer.types),true)}")
    lleva(L("El método") + " img", C("Arte")); r = pg.evaluate(cols)
    ok([v for k, v in r.items() if k.startswith("El método")] == [["Arte"]] and "Files" not in pg.evaluate("()=>TIPOS"), "también arrastrando por la imagen, y no viaja como archivo")
    lleva(L("Uno"), C("Derecho › Civil"))
    ok(pg.evaluate(cols)["Uno"] == ["Arte", "Derecho › Civil"], "en otra, sin salir de la primera; vale una de dentro")
    pg.click("#toast .toast-act"); pg.wait_for_timeout(500)
    ok(pg.evaluate(cols)["Uno"] == ["Arte"], "Deshacer la quita solo de la última")
    lleva(L("Uno"), C("Arte"))
    ok(pg.evaluate(cols)["Uno"] == ["Arte"] and "Ya estaba en «Arte»" in pg.evaluate(aviso), "si ya estaba, lo dice y no se repite")
    antes = pg.evaluate(cols); lleva(L("Uno"), "#lateral [data-nav=notas]")
    ok(pg.evaluate(cols) == antes, "soltarlo fuera de una colección no hace nada")

    print("  -- varios elegidos --")
    pg.evaluate("()=>{selEmpieza('xUno');selToca('xDos');selToca('xTres')}"); pg.wait_for_timeout(200)
    lleva(L("Tres"), C("Novela"))
    r = pg.evaluate(cols); ok(all("Novela" in r[t] for t in ("Uno", "Dos", "Tres")), "los tres, en Novela")
    ok("2 libros añadidos a «Novela» (1 ya estaba)" in pg.evaluate(aviso), f"cuenta los que entran ({pg.evaluate(aviso)})")
    ok(pg.evaluate("()=>SEL.on&&SEL.ids.size===3"), "siguen elegidos")
    pg.click("#toast .toast-act"); pg.wait_for_timeout(500); r = pg.evaluate(cols)
    ok(r["Uno"] == ["Arte"] and r["Dos"] == ["Novela"] and r["Tres"] == [], "Deshacer respeta al que ya estaba")
    pg.evaluate("()=>{selToca('xTres')}"); lleva(L("Tres"), C("Arte")); r = pg.evaluate(cols)
    ok(r["Tres"] == ["Arte"] and r["Dos"] == ["Novela"], "si se arrastra uno sin elegir, va solo ese"); pg.evaluate("()=>selTermina()")

    print("  -- marca, grupo plegado y colecciones de dentro --")
    pg.evaluate("()=>{store.set('bib.lat-pleg',{cols:true});latPliega()}"); pg.wait_for_timeout(100)
    def centro(s): c = pg.locator(s).first.bounding_box(); return c["x"] + c["width"] / 2, c["y"] + c["height"] / 2
    pg.mouse.move(*centro(L("Dos"))); pg.mouse.down(); pg.mouse.move(*centro("#lateral [data-lg=cols]"), steps=8); pg.wait_for_timeout(300)
    x, y = centro("#lateral [data-lg=cols]"); pg.mouse.move(x + 3, y); pg.wait_for_timeout(700)
    ok(pg.is_visible(C("Arte")), "«Tus colecciones» plegado se abre al quedarse encima")
    pg.mouse.move(*centro(C("Arte")), steps=4); pg.wait_for_timeout(150)
    ok(pg.evaluate("()=>{const x=document.querySelectorAll('.suelta-lib');return x.length===1&&x[0].dataset.ncol==='Arte'&&getComputedStyle(x[0]).outlineWidth==='3px'}"), "la colección se marca con un marco grueso")
    if os.environ.get("CAP"): pg.screenshot(path=os.environ["CAP"])
    pg.mouse.up(); pg.wait_for_timeout(500)
    ok(pg.evaluate(cols)["Dos"] == ["Arte", "Novela"] and pg.is_hidden(C("Arte")), "entra, y el grupo vuelve a plegarse")
    ok(pg.evaluate("()=>!document.querySelector('.suelta-lib,.arr-n,.arr-libro')"), "no queda nada a medias")
    pg.evaluate("async()=>{store.set('bib.lat-pleg',{});await DB.parche('xDos',r=>{r.colecciones=['Derecho']});await renderBiblio();irVista('col','Derecho')}"); pg.wait_for_timeout(400)
    lleva(L("Dos"), "#b-sub .sub-b[data-sub='Derecho › Civil']")
    ok(pg.evaluate(cols)["Dos"] == ["Derecho", "Derecho › Civil"], "también sobre una colección de dentro, en la pantalla")
    pg.reload(); pg.wait_for_timeout(900); ok(pg.evaluate(cols)["Dos"] == ["Derecho", "Derecho › Civil"], "sigue al volver a abrir")

    print("  -- lo de antes --")
    pg.evaluate("()=>irVista('todo','')"); pg.wait_for_timeout(300)
    lleva(C("Novela"), C("Arte")); ok(pg.evaluate("()=>!document.querySelector('.suelta-lib')"), "ordenar colecciones no marca libros")
    if os.path.exists(AXE):
        pg.add_script_tag(path=AXE); v = pg.evaluate("()=>axe.run({runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id))"); ok(not v, f"axe sin avisos {v}")
    pg.set_viewport_size({"width": 390, "height": 844}); pg.wait_for_timeout(300); pg.mouse.move(*centro(L("Uno"))); pg.mouse.down()
    ok(not pg.evaluate("()=>[...document.querySelectorAll('.lib-p')].some(b=>b.matches(':active')&&b.draggable)"), "en el móvil, sin barra lateral, no se arrastra"); pg.mouse.up()
    ok(not errores, f"sin errores de JavaScript ({errores[:3]})"); b.close()

print("BIEN" if not fallos else f"FALLAN {len(fallos)}: {fallos}")
raise SystemExit(1 if fallos else 0)
