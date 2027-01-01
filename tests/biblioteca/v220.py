# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.20: datos del libro (cambiar a mano, portada, Open Library simulada, volver a los del archivo,
# sincronización y libro sin archivo que recupera su archivo).
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v220.py
import os, io, json, zipfile, tempfile, base64
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

def epub(titulo, autor):
    z = io.BytesIO(); f = zipfile.ZipFile(z, "w")
    f.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    f.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    f.writestr("c.opf", f'''<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="i">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">urn:isbn:978-84-376-0494-7</dc:identifier><dc:title>{titulo}</dc:title><dc:creator>{autor}</dc:creator><dc:language>es</dc:language></metadata>
<manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="c1"/></spine></package>''')
    f.writestr("c1.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>c</title></head><body><p>{"Texto. " * 300}</p></body></html>')
    f.close(); return z.getvalue()

# portada de 2×3 píxeles (PNG) que devuelve la «Open Library» simulada
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGP8z8DAwMDAxMDAwMAAAB4AAwH3e7nGAAAAAElFTkSuQmCC")
OLJSON = {"docs": [{"title": "Cien años de soledad", "author_name": ["Gabriel García Márquez"], "first_publish_year": 1967, "publisher": ["Cátedra"], "language": ["spa"], "cover_i": 123}]}
PEDIDAS = []
def ruta(route):
    u = route.request.url; PEDIDAS.append(u)
    if "search.json" in u: route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(OLJSON))
    else: route.fulfill(status=200, content_type="image/png", headers={"Access-Control-Allow-Origin": "*"}, body=PNG * 1 + b"\0" * 2000)

with tempfile.TemporaryDirectory() as d:
    r = os.path.join(d, "l.epub"); open(r, "wb").write(epub("cien anos", "G. G. Marquez"))
    with sync_playwright() as p:
        b = p.chromium.launch()
        for ancho, alto in ((1280, 900), (390, 844)):
            print(f"== {ancho}×{alto} ==")
            ctx = b.new_context(bypass_csp=True, viewport={"width": ancho, "height": alto}); pg = ctx.new_page()
            ctx.route("https://openlibrary.org/**", ruta); ctx.route("https://covers.openlibrary.org/**", ruta)
            ctx.route("https://catalogo.bne.es/**", lambda r: r.abort())   # 3.25: ni la Biblioteca Nacional
            ctx.route("https://itunes.apple.com/**", lambda r: r.abort())   # 2.33: Apple Books no entra en esta prueba
            pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
            pg.goto(URL); pg.wait_for_timeout(700)
            pg.set_input_files("#f-libro", r); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===1)", timeout=30000); pg.wait_for_timeout(500)
            pg.evaluate("()=>irVista('todo')")
            lid = pg.evaluate("()=>LIBROS[0].id")

            print("  -- editar a mano --")
            pg.evaluate(f"()=>opcionesLibro('{lid}')"); pg.wait_for_timeout(150); pg.click("#sheet [data-x=datos]"); pg.wait_for_selector("#ed-titulo"); pg.wait_for_timeout(200)   # 3.32: la hoja pone el foco en el aspa a los 30 ms; en WebKit, lo escrito antes se perdía
            ok(pg.input_value("#ed-isbn") == "9788437604947", "el ISBN del archivo sale ya puesto")
            pg.fill("#ed-titulo", "Cien años de soledad"); pg.fill("#ed-serie", "Macondo"); pg.fill("#ed-serieN", "1")
            pg.click("#sheet [data-e=p-no]"); pg.click("#sheet [data-e=guardar]"); pg.wait_for_timeout(400)
            m = pg.evaluate(f"()=>DB.get('libros','{lid}')")
            ok(m["titulo"] == "Cien años de soledad" and m["serie"] == "Macondo" and m["serieN"] == 1, "guarda título y serie")
            ok(m["ed"]["o"]["titulo"] == "cien anos" and "autor" not in m["ed"]["f"], "recuerda lo del archivo y solo marca lo cambiado")
            ok(m["ed"].get("p") == "", "«Sin portada» guardado")
            ok("Cien años de soledad" in pg.inner_text("#estante"), "la estantería ya muestra el título nuevo")

            print("  -- Open Library --")
            pg.evaluate(f"()=>editarDatos('{lid}')"); pg.wait_for_selector("#ed-titulo")
            pg.click("#sheet [data-e=ol]"); pg.wait_for_selector("#ed-olr [data-olk]")
            ok(any("isbn=9788437604947" in u for u in PEDIDAS), "busca por el ISBN")
            if ancho > 900 and os.path.exists(AXE):
                pg.add_script_tag(path=AXE)
                for tema in ("light", "dark"):
                    pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200)
                    v = pg.evaluate("()=>axe.run('#sheet',{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
                    ok(not v, f"axe sin avisos en Datos del libro ({tema}) {v}")
                pg.emulate_media(color_scheme="light")
            pg.click("#ed-olr [data-olk]"); pg.click("#sheet [data-e=todo]"); pg.wait_for_function("()=>document.querySelector('#ed-img img')", timeout=10000)
            ok(pg.input_value("#ed-autor") == "Gabriel García Márquez" and pg.input_value("#ed-anio") == "1967" and pg.input_value("#ed-editorial") == "Cátedra", "rellena autor, año y editorial")
            pg.click("#sheet [data-e=guardar]"); pg.wait_for_timeout(400)
            m = pg.evaluate(f"()=>DB.get('libros','{lid}')")
            ok(m["autor"] == "Gabriel García Márquez" and m["anio"] == 1967 and m["ed"]["p"].startswith("data:image/jpeg"), "guarda los datos y la portada de Open Library")
            ok(pg.evaluate("()=>document.querySelector('#estante .lib-p img').src.startsWith('data:image/jpeg')"), "la portada nueva se ve en la estantería")
            pg.evaluate("()=>irVista('autores')"); pg.wait_for_timeout(150)
            ok("Gabriel García Márquez" in pg.inner_text("#estante"), "Autores usa el autor cambiado")
            pg.evaluate("()=>irVista('todo')")

            print("  -- se queda al rehacer la ficha --")
            pg.evaluate(f"async()=>{{const g=await DB.get('libros','{lid}');delete g.metaV;await DB.put('libros',g);await migrarMeta()}}")
            ok(pg.evaluate(f"()=>DB.get('libros','{lid}').then(m=>m.titulo+'|'+m.anio)") == "Cien años de soledad|1967", "completar datos desde el EPUB no pisa lo cambiado")
            j = pg.evaluate("()=>datosCopia()")
            pg.evaluate(f"()=>quitarArchivo('{lid}')"); pg.wait_for_timeout(300)
            pg.set_input_files("#f-libro", r); pg.wait_for_function(f"()=>DB.get('libros','{lid}').then(m=>m&&!m.sinArchivo)", timeout=20000); pg.wait_for_timeout(300)
            ok(pg.evaluate(f"()=>DB.get('libros','{lid}').then(m=>m.titulo)") == "Cien años de soledad", "al volver a elegir el archivo, siguen los datos cambiados")

            print("  -- otro dispositivo --")
            for l in j["libros"]: l["ed"] = dict(l["ed"], t=l["ed"]["t"] + 5000, f=dict(l["ed"]["f"], titulo="Cien años (otra)"))
            pg.evaluate("j=>fusionarDatos(j)", j)
            ok(pg.evaluate(f"()=>DB.get('libros','{lid}').then(m=>m.titulo)") == "Cien años (otra)", "un cambio más reciente de otro dispositivo llega")
            for l in j["libros"]: l["ed"] = dict(l["ed"], t=l["ed"]["t"] + 5000, f={}); l["ed"].pop("p", None)
            pg.evaluate("j=>fusionarDatos(j)", j)
            m = pg.evaluate(f"()=>DB.get('libros','{lid}')")
            ok(m["titulo"] == "cien anos" and m["autor"] == "G. G. Marquez" and not m.get("serie"), "«Volver a los datos del archivo» en otro dispositivo también llega")
            ok(pg.evaluate(f"()=>DB.get('libros','{lid}').then(m=>portadaPropia(m))") is None, "y vuelve la portada del archivo")
            pg.evaluate(f"()=>editarDatos('{lid}')"); pg.wait_for_selector("#ed-titulo")
            pg.fill("#ed-titulo", ""); pg.click("#sheet [data-e=guardar]"); pg.wait_for_timeout(700)
            ok(pg.evaluate(f"()=>DB.get('libros','{lid}').then(m=>m.titulo)") == "cien anos" and pg.is_visible("#ed-titulo"), "no deja guardar sin título")
            pg.evaluate("()=>cerrarHoja(true)")
            ctx.close()
        b.close()
print("\nTODO BIEN" if not fallos else f"\n{len(fallos)} FALLOS")
raise SystemExit(1 if fallos else 0)
