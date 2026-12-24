# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.25: Datos del libro con la Biblioteca Nacional, Open Library (por edición) y Apple Books simuladas; ISBN de la página de
# créditos; comparar «Ahora» y «Propuesto»; autor al revés. Las fichas MARC copian la forma de las reales (una, sin autor).
import os, io, json, zipfile, tempfile, base64, urllib.parse
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/"); AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js"); fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m, flush=True)
    if not c: fallos.append(m)
def epub(titulo, autor, creditos):
    z = io.BytesIO(); f = zipfile.ZipFile(z, "w"); f.writestr("mimetype", "application/epub+zip")
    f.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    f.writestr("c.opf", f'<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier>calibre:123</dc:identifier><dc:title>{titulo}</dc:title><dc:creator>{autor}</dc:creator><dc:language>es</dc:language></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/><item id="b" href="b.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/><itemref idref="b"/></spine></package>')
    for n, c in (("a", creditos), ("b", "<p>" + "Texto. " * 300 + "</p>")): f.writestr(n + ".xhtml", f'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body>{c}</body></html>')
    f.close(); return z.getvalue()
def marc(*regs):
    r = ""
    for c8, campos in regs:
        r += '<record><recordData><record xmlns="http://www.loc.gov/MARC21/slim"><leader>00775nam a2200217 c 4500</leader><controlfield tag="008">' + c8 + '</controlfield>' + "".join(f'<datafield tag="{t}" ind1=" " ind2="{i}">' + "".join(f'<subfield code="{k}">{v}</subfield>' for k, v in sf) + '</datafield>' for t, i, sf in campos) + '</record></recordData></record>'
    return f'<?xml version="1.0"?><searchRetrieveResponse xmlns="http://www.loc.gov/zing/srw/"><version>1.2</version><numberOfRecords>{len(regs)}</numberOfRecords><records>{r}</records></searchRetrieveResponse>'
CAZ = ("260701s2024    sp     |||||| 000 | spa^^", [("020", " ", [("a", "978-84-306-2845-2")]), ("245", "0", [("a", "Cazadores de estrellas")]), ("264", "1", [("b", "Taurus")])])
FRA = ("020118s1968    fr |          ||| ||fre^^", [("100", " ", [("a", "García Márquez, Gabriel"), ("d", "1927-2014")]), ("245", "0", [("a", "Cent ans de solitude"), ("h", "[Texto impreso]"), ("c", "Gabriel García Marquez ; traduit par X")]), ("260", " ", [("a", "Paris"), ("b", "Seuil"), ("c", "cop. 1968")])])
ESP = ("020118s2007    sp |          ||| ||spa^^", [("100", " ", [("a", "García Márquez, Gabriel,"), ("d", "1927-2014")]), ("245", "0", [("a", "Cien años de soledad /"), ("c", "Gabriel García Márquez")]), ("260", " ", [("a", "Madrid :"), ("b", "Alfaguara,"), ("c", "D.L. 2007")]), ("700", " ", [("a", "Otra, Persona"), ("e", "traductor")])])
PNG = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFElEQVR4nGP8z8DAwMDAxMDAwMAAAB4AAwH3e7nGAAAAAElFTkSuQmCC"); H = {"Access-Control-Allow-Origin": "*"}
AB = {"results": [{"trackName": "Cazadores de estrellas", "artistName": "Joanne Baker", "releaseDate": "2026-02-05T08:00:00Z", "artworkUrl100": "https://is1-ssl.mzstatic.com/image/thumb/a/x.jpg/100x100bb.jpg"}]}
OLE = {"docs": [{"title": "The Star Hunters", "author_name": ["Joanne Baker"], "first_publish_year": 1999, "publisher": ["Uno", "Dos"], "language": ["eng"], "editions": {"docs": [{"title": "Cazadores de estrellas", "publisher": ["Taurus"], "publish_date": ["Feb 05, 2026"], "language": ["spa"], "isbn": ["9788430628452"]}]}}]}
PED = []; VACIO = [False]
def ruta(r):
    u = urllib.parse.unquote(r.request.url); PED.append(u)
    if "catalogo.bne.es" in u: r.fulfill(status=200, headers=H, content_type="text/xml", body=marc() if VACIO[0] and "isbn" in u else marc(CAZ) if "9788430628452" in u or "azadores" in u else marc(FRA, ESP) if "ien años" in u else marc())
    elif "search.json" in u: r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(OLE if "9788430628452" in u and not VACIO[0] else {"docs": []}))
    elif "itunes" in u: r.fulfill(status=200, headers=H, content_type="application/json", body=json.dumps(AB if "azadores" in u else {"results": []}))
    else: r.fulfill(status=200, headers=H, content_type="image/png", body=PNG + b"\0" * 2000)
with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
    cred = '<p>Título original: Starborn</p><p>ISBN de la edición en papel: 978-84-376-0494-7</p><p>ISBN <b>digital</b>: 978-84-<span>306</span>-2845-2</p><p>Tel. 9788430628453</p>'
    open(d + "/a.epub", "wb").write(epub("cazadores_de_estrellas (z-lib)", "Baker, Joanne", cred)); open(d + "/b.epub", "wb").write(epub("Cien años de soledad", "García Márquez, Gabriel", "<p>Sin nada</p>"))
    b = p.chromium.launch()
    for vp in ((393, 852), (1280, 900)):
        print("==", vp); PED.clear(); VACIO[0] = False
        c = b.new_context(bypass_csp=True, viewport={"width": vp[0], "height": vp[1]}, locale="es-ES"); pg = c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        for h in ("https://catalogo.bne.es/**", "https://openlibrary.org/**", "https://covers.openlibrary.org/**", "https://itunes.apple.com/**", "https://*.mzstatic.com/**"): c.route(h, ruta)
        pg.goto(URL); pg.wait_for_timeout(700); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        for n, f in ((1, "/a.epub"), (2, "/b.epub")): pg.set_input_files("#f-libro", d + f); pg.wait_for_function("n=>LIBROS.length===n", arg=n, timeout=20000); pg.wait_for_timeout(400)
        lid = pg.evaluate("()=>LIBROS.find(x=>/cazadores/.test(x.titulo)).id"); l2 = pg.evaluate("()=>LIBROS.find(x=>/Cien/.test(x.titulo)).id")
        pg.evaluate("i=>{editarDatos(i)}", lid); pg.wait_for_function("()=>document.querySelector('#ed-isbn')&&document.querySelector('#ed-isbn').value", timeout=8000)
        ok(pg.input_value("#ed-isbn") == "9788430628452", "el ISBN sale de la página de créditos, el digital antes que el de papel")
        ok(pg.evaluate("()=>EPUB.isbnsDe('Tel. 9788430628453 y 1234567890')") == [], "un número con la cifra de control mala no cuenta")
        r = pg.evaluate("()=>['ed-serieN','ed-anio','ed-editorial','ed-serie'].map(i=>{const r=document.getElementById(i).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]})")
        ok(r[1][1] - r[0][3] >= 8 and r[3][2] < r[0][0] and pg.evaluate("()=>document.getElementById('ed-idioma').offsetHeight") >= 44, "Serie y Nº, Año y Editorial, en parejas y sin pegarse; Idioma, de 44 px")
        ok(pg.inner_text("[data-e=volteo]") == "Poner «Joanne Baker»", "ofrece poner el autor como se lee")
        pg.click("[data-e=volteo]"); ok(pg.input_value("#ed-autor") == "Joanne Baker" and pg.input_value("#ed-autorOrden") == "Baker, Joanne" and not pg.is_visible("[data-e=volteo]"), "y deja la otra forma para ordenar")
        pg.fill("#ed-autor", "Baker, Joanne"); pg.fill("#ed-autorOrden", "")
        pg.click("[data-e=ol]"); pg.wait_for_selector("[data-olk]"); t = pg.eval_on_selector_all("[data-olk]", "l=>l.map(x=>x.innerText)")
        ok("Biblioteca Nacional · mismo ISBN" in t[0] and any("Open Library · mismo ISBN" in x and "2026" in x and "Taurus" in x and "Star Hunters" not in x for x in t) and any("Apple Books" in x for x in t), f"tres fuentes, primero la misma edición, y Open Library con la edición y no la obra ({t})")
        ok(any("itunes" in u and "z-lib" not in u and "_" not in u.split("term=")[1].split("&")[0] and "Joanne Baker" in u for u in PED), "busca con el título limpio y el autor en su orden")
        pg.click("[data-olk='0']"); pg.wait_for_selector("[data-cmp]")
        q = {x: pg.inner_text(f"li:has([data-cmp={x}])") for x in pg.eval_on_selector_all("[data-cmp]", "l=>l.map(x=>x.dataset.cmp)")}
        ok("Cazadores de estrellas" in q["titulo"] and "z-lib" in q["titulo"] and "Biblioteca Nacional" in q["titulo"], "título: ahora, propuesto y su fuente")
        ok("Joanne Baker" in q.get("autor", "") and "Biblioteca Nacional" not in q["autor"] and "portada" in q, f"la ficha sin autor se completa con otra fuente ({list(q)})")
        ok(pg.locator("[data-cmp]:checked").count() == 0 and "z-lib" in pg.input_value("#ed-titulo"), "nada marcado ni cambiado de entrada")
        pg.check("[data-cmp=titulo]"); a = pg.input_value("#ed-titulo"); pg.uncheck("[data-cmp=titulo]"); ok(a == "Cazadores de estrellas" and "z-lib" in pg.input_value("#ed-titulo"), "marcar lo pone y desmarcar lo devuelve")
        ok(pg.evaluate("()=>[...document.querySelectorAll('.ed-c,[data-olk]')].every(x=>x.getBoundingClientRect().height>=44)&&document.querySelector('#sheet').scrollWidth<=innerWidth"), "filas de 44 px y sin desborde")
        if os.path.exists(AXE):
            pg.evaluate(open(AXE).read())
            for tema in ("light", "dark"):
                pg.emulate_media(color_scheme=tema); pg.wait_for_timeout(200)
                v = pg.evaluate("()=>axe.run('#sheet').then(r=>r.violations.map(v=>v.id+' '+v.nodes[0].target.join(' ')))"); ok(not v, f"axe sin avisos ({tema}) {v}")
            pg.emulate_media(color_scheme="light")
        if os.environ.get("CAP"): pg.screenshot(path=f"/tmp/aud/cmp{vp[0]}.png")
        pg.click("[data-e=todo]"); pg.wait_for_function("()=>document.querySelector('#ed-img img')", timeout=8000); pg.click("[data-e=guardar]"); pg.wait_for_timeout(500)
        m = pg.evaluate("i=>DB.get('libros',i)", lid); ok(m["titulo"] == "Cazadores de estrellas" and m["autor"] == "Joanne Baker" and m["autorOrden"] == "Baker, Joanne" and m["editorial"] == "Taurus" and m["ed"]["p"].startswith("data:image"), f"se guarda todo ({m['titulo']}, {m['autor']}, {m['autorOrden']}, {m['anio']})")
        # por título: sin ISBN en el libro
        pg.evaluate("i=>{editarDatos(i)}", l2); pg.wait_for_selector("#ed-titulo"); pg.wait_for_timeout(500); pg.click("[data-e=ol]"); pg.wait_for_selector("[data-olk]")
        t = pg.eval_on_selector_all("[data-olk]", "l=>l.map(x=>x.innerText)"); ok(len(t) == 1 and "Gabriel García Márquez · 2007 · Alfaguara" in t[0], f"por título: la española y no la traducción francesa, con el autor en orden y sin puntuación de catálogo ({t})")
        pg.evaluate("()=>cerrarHoja(true)")
        # un ISBN que no está: por título
        VACIO[0] = True; pg.evaluate("i=>{editarDatos(i)}", lid); pg.wait_for_selector("#ed-titulo"); pg.wait_for_timeout(600); pg.click("[data-e=ol]"); pg.wait_for_selector("[data-olk]")
        ok("Ese ISBN no sale" in pg.inner_text("#ed-ole") and "Biblioteca Nacional" in pg.inner_text("#ed-olr"), "si el ISBN no está, busca por título y lo dice"); pg.evaluate("()=>cerrarHoja(true)")
        # por el servidor
        r = pg.evaluate("""async()=>{const v=[];NUBE.conf={url:'https://srv.ejemplo',token:'x'};const o=nubePide;window.fetch=(f=>async(u,x)=>String(u).includes('srv.ejemplo')?(v.push(String(u)),new Response(window.__m+'\\0'+window.__m)):f(u,x))(fetch);window.__m=`"""+marc(CAZ)+"""`;const l=await buscaBNE({isbns:['9788430628452']});const s=await buscaBNE({titulo:'El año (x)',autor:'Peña'});NUBE.conf=null;return [v,l.length,l[0].exacto]}""")
        ok(r[1] == 2 and r[2] and r[0][0].endswith("/bne?isbn=9788430628452") and "/bne?titulo=El%20a%C3%B1o&autor=Pe%C3%B1a" in r[0][1], f"con la sincronización conectada va por el servidor ({r[0]})")
        ok(pg.evaluate("()=>[autorNatural('Ana López, Juan Pérez'),autorNatural('García Márquez, Gabriel; Eco, Umberto'),autorNatural('Vega Ruiz, José María','Vega Ruiz, José María'),autorNatural('King, Jr.')]") == ["Ana López, Juan Pérez", "Gabriel García Márquez; Umberto Eco", "José María Vega Ruiz", "King, Jr."], "dos autores con coma no se confunden con uno al revés")
        ok(not errs, f"sin errores ({errs[:2]})"); c.close()
    b.close()
print("TODO BIEN" if not fallos else f"FALLOS: {len(fallos)}"); raise SystemExit(1 if fallos else 0)
