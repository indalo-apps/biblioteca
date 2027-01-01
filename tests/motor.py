# © 2026 Carlos Moreno Otto. Todos los derechos reservados.
# Pasa una prueba hecha para Chromium con otro motor (3.32): python3 tests/motor.py webkit tests/biblioteca/v331.py
# WebKit es el motor de Safari. Cada contexto lleva su perfil en disco: en el modo privado, WebKit no deja guardar archivos en IndexedDB
# y no se puede añadir ningún libro. Ve la maquetación y los fallos del motor; no ve el dedo ni la inercia del iPad.
import os, runpy, sys, tempfile
from playwright.sync_api import Playwright
MOTOR, PRUEBA = sys.argv[1], sys.argv[2]
CHROMIUM = Playwright.chromium
class Navegador:   # lo que las pruebas usan de un navegador, abriendo un perfil nuevo en cada contexto
    def __init__(self, tipo): self.tipo, self.ctx, self.version = tipo, [], ""
    def new_context(self, **k):
        k.pop("permissions", None)   # WebKit no los conoce (portapapeles)
        k.setdefault("service_workers", "allow" if "v320" in PRUEBA else "block")   # con él, las respuestas simuladas (pg.route) no llegan; v320 lo prueba
        c = self.tipo.launch_persistent_context(tempfile.mkdtemp(), **k); self.ctx.append(c); return c
    def new_page(self, **k): return self.new_context(**k).new_page()
    def close(self):
        for c in self.ctx:
            try: c.close()
            except Exception: pass
class Tipo:
    def __init__(self, tipo): self.tipo = tipo
    def launch(self, **k): return Navegador(self.tipo)
    def launch_persistent_context(self, d, **k): k.pop("args", None); k.pop("permissions", None); return self.tipo.launch_persistent_context(d, **k)
    @property
    def executable_path(self): return self.tipo.executable_path
if MOTOR != "chromium": Playwright.chromium = property(lambda self: Tipo(getattr(self, MOTOR)))
else: Playwright.chromium = property(lambda self: Tipo(CHROMIUM.fget(self)))   # para probar este archivo sin WebKit
os.environ["MOTOR"] = MOTOR
sys.argv = [PRUEBA]; sys.path.insert(0, os.path.dirname(os.path.abspath(PRUEBA)))
runpy.run_path(PRUEBA, run_name="__main__")
