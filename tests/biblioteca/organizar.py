# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.18: colecciones dentro de colecciones, carpeta Libros, filtros, vistas guardadas,
# segundo orden y elegir varios libros.
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/organizar.py
import os, io, zipfile, tempfile, json
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

def epub(titulo, autor, anio, lengua="es"):
    z = io.BytesIO(); f = zipfile.ZipFile(z, "w")
    f.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    f.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    f.writestr("OEBPS/c.opf", f'''<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="i">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">{titulo}</dc:identifier><dc:title>{titulo}</dc:title><dc:creator>{autor}</dc:creator><dc:language>{lengua}</dc:language><dc:date>{anio}</dc:date></metadata>
<manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>''')
    f.writestr("OEBPS/c1.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>c</title></head><body><h1>Uno</h1><p>{"Texto de prueba. " * 80}</p></body></html>')
    f.close(); return z.getvalue()

LIBROS = [("Contratos", "Luis Díez", 1990), ("Obligaciones", "Luis Díez", 1985), ("Familia", "Ana Ruiz", 2001),
          ("The Pen", "Simon Garfield", 2024, "en"), ("Historia de Roma", "Mary Beard", 2015)]
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"

with tempfile.TemporaryDirectory() as d:
    rutas = []
    for i, l in enumerate(LIBROS):
        r = os.path.join(d, f"l{i}.epub"); open(r, "wb").write(epub(*l)); rutas.append(r)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for ancho, alto in ((1280, 900), (390, 844)):
            print(f"== {ancho}×{alto} ==")
            ctx = b.new_context(bypass_csp=True, viewport={"width": ancho, "height": alto}); pg = ctx.new_page()
            pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
            pg.goto(URL); pg.wait_for_timeout(700)
            pg.set_input_files("#f-libro", rutas); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===5)", timeout=30000); pg.wait_for_timeout(600); pg.evaluate("()=>cerrarHoja(true)")   # 3.27: el resumen de varios libros
            pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(200)
            ids = pg.evaluate("()=>Object.fromEntries(LIBROS.map(m=>[m.titulo,m.id]))")
            titulos = lambda: pg.evaluate("()=>[...document.querySelectorAll('#estante .lib-t b')].map(b=>b.textContent)")

            print("  -- colecciones dentro de colecciones --")
            pg.evaluate("()=>nuevaColeccion()"); pg.fill("#col-nn", "Derecho")
            pg.check(f"[data-lid='{ids['Familia']}']"); pg.click("[data-x=crear]"); pg.wait_for_timeout(400)
            pg.evaluate("()=>nuevaColeccion('Derecho')"); pg.wait_for_timeout(100)
            ok(pg.eval_on_selector("#col-np", "s=>s.value") == "Derecho", "«Nueva colección dentro» propone la colección de arriba")
            pg.fill("#col-nn", "Civil"); pg.check(f"[data-lid='{ids['Contratos']}']"); pg.check(f"[data-lid='{ids['Obligaciones']}']"); pg.click("[data-x=crear]"); pg.wait_for_timeout(400)
            ok(pg.evaluate("()=>FILTRO.vista==='col'&&FILTRO.col==='Derecho › Civil'"), "se abre la colección nueva, dentro de Derecho")
            ok(sorted(titulos()) == ["Contratos", "Obligaciones"], f"en «Civil» salen sus libros ({titulos()})")
            ok(pg.inner_text("#v-titulo") == "Civil" and "Derecho" in pg.inner_text("#b-sub .migas"), "título corto y migas «Derecho › Civil»")
            pg.click("#b-sub .mig"); pg.wait_for_timeout(200)
            ok(sorted(titulos()) == ["Contratos", "Familia", "Obligaciones"], f"en «Derecho» salen también los de «Civil» ({titulos()})")
            ok("Civil" in pg.inner_text("#b-sub .subs") and "2 libros" in pg.inner_text("#b-sub .subs"), "ficha de la subcolección con su número de libros")
            if ancho > 900:
                niv = pg.evaluate("()=>[...document.querySelectorAll('#lat-cols .lat-i')].map(b=>[b.innerText.trim(),getComputedStyle(b).paddingLeft])")
                ok(len(niv) == 2 and niv[1][0].startswith("Civil") and float(niv[1][1][:-2]) > float(niv[0][1][:-2]), f"en la barra lateral, «Civil» va sangrada bajo «Derecho» ({niv})")
            else:
                chips = pg.evaluate("()=>[...document.querySelectorAll('#b-cols button')].map(b=>b.textContent)")
                ok(any("Colecciones: Derecho" in c for c in chips) and not any("Civil" in c for c in chips), f"en el iPhone, el botón de colecciones lleva el nombre de la abierta ({chips})")
            # mover «Civil» fuera de Derecho con otro nombre
            pg.evaluate("()=>{irVista('col','Derecho › Civil');hojaMoverColeccion('Derecho › Civil')}"); pg.fill("#col-r", "Civil y contratos"); pg.select_option("#col-p", ""); pg.click("[data-x=ok]"); pg.wait_for_timeout(500)
            cs = pg.evaluate("()=>LIBROS.filter(m=>m.colecciones.length).map(m=>m.titulo+':'+m.colecciones.join('|')).sort()")
            ok(cs == ["Contratos:Civil y contratos", "Familia:Derecho", "Obligaciones:Civil y contratos"], f"mover y renombrar cambia los libros ({cs})")
            ok(pg.evaluate("()=>FILTRO.col") == "Civil y contratos", "se queda en la colección movida")
            # otro dispositivo aún tiene el nombre viejo: no vuelve
            pg.evaluate("""async id=>{const j=await datosCopia();j.libros.forEach(l=>{if(l.id===id)l.colecciones=['Derecho › Civil']});j.colFuera={};j.colecciones=['Derecho › Civil'];await fusionarDatos(j);await renderBiblio()}""", ids["Contratos"])
            ok(pg.evaluate(f"()=>DB.get('libros','{ids['Contratos']}').then(r=>r.colecciones)") == ["Civil y contratos"] and "Derecho › Civil" not in pg.evaluate("()=>coleccionesDe()"), "el nombre viejo que llega de otro dispositivo no vuelve")
            # vuelve a meterla dentro de Derecho y bórrala con su madre
            pg.evaluate("()=>hojaMoverColeccion('Civil y contratos')"); pg.select_option("#col-p", "Derecho"); pg.click("[data-x=ok]"); pg.wait_for_timeout(400)
            ok(pg.evaluate("()=>coleccionesDe()") == ["Derecho", "Derecho › Civil y contratos"], "se puede volver a meter dentro de otra")

            print("  -- carpeta Libros --")
            pg.evaluate("""async ids=>{for(const [t,u] of [['Historia de Roma','Biblioteca › Libros › Ensayo › Historia'],['The Pen','Biblioteca › Libros › Ensayo'],['Familia','Biblioteca › Libros'],['Contratos','Biblioteca › Revistas']]){
              const r=await DB.get('libros',ids[t]);r.ubic=u;r.ubicA=true;r.ubicT=Date.now();await DB.put('libros',r)}await renderBiblio()}""", ids)
            ok(pg.evaluate("()=>carpetas()") == ["Libros", "Libros › Ensayo", "Libros › Ensayo › Historia"], f"la carpeta Libros y sus subcarpetas, sin Revistas ({pg.evaluate('()=>carpetas()')})")
            pg.evaluate("()=>irVista('carp','Libros')"); pg.wait_for_timeout(200)
            ok(sorted(titulos()) == ["Familia", "Historia de Roma", "The Pen"], f"«Libros» muestra todo lo que hay dentro ({titulos()})")
            ok("Ensayo" in pg.inner_text("#b-sub .subs") and "Carpeta" in pg.inner_text("#b-sub .migas"), "ficha de la subcarpeta Ensayo y migas con «Carpeta»")
            pg.click("#b-sub .sub-b"); pg.wait_for_timeout(200)
            ok(sorted(titulos()) == ["Historia de Roma", "The Pen"] and pg.inner_text("#v-titulo") == "Ensayo", "entrar en la subcarpeta Ensayo")

            print("  -- filtros y vistas --")
            pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(100)
            pg.evaluate(f"""async()=>{{const r=await DB.get('libros','{ids['Obligaciones']}');r.prog=30;r.pos={{cap:0,off:10}};r.abierto=true;await DB.put('libros',r);
              const t=await DB.get('libros','{ids['The Pen']}');t.prog=10;t.abierto=true;await DB.put('libros',t);await renderBiblio()}}""")
            pg.click("#b-filtro"); pg.wait_for_timeout(200)
            pg.click("[data-est=leyendo]"); pg.wait_for_timeout(150)
            ok(sorted(titulos()) == ["Obligaciones", "The Pen"], f"estado «Leyendo» ({titulos()})")
            ok("2 libros" in pg.inner_text("#fi-n"), "la hoja dice cuántos libros se ven")
            pg.select_option("#fi-i", "es"); pg.wait_for_timeout(150)
            ok(titulos() == ["Obligaciones"], "estado + idioma se combinan")
            if ancho > 900:
                pg.add_script_tag(path=AXE)
                for tema in ("light", "dark"):
                    pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200); r = pg.evaluate(AXEJS)
                    ok(not r, f"axe sin avisos con Filtrar abierto ({tema})" + ("" if not r else " → " + "; ".join(r)))
                pg.emulate_media(color_scheme="light")
            pg.click("[data-x=guardar]"); pg.fill("#vg-n", "Leyendo en español"); pg.click("[data-x=ok]"); pg.wait_for_timeout(300)
            ok(pg.evaluate("()=>FILTRO.vista") == "vg" and pg.inner_text("#v-titulo") == "Leyendo en español", "la vista guardada se abre con su nombre")
            pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(150)
            ok(len(titulos()) == 5 and pg.evaluate("()=>nFiltro(FILTRO.f)") == 0, "al salir de la vista, el filtro se quita")
            vg = pg.evaluate("()=>vistas()[0].id")
            pg.evaluate("()=>{const t=LIBROS.find(m=>m.titulo==='Familia');}")
            sel = "#lat-extra" if ancho > 900 else "#b-cols"
            ok("Leyendo en español" in pg.inner_text(sel), "la vista sale en la barra lateral o en las fichas")
            j = pg.evaluate("()=>datosCopia()")
            ok(any(v["n"] == "Leyendo en español" for v in j["vistas"]), "la vista va en la copia y la sincronización")
            pg.evaluate("""async id=>{const j=await datosCopia();j.vistas=[{id,n:'Leyendo en español',f:{},t:Date.now()+5000,borr:true}];await fusionarDatos(j);await renderBiblio()}""", vg)
            ok(pg.evaluate("()=>vistas().length") == 0, "una vista borrada en otro dispositivo se borra aquí")
            # filtro suelto y la línea «Filtro: … Quitar el filtro»
            pg.evaluate("()=>{FILTRO.f={...F0(),col:'Derecho'};pintaEstante()}")
            ok("Colección «Derecho»" in pg.inner_text("#filtro-res") and pg.inner_text("#b-filtro-n") == "1", "la línea del filtro y el número en el botón")
            pg.click("#filtro-res [data-fx=quitar]"); pg.wait_for_timeout(100)
            ok(len(titulos()) == 5, "Quitar el filtro")

            print("  -- segundo orden --")
            pg.evaluate("()=>{FILTRO.orden='autor';FILTRO.orden2='';pintaEstante()}")
            pg.click("#b-vista"); pg.wait_for_timeout(200)
            pg.select_option("#mv-o2", "anio"); pg.wait_for_timeout(150)
            t = titulos()
            ok(t.index("Obligaciones") < t.index("Contratos"), f"mismo autor: por año ({t})")
            pg.click("#mv-sen2 [data-asc2='0']"); pg.wait_for_timeout(150); t = titulos()
            ok(t.index("Contratos") < t.index("Obligaciones"), "el segundo orden tiene su propio sentido")
            ok(pg.evaluate("()=>localStorage.getItem('bib.orden2')") == '"anio"', "el segundo orden se recuerda")
            pg.click(".ord-b[data-ord=anio]"); pg.wait_for_timeout(100)
            ok(pg.evaluate("()=>FILTRO.orden2") == "", "si el primero pasa a ser el mismo, el segundo se quita")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(300)

            print("  -- elegir varios --")
            pg.evaluate("()=>{FILTRO.orden='titulo';pintaEstante()}")
            (pg.click("#b-elegir") if pg.is_visible("#b-elegir") else (pg.click("#b-vista"), pg.wait_for_timeout(250), pg.click("[data-vx2=elegir]"))); pg.wait_for_timeout(200)
            ok(pg.is_visible("#barra-sel"), "se abre la barra de elegir")
            pg.click(f"[data-abrir='{ids['Familia']}']"); pg.click(f"[data-abrir='{ids['The Pen']}']"); pg.wait_for_timeout(150)
            ok("2 libros elegidos" in pg.inner_text("#sel-n") and pg.get_attribute(f"[data-abrir='{ids['The Pen']}']", "aria-pressed") == "true", "tocar elige sin abrir el libro")
            ok(pg.evaluate("()=>location.hash") in ("", "#"), "no se ha abierto ningún libro")
            pg.click("[data-s=paraleer]"); pg.wait_for_timeout(400)
            ok(pg.evaluate(f"()=>DB.get('libros','{ids['Familia']}').then(r=>r.paraLeer)"), "«Para leer» a los dos")
            pg.click("[data-s=cols]"); pg.wait_for_timeout(200)
            medio = pg.evaluate("()=>[...document.querySelectorAll('#sc-l input')].map(i=>[i.dataset.c,i.checked,i.indeterminate])")
            ok(["Derecho", False, True] in medio, f"casilla a medias si solo está uno ({medio})")
            pg.fill("#sc-n", "Regalos"); pg.click("[data-x=nueva]"); pg.wait_for_timeout(300)
            ok(pg.evaluate(f"()=>Promise.all(['{ids['Familia']}','{ids['The Pen']}'].map(i=>DB.get('libros',i).then(r=>r.colecciones.includes('Regalos'))))") == [True, True], "colección nueva para los dos")
            if ancho < 900:
                pg.add_script_tag(path=AXE)
                for tema in ("light", "dark"):
                    pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200); r = pg.evaluate(AXEJS)
                    ok(not r, f"axe sin avisos con Colecciones de varios abierto ({tema})" + ("" if not r else " → " + "; ".join(r)))
                pg.emulate_media(color_scheme="light")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
            pg.click("[data-s=terminado]"); pg.wait_for_timeout(400)
            ok(pg.evaluate(f"()=>DB.get('libros','{ids['The Pen']}').then(r=>!!r.terminado&&!r.paraLeer)"), "«Terminado» a los dos (y salen de Para leer)")
            if ancho < 900:
                for tema in ("light", "dark"):
                    pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200); r = pg.evaluate(AXEJS)
                    ok(not r, f"axe sin avisos eligiendo libros ({tema})" + ("" if not r else " → " + "; ".join(r)))
                pg.emulate_media(color_scheme="light")
                bb = pg.evaluate("()=>[...document.querySelectorAll('#barra-sel .btn')].map(b=>{const r=b.getBoundingClientRect();return Math.min(r.width,r.height)})")
                ok(min(bb) >= 44, f"botones de la barra de al menos 44 px ({min(bb)})")
            pg.click("[data-s=quitar]"); pg.wait_for_timeout(200)
            pg.click("[data-q=todo]"); pg.wait_for_timeout(600)
            ok(pg.evaluate("()=>LIBROS.length") == 3, "Quitar los dos libros elegidos")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(200)
            ok(not pg.is_visible("#barra-sel"), "Escape cierra el modo elegir")
            ctx.close()
        b.close()
print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS"))
raise SystemExit(1 if fallos else 0)
