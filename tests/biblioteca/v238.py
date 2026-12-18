# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.38: portadas que se ponen al acercarse, índice de Notas (recuentos, búsqueda, cambios) y «Limpiar la biblioteca».
#   python3 -m http.server 8123 &   y   python3 tests/biblioteca/v238.py
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.wait_for_timeout(450)   # que acabe de abrirse la hoja (con la animación a medias, los colores aún no son los finales)
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.length))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")

PREPARA = """async([NL,NM])=>{const l=(await DB.todos('libros'))[0];
  const c=document.createElement('canvas');c.width=60;c.height=90;const x=c.getContext('2d');
  for(let i=0;i<NL;i++){x.fillStyle='hsl('+(i*37%360)+',50%,40%)';x.fillRect(0,0,60,90);
    const bl=await new Promise(o=>c.toBlob(o,'image/jpeg',.8));const id='z'+i;
    await PORT.poner(id,bl);await DB.put('libros',{...l,id,titulo:'Libro número '+i,autor:'Autora '+(i%9),portada:undefined,ed:undefined,abierto:i});}
  // repetido (mismo título y autor, con otra forma de escribirlo), autor de dos maneras, sin portada, sin archivo con carpeta
  await DB.put('libros',{...l,id:'rep1',titulo:'El arte de la guerra',autor:'Sun Tzu',portada:undefined,ed:undefined});
  await DB.put('libros',{...l,id:'rep2',titulo:'Arte de la guerra (Z-Library)',autor:'Tzu, Sun',portada:undefined,ed:undefined});
  await DB.put('libros',{...l,id:'g1',titulo:'Las 48 leyes del poder',autor:'Robert Greene',portada:undefined,ed:undefined});
  await DB.put('libros',{...l,id:'g2',titulo:'Maestría',autor:'Greene, Robert',portada:undefined,ed:undefined});
  await DB.put('libros',{...l,id:'g3',titulo:'Las leyes de la naturaleza humana',autor:'Robert Greene',portada:undefined,ed:undefined});
  await DB.put('libros',{...l,id:'sa1',titulo:'Sin archivo uno',autor:'Ana',portada:undefined,ed:undefined,sinArchivo:1,ubic:'Biblioteca › Libros › Historia'});
  await DB.put('libros',{...l,id:'sa2',titulo:'Sin archivo dos',autor:'Ana',portada:undefined,ed:undefined,sinArchivo:1,ubic:'Biblioteca › Libros › Historia'});
  const ms=[],cols=['amarillo','verde','azul','rosa','linea'];
  for(let i=0;i<NM;i++)ms.push({id:'m'+i,libro:'z'+(i%NL),cap:0,ini:i*20,fin:i*20+10,texto:(i%13?'texto corriente ':'una frase con mariposa ')+i,color:cols[i%5],fecha:Date.now()-i*6e4,nota:i%7?'':'nota '+i,etiq:i%11?[]:['tema'+(i%3)],fija:i===5});
  ms.push({id:'mrep',libro:'rep1',cap:0,ini:0,fin:5,texto:'subrayado del repetido',color:'amarillo',fecha:Date.now()});
  await DB.cambiarMarcas(ms,[]);await renderBiblio();}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True)
    pg = ctx.new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    # Open Library y Apple Books, de mentira (no sale nada a internet)
    pg.route("**/openlibrary.org/**", lambda r: r.fulfill(status=200, content_type="application/json", body='{"docs":[]}'))
    pg.route("**/covers.openlibrary.org/**", lambda r: r.fulfill(status=404, body=""))
    pg.route("**/itunes.apple.com/**", lambda r: r.fulfill(status=200, content_type="application/json", body='{"results":[]}'))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    pg.evaluate(PREPARA, [60, 3000])

    print("  -- portadas que se ponen al acercarse --")
    pg.evaluate("()=>{irVista('todo')}"); pg.wait_for_timeout(600)
    r = pg.evaluate("()=>{const i=[...document.querySelectorAll('#estante .lib-p img')];return [i.length,i.filter(x=>x.getAttribute('src')).length,i.filter(x=>x.dataset.dif).length]}")
    ok(r[0] >= 60 and r[2] > 10, f"en la biblioteca, las portadas lejanas esperan ({r})")
    ok(r[1] >= 20, f"las primeras salen ya ({r[1]} con portada)")
    pg.evaluate("()=>scrollTo(0,document.body.scrollHeight)"); pg.wait_for_timeout(900)
    r2 = pg.evaluate("()=>{const i=[...document.querySelectorAll('#estante .lib-p img')];return [i.filter(x=>x.getAttribute('src')).length,i.length]}")
    ok(r2[0] > r[1], f"al bajar se ponen más portadas ({r2})")
    ult = pg.evaluate("()=>{const i=[...document.querySelectorAll('#estante .lib-p img')].pop();return !!i.getAttribute('src')&&!i.dataset.dif}")
    ok(ult, "la última portada sale al llegar al final")
    pg.evaluate("()=>scrollTo(0,0)")

    print("  -- Inicio con muchos libros --")
    pg.evaluate("()=>irVista('inicio')"); pg.wait_for_timeout(300)
    r = pg.evaluate("()=>[document.querySelectorAll('#inicio .fila-h')[0].children.length,document.querySelector('#inicio [data-ini-ver=leyendo] small').textContent]")
    ok(r[0] == 20 and int(r[1]) > 20, f"«Seguir leyendo» enseña 20 y «Ver todos» con el total ({r})")
    pg.click("#inicio [data-ini-ver=leyendo]"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>[FILTRO.vista,FILTRO.orden]") == ["todo", "ultimo"], "«Ver todos» lleva a la biblioteca por lo último leído")
    axe(pg, "#inicio,#estante", "biblioteca tras «Ver todos»")

    print("  -- Notas con muchos subrayados --")
    pg.evaluate("()=>irVista('notas')"); pg.wait_for_function("()=>document.querySelector('#ng-q')", timeout=15000)
    r = pg.evaluate("""()=>{const t=NGD,c=k=>t.filter(m=>m.color===k).length,e=document.querySelector('[data-ngc=verde] small').textContent;
      const et=document.querySelector('[data-ngt="tema1"] small').textContent;
      return [+e===c('verde'),+et===t.filter(m=>tieneEtq(m,'tema1')).length,document.querySelector('.nt-cuenta').textContent]}""")
    ok(r[0] and r[1], f"los recuentos por color y etiqueta son los de siempre ({r[2]})")
    r = pg.evaluate("""()=>{const h=[...document.querySelectorAll('.nt-h')].filter(x=>x.querySelector('.n-g')).slice(0,4);return h.every(x=>{const t=(x.querySelector('.nt-pl-t')||x.firstChild).textContent.split(' · ')[0].trim(),b=LIBROS.find(l=>l.titulo===t);
      return b&&+x.querySelector('.n-g').textContent.replace(/\\D/g,'')===NGD.filter(m=>m.libro===b.id).length})}""")
    ok(r, "cada libro dice cuántos subrayados tiene")
    pg.fill("#ng-q", "mariposa"); pg.wait_for_timeout(500)
    r = pg.evaluate("()=>[ngVisibles().length,NGD.filter(m=>m.texto.includes('mariposa')).length]")
    ok(r[0] == r[1] and r[0] > 0, f"buscar encuentra lo mismo ({r})")
    pg.fill("#ng-q", "MARIPÓSA"); pg.wait_for_timeout(500)
    ok(pg.evaluate("()=>ngVisibles().length") == r[1], "sin mayúsculas ni tildes")
    pg.fill("#ng-q", ""); pg.wait_for_timeout(400)
    r = pg.evaluate("""async()=>{await ngCambia(['m1'],m=>({...m,nota:'nueva nota zz'}));NG.q='zz';const a=ngVisibles().length;NG.q='';
      await ngCambia(['m2'],()=>null);return [a,!!ngMarca('m1')&&ngMarca('m1').nota,!ngMarca('m2')]}""")
    ok(r[0] == 1 and r[1] == "nueva nota zz" and r[2], f"cambiar y borrar una nota se ve al momento en la búsqueda ({r})")
    r = pg.evaluate("()=>{NG.orden='libro';const l=ngVisibles();let ok=true;for(let i=1;i<l.length;i++){if(l[i].fija||l[i-1].fija)continue;const a=ngLibro(l[i-1].libro).titulo,b=ngLibro(l[i].libro).titulo;if(a.localeCompare(b,'es')>0)ok=false}return ok}")
    ok(r, "por libro, ordenadas por el título del libro")

    print("  -- Limpiar la biblioteca --")
    r = pg.evaluate("""()=>[claveAutor('Robert Greene')===claveAutor('Greene, Robert'),claveAutor('J. R. R. Tolkien')===claveAutor('J.R.R. Tolkien'),
      claveAutor('Gabriel García Márquez')===claveAutor('García Márquez, Gabriel'),claveAutor('Ana López')!==claveAutor('Ana Pérez'),
      limpTitulo('El arte de la guerra')===limpTitulo('Arte de la guerra (Z-Library)')]""")
    ok(all(r), f"claves de autor y de título ({r})")
    pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300)
    pg.click("#b-vista"); pg.wait_for_timeout(300)
    pg.click("[data-vx2=limpiar]"); pg.wait_for_selector("#lp-c", timeout=5000)
    est = pg.evaluate("()=>[...document.querySelectorAll('.lp-d')].map(d=>d.dataset.lps+':'+d.querySelector('.aj-e').textContent)")
    ok("rep:1 caso" in est, f"un caso de libro repetido ({est})")
    ok(any(e.startswith("aut:") and e != "aut:Ninguno" for e in est), "hay autores escritos de varias maneras")
    ok("arch:2" in est, "dos libros sin archivo")
    ok(pg.evaluate("()=>document.querySelectorAll('.lp-g .lp-c').length") == 2, "el repetido sale con sus dos copias")
    axe(pg, ".sheet", "Limpiar la biblioteca (claro, con Repetidos abierto)")
    # quitar: hay que tocar dos veces
    pg.click(".lp-c[data-lid=rep2] [data-lp=quitar]"); pg.wait_for_timeout(200)
    ok(pg.evaluate("()=>DB.get('libros','rep2').then(x=>!!x)"), "un toque no quita nada")
    pg.click(".lp-c[data-lid=rep2] [data-lp=quitar]"); pg.wait_for_timeout(700)
    r = pg.evaluate("async()=>[!!(await DB.get('libros','rep2')),!!(await DB.get('libros','rep1')),(store.get('bib.quitados',{}).rep2||{}).quitado]")
    ok(not r[0] and r[1] and r[2] == 1, f"el segundo toque quita esa copia y deja la otra ({r})")
    ok(pg.evaluate("()=>document.querySelector('[data-lps=rep] .aj-e').textContent") == "Ninguno", "ya no hay repetidos")
    # unir autores
    pg.evaluate("()=>{const d=document.querySelector('[data-lps=aut]');d.open=true}")
    i = pg.evaluate("()=>LIMP.aut.findIndex(v=>v.some(x=>x[0]==='Greene, Robert'))")
    ok(i >= 0, "«Robert Greene» y «Greene, Robert» van juntos")
    ok(pg.evaluate(f"()=>document.querySelector('input[name=lpa{i}]:checked').value") == "Robert Greene", "de serie, la forma más usada")
    pg.click(f"[data-lp=unir][data-lpa='{i}']"); pg.wait_for_timeout(800)
    r = pg.evaluate("async()=>{const x=await DB.get('libros','g2');return [x.autor,x.ed&&x.ed.f.autor,x.ed&&x.ed.o.autor,(await DB.get('libros','g1')).ed?1:0]}")
    ok(r[0] == "Robert Greene" and r[1] == "Robert Greene" and r[2] == "Greene, Robert", f"el autor se cambia como en «Datos del libro» ({r})")
    ok(r[3] == 0, "los libros que ya estaban bien no se tocan")
    # portadas: búsqueda de mentira con resultados
    pg.evaluate("""()=>{const d=document.querySelector('[data-lps=port]');d.open=true;
      window.buscaOL=async q=>q.titulo==='Maestría'?[{titulo:'Maestría',autor:'Robert Greene',cover:123}]:q.titulo.startsWith('Las leyes')?[{titulo:'Otro libro distinto',autor:'X',cover:9}]:[];
      window.buscaAB=async q=>[];
      window.portadaOL=async id=>{const c=document.createElement('canvas');c.width=20;c.height=30;return c.toDataURL('image/jpeg')};}""")
    n_sin = pg.evaluate("()=>limpSinPortada().length")
    pg.click("[data-lp=buscar-p]"); pg.wait_for_function("()=>!LIMP.buscando", timeout=20000); pg.wait_for_timeout(300)
    r = pg.evaluate("()=>[document.querySelectorAll('[data-lpc]').length,document.querySelectorAll('[data-lpc]:checked').length,document.querySelector('#lp-pe').textContent]")
    ok(r[0] == 2 and r[1] == 1, f"dos encontradas, marcada solo la del mismo título ({r})")
    axe(pg, ".sheet", "Limpiar la biblioteca con portadas encontradas")
    pg.click("[data-lp=poner-p]"); pg.wait_for_timeout(1200)
    r = pg.evaluate("async()=>{const x=await DB.get('libros','g2'),y=await DB.get('libros','g3');return [!!(x.ed&&x.ed.p),!!(y.ed&&y.ed.p),limpSinPortada().length]}")
    ok(r[0] and not r[1] and r[2] == n_sin - 1, f"se pone solo la marcada ({r})")
    ok(pg.evaluate("()=>DB.get('libros','g2').then(x=>x.ed.f.autor)") == "Robert Greene", "poner la portada no deshace el autor unido")
    # sin archivo, por carpeta
    pg.evaluate("()=>{document.querySelector('[data-lps=arch]').open=true}")
    ok("Historia" in pg.evaluate("()=>document.querySelector('[data-lps=arch] .lp-f summary').textContent"), "los libros sin archivo, por su carpeta")
    ok(pg.evaluate("()=>!!document.querySelector('[data-lps=arch] input[type=file][multiple]')"), "con «Elegir archivos» para la carpeta")
    # Ajustes
    pg.click(".sheet .xbtn"); pg.wait_for_timeout(300)
    pg.evaluate("()=>abrirAjustes()"); pg.wait_for_timeout(300)
    ok(pg.evaluate("()=>[...document.querySelectorAll('.aj-t')].some(x=>x.textContent==='Limpiar la biblioteca')"), "apartado en Ajustes")
    pg.evaluate("()=>{const d=[...document.querySelectorAll('.aj-d')].find(x=>x.querySelector('.aj-t').textContent==='Limpiar la biblioteca');d.open=true}")
    pg.click("[data-x=limpieza]"); pg.wait_for_selector("#lp-c", timeout=5000)
    ok(True, "desde Ajustes se abre")
    pg.close()

    # oscuro y ancho
    pg = b.new_context(bypass_csp=True, viewport={"width": 1180, "height": 820}, color_scheme="dark").new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);PREF.tema='oscuro';guardaPref();aplicaTema()}")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    pg.evaluate(PREPARA, [10, 50])
    pg.evaluate("()=>abrirLimpieza()"); pg.wait_for_selector("#lp-c")
    pg.evaluate("()=>document.querySelectorAll('.lp-d').forEach(d=>d.open=true)"); pg.wait_for_timeout(200)
    axe(pg, ".sheet", "Limpiar la biblioteca (oscuro, ancho, todo abierto)")
    r = pg.evaluate("()=>[...document.querySelectorAll('.sheet button,.sheet summary,.sheet label.btn')].filter(e=>e.offsetParent&&e.getBoundingClientRect().height<43.5).map(e=>e.textContent.trim().slice(0,20))")
    ok(not r, f"todos los botones miden al menos 44 px ({r})")
    b.close()

print("\n" + ("BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
raise SystemExit(1 if fallos else 0)
