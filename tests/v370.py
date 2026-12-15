# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.7: subrayar más fluido. Mientras se arrastra solo se pinta lo nuevo (capa-b; la de los subrayados no se toca),
# aviso al mantener el dedo, lupa, tiradores para alargar o acortar (con su nota), barra del borde y lo mismo en los PDF.
#   python3 -m http.server 8123 &   y   python3 tests/v370.py
import os
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
AXE = os.environ.get("AXE", "node_modules/axe-core/axe.min.js")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def T(cdp, tipo, x=None, y=None):
    cdp.send("Input.dispatchTouchEvent", {"type": tipo, "touchPoints": [] if tipo == "touchEnd" else [{"x": x, "y": y}]})
def fichas(pg):
    return pg.evaluate("()=>lector.fichas().map(x=>({i:x.i,r:x.r.map(r=>[r.left,r.top,r.right,r.bottom])}))")
def c(r): return ((r[0] + r[2]) / 2, (r[1] + r[3]) / 2)
with sync_playwright() as p:
    b = p.chromium.launch()
    for esq in ["light", "dark"]:
        print(f"-- {esq} --")
        ctx = b.new_context(bypass_csp=True, viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, color_scheme=esq, locale="es-ES")
        pg = ctx.new_page(); errores = []; pg.on("pageerror", lambda e: errores.append(str(e)))
        cdp = ctx.new_cdp_session(pg)
        pg.goto(URL); pg.wait_for_timeout(800); pg.evaluate("()=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1);store.set('bib.visto-largo',1)}")
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_timeout(2500)
        i = pg.evaluate("()=>DB.todos('libros').then(l=>l[0].id)")
        pg.evaluate("id=>{location.hash='#leer/'+id}", i); pg.wait_for_selector("#lector:not([hidden])"); pg.wait_for_timeout(1500)
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(600)
        # unos cuantos subrayados ya hechos en el capítulo
        pg.evaluate("""async()=>{const t=lector.tok,l=[];for(let k=40;k<200;k+=6)l.push({id:'v'+k,libro:L.id,cap:3,ini:t.s[k],fin:t.e[k+2],texto:lector.sacar(t.s[k],t.e[k+2]),color:'verde',nota:'',fecha:Date.now(),incluir:true});
          await fijarMarcas(3,l);lector.setMarcas(l)}"""); pg.wait_for_timeout(300)
        pg.evaluate("()=>{const e=document.querySelector('#lt-cols .capa-m i');if(e)e.dataset.testigo='1'}")
        n0 = pg.evaluate("()=>document.querySelectorAll('#lt-cols .capa-m i').length")
        ft = fichas(pg); a = c(ft[5]["r"][0]); z = c(ft[11]["r"][0])
        T(cdp, "touchStart", a[0], a[1]); pg.wait_for_timeout(200)
        ok(pg.evaluate("()=>!!document.querySelector('.espera-sub i')"), "al mantener el dedo, la palabra se empieza a colorear")
        pg.wait_for_timeout(450)
        ok(not pg.evaluate("()=>!!document.querySelector('.espera-sub')") and pg.evaluate("()=>document.querySelectorAll('#lt-cols .capa-b i').length") >= 1, "al empezar a subrayar, el aviso se quita y lo nuevo va en su propia capa")
        for k in range(1, 5): T(cdp, "touchMove", a[0] + (z[0] - a[0]) * k / 4, a[1] + (z[1] - a[1]) * k / 4); pg.wait_for_timeout(40)
        pg.wait_for_timeout(120)
        r = pg.evaluate("()=>({lupa:(()=>{const e=document.querySelector('.lupa-sub');return e&&!e.hidden?e.textContent:''})(),b:(document.querySelector('.lupa-sub b')||{}).textContent||'',n:document.querySelectorAll('#lt-cols .capa-m i').length,t:!!document.querySelector('#lt-cols .capa-m i[data-testigo]')})")
        ok(r["lupa"] and r["b"].strip(), f"lupa encima del dedo con lo subrayado señalado ({r['lupa'][:40]!r})")
        ok(r["n"] == n0 and r["t"], f"mientras se arrastra, los demás subrayados no se vuelven a pintar ({n0} → {r['n']})")
        T(cdp, "touchEnd"); pg.wait_for_timeout(700)
        nueva = pg.evaluate("()=>(MARC.get(3)||[]).find(m=>m.color!=='verde')")
        ok(bool(nueva), f"el subrayado se guarda ({nueva and nueva['texto']!r})")
        ok(pg.evaluate("()=>document.querySelector('.lupa-sub')?document.querySelector('.lupa-sub').hidden:true"), "al soltar, la lupa se quita")
        ok(pg.evaluate("()=>document.querySelectorAll('#lt-cols .asas .asa').length") == 2, "al soltar, salen los dos tiradores")
        if nueva:
            pg.evaluate("id=>{const l=(MARC.get(3)||[]).map(m=>({...m}));l.find(m=>m.id===id).nota='mi nota';return fijarMarcas(3,l).then(()=>lector.setMarcas(l))}", nueva["id"]); pg.wait_for_timeout(200)
            if not pg.evaluate("()=>!!lector.asas"): pg.evaluate("id=>lector.ponAsas(lector.marcas.find(m=>m.id===id))", nueva["id"])
            h = pg.evaluate("()=>{const r=document.querySelector('#lt-cols .asa-fin').getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}")
            ft = fichas(pg); z2 = c(ft[16]["r"][0])
            T(cdp, "touchStart", h[0], h[1]); pg.wait_for_timeout(60)
            for k in range(1, 5): T(cdp, "touchMove", h[0] + (z2[0] - h[0]) * k / 4, h[1] + (z2[1] + 9 - h[1]) * k / 4); pg.wait_for_timeout(40)
            T(cdp, "touchEnd"); pg.wait_for_timeout(700)
            m2 = pg.evaluate("id=>(MARC.get(3)||[]).find(m=>m.id===id)", nueva["id"])
            ok(m2 and m2["fin"] > nueva["fin"] and m2["ini"] == nueva["ini"] and m2["nota"] == "mi nota", f"arrastrar el tirador del final alarga el subrayado y se queda con su nota ({m2 and m2['texto']!r})")
            # un toque en un tirador abre el subrayado
            h = pg.evaluate("()=>{const e=document.querySelector('#lt-cols .asa-ini');if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}")
            if h: T(cdp, "touchStart", h[0], h[1]); T(cdp, "touchEnd"); pg.wait_for_timeout(500)
            ok(h is not None and not pg.evaluate("()=>$('#sheet').hidden"), "un toque en un tirador abre la hoja del subrayado")
            pg.evaluate("()=>cerrarHoja(true)"); pg.wait_for_timeout(300)
        # tocar fuera quita los tiradores sin pasar de página
        pg.evaluate("()=>lector.ponAsas(lector.marcas[0])"); p0 = pg.evaluate("()=>lector.pag")
        T(cdp, "touchStart", 370, 420); T(cdp, "touchEnd"); pg.wait_for_timeout(500)
        ok(not pg.evaluate("()=>!!lector.asas") and pg.evaluate("()=>lector.pag") == p0, "un toque fuera quita los tiradores y no pasa de página")
        # borde: en modo Subrayar, al llegar al borde se ve la barra que se llena y luego pasa de página
        pg.evaluate("()=>{lector.modo='sub'}"); ft = fichas(pg); a = c(ft[30]["r"][0]); p0 = pg.evaluate("()=>lector.pag")
        T(cdp, "touchStart", a[0], a[1]); T(cdp, "touchMove", a[0] + 40, a[1]); T(cdp, "touchMove", 384, a[1]); pg.wait_for_timeout(150)
        ok(pg.evaluate("()=>{const e=document.querySelector('.borde-sub');return !!e&&!e.hidden&&e.classList.contains('va')}"), "en el borde se ve la barra que avisa de que va a pasar")
        pg.wait_for_timeout(900)
        ok(pg.evaluate("()=>lector.pag") == p0 + 1, "y pasa de página")
        T(cdp, "touchEnd"); pg.wait_for_timeout(600); pg.evaluate("()=>{lector.modo='off'}")
        ok(pg.evaluate("()=>{const e=document.querySelector('.borde-sub');return !e||e.hidden}"), "al soltar, la barra del borde se quita")
        # PDF
        pg.evaluate("()=>{location.hash=''}"); pg.wait_for_timeout(600)
        pg.set_input_files("#f-libro", "tests/datos/prueba.pdf"); pg.wait_for_timeout(2500)
        pid = pg.evaluate("()=>DB.todos('libros').then(l=>l.find(x=>x.tipo==='pdf').id)")
        pg.evaluate("()=>store.set('bib.pdf-oferta-texto',1)")
        pg.evaluate("id=>{location.hash='#pdf/'+id}", pid); pg.wait_for_timeout(2500); pg.evaluate("()=>vpIr(1)"); pg.wait_for_timeout(1200)
        w = pg.evaluate("""async()=>{const r=await vpGeo(1),el=VP.els.get(1),cb=el.getBoundingClientRect(),ox=parseFloat(el.style.getPropertyValue('--ox'))||0,oy=parseFloat(el.style.getPropertyValue('--oy'))||0;
          const k=r.t.indexOf('Texto corriente'),bx=vpCajas(r,k,k+5)[0],bz=vpCajas(r,k+16,k+24)[0];
          return [bx.x+cb.left-ox+bx.w/2,bx.y+cb.top-oy+bx.h/2,bz.x+cb.left-ox+bz.w/2,bz.y+cb.top-oy+bz.h/2]}""")
        T(cdp, "touchStart", w[0], w[1] + 6); pg.wait_for_timeout(250)
        ok(pg.evaluate("()=>!!document.querySelector('#visor-pdf .espera-sub i')"), "PDF: al mantener el dedo, la palabra se empieza a colorear")
        pg.wait_for_timeout(400)
        for k in range(1, 4): T(cdp, "touchMove", w[0] + (w[2] - w[0]) * k / 3, w[1] + 6); pg.wait_for_timeout(50)
        pg.wait_for_timeout(100)
        ok(pg.evaluate("()=>VP.els.get(1).querySelectorAll('.vp-prev i').length") >= 1 and pg.evaluate("()=>{const e=document.querySelector('.lupa-sub');return !!e&&!e.hidden}"), "PDF: lo nuevo va en su propia capa y sale la lupa")
        T(cdp, "touchEnd"); pg.wait_for_timeout(800)
        ok(pg.evaluate("()=>vpTodas().length") == 1 and pg.evaluate("()=>document.querySelectorAll('#visor-pdf .asas.fijas .asa').length") == 2, "PDF: el subrayado se guarda y salen los tiradores")
        ok(pg.evaluate("()=>VP.els.get(1).querySelectorAll('.vp-prev i').length") == 0, "PDF: al soltar, la capa de lo nuevo se vacía")
        ok(not errores, f"sin errores {errores[:2]}")
        ctx.close()
    b.close()
print("\n" + ("TODO BIEN" if not fallos else f"FALLAN {len(fallos)}: " + "; ".join(fallos)))
raise SystemExit(1 if fallos else 0)
