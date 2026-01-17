import unicodedata

def quitar_tildes(s):
    """Elimina tildes/acentos de un string unicode."""
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
from collections import defaultdict
import json
import os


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