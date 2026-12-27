# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.8: portada que no se amplía con un toque, capítulo de abajo como el de arriba, velo de las barras,
# «Con títulos» en la biblioteca, portada de título para PDF de solo texto, buscador de Notas, Inicio sin nada empezado,
# Wikipedia en la hoja del subrayado y Estadísticas con «Tu año leyendo».
#   python3 -m http.server 8123 &   y   python3 tests/lector/v380.py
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
WIKI = {"query": {"pages": {"1": {"title": "Guadalquivir", "extract": "El Guadalquivir es un río del sur de España.", "fullurl": "https://es.wikipedia.org/wiki/Guadalquivir"}}}}
with sync_playwright() as p:
    b = p.chromium.launch()
    for esq in ["light", "dark"]:
        print(f"-- {esq} --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True, color_scheme=esq)
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        pedidas = []
        def wiki(r):
            pedidas.append(r.request.url); r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(WIKI))
        pg.route("https://*.wikipedia.org/**", wiki)
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.como','rejilla');store.set('bib.como38',0)}")
        pg.reload(); pg.wait_for_timeout(800)
        ok(pg.evaluate("()=>FILTRO.como") == "titulos", "la cuadrícula sin títulos pasa una vez a «Con títulos»")
        pg.set_input_files("#f-libro", ["tests/datos/prueba.epub", "tests/datos/prueba.pdf"]); pg.wait_for_timeout(4000); pg.evaluate("()=>cerrarHoja(true)")   # 3.27: el resumen de varios libros
        i = pg.evaluate("()=>DB.todos('libros').then(l=>l.find(x=>x.tipo!=='pdf').id)")
        ip = pg.evaluate("()=>DB.todos('libros').then(l=>l.find(x=>x.tipo==='pdf').id)")
        # Inicio sin nada empezado: «Añadidos» antes que los objetivos, que van en una fila, y el botón de Estadísticas
        pg.locator("#pestanas [data-nav=inicio]").click(); pg.wait_for_timeout(1500)
        orden = pg.evaluate("()=>[...document.querySelectorAll('#inicio .ini-sec h2')].map(h=>h.id||h.textContent)")
        ok(orden.index("h-obj") > 0, f"sin nada empezado, los objetivos van después de lo que hay para leer {orden}")
        ok(pg.locator("#inicio .obj-corto").count() == 1, "objetivos en una fila compacta")
        # portada de título para el PDF de solo texto
        pg.wait_for_timeout(1200)
        ok(pg.evaluate("id=>PORTXT[id]===1", ip), "el PDF de solo texto se reconoce")
        ok(pg.locator(f"#inicio [data-abrir='{ip}'] .falsa").count() == 1, "el PDF de solo texto lleva la portada de título y autor")
        ok(pg.evaluate("id=>PORTXT[id]", i) is None, "un EPUB no se mira")
        # Biblioteca con títulos
        pg.locator("#pestanas [data-nav=todo]").click(); pg.wait_for_timeout(1500)
        vis = pg.evaluate("()=>[...document.querySelectorAll('#estante .lib-t')].map(e=>getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>10)")
        ok(vis and all(vis), "en la biblioteca se ven título y autor bajo la portada")
        # Estadísticas
        pg.evaluate("""id=>{const l={};for(let k=0;k<60;k++){const x=new Date(2026,2,1+k);if(k%3)l[hoyK(x)]=(k%50+2)*60}store.set('bib.lectura',l);
          return Promise.all([['amarillo',2],['azul',3]].map(([c,k],n)=>DB.put('marcas',{id:'m'+n,libro:id,cap:k,ini:5,fin:40,texto:n?'Texto largo de una frase subrayada para la prueba de ahora':'Guadalquivir',color:c,nota:'',fecha:new Date(2026,4+n,3).getTime(),incluir:true})))}""", i)
        # Notas: el texto de ayuda cabe
        pg.locator("#pestanas [data-nav=notas]").click(); pg.wait_for_timeout(1200)
        cabe = pg.evaluate("()=>{const q=document.getElementById('ng-q');const c=document.createElement('canvas').getContext('2d');const cs=getComputedStyle(q);c.font=cs.fontSize+' '+cs.fontFamily;return c.measureText(q.placeholder).width<q.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight)}")
        ok(cabe, "el texto de ayuda del buscador de Notas cabe en el iPhone")
        pg.locator("#pestanas [data-nav=inicio]").click(); pg.wait_for_timeout(800)
        pg.evaluate("()=>abrirEstadisticas()"); pg.wait_for_timeout(900)
        t = pg.locator("#est").inner_text()
        ok("2026" in t and "días leídos" in t and "subrayados" in t, "la hoja de Estadísticas sale con el año, los días leídos y los subrayados")
        d = pg.evaluate("()=>{const d=estDatos(2026,ES.marcas);return [d.diasLeidos,d.subs,d.racha,d.porMes[2]>0,d.porMes[0]]}")
        ok(d[0] == 40 and d[1] == 2 and d[2] == 2 and d[3] and d[4] == 0, f"las cuentas del año cuadran {d}")
        ok(pg.locator("#est .est-cal circle:not(.nada)").count() == 40, "un punto por día leído en el calendario")
        ok(pg.locator("#est .est-bar text.v").count() >= 3, "las barras llevan su número")
        axe(pg, "#sheet", f"Estadísticas ({esq})")
        pg.locator("[data-est=tarjeta]").click(); pg.wait_for_timeout(1500)
        px = pg.evaluate("()=>{const c=document.getElementById('est-cv');return [c.width,c.height]}")
        ok(px == [1080, 1350], f"«Tu año leyendo» dibuja la imagen de 1080 × 1350 {px}")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # lector: portada, capítulo abajo y velo
        pg.evaluate("id=>{location.hash='#leer/'+id}", i); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
        pg.evaluate("()=>{lector.irACap(0,'ini');document.getElementById('toast').classList.remove('on')}"); pg.wait_for_timeout(600)
        tiene_img = pg.evaluate("()=>!!document.querySelector('#lt-cols img')")
        if tiene_img:
            pg.mouse.click(196, 426); pg.wait_for_timeout(600)
            ok(pg.evaluate("()=>document.getElementById('lector').classList.contains('chrome')&&document.getElementById('zoom').hidden"), "un toque en la portada saca las barras y no la amplía")
            pg.mouse.click(196, 426); pg.wait_for_timeout(100); pg.mouse.click(196, 426); pg.wait_for_timeout(600)
            ok(pg.evaluate("()=>!document.getElementById('zoom').hidden"), "dos toques en la portada la amplían")
            pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        pg.evaluate("()=>{lector.irACap(2,'ini');document.getElementById('lector').classList.add('chrome')}"); pg.wait_for_timeout(800)
        r = pg.evaluate("()=>[document.getElementById('lt-run-top').textContent,document.getElementById('lt-cap-n').textContent]")
        ok(r[0] in r[1], f"el capítulo de abajo dice lo mismo que el de arriba {r}")
        alto = pg.evaluate("()=>{const t=document.getElementById('lt-top');return parseFloat(getComputedStyle(t,'::after').height)}")
        rh = pg.evaluate("()=>parseFloat(getComputedStyle(document.getElementById('lector')).getPropertyValue('--lrh'))")
        ok(rh > 20 and alto >= rh, f"el velo de las barras cubre un renglón ({alto} ≥ {rh})")
        # Wikipedia en la hoja del subrayado (corto sí, largo no)
        pg.evaluate("()=>editarMarca({id:'m0',cap:2})"); pg.wait_for_timeout(600)
        ok(pg.locator("[data-wiki]").count() == 1, "un subrayado corto lleva el botón de Wikipedia")
        pg.locator("[data-wiki]").click(); pg.wait_for_timeout(800)
        ok("río del sur" in pg.locator(".wiki-r").inner_text() and pedidas and "gsrsearch=Guadalquivir" in pedidas[0], "Wikipedia enseña el principio del artículo")
        pg.locator("[data-wiki-nota]").click(); pg.wait_for_timeout(700)
        ok("Wikipedia" in pg.evaluate("()=>document.getElementById('nota-m').value"), "«Añadir a la nota» lo pone en la nota")
        axe(pg, "#sheet", f"hoja del subrayado con Wikipedia ({esq})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        pg.evaluate("()=>{lector.irACap(3,'ini')}"); pg.wait_for_timeout(500)
        pg.evaluate("()=>editarMarca({id:'m1',cap:3})"); pg.wait_for_timeout(600)
        ok(pg.locator("[data-wiki]").count() == 0, "un subrayado largo no lleva Wikipedia")
        ok(not errores, f"sin errores {errores}")
        ctx.close()
    b.close()
print("FALLOS:", fallos) if fallos else print("TODO BIEN")
raise SystemExit(1 if fallos else 0)
