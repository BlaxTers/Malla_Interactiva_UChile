
from selenium import webdriver
from selenium.webdriver.firefox.service import Service as FirefoxService
from selenium.webdriver.firefox.options import Options
from bs4 import BeautifulSoup
import time
import json
import os

URL_CARRERAS = {
    "DIE": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=15",
    "DCC": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=41"
}

def extraer_ramos_desde_url(url, catalogo_path="data/catalogo.json"):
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
    for ficha in fichas:
        # Obtener el código del ramo
        codigo_id = ficha.get("id")
        codigo = codigo_id if codigo_id and not codigo_id.startswith("plan") else ""

        # Si comienza con "plan" o no tiene código, lo dejamos vacío (electivos)
        if not codigo:
            continue

        # Buscar en el catálogo
        if codigo in catalogo:
            ramo_catalogo = catalogo[codigo]
            
            # Pedir al usuario el semestre
            nombre = ramo_catalogo.get("nombre", "")
            semestre = input(f"Ingrese el semestre del ramo {nombre} (1-11): ")
            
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
    # Extraer ramos obligatorios para DIE
    print("Extrayendo ramos de DIE...")
    ramos_die = extraer_ramos_desde_url(URL_CARRERAS["DIE"])
    
    # Crear carpeta si no existe
    carpeta_die = "data/carreras/die"
    os.makedirs(carpeta_die, exist_ok=True)
    
    guardar_ramos_json(ramos_die, os.path.join(carpeta_die, "ramos.json"))
    print(f"Guardados {len(ramos_die)} ramos de DIE en {carpeta_die}/")
    
    # Extraer ramos obligatorios para DCC
    print("\nExtrayendo ramos de DCC...")
    ramos_dcc = extraer_ramos_desde_url(URL_CARRERAS["DCC"])
    
    # Crear carpeta si no existe
    carpeta_dcc = "data/carreras/dcc"
    os.makedirs(carpeta_dcc, exist_ok=True)
    
    guardar_ramos_json(ramos_dcc, os.path.join(carpeta_dcc, "ramos.json"))
    print(f"Guardados {len(ramos_dcc)} ramos de DCC en {carpeta_dcc}/")




