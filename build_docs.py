import os
import shutil
import subprocess
import sys
import hashlib
import re
import glob

PUBLIC_FILES = ["index.html", "listado.html", "multimalla.html", "malla.html"]
PUBLIC_FOLDERS = ["static", "data"]

docs_dir = "docs"

# 0. Generar bundle consolidado de data (si falla, seguir con el build normal)
try:
    subprocess.run([sys.executable, "build_data_bundle.py"], check=True)
except Exception as error:
    print(f"⚠ No se pudo generar data_bundle.json: {error}")

# 1. Borrar carpeta docs si ya existe
if os.path.exists(docs_dir):
    shutil.rmtree(docs_dir)

# 2. Crear carpeta docs nueva
os.makedirs(docs_dir)

# 3. Copiar archivos públicos
for file in PUBLIC_FILES:
    if os.path.exists(file):
        shutil.copy(file, docs_dir)

# 4. Copiar carpetas públicas
for folder in PUBLIC_FOLDERS:
    if os.path.exists(folder):
        shutil.copytree(folder, os.path.join(docs_dir, folder))

# 5. Cache busting: calcular hash del contenido de todos los JS y CSS fuente
def _compute_asset_hash():
    hasher = hashlib.md5()
    for pattern in ["static/js/*.js", "static/css/*.css"]:
        for path in sorted(glob.glob(pattern)):
            with open(path, "rb") as f:
                hasher.update(f.read())
    return hasher.hexdigest()[:8]

version = _compute_asset_hash()

def _inject_version_html(html_path):
    """Añade ?v=VERSION a todos los src/href de JS y CSS en el HTML."""
    with open(html_path, "r", encoding="utf-8") as f:
        content = f.read()
    content = re.sub(
        r'((?:src|href)="static/(?:js|css)/[^"?]+\.(?:js|css))(?:\?[^"]*)?(")',
        rf'\1?v={version}\2',
        content
    )
    with open(html_path, "w", encoding="utf-8") as f:
        f.write(content)

def _inject_version_js(js_path):
    """Añade ?v=VERSION a todos los import relativos dentro de un JS."""
    with open(js_path, "r", encoding="utf-8") as f:
        content = f.read()
    # Cubre: from './foo.js'  e  import('./foo.js')
    content = re.sub(
        r"((?:from\s+|import\()['\"]\.\/[^'\"?]+\.js)(?:\?[^'\"]*)?(['\"])",
        rf"\1?v={version}\2",
        content
    )
    with open(js_path, "w", encoding="utf-8") as f:
        f.write(content)

# Inyectar versión en los HTML copiados a docs/
for file in PUBLIC_FILES:
    dest = os.path.join(docs_dir, file)
    if os.path.exists(dest):
        _inject_version_html(dest)

# Inyectar versión en los JS copiados a docs/static/js/
for js_file in glob.glob(os.path.join(docs_dir, "static/js/*.js")):
    _inject_version_js(js_file)

print(f"✔ Carpeta 'docs/' generada correctamente. (assets v={version})")
