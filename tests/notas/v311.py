# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.11: buscar en todo sin tope y por grupos, estado de la sincronización y dispositivos, cuadernos
# temáticos (crear, añadir de varios libros, apartados, notas, comentarios, orden, exportar, fusión) y enlaces entre libros.
#   python3 -m http.server 8123 &   y   python3 tests/notas/v311.py
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
CAP = os.environ.get("CAP", "")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe)"); return
    pg.wait_for_timeout(450); pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
def foto(pg, n):
    if CAP: pg.screenshot(path=os.path.join(CAP, n + ".png"), full_page=True)

PREP = """async()=>{const l=(await DB.todos('libros'))[0];
  await DB.put('libros',{...l,id:'b2',titulo:'El cisne negro',autor:'Nassim Nicholas Taleb',portada:undefined,ed:undefined});
  await DB.put('libros',{...l,id:'b3',titulo:'Superforecasting',autor:'Philip Tetlock',portada:undefined,ed:undefined});
  const ms=[];for(let i=0;i<150;i++)ms.push({id:'k'+i,libro:['b2','b3',l.id][i%3],cap:2,ini:5+i,fin:12+i,texto:(i%2?'la incertidumbre es la norma ':'probabilidad y juicio ')+i,color:['amarillo','verde','azul'][i%3],fecha:Date.now()-i*6e4,nota:i%5?'':'nota sobre incertidumbre '+i});
  await DB.cambiarMarcas(ms,[]);await renderBiblio();return l.id}"""

with sync_playwright() as p:
    b = p.chromium.launch()
    for esq in ["light", "dark"]:
        print(f"-- {esq} --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True, color_scheme=esq, accept_downloads=True)
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.copia-pospuesta',Date.now())}")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
        L1 = pg.evaluate(PREP)

        print("  -- buscar en todo --")
        pg.evaluate("()=>irVista('buscar')"); pg.fill("#b-buscar", "incertidumbre"); pg.wait_for_timeout(1500)
        s = pg.evaluate("()=>[...document.querySelectorAll('.bt-d summary')].map(s=>s.textContent.replace(/\\s+/g,' ').trim())")
        ok("En tus subrayados 75" in s, f"cuenta todos los subrayados, sin el tope de 40 ({s})")
        ok(any(x.startswith("En tus notas") for x in s), "las notas van en su propio grupo")
        n0 = pg.locator("#bt-t .bt-l > li").count()
        ok(n0 == 50, f"se ven por tandas ({n0})")
        pg.click("[data-btmas=t]"); pg.wait_for_timeout(300)
        ok(pg.locator("#bt-t .bt-l > li").count() == 75, "«Mostrar más» enseña el resto")
        ok(pg.evaluate("()=>document.activeElement&&document.activeElement.closest('#bt-t')!==null"), "el foco sigue en la lista tras «Mostrar más»")
        pg.locator(".bt-d[data-btsec=t] > summary").click(); pg.wait_for_timeout(200)
        pg.fill("#b-buscar", "incertidumbre e"); pg.wait_for_timeout(900)
        ok(pg.evaluate("()=>!document.querySelector('.bt-d[data-btsec=t]').open"), "un grupo cerrado sigue cerrado al buscar otra cosa")
        pg.fill("#b-buscar", "taleb"); pg.wait_for_timeout(900)
        ok(pg.locator(".bt-d[data-btsec=aut] [data-idx=aut]").count() == 1, "los autores salen en su grupo")
        foto(pg, f"v311-buscar-{esq}")
        axe(pg, "#vista", "Buscar por grupos")

        print("  -- cuadernos --")
        pg.evaluate("()=>{NG.pest='cua';irVista('notas')}"); pg.wait_for_timeout(500)
        ok(pg.locator("[data-ngpest=cua]").count() == 1, "Notas tiene la pestaña Cuadernos")
        w = pg.evaluate("()=>{const s=document.querySelector('.pest-notas');return [s.scrollWidth,s.clientWidth]}")
        ok(w[0] <= w[1] + 1, f"las cuatro pestañas caben en el iPhone ({w})")
        axe(pg, "#vista", "Cuadernos vacío")
        pg.fill("#cd-nt", "Pensamiento probabilístico"); pg.click("[data-cdnuevo]"); pg.wait_for_timeout(500)
        ok(pg.locator("#cd-t").input_value() == "Pensamiento probabilístico", "se crea y se abre el cuaderno")
        pg.click("[data-cdadd=m]"); pg.wait_for_timeout(600)
        axe(pg, "#sheet", "elegir subrayados")
        pg.fill("#cde-q", "probabilidad"); pg.wait_for_timeout(400)
        pg.select_option("#cde-l", "b2"); pg.wait_for_timeout(300); pg.locator(".cde-i input").nth(0).check()
        pg.select_option("#cde-l", "b3"); pg.wait_for_timeout(300); pg.locator(".cde-i input").nth(0).check()
        ok("2" in pg.locator("[data-cde-ok]").inner_text(), "el botón dice cuántos se han elegido de varios libros")
        pg.click("[data-cde-ok]"); pg.wait_for_timeout(600)
        c = pg.evaluate("()=>cdTodos()[0]")
        ok(len(c["it"]) == 2 and len({x["l"] for x in c["it"]}) == 2, "dos fragmentos de dos libros")
        pg.click("[data-cdadd=h]"); pg.wait_for_timeout(300); pg.keyboard.type("Sesgos"); pg.wait_for_timeout(700)
        pg.click("[data-cdadd=n]"); pg.wait_for_timeout(300); pg.keyboard.type("Mi reflexión"); pg.wait_for_timeout(700)
        pg.locator("[data-cdp]").first.fill("Lo enlazo con Tetlock"); pg.wait_for_timeout(800)
        c = pg.evaluate("()=>cdTodos()[0]")
        ok([x["k"] for x in c["it"]] == ["m", "m", "h", "n"] and c["it"][2]["x"] == "Sesgos" and c["it"][3]["x"] == "Mi reflexión" and c["it"][0]["p"] == "Lo enlazo con Tetlock", "apartado, nota propia y comentario se guardan solos")
        # subir el apartado al principio
        hid = c["it"][2]["id"]
        pg.click(f"[data-iid='{hid}'] [data-cdmov='-1']"); pg.wait_for_timeout(300); pg.click(f"[data-iid='{hid}'] [data-cdmov='-1']"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>cdTodos()[0].it[0].k") == "h", "el apartado sube al principio")
        ok(pg.evaluate(f"()=>document.activeElement&&document.activeElement.closest('[data-iid=\"{hid}\"]')!==null"), "el foco se queda en el elemento movido")
        foto(pg, f"v311-cuaderno-{esq}")
        axe(pg, "#vista", "un cuaderno")
        # exportar a Markdown
        with pg.expect_download() as d:
            pg.evaluate("()=>{navigator.canShare=null}"); pg.click("[data-cdexp=md]")
        md = open(d.value.path(), encoding="utf-8").read()
        ok(md.startswith("# Pensamiento probabilístico") and "## Sesgos" in md and "> — El cisne negro" in md and "**Comentario:** Lo enlazo con Tetlock" in md and "Mi reflexión" in md, "el Markdown lleva título, apartado, cita con su libro, comentario y nota")
        with pg.expect_download() as d:
            pg.click("[data-cdexp=docx]")
        ok(d.value.suggested_filename.replace("_", " ").startswith("Cuaderno - Pensamiento") and os.path.getsize(d.value.path()) > 2000, f"se exporta a Word ({d.value.suggested_filename}, {os.path.getsize(d.value.path())} bytes)")
        # si se borra el subrayado, el cuaderno conserva el texto
        mid = pg.evaluate("()=>cdTodos()[0].it.find(x=>x.k==='m').m")
        pg.evaluate(f"()=>DB.cambiarMarcas([],['{mid}'])"); pg.evaluate("()=>{CD.mm=null;cdPinta()}"); pg.wait_for_timeout(500)
        ok(pg.locator(".cd-m").first.locator(".hint").count() == 1 and "probabilidad" in pg.locator(".cd-q").first.inner_text(), "sin el subrayado, el fragmento sigue con su texto")
        # va en la copia y se fusiona sin perder lo añadido en otro sitio
        j = pg.evaluate("()=>datosCopia().then(j=>({n:(j.cuad||[]).length,d:!!j.disps}))")
        ok(j["n"] == 1, "los cuadernos van en la copia de seguridad")
        r = pg.evaluate("""()=>{const c=cdTodos()[0],otro=JSON.parse(JSON.stringify(c));
          otro.it.push({k:'n',id:'iz',a:c.mod+5000,x:'añadida en el iPad'});otro.mod=c.mod-1000;   // cambio más viejo, pero con algo añadido después
          cdFusiona([otro,{id:'cnuevo',t:'Del Mac',d:'',it:[],f:1,mod:Date.now()}],{});
          const l=cdTodos();return [l.length,l.find(x=>x.id===c.id).it.some(x=>x.id==='iz')]}""")
        ok(r == [2, True], f"fusión: llega el cuaderno nuevo y no se pierde lo añadido ({r})")
        r = pg.evaluate("()=>{cdFusiona([],{cnuevo:Date.now()+10});return cdTodos().length}")
        ok(r == 1, "un cuaderno borrado en otro dispositivo se borra aquí")
        # búsqueda: también en los cuadernos
        pg.evaluate("()=>irVista('buscar')"); pg.fill("#b-buscar", "reflexión"); pg.wait_for_timeout(900)
        ok(pg.locator("[data-btcua]").count() == 1, "Buscar encuentra el cuaderno")
        pg.click("[data-btcua]"); pg.wait_for_timeout(600)
        ok(pg.locator("#cd-t").count() == 1, "y lo abre")

        print("  -- añadir desde el lector y enlazar entre libros --")
        pg.evaluate("id=>{location.hash='#leer/'+id}", L1); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
        pg.evaluate("()=>{const m=(MARC.get(2)||[])[0];if(m)editarMarca(m)}"); pg.wait_for_timeout(500)
        ok(pg.locator("#sheet [data-x=cuaderno]").count() == 1, "la hoja del subrayado tiene «A un cuaderno»")
        pg.click("#sheet [data-x=cuaderno]"); pg.wait_for_timeout(400)
        axe(pg, "#sheet", "añadir a un cuaderno")
        pg.locator("#sheet [data-cdel]").first.click(); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>cdTodos()[0].it.filter(x=>x.k==='m').length") >= 2, "se añade al cuaderno desde el lector")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800)
        pg.evaluate("()=>{NG.pest='res';irVista('notas')}"); pg.wait_for_timeout(700)
        pg.evaluate("()=>{NG.libro='b2';ngPinta()}"); pg.wait_for_timeout(300)
        pg.locator("[data-ngm]").first.click(); pg.wait_for_timeout(300)
        a = pg.locator(".nt.ng.ab").get_attribute("data-id")
        pg.click("[data-ntrelotro]"); pg.wait_for_timeout(600)
        pg.select_option("#cde-l", "b3"); pg.wait_for_timeout(300); pg.locator(".cde-i input").first.check(); pg.click("[data-cde-ok]"); pg.wait_for_timeout(700)
        r = pg.evaluate(f"()=>DB.get('marcas','{a}').then(async m=>{{const o=await DB.get('marcas',m.rel[0]);return [o.libro,(o.rel||[]).includes('{a}')]}})")
        ok(r == ["b3", True], f"enlace entre notas de dos libros, en los dos sentidos ({r})")
        ok("Superforecasting" in pg.locator(".nt.ng.ab [data-ntrelj]").first.inner_text(), "el enlace dice de qué libro es")
        axe(pg, "#vista", "nota con enlace a otro libro")

        print("  -- estado de la sincronización --")
        pg.evaluate("""()=>{NUBE.conf={url:'http://127.0.0.1:9',token:'x',v:1,pv:1};NUBE.sucio=false;store.set('bib.nube-sucio',0);store.set('bib.nube-fallo',null);store.set('bib.nube-ultima',Date.now()-300000);
          dispsFusiona({a1:{n:'iPad',t:Date.now()-3600e3,ver:'3.10'},a2:{n:'Mac del despacho',t:Date.now()-864e5*2,ver:'3.11'}},{});irVista('inicio')}"""); pg.wait_for_timeout(500)
        t = pg.locator("#ini-nube").inner_text()
        ok("Sincronizado hace 5 min" in t and "iPad" in t and "Mac del despacho" in t, f"Inicio dice cuándo se sincronizó y con qué dispositivos ({t!r})")
        pg.evaluate("()=>{store.set('bib.nube-sucio',1);nubeChips()}")
        ok("por subir" in pg.locator("#ini-nube").inner_text(), "avisa de cambios por subir")
        pg.evaluate("()=>{store.set('bib.nube-sucio',0);store.set('bib.nube-fallo',{t:Date.now()-864e5*2,tipo:'red',m:''});nubeChips()}")
        ok("Sin sincronizar desde" in pg.locator("#ini-nube").inner_text(), "avisa si lleva tiempo sin sincronizar")
        pg.evaluate("()=>{store.set('bib.nube-fallo',null);nubeChips()}")
        pg.route("http://127.0.0.1:9/**", lambda r: r.abort())
        pg.click("#ini-nube [data-nubechip]"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>[...document.querySelectorAll('#sheet details.aj-d')].some(d=>d.open&&d.textContent.includes('Dispositivos conectados'))"), "al tocarlo se abre Ajustes › Sincronizar")
        ok(pg.locator("#n-disps li").count() == 3, "salen este dispositivo y los otros dos")
        axe(pg, "#sheet", "Ajustes › Sincronizar")
        pg.fill("#n-nombre", "iPhone de Carlos"); pg.click("[data-x=n-nombre]"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>dispsTodos()[DISP_ID].n") == "iPhone de Carlos", "se puede poner nombre a este dispositivo")
        pg.locator("[data-x=n-olvida]").first.click(); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>Object.keys(dispsTodos()).length") == 2, "se puede quitar uno de la lista")
        r = pg.evaluate("()=>{const id=Object.keys(store.get('bib.disps-borr',{}))[0];dispsFusiona({[id]:{n:'Viejo',t:1000}},{});const a=!dispsTodos()[id];dispsFusiona({[id]:{n:'Vuelve',t:Date.now()+50}},{});return [a,!!dispsTodos()[id]]}")
        ok(r == [True, True], f"lo quitado no vuelve con datos viejos, sí si vuelve a sincronizarse ({r})")
        ok(not errores, f"sin errores de JavaScript {errores}")
        ctx.close()
    b.close()
print("\nTodo bien." if not fallos else f"\n{len(fallos)} FALLOS")
exit(1 if fallos else 0)
