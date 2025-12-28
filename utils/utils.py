# Obtiene los ramos de una carrera específica, ya sea desde la lista de carreras o desde la base de datos (lanza excepciones si no se encuentra la carrera).
from database.db import get_ramos_de_carrera_de_db
from utils.carreras import Carreras, RamosYElectivos
from collections import defaultdict

# Agrupa y ordena los ramos por una clave específica (se ocupará 'semestre' como clave) y luego por un código específico dentro de cada grupo.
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
    return sorted(grupos.items(), key=lambda kv: kv[0]) # Se está ordenando según el código del curso

# Obtiene los ramos de una carrera específica, ya sea desde los archivos locales o desde la base de datos.
def get_ramos_de_carrera(codigo_carrera: str, selector: int = 0) -> list:
    """
    Obtiene los ramos de una carrera específica, ya sea desde los archivos locales o desde la base de datos.
    :param codigo_carrera: Código de la carrera.
    :param selector: 1 para obtener la lista de ramos de los archivos locales, 0 para obtener de la base de datos.
    :return: Lista de ramos con sus detalles y semestre.
    """
    if selector == 0:
        return get_ramos_de_carrera_de_local(codigo_carrera)
    elif selector == 1:
        return get_ramos_de_carrera_de_db(codigo_carrera)
    else:
        return None
    
# Obtiene los ramos de una carrera específica desde los archivos locales. (lanza excepciones si no se encuentra la carrera)
def get_ramos_de_carrera_de_local(codigo_carrera: str) -> list:
    """
    Obtiene los ramos de una carrera específica desde los archivos locales..
    :param codigo_carrera: Código de la carrera.
    :return: Lista de ramos con sus detalles y semestre.
    """
    ramos = []
    for carrera in Carreras:
        if carrera["codigo"] == codigo_carrera and RamosYElectivos.get(codigo_carrera) is not None:
            ramos.extend(RamosYElectivos[codigo_carrera][0])
            ramos.extend(RamosYElectivos[codigo_carrera][1])
            return ramos
    else:
        raise ValueError(f"No se encontraron ramos para la carrera {codigo_carrera}.")