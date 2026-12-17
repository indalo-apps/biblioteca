# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.22: tus letras con varias caras (Regular, Italic, Bold, BoldItalic y VariableFont) y paso de las letras
# de un solo archivo de la 2.21 a familias.
#   python3 -m http.server 8123 &   (desde la carpeta de la app)
#   LETRAS=/ruta/a/carpeta-con-Literata AXE=/ruta/a/axe.min.js python3 tests/lector/v222.py
#   (la carpeta lleva Literata-Regular.ttf, Literata-Italic.ttf, Literata-Bold.ttf, Literata-BoldItalic.ttf
#    y Literata-VariableFont_opsz,wght.ttf, como vienen en el zip de Google Fonts)
import os, sys, tempfile, io, zipfile, struct, zlib
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
D = os.environ.get("LETRAS", "")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
if not (D and os.path.exists(os.path.join(D, "Literata-Regular.ttf"))):
    print("Falta LETRAS= (carpeta con los archivos de Literata)"); raise SystemExit(2)
F = lambda n: os.path.join(D, n)
src = open(os.path.join(os.path.dirname(__file__), "v221.py")).read()
exec(src[src.index("def png("):src.index("AXEJS =")])
AXEJS = "()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))"
CARAS = "()=>[...document.fonts].filter(f=>f.family.includes('BibL-literata')).map(f=>f.weight+'/'+f.style).sort()"

with tempfile.TemporaryDirectory() as d:
    r = os.path.join(d, "es.epub"); open(r, "wb").write(epub("Botánica", "es", "x", "Una frase con <em>cursiva</em> y <b>negrita</b>."))
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(bypass_csp=True, viewport={"width": 390, "height": 844})
        pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
        pg.goto(URL); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>verCmp(VERSION,'2.22')>=0"), "versión 2.22 o posterior")
        ok(pg.evaluate("()=>JSON.stringify([caraDe('Literata-BoldItalic.ttf'),caraDe('Literata_18pt-SemiBold.ttf'),caraDe('Literata-Italic-VariableFont_opsz,wght.ttf')])")
           == '[{"familia":"Literata","peso":"700","estilo":"italic"},{"familia":"Literata","peso":"600","estilo":"normal"},{"familia":"Literata","peso":"100 900","estilo":"italic"}]',
           "familia, grosor y estilo salen del nombre del archivo")

        print("  -- letra vieja de un solo archivo (2.21) --")
        pg.evaluate("""async b64=>{const bin=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
          await new Promise((ok,no)=>{const r=indexedDB.open('biblioteca-letras',1);r.onupgradeneeded=()=>r.result.createObjectStore('l',{keyPath:'id'});
            r.onsuccess=()=>{const t=r.result.transaction('l','readwrite');t.objectStore('l').put({id:'u-literata-regular',nombre:'Literata-Regular',blob:new Blob([bin]),fecha:1});t.oncomplete=()=>{r.result.close();ok()}}})
          PREF.lector.fuente='u-literata-regular';PREF.lector.fuenteN='Literata-Regular';PREF.lector.fuenteT=5;guardaPref()}""",
          __import__("base64").b64encode(open(F("Literata-Regular.ttf"), "rb").read()).decode())
        pg.reload(); pg.wait_for_timeout(1200); pg.evaluate("()=>LETRAS.listas")
        ok(pg.evaluate("()=>PREF.lector.fuente") == "u-literata" and pg.evaluate("()=>!!FUENTES['u-literata']&&!FUENTES['u-literata-regular']"), "la letra vieja pasa a «Literata» y sigue elegida")
        ok(pg.evaluate("()=>LETRAS.todas().then(l=>l.map(r=>r.id+':'+(r.caras||[]).length).join())") == "u-literata:1", "se guarda una sola vez, como familia con una cara")
        pg.evaluate("()=>letraFusiona({f:'u-literata-regular',n:'Literata-Regular',t:Date.now()})")
        ok(pg.evaluate("()=>PREF.lector.fuente") == "u-literata" and not pg.evaluate("()=>letraFalta()"), "si otro dispositivo manda el nombre viejo, se entiende")

        print("  -- añadir varios archivos a la vez --")
        pg.set_input_files("#f-libro", [r]); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length===1)", timeout=20000); pg.wait_for_timeout(300)
        pg.evaluate("()=>location.hash='#leer/'+LIBROS[0].id"); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(300)
        pg.evaluate("()=>{AA_ABRE.texto=true;abrirTexto()}"); pg.wait_for_timeout(200)
        with pg.expect_file_chooser() as fc: pg.click("[data-lnueva]")
        ok(fc.value.is_multiple(), "el selector deja elegir varios archivos")
        fc.value.set_files([F("Literata-Italic.ttf"), F("Literata-Bold.ttf"), F("Literata-BoldItalic.ttf"), F("Literata-Regular.ttf")]); pg.wait_for_timeout(1200)
        ok(pg.evaluate(CARAS) == ["400/italic", "400/normal", "700/italic", "700/normal"], f"cuatro caras registradas con su grosor y estilo {pg.evaluate(CARAS)}")
        ok(pg.evaluate("()=>LETRAS.todas().then(l=>l.length+':'+l[0].caras.length)") == "1:4", "se juntan en una sola letra (sin repetir la Regular)")
        ok("Regular · Negrita · Cursiva · Negrita cursiva" in pg.inner_text(".aa-lp"), f"Aa dice qué caras tiene ({pg.inner_text('.aa-lp')!r})")
        ok(pg.evaluate("""()=>document.fonts.check('italic 400 16px "BibL-literata"')&&document.fonts.check('bold 16px "BibL-literata"')"""), "el navegador tiene la cursiva y la negrita de verdad")
        if os.path.exists(AXE):
            pg.add_script_tag(path=AXE)
            for ap in ("claro", "oscuro"):
                pg.evaluate("a=>{PREF.tema=a;aplicaTema()}", ap); pg.wait_for_timeout(150)
                v = pg.evaluate(AXEJS); ok(not v, f"axe sin avisos en Aa con tus letras ({ap}) {v}")

        print("  -- la variable y otra familia --")
        with pg.expect_file_chooser() as fc: pg.click("[data-lnueva]")
        fc.value.set_files([F("Literata-VariableFont_opsz,wght.ttf")]); pg.wait_for_timeout(1000)
        ok("100 900/normal" in pg.evaluate(CARAS) and pg.evaluate("()=>LETRAS.todas().then(l=>l[0].caras.length)") == 5, "la VariableFont se añade con todos los grosores")
        ok("Todos los grosores" in pg.inner_text(".aa-lp"), "y Aa lo dice")
        pg.evaluate("()=>cerrarHoja(true)")
        pg.reload(); pg.wait_for_timeout(1200); pg.evaluate("()=>LETRAS.listas")
        ok(len(pg.evaluate(CARAS)) == 5 and pg.evaluate("()=>PREF.lector.fuente") == "u-literata", "al volver a abrir la app siguen las cinco caras")
        pg.evaluate("async()=>{const l=await DB.todos('libros');location.hash='#leer/'+l[0].id}"); pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(300)
        pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(200)
        pg.click("[data-lquita='u-literata']"); pg.wait_for_timeout(300)
        ok(pg.evaluate(CARAS) == [] and pg.evaluate("()=>PREF.lector.fuente") == "tema", "«Quitar» quita todas sus caras")
        b.close()

print("\n" + ("TODO BIEN" if not fallos else f"{len(fallos)} FALLOS:\n- " + "\n- ".join(fallos)))
raise SystemExit(1 if fallos else 0)
