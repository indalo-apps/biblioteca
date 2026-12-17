# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.6: barra de abajo del PDF como la de los EPUB, «Leer como texto» sin cabeceras repetidas y con lo buscado
# señalado, «Traducir» en la hoja del subrayado (EPUB y PDF), avisos largos dentro de la pantalla y «N de M».
#   python3 -m http.server 8123 &   y   python3 tests/pdf/v360.py
import os, json
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe)"); return
    pg.wait_for_timeout(400); pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
def espera(pg, f, ms=8000):
    try: pg.wait_for_function(f, timeout=ms)
    except Exception: pass
# PDF de 8 páginas con cabecera y pie repetidos, un título grande en la primera y texto corriente
HAZ = """async()=>{const L=await cargaPdfLib();const d=await L.PDFDocument.create();const f=await d.embedFont(L.StandardFonts.TimesRoman);
 for(let n=1;n<=8;n++){const p=d.addPage([420,595]);let y=560;
  p.drawText("El metodo de ver - Ana Prueba",{x:50,y,size:9,font:f});y-=30;
  if(n===1){p.drawText("Capitulo uno",{x:50,y,size:22,font:f});y-=34}
  for(let k=1;k<=8;k++){p.drawText("Frase "+k+" de la hoja "+n+(k===4?" con la palabra margen dentro.":" con texto corriente y normal."),{x:50,y,size:12,font:f});y-=16}
  p.drawText("Editorial Prueba "+n,{x:50,y:40,size:9,font:f})}
 const o=d.context.obj([]);return Array.from(await d.save())}"""
TRAD = {"responseData": {"translatedText": "Aprender a ver es desconfiar &quot;de todo&quot;"}, "responseStatus": 200}
with sync_playwright() as p:
    b = p.chromium.launch()
    for esq in ["light", "dark"]:
        print(f"-- {esq} --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True, color_scheme=esq)
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.route("https://api.mymemory.translated.net/**", lambda r: r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(TRAD)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        # aviso largo: dentro de la pantalla
        pg.evaluate("()=>toast('Toca el centro de la página para ver las opciones. Para subrayar, mantén el dedo sobre una palabra y arrastra.')"); pg.wait_for_timeout(400)
        r = pg.evaluate("()=>{const b=document.getElementById('toast').getBoundingClientRect();return [b.left,b.right,innerWidth]}")
        ok(r[0] >= 0 and r[1] <= r[2], f"un aviso largo no se sale de la pantalla {r}")
        # EPUB en inglés: «Traducir» en la hoja del subrayado
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); espera(pg, "()=>DB.todos('libros').then(l=>l.length===1)"); pg.wait_for_timeout(800)
        i = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
        pg.evaluate("id=>DB.get('libros',id).then(m=>{m.idioma='en';return DB.put('libros',m)})", i)
        pg.evaluate("id=>DB.put('marcas',{id:'mt',libro:id,cap:3,ini:5,fin:30,texto:'Learning to see is to distrust',color:'amarillo',nota:'',fecha:Date.now(),incluir:true})", i)
        pg.evaluate("id=>{location.hash='#leer/'+id}", i); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
        pg.evaluate("()=>irA(3,0)"); pg.wait_for_timeout(800)
        pg.evaluate("()=>document.getElementById('lector').classList.add('chrome')"); pg.wait_for_timeout(300)
        ci = pg.evaluate("()=>$('#lt-cap-i').textContent")
        ok(ci and not ci.startswith("Capítulo") and " de " in ci, f"arriba, «N de M» sin la palabra «Capítulo» ({ci})")
        pg.evaluate("()=>editarMarca((MARC.get(3)||[]).find(x=>x.id==='mt'))"); pg.wait_for_timeout(400)
        ok(pg.locator("#sheet [data-trad]").count() == 1 and pg.locator("#sheet a[href*='translate.google.com']").count() == 1, "en un libro en inglés, la hoja del subrayado trae «Traducir» y el Traductor de Google")
        pg.click("#sheet [data-trad]"); pg.wait_for_timeout(600)
        t = pg.evaluate("()=>($('#sheet .trad-t')||{}).textContent||''")
        ok(t == 'Aprender a ver es desconfiar "de todo"', f"la traducción sale debajo, sin entidades HTML ({t!r})")
        axe(pg, "#sheet", f"la hoja con la traducción ({esq})")
        pg.click("#sheet [data-trad-nota]"); pg.wait_for_timeout(900)
        n = pg.evaluate("()=>DB.marcasDe(LIBRO_ID||L.id).then(l=>(l.find(x=>x.id==='mt')||{}).nota)") if pg.evaluate("()=>typeof LIBRO_ID!=='undefined'") else pg.evaluate("()=>DB.marcasDe(L.id).then(l=>(l.find(x=>x.id==='mt')||{}).nota)")
        ok(n and n.startswith("Traducción: Aprender a ver"), f"«Añadir a la nota» la guarda en la nota ({n!r})")
        pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
        pg.evaluate("id=>DB.get('libros',id).then(m=>{m.idioma='es';return DB.put('libros',m)})", i)
        pg.evaluate("()=>{L.idioma='es';editarMarca((MARC.get(3)||[]).find(x=>x.id==='mt'))}"); pg.wait_for_timeout(400)
        ok(pg.locator("#sheet [data-trad]").count() == 0, "en un libro en castellano no sale «Traducir»")
        pg.evaluate("()=>cerrarHoja(true)"); pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800)
        # PDF con cabeceras y pies
        hecho = pg.evaluate(HAZ)
        pg.set_input_files("#f-libro", files=[{"name": "cabeceras.pdf", "mimeType": "application/pdf", "buffer": bytes(hecho)}])
        espera(pg, "()=>DB.todos('libros').then(l=>l.some(x=>x.tipo==='pdf'))"); pg.wait_for_timeout(600)
        pid = pg.evaluate("()=>DB.todos('libros').then(l=>l.find(x=>x.tipo==='pdf').id)")
        pg.evaluate("id=>DB.put('marcas',{id:'mp',libro:id,cap:2,ini:0,fin:10,texto:'El metodo',color:'azul',nota:'',fecha:Date.now(),incluir:true})", pid)
        pg.evaluate("id=>{location.hash='#pdf/'+id}", pid); espera(pg, "()=>VP.doc&&$('#vp-segs').children.length>0"); pg.wait_for_timeout(1500)
        ofr = pg.evaluate("()=>!!store.get('bib.pdf-oferta-texto',0)")
        ok(ofr, "en el iPhone en vertical, se ofrece leer el PDF como texto (una vez)")
        pg.evaluate("()=>$('#visor-pdf').classList.add('chrome')"); pg.wait_for_timeout(300)
        r = pg.evaluate("()=>({n:$('#vp-cap-n').textContent,q:$('#vp-cap-q').textContent,t:$('#vp-t').textContent,segs:$('#vp-segs').children.length,mapa:$('#vp-mapa').hidden?0:$('#vp-mapa').children.length,flechas:document.querySelectorAll('#vp-bot [data-v=ant],#vp-bot [data-v=sig]').length})")
        ok(r["segs"] >= 1 and r["n"] and "Pág. 1 de 8" in r["t"] and "%" in r["t"] and r["q"].startswith("Quedan"), f"la barra del PDF: nombre, trozos, lo que queda y la página ({r})")
        ok(r["mapa"] == 1, "una rayita de color por el subrayado del PDF")
        pg.evaluate("()=>{const r=$('#vp-r');r.value=5;r.dispatchEvent(new Event('input',{bubbles:true}))}"); pg.wait_for_timeout(200)
        g = pg.evaluate("()=>[$('#vp-globo').hidden,$('#vp-globo').textContent]")
        ok(not g[0] and "pág. 5" in g[1], f"al arrastrar, el globo dice la página ({g[1]})")
        pg.evaluate("()=>{const r=$('#vp-r');r.dispatchEvent(new Event('change',{bubbles:true}))}"); pg.wait_for_timeout(900)
        ok(pg.evaluate("()=>$('#vp-globo').hidden&&VP.pag===4"), "al soltar, va a la página y se quita el globo")
        axe(pg, "#vp-bot", f"la barra del PDF ({esq})")
        # Leer como texto
        pg.evaluate("()=>{const p=vpPref();p.texto=true;vpGuardaPref(p);vpRepinta()}")
        espera(pg, "()=>VP.vista==='texto'&&VP.els.get(4)&&VP.els.get(4).dataset.ok"); pg.wait_for_timeout(600)
        tx = pg.evaluate("()=>VP.els.get(4).querySelector('.vt-c').innerText")
        ok("Ana Prueba" not in tx and "Editorial" not in tx and "Frase 1 de la hoja 5" in tx and "Frase 8 de la hoja 5" in tx, f"sin la cabecera ni el pie repetidos, con todo el texto ({tx[:80]!r})")
        pg.evaluate("()=>vtPon(0)"); pg.wait_for_timeout(400)
        t0 = pg.evaluate("()=>VP.els.get(0).querySelector('.vt-c').innerText")
        ok("Capitulo uno" in t0, "el título grande de la primera página sí sale")
        pg.evaluate("()=>vpHojaBuscar()"); pg.fill("#vp-q", "margen"); pg.click("[data-vb=ir]"); pg.wait_for_timeout(1500)
        nb = pg.evaluate("()=>VP.els.get(4).querySelectorAll('.vt-bu').length")
        ok(nb >= 1, f"lo buscado sale señalado en el texto ({nb})")
        pg.evaluate("()=>cerrarHoja(true)")
        axe(pg, "#vp-z", f"el texto con lo buscado ({esq})")
        ok(not errores, f"sin errores {errores[:2]}")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
raise SystemExit(1 if fallos else 0)
