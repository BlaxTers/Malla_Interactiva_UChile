"""
Script para extraer las carreras disponibles desde UCampus.
Genera utils/apoyo/carreras.py (para scripts de extracción) y data/carreras.json (para la app web).
"""

import requests
from bs4 import BeautifulSoup
import re
import json
import os

URL_CARRERAS = "https://ucampus.uchile.cl/m/fcfm_catalogo/cursos_por_carreras"
BASE_URL = "https://ucampus.uchile.cl/m/fcfm_catalogo/"


def cargar_carreras_existentes(ruta="utils/apoyo/carreras.py"):
    """Carga las carreras existentes desde carreras.py si existe."""
    if not os.path.exists(ruta):
        return {}
    
    try:
        # Leer el archivo y ejecutar para obtener Carreras
        with open(ruta, "r", encoding="utf-8") as f:
            contenido = f.read()
        
        # Ejecutar en un namespace aislado
        namespace = {}
        exec(contenido, namespace)
        
        carreras = namespace.get("Carreras", [])
        # Crear diccionario con carr_codigo como clave para identificar
        return {c["carr_codigo"]: c for c in carreras}
    except Exception as e:
        print(f"Error cargando carreras existentes: {e}")
        return {}


def extraer_carreras():
    """
    Extrae las carreras desde la página de UCampus.
    
    Retorna:
        dict: {categoria: [{nombre, url, carr_codigo}, ...]}
    """
    resp = requests.get(URL_CARRERAS, timeout=20)
    resp.raise_for_status()
    
    soup = BeautifulSoup(resp.text, "html.parser")
    
    carreras_por_categoria = {}
    categoria_actual = None
    
    # Buscar todos los elementos relevantes
    for elemento in soup.find_all(["h2", "a"]):
        if elemento.name == "h2":
            categoria_actual = elemento.get_text(strip=True)
            carreras_por_categoria[categoria_actual] = []
        elif elemento.name == "a" and categoria_actual:
            href = elemento.get("href", "")
            nombre = elemento.get_text(strip=True)
            
            # Solo procesar links de mallas
            if "mallas" in href and "carr_codigo" in href:
                # Extraer carr_codigo de la URL
                match = re.search(r"carr_codigo=(\d+)", href)
                carr_codigo = match.group(1) if match else ""
                
                # Construir URL completa si es relativa
                url_completa = href if href.startswith("http") else BASE_URL + href
                
                carreras_por_categoria[categoria_actual].append({
                    "nombre": nombre,
                    "url": url_completa,
                    "carr_codigo": carr_codigo
                })
    
    return carreras_por_categoria


def generar_codigo_magister(nombre):
    """Genera código para magíster usando iniciales en mayúscula."""
    # Obtener iniciales de palabras significativas (ignorar preposiciones cortas)
    palabras_ignorar = {"en", "de", "del", "la", "el", "y", "e", "para", "con", "mención", "mencion", "a", "los", "las", "por", "al"}
    palabras = nombre.split()
    iniciales = "".join(
        p[0].upper() 
        for p in palabras 
        if p.lower() not in palabras_ignorar and len(p) > 1
    )
    
    return iniciales if iniciales else "MAG"


def solicitar_codigos(carreras_por_categoria, categorias_filtro, carreras_existentes):
    """
    Solicita al usuario los códigos para las carreras.
    
    Parámetros:
        carreras_por_categoria: dict con carreras agrupadas
        categorias_filtro: lista de categorías a procesar
        carreras_existentes: dict con carreras ya guardadas (por carr_codigo)
    
    Retorna:
        list: [{codigo, nombre, url, carr_codigo, categoria}, ...]
    """
    resultado = []
    
    for categoria in categorias_filtro:
        if categoria not in carreras_por_categoria:
            print(f"Categoría '{categoria}' no encontrada")
            continue
        
        carreras = carreras_por_categoria[categoria]
        
        if not carreras:
            continue
        
        print(f"\n{'='*60}")
        print(f"CATEGORÍA: {categoria}")
        print(f"{'='*60}")
        
        es_magister = "magíster" in categoria.lower() or "magister" in categoria.lower()
        
        for carrera in carreras:
            nombre = carrera["nombre"]
            url = carrera["url"]
            carr_codigo = carrera["carr_codigo"]
            
            # Si ya existe, agregar al resultado y saltar
            if carr_codigo in carreras_existentes:
                existente = carreras_existentes[carr_codigo]
                print(f"\n{nombre}")
                print(f"  ✓ Ya existe con código: {existente['codigo']} (saltando)")
                resultado.append(existente)
                continue
            
            if es_magister:
                # Generar código automático para magíster
                codigo = generar_codigo_magister(nombre)
                print(f"\n{nombre}")
                print(f"  Código sugerido: {codigo}")
                nuevo_codigo = input(f"  Presiona Enter para aceptar o escribe otro: ").strip()
                if nuevo_codigo:
                    codigo = nuevo_codigo.upper()
            else:
                # Pedir código al usuario
                print(f"\n{nombre}")
                print(f"  carr_codigo: {carr_codigo}")
                codigo = input(f"  Ingresa código (ej: DCC, DIE): ").strip().upper()
                
                if not codigo:
                    print("  (Saltando esta carrera)")
                    continue
            
            resultado.append({
                "codigo": codigo,
                "nombre": nombre,
                "url": url,
                "carr_codigo": carr_codigo,
                "categoria": categoria
            })
    
    return resultado


def guardar_carreras_py(carreras, ruta="utils/apoyo/carreras.py"):
    """Guarda las carreras en formato Python."""
    os.makedirs(os.path.dirname(ruta) or ".", exist_ok=True)
    
    with open(ruta, "w", encoding="utf-8") as f:
        f.write("# Carreras extraídas de UCampus\n")
        f.write("# Generado automáticamente por extraer_carreras.py\n\n")
        
        f.write("Carreras = [\n")
        for c in carreras:
            f.write(f'    {{"codigo": "{c["codigo"]}", "nombre": "{c["nombre"]}", "url": "{c["url"]}", "carr_codigo": "{c["carr_codigo"]}", "categoria": "{c["categoria"]}"}},\n')
        f.write("]\n\n")
    
    print(f"\nGuardado en {ruta}")


def guardar_carreras_json(carreras, ruta="data/carreras.json"):
    """Guarda las carreras en formato JSON indexado por categoría."""
    os.makedirs(os.path.dirname(ruta) or ".", exist_ok=True)
    
    # Agrupar por categoría
    por_categoria = {}
    
    for c in carreras:
        categoria = c.get("categoria", "Otros")
        if categoria not in por_categoria:
            por_categoria[categoria] = []
        por_categoria[categoria].append({
            "codigo": c["codigo"],
            "nombre": c["nombre"],
            "url": c["url"],
            "carr_codigo": c["carr_codigo"]
        })
    
    # Estructura con índice
    data = por_categoria 
    
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    
    print(f"Guardado en {ruta}")


if __name__ == "__main__":
    print("Extrayendo carreras desde UCampus...")
    carreras = extraer_carreras()
    
    print("\nCategorías encontradas:")
    for cat, lista in carreras.items():
        print(f"  - {cat}: {len(lista)} carreras")
    
    # Cargar carreras existentes
    carreras_existentes = {} # cargar_carreras_existentes()
    if carreras_existentes:
        print(f"\n{len(carreras_existentes)} carreras ya existentes (se saltarán)")
    
    # Filtrar categorías de interés
    categorias_interes = []
    for cat in carreras.keys():
        cat_lower = cat.lower()
        if "licenciatura" in cat_lower or "título profesional" in cat_lower or "magíster" in cat_lower or "magister" in cat_lower or "minor" in cat_lower:
            categorias_interes.append(cat)
    
    print(f"\nCategorías a procesar: {categorias_interes}")
    
    # Solicitar códigos
    carreras_con_codigo = solicitar_codigos(carreras, categorias_interes, carreras_existentes)
    
    if carreras_con_codigo:
        guardar_carreras_py(carreras_con_codigo)
        guardar_carreras_json(carreras_con_codigo)
        print(f"\n✓ {len(carreras_con_codigo)} carreras guardadas")
    else:
        print("\nNo se guardaron carreras")
