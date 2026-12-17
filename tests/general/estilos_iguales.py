# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# 3.11: comprueba que la hoja de estilos partida por componentes (css/) pinta exactamente lo mismo que antes.
# Recorre pantallas (biblioteca, Inicio, Notas, Cuadernos, Buscar, Ajustes, hoja de un libro, lector con sus paneles y Aa,
# resumen y PDF) en móvil y ordenador, claro y oscuro, y guarda el estilo calculado de cada elemento.
#   python3 tests/general/estilos_iguales.py guarda antes.json      (con la versión de referencia servida en URL)
#   python3 tests/general/estilos_iguales.py compara antes.json     (con la versión nueva)
import os, sys, json, hashlib
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
modo, archivo = sys.argv[1], sys.argv[2]
FOTO = """()=>{const out={};const props=[...getComputedStyle(document.body)].filter(p=>!p.startsWith('--')&&!/^(transition|animation)/.test(p));
  const ruta=e=>{const p=[];while(e&&e.nodeType===1&&e!==document.documentElement){let i=0,s=e;while((s=s.previousElementSibling))i++;p.unshift(e.tagName+':'+i+(e.id?'#'+e.id:''));e=e.parentElement}return p.join('>')};
  const vis=e=>{for(let x=e;x;x=x.parentElement){if(x.hidden)return false}return true};
  for(const e of document.querySelectorAll('body *')){if(!vis(e)||e.closest('svg')&&e.tagName!=='svg')continue;const c=getComputedStyle(e);
    out[ruta(e)]=props.map(p=>c.getPropertyValue(p)).join('|')}
  for(const ps of ['::before','::after'])for(const e of document.querySelectorAll('body *')){if(!vis(e))continue;const c=getComputedStyle(e,ps);if(c.content&&c.content!=='none')out[ruta(e)+ps]=props.map(p=>c.getPropertyValue(p)).join('|')}
  return out}"""
PREP = """async()=>{const l=(await DB.todos('libros'))[0];
  await DB.put('libros',{...l,id:'b2',titulo:'El cisne negro',autor:'Nassim Nicholas Taleb',portada:undefined,ed:undefined,sinArchivo:1});
  const ms=[];for(let i=0;i<12;i++)ms.push({id:'k'+i,libro:i%2?'b2':l.id,cap:2,ini:5+i*30,fin:20+i*30,texto:'frase número '+i,color:['amarillo','verde','azul','linea'][i%4],fecha:Date.now()-i*6e4,nota:i%3?'':'nota '+i,etiq:i%4?[]:['tema'],fija:i===1});
  await DB.cambiarMarcas(ms,[]);store.set('bib.cuad',[{id:'c1',t:'Cuaderno',d:'De qué trata',it:[{k:'h',id:'h1',a:1,x:'Apartado'},...ms.slice(0,3).map((m,j)=>({k:'m',id:'i'+j,a:1,m:m.id,l:m.libro,cap:2,ini:m.ini,fin:m.fin,x:m.texto,c:m.color,p:j?'':'comentario'})),{k:'n',id:'n1',a:1,x:'nota'}],f:1,mod:Date.now()}]);
  await renderBiblio();return l.id}"""
res = {}
with sync_playwright() as p:
    b = p.chromium.launch()
    for vp in [(393, 852), (1280, 860)]:
        for esq in ["light", "dark"]:
            ctx = b.new_context(bypass_csp=True, viewport={"width": vp[0], "height": vp[1]}, has_touch=vp[0] < 500, color_scheme=esq, reduced_motion="reduce")
            pg = ctx.new_page()
            pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.copia-pospuesta',Date.now());Date.now=(n=>()=>n)(Date.now())}")
            pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(600)
            lid = pg.evaluate(PREP); pg.wait_for_timeout(500)
            def foto(n):
                pg.evaluate("()=>document.getAnimations().forEach(a=>a.finish())"); pg.wait_for_timeout(250)
                res[f"{vp[0]}-{esq}-{n}"] = {k: hashlib.md5(v.encode()).hexdigest() for k, v in pg.evaluate(FOTO).items()}
            pasos = [("inicio", "()=>irVista('inicio')"), ("todo", "()=>irVista('todo')"), ("lista", "()=>{FILTRO.como='lista';irVista('todo')}"),
                     ("notas", "()=>{FILTRO.como='rejilla';NG.pest='res';irVista('notas')}"), ("notas-ed", "()=>{NG.abierto='k0';ngPinta()}"),
                     ("cuad", "()=>{NG.pest='cua';CD.abierto=null;pintaNotasGlobal(document.querySelector('#estante'))}"), ("cuad1", "()=>{CD.abierto='c1';cdPinta()}"),
                     ("buscar", "()=>{irVista('buscar');FILTRO.q='frase';document.querySelector('#b-buscar').value='frase';pintaEstante()}"),
                     ("ajustes", "()=>{irVista('todo');abrirAjustes();document.querySelectorAll('#sheet details').forEach(d=>d.open=true)}"),
                     ("hoja-libro", "()=>{cerrarHoja(true);document.querySelector('#estante .lib .mas, #estante [data-mas]')?.click()}")]
            for n, js in pasos:
                pg.evaluate(js); pg.wait_for_timeout(700); foto(n)
            pg.evaluate("()=>cerrarHoja(true)")
            pg.evaluate("id=>{location.hash='#leer/'+id}", lid); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1800); foto("lector")
            for n, a in [("p-notas", "p-notas-b"), ("aa", "aa"), ("indice", "indice")]:
                pg.evaluate(f"()=>{{cerrarHoja(true);const b=[...document.querySelectorAll('[data-a=\"{a}\"]')].find(x=>x.offsetParent);if(b)b.click()}}"); pg.wait_for_timeout(800); foto(n)
            pg.evaluate("()=>{cerrarHoja(true);const m=(MARC.get(2)||[])[0];if(m)editarMarca(m)}"); pg.wait_for_timeout(700); foto("hoja-sub")
            pg.evaluate("id=>{cerrarHoja(true);location.hash='#resumen/'+id}", lid); pg.wait_for_timeout(1500); foto("resumen")
            ctx.close()
    b.close()
if modo == "guarda":
    json.dump(res, open(archivo, "w")); print("guardado", len(res), "pantallas", sum(len(v) for v in res.values()), "elementos")
else:
    antes = json.load(open(archivo)); malos = 0
    for k, v in antes.items():
        n = res.get(k, {})
        d = [e for e in v if v[e] != n.get(e)]
        if d: malos += 1; print(f"  ✗ {k}: {len(d)} elementos distintos, p. ej. {d[:3]}")
    print("Todo igual." if not malos else f"{malos} pantallas distintas"); exit(1 if malos else 0)
