#!/usr/bin/env python3
# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
"""Biblioteca · PDF escaneados → PDF con texto (3.2).

Un PDF hecho de fotos de las páginas no tiene texto: en Biblioteca se puede leer, pero no subrayar ni buscar.
Esta herramienta busca esos PDF en una carpeta (por ejemplo, iCloud Drive › Biblioteca) y les pasa el
reconocimiento de texto (OCR) con OCRmyPDF y Tesseract, en el propio ordenador (nada sale de él).
Las páginas se ven igual: solo se les añade, por detrás, una capa de texto invisible.

El PDF nuevo se queda en su sitio con el mismo nombre. El original no se borra: se mueve a la carpeta
«_escaneados originales» (dentro de la carpeta elegida, con las mismas subcarpetas). Biblioteca no mira dentro
de las carpetas que empiezan por «_».

Después, en Biblioteca: abre el PDF (sale el aviso de «PDF escaneado») › «Elegir el PDF con texto…» y elige
el archivo nuevo. Sigues en la misma página, con tus marcadores, colecciones y notas del libro.

Instalar (una vez):
  Mac:      brew install ocrmypdf tesseract-lang
  Windows:  instalar Tesseract (github.com/UB-Mannheim/tesseract/wiki, con el idioma español)
            y Ghostscript; después:  py -m pip install ocrmypdf

Uso:
  python3 pdf_con_texto.py "<carpeta>"            solo dice qué PDF son escaneos (no cambia nada)
  python3 pdf_con_texto.py "<carpeta>" --hacer    les pasa el OCR
  Opciones: --idiomas spa+eng (los de Tesseract; por defecto español e inglés)   --uno <archivo.pdf>
"""
import argparse, os, shutil, subprocess, sys, tempfile

ORIGINALES = "_escaneados originales"


def letras_pdf(ruta, paginas=6):
    """Letras de texto (sin espacios) en las primeras páginas; None si no se puede leer."""
    try:
        from pdfminer.high_level import extract_text  # viene con OCRmyPDF
    except ImportError:
        sys.exit("Falta OCRmyPDF (trae pdfminer). Mira «Instalar» al principio de este archivo.")
    try:
        t = extract_text(ruta, maxpages=paginas) or ""
    except Exception:
        return None
    return len("".join(t.split()))


def es_escaneado(ruta):
    n = letras_pdf(ruta)
    return n is not None and n < 30


def pdfs(carpeta):
    for raiz, dirs, archivos in os.walk(carpeta):
        dirs[:] = sorted(d for d in dirs if not d.startswith((".", "_")))
        for a in sorted(archivos):
            if a.lower().endswith(".pdf") and not a.startswith("."):
                yield os.path.join(raiz, a)


def idiomas_validos(pedidos):
    """Los idiomas pedidos que Tesseract tiene instalados (si no hay ninguno, inglés)."""
    try:
        out = subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True).stdout.split()
    except FileNotFoundError:
        sys.exit("Falta Tesseract. Mira «Instalar» al principio de este archivo.")
    hay = [l for l in pedidos.split("+") if l in out]
    falta = [l for l in pedidos.split("+") if l not in out]
    if falta:
        print("Aviso: Tesseract no tiene " + ", ".join(falta) + " (en el Mac: brew install tesseract-lang).")
    return "+".join(hay) or "eng"


def pasa_ocr(ruta, carpeta, idiomas):
    """OCR de un PDF: el nuevo en su sitio; el original, a «_escaneados originales». Devuelve True si ha ido bien."""
    d = os.path.dirname(ruta)
    fd, tmp = tempfile.mkstemp(suffix=".pdf", dir=d)
    os.close(fd)
    try:
        r = subprocess.run([sys.executable, "-m", "ocrmypdf", "-l", idiomas, "--skip-text", "--output-type", "pdf",
                            "--optimize", "0", "--quiet", ruta, tmp], capture_output=True, text=True)
        if r.returncode != 0 or not os.path.getsize(tmp):
            print("   no ha salido bien: " + (r.stderr.strip().splitlines() or ["error desconocido"])[-1])
            return False
        rel = os.path.relpath(ruta, carpeta)
        dest = os.path.join(carpeta, ORIGINALES, rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        if os.path.exists(dest):
            base, ext = os.path.splitext(dest)
            k = 2
            while os.path.exists(f"{base} ({k}){ext}"):
                k += 1
            dest = f"{base} ({k}){ext}"
        shutil.move(ruta, dest)
        shutil.move(tmp, ruta)
        tmp = None
        n = letras_pdf(ruta) or 0
        print(f"   hecho: {n} letras de texto en las primeras páginas · original en «{os.path.relpath(dest, carpeta)}»")
        return True
    finally:
        if tmp and os.path.exists(tmp):
            try:
                os.remove(tmp)
            except OSError:
                pass


def main():
    ap = argparse.ArgumentParser(description="Busca PDF escaneados y les pasa el reconocimiento de texto (OCR).")
    ap.add_argument("carpeta", help="carpeta con los libros (por ejemplo, iCloud Drive › Biblioteca)")
    ap.add_argument("--hacer", action="store_true", help="pasar el OCR (sin esto, solo se listan)")
    ap.add_argument("--idiomas", default="spa+eng", help="idiomas de Tesseract (por defecto spa+eng)")
    ap.add_argument("--uno", help="solo este archivo (dentro de la carpeta)")
    a = ap.parse_args()
    carpeta = os.path.abspath(os.path.expanduser(a.carpeta))
    if not os.path.isdir(carpeta):
        sys.exit("No existe la carpeta: " + carpeta)
    lista = [os.path.abspath(a.uno)] if a.uno else list(pdfs(carpeta))
    esc = []
    print(f"Mirando {len(lista)} PDF en «{carpeta}»…")
    for p in lista:
        if es_escaneado(p):
            esc.append(p)
            print(" · escaneado: " + os.path.relpath(p, carpeta))
    if not esc:
        print("Ningún PDF escaneado: todos tienen texto.")
        return 0
    if not a.hacer:
        print(f"\n{len(esc)} PDF escaneado(s). Para pasarles el OCR, repite con --hacer.")
        return 0
    idiomas = idiomas_validos(a.idiomas)
    bien = 0
    for k, p in enumerate(esc, 1):
        print(f"[{k}/{len(esc)}] {os.path.relpath(p, carpeta)}")
        bien += pasa_ocr(p, carpeta, idiomas)
    print(f"\nListo: {bien} de {len(esc)} con texto. En Biblioteca, abre cada uno › «Elegir el PDF con texto…».")
    return 0 if bien == len(esc) else 1


if __name__ == "__main__":
    sys.exit(main())
