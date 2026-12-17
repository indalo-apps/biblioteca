# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 2.13: Aa › Guiones › «Sin guiones» quita la partición de palabras (también la que pida el libro). Servir la carpeta en 8123.
import sys
from playwright.sync_api import sync_playwright
fallos=[]
def ok(c,t): print(("bien " if c else "FALLA ")+t); c or fallos.append(t)
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(bypass_csp=True, viewport={"width":393,"height":852})
    errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://localhost:8123/");pg.wait_for_timeout(800);pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro","tests/datos/prueba.epub");pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)",timeout=20000);pg.wait_for_timeout(500)
    pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})");pg.wait_for_timeout(1500)
    pg.evaluate("()=>lector.irACap(2)");pg.wait_for_timeout(800)
    hy="()=>{const p=document.querySelector('#lt-cols p');return getComputedStyle(p).hyphens}"
    ok(pg.evaluate(hy)=="auto","por defecto parte palabras")
    pg.evaluate("()=>{abrirTexto();document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}");pg.wait_for_timeout(300)
    pg.click("[data-gu='0']");pg.wait_for_timeout(400)
    ok(pg.evaluate(hy)=="none","«Sin guiones» quita la partición")
    ok(pg.get_attribute("[data-gu='0']","aria-pressed")=="true","botón marcado")
    ok(pg.evaluate("()=>PREF.lector.guiones")==False,"se guarda la preferencia")
    pg.reload();pg.wait_for_timeout(1800);pg.evaluate("()=>lector.irACap(2)");pg.wait_for_timeout(800)
    ok(pg.evaluate(hy)=="none","sigue sin guiones al volver a abrir")
    pg.evaluate("()=>{abrirTexto();document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}");pg.wait_for_timeout(300);pg.click("[data-gu='1']");pg.wait_for_timeout(400)
    ok(pg.evaluate(hy)=="auto","«Partir palabras» los vuelve a poner")
    ok(not errs,"sin errores de JS "+str(errs))
    b.close()
print("TODO BIEN" if not fallos else "FALLA: "+"; ".join(fallos));sys.exit(1 if fallos else 0)
