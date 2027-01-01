# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.21: vocabulario (Castellano e Inglés, repaso, exportar, fusión), pantalla encendida, más oscuro, hora,
# ampliar imágenes, aviso de otro dispositivo, tu propia letra y abrir directamente el último libro.
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   AXE=/ruta/a/axe.min.js FUENTE=/ruta/a/letra.ttf python3 tests/biblioteca/v220.py
import os, io, zipfile, tempfile, struct, zlib, json, base64
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
FUENTE = os.environ.get("FUENTE", "")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)

def png(w=240, h=140):
    fila = b"\x00" + bytes([30, 120, 200] * w)
    raw = fila * h
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xffffffff)
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw)) + ch(b"IEND", b"")

def epub(titulo, idioma, palabra, frase):
    z = io.BytesIO(); f = zipfile.ZipFile(z, "w")
    f.writestr("mimetype", "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    f.writestr("META-INF/container.xml", '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/c.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
    f.writestr("OEBPS/c.opf", f'''<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="2.0" unique-identifier="i">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="i">{titulo}</dc:identifier><dc:title>{titulo}</dc:title><dc:creator>Ana Pruebas</dc:creator><dc:language>{idioma}</dc:language></metadata>
<manifest><item id="c1" href="c1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="c2.xhtml" media-type="application/xhtml+xml"/><item id="im" href="mapa.png" media-type="image/png"/></manifest><spine><itemref idref="c1"/><itemref idref="c2"/></spine></package>''')
    f.writestr("OEBPS/mapa.png", png())
    relleno = "Texto de relleno para tener varias páginas. " * 40
    f.writestr("OEBPS/c1.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>c</title></head><body><h1>Uno</h1><p>{frase}</p><p><img src="mapa.png" alt="Mapa de prueba"/></p><p>{relleno}</p></body></html>')
    f.writestr("OEBPS/c2.xhtml", f'<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>c</title></head><body><h1>Dos</h1><p>{relleno * 3}</p></body></html>')
    f.close(); return z.getvalue()

AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"
# Wake Lock de mentira: cuenta las peticiones y las sueltas
WAKE = """(()=>{window.__wl={pide:0,suelta:0,activo:false};
  Object.defineProperty(navigator,'wakeLock',{configurable:true,value:{request:async()=>{__wl.pide++;__wl.activo=true;const l=new EventTarget();
    l.release=async()=>{if(__wl.activo){__wl.suelta++;__wl.activo=false}l.dispatchEvent(new Event('release'))};return l}}});})()"""
DICC = json.dumps([{"word": "serendipity", "meanings": [{"partOfSpeech": "noun", "definitions": [{"definition": "An unsought, unintended, and/or unexpected discovery."}]}]}])

with tempfile.TemporaryDirectory() as d:
    r_es = os.path.join(d, "es.epub"); open(r_es, "wb").write(epub("Botánica", "es", "zarzaparrilla", "La zarzaparrilla crece junto al río. Otra frase cualquiera."))
    r_en = os.path.join(d, "en.epub"); open(r_en, "wb").write(epub("Luck", "en", "serendipity", "It was pure serendipity that day. Another sentence here."))
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}, has_touch=False); ctx.add_init_script(WAKE)
        ctx.route("https://api.dictionaryapi.dev/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=DICC))
        ctx.route("https://dle.rae.es/**", lambda r: r.fulfill(status=200, body="rae"))
        ctx.route("https://en.wiktionary.org/**", lambda r: r.fulfill(status=200, body="wikt"))
        pg = ctx.new_page()
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>verCmp(VERSION,'2.21')>=0"), "versión 2.21 o posterior")
        pg.set_input_files("#f-libro", [r_es, r_en]); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===2)", timeout=30000); pg.wait_for_timeout(500); pg.evaluate("()=>cerrarHoja(true)")   # 3.27: el resumen de varios libros
        ids = pg.evaluate("()=>Object.fromEntries(LIBROS.map(m=>[m.titulo,m.id]))")

        print("  -- al leer: pantalla encendida, más oscuro, hora --")
        pg.evaluate("id=>location.hash='#leer/'+id", ids["Botánica"]); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>__wl.pide>=1&&__wl.activo"), "al abrir el libro se pide que la pantalla no se apague")
        pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(200)
        pg.click("details[data-sec=pantalla] summary"); pg.wait_for_timeout(150)
        pg.fill("#aa-aten", "40"); pg.dispatch_event("#aa-aten", "input"); pg.wait_for_timeout(100)
        ok(pg.evaluate("()=>!document.querySelector('#lt-atenua').hidden&&getComputedStyle(document.querySelector('#lt-atenua')).backgroundColor.includes('0.4')"), "«Más oscuro» pone la capa encima del libro")
        ok(pg.evaluate("()=>getComputedStyle(document.querySelector('#lt-atenua')).pointerEvents==='none'"), "la capa no tapa los toques")
        pg.check("#aa-cal"); pg.check("#aa-hora"); pg.wait_for_timeout(100)
        ok(pg.evaluate("()=>document.querySelector('#lt-atenua').classList.contains('calido')"), "tono cálido")
        ok(pg.evaluate("()=>/^\\d\\d:\\d\\d$/.test(document.querySelector('#lt-hora').textContent)&&!document.querySelector('#lt-hora').hidden"), "se ve la hora")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE)
            for ap in ("claro", "oscuro"):
                pg.evaluate("a=>{PREF.tema=a;aplicaTema()}", ap); pg.wait_for_timeout(150)
                v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Aa › Pantalla ({ap}) {v}")
            pg.evaluate("()=>{PREF.tema='auto';aplicaTema()}")
        pg.uncheck("#aa-desp"); pg.wait_for_timeout(100)
        ok(pg.evaluate("()=>!__wl.activo"), "quitar «pantalla encendida» la suelta")
        pg.check("#aa-desp"); pg.fill("#aa-aten", "0"); pg.dispatch_event("#aa-aten", "input"); pg.uncheck("#aa-cal")
        pg.evaluate("()=>cerrarHoja(true)")
        ok(pg.evaluate("()=>document.querySelector('#lt-atenua').hidden"), "a 0 y sin tono cálido, sin capa")
        pg.evaluate("()=>document.querySelector('#lector').classList.add('chrome')"); pg.wait_for_timeout(350)
        ok(pg.evaluate("()=>getComputedStyle(document.querySelector('#lt-hora')).opacity==='0'"), "la hora se esconde con las barras a la vista")
        pg.evaluate("()=>document.querySelector('#lector').classList.remove('chrome')")

        print("  -- ampliar imágenes --")
        bx = pg.evaluate("()=>{const r=document.querySelector('#lt-cols img').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]}")
        pg.mouse.click(195, bx[1]); pg.wait_for_timeout(250)
        ok(pg.evaluate("()=>!document.querySelector('#zoom').hidden&&document.querySelector('#zoom img').src.startsWith('blob:')"), "tocar la imagen en el centro la abre en grande")
        ok(pg.evaluate("()=>document.activeElement.closest('#zoom')!==null"), "el foco va a la imagen ampliada (botón ✕)")
        pg.mouse.move(195, 420); pg.mouse.wheel(0, -300); pg.wait_for_timeout(100)
        ok(pg.evaluate("()=>ZM.s>1"), "la rueda (o dos dedos) amplía")
        if os.path.exists(AXE):
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos con la imagen ampliada {v}")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        ok(pg.evaluate("()=>document.querySelector('#zoom').hidden"), "Escape la cierra")
        ok(pg.evaluate("()=>!document.querySelector('#lector').hidden"), "y el libro sigue abierto")
        pag0 = pg.evaluate("()=>lector.pag")
        ok(pag0 == pg.evaluate("()=>lector.pag"), "abrir la imagen no pasa la página")

        print("  -- vocabulario: guardar desde el lector --")
        pg.evaluate("""async()=>{const i=lector.T.texto().indexOf('zarzaparrilla');await aplicarMarca(lector.cap,i,i+13,'amarillo',{silencio:true})}""")
        m = pg.evaluate("()=>(MARC.get(lector.cap)||[]).find(x=>x.texto==='zarzaparrilla')")
        ok(m is not None, "subrayado de una palabra")
        pg.evaluate("m=>editarMarca(m)", m); pg.wait_for_timeout(200)
        ok("Vocabulario" in pg.inner_text("#sheet"), "la hoja dice que la palabra se guarda en Vocabulario")
        pg.evaluate("()=>document.addEventListener('click',e=>{if(e.target.closest('.dic a'))e.preventDefault()},true)")
        pg.click(".dic a[data-w]"); pg.wait_for_timeout(200)
        V = pg.evaluate("()=>vocTodas()")
        ok(len(V) == 1 and V[0]["w"] == "zarzaparrilla" and V[0]["lista"] == "es", "tocar «en el diccionario» guarda la palabra en Castellano")
        ok(V and V[0]["frase"] == "La zarzaparrilla crece junto al río.", f"con la frase del libro donde sale («{V[0]['frase'] if V else ''}»)")
        pg.click(".dic a[data-w]"); pg.wait_for_timeout(150)
        ok(len(pg.evaluate("()=>vocTodas()")) == 1 and "ya está" in pg.inner_text("#toast"), "no se repite si ya está")
        pg.evaluate("()=>cerrarHoja(true)")

        print("  -- aviso de otro dispositivo --")
        pg.evaluate("()=>{lector.irACap(0,{off:0})}"); pg.wait_for_timeout(300)
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>!__wl.activo"), "al cerrar el libro se suelta la pantalla")
        meta = pg.evaluate("id=>DB.get('libros',id)", ids["Botánica"])
        ok(meta.get("posD") == pg.evaluate("()=>DISP_ID"), "la posición guarda de qué dispositivo es")
        j = pg.evaluate("()=>datosCopia()")
        for l in j["libros"]:
            if l["id"] == ids["Botánica"]: l.update(pos={"cap": 1, "off": 900}, prog=70, ultimo=meta["ultimo"] + 60000, posD="otro-ipad", posN="iPad")
        pg.evaluate("j=>fusionarDatos(j)", j); pg.wait_for_timeout(200)
        meta = pg.evaluate("id=>DB.get('libros',id)", ids["Botánica"])
        ok(meta.get("posAqui") and meta["posAqui"]["pos"]["cap"] == 0 and meta["pos"]["cap"] == 1, "la fusión guarda aparte la página de aquí")
        pg.evaluate("id=>location.hash='#leer/'+id", ids["Botánica"]); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>lector.cap") == 0, "el libro se abre donde ibas aquí, sin saltar")
        t = pg.inner_text("#lt-otro") if pg.is_visible("#lt-otro") else ""
        ok("en el iPad" in t and "¿Quieres ir?" in t, f"aviso «Ibas por… en el iPad» ({t!r})")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE); v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos con el aviso a la vista {v}")
        pg.click("#lt-otro [data-a=otro-ir]"); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>lector.cap") == 1 and pg.is_visible("#lt-volver"), "«Ir» lleva a esa página y deja «Volver a donde estaba»")
        ok(not pg.is_visible("#lt-otro"), "el aviso se va")
        # en vivo: llega otra posición mientras se lee
        j = pg.evaluate("()=>datosCopia()")
        for l in j["libros"]:
            if l["id"] == ids["Botánica"]: l.update(pos={"cap": 0, "off": 0}, prog=1, ultimo=pg.evaluate("()=>Date.now()") + 90000, posD="otro-mac", posN="Mac")
        pg.evaluate("j=>fusionarDatos(j)", j); pg.wait_for_timeout(200)
        t = pg.inner_text("#lt-otro") if pg.is_visible("#lt-otro") else ""
        ok(("el Mac" in t or "otro Mac" in t) and "más atrás" in t, f"con el libro abierto también avisa ({t!r})")
        pg.click("#lt-otro [data-a=otro-no]"); pg.wait_for_timeout(150)
        ok(pg.evaluate("()=>lector.cap") == 1 and not pg.is_visible("#lt-otro"), "«Quedarme» no se mueve")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(400)

        print("  -- vocabulario en inglés y Notas › Vocabulario --")
        pg.evaluate("id=>location.hash='#leer/'+id", ids["Luck"]); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(300)
        pg.evaluate("""async()=>{const i=lector.T.texto().indexOf('serendipity');await aplicarMarca(lector.cap,i,i+11,'amarillo',{silencio:true});
          vocAnadir('serendipity',(MARC.get(lector.cap)||[]).find(x=>x.texto==='serendipity'))}"""); pg.wait_for_timeout(500)
        v = pg.evaluate("()=>vocTodas().find(x=>x.w==='serendipity')")
        ok(v and v["lista"] == "en", "libro en inglés: va a la lista Inglés")
        ok(v and "unexpected discovery" in v.get("auto", ""), "trae la definición en inglés del diccionario")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{NG.pest='res';irVista('notas')}"); pg.wait_for_timeout(300)
        pg.click("[data-ngpest=voc]"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>NG.pest") == "voc" and "zarzaparrilla" in pg.inner_text("#estante"), "Notas › Vocabulario › Castellano muestra la palabra")
        ok("crece junto al río" in pg.inner_text("#estante"), "con su frase")
        pg.click("[data-vocl=en]"); pg.wait_for_timeout(150)
        ok("serendipity" in pg.inner_text("#estante") and "zarzaparrilla" not in pg.inner_text("#estante"), "pestaña Inglés")
        pg.click("[data-vocm]"); pg.wait_for_timeout(150)
        pg.fill("[data-voct]", "serendipia"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>vocTodas().find(x=>x.w==='serendipity').tra") == "serendipia", "se escribe la traducción")
        ok(pg.evaluate("()=>!!document.querySelector('a[href*=\"wordreference.com\"]')"), "enlace a WordReference")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE)
            for ap in ("claro", "oscuro"):
                pg.evaluate("a=>{PREF.tema=a;aplicaTema()}", ap); pg.wait_for_timeout(150)
                v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Notas › Vocabulario ({ap}) {v}")
            pg.evaluate("()=>{PREF.tema='auto';aplicaTema()}")
        pg.click("[data-vocmov]"); pg.wait_for_timeout(150)
        ok(pg.evaluate("()=>vocTodas().find(x=>x.w==='serendipity').lista") == "es", "se puede pasar a la otra lista")
        pg.evaluate("()=>vocCambia(vocId('serendipity'),v=>{v.lista='en'})")

        print("  -- repaso --")
        pg.click("[data-vocl=es]"); pg.wait_for_timeout(100)
        pg.evaluate("()=>vocCambia(vocId('zarzaparrilla'),v=>{v.def='planta trepadora'})")
        pg.click("[data-vocrep]"); pg.wait_for_timeout(250)
        ok("zarzaparrilla" in pg.inner_text("#rep") and "planta trepadora" not in pg.inner_text("#rep"), "la tarjeta enseña la palabra sin la respuesta")
        pg.click("[data-rep=ver]"); pg.wait_for_timeout(100)
        ok("planta trepadora" in pg.inner_text("#rep"), "«Ver la respuesta»")
        if os.path.exists(AXE):
            v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en el repaso {v}")
        pg.click("[data-rep=si]"); pg.wait_for_timeout(150)
        z = pg.evaluate("()=>vocTodas().find(x=>x.w==='zarzaparrilla')")
        ok(z["caja"] == 1 and z["prox"] > pg.evaluate("()=>Date.now()"), "«La sabía» la deja para dentro de unos días")
        ok("Repaso terminado" in pg.inner_text("#rep"), "fin del repaso")
        pg.evaluate("()=>cerrarHoja(true)")

        print("  -- exportar --")
        pg.evaluate("()=>{window.__ent=[];entregar=async(b,n)=>{__ent.push([n,b.type==='text/markdown'||b.type==='text/plain'?await b.text():await (async()=>{const z=await JSZip.loadAsync(b);return z.file('word/document.xml').async('string')})()]);return true}}")
        for f in ("md", "anki", "docx"): pg.evaluate("f=>vocExportar(f)", f); pg.wait_for_timeout(250)
        E = pg.evaluate("()=>__ent")
        ok(len(E) == 3, "tres archivos")
        ok(E and E[0][0].endswith(".md") and "## zarzaparrilla" in E[0][1] and "planta trepadora" in E[0][1], "Markdown con palabra, frase y definición")
        ok(len(E) > 1 and "#separator:tab" in E[1][1] and "zarzaparrilla" in E[1][1] and "\tplanta trepadora" in E[1][1], "Anki: separado por tabuladores")
        ok(len(E) > 2 and E[2][0].endswith(".docx") and "zarzaparrilla" in E[2][1] and "Definición: " in E[2][1], "Word con la palabra y «Definición:»")

        print("  -- fusión del vocabulario --")
        ahora = pg.evaluate("()=>Date.now()")
        z = pg.evaluate("()=>vocTodas().find(x=>x.w==='zarzaparrilla')")
        z2 = dict(z, def_="", mod=ahora + 5000); z2["def"] = "otra definición"
        nueva = dict(z, id="v:alcazar", w="alcázar", mod=ahora, frase="El alcázar.")
        pg.evaluate("([a,b])=>fusionarDatos({app:'biblioteca',libros:[],marcas:[],vocab:[a,b],vocabBorr:{}})", [z2, nueva]); pg.wait_for_timeout(150)
        V = {x["w"]: x for x in pg.evaluate("()=>vocTodas()")}
        ok(V["zarzaparrilla"]["def"] == "otra definición" and "alcázar" in V, "gana el cambio más reciente y entran las palabras nuevas")
        pg.evaluate("t=>fusionarDatos({app:'biblioteca',libros:[],marcas:[],vocab:[],vocabBorr:{'v:alcazar':t}})", ahora + 9000); pg.wait_for_timeout(150)
        ok(not any(x["w"] == "alcázar" for x in pg.evaluate("()=>vocTodas()")), "un borrado posterior la borra aquí")
        c = pg.evaluate("()=>datosCopia()")
        ok(len(c.get("vocab", [])) == 2 and "v:alcazar" in c.get("vocabBorr", {}), "el vocabulario va en la copia y en la sincronización")

        print("  -- tu propia letra --")
        if FUENTE and os.path.exists(FUENTE):
            pg.evaluate("id=>location.hash='#leer/'+id", ids["Botánica"]); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(300)
            pg.evaluate("()=>{AA_ABRE.texto=true;abrirTexto()}"); pg.wait_for_timeout(200)
            with pg.expect_file_chooser() as fc: pg.click("[data-lnueva]")
            fc.value.set_files(FUENTE); pg.wait_for_timeout(800)
            f = pg.evaluate("()=>PREF.lector.fuente")
            ok(f.startswith("u-") and pg.evaluate("f=>!!FUENTES[f]", f), f"la letra se añade y se elige ({f})")
            ok("BibL-" in pg.evaluate("()=>document.querySelector('#lt-cols').style.getPropertyValue('--lf')"), "el libro se ve con tu letra")
            ok(pg.evaluate("()=>letraParaCopia().f") == f, "la letra elegida viaja en la copia")
            ok(pg.evaluate("f=>!!document.querySelector(`[data-f=\"${f}\"]`)&&!!document.querySelector('[data-lquita]')", f), "sale en Aa con «Quitar»")
            pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(300)
            pg.reload(); pg.wait_for_timeout(1200)
            ok(pg.evaluate("f=>LETRAS.listas.then(()=>!!FUENTES[f])", f), "al volver a abrir la app la letra sigue (guardada en el dispositivo)")
            pg.evaluate("()=>letraFusiona({f:'u-otra-letra',n:'Otra Letra',t:Date.now()+1e6})")
            ok(pg.evaluate("()=>letraFalta()"), "si llega una letra que aquí no está, se sabe")
            pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(150)
            ok("no está en este dispositivo" in pg.inner_text("#sheet"), "Aa lo dice y ofrece elegir el archivo")
            with pg.expect_file_chooser() as fc: pg.click("[data-lfalta]")
            fc.value.set_files(FUENTE); pg.wait_for_timeout(800)
            ok(pg.evaluate("()=>!letraFalta()&&PREF.lector.fuente==='u-otra-letra'&&!!FUENTES['u-otra-letra']"), "al elegir el archivo, queda como la letra que faltaba")
            pg.evaluate("()=>cerrarHoja(true)")
        else:
            print("  (sin FUENTE: no se prueba la letra propia)")

        print("  -- abrir directamente el último libro --")
        pg.evaluate("()=>{location.hash='';}"); pg.wait_for_timeout(300)
        pg.evaluate("()=>abrirAjustes()"); pg.wait_for_timeout(200); pg.evaluate("()=>document.querySelectorAll('#sheet details.aj-d').forEach(d=>d.open=true)")
        pg.click("[data-alabrir=libro]"); pg.wait_for_timeout(100)
        ok(pg.evaluate("()=>PREF.alAbrir") == "libro", "Ajustes › Al abrir la app › Ir al último libro")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE); v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Ajustes {v}")
        pg.evaluate("()=>cerrarHoja(true)")
        ult = pg.evaluate("()=>DB.todos('libros').then(l=>l.sort((a,b)=>b.ultimo-a.ultimo)[0].id)")
        pg.goto(URL); pg.wait_for_timeout(1500)
        pg.evaluate("async()=>{for(let i=0;i<60&&!(lector&&lector.tok&&!document.querySelector('#lector').hidden);i++)await new Promise(r=>setTimeout(r,250))}")
        ok(pg.evaluate("()=>L&&L.id") == ult, "al abrir la app entra en el último libro")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(300)
        ok(pg.is_visible("#biblio"), "y se vuelve a la biblioteca como siempre")
        pg.evaluate("()=>{PREF.alAbrir='biblioteca';guardaPref()}")
        pg.goto(URL); pg.wait_for_timeout(900)
        ok(pg.is_visible("#biblio") and not pg.evaluate("()=>location.hash"), "con «Ver la biblioteca», como antes")
        b.close()

print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS:\n- " + "\n- ".join(fallos)))
raise SystemExit(1 if fallos else 0)
