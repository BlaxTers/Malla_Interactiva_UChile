"""
Script para extraer desde UCampus los horarios que ha tenido cada ramo: secciones, profesores y bloques.
Genera un archivo por época del año en data/horarios/: otono.json, primavera.json y verano.json.

Uso, desde la carpeta del proyecto:  python utils/extraer_horarios.py
La primera vez lee varios años y se demora. Después solo lee los semestres más recientes y los que falten.

Opciones:
    --todo             vuelve a leer todos los semestres
    --forzar           guarda aunque el resultado se vea incompleto
    --archivo RUTA     prueba con una página guardada en el computador: no se conecta ni guarda nada
"""

from bs4 import BeautifulSoup
import argparse
import json
import os
import re
import sys
import unicodedata

from extraer_catalogo import _fetch_catalogo_page, _obtener_opciones_select, _parsear_semestre_label

CARPETA_HORARIOS = "data/horarios"
DESDE_ANIO = 2023            # el mismo año desde el que parte el catálogo
SEMESTRES_QUE_CAMBIAN = 2    # el que está en curso y el que viene; los horarios anteriores ya no cambian
EPOCAS = ("Otoño", "Primavera", "Verano")  # los ramos anuales no publican horario
DIAS = ("Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo")

BLOQUE = re.compile(rf"(?:({'|'.join(DIAS)}) )?(\d{{1,2}}:\d{{2}}) - (\d{{1,2}}:\d{{2}})")
SEMANAS = re.compile(r",?\s*Semanas?:\s*([\d,\s-]+)$")
NO_SE_DICTA = re.compile(r"\bno se dicta", re.IGNORECASE)
# Algunas notas nombran a un estudiante con su RUT: esas no se guardan
RUT = re.compile(r"\brut\b\W*\d|(?<!\d)\d{1,2}\.?\d{3}\.?\d{3}\s?[-‐–]\s?[\dk](?!\w)", re.IGNORECASE)


def _texto(elemento):
    return " ".join(elemento.get_text(" ", strip=True).split()) if elemento else ""


def parsear_horario(lineas):
    """
    Convierte líneas como "Cátedra: Lunes 10:15 - 11:45, Viernes 10:15 - 11:45" en bloques
    [tipo, día, inicio, fin]. Si hay dos bloques el mismo día, UCampus escribe el día solo en el primero:
    "Martes 12:00 - 13:30, 14:30 - 16:00". Si la línea termina en "Semana: 4, 8, 13", se agrega ese texto al final del bloque.

    Retorna: (bloques, líneas que no se pudieron leer)
    """
    bloques, sin_leer = [], []
    for linea in lineas:
        tipo, separador, resto = linea.partition(":")
        semanas = SEMANAS.search(resto)
        if semanas:
            resto = resto[:semanas.start()]
        partes = [BLOQUE.fullmatch(parte.strip()) for parte in resto.split(",")]
        if not separador or not all(partes) or not partes[0].group(1):
            sin_leer.append(linea)
            continue
        dia = ""
        for parte in partes:
            dia = parte.group(1) or dia
            inicio, fin = parte.group(2, 3)
            bloque = [tipo.strip(), dia, inicio.zfill(5), fin.zfill(5)]
            if semanas:
                bloque.append(semanas.group(1).strip())
            bloques.append(bloque)
    return bloques, sin_leer


def parsear_pagina(soup):
    """
    Lee todas las secciones de una página del catálogo. Las que dicen que no se dictan se saltan.

    Retorna: ({codigo: [secciones]}, líneas de horario que no se pudieron leer)
    """
    ramos, sin_leer = {}, []
    for ramo_div in soup.find_all("div", class_="ramo"):
        objeto = ramo_div.find("div", class_="objeto")
        codigo = objeto.get("id", "").strip() if objeto else ""
        tabla = ramo_div.find("table", class_="cursos")
        if not codigo or not tabla:
            continue

        for fila in tabla.find_all("tr", id=True):
            celdas = fila.find_all("td", recursive=False)
            if len(celdas) < 4:
                sin_leer.append(f"{fila['id']}: fila con {len(celdas)} columnas")
                continue
            curso, _, _, horario = celdas[:4]  # el cupo y los ocupados no se guardan: cambian a cada rato

            notas = [_texto(h2) for h2 in curso.find_all("h2", recursive=False)]
            if any(NO_SE_DICTA.search(nota) for nota in notas):
                continue

            detalle = horario.find("div", id=re.compile(r"^hs\d+"))
            lineas = [linea.strip() for linea in detalle.stripped_strings] if detalle else []
            bloques, malas = parsear_horario(lineas)
            sin_leer += [f"{fila['id']}: {linea}" for linea in malas]

            seccion = {
                "seccion": fila["id"].removeprefix(f"{codigo}-"),
                "profes": [_texto(li) for li in curso.select("ul.profes > li")],
                "bloques": bloques,
            }
            modalidad = _texto(curso.find("em"))
            if modalidad:
                seccion["modalidad"] = modalidad.removeprefix("Modalidad ")
            nota = ". ".join(nota for nota in notas if nota)
            if nota and not RUT.search(nota):
                seccion["nota"] = nota
            ramos.setdefault(codigo, []).append(seccion)
    return ramos, sin_leer


def _ruta_epoca(estacion):
    nombre = unicodedata.normalize("NFD", estacion.lower()).encode("ascii", "ignore").decode()
    return os.path.join(CARPETA_HORARIOS, f"{nombre}.json")


def _leer_epoca(estacion):
    """Retorna {codigo: {año: [secciones]}}, o vacío si todavía no se ha guardado esa época."""
    try:
        with open(_ruta_epoca(estacion), "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def _guardar_epoca(estacion, datos):
    """Una sección por línea: ocupa menos y en git se ve solo lo que cambió."""
    compacto = lambda valor: json.dumps(valor, ensure_ascii=False, separators=(",", ":"))
    ramos = []
    for codigo in sorted(datos):
        anios = [
            f"  {compacto(anio)}: [\n" + ",\n".join(f"   {compacto(s)}" for s in datos[codigo][anio]) + "\n  ]"
            for anio in sorted(datos[codigo], reverse=True)
        ]
        ramos.append(f" {compacto(codigo)}: {{\n" + ",\n".join(anios) + "\n }")

    # Se escribe aparte y se reemplaza al final: si se corta a la mitad, no se pierde lo anterior
    ruta = _ruta_epoca(estacion)
    os.makedirs(CARPETA_HORARIOS, exist_ok=True)
    with open(ruta + ".tmp", "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(ramos) + "\n}\n")
    os.replace(ruta + ".tmp", ruta)


def _secciones_de(datos, anio):
    return sum(len(anios.get(anio, [])) for anios in datos.values())


def motivo_para_no_guardar(antes, ahora, sin_leer):
    """Un resultado muy distinto casi siempre significa que UCampus falló o cambió su página."""
    if ahora == 0:
        return "no apareció ninguna sección"
    if ahora < antes * 0.7:
        return f"solo hay {ahora} secciones y antes había {antes}"
    if sin_leer > ahora * 0.05:
        return f"no se pudieron leer {sin_leer} horarios de {ahora} secciones"
    return ""


def leer_semestre(semestre, deptos):
    ramos, sin_leer = {}, []
    for depto in deptos:
        de_la_pagina, malas = parsear_pagina(_fetch_catalogo_page(semestre["value"], depto["value"]))
        # Un ramo puede aparecer en más de un departamento
        for codigo, secciones in de_la_pagina.items():
            vistas = {s["seccion"] for s in ramos.get(codigo, [])}
            ramos.setdefault(codigo, []).extend(s for s in secciones if s["seccion"] not in vistas)
        sin_leer += malas
    return ramos, sin_leer


def extraer_horarios(todo=False, forzar=False):
    """Lee los semestres que hagan falta y guarda cada uno apenas termina. Retorna los que no se guardaron."""
    primera = _fetch_catalogo_page("20252", "5")  # solo para leer las opciones
    deptos = _obtener_opciones_select(primera, "depto")
    semestres = []
    for opcion in _obtener_opciones_select(primera, "semestre"):
        anio, estacion = _parsear_semestre_label(opcion["label"])
        if anio and estacion in EPOCAS:
            semestres.append({**opcion, "anio": anio, "estacion": estacion})
    if not semestres or not deptos:
        sys.exit("No se encontró la lista de semestres o departamentos: UCampus falló o cambió su página.")

    semestres.sort(key=lambda s: s["value"], reverse=True)
    con_problemas = []

    for i, semestre in enumerate(semestres):
        if semestre["anio"] < DESDE_ANIO:
            continue
        anio = str(semestre["anio"])
        datos = _leer_epoca(semestre["estacion"])
        antes = _secciones_de(datos, anio)
        if antes and i >= SEMESTRES_QUE_CAMBIAN and not todo:
            print(f"{semestre['label']}: ya estaba guardado")
            continue

        print(f"{semestre['label']}: leyendo {len(deptos)} departamentos...", flush=True)
        ramos, sin_leer = leer_semestre(semestre, deptos)
        ahora = sum(len(secciones) for secciones in ramos.values())
        for linea in sin_leer[:10]:
            print(f"  No se pudo leer: {linea}")

        motivo = motivo_para_no_guardar(antes, ahora, len(sin_leer))
        if motivo and not (forzar and ahora):
            print(f"  No se guardó: {motivo}")
            # Que un semestre esté vacío es normal si nunca ha tenido datos, como un verano sin publicar
            if ahora or antes:
                con_problemas.append(semestre["label"])
            continue

        for anios in datos.values():
            anios.pop(anio, None)
        for codigo, secciones in ramos.items():
            datos.setdefault(codigo, {})[anio] = secciones
        # Si se sube DESDE_ANIO, los años anteriores se borran
        datos = {c: {a: s for a, s in anios.items() if int(a) >= DESDE_ANIO} for c, anios in datos.items()}
        _guardar_epoca(semestre["estacion"], {c: anios for c, anios in datos.items() if anios})
        print(f"  Guardadas {ahora} secciones de {len(ramos)} ramos (antes {antes})")

    return con_problemas


def probar_archivo(ruta):
    with open(ruta, "rb") as f:
        soup = BeautifulSoup(f.read(), "html.parser", from_encoding="cp1252")
    ramos, sin_leer = parsear_pagina(soup)
    for codigo, secciones in ramos.items():
        for seccion in secciones:
            print(codigo, json.dumps(seccion, ensure_ascii=False))
    print(f"\n{len(ramos)} ramos, {sum(map(len, ramos.values()))} secciones, {len(sin_leer)} horarios sin leer")
    for linea in sin_leer:
        print(f"  No se pudo leer: {linea}")


if __name__ == "__main__":
    opciones = argparse.ArgumentParser(description="Extrae los horarios de los ramos desde UCampus")
    opciones.add_argument("--todo", action="store_true", help="vuelve a leer todos los semestres")
    opciones.add_argument("--forzar", action="store_true", help="guarda aunque se vea incompleto")
    opciones.add_argument("--archivo", help="prueba con una página guardada, sin conectarse")
    args = opciones.parse_args()

    if args.archivo:
        probar_archivo(args.archivo)
    else:
        problemas = extraer_horarios(todo=args.todo, forzar=args.forzar)
        if problemas:
            sys.exit(f"\nNo se guardaron: {', '.join(problemas)}. Si los datos son correctos, corre con --forzar.")
        print("\nListo.")
