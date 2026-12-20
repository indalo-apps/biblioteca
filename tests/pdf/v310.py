# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.1: subrayar en los PDF (modo Subrayar, mantener el dedo, borrar, nota y color, Deshacer, lista del PDF,
# Notas de todos los libros, ir desde Notas a su página, papelera y resumen).
#   python3 -m http.server 8123 &   y   python3 tests/pdf/v310.py
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
PDF = "tests/datos/prueba.pdf"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.wait_for_timeout(450)
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.length))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
def espera(pg, js, t=30):
    fin = time.time() + t
    while time.time() < fin:
        if pg.evaluate(js): return True
        pg.wait_for_timeout(200)
    raise TimeoutError("espera: " + js)
def linea(pg, n, pag=None):
    """coordenadas en pantalla del principio y el final de la línea n (trozo de texto n) de la página que se ve"""
    return pg.evaluate("""async n=>{const r=await vpGeo(VP.pag);const g=r.geo[n],c=document.querySelector('#vp-hoja canvas').getBoundingClientRect();
      return {x0:c.left+g.x0+1,x1:c.left+g.x1-1,y:c.top+(g.y0+g.y1)/2,t:r.t.slice(g.ini,g.fin)}}""", n)
def arrastra(pg, a, b, y, esperaAntes=0):
    pg.mouse.move(a, y); pg.mouse.down()
    if esperaAntes: pg.wait_for_timeout(esperaAntes)
    pg.mouse.move((a + b) / 2, y, steps=4); pg.mouse.move(b, y, steps=4); pg.mouse.up(); pg.wait_for_timeout(700)
marcas = "()=>DB.todos('marcas').then(l=>l.sort((a,b)=>a.cap-b.cap||a.ini-b.ini).map(m=>({id:m.id,cap:m.cap,ini:m.ini,fin:m.fin,texto:m.texto,color:m.color,nota:m.nota||''})))"

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True).new_page()
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", PDF); espera(pg, "()=>DB.todos('libros').then(l=>l.some(x=>x.tipo==='pdf'))"); pg.wait_for_timeout(500)
    pid = pg.evaluate("()=>LIBROS.find(x=>x.tipo==='pdf').id")
    pg.evaluate("p=>{const g=store.get('bib.pdf-recorte',{});g[p]=0;store.set('bib.pdf-recorte',g)}", pid)   # 3.3: sin recortar los márgenes (la prueba mide en la página entera)
    pg.evaluate(f"()=>{{location.hash='#pdf/{pid}'}}")
    espera(pg, "()=>VP.doc&&document.querySelector('#vp-hoja canvas')&&VP.txt.get(0)&&VP.txt.get(0).geo")

    print("  -- modo Subrayar --")
    pg.evaluate("()=>document.querySelector('#visor-pdf').classList.add('chrome')")
    pg.click("#visor-pdf [data-v=subrayar]"); pg.wait_for_timeout(700)
    ok(pg.get_attribute("#visor-pdf [data-v=subrayar]", "aria-pressed") == "true" and pg.is_visible("#vp-colores"), "«Subrayar» enseña la barra de colores")
    pg.wait_for_timeout(1500)
    ok(pg.evaluate("()=>document.querySelector('#visor-pdf').classList.contains('chrome')"), "mientras se subraya, las barras no se esconden")
    axe(pg, "#visor-pdf", "PDF en modo Subrayar")
    l = linea(pg, 3)
    arrastra(pg, l["x0"], l["x1"], l["y"])
    m = pg.evaluate(marcas)
    ok(len(m) == 1 and m[0]["cap"] == 0 and m[0]["texto"].startswith("Línea 3 de la página 1") and m[0]["color"] == "amarillo", f"arrastrar subraya la línea ({m})")
    ok(pg.evaluate("()=>document.querySelectorAll('.vp-sub i.fon').length") >= 1, "y se ve en la página")
    pg.click("#vp-colores [data-vcol=verde]")
    l5 = linea(pg, 5)
    arrastra(pg, l5["x0"] + 30, l5["x0"] + 60, l5["y"])
    m = pg.evaluate(marcas)
    ok(len(m) == 2 and m[1]["color"] == "verde" and " " not in m[1]["texto"][:1], f"con otro color, y la palabra entera ({m[1]['texto']!r})")
    pg.wait_for_timeout(300)
    pg.click("#toast button:has-text('Deshacer')")  # Deshacer
    pg.wait_for_timeout(600)
    ok(len(pg.evaluate(marcas)) == 1, "Deshacer quita el último")
    pg.click("#vp-colores [data-vcol=borrar]")
    arrastra(pg, l["x0"], (l["x0"] + l["x1"]) / 2, l["y"])
    m = pg.evaluate(marcas)
    ok(len(m) == 1 and m[0]["ini"] > 0 and not m[0]["texto"].startswith("Línea 3"), f"«Borrar» quita lo que se arrastra y deja el resto ({m[0]['texto']!r})")
    pg.click("#vp-colores [data-v=listo]"); pg.wait_for_timeout(500)
    ok(pg.is_hidden("#vp-colores") and pg.get_attribute("#visor-pdf [data-v=subrayar]", "aria-pressed") == "false", "«Listo» deja de subrayar")

    print("  -- mantener el dedo --")
    l7 = linea(pg, 7)
    arrastra(pg, l7["x0"], l7["x1"], l7["y"], esperaAntes=650)
    m = pg.evaluate(marcas)
    ok(len(m) == 2 and any(x["texto"].startswith("Línea 7") for x in m), "mantener el dedo y arrastrar subraya sin entrar en el modo")
    ok(pg.evaluate("()=>VP.pag") == 0, "y no pasa de página")

    print("  -- tocar un subrayado --")
    pg.wait_for_timeout(500)
    pg.mouse.click((l7["x0"] + l7["x1"]) / 2, l7["y"]); pg.wait_for_selector("#vp-nota", state="attached", timeout=5000)
    ok("Línea 7" in pg.inner_text(".hs-cita"), "tocarlo abre su hoja con la cita")
    axe(pg, ".sheet", "hoja de un subrayado del PDF")
    pg.click("[data-vmc=rosa]"); pg.evaluate("()=>document.querySelector('#sheet details.hs-nota').open=true"); pg.fill("#vp-nota", "una nota"); pg.wait_for_timeout(500); pg.click(".sheet .xbtn"); pg.wait_for_timeout(600)
    x = [y for y in pg.evaluate(marcas) if y["texto"].startswith("Línea 7")][0]
    ok(x["color"] == "rosa" and x["nota"] == "una nota", f"cambia el color y guarda la nota ({x['color']}, {x['nota']!r})")

    print("  -- lista del PDF --")
    pg.evaluate("()=>{document.querySelector('#visor-pdf').classList.add('chrome');vpIr(5)}"); pg.wait_for_timeout(800)
    pg.click("#visor-pdf [data-v=marcadores]"); pg.wait_for_selector(".vp-si")
    ok(pg.locator(".vp-si").count() == 2 and "Pág. 1" in pg.inner_text(".vp-si >> nth=0"), "«Subrayados y marcadores» los lista con su página")
    axe(pg, ".sheet", "lista de subrayados del PDF")
    pg.click(".vp-si >> nth=1"); pg.wait_for_timeout(1000)
    ok(pg.evaluate("()=>VP.pag") == 0 and pg.evaluate("()=>document.querySelectorAll('.vp-sub i.flash').length") >= 1, "tocar uno lleva a su página y lo señala")

    print("  -- borrar desde la hoja y papelera --")
    pg.wait_for_timeout(2600)
    pg.mouse.click((l7["x0"] + l7["x1"]) / 2, l7["y"]); pg.wait_for_selector("[data-vm=borrar]")
    pg.wait_for_timeout(500); pg.click("[data-vm=borrar]"); pg.wait_for_timeout(700)
    ok(len(pg.evaluate(marcas)) == 1, "«Borrar» en la hoja lo quita")
    ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.some(x=>x.m.texto.startsWith('Línea 7')))"), "y va a la papelera")
    pg.click("#toast button"); pg.wait_for_timeout(700)
    ok(len(pg.evaluate(marcas)) == 2, "Deshacer lo devuelve")

    print("  -- Notas de todos los libros, ir a la página y resumen --")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800)
    pg.evaluate("()=>irVista('notas')"); pg.wait_for_selector(".nt-l")
    t = pg.inner_text(".nt-l")
    ok("Pág. 1" in t and "Libro PDF de prueba".upper() in t.upper(), "en Notas, con su libro y su página")
    pg.evaluate("()=>{const m=NGD.find(x=>x.texto.startsWith('Línea 7'));ngIr({...m})}")
    espera(pg, "()=>VP.doc&&VP.pag===0&&document.querySelector('#vp-hoja canvas')")
    ok(pg.evaluate("()=>!!VP.flash"), "desde Notas se abre el PDF en su página, con el subrayado señalado")
    pg.evaluate(f"()=>{{location.hash='#resumen/{pid}'}}"); pg.wait_for_timeout(1500)
    pg.evaluate("()=>{R.meta.resumen.ubicacion=true}")
    md = pg.evaluate("()=>RESUMEN.markdown?RESUMEN.markdown(modeloR(true)):JSON.stringify(modeloR(true))")
    ok("Línea 7" in md and "pág. 1" in md and "NaN" not in md, "el resumen lleva los subrayados del PDF con su página")
    ok(not errores, f"sin errores de JavaScript ({errores[:3]})")
    b.close()

print("\n" + ("BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
raise SystemExit(1 if fallos else 0)
