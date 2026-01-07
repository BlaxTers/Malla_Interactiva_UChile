
from selenium import webdriver
from selenium.webdriver.firefox.service import Service as FirefoxService
from selenium.webdriver.firefox.options import Options
from bs4 import BeautifulSoup
from requisitos import parsear_seguro
import time
import requests
import json

URL_CARRERAS = {
    "DIE": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=15",
    "DCC": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=41"
}

CATALOGO_BASE_URL = "https://ucampus.uchile.cl/m/fcfm_catalogo/"

def extraer_ramos_desde_url(url):
    """
    Extrae los ramos desde la malla de UCampus dado el URL de la carrera.
    
    Parámetros:
        url (str): URL de la malla curricular (por ejemplo, para Computación).
        geckodriver_path (str): Ruta al ejecutable de geckodriver.
    
    Retorna:
        List[dict]: Lista de ramos con su código, nombre, créditos y URL del programa.
    """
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

    ramos = []
    for ficha in fichas:
        # Obtener el código del ramo
        codigo_id = ficha.get("id")
        codigo = codigo_id if codigo_id and not codigo_id.startswith("plan") else ""

        # Si comienza con "plan" o no tiene código, lo dejamos vacío
        if not codigo:
            # Si el ID comienza con "plan", es un ramo electivo (AUN NO IMPLEMENTADO)
            ELECTIVO = codigo_id if codigo_id and codigo_id.startswith("plan") else ""

        # Obtener los créditos
        creditos_tag = ficha.select_one("span.creditos")
        creditos = int(creditos_tag.text.strip().split()[0]) if creditos_tag else 0

        # Obtener el nombre (solo el texto plano sin el link "¡Búscalo!")
        nombre_tag = ficha.select_one("span.nombre h2")
        nombre = nombre_tag.contents[0].strip() if nombre_tag else ""

        # Obtener el enlace al programa (PDF)
        pdf_link_tag = ficha.select_one("a[href*='programa?bajar=1']")
        url_programa = pdf_link_tag['href'] if pdf_link_tag else ""

        # Requisitos
        requisitos = obtener_dd_por_dt(ficha, "Requisitos")

        if codigo and nombre and creditos:
            ramo = {
                "codigo": codigo,
                "nombre": nombre,
                "creditos": creditos,
                "url_programa": url_programa,
                "semestre": input(f"Ingrese el semestre del ramo {nombre} (1-11): "),  # Solicitar al usuario el semestre (no puedo extraerlo directamente xF)
                "requisitos": requisitos
            }
            ramos.append(ramo)

    return ramos


def _obtener_opciones_select(soup, select_id):
    select = soup.find("select", id=select_id)
    if not select:
        return []
    opciones = []
    for opt in select.find_all("option"):
        value = opt.get("value")
        label = opt.get_text(strip=True)
        if value:
            opciones.append({"value": value, "label": label})
    return opciones


def _parsear_semestre_label(label):
    # Ejemplos: "2025 Primavera", "2024 Otoño", "2023 Verano"
    partes = label.split()
    if not partes:
        return None, None
    try:
        year = int(partes[0])
    except ValueError:
        return None, None
    estacion = "".join(partes[1:]) if len(partes) > 1 else ""
    return year, estacion


def _parsear_ramo_div(ramo_div, meta):
    objeto = ramo_div.find("div", class_="objeto")
    if not objeto:
        return None

    codigo = objeto.get("id", "").strip()
    nombre_raw = objeto.get_text(strip=True)
    nombre = nombre_raw
    # Muchas veces el texto viene como "Nombre del ramo CC1234"; quitamos el código al final
    if codigo and nombre_raw.endswith(codigo):
        nombre = nombre_raw[:-len(codigo)].rstrip(" -:·")

    acordeon = ramo_div.find("div", class_="accordion")
    info = {"Programa": "", "Créditos": "", "Requisitos": "", "Equivalencias": ""}
    if acordeon:
        for dt in acordeon.find_all("dt"):
            titulo = dt.get_text(strip=True)
            dd = dt.find_next_sibling("dd")
            if not dd:
                continue
            valor = dd.get_text(" ", strip=True)
            if titulo == "Programa":
                link = dd.find("a")
                info["Programa"] = link.get("href") if link else valor
            elif titulo == "Créditos":
                info["Créditos"] = valor
            elif titulo == "Requisitos":
                info["Requisitos"] = "" if valor.lower() == "no tiene" else valor
            elif titulo == "Equivalencias":
                info["Equivalencias"] = valor

    try:
        creditos = int(info["Créditos"].split()[0]) if info["Créditos"] else 0
    except ValueError:
        creditos = 0

    return {
        "codigo": codigo,
        "nombre": nombre,
        "creditos": creditos,
        "url_programa": info["Programa"],
        "requisitos": info["Requisitos"],
        "equivalencias": info["Equivalencias"],
        "estacion": meta.get("estacion"),
        "anio": meta.get("anio"),
        "semestre_valor": meta.get("semestre_valor"),
        "departamento": meta.get("departamento")
    }


def _fetch_catalogo_page(semestre_value, depto_value):
    params = {"semestre": semestre_value, "depto": depto_value, "force": 0}
    resp = requests.get(CATALOGO_BASE_URL, params=params, timeout=20)
    resp.raise_for_status()
    return BeautifulSoup(resp.text, "html.parser")


def extraer_catalogo_ultimos_semestres(desde_anio=2023):
    """
    Recorre todos los departamentos y semestres desde `desde_anio` hasta el actual,
    extrayendo los ramos visibles en el catálogo de UCampus.

    Retorna: lista de dicts con
        codigo, nombre, creditos, url_programa, requisitos, equivalencias, estacion, anio, semestre_valor, departamento
    """
    primera = _fetch_catalogo_page("20252", "5")  # sem/depto iniciales sólo para leer opciones
    semestres = _obtener_opciones_select(primera, "semestre")
    deptos = _obtener_opciones_select(primera, "depto")

    # Filtrar semestres por año
    semestres_filtrados = []
    for s in semestres:
        anio, estacion = _parsear_semestre_label(s["label"])
        if anio and anio >= desde_anio:
            semestres_filtrados.append({**s, "anio": anio, "estacion": estacion})

    resultados = []

    for sem in semestres_filtrados:
        for depto in deptos:
            soup = _fetch_catalogo_page(sem["value"], depto["value"])
            for ramo_div in soup.find_all("div", class_="ramo"):
                ramo = _parsear_ramo_div(ramo_div, {
                    "estacion": sem.get("estacion"),
                    "anio": sem.get("anio"),
                    "semestre_valor": sem.get("value"),
                    "departamento": depto.get("label")
                })
                if ramo:
                    resultados.append(ramo)

    return resultados


def guardar_ramos_json(ramos, ruta):
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(ramos, f, ensure_ascii=False, indent=2)

def sintetizar_ramos_json(ramos):
    hash = {}
    sintetizado = []
    for ramo in ramos:
        if ramo.get("codigo", "") not in hash:
            hash[ramo.get("codigo", "")] = [ramo]
        else:
            hash[ramo.get("codigo", "")].append(ramo)
    for codigo in hash:
        primero = hash[codigo][0]
        sintetizado.append({
            "codigo": primero.get("codigo", ""),
            "nombre": primero.get("nombre", ""),
            "creditos": primero.get("creditos", 0),
            "url_programa": primero.get("url_programa", ""),
            "requisitos": primero.get("requisitos", ""),
            "equivalencias": primero.get("equivalencias", ""),
            "semestres": list(set([f"{r.get('estacion', '')}" for r in hash[codigo]])),
            "ultimo_anio": max([r.get("anio", 0) for r in hash[codigo]])
        })
    return sintetizado

def obtener_dd_por_dt(ficha, titulo):
    """Busca el <dd> correspondiente a un <dt> específico dentro de una ficha"""
    for col in ficha.select("dl.prop div.col"):
        dt = col.find("dt")
        dd = col.find("dd")
        if dt and dt.text.strip() == titulo and dd:
            return dd.text.strip()
    return None

def extraer_electivos_desde_url(url):
    """
    Extrae los ramos electivos desde la malla de UCampus dado el URL de la carrera.
    
    Parámetros:
        url (str): URL de la malla curricular (por ejemplo, para Computación).
    
    Retorna:
        List[dict]: Lista de ramos electivos con su código y nombre.
    """
    # Configuración de Firefox en modo headless (sin interfaz)
    options = Options()
    options.add_argument("--headless")  # modo oculto

    # Iniciar el navegador Firefox
    driver = webdriver.Firefox(service=FirefoxService(), options=options)
    driver.get(url)

    # Esperar un momento a que cargue el HTML
    time.sleep(2)

    # Obtener el HTML de la página ya cargada
    html = driver.page_source
    driver.quit()  # Cerrar navegador

    # Parsear el HTML con BeautifulSoup
    soup = BeautifulSoup(html, 'html.parser')

    # Buscar todos los divs con clase 'ficha'
    fichas = soup.find_all("div", class_="ficha")

    electivos = []
    for ficha in fichas:
        # Obtener el código del electivo
        codigo_id = ficha.get("id")
        if not codigo_id or not codigo_id.startswith("plan"):
            continue
        id = codigo_id

        # Obtener los créditos totales del bloque electivo
        creditos_tag = ficha.select_one("span.creditos")
        creditos = int(creditos_tag.text.strip().split()[0]) if creditos_tag else 0

        # Obtener el nombre (solo el texto plano sin el link "¡Búscalo!")
        nombre_tag = ficha.select_one("span.nombre h2")
        nombre = nombre_tag.contents[0].strip() if nombre_tag else ""

        if id and nombre and creditos:
            ramo = {
                "id": id,
                "nombre": nombre,
                "creditos": creditos,
            }
            electivos.append(ramo)

    return electivos


'''
if __name__ == "__main__":
    # Ejemplo: extraer todo el catalogo desde 2023 y guardarlo
    ramos_catalogo = extraer_catalogo_ultimos_semestres(desde_anio=2023)
    guardar_ramos_json(ramos_catalogo, "catalogo_ramos.json")
    print(f"Guardados {len(ramos_catalogo)} ramos en catalogo_ramos.json")
'''

if __name__ == "__main__":
    # Cargar el catálogo
    with open("catalogo_ramos.json", "r", encoding="utf-8") as f:
        ramos_catalogo = json.load(f)
    
    # Sintetizar
    ramos_sintetizados = sintetizar_ramos_json(ramos_catalogo)
    
    # Guardar
    guardar_ramos_json(ramos_sintetizados, "catalogo_ramos_sintetizado.json")
    print(f"Guardados {len(ramos_sintetizados)} ramos sintetizados")




