# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.32: cambio de año en Inicio y Estadísticas, palabras sueltas al Vocabulario, registro de errores y colecciones en lista en el móvil.
#   AXE=/ruta/a/axe.min.js python3 tests/general/v332.py      (con «python3 -m http.server 8123» en marcha)
import datetime, os, time
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
FOTOS = os.environ.get("FOTOS")
EPUB = os.path.join(os.path.dirname(__file__), "..", "datos", "prueba.epub")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def espera(pg, js, t=30):
    fin = time.time() + t
    while time.time() < fin:
        if pg.evaluate(js): return True
        pg.wait_for_timeout(100)
    raise TimeoutError("espera: " + js)
AX = "async()=>{const r=await axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21aa','wcag22aa','best-practice']});return r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | '))}"
# el libro de verdad (con su texto) y otro en inglés sin archivo; subrayados de una palabra, de varias y con nota
PON = """async()=>{const m=(await DB.todos('libros'))[0],caps=await textoLibro(m),y=new Date().getFullYear()-1,f=new Date(y,5,10).getTime();
  const cap=caps.findIndex(t=>t.length>400),t=caps[cap],ws=[...new Set([...t.matchAll(/(?<=\\s)[a-záéíóúñ]{6,}(?=[\\s,.])/g)].map(x=>x[0]))].slice(0,14);
  const mk=(id,libro,texto,ini,o)=>({id,libro,cap,ini,fin:ini+texto.length,texto,color:'amarillo',nota:'',fecha:f,incluir:true,...o}),ms=[];
  ws.forEach((w,i)=>ms.push(mk('p'+i,m.id,w,t.search(new RegExp('(?<=\\\\s)'+w+'(?=[\\\\s,.])')),i===1?{nota:'mi definición'}:i===2?{fija:true}:{})));
  ms.push(mk('rep',m.id,ws[0],0),mk('may',m.id,'Zeus',0),mk('frase',m.id,'que la vida es lo que pasa por la calle de los libros y las cosas',5),mk('com',m.id,(ws[3]+', ').repeat(3)+'y otras muchas palabras hasta pasar de sesenta letras',5));
  await DB.put('libros',{...m,id:'ing',titulo:'English book',autor:'Ann',idioma:'es',sinArchivo:true,colecciones:['Arte','Derecho › Civil'],ultimo:f});
  ms.push(mk('e1','ing','oblivious,',3),mk('e2','ing','seesaw',9),mk('e3','ing','it is the end of the day and you are with the people that matter',40));
  await DB.cambiarMarcas(ms,[],true);
  store.set('bib.colecciones',['Arte','Derecho','Derecho › Civil','Una colección con un nombre bastante largo, para ver','A','B','C','D','Leídos en 2025','Leídos en 2026']);
  store.set('bib.lectura',{[y+'-06-10']:3600});await renderBiblio();return {ws,frase0:t.slice(ms[0].ini,ms[0].fin)}}"""
VER = "()=>({v:vocTodas(),m:null})"
with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, w, hh, esq in (("iPhone", 390, 844, "light"), ("ordenador", 1180, 820, "dark")):
        print("==", nombre)
        ctx = b.new_context(bypass_csp=True, viewport={"width": w, "height": hh}, color_scheme=esq, reduced_motion="reduce", service_workers="block"); pg = ctx.new_page(); errores = []
        pg.route("**/api.dictionaryapi.dev/**", lambda r: r.fulfill(json=[{"meanings": [{"partOfSpeech": "noun", "definitions": [{"definition": "a test meaning"}]}]}]))
        pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.clock.install(time=datetime.datetime(2027, 1, 2, 10, 0)); pg.clock.resume()
        foto = lambda n: FOTOS and pg.screenshot(path=f"{FOTOS}/{nombre}-{n}.png")
        pg.goto(URL); pg.wait_for_timeout(900); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.copia-pospuesta',Date.now())}")
        pg.set_input_files("#f-libro", EPUB); espera(pg, "()=>LIBROS.length>0"); pg.wait_for_timeout(500)
        pg.evaluate("()=>cerrarHoja(true)"); d = pg.evaluate(PON); pg.add_script_tag(path=AXE)

        print("  -- cambio de año --")
        pg.evaluate("()=>irVista('inicio')"); pg.wait_for_timeout(500)
        ok("Tu año leyendo 2026" in pg.inner_text("#inicio"), "en enero, Inicio ofrece el año anterior")
        ok(pg.evaluate(AX) == [], "axe: Inicio"); foto("inicio")
        pg.click("[data-ini=anio]"); pg.wait_for_timeout(500)
        ok(pg.inner_text("#est .est-anio h3") == "2026" and "1 h" in pg.inner_text("#est"), "«Ver 2026» abre ese año"); foto("anio"); pg.evaluate("()=>cerrarHoja(true)")
        pg.click("[data-ini=estadisticas]"); pg.wait_for_timeout(500)
        ok(pg.inner_text("#est .est-anio h3") == "2026", "con 2027 vacío, Estadísticas se abre en 2026"); pg.evaluate("()=>cerrarHoja(true)")
        pg.evaluate("()=>{const l=LECT.dias();l[hoyK()]=600;store.set('bib.lectura',l)}"); pg.click("[data-ini=estadisticas]"); pg.wait_for_timeout(500)
        ok(pg.inner_text("#est .est-anio h3") == "2027", "con algo leído en 2027, en 2027"); pg.evaluate("()=>cerrarHoja(true)")
        pg.click("[data-ini=anio-x]"); pg.evaluate("()=>pintaInicio()"); pg.wait_for_timeout(200)
        ok(pg.locator(".ini-anio").count() == 0, "el aspa lo quita y no vuelve")
        ok(pg.evaluate("()=>{store.set('bib.anio-visto',0);const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(2027,1,1)}};const h=estAnioAviso();window.Date=D;return h}") == "", "en febrero ya no sale")

        print("  -- colecciones --")
        pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300)
        if nombre == "iPhone":
            ch = pg.evaluate("()=>[...document.querySelectorAll('#b-cols button')].map(b=>b.textContent)")
            ok(ch[1].startswith("Colecciones") and not any("Arte" in c for c in ch), f"un solo botón en la fila ({ch})"); foto("todo")
            r = pg.evaluate("()=>{const r=document.querySelector('[data-cols]').getBoundingClientRect();return [r.right,r.height]}"); ok(r[0] < 390 and r[1] >= 44, "se ve sin deslizar y mide 44 px")
            pg.click("#b-cols [data-cols]"); pg.wait_for_timeout(200)
            ok([x for x in pg.evaluate("()=>[...document.querySelectorAll('#lc h3')].map(x=>x.textContent)")] == ["Tus colecciones", "Por año"], "en grupos")
            ok(pg.evaluate("()=>document.querySelector('[data-lc=\"Leídos en 2026\"]').compareDocumentPosition(document.querySelector('[data-lc=\"Leídos en 2025\"]'))&4"), "el último año, primero")
            ok(pg.evaluate(AX) == [], "axe: lista de colecciones"); foto("colecciones")
            pg.fill("#lc-q", "civíl"); ok(pg.locator("[data-lc]").count() == 1 and "Derecho › Civil" in pg.inner_text("#lc"), "el buscador no mira las tildes y dice dónde está"); pg.fill("#lc-q", "zz"); ok("Ninguna" in pg.inner_text("#lc"), "sin resultados lo dice"); pg.fill("#lc-q", "")
            pg.click("[data-lc='Derecho › Civil']"); pg.wait_for_timeout(300)
            ok(pg.evaluate("()=>FILTRO.col") == "Derecho › Civil" and "Civil" in pg.inner_text("#b-cols [data-cols]") and pg.get_attribute("#b-cols [data-cols]", "aria-pressed") == "true", "abre la colección y el botón lleva su nombre")
            ok(pg.evaluate("()=>document.activeElement.dataset.cols") == "1", "el foco se queda en el botón")
            pg.click("#b-cols [data-cols]"); ok(pg.locator("#lc [aria-current=true]").count() == 1, "la abierta va marcada"); pg.click("[data-lco]"); pg.wait_for_timeout(200); ok(pg.locator("#oc-l").count() == 1, "desde ahí se pueden ordenar"); pg.evaluate("()=>cerrarHoja(true)")
        else: ok(not pg.is_visible("#b-cols") and pg.is_visible("#lat-cols"), "con la barra lateral, todo sigue igual")

        print("  -- palabras sueltas --")
        pg.evaluate("()=>{NG.pest='voc';irVista('notas')}"); espera(pg, "()=>!!document.querySelector('[data-vocpal]')")
        ok("17 palabras sueltas" in pg.inner_text("#voc-pal"), pg.inner_text("#voc-pal").replace("\n", " ")); ok(pg.evaluate(AX) == [], "axe: Vocabulario"); foto("voc")
        pg.click("[data-vocpal]"); espera(pg, "()=>!!document.querySelector('#pal-l li')")
        ok(pg.evaluate("()=>[...document.querySelectorAll('#pal-g button')].map(b=>b.textContent)") == ["Inglés 2", "Castellano 14", "Con mayúscula 1"], "en grupos; el idioma sale de los demás subrayados del libro, no de su ficha")
        ok("oblivious" in pg.text_content("#pal-l") and "oblivious," not in pg.text_content("#pal-l"), "sin los signos de los lados")
        ok(pg.inner_text("[data-pal=ok]") == "Guardar 15 palabras", "marcadas de serie, menos las de mayúscula y la corriente")
        ok(pg.evaluate(AX) == [], "axe: la lista"); foto("palabras")
        pg.click("[data-pall='v:seesaw']"); ok(pg.inner_text("[data-pall='v:seesaw']").startswith("Castellano"), "se puede cambiar de lista")
        pg.click("[data-palg=may]"); ok(pg.is_visible("#pal-may") and not pg.is_checked("[data-pali='v:zeus']"), "«Zeus», aparte y sin marcar")
        pg.click("[data-palg=es]"); ok(pg.evaluate("()=>Math.min(...[...document.querySelectorAll('#pal .btn,#pal label,#pal-g button')].map(x=>x.getBoundingClientRect().height))") >= 44, "todo mide 44 px o más")
        pg.click("[data-palt='0']"); ok(pg.inner_text("[data-pal=ok]") == "Guardar 2 palabras", "No marcar ninguna"); pg.click("[data-palt='1']")
        pg.check("#pal-no"); pg.check("#pal-q"); antes = pg.evaluate("()=>DB.todos('marcas').then(l=>l.map(m=>m.id).sort())")
        pg.click("[data-pal=ok]"); espera(pg, "()=>!PAL.ocupado&&vocTodas().length>0"); pg.wait_for_timeout(300)
        v = {x["id"]: x for x in pg.evaluate("()=>vocTodas()")}; w0, w1 = d["ws"][0], d["ws"][1]
        vid = lambda w: pg.evaluate("w=>vocId(w)", w)
        ok(len(v) == 16 and v["v:oblivious"]["lista"] == "en" and v["v:seesaw"]["lista"] == "es", "guardadas en su lista")
        x = v[vid(w0)]; ok(w0 in x["frase"] and len(x["frase"]) > len(w0) + 15, f"con su frase: «{x['frase']}»"); ok("primeroEl" not in x["frase"], "sin el título de delante")
        ok(w0 in pg.evaluate("async x=>{const c=await textoLibro(LIBROS.find(b=>b.id===x.libro));return c[x.cap].slice(x.fi,x.ff)}", x), "y su sitio en el libro")
        ok(v[vid(w1)]["def"] == "mi definición", "la nota pasa a ser su definición"); ok(v["v:oblivious"]["frase"] == "oblivious", "sin el archivo, la palabra sola")
        ok(pg.evaluate("()=>vocPend(vocTodas().filter(v=>v.lista==='es')).length") == 10, "para repasar entran diez al día")
        q = pg.evaluate("()=>DB.todos('marcas').then(l=>l.map(m=>m.id).sort())")
        ok(q == ["com", "e3", "frase", "may", "p1", "p2"], f"quitados sus subrayados (también el repetido), menos los de nota o esencial ({q})")
        ok(pg.evaluate("()=>PAPEL.todas().then(l=>l.length)") == 15, "van a la Papelera"); ok(pg.evaluate("()=>PAL.n") == 0 and pg.locator("[data-vocpal]").count() == 0, "«Zeus» no se vuelve a proponer")
        pg.click("#toast .toast-act"); espera(pg, "()=>vocTodas().length===0&&PAL.n===17"); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>DB.todos('marcas').then(l=>l.map(m=>m.id).sort())") == antes, "«Deshacer» lo devuelve todo")
        pg.evaluate("()=>abrirPalabras()"); espera(pg, "()=>!!document.querySelector('#pal-l li')"); pg.evaluate("()=>{const t=textoLibro;window.__t=t;textoLibro=async m=>{await new Promise(r=>setTimeout(r,800));return t(m)}}")
        pg.click("[data-pal=ok]"); pg.wait_for_timeout(200); ok(pg.evaluate("()=>!seguroRecargar()"), "mientras guarda, la app no se actualiza"); pg.click("#sheet .xbtn"); espera(pg, "()=>!PAL.ocupado")
        ok(pg.evaluate("()=>vocTodas().length") == 15, "si cierras a medias, se guardan igual"); pg.evaluate("()=>{textoLibro=window.__t;$('#toast').classList.remove('on')}")
        pg.evaluate("()=>{VOC.lista='en';vocPinta();vocRepasar()}"); pg.click("[data-rep=ver]"); espera(pg, "()=>/a test meaning/.test(document.querySelector('#rep').innerText)"); ok(True, "al repasar una en inglés se trae su definición"); pg.evaluate("()=>cerrarHoja(true)")

        print("  -- registro de errores --")
        ok(pg.evaluate("()=>errLista().length") == 0 and not errores, f"ningún error en lo anterior ({errores} {pg.evaluate('()=>errLista()')})")
        pg.evaluate("()=>{setTimeout(()=>Promise.reject(new TypeError('prueba rota')),10);setTimeout(()=>{const e=new Error('x');e.name='AbortError';Promise.reject(e)},20);setTimeout(()=>{const s=document.createElement('script');s.src='js/no-existe.js?r=1';document.head.append(s)},40)}"); pg.add_script_tag(content="null.nada"); pg.wait_for_timeout(700); pg.add_script_tag(content="throw new Error('otra')"); pg.wait_for_timeout(200)
        l = pg.evaluate("()=>errLista()"); ok(len(l) == 4 and any("prueba rota" in x["m"] for x in l) and any("no-existe.js" in x["m"] for x in l) and not any("http" in x["m"] + x["s"] + x["p"] for x in l), f"se apuntan, sin direcciones y sin lo cancelado ({[x['m'] for x in l]})")
        ok(all(x["v"] == pg.get_attribute("meta[name=app-version]", "content") and x["en"] == "biblioteca" for x in l), "con la versión y la pantalla")
        pg.evaluate("()=>{ERR.ult=''}"); pg.add_script_tag(content="throw new Error('otra')"); pg.wait_for_timeout(200); ok(any(x["n"] == 2 for x in pg.evaluate("()=>errLista()")), "los repetidos se cuentan")
        pg.evaluate("()=>{for(let i=0;i<60;i++)errApunta('Error: n'+i,'a.js:'+i,'')}"); ok(pg.evaluate("()=>errLista().length") == 30, "como mucho, los 30 últimos")
        pg.evaluate("()=>{store.set('bib.diag',[{t:Date.now(),tipo:'paron',ms:900,que:'x',en:'lector'}]);abrirAjustes()}"); pg.wait_for_timeout(300)
        det = pg.locator("#sheet details.aj-d", has=pg.locator("[data-diag]")); ok("30 errores y 1 parón" in det.locator("summary").inner_text(), "Ajustes dice cuántos hay"); det.locator("summary").click(); ok(pg.evaluate(AX) == [], "axe: Ajustes")
        t = pg.evaluate("()=>diagTexto()"); ok("error · " in t and "parón de 0,9 s" in t, "el texto que se copia lleva los dos"); pg.click("[data-diag=borrar]"); ok(pg.evaluate("()=>diagCuenta()") == 0 and "Vacío" in det.locator("summary").inner_text(), "«Borrar registro» vacía los dos")
        ctx.close()
    b.close()
print("\nTodo bien." if not fallos else f"\n{len(fallos)} FALLOS")
exit(1 if fallos else 0)
