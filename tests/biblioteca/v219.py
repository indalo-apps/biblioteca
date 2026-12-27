# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.19: buscar en todo (libros, subrayados y notas, texto de dentro), Autores y Series,
# y «Para leer» / «Terminado» al fusionar (gana el último cambio).
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v219.py
import os, io, zipfile, tempfile
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

def epub(titulo, autores, serie=None, n=0, texto="Texto de prueba. "):
    z = io.BytesIO(); f = zipfile.ZipFile(z, "w")
    f.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    f.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    cr = "".join(f"<dc:creator>{a}</dc:creator>" for a in autores)
    se = f'<meta name="calibre:series" content="{serie}"/><meta name="calibre:series_index" content="{n}"/>' if serie else ""
    f.writestr("OEBPS/c.opf", f'''<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="i">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">{titulo}</dc:identifier><dc:title>{titulo}</dc:title>{cr}<dc:language>es</dc:language>{se}</metadata>
<manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>''')
    f.writestr("OEBPS/c1.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>c</title></head><body><h1>Uno</h1><p>{texto * 60}</p></body></html>')
    f.writestr("OEBPS/c2.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>c</title></head><body><h1>Dos</h1><p>{"Más texto. " * 40} La palabra secreta es CANÍCULA. {"Fin. " * 20}</p></body></html>')
    f.close(); return z.getvalue()

LIBROS = [("Contratos", ["Luis Díez"], "Sistema", 2), ("Obligaciones", ["Luis Díez"], "Sistema", 1),
          ("Familia", ["Ana Ruiz", "Luis Díez"], None, 0), ("The Pen", ["Garfield, Simon"], None, 0)]
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"

with tempfile.TemporaryDirectory() as d:
    rutas = []
    for i, l in enumerate(LIBROS):
        r = os.path.join(d, f"l{i}.epub"); open(r, "wb").write(epub(*l, texto=("Texto de prueba. " if i != 2 else "Hablamos de la canícula en verano. "))); rutas.append(r)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for ancho, alto in ((1280, 900), (390, 844)):
            print(f"== {ancho}×{alto} ==")
            ctx = b.new_context(bypass_csp=True, viewport={"width": ancho, "height": alto}); pg = ctx.new_page()
            pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
            pg.goto(URL); pg.wait_for_timeout(700)
            pg.set_input_files("#f-libro", rutas); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===4)", timeout=30000); pg.wait_for_timeout(600); pg.evaluate("()=>cerrarHoja(true)")   # 3.27: el resumen de varios libros
            ids = pg.evaluate("()=>Object.fromEntries(LIBROS.map(m=>[m.titulo,m.id]))")

            print("  -- autores y series --")
            pg.evaluate("()=>irVista('autores')"); pg.wait_for_timeout(200)
            fichas = pg.evaluate("()=>[...document.querySelectorAll('#estante [data-idx]')].map(b=>b.innerText.replace(/\\s+/g,' ').trim())")
            ok(len(fichas) == 3, f"tres autores: Díez, Garfield y Ruiz ({fichas})")
            ok(fichas and fichas[0].startswith("Luis Díez") and "3 libros" in fichas[0], "Luis Díez con sus 3 libros (también el de dos autores), ordenado por apellido")
            ok(any(f.startswith("Garfield, Simon") for f in fichas), "«Garfield, Simon» es un solo autor")
            pg.click("#estante [data-idx]"); pg.wait_for_timeout(200)
            ok(pg.evaluate("()=>FILTRO.vista==='aut'") and pg.inner_text("#v-titulo") == "Luis Díez", "al tocar un autor se ven sus libros con su nombre de título")
            ok(len(pg.query_selector_all("#estante .lib")) == 3, "salen los 3 libros de Luis Díez")
            ok("Autores" in pg.inner_text("#b-sub"), "migas «Autores › Luis Díez»")
            pg.click("#b-sub [data-indice]"); pg.wait_for_timeout(150)
            ok(pg.evaluate("()=>FILTRO.vista==='autores'"), "las migas vuelven a Autores")
            pg.evaluate("()=>irVista('series')"); pg.wait_for_timeout(150)
            ok(len(pg.query_selector_all("#estante [data-idx]")) == 1, "una serie: Sistema")
            pg.click("#estante [data-idx]"); pg.wait_for_timeout(150)
            tit = pg.evaluate("()=>[...document.querySelectorAll('#estante .lib-t b')].map(b=>b.textContent)")
            ok(tit == ["Obligaciones", "Contratos"], f"en la serie, los libros van en su orden ({tit})")
            chips = pg.inner_text("#b-cols")
            ok("Autores" in chips and "Series" in chips, "fichas de Autores y Series arriba")
            pg.evaluate(f"()=>opcionesLibro('{ids['Familia']}')"); pg.wait_for_timeout(200)
            ok("Libros de Ana Ruiz" in pg.inner_text("#sheet") and "Libros de Luis Díez" in pg.inner_text("#sheet"), "en las opciones del libro, un botón por autor")
            pg.click("#sheet [data-x=autor]"); pg.wait_for_timeout(200)
            ok(pg.inner_text("#v-titulo") == "Ana Ruiz", "el botón abre los libros de ese autor")

            print("  -- buscar en todo --")
            pg.evaluate("""async id=>{await DB.cambiarMarcas([{id:'n1',libro:id,cap:0,ini:0,fin:5,texto:'Texto',color:'amarillo',nota:'Idea sobre la canícula',fecha:Date.now(),incluir:true}],[]);await renderBiblio()}""", ids["Contratos"])
            pg.evaluate("()=>irVista('buscar')"); pg.fill("#b-buscar", "canicula"); pg.wait_for_timeout(300)
            txt = pg.inner_text("#estante")
            ok("En tus notas" in txt and "Idea sobre la" in txt, "encuentra la nota (sin tildes ni mayúsculas)")
            pg.wait_for_function("()=>!document.querySelector('#bt-texto .bt-est')&&document.querySelectorAll('#bt-texto .bt-libro').length>0", timeout=30000)
            libs = pg.evaluate("()=>[...document.querySelectorAll('#bt-texto .bt-libro')].map(x=>x.querySelector('.bt-lt').innerText.replace(/\\s+/g,' '))")
            ok(len(libs) == 4, f"aparece dentro de los 4 libros ({libs})")
            fam = [l for l in libs if l.startswith("Familia")]
            ok(fam and "61 veces" in fam[0], f"cuenta las veces de cada libro ({fam})")
            ok(pg.evaluate("()=>TXTDB.ids().then(l=>l.length)") == 4, "guarda el texto de los 4 libros para la próxima vez")
            pg.fill("#b-buscar", "contra"); pg.wait_for_timeout(300)
            ok(len(pg.query_selector_all("#estante .lib")) == 1, "sigue buscando libros por título")
            pg.fill("#b-buscar", "palabra secreta"); pg.wait_for_function("()=>!document.querySelector('#bt-texto .bt-est')&&document.querySelectorAll('#bt-texto [data-btt]').length", timeout=30000)
            if ancho > 900 and os.path.exists(AXE):
                pg.add_script_tag(path=AXE)
                for tema in ("light", "dark"):
                    pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200)
                    v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Buscar ({tema}) {v}")
                pg.emulate_media(color_scheme="light")
            b0 = pg.query_selector("#bt-texto [data-btt]"); dest = b0.get_attribute("data-btt"); ini = int(b0.get_attribute("data-ini"))
            b0.click(); pg.wait_for_function("()=>!document.querySelector('#lector').hidden&&L", timeout=20000); pg.wait_for_timeout(700)
            r = pg.evaluate("()=>({id:L.id,cap:lector.cap,b:lector.busca})")
            ok(r["id"] == dest and r["cap"] == 1 and r["b"] and r["b"]["ini"] == ini, f"el resultado abre el libro en ese sitio y lo señala ({r})")
            pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
            pg.evaluate("()=>irVista('buscar')"); pg.fill("#b-buscar", "canícula"); pg.wait_for_function("()=>!document.querySelector('#bt-texto .bt-est')&&document.querySelector('#bt-texto [data-btv]')", timeout=30000)
            pg.click("#bt-texto [data-btv]"); pg.wait_for_function("()=>document.querySelector('#bq')&&document.querySelectorAll('#bq-r li').length>3", timeout=20000)
            ok(pg.input_value("#bq") == "canícula", "«Ver todas en el libro» abre «Buscar en el libro» con lo buscado")
            pg.evaluate("()=>{cerrarHoja(true);location.hash=''}"); pg.wait_for_timeout(500)

            print("  -- «Para leer» y «Terminado» al fusionar --")
            idc = ids["Contratos"]
            pg.evaluate(f"()=>opcionesLibro('{idc}')"); pg.wait_for_timeout(150); pg.click("#sheet [data-x=paraleer]"); pg.wait_for_timeout(300)
            j = pg.evaluate("()=>datosCopia()")
            pg.evaluate(f"()=>opcionesLibro('{idc}')"); pg.wait_for_timeout(150); pg.click("#sheet [data-x=paraleer]"); pg.wait_for_timeout(300)
            pg.evaluate("j=>fusionarDatos(j)", j)
            m = pg.evaluate(f"()=>DB.get('libros','{idc}')")
            ok(not m["paraLeer"], "quitado de «Para leer» aquí después: una copia anterior no lo devuelve")
            j = pg.evaluate("()=>datosCopia()")
            for l in j["libros"]:
                if l["id"] == idc: l.update(paraLeer=False, terminado=m["estT"] + 9000, estT=m["estT"] + 9000)
            pg.evaluate("j=>fusionarDatos(j)", j)
            m = pg.evaluate(f"()=>DB.get('libros','{idc}')")
            ok(bool(m["terminado"]), "terminado más tarde en otro dispositivo: llega")
            j = pg.evaluate("()=>datosCopia()")
            for l in j["libros"]:
                if l["id"] == idc: l.update(terminado=0, estT=m["estT"] + 9000)
            pg.evaluate("j=>fusionarDatos(j)", j)
            ok(not pg.evaluate(f"()=>DB.get('libros','{idc}').then(m=>m.terminado)"), "«no terminado» más tarde en otro dispositivo: también llega")
            j = pg.evaluate("()=>datosCopia()")
            for l in j["libros"]:
                if l["id"] == idc: l.update(paraLeer=True, estT=0)
            pg.evaluate("j=>fusionarDatos(j)", j)
            ok(not pg.evaluate(f"()=>DB.get('libros','{idc}').then(m=>m.paraLeer)"), "una copia de antes de la 2.19 no devuelve «Para leer» quitado aquí")
            ctx.close()
        b.close()
print("\nTODO BIEN" if not fallos else f"\n{len(fallos)} FALLOS")
raise SystemExit(1 if fallos else 0)
