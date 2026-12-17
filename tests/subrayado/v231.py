# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.31: dos subrayados que se tocan en un renglón no se funden: queda un hueco entre las cajas,
# en franja, media franja y línea, sin cortar el texto; un subrayado solo no cambia, y el que se arrastra encima de otro tampoco.
#   python3 tests/subrayado/v231.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
HUECOS = """()=>{const cajas=[...document.querySelectorAll('#lt-cols .capa-m .hm')].map(e=>{const r=e.getBoundingClientRect();return {l:r.left,r:r.right,y:Math.round(r.top+r.height/2)}});
  const out=[];for(const a of cajas)for(const b of cajas)if(a!==b&&Math.abs(a.y-b.y)<4&&b.l>=a.l&&b.l-a.r<30)out.push(+(b.l-a.r).toFixed(1));return out}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, vp in (("iPhone", {"width": 393, "height": 852}), ("iPad", {"width": 1024, "height": 1366})):
        print("  --", nombre, "--")
        pg = b.new_context(bypass_csp=True, viewport=vp).new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>VERSION") >= "2.31", "versión 2.31 o posterior")
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
        # dos frases seguidas del mismo color, en el mismo renglón: palabras 20-24 y 25-29 de la página
        pg.evaluate("""async()=>{const i=lector.primeroEn(lector.pag)+20,s=lector.tok.s,e=lector.tok.e;
            await aplicarMarca(lector.cap,s[i],e[i+4],'amarillo');await aplicarMarca(lector.cap,s[i+5],e[i+9],'amarillo')}""")
        pg.wait_for_timeout(400)
        n = pg.evaluate("()=>(MARC.get(lector.cap)||[]).length")
        ok(n == 2, f"son dos subrayados ({n})")
        for forma in ("franja", "media", "linea"):
            pg.evaluate("f=>{PREF.lector.sub.forma=f;lector.setSub(PREF.lector.sub);lector.pintar()}", forma); pg.wait_for_timeout(250)
            h = pg.evaluate(HUECOS)
            ok(len(h) >= 1 and min(h) >= 2.5, f"{forma}: queda un hueco entre los dos ({h})")
        pg.evaluate("()=>{PREF.lector.sub.forma='franja';lector.setSub(PREF.lector.sub);lector.pintar()}")
        # el texto sigue dentro de su caja
        r = pg.evaluate("""()=>{const m=(MARC.get(lector.cap)||[]),bx=[...document.querySelectorAll('#lt-cols .capa-m .hm')].map(e=>e.getBoundingClientRect());
            return m.every(x=>{const rs=[...lector.rangoOff(x.ini,x.fin).getClientRects()].filter(q=>q.width>1);return rs.every(q=>bx.some(b=>b.left<=q.left+1&&b.right>=q.right-1&&Math.abs((b.top+b.bottom)/2-(q.top+q.bottom)/2)<q.height))})}""")
        ok(r, "las cajas no cortan el texto subrayado")
        # mientras se arrastra encima de otro, no se separa (es el mismo trozo)
        pg.evaluate("()=>{const m=MARC.get(lector.cap)[0];lector.pintar({ini:m.ini,fin:m.fin,color:'amarillo'})}"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>document.querySelectorAll('#lt-cols .capa-m .hm').length") >= 3, "el borrador encima de un subrayado se pinta sin errores")
        pg.evaluate("()=>lector.pintar()")
        pg.context.close()
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
