
from selenium import webdriver
from selenium.webdriver.firefox.service import Service as FirefoxService
from selenium.webdriver.firefox.options import Options
from bs4 import BeautifulSoup
from requisitos import parsear_seguro
import time

URL_CARRERAS = {
    "DIE": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=15",
    "DCC": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=41"
}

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

    # Esperar un momento a que cargue el HTML (puedes ajustar el tiempo si es lento)
    time.sleep(2)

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
        requisitos_dd = obtener_dd_por_dt(ficha, "Requisitos")
        requisitos = parsear_seguro(requisitos_dd)

        if codigo and nombre and creditos:
            ramo = {
                "codigo": codigo,
                "nombre": nombre,
                "creditos": creditos,
                "url_programa": url_programa,
                "semestre": input(f"Ingrese el semestre del ramo {nombre} (1-11): "),  # Solicitar al usuario el semestre
                "requisitos": requisitos
            }
            ramos.append(ramo)

    return ramos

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

    # Esperar un momento a que cargue el HTML (puedes ajustar el tiempo si es lento)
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

ramos = extraer_ramos_desde_url(URL_CARRERAS["DIE"])
for ramo in ramos:
    print(ramo)




