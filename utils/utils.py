import unicodedata
from collections import defaultdict
import json
import os

def agrupar_y_ordenar(items: list[dict], clave: str) -> list[tuple]:
    """
    Agrupa una lista de diccionarios por una clave específica, y luego los ordena por un código específico dentro de cada grupo.
    :param items: Lista de diccionarios a agrupar.
    :param clave: Clave por la cual agrupar los diccionarios.
    :return: Un diccionario donde las claves son los valores de la clave especificada y los valores son listas de diccionarios que comparten esa clave.
    """
    grupos = defaultdict(list)
    for item in items:
        # Convertir semestre a int
        key = item[clave]
        if isinstance(key, str) and key.isdigit():
            key = int(key)
        grupos[key].append(item)
    # Devolver lista de tuplas (clave, lista_de_ramos) ordenadas
    return sorted(grupos.items(), key=lambda kv: kv[0]) # Actualmente, se está ordenando por la clave directamente

def quitar_tildes(s):
    """Elimina tildes/acentos de un string unicode."""
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')

def cargar_carreras():
    """Carga carreras desde data/carreras.json (indexado por categoría)."""
    ruta = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data", "carreras.json")
    with open(ruta, "r", encoding="utf-8") as f:
        data = json.load(f)
    # Aplanar el diccionario por categoría a una lista
    carreras = []
    for categoria, lista in data.items():
        for c in lista:
            c["categoria"] = categoria
            carreras.append(c)
    return carreras

def construir_catalogo_equivalencias(ramos_dict):
    """
    Construye un diccionario donde la clave es el código de ramo y el valor es una lista de todos sus equivalentes (sin sí mismo), considerando transitividad.
    ramos_dict: diccionario {codigo: {equivalencias: ...}}
    """
    # Paso 1: Inicializar union-find
    parent = {}
    def find(x):
        while parent[x] != x:
            parent[x] = parent[parent[x]]  # compresión de caminos
            x = parent[x]
        return x
    def union(x, y):
        px, py = find(x), find(y)
        if px != py:
            parent[py] = px

    # Inicializar cada ramo como su propio padre
    for codigo in ramos_dict:
        parent[codigo] = codigo

    # Paso 2: Unir equivalentes
    for codigo, datos in ramos_dict.items():
        if 'equivalencias' in datos and datos['equivalencias']:
            equivalentes = [e.strip() for e in datos['equivalencias'].replace('/', ',').split(',') if e.strip()]
            for eq in equivalentes:
                if eq in parent:
                    union(codigo, eq)

    # Paso 3: Agrupar por raíz
    grupos = {}
    for codigo in parent:
        raiz = find(codigo)
        if raiz not in grupos:
            grupos[raiz] = set()
        grupos[raiz].add(codigo)

    # Paso 4: Construir catálogo final
    catalogo = {}
    for grupo in grupos.values():
        for codigo in grupo:
            catalogo[codigo] = sorted([c for c in grupo if c != codigo])
    return catalogo