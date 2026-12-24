# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pruebas de la 3.23.3: subrayar hasta el final de un párrafo no se pasa al párrafo siguiente, con el dedo a la derecha
# del último renglón o en el hueco; y sí se puede seguir al siguiente metiendo el dedo en él. Páginas, continuo y dos páginas, y PDF.
#   python3 -m http.server 8123 &   y   python3 tests/subrayado/v3233.py
import os, sys
from playwright.sync_api import sync_playwright
URL = os.environ.get("URL", "http://localhost:8123/")
fallos = []
def ok(c, m):
    print(("  ✓ " if c else "  ✗ ") + m)
    if not c: fallos.append(m)
def T(cdp, tipo, x=None, y=None):
    cdp.send("Input.dispatchTouchEvent", {"type": tipo, "touchPoints": [] if tipo == "touchEnd" else [{"x": x, "y": y}]})
def arrastra(pg, cdp, a, z):
    """Con el dedo: la palabra se coge 9 px por encima del contacto (DEDO_Y)."""
    pg.wait_for_timeout(250)
    T(cdp, "touchStart", a[0], a[1] + 9); pg.wait_for_timeout(650)
    for k in range(1, 7): T(cdp, "touchMove", a[0] + (z[0] - a[0]) * k / 6, a[1] + 9 + (z[1] - a[1]) * k / 6); pg.wait_for_timeout(35)
    pg.wait_for_timeout(80)
    T(cdp, "touchEnd"); pg.wait_for_timeout(500)
# final de un párrafo de renglón corto, con otro párrafo debajo, a la vista
CASO = """()=>{const L=lector,f=L.fichas(),bl=i=>L.bk[L.tok.n[i]],V=L.view.getBoundingClientRect(),C=[...L.raiz.getClientRects()];
  for(let k=8;k<f.length-1;k++){const a=f[k],b=f[k+1];if(bl(a.i)===bl(b.i))continue;
    const r=a.r[a.r.length-1],s=b.r[0],c=C.find(q=>r.left>=q.left-1&&r.right<=q.right+1);if(!c)continue;
    if(s.top<r.bottom-2||s.top>r.bottom+80||c.right-r.right<90||r.top<V.top+130||s.bottom>V.bottom-110)continue;
    let j=k;while(j>0&&bl(f[j-1].i)===bl(a.i)&&k-j<9)j--;if(k-j<3)continue;
    const q=f[j].r[0];
    return {ini:L.tok.s[f[j].i],fin:L.tok.e[a.i],a:[(q.left+q.right)/2,(q.top+q.bottom)/2],der:c.right,r:[r.left,r.top,r.right,r.bottom],s:[s.left,s.top,s.right,s.bottom],i2:L.tok.s[b.i],e2:L.tok.e[b.i]}}
  return null}"""
SEL = "()=>{const l=(MARC.get(lector.cap)||[]).filter(m=>m.color);return l.length?{ini:l[0].ini,fin:l[l.length-1].fin,t:l[l.length-1].texto}:null}"
LIMPIA = "async()=>{lector.quitaAsas();await fijarMarcas(lector.cap,[]);lector.setMarcas([]);document.querySelector('#toast').classList.remove('on')}"
with sync_playwright() as p:
    b = p.chromium.launch()
    for nom, vp, cont in (("iPhone, páginas", (390, 844), False), ("iPhone, continuo", (390, 844), True), ("iPad, continuo", (834, 1194), True), ("iPad horizontal, dos páginas", (1194, 834), False)):
        print("-- " + nom)
        ctx = b.new_context(bypass_csp=True, viewport={"width": vp[0], "height": vp[1]}, is_mobile=True, has_touch=True, locale="es-ES")
        pg = ctx.new_page(); pg.on("pageerror", lambda e: ok(False, "error de página: " + str(e))); cdp = ctx.new_cdp_session(pg)
        pg.goto(URL); pg.wait_for_timeout(800)
        pg.evaluate("c=>{store.set('bib.inst-oculto',1);store.set('bib.visto-ayuda',1);store.set('bib.visto-largo',1);PREF.lector.continuo=c}", cont)
        pg.set_input_files("#f-libro", "tests/datos/prueba.epub"); pg.wait_for_function("()=>DB.todos('libros').then(l=>l.length>0)", timeout=20000); pg.wait_for_timeout(2000)
        pg.evaluate("()=>DB.todos('libros').then(l=>{location.hash='#leer/'+l[0].id})")
        pg.wait_for_function("()=>lector&&lector.tok&&!document.querySelector('#lector').hidden", timeout=15000); pg.wait_for_timeout(900)
        pg.evaluate("()=>lector.irACap(3,'ini')"); pg.wait_for_timeout(700)
        k = None
        for _ in range(12):
            k = pg.evaluate(CASO)
            if k: break
            pg.evaluate("()=>lector.sig()"); pg.wait_for_timeout(600)
        ok(bool(k), "hay un párrafo que acaba en renglón corto, con otro debajo")
        if not k: ctx.close(); continue
        r, s = k["r"], k["s"]; my = (r[1] + r[3]) / 2; h = s[3] - s[1]
        der = min(k["der"] - 6, vp[0] - 40)
        for que, z in (("con el dedo a la derecha del final", (der, my)), ("a la derecha y algo por debajo del renglón", (der, r[3] + 2)),
                       ("a la derecha, rozando el párrafo siguiente", (der, s[1] + h * .2)), ("justo en la última palabra", ((r[0] + r[2]) / 2, my))):
            pg.evaluate(LIMPIA); arrastra(pg, cdp, k["a"], z); m = pg.evaluate(SEL)
            ok(m and m["ini"] == k["ini"] and m["fin"] == k["fin"], f"{que}: acaba en el final del párrafo ({m and m['t'][-24:]!r})")
        pg.evaluate(LIMPIA); arrastra(pg, cdp, k["a"], ((s[0] + s[2]) / 2, s[1] + h * .6)); m = pg.evaluate(SEL)
        ok(m and m["fin"] == k["e2"], f"metiendo el dedo en el párrafo siguiente, sigue en él ({m and m['t'][-16:]!r})")
        # hacia arriba, desde el párrafo de abajo
        pg.evaluate(LIMPIA); arrastra(pg, cdp, ((s[0] + s[2]) / 2, (s[1] + s[3]) / 2), (r[0] + 2, my)); m = pg.evaluate(SEL)
        ok(m and m["fin"] == k["e2"] and m["ini"] < k["fin"], "hacia arriba también se pasa al párrafo anterior")
        # el tirador del final
        pg.evaluate(LIMPIA); arrastra(pg, cdp, k["a"], ((r[0] + r[2]) / 2, my)); a = pg.evaluate("()=>{const e=document.querySelector('.asa-fin');if(!e)return null;const r=e.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}")
        if a:
            T(cdp, "touchStart", *a); pg.wait_for_timeout(60)
            for q in range(1, 6): T(cdp, "touchMove", a[0] + (der - a[0]) * q / 5, a[1] + (my + 9 - a[1]) * q / 5); pg.wait_for_timeout(35)
            T(cdp, "touchEnd"); pg.wait_for_timeout(500); m = pg.evaluate(SEL)
        ok(a and m and m["fin"] == k["fin"], "con el tirador del final, tampoco se pasa")
        ctx.close()
    print("-- PDF (cálculo)")
    pg = b.new_page(); pg.goto(URL); pg.wait_for_timeout(600)
    v = pg.evaluate("""()=>{const g=(ini,n,x0,x1,y0)=>({ini,fin:ini+n,x0,x1,y0,y1:y0+12});
      // dos columnas: párrafo (renglón largo y último corto) y otro párrafo pegado debajo; al lado, la otra columna
      const r={geo:[g(0,40,50,250,100),g(41,10,50,100,115),g(52,40,50,250,130),g(93,40,300,500,100),g(134,40,300,500,115),g(175,40,300,500,130)]};
      return [vpLetraFin(r,240,121),vpLetraFin(r,240,128),vpLetraFin(r,75,121),vpLetraFin(r,150,136),vpLetraFin(r,400,121),vpLetra(r,240,128)]}""")
    ok(v[0] == 51 and v[1] == 51, f"a la derecha de un renglón corto, su final ({v[:2]}; antes, {v[5]})")
    ok(v[2] == 46 and v[3] == 72 and v[4] == 154, f"sobre el texto, la letra de siempre, también en la otra columna ({v[2:5]})")
    b.close()
print("FALLOS: " + str(len(fallos)) if fallos else "Todo bien")
sys.exit(1 if fallos else 0)
