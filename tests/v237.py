# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.37: con el iPhone en horizontal el texto usa todo el ancho; iPad igual que antes.
import sys
from playwright.sync_api import sync_playwright
f=[]
def ok(c,m):
    print(("  ✓ " if c else "  ✗ ")+m); 
    if not c: f.append(m)
with sync_playwright() as p:
    b=p.chromium.launch()
    def mide(vp):
        pg=b.new_context(bypass_csp=True,viewport=vp,has_touch=True,is_mobile=vp["width"]<1000 or vp["height"]<500).new_page()
        pg.on("pageerror",lambda e: ok(False,"error: "+str(e)))
        pg.goto("http://localhost:8123/");pg.wait_for_timeout(800);pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro","tests/datos/prueba.epub");pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)",timeout=20000);pg.wait_for_timeout(400)
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden",timeout=15000);pg.wait_for_timeout(600)
        r=pg.evaluate("()=>{const v=lector.view.getBoundingClientRect();return [Math.round(v.left),Math.round(v.width),innerWidth,lector.dos]}")
        return pg,r
    pg,r=mide({"width":932,"height":430}); print("iPhone horizontal",r)
    ok(r[0]<=60 and r[1]>=800,"iPhone en horizontal: el texto usa casi todo el ancho")
    pg.screenshot(path="/tmp/h.png")
    pg.evaluate("()=>abrirPanel&&abrirPanel('p-aa')") if pg.evaluate("()=>typeof abrirPanel")=="function" else None
    pg,r=mide({"width":430,"height":932}); print("iPhone vertical",r); ok(r[1]>=360,"iPhone en vertical igual que antes")
    pg,r=mide({"width":1180,"height":820}); print("iPad horizontal",r); ok(r[3],"iPad en horizontal sigue con dos páginas")
    pg,r=mide({"width":820,"height":1180}); print("iPad vertical",r); ok(r[1]<=700,"iPad en vertical mantiene el tope de la línea cómoda")
sys.exit(1 if f else 0)
