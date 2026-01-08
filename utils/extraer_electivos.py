"""
Script para extraer bloques de electivos con sus ramos válidos desde UCampus.
Genera electivos_die.json y electivos_dcc.json
"""

from selenium import webdriver
from selenium.webdriver.firefox.service import Service as FirefoxService
from selenium.webdriver.firefox.options import Options
from bs4 import BeautifulSoup
from extraccion_ramos import guardar_ramos_json
import time
import re
import os

URL_CARRERAS = {
    "DIE": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=15",
    "DCC": "https://ucampus.uchile.cl/m/fcfm_catalogo/mallas?carr_codigo=41"
}


def extraer_electivos_desde_url(url):
    """
    Extrae los bloques de electivos y sus ramos válidos desde la malla de UCampus.
    
    Parámetros:
        url (str): URL de la malla curricular de la carrera.
    
    Retorna:
        dict: {id_bloque: {id, nombre, creditos, ramos_validos: [{codigo, nombre, creditos}, ...]}}
    """
    # Configuración de Firefox en modo headless
    options = Options()
    options.add_argument("--headless")

    driver = webdriver.Firefox(service=FirefoxService(), options=options)
    driver.get(url)
    
    time.sleep(2)
    
    # Forzar que todos los <ul> se muestren con JavaScript
    driver.execute_script("""
        var uls = document.querySelectorAll('ul[style*="display:none"]');
        for (var i = 0; i < uls.length; i++) {
            uls[i].style.display = 'block';
        }
    """)
    
    time.sleep(0.5)
    
    html = driver.page_source
    driver.quit()
    
    soup = BeautifulSoup(html, 'html.parser')
    
    fichas = soup.find_all("div", class_="ficha")
    
    electivos = {}
    
    for ficha in fichas:
        codigo_id = ficha.get("id")
        
        # Solo procesar fichas de electivos (comienzan con "plan")
        if not codigo_id or not codigo_id.startswith("plan"):
            continue
        
        # El ID limpio es sin "plan" al inicio
        id_limpio = codigo_id.replace("plan", "", 1)
        
        # Obtener nombre y créditos del bloque
        nombre_tag = ficha.select_one("span.nombre h2")
        nombre = nombre_tag.text.strip() if nombre_tag else ""
        
        creditos_tag = ficha.select_one("span.creditos")
        creditos_text = creditos_tag.text.strip() if creditos_tag else "0"
        creditos = int(creditos_text.split()[0])
        
        # Obtener la lista de ramos válidos
        # El ID del <ul> es "p" + el hash (sin "plan")
        lista_id = "p" + id_limpio
        lista = ficha.find("ul", id=lista_id)
        
        ramos_validos = []
        
        if lista:
            items = lista.find_all("li")
            total_items = len(items)
            
            for item in items:
                # Obtener el texto completo (incluye el <em>)
                texto_completo = item.get_text(strip=True)
                
                # Parsear formato: "CODIGO Nombre del Ramo Xcreditos" (puede no tener espacio antes del número)
                match = re.match(r"^([A-Z0-9-]+)\s+(.+?)(\d+)\s+créditos?", texto_completo)
                
                if match:
                    codigo_ramo = match.group(1)
                    nombre_ramo = match.group(2).strip()
                    creditos_ramo = int(match.group(3))
                    
                    ramos_validos.append({
                        "codigo": codigo_ramo,
                        "nombre": nombre_ramo,
                        "creditos": creditos_ramo
                    })
                else:
                    # Si no hace match, mostrar el texto para debug
                    print(f"No se pudo parsear: {texto_completo[:80]}...")
            
            # Validar que se parsearon todos
            if len(ramos_validos) != total_items:
                print(f"ADVERTENCIA en {id_limpio}: {total_items} items encontrados, solo {len(ramos_validos)} parseados")
            else:
                print(f"✓ {id_limpio}: {len(ramos_validos)}/{total_items} ramos parseados correctamente")
        
        # Guardar el bloque de electivo con ID limpio
        electivos[id_limpio] = {
            "id": id_limpio,
            "nombre": nombre,
            "creditos": creditos,
            "ramos_validos": ramos_validos
        }
    
    return electivos

if __name__ == "__main__":
    # Extraer electivos para DIE
    print("Extrayendo electivos de DIE...")
    electivos_die = extraer_electivos_desde_url(URL_CARRERAS["DIE"])
    
    # Crear carpeta si no existe
    carpeta_die = "data/carreras/die"
    os.makedirs(carpeta_die, exist_ok=True)
    
    guardar_ramos_json(electivos_die, os.path.join(carpeta_die, "electivos.json"))
    print(f"Guardados {len(electivos_die)} bloques de electivos DIE en {carpeta_die}/")
    
    # Extraer electivos para DCC
    print("\nExtrayendo electivos de DCC...")
    electivos_dcc = extraer_electivos_desde_url(URL_CARRERAS["DCC"])
    
    # Crear carpeta si no existe
    carpeta_dcc = "data/carreras/dcc"
    os.makedirs(carpeta_dcc, exist_ok=True)
    
    guardar_ramos_json(electivos_dcc, os.path.join(carpeta_dcc, "electivos.json"))
    print(f"Guardados {len(electivos_dcc)} bloques de electivos DCC en {carpeta_dcc}/")
