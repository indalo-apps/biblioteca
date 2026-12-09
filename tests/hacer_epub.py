# © 2026 Carlos Moreno Otto. Genera un EPUB de prueba (texto inventado) para las pruebas automáticas.
import zipfile, io, sys, random
from PIL import Image, ImageDraw
random.seed(7)
FRASES = [
 "La luz de la tarde entraba por la ventana y dibujaba un rectángulo dorado sobre la mesa de madera.",
 "Nadie sabía con certeza cuándo había llegado el viajero, pero todos coincidían en que traía una maleta pesada.",
 "El método consiste en observar primero, medir después y dibujar solo cuando se comprende la forma.",
 "Aprender a ver es, en el fondo, aprender a desconfiar de lo que creemos saber de antemano.",
 "Las ciudades se parecen a los libros: se leen despacio, y cada calle es una frase que conviene releer.",
 "Había dejado de llover y el aire olía a tierra mojada, a pan recién hecho y a promesas sin cumplir.",
 "Conviene anotar la fecha, el lugar y la hora, porque la memoria acaba inventando lo que olvida.",
 "No hay regla sin excepción, ni excepción que no termine convirtiéndose en regla para otros.",
 "Un contrato es, ante todo, la memoria escrita de una confianza que todavía no ha sido puesta a prueba.",
 "Cuando el río baja crecido, los puentes de piedra parecen más viejos y más sabios que de costumbre.",
]
def parrafos(n, extra=""):
    out=[]
    for i in range(n):
        k=random.randint(3,6)
        out.append(" ".join(random.sample(FRASES,k)))
    return out
def xhtml(titulo, cuerpo):
    return f'''<?xml version="1.0" encoding="utf-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="es"><head><title>{titulo}</title><link rel="stylesheet" href="estilo.css"/><style>p{{color:red}}</style><script>alert(1)</script></head><body>{cuerpo}</body></html>'''
def cap1():
    ps=parrafos(14)
    c='<h1 id="c1">Capítulo primero</h1>'
    c+="".join(f"<p>{p}</p>" for p in ps[:5])
    c+='<p><span class="vc">Una nota</span> al margen<sup class="nref"><a href="notas.xhtml#n1" epub:type="noteref">1</a></sup> y un enlace <a href="https://example.com/x">externo</a>.</p>'
    c+='<img src="img/figura.png" alt="Figura de prueba"/>'
    c+="".join(f"<p>{p}</p>" for p in ps[5:])
    return xhtml("Capítulo 1",c)
def cap2():
    c='<h1 id="c2">Capítulo segundo</h1><h2 id="s21" class="oculto" style="text-align:right;color:green;margin-left:2em;position:absolute">Primera sección</h2>'
    c+="".join(f"<p>{p}</p>" for p in parrafos(10))
    c+='<h2 id="s22">Segunda sección</h2>'
    c+="".join(f"<p>{p}</p>" for p in parrafos(12))
    c+='<blockquote><p>«Quien no sabe lo que busca, no entiende lo que encuentra.»</p></blockquote>'
    c+="".join(f"<p>{p}</p>" for p in parrafos(8))
    return xhtml("Capítulo 2",c)
def cap3():
    c='<section><h1 id="c3">Capítulo tercero</h1>'+"".join(f"<p>{p}</p>" for p in parrafos(16))+'</section>'
    return xhtml("Capítulo 3",c)
notas=xhtml("Notas",'<h1>Notas</h1><p id="n1">Esta es la nota número uno. <a href="cap1.xhtml#c1">Volver</a></p>')
portada=xhtml("Portada",'<div><img src="img/portada.png" alt="Portada"/></div>')
nav='''<?xml version="1.0" encoding="utf-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Índice</title></head><body>
<nav epub:type="toc"><ol>
<li><a href="portada.xhtml">Portada</a></li>
<li><a href="cap1.xhtml">Parte I</a><ol><li><a href="cap1.xhtml#c1">Capítulo primero</a></li><li><a href="cap2.xhtml#c2">Capítulo segundo</a><ol><li><a href="cap2.xhtml#s21">Primera sección</a></li><li><a href="cap2.xhtml#s22">Segunda sección</a></li></ol></li></ol></li>
<li><a href="cap3.xhtml#c3">Capítulo tercero</a></li>
<li><a href="notas.xhtml">Notas</a></li></ol></nav></body></html>'''
opf='''<?xml version="1.0" encoding="utf-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
<dc:identifier id="id">prueba-biblioteca</dc:identifier><dc:title>El método de ver</dc:title><dc:creator>Ana Prueba</dc:creator><dc:language>es</dc:language><meta name="cover" content="portada-img"/></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="portada" href="portada.xhtml" media-type="application/xhtml+xml"/>
<item id="portada-img" href="img/portada.png" media-type="image/png" properties="cover-image"/><item id="fig" href="img/figura.png" media-type="image/png"/>
<item id="c1" href="cap1.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="cap2.xhtml" media-type="application/xhtml+xml"/><item id="c3" href="cap3.xhtml" media-type="application/xhtml+xml"/><item id="notas" href="notas.xhtml" media-type="application/xhtml+xml"/><item id="css" href="estilo.css" media-type="text/css"/></manifest>
<spine><itemref idref="portada"/><itemref idref="c1"/><itemref idref="c2"/><itemref idref="c3"/><itemref idref="notas"/></spine></package>'''
def png(color,txt,size):
    im=Image.new("RGB",size,color); d=ImageDraw.Draw(im); d.rectangle([10,10,size[0]-10,size[1]-10],outline=(255,255,255),width=6); d.text((30,40),txt,fill=(255,255,255)); b=io.BytesIO(); im.save(b,"PNG"); return b.getvalue()
def hacer(ruta):
    with zipfile.ZipFile(ruta,"w") as z:
        z.writestr(zipfile.ZipInfo("mimetype"),"application/epub+zip",compress_type=zipfile.ZIP_STORED)
        z.writestr("META-INF/container.xml",'<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
        z.writestr("OEBPS/content.opf",opf); z.writestr("OEBPS/nav.xhtml",nav)
        z.writestr("OEBPS/portada.xhtml",portada); z.writestr("OEBPS/cap1.xhtml",cap1()); z.writestr("OEBPS/cap2.xhtml",cap2()); z.writestr("OEBPS/cap3.xhtml",cap3()); z.writestr("OEBPS/notas.xhtml",notas)
        z.writestr("OEBPS/estilo.css","p{color:red;font-size:40px}\nh1{text-align:center;margin-top:3em;color:blue;font-family:Comic Sans MS}\n.vc{font-variant:small-caps;font-weight:bold}\nbody{line-height:1.3}\n.oculto{display:none;position:fixed;font-size:2em}\np::before{content:\"X\"}\n@import url(http://example.com/x.css);\nsup.nref{vertical-align:super;font-size:.7em}")
        z.writestr("OEBPS/img/portada.png",png((40,80,120),"EL METODO DE VER",(600,900)))
        z.writestr("OEBPS/img/figura.png",png((120,60,40),"FIGURA",(500,300)))
if __name__=="__main__":
    hacer(sys.argv[1] if len(sys.argv)>1 else "tests/datos/prueba.epub"); print("epub ok")
