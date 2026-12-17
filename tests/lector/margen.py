# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 2.8.1: al leer, el texto llega hasta encima del número de página; en el modo Subrayar la página se acorta
# para que la barra de colores no tape texto, y al entrar y salir no se mueve de donde estás. Servir la carpeta en 8123.
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page(bypass_csp=True, viewport={"width":393,"height":852})
    errs=[];pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://localhost:8123/");pg.wait_for_timeout(800);pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro","tests/datos/prueba.epub");pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)",timeout=20000);pg.wait_for_timeout(500)
    pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})");pg.wait_for_timeout(1500)
    pg.evaluate("()=>lector.irACap(2)");pg.wait_for_timeout(800);pg.evaluate("()=>{lector.siguiente&&lector.siguiente()}");pg.wait_for_timeout(500)
    q="()=>{const v=$('#lt-view').getBoundingClientRect(),r=$('#lt-run-bot').getBoundingClientRect(),b=$('#lt-bot').getBoundingClientRect();return {vistaAbajo:Math.round(v.bottom),pieArriba:Math.round(r.top),barraArriba:Math.round(b.top),off:lector.offActual(),pie:$('#lt-run-bot').textContent}}"
    a=pg.evaluate(q);print("leyendo",a)
    pg.evaluate("()=>modoSubrayar(true)");pg.wait_for_timeout(500);m=pg.evaluate(q);print("subrayar",m)
    pg.evaluate("()=>modoSubrayar(false)");pg.wait_for_timeout(500);c=pg.evaluate(q);print("otra vez",c)
    ok=a["vistaAbajo"]<=a["pieArriba"]-4 and m["vistaAbajo"]<=m["barraArriba"] and a["off"]==m["off"]==c["off"] and a["pie"]==c["pie"] and not errs
    print("TODO BIEN" if ok else "FALLA",errs);import sys;sys.exit(0 if ok else 1)
    b.close()
