# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.33: portadas de Apple Books en «Datos del libro» (Open Library y Apple Books simuladas).
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js python3 tests/biblioteca/v233.py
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

PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGP8z8DAwMDAxMDAwMAAAB4AAwH3e7nGAAAAAElFTkSuQmCC")
CORS = {"Access-Control-Allow-Origin": "*"}
MINI = "https://is1-ssl.mzstatic.com/image/thumb/Publication1/v4/aa/bb/cc/x/9788439731764.jpg/100x100bb.jpg"
OLJSON = {"docs": [{"title": "Cien años de soledad", "author_name": ["Gabriel García Márquez"], "first_publish_year": 1967, "publisher": ["Cátedra"], "language": ["spa"]}]}   # sin portada
ABJSON = {"resultCount": 3, "results": [
    {"trackName": "Cien años de soledad (edición ilustrada)", "artistName": "Gabriel García Márquez & Luisa Rivera", "releaseDate": "2017-03-02T08:00:00Z", "artworkUrl100": MINI},
    {"trackName": "<b>Raro</b>", "artistName": "X", "artworkUrl100": "https://malo.example/x.jpg"},          # portada de otro sitio: se descarta
    {"trackName": "Sin portada", "artistName": "X"}]}
PEDIDAS = []; OL_CAIDA = [False]; AB_CAIDA = [False]
def ruta(route):
    u = route.request.url; PEDIDAS.append(u)
    if "openlibrary.org/search.json" in u:
        if OL_CAIDA[0]: route.fulfill(status=503, headers=CORS, body="x")
        else: route.fulfill(status=200, content_type="application/json", headers=CORS, body=json.dumps(OLJSON))
    elif "itunes.apple.com" in u:
        if AB_CAIDA[0]: route.abort()
        else: route.fulfill(status=200, content_type="text/javascript; charset=utf-8", headers=CORS, body=json.dumps(ABJSON))
    else: route.fulfill(status=200, content_type="image/png", headers=CORS, body=PNG + b"\0" * 2000)

with tempfile.TemporaryDirectory() as d:
    r = os.path.join(d, "l.epub"); open(r, "wb").write(epub("cien anos", "G. G. Marquez"))
    with sync_playwright() as p:
        b = p.chromium.launch()
        for ancho, alto in ((1280, 900), (390, 844)):
            print(f"== {ancho}×{alto} ==")
            PEDIDAS.clear(); OL_CAIDA[0] = False; AB_CAIDA[0] = False
            ctx = b.new_context(bypass_csp=True, viewport={"width": ancho, "height": alto}); pg = ctx.new_page()
            for h in ("https://openlibrary.org/**", "https://covers.openlibrary.org/**", "https://itunes.apple.com/**", "https://*.mzstatic.com/**", "https://malo.example/**"): ctx.route(h, ruta)
            pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
            pg.goto(URL); pg.wait_for_timeout(700)
            pg.set_input_files("#f-libro", r); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===1)", timeout=30000); pg.wait_for_timeout(500)
            pg.evaluate("()=>irVista('todo')")
            lid = pg.evaluate("()=>LIBROS[0].id")
            abre = lambda: (pg.evaluate(f"()=>editarDatos('{lid}')"), pg.wait_for_selector("#ed-titulo"))

            print("  -- las dos fuentes --")
            abre(); pg.click("#sheet [data-e=ol]"); pg.wait_for_selector("#ed-olr [data-olk]")
            filas = pg.eval_on_selector_all("#ed-olr [data-olk]", "l=>l.map(b=>b.innerText)")
            ok(len(filas) == 2, f"un resultado de Open Library y uno de Apple Books (los de portada rara o sin portada no salen): {len(filas)}")
            ok("Open Library · datos, sin portada" in filas[0] and "Apple Books · solo la portada" in filas[1], "cada resultado dice de dónde viene y qué trae")
            ok("Apple Books traen solo la portada" in pg.inner_text("#ed-ole"), "el aviso lo explica")
            ab = [u for u in PEDIDAS if "itunes.apple.com" in u]
            ok(len(ab) == 1 and "entity=ebook" in ab[0] and "country=es" in ab[0] and "cien%20anos" in ab[0] and "9788437604947" not in ab[0], "a Apple va solo el título y el autor, en la tienda de España")
            ok(any("isbn=9788437604947" in u for u in PEDIDAS), "a Open Library sigue yendo el ISBN")
            ok(not pg.evaluate("()=>!!document.querySelector('#ed-olr b b')"), "el título que llega de fuera no se pinta como HTML")
            ok(pg.evaluate("()=>[...document.querySelectorAll('#ed-olr [data-olk]')].every(b=>b.getBoundingClientRect().height>=44)"), "filas de 44 px o más")
            if ancho > 900 and os.path.exists(AXE):
                pg.add_script_tag(path=AXE)
                for tema in ("light", "dark"):
                    pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200)
                    v = pg.evaluate("()=>axe.run('#sheet',{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
                    ok(not v, f"axe sin avisos en Datos del libro ({tema}) {v}")
                pg.emulate_media(color_scheme="light")

            print("  -- Open Library sin portada, luego la de Apple Books --")
            pg.click("#ed-olr [data-olk='0']"); pg.wait_for_timeout(300)
            ok(pg.input_value("#ed-autor") == "Gabriel García Márquez" and not pg.evaluate("()=>!!document.querySelector('#ed-img img')"), "el de Open Library pone los datos y no hay portada")
            ok("Apple Books" in pg.inner_text("#toast"), "avisa de que la portada está en los de Apple Books")
            pg.click("#ed-olr [data-olk='1']"); pg.wait_for_function("()=>document.querySelector('#ed-img img')", timeout=10000)
            ok(any("mzstatic.com" in u and u.endswith("/600x600bb.jpg") for u in PEDIDAS), "pide la portada grande (600 px)")
            ok(pg.input_value("#ed-titulo") == "Cien años de soledad" and pg.input_value("#ed-autor") == "Gabriel García Márquez", "el de Apple Books no toca el título ni el autor")
            pg.click("#sheet [data-e=guardar]"); pg.wait_for_timeout(400)
            m = pg.evaluate(f"()=>DB.get('libros','{lid}')")
            ok(m["titulo"] == "Cien años de soledad" and m["ed"]["p"].startswith("data:image/jpeg"), "guarda los datos de Open Library con la portada de Apple Books")
            ok(pg.evaluate("()=>document.querySelector('#estante .lib-p img').src.startsWith('data:image/jpeg')"), "la portada se ve en la estantería")

            print("  -- si falla una de las dos --")
            OL_CAIDA[0] = True
            abre(); pg.click("#sheet [data-e=ol]"); pg.wait_for_selector("#ed-olr [data-olk]")
            ok(pg.locator("#ed-olr [data-olk]").count() == 1 and "Open Library no ha respondido" in pg.inner_text("#ed-ole"), "sin Open Library salen los de Apple Books y se dice")
            OL_CAIDA[0] = False; AB_CAIDA[0] = True
            pg.click("#sheet [data-e=ol]"); pg.wait_for_function("()=>/Apple Books no ha respondido/.test(document.getElementById('ed-ole').textContent)", timeout=10000)
            ok(pg.locator("#ed-olr [data-olk]").count() == 1 and "Open Library" in pg.inner_text("#ed-olr"), "sin Apple Books salen los de Open Library y se dice")
            OL_CAIDA[0] = True
            pg.click("#sheet [data-e=ol]"); pg.wait_for_function("()=>/Ni Open Library ni Apple Books/.test(document.getElementById('ed-ole').textContent)", timeout=10000)
            ok(pg.locator("#ed-olr [data-olk]").count() == 0, "si fallan las dos, aviso y lista vacía")
            pg.evaluate("()=>cerrarHoja(true)")
            ctx.close()
        b.close()
print("\nTODO BIEN" if not fallos else f"\n{len(fallos)} FALLOS")
raise SystemExit(1 if fallos else 0)
