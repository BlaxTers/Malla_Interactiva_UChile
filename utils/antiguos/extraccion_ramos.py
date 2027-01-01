
from selenium import webdriver
from selenium.webdriver.firefox.service import Service as FirefoxService
from selenium.webdriver.firefox.options import Options
from bs4 import BeautifulSoup
import time
import json
import os
import re
import sys

# Para encontrar lo que está en utils/apoyo
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from apoyo.utils import quitar_tildes
from extraer_semestres_web import get_semestres_desde_web


# Cargar carreras y armar un diccionario extendido para búsqueda por código y por número
try:
    from apoyo.carreras import Carreras
except ImportError:
    Carreras = []

# Diccionario: codigo -> datos carrera
_CARRERAS_POR_CODIGO = {c['codigo'].upper(): c for c in Carreras}
# Diccionario: carr_codigo (número) -> datos carrera
_CARRERAS_POR_NUMERO = {c['carr_codigo']: c for c in Carreras}

def solicitar_carrera():
    """Solicita una carrera válida al usuario y retorna el diccionario completo de la carrera seleccionada."""
    print("\nCarreras disponibles:")
    for c in Carreras:
        print(f"  - {c['codigo']} ({c['nombre']}) [{c['carr_codigo']}] - {c['categoria']}")
    print("  (También puedes ingresar un carr_codigo numérico)")

    while True:
        entrada = input("\nIngresa el código o número de carrera: ").strip()
        if not entrada:
            print("Debes ingresar un código o número.")
            continue

        entrada_upper = entrada.upper()
        # Buscar por código
        if entrada_upper in _CARRERAS_POR_CODIGO:
            return _CARRERAS_POR_CODIGO[entrada_upper]
        # Buscar por número
        if entrada in _CARRERAS_POR_NUMERO:
            return _CARRERAS_POR_NUMERO[entrada]
        # Si es numérico, construir datos mínimos
        if entrada.isdigit():
            return {
                "codigo": f"CARR_{entrada}",
                "nombre": f"Carrera {entrada}",
                "url": f"https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo={entrada}",
                "carr_codigo": entrada,
                "categoria": "Desconocida"
            }
        print(f"'{entrada}' no está en la lista de carreras conocidas.")
        confirmar = input("¿Continuar de todos modos? (s/n): ").strip().lower()
        if confirmar == 's':
            return {
                "codigo": entrada_upper,
                "nombre": entrada,
                "url": f"https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo={entrada}",
                "carr_codigo": entrada,
                "categoria": "Desconocida"
            }

def extraer_ramos_desde_url(url, catalogo_path="data/catalogo.json", url_semestre = None):
    """
    Extrae los códigos de ramos desde la malla de UCampus y enriquece los datos
    desde el catálogo sintetizado.
    
    Parámetros:
        url (str): URL de la malla curricular (por ejemplo, para Computación).
        catalogo_path (str): Ruta al archivo de catálogo sintetizado.
    
    Retorna:
        dict: {codigo: {codigo, nombre, creditos, url_programa, requisitos, semestre,
                       estaciones, equivalencias, ultimo_anio}}
    """
    # Cargar el catálogo sintetizado
    with open(catalogo_path, "r", encoding="utf-8") as f:
        catalogo = json.load(f)
    
    # Si es una lista, convertir a diccionario (formato antiguo)
    if isinstance(catalogo, list):
        catalogo = {ramo["codigo"]: ramo for ramo in catalogo}
    
    # Configuración de Firefox en modo headless (sin interfaz)
    options = Options()
    options.add_argument("--headless")  # modo oculto

    # Iniciar el navegador Firefox
    driver = webdriver.Firefox(service=FirefoxService(), options=options)
    driver.get(url)

    # Esperar un momento a que cargue el HTML
    time.sleep(1)

    # Obtener el HTML de la página ya cargada
    html = driver.page_source
    driver.quit()  # Cerrar navegador

    # Parsear el HTML con BeautifulSoup
    soup = BeautifulSoup(html, 'html.parser')

    # Buscar todos los divs con clase 'ficha'
    fichas = soup.find_all("div", class_="ficha")

    ramos = {}
    print(f"Encontradas {len(fichas)} fichas de ramos en la malla.")
    for ficha in fichas:
        codigo = ""

        # 1) Intentar extraer desde id (ej: "ramoCC3201", "plan...")
        codigo_id = ficha.get("id", "")
        if codigo_id.startswith("plan"):
            continue
        if codigo_id.startswith("ramo") and len(codigo_id) > 4:
            codigo = codigo_id[4:].strip().upper()

        # 2) Fallback: extraer desde cabecera visual del código
        if not codigo:
            codigo_tag = ficha.select_one("span.codigo h2")
            if codigo_tag:
                codigo_txt = codigo_tag.get_text(strip=True).upper()
                # Mantener formato típico de códigos FCFM (letras+números+letras opcionales)
                match = re.match(r"^[A-Z]{2,}\d+[A-Z0-9]*$", codigo_txt)
                if match:
                    codigo = codigo_txt

        if not codigo:
            continue

        # Buscar en el catálogo
        if codigo in catalogo:
            ramo_catalogo = catalogo[codigo]
            
            # Pedir al usuario el semestre
            nombre = ramo_catalogo.get("nombre", "")
            if url_semestre:
                # Detectar mención automáticamente si existe en el nombre de la carrera
                nombre_mencion = None
                if "mención" in nombre.lower():
                    import re
                    match = re.search(r"mención ([^,]+)", nombre, re.IGNORECASE)
                    if match:
                        nombre_mencion = match.group(1).strip()
                semestres_extraidos = get_semestres_desde_web(url_semestre, nombre_mencion=nombre_mencion)
                semestre = semestres_extraidos.get(codigo, None)
                if semestre is None:
                    print(f"Semestre no encontrado para ramo {nombre} ({codigo}) en la URL proporcionada.")
                    semestre = input(f"Ingrese el semestre del ramo {nombre} (1-11) (0 si no aplica): ")
                    while not (semestre.isdigit() and 0 <= int(semestre) <= 11):
                        print("Semestre inválido. Intente nuevamente.")
                        semestre = input(f"Ingrese el semestre del ramo {nombre} (1-11): (0 si no aplica) ")
                    if int(semestre) == 0:
                        continue
            else:
                semestre = input(f"Ingrese el semestre del ramo {nombre} (1-11) (0 si no aplica): ")
                while not (semestre.isdigit() and 0 <= int(semestre) <= 11):
                    print("Semestre inválido. Intente nuevamente.")
                    semestre = input(f"Ingrese el semestre del ramo {nombre} (1-11): (0 si no aplica) ")
                if int(semestre) == 0:
                    continue
            ramos[codigo] = {
                "codigo": codigo,
                "nombre": nombre,
                "creditos": ramo_catalogo.get("creditos", 0),
                "url_programa": ramo_catalogo.get("url_programa", ""),
                "semestre": semestre,
                "requisitos": ramo_catalogo.get("requisitos"),
                "estaciones": ramo_catalogo.get("estaciones", []),
                "equivalencias": ramo_catalogo.get("equivalencias", ""),
                "ultimo_anio": ramo_catalogo.get("ultimo_anio", 0)
            }

    return ramos


def guardar_ramos_json(ramos, ruta):
    """Guarda ramos en formato JSON."""
    os.makedirs(os.path.dirname(ruta) or ".", exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(ramos, f, ensure_ascii=False, indent=2)

if __name__ == "__main__":
    carrera = solicitar_carrera()
    print(f"\nExtrayendo ramos de {carrera['nombre']}...")
    print(f"URL: {carrera['url']}")

    while True:
        res = input("¿Quieres extraer los semestres desde la web? (s/n): ").strip().lower()
        if res in ('s', 'n'):
            break
    if res == 's':
        url_semestre = input("Ingrese la URL para extraer los semestres: ").strip()
        ramos = extraer_ramos_desde_url(carrera['url'], url_semestre=url_semestre)
    else:
        ramos = extraer_ramos_desde_url(carrera['url'])
    # Carpeta: data/carreras/{categoria_sin_tilde}/{codigo}
    categoria = quitar_tildes(carrera['categoria']).lower().replace(' ', '_')
    codigo = carrera['codigo']
    carpeta = f"data/carreras/{categoria}/{codigo.lower()}"
    os.makedirs(carpeta, exist_ok=True)

    guardar_ramos_json(ramos, os.path.join(carpeta, "ramos.json"))
    print(f"Guardados {len(ramos)} ramos en {carpeta}/ramos.json")




