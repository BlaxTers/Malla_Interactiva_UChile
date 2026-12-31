"""
Script para extraer y sintetizar el catálogo completo de ramos desde UCampus.
Genera data/catalogo.json y pone al día los ramos de cada malla (data/carreras/*/*/ramos.json).

Uso, desde la carpeta del proyecto:  python utils/extraer_catalogo.py
GitHub lo corre solo una vez por semana: ver .github/workflows/actualizar-catalogo.yml
"""

from bs4 import BeautifulSoup
import glob
import json
import os
import sys
import time
import requests

CATALOGO_BASE_URL = "https://ucampus.uchile.cl/m/fcfm_catalogo/"
PAUSA_SEGUNDOS = 1  # entre páginas, para no cargar a UCampus
ORDEN_ESTACIONES = ["Otoño", "Primavera", "Verano", "Anual"]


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

    # Eliminar span de sustentabilidad si existe
    span_sust = objeto.find("span", class_="opcion sustentable")
    if span_sust:
        span_sust.decompose()

    codigo = objeto.get("id", "").strip()
    nombre_raw = objeto.get_text(strip=True)
    nombre = nombre_raw
    # Muchas veces el texto viene como "Nombre del ramo CC1234"; quitamos el código al final
    if codigo and nombre_raw.endswith(codigo):
        nombre = nombre_raw[:-len(codigo)].rstrip(" -:·")
    # La etiqueta de sustentabilidad puede venir pegada al nombre
    nombre = nombre.removesuffix("Enfocado en Sustentabilidad").rstrip(" -:·")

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
    # Son cientos de páginas: un corte momentáneo no debe botar toda la extracción
    for intento in range(4):
        time.sleep(PAUSA_SEGUNDOS)
        try:
            resp = requests.get(CATALOGO_BASE_URL, params=params, timeout=20)
            resp.raise_for_status()
            # Igual que los navegadores: así las comillas “ ” y el guion – no llegan como caracteres rotos
            if (resp.encoding or "").lower() == "iso-8859-1":
                resp.encoding = "cp1252"
            return BeautifulSoup(resp.text, "html.parser")
        except requests.RequestException:
            if intento == 3:
                raise
            time.sleep(2 * (intento + 1))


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
        print(f"  {sem['label']}")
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


def sintetizar_ramos_json(ramos):
    """
    Sintetiza una lista de ramos deduplicando por código y manteniendo la información más completa.
    
    Retorna: lista de ramos sintetizados
    """
    hash = {}
    sintetizado = []
    for ramo in ramos:
        if ramo.get("codigo", "") not in hash:
            hash[ramo.get("codigo", "")] = [ramo]
        else:
            hash[ramo.get("codigo", "")].append(ramo)
    
    for codigo in hash:
        primero = hash[codigo][0]
        ultimo_anio = max(r.get("anio", 0) for r in hash[codigo])
        # Solo incluir estaciones de años recientes (máximo 2 años antes del último)
        estaciones_recientes = [
            r.get("estacion", "") 
            for r in hash[codigo] 
            if ultimo_anio - r.get("anio", 0) <= 2
        ]
        sintetizado.append({
            "codigo": primero.get("codigo", ""),
            "nombre": primero.get("nombre", ""),
            "creditos": primero.get("creditos", 0),
            "url_programa": primero.get("url_programa", ""),
            "requisitos": primero.get("requisitos", ""),
            "equivalencias": primero.get("equivalencias", ""),
            "estaciones": sorted(
                set(estaciones_recientes),
                key=lambda e: (ORDEN_ESTACIONES.index(e) if e in ORDEN_ESTACIONES else len(ORDEN_ESTACIONES), e)
            ),
            "ultimo_anio": ultimo_anio
        })
    return sintetizado


def guardar_ramos_json(ramos, ruta):
    """Guarda ramos en formato JSON."""
    os.makedirs(os.path.dirname(ruta) or ".", exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(ramos, f, ensure_ascii=False, indent=2)


def comparar_catalogos(antes, ahora):
    """Qué cambió entre dos catálogos: códigos nuevos, los que ya no están y los modificados por campo."""
    campos = ("nombre", "creditos", "requisitos", "equivalencias", "estaciones")
    distinto = lambda a, b: set(a) != set(b) if isinstance(a, list) else (a or "") != (b or "")
    return {
        "nuevos": [c for c in ahora if c not in antes],
        "ya no aparecen": [c for c in antes if c not in ahora],
        **{campo: [c for c in ahora if c in antes and distinto(antes[c][campo], ahora[c][campo])] for campo in campos}
    }


def motivo_para_no_guardar(antes, cambios):
    """
    Un cambio enorme casi siempre significa que UCampus falló o cambió su página, no que cambiaron los ramos.
    Retorna el motivo, o '' si se puede guardar.
    """
    if not antes:
        return ""
    if len(cambios["ya no aparecen"]) > len(antes) * 0.05:
        return f"desaparecerían {len(cambios['ya no aparecen'])} de {len(antes)} ramos"
    for campo in ("nombre", "creditos", "requisitos", "equivalencias", "estaciones"):
        if len(cambios[campo]) > len(antes) * 0.25:
            return f"cambiaría '{campo}' en {len(cambios[campo])} de {len(antes)} ramos"
    return ""


def actualizar_mallas(catalogo, patron="data/carreras/*/*/ramos.json"):
    """
    Copia los datos nuevos del catálogo a los ramos que ya están en cada malla.
    El semestre no se toca: se asigna a mano en extraccion_ramos.py.
    """
    campos = ("nombre", "creditos", "url_programa", "requisitos", "estaciones", "equivalencias", "ultimo_anio")
    for ruta in sorted(glob.glob(patron)):
        with open(ruta, "r", encoding="utf-8") as f:
            ramos = json.load(f)
        for codigo, ramo in ramos.items():
            if codigo in catalogo:
                ramo.update({campo: catalogo[codigo][campo] for campo in campos})
            else:
                print(f"  {codigo} ({ramo['nombre']}) ya no aparece en el catálogo: se deja como estaba")
        guardar_ramos_json(ramos, ruta)


if __name__ == "__main__":
    print("Extrayendo catálogo completo...")
    ramos_catalogo = extraer_catalogo_ultimos_semestres(desde_anio=2023)
    print(f"Extrayendo {len(ramos_catalogo)} ramos")
    
    print("\nSintetizando catálogo...")
    ramos_sintetizados = sintetizar_ramos_json(ramos_catalogo)
    
    # Diccionario con código como clave, ordenado para que git muestre solo los cambios reales
    ramos_dict = {ramo["codigo"]: ramo for ramo in sorted(ramos_sintetizados, key=lambda r: r["codigo"])}

    ruta_catalogo = "data/catalogo.json"
    anterior = {}
    if os.path.exists(ruta_catalogo):
        with open(ruta_catalogo, "r", encoding="utf-8") as f:
            anterior = json.load(f)

    cambios = comparar_catalogos(anterior, ramos_dict)
    print("\nCambios respecto al catálogo guardado:")
    for tipo, codigos in cambios.items():
        print(f"  {tipo}: {len(codigos)} {', '.join(codigos[:30])}{' ...' if len(codigos) > 30 else ''}")

    # Con --forzar se guarda igual, por si el cambio grande es real
    motivo = motivo_para_no_guardar(anterior, cambios)
    if motivo and "--forzar" not in sys.argv:
        sys.exit(f"\nNo se guardó nada: {motivo}. Si es correcto, corre de nuevo con --forzar.")

    guardar_ramos_json(ramos_dict, ruta_catalogo)
    print(f"\nGuardados {len(ramos_dict)} ramos sintetizados en {ruta_catalogo}")

    print("\nActualizando los ramos de cada malla...")
    actualizar_mallas(ramos_dict)
