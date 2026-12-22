# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.23 (auditoría de la 3.22.8): Inicio no se arrastra de lado, las listas recuerdan por dónde ibas, autores por
# apellido, Notas más compacta, el filtro elegido a la vista, letra muy grande, portadas alineadas, Buscar vacío y nombres.
#   python3 -m http.server 8123 &   y   python3 tests/general/v323.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def axe(pg, donde):
    if not os.path.exists(AXE): print("  (sin axe)"); return
    pg.wait_for_timeout(400); pg.add_script_tag(path=AXE)
    v = pg.evaluate("()=>axe.run(document).then(r=>r.violations.map(v=>v.id+': '+v.nodes.slice(0,2).map(n=>n.target.join(' ')).join(' | ')))")
    ok(not v, f"axe sin avisos en {donde} {v}")
PREP = """async()=>{const l=(await DB.todos('libros'))[0],ms=[],col=['amarillo','verde','rosa','azul','linea'];
 for(let i=0;i<60;i++)await DB.put('libros',{...l,id:'z'+i,titulo:i%3?'Libro '+i:'Un título bastante largo que ocupa dos renglones '+i,autor:'Autor '+i,portada:undefined,ultimo:Date.now()-i*36e5-9e6,abierto:i%2===0,prog:i%2?0:20,terminado:0,colecciones:[]});
 for(let i=0;i<200;i++)ms.push({id:'k'+i,libro:i%10?'z'+(i%30):l.id,cap:1,ini:i*3,fin:i*3+10,texto:'Texto de prueba con incertidumbre '+i,color:col[i%5],fecha:Date.now()-i*864e5,nota:i%4?'':'nota',etiq:[]});
 await DB.cambiarMarcas(ms,[],true);await renderBiblio()}"""
ANCHO = "()=>document.documentElement.scrollWidth-document.documentElement.clientWidth"
with sync_playwright() as p:
    b = p.chromium.launch()
    for nom, vp, movil, esq in [("iPhone", {"width": 393, "height": 852}, True, "light"), ("iPhone pequeño", {"width": 375, "height": 667}, True, "dark"), ("ordenador", {"width": 1280, "height": 800}, False, "light")]:
        print(f"== {nom} {esq}")
        ctx = b.new_context(bypass_csp=True, viewport=vp, is_mobile=movil, has_touch=movil, color_scheme=esq, locale="es-ES")
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        pg.goto(URL); pg.wait_for_timeout(700)
        if nom == "iPhone":
            t = pg.inner_text("#inicio"); ok("EPUB, PDF, TXT" in t and "formato EPUB" not in t, "la biblioteca vacía dice todos los formatos")
        pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1)}")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>LIBROS.length>0", timeout=20000); pg.wait_for_timeout(800)
        lid = pg.evaluate("()=>LIBROS[0].id"); pg.evaluate(PREP); pg.wait_for_timeout(500)
        # 1 · nada ensancha la página
        for v in ["inicio", "todo", "notas", "autores", "buscar"]:
            pg.evaluate("v=>irVista(v)", v); pg.wait_for_timeout(500); w = pg.evaluate(ANCHO); ok(w <= 0, f"«{v}» no se puede arrastrar de lado ({w})")
        # 2 · se vuelve al mismo sitio
        for v in ["todo", "notas", "inicio"]:
            pg.evaluate("v=>irVista(v)", v); pg.wait_for_timeout(700)
            pg.evaluate("()=>scrollTo(0,Math.min(900,document.documentElement.scrollHeight-innerHeight-5))"); pg.wait_for_timeout(200); y = pg.evaluate("scrollY")
            pg.evaluate("i=>{location.hash='#leer/'+i}", lid); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(800)
            pg.evaluate("()=>document.querySelector('#lt-top [data-a=salir]').click()"); pg.wait_for_timeout(1500)
            z = pg.evaluate("scrollY"); ok(y > 100 and abs(z - y) < 5, f"al cerrar el libro, «{v}» sigue donde estaba ({y} → {z})")
        nav = "#pestanas" if movil else "#lateral"
        pg.evaluate("()=>irVista('todo')"); pg.wait_for_timeout(300); pg.evaluate("()=>scrollTo(0,700)"); pg.wait_for_timeout(200)
        pg.click(f"{nav} [data-nav=notas]"); pg.wait_for_timeout(500); ok(True, "se cambia a Notas")
        pg.click(f"{nav} [data-nav=todo]"); pg.wait_for_timeout(1200); ok(abs(pg.evaluate("scrollY") - 700) < 5, "al volver a Biblioteca desde otra sección, mismo sitio")
        pg.click(f"{nav} [data-nav=todo]"); pg.wait_for_timeout(1200); ok(pg.evaluate("scrollY") == 0, "tocar la sección en la que estás lleva arriba")
        # 7 · portadas a la misma altura
        r = pg.evaluate("()=>{const f=new Map();document.querySelectorAll('#estante .lib').forEach(e=>{const t=Math.round(e.getBoundingClientRect().top),b=Math.round(e.querySelector('.lib-p').getBoundingClientRect().height+t);if(!f.has(t))f.set(t,new Set());f.get(t).add(b)});return [f.size,Math.max(...[...f.values()].map(s=>s.size))]}")
        ok(r[0] < 60 and r[1] == 1, f"las portadas de cada fila acaban a la misma altura ({r})")
        # 15 y 9
        pg.click("#b-vista"); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>{const s=document.querySelector('#sheet .sheet');return s.innerText.indexOf('Ver como')<s.innerText.indexOf('Elegir varios')}"), "«Ordenar y ver» empieza por lo de ver")
        ok(pg.evaluate("()=>[...document.querySelectorAll('#sheet [data-como],#sheet [data-tam]')].every(b=>b.scrollWidth<=b.clientWidth+1&&b.offsetHeight<50)"), "sus botones, en un renglón")
        axe(pg, "Ordenar y ver"); pg.evaluate("()=>cerrarHoja(true)")
        pg.evaluate("i=>opcionesLibro(i)", lid); pg.wait_for_timeout(400); axe(pg, "la hoja del libro"); pg.evaluate("()=>cerrarHoja(true)")
        # 4 · Notas
        pg.evaluate("()=>irVista('notas')"); pg.wait_for_timeout(700)
        y = pg.evaluate("()=>document.querySelector('.nt.ng').getBoundingClientRect().top"); ok(y < 430, f"en Notas, el primer subrayado empieza arriba ({y:.0f} px)")
        ok(not pg.is_visible("#aviso-copia"), "sin el aviso de copia en Notas")
        pg.click("[data-ngacc]"); pg.wait_for_timeout(400)
        ok(pg.is_visible("[data-ngtemas]") and pg.is_visible("[data-ngcifras]"), "Temas y Cifras, en «···»")
        ok(pg.evaluate("()=>[...document.querySelectorAll('.ng-acc .btn,.ng-acc select,.ng-ag button')].every(e=>e.getBoundingClientRect().right<=innerWidth)"), "el panel «···» cabe a lo ancho")
        axe(pg, "Notas con «···» abierto"); pg.click("[data-ngacc]")
        # 13 · Buscar
        pg.evaluate("()=>irVista('buscar')"); pg.wait_for_timeout(300)
        ok(pg.locator("[data-btrec]").count() == 0 and pg.locator("[data-btir]").count() == 4, "Buscar vacío: cuatro atajos y ninguna reciente")
        pg.fill("#b-buscar", "incertidumbre"); pg.wait_for_timeout(700); pg.press("#b-buscar", "Tab"); pg.fill("#b-buscar", ""); pg.wait_for_timeout(300)
        ok(pg.locator("[data-btrec]").all_inner_texts() == ["incertidumbre"], "lo buscado queda en «Búsquedas recientes»"); axe(pg, "Buscar vacío")
        pg.click("[data-btrec]"); pg.wait_for_timeout(700); ok(pg.locator(".bt-d").count() >= 3, "tocar una reciente la busca")
        pg.fill("#b-buscar", ""); pg.wait_for_timeout(300); pg.click("[data-btrec0]"); ok(pg.locator("[data-btrec]").count() == 0, "«Borrar» las quita")
        pg.click("[data-btir=duda]"); pg.wait_for_timeout(700)
        ok(pg.evaluate("()=>FILTRO.vista==='notas'&&ngVisibles().length===40&&ngVisibles().every(m=>m.color==='rosa')"), "atajo a las dudas de todos los libros"); pg.evaluate("()=>ngPonFiltro({})")
        pg.evaluate("i=>DB.get('libros',i).then(m=>{m.ultimo=Date.now()+1e6;m.prog=5;return DB.put('libros',m)}).then(renderBiblio)", lid); pg.evaluate("()=>irVista('buscar')"); pg.wait_for_timeout(300)
        pg.click("[data-btir=libro]"); pg.wait_for_selector("#bq", timeout=8000); ok(True, "atajo a buscar en el libro que lees"); pg.evaluate("()=>cerrarHoja(true)")
        # 10, 11 y 12 · lector
        pg.wait_for_timeout(300); pg.evaluate("()=>document.getElementById('lector').classList.add('chrome')"); pg.wait_for_timeout(300)
        ok(pg.inner_text("#lt-cap-i").startswith("Índice: "), "«Índice: N de M» en la barra")
        pg.evaluate("()=>{toast('Aviso de prueba');$('#toast').classList.add('arriba')}"); pg.wait_for_timeout(500)
        r = pg.evaluate("()=>[$('#toast').getBoundingClientRect().top,Math.max(...[...document.querySelectorAll('#lt-top button')].map(e=>e.getBoundingClientRect().bottom))]"); ok(r[0] >= r[1] - 1, f"el aviso de arriba no tapa la barra ({r})")
        pg.evaluate("()=>abrirPanel('marcas')"); pg.wait_for_timeout(500)
        ok(pg.inner_text("[data-tab=marcas]") == "Subrayados", "la pestaña se llama como el botón")
        ok(pg.evaluate("()=>{const s=document.querySelector('.tab-s .seg');return s.scrollWidth<=s.clientWidth+1}"), "caben las cinco pestañas")
        ok(not pg.evaluate("()=>/lunes|martes|miércoles|jueves|viernes|sábado|domingo/i.test(document.querySelector('#idx-c').innerText)"), "fechas cortas en el panel"); pg.evaluate("()=>cerrarHoja(true)")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(700)
        # 8 · Estadísticas
        pg.evaluate("()=>{const l={};for(let i=0;i<60;i++){const d=new Date();d.setDate(d.getDate()-i);l[hoyK(d)]=900}store.set('bib.lectura',l);abrirEstadisticas()}"); pg.wait_for_timeout(700)
        m = pg.evaluate("()=>Math.min(...[...document.querySelectorAll('#est svg text')].map(t=>parseFloat(getComputedStyle(t).fontSize)*t.getScreenCTM().a))"); ok(m >= 10.9, f"la letra de los gráficos se lee ({m:.1f} px)")
        axe(pg, "Estadísticas"); pg.evaluate("()=>cerrarHoja(true)")
        if movil:   # 5 y 6
            pg.evaluate("()=>irVista('autores')"); pg.wait_for_timeout(300)
            ok(pg.evaluate("()=>{const r=document.querySelector('#b-cols [aria-pressed=true]').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth}"), "la opción elegida se ve entera")
            pg.evaluate("()=>{PREF.fsApp='xg';aplicaTema();irVista('todo')}"); pg.wait_for_timeout(300)
            ok(pg.evaluate("()=>{const h=$('#v-titulo');return h.offsetHeight<parseFloat(getComputedStyle(h).lineHeight)*1.5}"), "«Biblioteca» en un renglón con la letra muy grande")
            pg.evaluate("()=>irVista('notas')"); pg.wait_for_timeout(500)
            ok(pg.evaluate("()=>[...document.querySelectorAll('.pest-notas button')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth})"), "las cuatro pestañas de Notas se ven")
        if nom == "ordenador":   # 3
            k = pg.evaluate("""()=>Object.fromEntries([['Nassim Nicholas Taleb','es'],['Yuval Noah Harari','es'],['Henry David Thoreau','es'],['Sergio del Molino','es'],['Rudolf von Ihering','es'],['Miguel de Unamuno','es'],['Ana María Matute','es'],['Carmen Martín Gaite','es'],['Gabriel García Márquez','es'],['Gabriel García Márquez','en'],['Juan Ramón Jiménez','es'],['Arthur Conan Doyle','es'],['Ursula K. Le Guin','en'],['Marco Aurelio','es'],['Garfield, Simon','es']].map(([a,i])=>[a+'|'+i,ORDEN.claveAutor({autor:a,idioma:i})]))""")
            esp = {"Nassim Nicholas Taleb|es": "taleb", "Yuval Noah Harari|es": "harari", "Henry David Thoreau|es": "thoreau", "Sergio del Molino|es": "molino", "Rudolf von Ihering|es": "ihering", "Miguel de Unamuno|es": "unamuno", "Ana María Matute|es": "matute", "Carmen Martín Gaite|es": "martin gaite", "Gabriel García Márquez|es": "garcia marquez", "Gabriel García Márquez|en": "garcia marquez", "Juan Ramón Jiménez|es": "jimenez", "Arthur Conan Doyle|es": "conan doyle", "Ursula K. Le Guin|en": "le guin", "Marco Aurelio|es": "marco aurelio", "Garfield, Simon|es": "garfield"}
            for a, v in esp.items(): ok(k[a] == v or k[a].startswith(v + ","), f"{a.split('|')[0]} → {k[a]}")
            ok(pg.evaluate("()=>ORDEN.claveAutor({autor:'Juan Pérez Gil',autorOrden:'Juan Pérez Gil',idioma:'es'})").startswith("perez gil"), "un «file-as» que repite el nombre tal cual no cuenta")
            ok(pg.evaluate("()=>ordenAutor('Pío Baroja Nessi',[{autor:'Pío Baroja Nessi',autorOrden:'Nessi, Pío'},{autor:'Pío Baroja Nessi'}])") == "nessi, pio", "«Autor para ordenar» puesto en un libro vale para el autor entero")
        ok(not errores, f"sin errores {errores[:3]}"); ctx.close()
    b.close()
print("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + " · ".join(fallos)); sys.exit(1 if fallos else 0)
