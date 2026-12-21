# © 2026 Carlos Moreno Otto. EPUB de prueba con un capítulo muy largo (3.22: desplazamiento). Uso: python3 tests/hacer_epub_largo.py ruta.epub
import sys, importlib.util, random
spec=importlib.util.spec_from_file_location("h",__import__("os").path.join(__import__("os").path.dirname(__file__),"hacer_epub.py")); h=importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
def cap3():
    random.seed(11)
    ps=h.parrafos(900)
    c='<section><h1 id="c3">Capítulo tercero</h1>'
    for i,p in enumerate(ps):
        if i%60==30: c+=f'<p>{p} <a href="notas.xhtml#n1" epub:type="noteref">{i}</a></p>'
        else: c+=f"<p>{p}</p>"
    return h.xhtml("Capítulo 3",c+'</section>')
h.cap3=cap3
h.hacer(sys.argv[1])
