# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.3: los PDF en el iPhone. Recortar los márgenes blancos, pellizcar para ampliar, «Leer como texto»
# (párrafos, guion de fin de línea, número de página, subrayar y los mismos subrayados que en la página) y
# «PDF con tus subrayados» (anotaciones de verdad, con la nota).
#   python3 -m http.server 8123 &   y   python3 tests/pdf/v330.py
import os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
PDF = "tests/datos/prueba.pdf"
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.wait_for_timeout(450)
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.length+' '+v.nodes.slice(0,2).map(n=>n.target.join(' ')+' '+(n.any[0]||{}).message).join(' | ')))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
def espera(pg, js, t=30, arg=None):
    fin = time.time() + t
    while time.time() < fin:
        if pg.evaluate(js, arg): return True
        pg.wait_for_timeout(200)
    raise TimeoutError("espera: " + js)
def abre(pg, pid):
    pg.evaluate(f"()=>{{location.hash='#pdf/{pid}'}}")
    espera(pg, "()=>VP.doc&&document.querySelector('#vp-hoja canvas, #vp-hoja .vp-tx[data-ok]')")
    pg.wait_for_timeout(400)
def cierra(pg):
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500)
def chrome(pg, si=True):
    pg.evaluate(f"()=>document.querySelector('#visor-pdf').classList.{'add' if si else 'remove'}('chrome')")
def linea(pg, i, n):
    """coordenadas en pantalla de la línea n de la página i, con los márgenes recortados (--ox, --oy)"""
    return pg.evaluate("""async([i,n])=>{const r=await vpGeo(i);const g=r.geo[n],el=VP.els.get(i),c=el.getBoundingClientRect();
      const ox=parseFloat(el.style.getPropertyValue('--ox'))||0,oy=parseFloat(el.style.getPropertyValue('--oy'))||0;
      return {x0:c.left-ox+g.x0+1,x1:c.left-ox+g.x1-1,y:c.top-oy+(g.y0+g.y1)/2,t:r.t.slice(g.ini,g.fin)}}""", [i, n])
def arrastra(pg, a, b, y, y2=None, esperaAntes=0):
    y2 = y if y2 is None else y2
    pg.mouse.move(a, y); pg.mouse.down()
    if esperaAntes: pg.wait_for_timeout(esperaAntes)
    pg.mouse.move((a + b) / 2, (y + y2) / 2, steps=4); pg.mouse.move(b, y2, steps=4); pg.mouse.up(); pg.wait_for_timeout(700)
def palabra(pg, i, w, k=0, mueve=True):
    """centro en pantalla de la palabra w (la k-ésima) de la página i en «Leer como texto» (mueve=True: antes la pone en el centro)"""
    r = pg.evaluate("""([i,w,k,m])=>{const l=[...VP.els.get(i).querySelectorAll('.vt-c [data-o]')].filter(s=>s.textContent===w);const s=l[k];if(!s)return null;
      if(m)s.scrollIntoView({block:'center'});const c=s.getClientRects()[0];return {x:c.left+c.width/2,y:c.top+c.height/2,o:+s.dataset.o}}""", [i, w, k, mueve])
    if mueve:   # al ponerla en el centro se dibujan las páginas de alrededor y lo de arriba puede crecer: se mide otra vez
        pg.wait_for_timeout(400); r = palabra(pg, i, w, k, False)
    return r
marcas = "()=>DB.todos('marcas').then(l=>l.sort((a,b)=>a.cap-b.cap||a.ini-b.ini))"

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True, accept_downloads=True)
    pg = ctx.new_page()
    errores = []
    pg.on("pageerror", lambda e: errores.append(str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", PDF); espera(pg, "()=>DB.todos('libros').then(l=>l.some(x=>x.tipo==='pdf'))"); pg.wait_for_timeout(500)
    pid = pg.evaluate("()=>LIBROS.find(x=>x.tipo==='pdf').id")
    abre(pg, pid)

    print("  -- recortar los márgenes blancos --")
    espera(pg, "p=>p in store.get('bib.pdf-recorte',{})", 30, pid)
    rec = pg.evaluate("p=>store.get('bib.pdf-recorte',{})[p]", pid)
    ok(rec and rec["x0"] > .04 and rec["x1"] < .97 and rec["y0"] > .04, f"se miran los márgenes del PDF y se guarda el recorte ({rec})")
    pg.wait_for_timeout(800)
    con = pg.evaluate("()=>{const el=VP.els.get(VP.pag);return {w:parseFloat(el.style.width),ox:parseFloat(el.style.getPropertyValue('--ox'))||0,cw:el.querySelector('canvas').width}}")
    ok(con["ox"] > 5, f"la página se dibuja sin el blanco de la izquierda ({con['ox']:.0f} px fuera)")
    chrome(pg, True); pg.click("#visor-pdf [data-v=ver]"); pg.wait_for_timeout(400)
    ok(pg.is_checked("#vp-rec"), "en Aa, «Recortar los márgenes blancos» viene puesto")
    pg.uncheck("#vp-rec"); pg.wait_for_timeout(900)
    sin = pg.evaluate("()=>{const el=VP.els.get(VP.pag);return {w:parseFloat(el.style.width),h:parseFloat(el.style.height),ox:parseFloat(el.style.getPropertyValue('--ox'))||0}}")
    ok(sin["ox"] == 0, "al quitarlo se ve la página entera")
    k0 = pg.evaluate("()=>vpEscala(VP.tam.get(0))")
    pg.check("#vp-rec"); pg.wait_for_timeout(900)
    k1 = pg.evaluate("()=>vpEscala(VP.tam.get(0))")
    ok(k1 > k0 * 1.1, f"con el recorte la letra se ve más grande (escala {k0:.2f} → {k1:.2f})")
    axe(pg, "#sheet", "Aa del PDF")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)

    print("  -- subrayar con los márgenes recortados --")
    pg.evaluate("async()=>{await vpIr(2)}"); pg.wait_for_timeout(600)
    chrome(pg, True); pg.click("#visor-pdf [data-v=subrayar]"); pg.wait_for_timeout(500)
    l = linea(pg, 2, 3)
    arrastra(pg, l["x0"], l["x1"], l["y"])
    ms = pg.evaluate(marcas)
    ok(len(ms) == 1 and ms[0]["cap"] == 2 and "Texto corriente" in ms[0]["texto"], f"se subraya la línea que está bajo el dedo ({ms[0]['texto'] if ms else '—'!r} / {l['t']!r})")
    pg.click("#vp-colores [data-v=listo]"); pg.wait_for_timeout(500)
    chrome(pg, False); l = linea(pg, 2, 3)
    pg.mouse.click((l["x0"] + l["x1"]) / 2, l["y"]); pg.wait_for_timeout(500)
    ok(pg.is_visible("#sheet") and "subrayado" in pg.inner_text("#sheet").lower(), "tocar el subrayado abre su hoja (también con el recorte)")   # 3.21.1: el título va en mayúsculas desde la 3.19
    pg.evaluate("()=>document.querySelector('#sheet details.hs-nota').open=true"); pg.fill("#vp-nota", "Nota de prueba con ñ"); pg.evaluate("()=>cerrarHoja()"); pg.wait_for_timeout(600)

    print("  -- recorte en continuo --")
    pg.evaluate("()=>{const p=vpPref();p.cont=true;vpGuardaPref(p);vpRepinta()}"); pg.wait_for_timeout(1500)
    r = pg.evaluate("()=>{const el=VP.els.get(VP.pag);return [VP.vista,!!el.querySelector('canvas'),parseFloat(el.style.getPropertyValue('--ox'))||0,document.querySelectorAll('#vp-hoja .vp-pg').length]}")
    ok(r[0] == "cont" and r[1] and r[2] > 5 and r[3] == 30, f"en desplazamiento continuo también se recortan los márgenes ({r})")
    chrome(pg, False); l = linea(pg, pg.evaluate("()=>VP.pag"), 5)
    pg.mouse.click((l["x0"] + l["x1"]) / 2, l["y"]); pg.wait_for_timeout(300)
    ok(pg.is_hidden("#sheet"), "tocar una línea sin subrayar no abre nada")
    pg.evaluate("()=>{const p=vpPref();p.cont=false;vpGuardaPref(p);vpRepinta()}"); pg.wait_for_timeout(1000)
    pg.evaluate("()=>cerrarHoja()")

    print("  -- pellizcar --")
    cdp = ctx.new_cdp_session(pg)
    z0 = pg.evaluate("()=>vpPref().zoom")
    n0 = len(pg.evaluate(marcas))
    def pellizco(a, b, a2, b2, y=420):
        cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": a, "y": y, "id": 1}, {"x": b, "y": y, "id": 2}]})
        for k in range(1, 7):
            f = k / 6
            cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": a + (a2 - a) * f, "y": y, "id": 1}, {"x": b + (b2 - b) * f, "y": y, "id": 2}]})
            pg.wait_for_timeout(30)
        cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []}); pg.wait_for_timeout(1200)
    pellizco(170, 220, 90, 300)
    z1 = pg.evaluate("()=>vpPref().zoom")
    ok(z1 > z0 * 1.4, f"abrir dos dedos amplía la página ({z0} → {z1})")
    ok(pg.evaluate("()=>{const z=document.querySelector('#vp-z');return z.scrollWidth>z.clientWidth+2}"), "y la página ampliada se mueve con el dedo")
    ok(len(pg.evaluate(marcas)) == n0 and pg.is_hidden("#sheet"), "pellizcar no subraya ni abre nada")
    pellizco(80, 310, 180, 210)
    z2 = pg.evaluate("()=>vpPref().zoom")
    ok(z2 < z1, f"cerrar los dedos reduce ({z1} → {z2})")
    pg.mouse.move(200, 400); pg.keyboard.down("Control"); pg.mouse.wheel(0, -240); pg.keyboard.up("Control"); pg.wait_for_timeout(900)
    z3 = pg.evaluate("()=>vpPref().zoom")
    ok(z3 > z2, f"en el ordenador, Ctrl + rueda amplía ({z2} → {z3})")
    pg.evaluate("()=>{const p=vpPref();p.zoom=1;vpGuardaPref(p);vpRepinta()}"); pg.wait_for_timeout(700)

    print("  -- leer como texto --")
    chrome(pg, True); pg.click("#visor-pdf [data-v=ver]"); pg.wait_for_timeout(400)
    pg.check("#vp-texto"); pg.wait_for_timeout(1200)
    ok(pg.evaluate("()=>VP.vista") == "texto" and pg.evaluate("()=>document.querySelectorAll('.vp-tx').length") == 30, "«Leer como texto» pone cada página como texto")
    ok(pg.evaluate("()=>VP.pag") == 2 and pg.evaluate("()=>{const s=VP.els.get(2),z=document.querySelector('#vp-z');const r=s.getBoundingClientRect();return r.top<z.clientHeight*.5&&r.bottom>0}"), "y se queda en la misma página")
    ok(pg.is_visible("#sheet") and pg.is_visible("#vp-zp") and "px" in pg.inner_text("#vp-zp"), "Aa ofrece ahora el tamaño de la letra")
    axe(pg, "#sheet", "Aa en «Leer como texto»")
    fs0 = pg.evaluate("()=>vtFs()")
    pg.click("#sheet [data-vz='1']"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>vtFs()") == fs0 + 2 and pg.evaluate("()=>parseFloat(getComputedStyle(document.querySelector('.vp-tx[data-ok] .vt-c')).fontSize)") == fs0 + 2, f"A+ agranda la letra del texto ({fs0} → {fs0 + 2})")
    pg.click("#sheet [data-vz='-1']"); pg.evaluate("()=>cerrarHoja()"); pg.wait_for_timeout(400)
    t2 = pg.evaluate("()=>VP.els.get(2).querySelector('.vt-c').innerText")
    ok("Línea 1 de la página 3" in t2 and "Texto corriente" in t2, "se ve el texto de la página")
    ok(pg.evaluate("()=>VP.els.get(2).querySelectorAll('[data-mid]').length") > 0, "el subrayado hecho en la página sale en el texto")
    ok(pg.evaluate("()=>getComputedStyle(VP.els.get(2).querySelector('[data-mid]')).backgroundColor") != "rgba(0, 0, 0, 0)", "con su color")
    chrome(pg, False)
    w = palabra(pg, 2, "Línea", 7)
    pg.mouse.click(w["x"], w["y"]); pg.wait_for_timeout(400)
    ok(pg.is_hidden("#sheet"), "tocar una palabra sin subrayar no abre nada")
    # subrayar en el texto con el modo Subrayar
    chrome(pg, True); pg.click("#visor-pdf [data-v=subrayar]"); pg.wait_for_timeout(400)
    a = palabra(pg, 2, "Línea", 10); b2 = palabra(pg, 2, "corriente", 10, False)
    arrastra(pg, a["x"] - 4, b2["x"], a["y"], b2["y"])
    ms = pg.evaluate(marcas)
    nueva = [m for m in ms if m["cap"] == 2 and m["texto"].startswith("Línea 11")]
    ok(len(nueva) == 1 and nueva[0]["texto"] == "Línea 11 de la página 3. Texto corriente", f"se subraya en el texto, palabra a palabra ({nueva[0]['texto'] if nueva else [m['texto'] for m in ms]!r})")
    ok(pg.evaluate("t=>{const r=VP.txt.get(2);return r.t.slice(...t)}", [nueva[0]["ini"], nueva[0]["fin"]]) == nueva[0]["texto"] if nueva else False, "con las mismas posiciones que en la página")
    pg.click("#vp-colores [data-v=listo]"); pg.wait_for_timeout(400)
    # mantener el dedo y arrastrar, sin el modo Subrayar
    chrome(pg, False)
    a = palabra(pg, 2, "Línea", 13); b2 = palabra(pg, 2, "página", 13, False)
    arrastra(pg, a["x"], b2["x"], a["y"], b2["y"], esperaAntes=650)
    ms = pg.evaluate(marcas)
    ok(any(m["texto"] == "Línea 14 de la página" for m in ms), "mantener el dedo y arrastrar subraya también en el texto")
    m14 = palabra(pg, 2, "Línea", 13)
    pg.mouse.click(m14["x"], m14["y"]); pg.wait_for_timeout(500)
    ok(pg.is_visible("#sheet") and "Línea 14 de la página" in pg.inner_text("#sheet .hs-cita"), "tocar un subrayado en el texto abre su hoja")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    # la vista de página tiene los mismos
    pa = pg.evaluate("()=>VP.pag")
    pg.evaluate("()=>{const p=vpPref();p.texto=false;vpGuardaPref(p);vpRepinta()}"); pg.wait_for_timeout(1500)
    ok(pg.evaluate("()=>VP.vista") == "pag" and pg.evaluate("()=>VP.pag") == pa, f"al volver a la página, sigue en la misma ({pa + 1})")
    pg.evaluate("async()=>{await vpIr(2)}"); pg.wait_for_timeout(800)
    ok(pg.evaluate("()=>VP.els.get(2).querySelectorAll('.vp-sub i.fon').length") >= 3, "y se ven ahí los subrayados hechos en el texto")
    pg.evaluate("()=>{const p=vpPref();p.texto=true;vpGuardaPref(p);vpRepinta()}"); pg.wait_for_timeout(1200)
    # desplazarse cambia la página; «Pág. N» enseña la página
    pg.evaluate("()=>{VP.els.get(6).scrollIntoView({block:'start'})}"); pg.wait_for_timeout(1500)
    ok(pg.evaluate("()=>VP.pag") in (5, 6), f"al bajar se apunta la página por la que vas ({pg.evaluate('()=>VP.pag') + 1})")
    pg.evaluate("()=>{VP.els.get(9).scrollIntoView({block:'center'})}"); pg.wait_for_timeout(900)
    pg.click(".vp-tx[data-p='9'] [data-vtver]"); pg.wait_for_timeout(1500)
    ok(pg.evaluate("()=>[VP.vista,VP.pag]") == ["pag", 9], "«Pág. 10» enseña esa página como está en el PDF")
    pg.evaluate("()=>{const p=vpPref();p.texto=true;vpGuardaPref(p);vpRepinta()}"); pg.wait_for_timeout(1200)
    chrome(pg, True); axe(pg, "#visor-pdf", "«Leer como texto» (claro)")
    pg.evaluate("()=>{PREF.lector.apariencia='oscuro';guardaPref();vtAplica();VP.els.forEach((e,i)=>vtPinta(i))}"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>document.querySelector('#visor-pdf').dataset.ld") == "oscuro", "con el tema oscuro del lector")
    axe(pg, "#visor-pdf", "«Leer como texto» (oscuro)")
    pg.evaluate("()=>{PREF.lector.apariencia='auto';guardaPref();vtAplica()}")

    print("  -- PDF con tus subrayados --")
    pg.evaluate("()=>{const p=vpPref();p.texto=false;vpGuardaPref(p);vpRepinta()}"); pg.wait_for_timeout(1000)
    chrome(pg, True); pg.click("#visor-pdf [data-v=marcadores]"); pg.wait_for_timeout(500)
    ok(pg.is_visible("#sheet [data-vcx=pdf]"), "en «Subrayados y marcadores» está «PDF con tus subrayados»")
    axe(pg, "#sheet", "«Subrayados y marcadores»")
    with pg.expect_download(timeout=30000) as dl:
        pg.click("#sheet [data-vcx=pdf]")
    d = dl.value; ruta = d.path(); datos = open(ruta, "rb").read()
    ok(datos[:5] == b"%PDF-" and d.suggested_filename.endswith(" - con subrayados.pdf"), f"se guarda una copia del PDF ({d.suggested_filename!r}, {len(datos)} bytes)")
    an = pg.evaluate("""async b=>{const doc=await docPDF(new Uint8Array(b).buffer);const out=[];
      for(let i=1;i<=doc.numPages;i++){const a=await (await doc.getPage(i)).getAnnotations();a.forEach(x=>out.push({p:i,t:x.subtype,c:x.contentsObj&&x.contentsObj.str||'',q:(x.quadPoints||[]).length,col:Array.from(x.color||[])}))}cierraDoc(doc);return out}""", list(datos))
    ms = pg.evaluate(marcas)
    ok(len(an) == len(ms) and all(x["t"] == "Highlight" and x["p"] == 3 for x in an), f"con un resaltado de verdad por cada subrayado, en su página ({[(x['p'], x['t']) for x in an]})")
    ok(any(x["c"] == "Nota de prueba con ñ" for x in an), "la nota va dentro del resaltado (con ñ)")
    ok(all(x["q"] >= 8 for x in an), "cada resaltado lleva sus cuadros (QuadPoints)")
    # dibuja el resaltado: la página 3 del PDF nuevo tiene color donde estaba el subrayado
    col = pg.evaluate("""async b=>{const doc=await docPDF(new Uint8Array(b).buffer);const pg=await doc.getPage(3),v=pg.getViewport({scale:1});
      const a=(await pg.getAnnotations())[0];const c=document.createElement('canvas');c.width=v.width;c.height=v.height;const x=c.getContext('2d');
      await pg.render({canvasContext:x,canvas:c,viewport:v,annotationMode:1}).promise;const [rx0,ry0,rx1,ry1]=a.rect;
      const px=x.getImageData(Math.round((rx0+rx1)/2),Math.round(v.height-(ry0+ry1)/2),1,1).data;cierraDoc(doc);return Array.from(px)}""", list(datos))
    ok(col[2] < 200 and col[0] > 150, f"y se ve en amarillo al abrirlo (píxel {col[:3]})")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
    # un subrayado de tipo «Subrayado» (línea) va como subrayado del PDF
    pg.evaluate("async()=>{const l=(VP.marcas.get(2)||[]).map(x=>({...x}));l[0].color='linea';await vpGuardaPagina(2,l)}")
    r = pg.evaluate("""async()=>{const L=await cargaPdfLib();const b=new Uint8Array(await (await DB.get('archivos',VP.id)).arrayBuffer());
      const o=await pdfConSubrayados(L,b,VP.marcas,vpTexto);const doc=await docPDF(o.bytes.buffer);const a=await (await doc.getPage(3)).getAnnotations();cierraDoc(doc);return a.map(x=>x.subtype)}""")
    ok("Underline" in r and "Highlight" in r, f"el color «Subrayado» va como subrayado del PDF ({r})")
    cierra(pg)

    print("  -- un PDF con párrafos, títulos y palabras partidas --")
    hecho = pg.evaluate(open("tests/datos/hazpdf.js", encoding="utf8").read())
    pg.set_input_files("#f-libro", files=[{"name": "parrafos.pdf", "mimeType": "application/pdf", "buffer": bytes(hecho)}])
    espera(pg, "()=>DB.todos('libros').then(l=>l.filter(x=>x.tipo==='pdf').length===2)"); pg.wait_for_timeout(500)
    p2 = pg.evaluate("p=>LIBROS.find(x=>x.tipo==='pdf'&&x.id!==p).id", pid)
    pg.evaluate("()=>{const p=vpPref();p.texto=true;vpGuardaPref(p)}")
    abre(pg, p2)
    espera(pg, "()=>VP.vista==='texto'&&VP.els.get(0)&&VP.els.get(0).dataset.ok")
    ok(pg.evaluate("()=>VP.vista") == "texto", "con «Leer como texto» puesto, los PDF se abren ya como texto")
    ps = pg.evaluate("()=>[...VP.els.get(0).querySelectorAll('.vt-c p')].map(p=>[p.className,p.innerText.trim()])")
    ok(len(ps) == 3 and ps[0][0] == "vt-tit" and ps[0][1] == "Capítulo 1", f"el título va aparte y en grande ({ps[0] if ps else '—'})")
    ok(len(ps) == 3 and ps[1][1].endswith("Fin del primer párrafo.") and ps[2][1].startswith("El segundo párrafo"), f"las líneas se juntan en párrafos ({[x[1][:30] for x in ps]})")
    ok(len(ps) == 3 and "una palabra partida" in ps[1][1], "la palabra partida con guion al final de la línea se lee entera")
    ok(len(ps) == 3 and ps[2][1].endswith("lector de texto.") and pg.evaluate("()=>/\\n1\\s*$/.test(VP.txt.get(0).t)"), "el número de página no sale en el texto (aunque está en el de la página)")
    w = palabra(pg, 0, "pala")
    ok(w is not None and pg.evaluate("o=>VP.txt.get(0).t.slice(o,o+4)", w["o"]) == "pala", "cada trozo de palabra sigue en su sitio del texto de la página")
    chrome(pg, True); pg.click("#visor-pdf [data-v=subrayar]"); pg.wait_for_timeout(400)
    a = palabra(pg, 0, "una", 0); b2 = palabra(pg, 0, "bra", 0, False)
    arrastra(pg, a["x"], b2["x"], a["y"], b2["y"])
    ms = [m for m in pg.evaluate(marcas) if m["libro"] == p2]
    ok(len(ms) == 1 and ms[0]["texto"] == "una palabra", f"subrayar sobre la palabra partida coge las dos mitades y la guarda entera ({ms[0]['texto'] if ms else '—'!r})")
    pg.click("#vp-colores [data-v=listo]"); pg.wait_for_timeout(300)
    cierra(pg)

    print("  -- sin conexión --")
    ok(pg.evaluate("()=>navigator.serviceWorker.ready.then(()=>new Promise(r=>setTimeout(r,1500))).then(()=>caches.keys()).then(ks=>Promise.all(ks.map(k=>caches.open(k).then(c=>c.match('pdflib/pdf-lib.min.js'))))).then(l=>l.some(Boolean))"), "la herramienta para el PDF con subrayados se guarda para usarla sin conexión")

    ok(not errores, f"sin errores en la página {errores[:3]}")
    b.close()
print("Todo bien" if not fallos else f"FALLAN {len(fallos)}")
raise SystemExit(1 if fallos else 0)
