# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 2.14.1: Aa › Alineación › «Izquierda» manda aunque el libro pida texto justificado (en su hoja de estilo o en
# el atributo style); lo centrado por el libro sigue centrado. Servir la carpeta en 8123.
import zipfile, tempfile, os, sys
from playwright.sync_api import sync_playwright
ep=os.path.join(tempfile.mkdtemp(),"just.epub")
with zipfile.ZipFile("tests/datos/prueba.epub") as zi, zipfile.ZipFile(ep,"w") as zo:
    for it in zi.infolist():
        d=zi.read(it.filename)
        if it.filename.endswith("estilo.css"): d+=b"\np{text-align:justify}\n.c{text-align:center}\n"
        if it.filename.endswith(".xhtml") and b'id="c2"' in d:
            d=d.replace(b"<p>",b'<p style="text-align:justify">',1).replace(b"<p>",b'<p class="c">',1)
        zo.writestr(it,d)
fallos=[]
def ok(c,t): print(("bien " if c else "FALLA ")+t); c or fallos.append(t)
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(bypass_csp=True, viewport={"width":393,"height":852})
    errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://localhost:8123/");pg.wait_for_timeout(800);pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro",ep);pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)",timeout=20000);pg.wait_for_timeout(500)
    pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})");pg.wait_for_timeout(1500)
    pg.evaluate("()=>lector.irACap(2)");pg.wait_for_timeout(800)
    al="()=>[...document.querySelectorAll('#lt-cols p')].slice(0,4).map(p=>getComputedStyle(p).textAlign)"
    a=pg.evaluate(al);print("justificado",a)
    ok(a[0]=="justify" and "center" in a,"justificado: lo del libro se ve justificado y lo centrado, centrado")
    pg.evaluate("()=>{abrirTexto();document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}");pg.wait_for_timeout(300);pg.click("[data-j='0']");pg.wait_for_timeout(500)
    a=pg.evaluate(al);print("izquierda",a)
    ok("justify" not in a,"«Izquierda» quita el justificado del libro")
    ok("center" in a,"lo centrado sigue centrado")
    ok(not errs,"sin errores de JS "+str(errs))
    b.close()
print("TODO BIEN" if not fallos else "FALLA: "+"; ".join(fallos));sys.exit(1 if fallos else 0)
