# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 2.36: papelera de subrayados y notas, citas para hoy en Inicio, ancho de la línea en el iPad
# y autores sin el año pegado.
#   python3 tests/v235.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, sel, donde):
    if not os.path.exists(AXE): print("  (sin axe: " + AXE + ")"); return
    pg.add_script_tag(path=AXE)
    v = pg.evaluate("s=>axe.run(s).then(r=>r.violations.map(v=>v.id+': '+v.nodes.length))", sel)
    ok(not v, f"axe sin avisos en {donde} {v}")
def nueva(b, vp, tema="light"):
    pg = b.new_context(bypass_csp=True, viewport=vp, color_scheme=tema, has_touch=True).new_page()
    pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e)))
    pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
    pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(500)
    return pg
def abre_libro(pg):
    pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
    pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(500)

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- autores ----------
    print("  -- autores --")
    pg = nueva(b, {"width": 1280, "height": 900})
    casos = pg.evaluate("""()=>["Pankaj Garg 2019","Ana Pérez (2019)","Garg, 2019","Garfield, Simon","Ana López 2001; Juan Ruiz 1999","Ramón y Cajal","1999","Louis 1915-2001","VV. AA."].map(limpiaAutor)""")
    ok(casos == ["Pankaj Garg", "Ana Pérez", "Garg", "Garfield, Simon", "Ana López; Juan Ruiz", "Ramón y Cajal", "", "Louis", "VV. AA."], f"limpiaAutor quita el año y deja lo demás ({casos})")
    r = pg.evaluate("""async()=>{const l=(await DB.todos('libros'))[0];
        const a={...l,id:'a1',autor:'Pankaj Garg 2019'},b2={...l,id:'a2',autor:'Juan 2020',ed:{t:1,f:{autor:'Juan 2020'},o:{}}};
        await DB.put('libros',a);await DB.put('libros',b2);store.set('bib.autores-v',0);await migrarAutores();
        const x=await DB.get('libros','a1'),y=await DB.get('libros','a2');return [x.autor,y.autor,store.get('bib.autores-v',0),(LIBROS.find(m=>m.id==='a1')||{}).autor]}""")
    ok(r[0] == "Pankaj Garg" and r[3] == "Pankaj Garg", f"los libros que ya estaban quedan sin el año ({r})")
    ok(r[1] == "Juan 2020", "lo escrito a mano en «Datos del libro» no se toca")
    ok(r[2] == 1, "la limpieza se hace una sola vez")
    ok(pg.evaluate("()=>fichaDe({id:'z',autor:'María Ruiz 2018'},{}).autor") == "María Ruiz", "las fichas que llegan de otro dispositivo también se limpian")
    # 2.36.1: un libro quitado antes y vuelto a traer (importado con fecha de adición antigua) no se vuelve a quitar al sincronizar
    r = pg.evaluate("""async()=>{const l=(await DB.todos('libros'))[0],t=Date.now();
        await DB.put('libros',{...l,id:'q1',anadido:1e12,alta:t});await DB.put('libros',{...l,id:'q2',anadido:1e12,alta:0});
        await fusionarDatos({app:'biblioteca',version:5,libros:[],marcas:[],borradas:{},quitados:{},fuera:{q1:t-5000,q2:t-5000}});
        return [!!(await DB.get('libros','q1')),!!(await DB.get('libros','q2'))]}""")
    ok(r == [True, False], f"un libro que volvió a entrar después de quitarlo se queda; uno que no, se quita ({r})")
    pg.context.close()

    for nombre, vp, tema in (("iPhone claro", {"width": 393, "height": 852}, "light"), ("iPhone oscuro", {"width": 393, "height": 852}, "dark")):
        print("  --", nombre, "--")
        pg = nueva(b, vp, tema)
        ok(pg.evaluate("()=>VERSION") >= "2.36", "versión 2.36 o posterior")
        abre_libro(pg)
        pg.evaluate("()=>{const c=capitulosNav()[2];return irA(c.cap,c.off,true)}"); pg.wait_for_timeout(700)
        # ---------- papelera ----------
        pg.evaluate("""async()=>{const i=lector.primeroEn(lector.pag)+20,s=lector.tok.s,e=lector.tok.e;window.__i=i;
            await aplicarMarca(lector.cap,s[i],e[i+6],'amarillo');await aplicarMarca(lector.cap,s[i+30],e[i+36],'azul')}""")
        pg.wait_for_timeout(300)
        # alargar el amarillo (se junta con el de antes): no va a la papelera
        pg.evaluate("async()=>{const i=window.__i,s=lector.tok.s,e=lector.tok.e;await aplicarMarca(lector.cap,s[i+4],e[i+12],'amarillo')}"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.length)") == 0, "juntar o alargar un subrayado no llena la papelera")
        # nota en el azul y borrarlo
        pg.evaluate("""async()=>{const m=(MARC.get(lector.cap)||[]).find(x=>x.color==='azul');m.nota='Mi nota importante';await DB.cambiarMarcas([{...m}],[]);await recargaMarcasLector();
            const z=(MARC.get(lector.cap)||[]).find(x=>x.color==='azul');await aplicarMarca(lector.cap,z.ini,z.fin,null)}""")
        pg.wait_for_timeout(400)
        pp = pg.evaluate("()=>PAPEL.todas().then(l=>l.map(x=>[x.m.color,x.m.nota]))")
        ok(pp == [["azul", "Mi nota importante"]], f"lo borrado va a la papelera, con su nota ({pp})")
        ok(pg.evaluate("()=>(MARC.get(lector.cap)||[]).map(x=>x.color).join()") == "amarillo", "en el libro ya no está")
        # desde Notas
        pg.evaluate("()=>{location.hash='';}"); pg.wait_for_timeout(500)
        pg.evaluate("()=>irVista('notas')"); pg.wait_for_timeout(700)
        ok(pg.locator("[data-ngpapel]").count() == 1 and "1 borrado" in pg.locator("[data-ngpapel]").inner_text(), "Notas enseña «Papelera · 1 borrado» al final")
        pg.locator("[data-ngpapel]").tap(); pg.wait_for_timeout(500)
        ok(pg.locator("#sheet .pp-i").count() == 1, "la papelera lista lo borrado")
        txt = pg.locator("#sheet .pp-i").inner_text()
        ok("Mi nota importante" in txt and "quedan 30 días" in txt and "borrado hoy" in txt, "con su nota, cuándo se borró y los días que quedan")
        bt = pg.evaluate("()=>[...document.querySelectorAll('#sheet .pp-i .btn, #sheet [data-pptodo], #sheet [data-ppvaciar]')].map(b=>{const r=b.getBoundingClientRect();return Math.min(r.width,r.height)})")
        ok(all(x >= 44 for x in bt), f"botones de 44 pt ({bt})")
        axe(pg, "#sheet", "la papelera")
        pg.screenshot(path=f"/tmp/v235_papelera_{nombre.replace(' ','_')}.png")
        pg.locator("#sheet .pp-i .btn").tap(); pg.wait_for_timeout(600)
        r = pg.evaluate("()=>DB.todos('marcas').then(l=>l.map(x=>x.color+':'+(x.nota||'')).sort().join('|'))")
        ok("azul:Mi nota importante" in r, f"Recuperar lo devuelve, con su nota ({r})")
        ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.length)") == 0, "y sale de la papelera")
        ok(pg.evaluate("()=>DB.todos('marcas').then(l=>{const m=l.find(x=>x.color==='azul');return !store.get('bib.borradas',{})[m.id]&&m.mod>Date.now()-60000})"), "vuelve como cambio nuevo (viaja a los demás dispositivos)")
        ok(pg.locator("#sheet .vacio").count() == 1, "la papelera queda vacía")
        pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
        # Deshacer: lo que vuelve no se queda en la papelera
        pg.evaluate("async()=>{const m=(await DB.todos('marcas')).find(x=>x.color==='azul');await DB.cambiarMarcas([],[m.id]);await DB.cambiarMarcas([{...m}],[])}"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.length)") == 0, "lo deshecho no se queda en la papelera")
        # vaciar (con confirmación) y desde Ajustes
        pg.evaluate("async()=>{const m=(await DB.todos('marcas')).find(x=>x.color==='azul');await DB.cambiarMarcas([],[m.id])}"); pg.wait_for_timeout(200)
        pg.evaluate("()=>abrirAjustes()"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{const d=[...document.querySelectorAll('#sheet details.aj-d')].find(d=>d.querySelector('.aj-t').textContent==='Papelera');d.open=true}")
        ok(pg.locator("#sheet [data-x=papelera]").inner_text().strip().endswith("(1)"), "Ajustes › Papelera con la cuenta")
        pg.locator("#sheet [data-x=papelera]").tap(); pg.wait_for_timeout(500)
        pg.locator("#sheet [data-ppvaciar]").tap(); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.length)") == 1, "vaciar pide confirmación")
        pg.locator("#sheet [data-ppvaciar]").tap(); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.length)") == 0, "y luego la vacía")
        pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
        # caducado: más de 30 días fuera
        pg.evaluate("async()=>{await PAPEL.guarda([{id:'viejo',libro:'x',cap:0,ini:0,fin:1,texto:'hola',color:'amarillo'}]);const d=await new Promise(r=>{const q=indexedDB.open('biblioteca-papelera');q.onsuccess=()=>r(q.result)});const t=d.transaction('m','readwrite'),s=t.objectStore('m');s.getAll().onsuccess=e=>e.target.result.forEach(x=>{x.t=Date.now()-31*864e5;s.put(x)});await new Promise(r=>t.oncomplete=r)}")
        ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.length)") == 0, "lo de hace más de 30 días se borra solo")
        # ---------- citas para hoy ----------
        pg.evaluate("""async()=>{const l=(await DB.todos('libros'))[0],ahora=Date.now(),ms=[];
            for(let k=0;k<12;k++)ms.push({id:'c'+k,libro:l.id,cap:2,ini:k*10,fin:k*10+5,texto:'Cita número '+k+' que es lo bastante larga para salir en Inicio como cita del día.',color:['amarillo','verde','azul'][k%3],nota:'',fecha:ahora-(60+k)*864e5,incluir:true});
            await DB.cambiarMarcas(ms,[],true);store.set('bib.citas-dia',{})}""")
        pg.evaluate("()=>irVista('inicio')"); pg.wait_for_timeout(900)
        c1 = pg.evaluate("()=>[...document.querySelectorAll('.ini-cita')].map(b=>b.dataset.iniIr)")
        ok(len(c1) == 3 and all(x.startswith("c") for x in c1), f"Inicio enseña tres citas antiguas ({c1})")
        pg.evaluate("()=>pintaInicio()"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>[...document.querySelectorAll('.ini-cita')].map(b=>b.dataset.iniIr)") == c1, "son las mismas durante el día")
        pg.locator("[data-ini=citas]").tap(); pg.wait_for_timeout(700)
        c2 = pg.evaluate("()=>[...document.querySelectorAll('.ini-cita')].map(b=>b.dataset.iniIr)")
        ok(len(c2) == 3 and c2 != c1, f"«Otras tres» las cambia ({c2})")
        ok(pg.evaluate("()=>document.querySelector('.ini-cita').getBoundingClientRect().height>=44"), "cada cita se puede tocar (44 pt)")
        ok(pg.evaluate("()=>[...document.querySelectorAll('.ini-cita')].every(b=>b.querySelector('small').textContent.length>3)"), "cada cita dice su libro (no solo el color)")
        axe(pg, "#inicio", "Inicio con citas")
        pg.screenshot(path=f"/tmp/v235_inicio_{nombre.replace(' ','_')}.png", full_page=True)
        pg.locator(".ini-cita").first.tap()
        pg.wait_for_function("()=>lector&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(600)
        ok(pg.evaluate("()=>lector.cap") == 2, "tocar una cita abre su libro en su sitio")
        pg.context.close()

    # ---------- ancho de la línea ----------
    for nombre, vp in (("iPad vertical", {"width": 820, "height": 1180}), ("Mac", {"width": 1440, "height": 900})):
        print("  --", nombre, "--")
        pg = nueva(b, vp)
        pg.evaluate("()=>{PREF.lector.dos=false;guardaPref()}")
        abre_libro(pg)
        def letras():
            return pg.evaluate("""()=>{const c=document.createElement('canvas').getContext('2d'),p=document.querySelector('#lt-cols p')||document.querySelector('#lt-cols');
                const cs=getComputedStyle(p);c.font=cs.fontSize+' '+cs.fontFamily;const t='La lectura es a la mente lo que el ejercicio es al cuerpo, decía Addison, y conviene no olvidarlo.';
                return Math.round(lector.W/(c.measureText(t).width/t.length))}""")
        n0 = letras()
        ok(55 <= n0 <= 75, f"Cómoda: unas 65 letras por línea ({n0})")
        pg.evaluate("()=>{PREF.lector.ancho=2;guardaPref();aplicaPrefLector(true)}"); pg.wait_for_timeout(500)
        n2 = letras()
        ok(n2 > n0, f"Media: más ancha ({n2})")
        pg.evaluate("()=>{PREF.lector.ancho=0;guardaPref();aplicaPrefLector(true)}"); pg.wait_for_timeout(400)
        pg.evaluate("()=>abrirTexto()"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{const d=document.querySelector('#sheet details[data-sec=texto]');d.open=true}"); pg.wait_for_timeout(200)
        ok(pg.locator("#sheet [data-anc]").count() == 3, "Aa › «Ancho de la línea» con tres opciones")
        pg.locator("#sheet [data-anc='1']").click(); pg.wait_for_timeout(500)
        ok(pg.evaluate("()=>PREF.lector.ancho") == 1 and pg.locator("#sheet [data-anc='1']").get_attribute("aria-pressed") == "true", "se elige «Ancha»")
        axe(pg, "#sheet", "Aa")
        pg.context.close()
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
