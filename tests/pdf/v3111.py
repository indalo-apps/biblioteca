# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.11.1 (coherencia): en los PDF valen la velocidad de Aa › Subrayado y la hoja del subrayado
# lleva los mismos botones que en los EPUB; «Ir al último libro» enseña la biblioteca si a ese libro le falta el archivo;
# y los nombres que se unificaron.
#   python3 -m http.server 8123 &   y   python3 tests/pdf/v3111.py
import os, sys, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
PDF = "tests/datos/prueba.pdf"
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
def linea(pg, n):
    return pg.evaluate("""async n=>{const r=await vpGeo(VP.pag);const g=r.geo[n],c=document.querySelector('#vp-hoja canvas').getBoundingClientRect();
      return {x0:c.left+g.x0+1,x1:c.left+g.x1-1,y:c.top+(g.y0+g.y1)/2}}""", n)
def arrastra(pg, l, esperaAntes):
    pg.mouse.move(l["x0"], l["y"]); pg.mouse.down(); pg.wait_for_timeout(esperaAntes)
    pg.mouse.move((l["x0"] + l["x1"]) / 2, l["y"], steps=4); pg.mouse.move(l["x1"], l["y"], steps=4); pg.mouse.up(); pg.wait_for_timeout(700)
cuantas = "()=>DB.todos('marcas').then(l=>l.length)"
velocidad = "v=>{PREF.lector.sub.vel=v;guardaPref()}"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True)
    pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")

    print("  -- textos unificados --")
    ok(pg.inner_text("#lateral").count("Tus colecciones") == 1, "barra lateral: «Tus colecciones»")
    ok(pg.get_attribute("#b-vista", "aria-label") == "Ordenar y ver", "el botón se llama «Ordenar y ver»")
    ok(pg.evaluate("()=>COLORES.find(c=>c.id==='linea').nombre") == "Línea", "el color de la línea roja se llama «Línea»")
    o = pg.evaluate("()=>{const x=ORDEN.L.find(o=>o.k==='valor');return x&&[x.g,x.t]}")
    ok(o == ["Lo que has hecho", "Tu valoración"], f"«Tu valoración» en el grupo «Lo que has hecho» ({o})")

    print("  -- PDF: velocidad de Aa › Subrayado --")
    pg.set_input_files("#f-libro", PDF); espera(pg, "()=>DB.todos('libros').then(l=>l.some(x=>x.tipo==='pdf'))"); pg.wait_for_timeout(500)
    pid = pg.evaluate("()=>LIBROS.find(x=>x.tipo==='pdf').id")
    pg.evaluate("p=>{const g=store.get('bib.pdf-recorte',{});g[p]=0;store.set('bib.pdf-recorte',g)}", pid)
    pg.evaluate(f"()=>{{location.hash='#pdf/{pid}'}}")
    espera(pg, "()=>document.querySelector('#vp-hoja canvas')"); pg.wait_for_timeout(1500)
    pg.evaluate(velocidad, "pausada")
    arrastra(pg, linea(pg, 3), 330)
    ok(pg.evaluate(cuantas) == 0, "con «Pausada», 330 ms no bastan para empezar a subrayar")
    pg.evaluate(velocidad, "rapida")
    l5 = linea(pg, 5); arrastra(pg, l5, 330)
    ok(pg.evaluate(cuantas) == 1, "con «Rápida», 330 ms bastan (antes, en los PDF, siempre 480 ms)")
    pg.evaluate(velocidad, "normal")

    print("  -- PDF: hoja del subrayado como la del EPUB --")
    pg.wait_for_timeout(500)
    pg.mouse.click((l5["x0"] + l5["x1"]) / 2, l5["y"]); pg.wait_for_selector("#vp-nota", timeout=5000)
    t = pg.inner_text(".sheet")
    for x in ["Copiar cita", "Borrar subrayado", "Tarjeta", "A un cuaderno", "Listo"]:
        ok(x in t, f"la hoja del PDF tiene «{x}»")
    pg.wait_for_timeout(500); pg.click(".sheet [data-cerrar='1'].primario"); pg.wait_for_timeout(500)
    ok(pg.locator("#vp-nota").count() == 0, "«Listo» cierra la hoja")

    print("  -- Ir al último libro, sin su archivo --")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(600)
    pg.set_input_files("#f-libro", ["tests/datos/prueba.epub"]); espera(pg, "()=>DB.todos('libros').then(l=>l.some(x=>x.tipo!=='pdf'))"); pg.wait_for_timeout(800)
    pg.evaluate("""async()=>{PREF.alAbrir='libro';guardaPref();const l=await DB.todos('libros');
      for(const m of l){m.ultimo=m.tipo==='pdf'?Date.now()-60000:Date.now();if(m.tipo!=='pdf')m.sinArchivo=true;await DB.put('libros',m)}}""")
    pg.goto(URL); pg.wait_for_timeout(2500)
    ok(not pg.url.split("#", 1)[-1].startswith(("leer/", "pdf/")) or "#" not in pg.url, f"si al último libro le falta el archivo, se ve la biblioteca ({pg.url})")
    pg.evaluate("""async()=>{const l=await DB.todos('libros');for(const m of l){if(m.tipo!=='pdf'){m.ultimo=Date.now()-120000;await DB.put('libros',m)}}}""")
    pg.goto(URL); pg.wait_for_timeout(2500)
    ok("#pdf/" in pg.url or "#leer/" in pg.url, f"si el último sí tiene archivo, se abre ({pg.url})")

    ok(not errores, f"sin errores en la página {errores[:3]}")
    b.close()
print("\nFALLAN: " + "; ".join(fallos) if fallos else "\nTODO BIEN")
sys.exit(1 if fallos else 0)
