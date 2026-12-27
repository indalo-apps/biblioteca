# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.27: añadir muchos libros de una vez (progreso, resumen, carpeta, soltar, colección), etiquetas, PDF como los EPUB,
# total de páginas, atajos de teclado, capítulos enormes, textos y tamaños, datos grandes en la base de datos y fusiones. Uso:
#   python3 -m http.server 8123 &   (desde la carpeta de la app)   y   python3 tests/general/v327.py
import base64, os, shutil, sys, tempfile, zipfile
from playwright.sync_api import sync_playwright
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(AQUI, ".."))
import hacer_epub as h
URL = os.environ.get("URL", "http://localhost:8123/"); FOTOS = os.environ.get("FOTOS"); AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
PDF = os.path.join(AQUI, "..", "datos", "prueba.pdf")
T = tempfile.mkdtemp(); P = lambda *a: os.path.join(T, *a)
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def txt(ruta, tit, n=3):
    os.makedirs(os.path.dirname(ruta), exist_ok=True); open(ruta, "w", encoding="utf8").write(f"Title: {tit}\nAuthor: Ana Pérez\n\n" + "\n\n".join(f"Párrafo {i} de {tit}, con unas cuantas palabras para leer." for i in range(n)))
# libros sueltos y una carpeta con subcarpetas
txt(P("a", "uno.txt"), "Libro uno"); txt(P("a", "dos.txt"), "Libro dos"); txt(P("a", "tres.txt"), "Libro tres")
open(P("a", "roto.pdf"), "wb").write(b"%PDF-1.4\nesto no es un pdf de verdad\n"); open(P("a", "roto.epub"), "wb").write(b"PK\x03\x04roto"); open(P("a", "kindle.mobi"), "wb").write(b"\0" * 60 + b"BOOKMOBI" + b"\0" * 100)
with zipfile.ZipFile(P("a", "vacio.cbz"), "w") as z: z.writestr("leeme.xml", "<a/>")
def epub(ruta, cuerpo):
    with zipfile.ZipFile(ruta, "w") as z:
        z.writestr("mimetype", "application/epub+zip"); z.writestr("META-INF/container.xml", '<?xml version="1.0"?><container xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="c.opf"/></rootfiles></container>')
        z.writestr("c.opf", '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Vacío</dc:title></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>')
        z.writestr("a.xhtml", f'<html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title></head><body>{cuerpo}</body></html>')
epub(P("a", "vacio.epub"), "<div> </div>")
txt(P("Mis libros", "Historia", "Roma", "roma.txt"), "Historia de Roma"); txt(P("Mis libros", "Historia", "grecia.txt"), "Historia de Grecia"); txt(P("Mis libros", "suelto.txt"), "El suelto"); txt(P("Mis libros", "_subrayados", "no.txt"), "No debe entrar"); open(P("Mis libros", "foto.jpg"), "wb").write(b"x")
LARGO = P("largo.epub"); h.hacer(LARGO)
def grande():
    ps = h.parrafos(60); out = []; t = i = 0
    while t < 400000: out.append(f"<p>{ps[i % 60]}</p>"); t += len(ps[i % 60]); i += 1
    return h.xhtml("Capítulo 3", '<section><h1 id="c3">Capítulo tercero</h1>' + "".join(out) + "</section>")
c3 = h.cap3; h.cap3 = grande; ENORME = P("enorme.epub"); h.hacer(ENORME); h.cap3 = c3

def abre(b, **o):
    ctx = b.new_context(bypass_csp=True, service_workers="block", **o); pg = ctx.new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(600); pg.evaluate("()=>{store.set('bib.visto-ayuda',1);store.set('bib.visto-sub',1);store.set('bib.inst-oculto',1);irVista('todo')}"); pg.wait_for_timeout(200)
    return ctx, pg
def foto(pg, n):
    if FOTOS: pg.wait_for_timeout(250); pg.screenshot(path=os.path.join(FOTOS, n + ".png"))
def axe(pg, sel, donde):
    if not os.path.exists(AXE): return
    pg.wait_for_timeout(350); pg.add_script_tag(path=AXE); v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.map(n=>n.target).join(' ')))", sel); ok(not v, f"axe sin avisos en {donde} {v}")
aviso = lambda pg: pg.evaluate("()=>$('#toast').classList.contains('on')?$('#toast').textContent:''")
hoja = lambda pg: pg.evaluate("()=>$('#sheet').hidden?'':$('#sheet').innerText")
def espera(pg, js, t=20000): pg.wait_for_function(js, timeout=t)
cierra = lambda pg: pg.evaluate("()=>cerrarHoja(true)")
MOVIL = dict(viewport={"width": 393, "height": 852}, has_touch=True, is_mobile=True); MAC = dict(viewport={"width": 1280, "height": 860})

with sync_playwright() as p:
    b = p.chromium.launch()
    print("  -- añadir muchos --")
    ctx, pg = abre(b, **MOVIL)
    pg.set_input_files("#f-libro", [P("a", f) for f in ["uno.txt", "dos.txt", "roto.pdf", "roto.epub", "vacio.cbz", "vacio.epub", "kindle.mobi"]]); espera(pg, "()=>$('#sheet').innerText.includes('añadidos')"); t = hoja(pg); foto(pg, "resumen")
    ok("2 añadidos · 5 no se han podido añadir" in t, "una sola ventana con el resumen")
    for f, m in [("roto.pdf", "dañado"), ("roto.epub", "dañado"), ("vacio.cbz", "ninguna imagen"), ("vacio.epub", "no hay nada que leer"), ("kindle.mobi", "Kindle")]: ok(m in t.split(f)[1].split("\n")[1] if f in t else False, f"{f}: el motivo, en castellano ({t.split(f)[1].split(chr(10))[1] if f in t else '—'})")
    axe(pg, "#sheet", "el resumen"); pg.click("[data-an=col]"); pg.wait_for_timeout(300); pg.fill("#sc-n", "Nuevos"); pg.click("#sheet [data-x=nueva]"); pg.wait_for_timeout(500); cierra(pg); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>LIBROS.length===2&&LIBROS.every(m=>m.colecciones.includes('Nuevos'))&&$('#barra-sel').hidden"), "y de ahí, a una colección")
    pg.evaluate("()=>irVista('col','Nuevos')"); pg.set_input_files("#f-libro", [P("a", "dos.txt"), P("a", "tres.txt")]); espera(pg, "()=>$('#sheet').innerText.includes('ya estaba')"); ok("1 añadido · 1 ya estaba" in hoja(pg) and pg.evaluate("()=>LIBROS.find(m=>m.titulo==='Libro tres').colecciones.includes('Nuevos')"), "dentro de una colección, entran en ella"); cierra(pg)
    # unir a una ficha en gris, con su subrayado
    pg.evaluate("async()=>{const m=LIBROS.find(x=>x.titulo==='Libro uno');await DB.cambiarMarcas([{id:'k1',libro:m.id,cap:0,ini:0,fin:5,texto:'Título',color:'verde',fecha:1}],[]);await quitarArchivo(m.id);await renderBiblio()}")
    pg.set_input_files("#f-libro", [P("a", "uno.txt"), P("a", "dos.txt")]); espera(pg, "()=>$('#sheet').innerText.includes('unido')"); ok("1 unido a su ficha · 1 ya estaba" in hoja(pg) and pg.evaluate("()=>DB.marcasDe(LIBROS.find(x=>x.titulo==='Libro uno').id).then(l=>l.length===1)"), "un libro en gris se une a su ficha y conserva su subrayado"); cierra(pg)
    # cerrar la ventana no para; «Parar» sí
    for i in range(12): txt(P("m", f"m{i}.txt"), f"Muchos {i}")
    M = [P("m", f"m{i}.txt") for i in range(12)]; pg.evaluate("()=>{const f=anadirLibro;window.__f=f;anadirLibro=async(...a)=>{await sleep(120);return f(...a)};irVista('todo')}")
    pg.set_input_files("#f-libro", M[:6]); pg.wait_for_timeout(200); ok("Añadiendo" in hoja(pg) and "de 6" in hoja(pg), "dice por cuál va"); foto(pg, "progreso"); cierra(pg); espera(pg, "()=>$('#toast').classList.contains('on')&&$('#toast').textContent.includes('6 añadidos')"); ok(True, "si se cierra la ventana, sigue y avisa al acabar")
    pg.set_input_files("#f-libro", M[6:]); pg.wait_for_timeout(300); pg.click("[data-an=parar]"); espera(pg, "()=>$('#sheet').innerText.includes('Has parado')"); ok(pg.evaluate("()=>!ANAD.on"), "«Parar aquí» para y dice cuántos faltan"); cierra(pg); pg.evaluate("()=>{anadirLibro=window.__f}")
    pg.set_input_files("#f-libro", P("a", "tres.txt")); pg.wait_for_timeout(600); ok("ya estaba" in aviso(pg) and not hoja(pg), "con un solo archivo, como siempre"); ctx.close()

    print("  -- carpeta y soltar --")
    ctx, pg = abre(b, **MAC); pg.click("#b-vista"); pg.wait_for_timeout(300); foto(pg, "ordenar-y-ver")
    with pg.expect_file_chooser() as fc: pg.click("[data-vx2=carpeta]")
    fc.value.set_files(P("Mis libros")); pg.wait_for_timeout(700); t = hoja(pg); ok("Añadir «Mis libros»" in t and "3 libros" in t and "2 subcarpetas" in t, "la carpeta: cuántos libros y subcarpetas, sin «_subrayados»"); foto(pg, "carpeta"); axe(pg, "#sheet", "la hoja de la carpeta")
    pg.click("[data-an=si]"); espera(pg, "()=>$('#sheet').innerText.includes('3 añadidos')"); r = pg.evaluate("()=>Object.fromEntries(LIBROS.map(m=>[m.titulo,m.colecciones.join('|')]))"); ok(r == {"Historia de Roma": "Historia › Roma", "Historia de Grecia": "Historia", "El suelto": ""}, f"cada subcarpeta, una colección ({r})"); cierra(pg)
    SUELTA = """async([tipo,arch])=>{const d=new DataTransfer();for(const [n,t] of arch)d.items.add(new File([t],n,{type:'text/plain'}));const e=new DragEvent(tipo,{dataTransfer:d,bubbles:true,cancelable:true});document.body.dispatchEvent(e);return e.defaultPrevented}"""
    A = [["x1.txt", "Title: Soltado uno\n\nHola a todos los que leen."], ["x2.txt", "Title: Soltado dos\n\nHola a todos otra vez."], ["nota.exe", "x"]]
    pg.evaluate("()=>irVista('notas')"); ok(pg.evaluate(SUELTA, ["dragover", A]) and pg.is_visible("#suelta"), "al arrastrar archivos sale «Suelta aquí tus libros», también en Notas"); foto(pg, "suelta")
    pg.evaluate(SUELTA, ["drop", A]); espera(pg, "()=>$('#sheet').innerText.includes('2 añadidos')"); ok(pg.evaluate("()=>$('#suelta').hidden&&LIBROS.some(m=>m.titulo==='Soltado uno')"), "y al soltarlos se añaden"); cierra(pg)
    ok(not pg.evaluate("()=>{const d=new DataTransfer();d.setData('text/plain','x');const e=new DragEvent('dragover',{dataTransfer:d,bubbles:true,cancelable:true});document.body.dispatchEvent(e);return e.defaultPrevented}"), "arrastrar otra cosa (una colección) no lo saca")

    print("  -- etiquetas --")
    pg.evaluate("""async()=>{const id=LIBROS[0].id,m=(i,e)=>({id:'e'+i,libro:id,cap:0,ini:i*20,fin:i*20+9,texto:'texto '+i,color:'amarillo',fecha:1e12+i,etiq:e});
      await DB.cambiarMarcas([m(1,['Derecho']),m(2,['derecho','roma']),m(3,['Roma']),m(4,['Suelta'])],[]);store.set('bib.ng-vistas',[{id:'v1',n:'V',f:{etiqs:['Derecho']},o:'',t:1}]);
      store.set('bib.cuad',[{id:'c1',t:'C',it:[],f:1,mod:1,vv:{f:{etiqs:['Derecho']},d:'#Derecho'}}]);NG.acc=true;irVista('inicio');await renderBiblio();irVista('notas');await renderBiblio()}"""); pg.wait_for_timeout(500)
    pg.click("[data-ngetqs]"); pg.wait_for_timeout(300); t = hoja(pg); ok("#Derecho\n2 subrayados" in t and "#roma\n2 subrayados" in t.replace("#Roma", "#roma") and "#Suelta\n1 subrayado" in t, "cuántos subrayados tiene cada una"); axe(pg, "#sheet", "las etiquetas"); foto(pg, "etiquetas")
    E = "()=>DB.todos('marcas').then(l=>Object.fromEntries(l.map(m=>[m.id,(m.etiq||[]).join('+')])))"; antes = pg.evaluate(E)
    pg.click("[data-etg=Derecho]"); pg.wait_for_timeout(300); foto(pg, "etiqueta"); ok("1 vista guardada y 1 cuaderno" in hoja(pg), "dice qué vistas y cuadernos la usan"); pg.fill("#etg-n", "#Civil"); pg.click("[data-etga=nombre]"); pg.wait_for_timeout(500)
    ok(pg.evaluate(E) == {"e1": "Civil", "e2": "roma+Civil", "e3": "Roma", "e4": "Suelta"} and pg.evaluate("()=>ngVistas()[0].f.etiqs[0]==='Civil'&&cdTodos()[0].vv.f.etiqs[0]==='Civil'"), "cambiar el nombre: en los subrayados, las vistas y los cuadernos")
    pg.click("#toast .toast-act"); pg.wait_for_timeout(500); ok(pg.evaluate(E) == antes and pg.evaluate("()=>ngVistas()[0].f.etiqs[0]==='Derecho'&&cdTodos()[0].vv.f.etiqs[0]==='Derecho'"), "«Deshacer» lo deja todo como estaba")
    pg.evaluate("()=>hojaEtiqueta('Derecho')"); pg.fill("#etg-n", "ROMA"); pg.click("[data-etga=nombre]"); pg.wait_for_timeout(300); ok("¿Unir #Derecho a" in hoja(pg), "un nombre que ya existe: pregunta si unirlas"); pg.click("[data-si]"); pg.wait_for_timeout(500)
    r = pg.evaluate(E); ok(all(r[k].lower() == "roma" for k in ("e1", "e2", "e3")), f"unidas, sin repetirse ({r})"); pg.click("#toast .toast-act"); pg.wait_for_timeout(400)
    pg.evaluate("()=>hojaEtiqueta('Suelta')"); pg.click("[data-etga=borrar]"); pg.wait_for_timeout(400); ok(pg.evaluate(E)["e4"] == "" and len(pg.evaluate(E)) == 4, "borrar la etiqueta no borra el subrayado"); ctx.close()

    print("  -- total de páginas, capítulos enormes y atajos --")
    ctx, pg = abre(b, **MAC); pg.set_input_files("#f-libro", LARGO); pg.wait_for_selector(".lib"); pg.wait_for_timeout(300); pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); espera(pg, "()=>L&&L.cpps&&L.cppK")
    tot = "()=>[pagTotal(),L.cpp]"; t0 = pg.evaluate(tot); v = [t0]
    for c in (3, 1, 5): pg.evaluate("c=>lector.irACap(Math.min(c,L.nCap-1),'ini')", c); pg.wait_for_timeout(400); v.append(pg.evaluate(tot))
    ok(all(x == t0 for x in v) and pg.locator(".mide-caja").count() == 0, f"el total no cambia al moverse por el libro ({[x[0] for x in v]})")
    pg.set_viewport_size({"width": 860, "height": 1100}); pg.wait_for_timeout(2500); t1 = pg.evaluate(tot); pg.set_viewport_size({"width": 1280, "height": 860}); pg.wait_for_timeout(700); t2 = pg.evaluate(tot); ok(t2 == t0 and t1 != t0, f"al girar y volver, el mismo total ({t0[0]} → {t1[0]} → {t2[0]})")
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500); pg.evaluate("()=>irVista('todo')"); pg.click(".lib-p"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(500); ok(pg.evaluate(tot) == t0, "al abrirlo otra vez, el mismo desde el principio")
    real = pg.evaluate("async()=>{let n=0;for(let i=0;i<L.nCap;i++){await lector.irACap(i,'ini');n+=lector.npag*(lector.dos?2:1)}return n}"); ok(abs(real - t0[0]) / real < .2, f"y se parece a contarlas una a una ({t0[0]} y {real})")
    pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(300); K = pg.keyboard
    K.press("f"); pg.wait_for_timeout(250); ok(pg.locator("#bq").count() == 1, "F busca"); cierra(pg); K.press("Control+f"); pg.wait_for_timeout(250); ok(pg.locator("#bq").count() == 1, "Ctrl+F abre el buscador de la app"); K.type("m"); pg.wait_for_timeout(200); ok(pg.evaluate("()=>(L.marcadores||[]).length") == 0, "escribiendo, las letras no son atajos"); cierra(pg)
    K.press("m"); pg.wait_for_timeout(250); ok(pg.evaluate("()=>L.marcadores.length") == 1, "M pone el marcador"); K.press("c"); pg.wait_for_timeout(250); ok("Contenido" in hoja(pg), "C abre el contenido"); cierra(pg); K.press("Shift+?"); pg.wait_for_timeout(250); ok("Atajos de teclado" in hoja(pg), "? enseña los atajos"); axe(pg, "#sheet", "los atajos"); foto(pg, "atajos"); cierra(pg)
    K.press("2"); pg.wait_for_timeout(250); ok(pg.evaluate("()=>lector.modo==='sub'&&lector.color==='verde'"), "2 entra en Subrayar con «Idea»"); K.press("Escape"); pg.wait_for_timeout(250); ok(pg.evaluate("()=>lector.modo==='off'&&!$('#lector').hidden"), "Escape sale de Subrayar sin cerrar el libro")
    q = pg.evaluate("()=>{lector.pt=null;const f=lector.fichas().map(f=>f.r[0]);return [f[12],f[15]].map(r=>[r.left+r.width/2,r.top+r.height/2])}"); pg.mouse.move(*q[0]); pg.mouse.down(); pg.wait_for_timeout(550); pg.mouse.move(*q[1], steps=5); pg.mouse.up(); pg.wait_for_timeout(500); K.press("4"); pg.wait_for_timeout(400)
    ok(pg.evaluate("()=>[...MARC.values()].flat().map(m=>m.color).join()") == "azul", "4 cambia el color de lo recién subrayado"); K.press("a"); pg.wait_for_timeout(300); ok(pg.locator("#sheet .aa-tec").count() == 1, "A abre Aa, y ahí está «Atajos de teclado»"); cierra(pg)
    # capítulo enorme: lo de lejos no se dibuja, pero se mide, se busca y se subraya igual
    pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(500); pg.set_input_files("#f-libro", ENORME); espera(pg, "()=>LIBROS.length===2"); pg.wait_for_timeout(300); pg.evaluate("()=>{const m=LIBROS.find(x=>Math.max(...x.longs)>300000);abrirLibro(m.id)}"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(700); pg.evaluate("()=>lector.irACap(3,'ini')")
    F = "()=>{const v=lector.view.getBoundingClientRect(),ps=[...lector.raiz.querySelectorAll('p')],en=ps.filter(p=>[...p.getClientRects()].some(r=>r.right>v.left&&r.left<v.right));return [lector.tz.length>50,en.length>0&&en.every(p=>getComputedStyle(p).visibility==='visible'),ps.filter(p=>getComputedStyle(p).visibility==='hidden').length/ps.length]}"
    mal = []
    for salto in ("lector.sig()", "lector.sig()", "lector.irAOff(200000)", "lector.sig()", "lector.ant()", "lector.irAOff(L.longs[3]-10)", "lector.irAOff(0)"):
        pg.evaluate("()=>{" + salto + "}"); pg.wait_for_timeout(300); r = pg.evaluate(F)
        if not (r[0] and r[1] and r[2] > .8): mal.append((salto, r))
    ok(not mal, f"capítulo enorme: lo que se ve, a la vista, y lo de lejos, escondido {mal}")
    ok(pg.evaluate("()=>{const a=lector.paginaDe(200000);return a>10&&lector.sacar(200000,200040).length>10}"), "y sus posiciones se siguen midiendo"); pg.evaluate("()=>{PREF.lector.continuo=true;aplicaPrefLector(true)}"); pg.wait_for_timeout(500); ok(pg.evaluate("()=>!lector.raiz.querySelector('.lejos')"), "en desplazamiento continuo no se esconde nada"); ctx.close()

    print("  -- PDF --")
    ctx, pg = abre(b, **MOVIL); pg.set_input_files("#f-libro", PDF); espera(pg, "()=>LIBROS.some(x=>x.tipo==='pdf')"); pg.wait_for_timeout(500); pg.evaluate("()=>{const id=LIBROS[0].id;store.set('bib.pdf-oferta-texto',1);store.set('bib.pdf-recorte',{[id]:0});location.hash='#pdf/'+id}"); GEO = "()=>VP.doc&&VP.txt.get(VP.pag)&&VP.txt.get(VP.pag).geo"; espera(pg, GEO); pg.wait_for_timeout(2200)
    pag = "()=>VP.pag"; barras = "()=>$('#visor-pdf').classList.contains('chrome')"
    def tap(x, y): pg.touchscreen.tap(x, y); pg.wait_for_timeout(550)
    tap(389, 426); a = pg.evaluate(pag); tap(4, 426); ok(a == 1 and pg.evaluate(pag) == 0, "los márgenes pasan página"); tap(196, 426); c = pg.evaluate(barras); tap(389, 426); ok(c and not pg.evaluate(barras), "al pasar página se quitan las barras"); tap(4, 426)
    LIN = "n=>vpGeo(VP.pag).then(r=>{const g=r.geo[n<0?r.geo.length+n:n],c=document.querySelector('#vp-hoja canvas').getBoundingClientRect();return [c.left+g.x0+2,c.left+g.x1-2,c.top+(g.y0+g.y1)/2]})"
    def subraya(n):
        x0, x1, y = pg.evaluate(LIN, n); pg.mouse.move(x0, y); pg.mouse.down(); pg.wait_for_timeout(560); pg.mouse.move((x0 + x1) / 2, y, steps=4); pg.mouse.move(x1, y, steps=4); pg.mouse.up(); pg.wait_for_timeout(600); return y
    N = "()=>vpTodas().length"; subraya(2); ok("Subrayado guardado" in aviso(pg) and not pg.evaluate("()=>$('#toast').classList.contains('alto')"), "subrayar arriba: el aviso, abajo"); foto(pg, "pdf-aviso"); pg.click("#toast .toast-act"); pg.wait_for_timeout(400); a = aviso(pg); n = pg.evaluate(N); pg.click("#toast .toast-act"); pg.wait_for_timeout(400); ok("deshecho" in a and n == 0 and pg.evaluate(N) == 1, "«Deshacer» se puede «Rehacer»")
    pg.evaluate("()=>vpColocaAviso({cap:0,ini:0,fin:1})"); r = pg.evaluate("()=>{toast('x',{label:'Deshacer',fn(){}});const t=$('#toast');avisoAlto([{left:150,right:250,top:t.offsetTop,bottom:t.offsetTop+20,width:100}]);t.classList.add('sub-av');return t.classList.contains('alto')}"); ok(r, "si abajo taparía lo subrayado, el aviso sale arriba"); tap(389, 426); ok(not aviso(pg) and pg.evaluate(pag) == 1, "un toque a un lado pasa página y quita el aviso"); tap(4, 426)
    pg.evaluate("()=>vpHojaBuscar()"); pg.wait_for_timeout(200); pg.fill("#vp-q", "página"); pg.keyboard.press("Enter"); espera(pg, "()=>VP.res.length>3&&$('#vp-br li')"); pg.click("[data-res='1']"); pg.wait_for_timeout(700)
    ok(pg.inner_text("#vp-volver .vv-n").startswith("2/") and pg.locator(".vp-sub i.senal").count() > 0, "tras elegir un resultado, dice cuál es y lo señala"); foto(pg, "pdf-buscar"); k = pg.evaluate("()=>VP.senal.ini+VP.senal.i*1e6"); pg.click("[data-v=res-sig]"); pg.wait_for_timeout(600); ok(pg.inner_text("#vp-volver .vv-n").startswith("3/") and pg.evaluate("()=>VP.senal.ini+VP.senal.i*1e6") > k, "y la flecha lleva al siguiente")
    s = pg.evaluate("()=>{const r=VP.txt.get(VP.senal.i);return r.t.slice(VP.senal.ini,VP.senal.fin).toLowerCase()}"); ok(s == "página", f"lo señalado es lo buscado ({s})")
    R = "q=>{const r=$(q).getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]}"; v = pg.evaluate(R, "#vp-volver"); c = pg.evaluate(R, "#vp-hoja canvas"); ok(v[1] >= min(c[3], 818) - 4 and v[0] >= 0 and v[2] <= 393, f"«Volver» no pisa la página ({v[1]:.0f} y {c[3]:.0f})")
    pg.evaluate("()=>vpHojaBuscar()"); pg.wait_for_timeout(400); ok(pg.evaluate("()=>{const e=$('#vp-br [aria-current]');return !!e&&e.dataset.res==='2'&&e.textContent.includes('último visto')}"), "al volver a Buscar, sale marcado el último visto"); cierra(pg); pg.click("#vp-volver [data-v=volver]"); pg.wait_for_timeout(500); ok(pg.evaluate(pag) == 0 and not pg.is_visible("#vp-volver"), "«Volver» regresa a donde estabas")
    # colores invertidos: lo que se ve de verdad en la pantalla
    pg.evaluate("""async()=>{const p=vpPref();p.noche=true;vpGuardaPref(p);vpAplicaNoche();const r=await vpTexto(0),g=(await vpGeo(0)).geo;await vpGuardaPagina(0,['amarillo','rosa','verde','azul'].map((c,i)=>({id:'n'+i,libro:VP.id,cap:0,ini:g[2+i*2].ini,fin:g[2+i*2].fin,texto:r.t.slice(g[2+i*2].ini,g[2+i*2].fin),color:c,fecha:1})));vpQuitaAsas();$('#toast').classList.remove('on');await vpPintaSubs(0)}"""); pg.wait_for_timeout(500); foto(pg, "pdf-noche")
    caj = pg.evaluate("()=>[...document.querySelectorAll('.vp-sub:not(.vp-prev) i.fon')].map(e=>{const r=e.getBoundingClientRect();return [r.right-3,r.bottom-1.2]})"); im = base64.b64encode(pg.screenshot()).decode()
    px = pg.evaluate("""async([im,ps])=>{const i=new Image();i.src='data:image/png;base64,'+im;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);const k=i.width/innerWidth;return ps.map(p=>[...x.getImageData(Math.round(p[0]*k),Math.round(p[1]*k),1,1).data].slice(0,3)).map(q=>[q,contr(q,[0,0,0])])}""", [im, caj]); co = [round(x[1], 1) for x in px]
    ok(len(co) == 4 and min(co) > 2.4 and co == sorted(co, reverse=True), f"invertidos: el filo se ve, de más claro a más oscuro (contraste {co})")
    pg.evaluate("()=>{const p=vpPref();p.noche=false;p.texto=true;vpGuardaPref(p);vpAplicaNoche();PREF.lector.apariencia='oscuro';aplicaTema();vpRepinta()}"); pg.wait_for_timeout(1200); ok(pg.evaluate("()=>[...document.querySelectorAll('.vt-c [data-mid]')].some(e=>getComputedStyle(e).boxShadow.includes('inset'))"), "«Leer como texto» en oscuro: también con su filo"); foto(pg, "pdf-texto-oscuro"); ctx.close()

    print("  -- textos y tamaños --")
    ctx, pg = abre(b, **MOVIL); pg.set_input_files("#f-libro", LARGO); pg.wait_for_selector(".lib"); pg.wait_for_timeout(300)
    for w, fs in ((393, "xl"), (320, "m"), (320, "xl")):
        pg.set_viewport_size({"width": w, "height": 740}); fsv = pg.evaluate("f=>{const o=['m','l','xl','xxl'];PREF.fsApp=f==='xl'?(window.FS_MAX||'g'):'m';document.documentElement.dataset.fs=PREF.fsApp;return getComputedStyle(document.body).fontSize}", fs)
        pg.evaluate("()=>{irVista('notas');NG.pest='res'}"); pg.wait_for_timeout(200); pg.evaluate("()=>{document.querySelector('.pest-notas')||($('#estante').innerHTML=pestNotasHTML())}")
        f = "q=>[...document.querySelectorAll(q+' button')].filter(b=>{const r=b.getBoundingClientRect();return r.left<-1||r.right>innerWidth+1||b.scrollWidth>b.clientWidth+1}).map(b=>b.textContent)"
        a = pg.evaluate(f, ".pest-notas"); pg.evaluate("()=>abrirLibro(LIBROS[0].id)"); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(500); pg.evaluate("()=>abrirPanel('indice')"); pg.wait_for_timeout(300); c = pg.evaluate(f, ".tab-s"); foto(pg, f"panel-{w}-{fs}")
        ok(not a and not c, f"{w} px, letra {fs} ({fsv}): se ven todas las pestañas {a}{c}"); pg.evaluate("()=>{cerrarHoja(true);location.hash=''}"); pg.wait_for_timeout(400)
    pg.set_viewport_size({"width": 393, "height": 852}); pg.evaluate("()=>{document.documentElement.dataset.fs='m';irVista('inicio')}"); pg.wait_for_timeout(300); ok(pg.evaluate("()=>$('.ini-sl-b').getBoundingClientRect().height") >= 44, "«Seguir» mide 44"); ctx.close()
    for ua, dice, no in [("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15", "Añadir al Dock", "Está pensada para el móvil"), ("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1", "iPad", "iPhone")]:
        ctx, pg = abre(b, user_agent=ua, **MAC); pg.evaluate("()=>{store.set('bib.inst-oculto',0);abrirInstalar()}"); t = hoja(pg); pg.evaluate("()=>{cerrarHoja(true);avisoInstalar()}"); av = pg.inner_text("#aviso-inst") if "iPad" in ua else ""; ok(dice in t and no not in t and "móvil" not in av and "iPhone" not in av, f"instalar: habla de {dice}"); ctx.close()

    print("  -- datos grandes y fusiones --")
    ctx = b.new_context(bypass_csp=True, service_workers="block"); pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.route("**/js/grande.js*", lambda r: r.fulfill(body="const GRANDE={lleva:()=>false,listo:async()=>{},relee(){}}", content_type="text/javascript"))   # como antes de la 3.27
    pg.goto(URL); pg.wait_for_timeout(700); pg.evaluate("()=>{store.set('bib.vocab',[{id:'v:casa',w:'casa',lista:'es',frase:'La casa',mod:5,fecha:5}]);store.set('bib.wiki',[{id:'w:es:roma',l:'es',t:'Roma',x:'x',u:'u',mod:5,refs:[{libro:'a',mid:'m',t:5}]}]);store.set('bib.cuad',[{id:'c',t:'Mío',it:[],f:5,mod:5}])}")
    pg.unroute("**/js/grande.js*"); pg.reload(); pg.wait_for_timeout(900); LS = "()=>['bib.vocab','bib.wiki','bib.cuad'].map(k=>localStorage.getItem(k))"; D = "()=>[vocTodas().length,wkTodas().length,cdTodos().length]"
    ok(pg.evaluate(D) == [1, 1, 1] and pg.evaluate(LS) == [None] * 3, "al actualizar, vocabulario, Wikipedia y cuadernos pasan enteros a la base de datos"); pg.evaluate("async()=>{vocGuarda([...vocTodas(),{id:'v:mesa',w:'mesa',lista:'es',frase:'La mesa',mod:6,fecha:6}]);await GRANDE.alDia()}"); pg.reload(); pg.wait_for_timeout(800); ok(pg.evaluate(D) == [2, 1, 1], "y lo nuevo sigue ahí al volver a abrir")
    pg.evaluate("()=>{localStorage.setItem('bib.vocab',JSON.stringify([{id:'v:sol',w:'sol',lista:'es',frase:'El sol',mod:7,fecha:7}]))}"); pg.reload(); pg.wait_for_timeout(900); ok(pg.evaluate(D) == [3, 1, 1] and pg.evaluate(LS)[0] is None, "lo que escriba una ventana con la versión vieja se junta, no pisa")
    p2 = ctx.new_page(); p2.goto(URL); p2.wait_for_timeout(800); pg.evaluate("()=>vocGuarda(vocTodas().filter(v=>v.w!=='sol'))"); p2.wait_for_timeout(500); ok(p2.evaluate(D) == [2, 1, 1], "dos ventanas: la otra se entera"); j = p2.evaluate("()=>datosCopia().then(j=>[j.vocab.length,j.wiki.length,j.cuad.length])"); ok(j == [2, 1, 1], "la copia los lleva"); p2.close()
    r = pg.evaluate("""()=>{const v=(w,m,x)=>({id:'v:'+w,w,mod:m,lista:'es',frase:'',def:x||'',tra:'',auto:'',titulo:''}),d=w=>(vocTodas().find(x=>x.w===w)||{}).def;store.set('bib.vocab-borr',{});vocGuarda([v('a',10,'aquí'),v('b',10,'aquí'),v('c',10,'aquí'),v('e',30,'aquí')]);
      vocFusiona([v('a',20,'allí'),v('b',5,'allí'),v('d',10,'allí')],{'v:c':15,'v:e':15});const r=[d('a'),d('b'),d('c'),d('d'),d('e')];vocFusiona([v('c',12,'vuelve')],null);return [...r,d('c')]}""")
    ok(r == ["allí", "aquí", None, "allí", "aquí", None], f"fusionar vocabulario: gana el último cambio, lo borrado no vuelve y lo cambiado después de borrar, sí ({r})")
    r = pg.evaluate("""()=>{const v=(id,t,n,b)=>({id,t,n,f:{conNota:true},o:'',...(b?{borr:1}:{})}),n=i=>(ngVistasTodas().find(x=>x.id===i)||{}).n;store.set('bib.ng-vistas',[v('1',10,'aquí'),v('2',10,'aquí'),v('3',10,'aquí')]);
      ngVistasFusiona([v('1',20,'allí'),v('2',5,'allí'),v('3',20,'aquí',1),v('4',1,'allí'),null,{n:'sin id'}]);return [n('1'),n('2'),ngVistas().some(x=>x.id==='3'),n('4'),ngVistas().length]}""")
    ok(r == ["allí", "aquí", False, "allí", 3], f"fusionar vistas guardadas: igual ({r})")
    ctx.close(); ctx = b.new_context(bypass_csp=True, service_workers="block", timezone_id="Europe/Madrid"); pg = ctx.new_page(); pg.clock.install(time="2026-07-10T22:30:00Z"); pg.goto(URL); pg.clock.run_for(1500); pg.wait_for_timeout(500)
    ok(pg.evaluate("async()=>{let n='';entregar=async(b,x)=>{n=x;return true};await exportarCopia(false);return n}") == "Biblioteca copia 2026-07-11.json", "la copia hecha a las doce y media de la noche lleva la fecha de aquí"); b.close()
shutil.rmtree(T, ignore_errors=True)
print("FALLAN" if fallos else "TODO BIEN", len(fallos)); [print("   ·", f) for f in fallos]; sys.exit(1 if fallos else 0)
