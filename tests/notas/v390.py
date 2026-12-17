# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.9: consultas de Wikipedia guardadas (varios resultados para elegir, el subrayado recuerda su artículo
# también sin conexión, Notas › Wikipedia, señal W en las listas, Glosario del libro, resumen, copia y sincronización).
#   python3 -m http.server 8123 &   y   python3 tests/notas/v390.py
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
def pag(t, x, i): return {"title": t, "extract": x, "index": i, "fullurl": "https://es.wikipedia.org/wiki/" + t.replace(" ", "_")}
TRES = {"query": {"pages": {"1": pag("Mercurio (dios)", "Mercurio es un dios romano del comercio.", 2), "2": pag("Mercurio (planeta)", "Mercurio es el planeta más cercano al Sol.", 1), "3": pag("Mercurio (elemento)", "El mercurio es un metal líquido.", 3)}}}
UNO = {"query": {"pages": {"9": pag("Guadalquivir", "El Guadalquivir es un río del sur de España.", 1)}}}
with sync_playwright() as p:
    b = p.chromium.launch()
    for esq in ["light", "dark"]:
        print(f"-- {esq} --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 393, "height": 852}, has_touch=True, color_scheme=esq)
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        estado = {"red": True, "n": 0}
        def wiki(r):
            estado["n"] += 1
            if not estado["red"]: return r.abort()
            cuerpo = TRES if "Mercurio" in r.request.url else UNO
            r.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body=json.dumps(cuerpo))
        pg.route("https://*.wikipedia.org/**", wiki)
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>store.set('bib.inst-oculto',1)")
        pg.set_input_files("#f-libro", ["tests/datos/prueba.epub"]); pg.wait_for_timeout(3000)
        i = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
        pg.evaluate("""id=>Promise.all([['amarillo',2,'Mercurio'],['azul',2,'Guadalquivir'],['verde',3,'una frase larga que no es un nombre ni un lugar ni nada']].map(([c,k,t],n)=>DB.put('marcas',{id:'m'+n,libro:id,cap:k,ini:5+n*60,fin:5+n*60+t.length,texto:t,color:c,nota:'',fecha:Date.now(),incluir:true})))""", i)
        pg.evaluate("id=>{location.hash='#leer/'+id}", i); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
        pg.evaluate("()=>lector.irACap(2,'ini')"); pg.wait_for_timeout(700)
        # varios resultados: se elige uno y se guarda
        pg.evaluate("()=>editarMarca({id:'m0',cap:2})"); pg.wait_for_timeout(600)
        pg.locator("[data-wiki]").click(); pg.wait_for_timeout(800)
        ops = pg.locator("[data-wiki-elige]")
        ok(ops.count() == 3, "salen tres artículos para elegir")
        ok("planeta" in ops.nth(0).inner_text(), "en el orden de la búsqueda de Wikipedia")
        axe(pg, "#sheet", f"elegir artículo ({esq})")
        ops.nth(0).click(); pg.wait_for_timeout(500)
        w = pg.evaluate("()=>wkTodas()")
        ok(len(w) == 1 and w[0]["t"] == "Mercurio (planeta)" and w[0]["refs"][0]["mid"] == "m0" and w[0]["refs"][0]["libro"] == i, "el artículo elegido se guarda con su subrayado y su libro")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # un solo resultado: se guarda sin preguntar
        pg.evaluate("()=>editarMarca({id:'m1',cap:2})"); pg.wait_for_timeout(600)
        pg.locator("[data-wiki]").click(); pg.wait_for_timeout(800)
        ok(pg.locator("[data-wiki-elige]").count() == 0 and "río del sur" in pg.locator(".wiki-r").inner_text(), "con un solo artículo se enseña y se guarda directamente")
        ok(pg.evaluate("()=>wkTodas().length") == 2, "dos artículos guardados")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
        # sin conexión: el subrayado recuerda su artículo
        estado["red"] = False; antes = estado["n"]
        pg.evaluate("()=>editarMarca({id:'m0',cap:2})"); pg.wait_for_timeout(600)
        ok("planeta más cercano" in pg.locator(".wiki-r").inner_text() and estado["n"] == antes, "el subrayado enseña su artículo sin volver a consultar (sin conexión)")
        # Quitar
        pg.locator("[data-wiki-quita]").click(); pg.wait_for_timeout(400)
        ok(pg.evaluate("()=>!wkDeMarca('m0')&&wkTodas().length===1"), "«Quitar» lo quita de ese subrayado (y el artículo sin subrayados se borra)")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        estado["red"] = True
        pg.evaluate("()=>editarMarca({id:'m0',cap:2})"); pg.wait_for_timeout(500)
        pg.locator("[data-wiki]").click(); pg.wait_for_timeout(700); pg.locator("[data-wiki-elige]").nth(1).click(); pg.wait_for_timeout(400)
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        ok(pg.evaluate("()=>wkDeMarca('m0').t") == "Mercurio (dios)", "y se puede elegir otro")
        # un subrayado largo no ofrece Wikipedia
        pg.evaluate("()=>editarMarca({id:'m2',cap:3})"); pg.wait_for_timeout(500)
        ok(pg.locator("[data-wiki]").count() == 0, "un subrayado largo no lleva Wikipedia")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(300)
        # Glosario en el panel del lector
        pg.evaluate("()=>abrirPanel('glosario')"); pg.wait_for_timeout(600)
        g = pg.locator("#idx-c").inner_text()
        ok("Guadalquivir" in g and "Mercurio (dios)" in g, "el glosario del libro lista sus artículos")
        axe(pg, "#sheet", f"glosario ({esq})")
        pg.locator("[data-gloir]").first.click(); pg.wait_for_timeout(900)
        ok(pg.evaluate("()=>document.getElementById('sheet').hidden"), "«Ir al subrayado» cierra el panel y va a él")
        # resumen con glosario
        md = pg.evaluate("id=>DB.get('libros',id).then(l=>DB.todos('marcas').then(ms=>RESUMEN.aMd(RESUMEN.modelo(l,ms.filter(m=>m.libro===id),{}))))", i)
        ok("## Glosario" in md and "[Guadalquivir](" in md, "el resumen en Markdown lleva el glosario")
        md2 = pg.evaluate("id=>DB.get('libros',id).then(l=>DB.todos('marcas').then(ms=>RESUMEN.aMd(RESUMEN.modelo(l,ms.filter(m=>m.libro===id),{glosario:false}))))", i)
        ok("Glosario" not in md2, "y se puede quitar")
        # Notas › Wikipedia y la W en Resaltados
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(800)
        pg.locator("#pestanas [data-nav=notas]").click(); pg.wait_for_timeout(1200)
        if pg.locator("[data-ngpest=res]").get_attribute("aria-pressed") != "true": pg.locator("[data-ngpest=res]").click(); pg.wait_for_timeout(800)
        ok(pg.locator("#estante .wk-m").count() == 2, "en Resaltados, los subrayados con artículo llevan la W")
        pg.locator("[data-ngpest=wiki]").click(); pg.wait_for_timeout(800)
        ok(pg.locator("#estante .wk-l .nt").count() == 2, "Notas › Wikipedia lista los artículos")
        axe(pg, "#estante", f"Notas › Wikipedia ({esq})")
        pg.locator("#wk-q").fill("españa"); pg.wait_for_timeout(500)
        ok(pg.locator("#estante .wk-l .nt").count() == 1, "el buscador filtra")
        pg.locator("#wk-q").fill(""); pg.wait_for_timeout(500)
        pg.locator("[data-wkab]").first.click(); pg.wait_for_timeout(400)
        ok(pg.locator("[data-wkir]").count() >= 1, "al abrir uno salen «Abrir en Wikipedia» e «Ir al subrayado»")
        pg.locator("[data-wkir]").first.click(); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1200)
        ok(pg.evaluate("()=>!document.getElementById('lector').hidden"), "«Ir al subrayado» abre el libro")
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(600)
        # copia, sincronización y fusión
        r = pg.evaluate("""async()=>{const j=await datosCopia();const m=npPartir(j);const v=JSON.parse(m.get('vocab'));const back=npJuntar(m);
          return [j.wiki.length, !!v.wiki, back.wiki.length, [...m.keys()].every(k=>/^(base|vocab|[di]:[0-9a-f]{1,2})$/.test(k))]}""")
        ok(r == [2, True, 2, True], f"la copia y los paquetes de la sincronización llevan las consultas (en «vocab») {r}")
        f = pg.evaluate("""()=>{const l=wkTodas(),w=l.find(x=>x.t==='Guadalquivir'),ahora=Date.now();
          const otro={...w,mod:w.mod-1000,refs:[...w.refs,{libro:'otro',mid:'mx',t:ahora+5}]};
          const nuevo={id:'w:es:ebro',l:'es',t:'Ebro',x:'Río.',u:'https://es.wikipedia.org/wiki/Ebro',fecha:ahora,mod:ahora,refs:[{libro:'otro',mid:'my',t:ahora}]};
          wkFusiona([otro,nuevo],{});const g=wkTodas();
          wkFusiona([],{[g.find(x=>x.t==='Ebro').id]:Date.now()+10});
          return [g.length, g.find(x=>x.t==='Guadalquivir').refs.map(r=>r.mid).sort().join(','), wkTodas().length]}""")
        ok(f == [3, "m1,mx", 2], f"al fusionar se suman los subrayados nuevos y un borrado posterior borra {f}")
        ok(not errores, f"sin errores {errores}")
        ctx.close()
    b.close()
print("FALLOS:", fallos) if fallos else print("TODO BIEN")
raise SystemExit(1 if fallos else 0)
