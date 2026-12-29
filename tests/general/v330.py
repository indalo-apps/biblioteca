# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Prueba de la 3.30 (auditoría a fondo de la 3.29), sin servidor: la nota del repaso, el resumen abierto, quitar con subrayados, recuperar lo
# perdido, no recargar con tareas en marcha, dónde están los PDF, el tabulador en las ventanas, el orden a mano y añadir libros. Uso:
#   python3 -m http.server 8123 &   (desde la carpeta de la app)   y   python3 tests/general/v330.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/"); AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js"); FOTOS = os.environ.get("FOTOS")
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "datos"); EPUB = os.path.join(D, "prueba.epub"); PDF = os.path.join(D, "prueba.pdf"); fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m, flush=True)
    if not c: fallos.append(m)
def abre(b, w, h):
    pg = b.new_context(bypass_csp=True, service_workers="block", viewport={"width": w, "height": h}).new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(700); pg.evaluate("()=>{for(const k of ['inst-oculto','visto-ayuda','visto-sub'])store.set('bib.'+k,1);irVista('todo')}"); return pg
def foto(pg, n):
    if FOTOS: pg.wait_for_timeout(300); pg.screenshot(path=os.path.join(FOTOS, n + ".png"))
def axe(pg, donde):
    if not os.path.exists(AXE): return
    if not pg.evaluate("()=>!!window.axe"): pg.add_script_tag(path=AXE)
    v = pg.evaluate("()=>axe.run({exclude:[['#toast']]},{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']}).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target).join(' ')))"); ok(not v, f"axe sin avisos en {donde} {v or ''}")
PON = "async l=>{await DB.cambiarMarcas([1,2,3,4].map(i=>({id:'m'+i,libro:l,cap:1,ini:i*60,fin:i*60+40,texto:'Subrayado número '+i+' con texto suficiente para el repaso',color:'amarillo',nota:'original '+i,fecha:1e12+i,incluir:true,etiq:['ética']})),[]);await renderBiblio()}"
NOTAS = "()=>DB.todos('marcas').then(m=>m.map(x=>x.nota))"
with sync_playwright() as p:
    b = p.chromium.launch(); A = abre(b, 390, 844)
    A.set_input_files("#f-libro", EPUB); A.wait_for_function("()=>LIBROS.length>0", timeout=20000); A.wait_for_timeout(500); lib = A.evaluate("()=>LIBROS[0].id"); A.evaluate(PON, lib)
    print("  -- repaso --")
    A.evaluate("async()=>repasar((await repTodas()).sort((a,b)=>a.id<b.id?-1:1),{titulo:'x'})"); A.wait_for_timeout(600)
    A.click("[data-rs=nota]"); A.fill("#rs-nota", "nueva 1"); A.click("[data-rs=sig]"); A.wait_for_timeout(800)
    ok(A.evaluate(NOTAS) == ["nueva 1", "original 2", "original 3", "original 4"], "1 · la nota se queda en su subrayado al pasar al siguiente en seguida"); ok("2 de 4" in A.inner_text("#rs"), "1 · y se pasa al siguiente")
    A.click("[data-rs=nota]"); A.fill("#rs-nota", "nueva 2"); A.click("[data-rs=esen]"); A.wait_for_timeout(700); ok(A.evaluate("()=>DB.get('marcas','m2').then(m=>[m.nota,m.fija])") == ["nueva 2", True], "1 · nota y esencial seguidos: quedan los dos")
    A.fill("#rs-nota", "cerrando"); A.evaluate("()=>cerrarHoja()"); A.wait_for_timeout(700); ok(A.evaluate(NOTAS)[1] == "cerrando", "1 · al cerrar la ventana también se guarda")
    ok(A.evaluate("async()=>{await GRANDE.alDia();return localStorage.getItem('bib.rep')===null&&repVeces('m1')===1&&(await datosCopia()).rep.m1[0]===1}"), "12 · la memoria del repaso va en la base de datos y en la copia")
    A.reload(); A.wait_for_timeout(900); ok(A.evaluate("()=>repVeces('m1')") == 1, "12 · y sigue al volver a abrir")
    ok(A.evaluate("()=>{const b=store.get('bib.borradas',{});b.viejo=Date.now()-40*864e5;b.nuevo=Date.now();store.set('bib.borradas',b);const n=repFusiona({viejo:[3,1],nuevo:[2,1]});const r=[n,repVeces('viejo'),repVeces('nuevo')];delete b.viejo;delete b.nuevo;store.set('bib.borradas',b);return r}") == [1, 0, 2], "12 · se olvida lo borrado hace más de un mes")
    C = abre(b, 390, 844); C.evaluate("async()=>{await GRANDE.alDia()}"); C.evaluate("()=>{localStorage.setItem('bib.rep',JSON.stringify({z1:[4,5]}))}"); C.reload(); C.wait_for_timeout(900); ok(C.evaluate("()=>[repVeces('z1'),localStorage.getItem('bib.rep')]") == [4, None], "12 · lo que había en el almacén pequeño pasa solo"); C.context.close()
    print("  -- resumen abierto --")
    A.evaluate("l=>{location.hash='#resumen/'+l}", lib); A.wait_for_selector("#o-intro")
    OTRO = """async l=>{await DB.cambiarMarcas([{...(await DB.get('marcas','m3')),nota:'de otro',color:'verde'}],[]);await DB.parche(l,r=>{r.colecciones=['Ensayo'];r.marcadores=[{id:'k1',cap:0,off:5,fecha:Date.now()}];r.resumen={...(r.resumen||{}),caps:{otro:'de otro'},mod:Date.now()}})}"""
    A.evaluate(OTRO, lib); A.fill("#o-intro", "Mi idea"); A.wait_for_timeout(800); A.uncheck("[data-inc=m3]"); A.wait_for_timeout(400)
    r = A.evaluate("async l=>{const m=await DB.get('libros',l),k=await DB.get('marcas','m3');return [m.colecciones,(m.marcadores||[]).length,m.resumen.intro,m.resumen.caps.otro,k.nota,k.color,k.incluir]}", lib)
    ok(r == [["Ensayo"], 1, "Mi idea", "de otro", "de otro", "verde", False], f"2 · con el resumen abierto no se deshace lo de otro dispositivo {r}")
    A.click("#resumen [data-r=todos-si]"); A.wait_for_timeout(500); ok(A.evaluate("()=>DB.get('marcas','m3').then(k=>[k.nota,k.color,k.incluir])") == ["de otro", "verde", True], "2 · tampoco con «Incluir todos»")
    A.evaluate("()=>document.activeElement.blur()"); A.evaluate("()=>recargaResumen()"); ok("de otro" in A.evaluate("()=>[...document.querySelectorAll('#resumen textarea')].map(t=>t.value).join('|')"), "2 · y lo que llega se enseña")
    A.fill("#resumen textarea[data-nota=m1]", "a medias"); A.evaluate("()=>{const x=recargaResumen();return x}"); A.wait_for_timeout(600); ok(A.evaluate("()=>[document.activeElement.value,R.marcas.find(m=>m.id==='m1').nota]") == ["a medias", "a medias"] and A.evaluate(NOTAS)[0] == "a medias", "2 · sin quitarte lo que estás escribiendo")
    A.fill("#o-intro", "Sin esperar"); A.evaluate("()=>{location.hash=''}"); A.wait_for_timeout(500); ok(A.evaluate("l=>DB.get('libros',l).then(m=>m.resumen.intro)", lib) == "Sin esperar", "2 · al salir en seguida se guarda")
    print("  -- recuperar lo perdido --")
    A.evaluate("""async l=>{const c=cdNuevo('Mi cuaderno');cdCambia(c.id,z=>{z.it.push({k:'n',id:'n1',a:Date.now(),x:'nota mía'})});const d=cdNuevo('Otro');cdCambia(d.id,z=>{z.it.push({k:'n',id:'n2',a:Date.now(),x:'dos'})});
      vocGuarda([{id:'v:inefable',w:'inefable',lista:'es',def:'x',mod:Date.now()}]);wkGuardaArticulo({l:'es',t:'Séneca',x:'filósofo',u:'https://es.wikipedia.org/wiki/S'},{libro:l,mid:'m1'},'Séneca');
      await DB.parche(l,r=>{r.cua={t:Date.now(),v:5,n:'Notas largas'};r.prog=57;r.pos={cap:2,off:100}});store.set('bib.seg-diaria',0);await segDiaria();
      cdBorra(c.id);cdCambia(d.id,z=>{z.it=[];z.q={n2:Date.now()}});vocBorra('v:inefable');wkBorra('w:es:seneca');await DB.parche(l,r=>{r.cua={t:Date.now(),v:0,n:''};r.colecciones=[];r.prog=10;r.pos={cap:0,off:10};r.resumen={...r.resumen,caps:{},mod:Date.now()}});await DB.cambiarMarcas([{...(await DB.get('marcas','m4')),etiq:[]}],['m2']);
      const k=(await segLista()).find(x=>x.motivo==='diaria');await verPlan(await segDatos(k),'prueba')}""", lib); A.wait_for_timeout(500); t = A.inner_text("#sheet"); foto(A, "recuperar")
    ok("57 % en vez de 10 %" in t, "8 · el porcentaje, bien"); axe(A, "Recuperar lo perdido")
    ok(all(x in t for x in ["1 subrayado que", "1 cuaderno que", "1 fragmento o nota", "1 palabra del", "1 artículo de", "1 resumen de capítulo", "1 libro con sus notas", "1 subrayado con etiquetas", "1 libro que estaba"]), "6 · dice todo lo que falta")
    ok(A.evaluate("()=>[...document.querySelectorAll('[data-sg]:not(:checked)')].map(x=>x.dataset.sg)") == ["etiq", "cols"], "6 · etiquetas y colecciones salen sin marcar"); A.check("[data-sg=cols]"); A.click("[data-x=seg-ok]"); A.wait_for_timeout(1200)
    r = A.evaluate("""async l=>{const m=await DB.get('libros',l);return {c:cdTodos().map(c=>[c.t,c.it.length]).sort(),v:vocTodas().length,w:wkTodas().map(x=>x.t),cua:[m.cua.v,m.cua.n],caps:m.resumen.caps,cols:m.colecciones,m2:!!(await DB.get('marcas','m2')),et:(await DB.get('marcas','m4')).etiq,prog:m.prog,borr:[Object.keys(store.get('bib.cuad-borr',{})).length,Object.keys(store.get('bib.vocab-borr',{})).length,store.get('bib.borradas',{}).m2||0]}}""", lib)
    ok(r == {"c": [["Mi cuaderno", 1], ["Otro", 1]], "v": 1, "w": ["Séneca"], "cua": [5, "Notas largas"], "caps": {"otro": "de otro"}, "cols": ["Ensayo"], "m2": True, "et": [], "prog": 10, "borr": [0, 0, 0]}, f"6 · vuelve lo marcado y nada más {r}")
    print("  -- quitar, tareas y añadir --")
    ok(A.evaluate("()=>{const r=[seguroRecargar()];ANAD.on={};r.push(seguroRecargar());ANAD.on=null;APIMP.ocupado=true;r.push(seguroRecargar());APIMP.ocupado=false;LN.baja.set('x',{});r.push(seguroRecargar());LN.baja.clear();return r}") == [True, False, False, False], "7 · no se recarga añadiendo, importando ni bajando libros")
    A.evaluate("async l=>{await quitarLibroYa(await DB.get('libros',l),true);await renderBiblio()}", lib); ok(A.evaluate("async()=>[new Set((await PAPEL.todas()).map(x=>x.id)).size,(await DB.todos('marcas')).length,['m1','m4'].every(i=>store.get('bib.borradas',{})[i]>0)]") == [4, 0, True], "3 · los subrayados quitados con su libro van a la Papelera y se apuntan como borrados")
    A.evaluate("()=>{window.__a=anadirLibro;anadirLibro=async()=>{throw new Error('raro')}}"); A.set_input_files("#f-libro", [EPUB, PDF]); A.wait_for_timeout(700); ok(A.evaluate("()=>!ANAD.on") and "2 no se han podido añadir" in A.inner_text("#sheet"), "14 · si añadir falla, lo dice y se puede volver a intentar"); A.evaluate("()=>{anadirLibro=window.__a;cerrarHoja(true)}"); A.context.close()
    print("  -- ordenador: carpeta, teclado y orden a mano --")
    B = abre(b, 1280, 900)
    B.evaluate("()=>$('#b-anadir').previousElementSibling&&document.body.focus()"); B.focus("#f-libro"); ok(B.evaluate("()=>getComputedStyle($('#b-anadir')).outlineStyle") in ("solid", "none") and B.evaluate("()=>document.activeElement.id") == "f-libro", "11 · «Añadir libro» se alcanza con el teclado")
    B.evaluate("()=>document.activeElement.blur()"); vistos = []
    for _ in range(40): B.keyboard.press("Tab"); vistos.append(B.evaluate("()=>document.activeElement.id"))
    ok("f-libro" in vistos, "11 · también con el tabulador")
    B.focus("#b-filtro") if B.is_visible("#b-filtro") else B.focus("#b-vista"); B.keyboard.press("Shift+Tab")
    for _ in range(4):
        if B.evaluate("()=>document.activeElement.id") == "f-libro": break
        B.keyboard.press("Shift+Tab")
    ok(B.evaluate("()=>getComputedStyle($('#b-anadir')).outlineStyle") == "solid", "11 · y se ve dónde está el foco"); foto(B, "foco-anadir")
    with B.expect_file_chooser(timeout=5000) as fc: B.keyboard.press("Space")
    fc.value.set_files([EPUB, PDF]); B.wait_for_function("()=>LIBROS.length>1&&!ANAD.on", timeout=30000); B.wait_for_timeout(500); ok(True, "11 · el espacio abre el selector"); B.evaluate("()=>cerrarHoja(true)"); axe(B, "la biblioteca")
    for nom, js in (("Ajustes", "()=>abrirAjustes()"), ("Datos del libro", "()=>editarDatos(LIBROS[0].id)")):
        B.evaluate(js); B.wait_for_timeout(500); fuera = 0; s = set()
        for k in range(50): B.keyboard.press("Shift+Tab" if k % 25 > 18 else "Tab"); fuera += B.evaluate("()=>!document.activeElement.closest('#sheet .sheet')"); s.add(B.evaluate("()=>document.activeElement.outerHTML.slice(0,90)"))
        ok(fuera == 0 and len(s) > 8, f"11 · el tabulador no se sale de {nom} ({fuera} fuera, {len(s)} sitios)"); axe(B, nom); B.evaluate("()=>cerrarHoja(true)")
    B.evaluate("()=>{abrirAjustes();toast('Prueba',{label:'Deshacer',fn:()=>{window.__des=1}});toast.dura(20000)}"); B.wait_for_timeout(500)
    for _ in range(40):
        B.keyboard.press("Tab")
        if B.evaluate("()=>document.activeElement.className") == "toast-act": break
    B.keyboard.press("Enter"); ok(B.evaluate("()=>window.__des") == 1, "11 · y llega al «Deshacer» del aviso"); B.evaluate("()=>cerrarHoja(true)")
    r = B.evaluate("""async()=>{const raiz=await navigator.storage.getDirectory(),bi=await raiz.getDirectoryHandle('Biblioteca',{create:true}),li=await bi.getDirectoryHandle('Libros',{create:true}),de=await li.getDirectoryHandle('Derecho',{create:true});
      for(const m of LIBROS){const f=await de.getFileHandle(m.archivo,{create:true}),w=await f.createWritable();await w.write(await DB.get('archivos',m.id));await w.close()}
      await carpUsar(bi);await renderBiblio();const r=LIBROS.map(m=>[m.ubic,enCarp(m,'Libros › Derecho')]);await carpDesconectar();return r}""")
    ok(r == [["Biblioteca › Libros › Derecho", True]] * 2, f"9 · los PDF también dicen dónde están y salen en su carpeta {r}")
    lib = B.evaluate("()=>LIBROS.find(m=>m.tipo!=='pdf').id"); B.evaluate(PON, lib); B.evaluate("l=>{location.hash='#leer/'+l}", lib); B.wait_for_function("()=>lector&&lector.tok&&!lector.cargando", timeout=20000); B.wait_for_timeout(600)
    r = B.evaluate("""async()=>{NT.orden='manual';const o=()=>todasMarcas().sort(porOrden).map(m=>m.id).join(),t=()=>DB.todos('marcas').then(l=>Object.fromEntries(l.map(m=>[m.id,m.mod])));const r=[];
      let a=await t();await sleep(5);await mueveNota('m2',-1);let d=await t();r.push(o(),Object.keys(a).filter(k=>a[k]!==d[k]).join());a=d;await sleep(5);await mueveNota('m4',-1);d=await t();r.push(o(),Object.keys(a).filter(k=>a[k]!==d[k]).join());a=d;await sleep(5);await mueveNota('m4',-1);d=await t();r.push(o(),Object.keys(a).filter(k=>a[k]!==d[k]).join());return r}""")
    ok(r == ["m2,m1,m3,m4", "m1,m2", "m2,m1,m4,m3", "m3,m4", "m2,m4,m1,m3", "m1,m4"], f"13 · ordenar a mano solo toca los que se mueven {r}")
    b.close()
print("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)); sys.exit(1 if fallos else 0)
