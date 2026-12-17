# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.30: el subrayado deja fuera la coma, el punto y coma y los dos puntos del final (no el punto, «?» ni «!»).
#   python3 tests/subrayado/v230.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}).new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>VERSION") >= "2.30", "versión 2.30 o posterior")
    pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
    pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)
    pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
    f = "(a,b)=>lector.sinPuntFinal.call({texto:()=>a},0,b)"
    r = pg.evaluate("()=>{const f=(t)=>{const b=lector.sinPuntFinal.call({texto:()=>t},0,t.length);return t.slice(0,b)};return [f('tarde,'),f('rosa;'),f('libros:'),f('fin.'),f('¿sí?'),f('¡ya!'),f('«dijo»,'),f('a,;:'),f(',')]}")
    ok(r[:3] == ["tarde", "rosa", "libros"], f"quita la coma, el punto y coma y los dos puntos ({r[:3]})")
    ok(r[3:6] == ["fin.", "¿sí?", "¡ya!"], f"deja el punto, «?» y «!» ({r[3:6]})")
    ok(r[6] == "«dijo»" and r[7] == "a" and r[8] == ",", f"comillas antes de la coma, varios signos seguidos y un signo solo ({r[6:]})")
    # en el libro: subrayar hasta una coma y hasta unos dos puntos
    for signo, nombre in ((",", "coma"), (":", "dos puntos"), (".", "punto")):
        m = pg.evaluate("""async s=>{const t=lector.texto(),j=t.indexOf(s+' ');if(j<0)return null;
            let i=j;while(i>0&&!/\\s/.test(t[i-1]))i--;i=Math.max(0,i-30);while(i<j&&/\\S/.test(t[i]))i++;while(/\\s/.test(t[i]))i++;
            await aplicarMarca(lector.cap,i,j+1,'amarillo');const l=MARC.get(lector.cap)||[];const x=l.find(m=>m.ini===i);return x?[x.texto,x.fin,j+1]:'sin marca'}""", signo)
        if m is None: ok(False, f"el libro de prueba tiene «{signo} »"); continue
        if signo == ".":
            ok(m[0].endswith(".") and m[1] == m[2], f"hasta un punto: lo deja ({m[0][-12:]!r})")
        else:
            ok(not m[0].endswith(signo) and m[1] == m[2] - 1, f"hasta {'una ' if signo==',' else 'unos '}{nombre}: sin el signo ({m[0][-12:]!r})")
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
