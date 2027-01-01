"""
Script para agregar las mallas que faltan (magísteres y minors), todas de una pasada y sin preguntar nada.
Genera ramos.json, electivos.json y config_electivos.json en data/carreras/<categoría>/<código>/.

Uso, desde la carpeta del proyecto:
    python utils/extraer_mallas.py                      las mallas de data/carreras.json que no tienen datos
    python utils/extraer_mallas.py --rehacer MCC MTI    vuelve a hacer esas (borra lo que tengan)
    python utils/extraer_mallas.py --paginas carpeta    guarda ahí cada página, y si ya está no la descarga

UCampus no dice en qué semestre va cada ramo. Los que se conocen están en utils/semestres_mallas.json.
Los demás quedan con semestre 0 ("Sin semestre"). En los minors, los obligatorios llevan -1 y los electivos -2.
Las mallas que UCampus no publica también se escriben ahí, en "malla".
"""

import argparse
import glob
import hashlib
from collections import Counter
import json
import os
import re
import sys
import time

from bs4 import BeautifulSoup
import requests

from utils import quitar_tildes

PAUSA_SEGUNDOS = 1  # entre páginas, para no cargar a UCampus
SIN_SEMESTRE, OBLIGATORIOS, ELECTIVOS = 0, -1, -2
RUTA_SEMESTRES = "utils/semestres_mallas.json"
CREDITOS_ELECTIVO = 6
CODIGO_RAMO = r"[A-Z]{2,}\d[A-Z0-9-]*"


def leer_json(ruta):
    with open(ruta, "r", encoding="utf-8") as f:
        return json.load(f)


def guardar_json(datos, ruta):
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(datos, f, ensure_ascii=False, indent=2)


def limpiar(texto):
    """UCampus parte las palabras largas con espacios invisibles."""
    return " ".join(str(texto or "").replace("\u200b", "").split())


def _texto(elemento):
    return limpiar(elemento.get_text(" ")) if elemento else ""


def _numero(texto):
    numero = re.search(r"\d+", texto)
    return int(numero.group()) if numero else 0


def clave(nombre):
    """Para comparar nombres sin importar tildes, mayúsculas ni puntuación."""
    return " ".join(re.findall(r"[a-z0-9]+", quitar_tildes(limpiar(nombre)).lower()))


def obtener_pagina(carrera, carpeta_paginas=None):
    """Lee la página guardada o la descarga. Retorna None si no trae una malla."""
    ruta = os.path.join(carpeta_paginas, f"{carrera['carr_codigo']}.html") if carpeta_paginas else None
    guardada = bool(ruta) and os.path.exists(ruta)
    if guardada:
        with open(ruta, "rb") as f:
            contenido = f.read()
    else:
        time.sleep(PAUSA_SEGUNDOS)
        respuesta = requests.get(carrera["url"], timeout=30)
        respuesta.raise_for_status()
        contenido = respuesta.content

    soup = BeautifulSoup(contenido, "html.parser", from_encoding="cp1252")
    tiene_malla = bool(soup.select(".malla-ramo"))
    if ruta and not tiene_malla:
        ruta = ruta.replace(".html", "_sin_malla.html")  # para ver qué trae; la próxima vez se descarga de nuevo
    if ruta and not guardada:
        os.makedirs(carpeta_paginas, exist_ok=True)
        with open(ruta, "wb") as f:
            f.write(contenido)
    return soup if tiene_malla else None


def parsear_malla(soup):
    """
    Lee lo que aparece dibujado en la malla. Los planes que solo agrupan otros planes no se dibujan, y se saltan.
    El nivel de UCampus no es el semestre: en los bloques dice qué tan adentro están. Los de nivel 4 son parte de
    otro bloque, por ejemplo "de los 24 créditos de electivos, 1 curso tiene que ser de Deep Learning".

    Retorna: (ramos [{codigo, nombre, creditos}], bloques [{id, nombre, nivel, cantidad, unidad, ramos_validos}],
    problemas)
    """
    ramos, bloques, problemas = {}, {}, []
    for caja in soup.select(".malla-ramo"):
        codigo = caja.get("data-codigo", "").strip()
        etiqueta = caja.find("em")
        requerido = _texto(etiqueta)
        if etiqueta:
            etiqueta.extract()
        nombre = _texto(caja)

        if not codigo.startswith("plan"):
            ramos[codigo] = {"codigo": codigo, "nombre": nombre, "creditos": _numero(requerido)}
            continue

        bloque_id = codigo.removeprefix("plan")
        lista = soup.find("ul", id=f"p{bloque_id}")
        validos = []
        for item in lista.find_all("li") if lista else []:
            texto = _texto(item)
            partes = re.match(r"^([A-Z0-9-]+) (.+?) (\d+) créditos?$", texto)
            if partes:
                validos.append({"codigo": partes[1], "nombre": partes[2], "creditos": int(partes[3])})
            else:
                problemas.append(f"no se pudo leer '{texto[:80]}' en {nombre}")
        bloques[bloque_id] = {
            "id": bloque_id,
            "nombre": nombre,
            "nivel": _numero(caja.find_parent(class_="malla-nivel").get("data-nivel", "")),
            "cantidad": _numero(requerido),
            "unidad": "cursos" if "curso" in requerido.lower() else "creditos",
            "ramos_validos": validos,
        }

    # Las alternativas de un bloque a veces también se dibujan sueltas, como si hubiera que tomarlas todas
    exigidos = {
        _texto(item).split(" ")[0]
        for ficha in soup.select("div.ficha[id^=plan]") if ficha["id"].removeprefix("plan") not in bloques
        for item in ficha.select("li")
    }
    alternativas = {r["codigo"] for b in bloques.values() if b["cantidad"] for r in b["ramos_validos"]}
    sueltos = [r for codigo, r in ramos.items() if codigo in exigidos or codigo not in alternativas]
    return sueltos, list(bloques.values()), problemas


def creditos_pedidos(bloque):
    return bloque["cantidad"] if bloque["unidad"] == "creditos" else sum(repartir_bloque(bloque))


def hay_que_tomar_todo(bloque):
    """Un bloque de 24 créditos con 4 ramos de 6 no es electivo: son 4 ramos obligatorios."""
    validos = bloque["ramos_validos"]
    disponible = len(validos) if bloque["unidad"] == "cursos" else sum(r["creditos"] for r in validos)
    return bool(validos) and disponible == bloque["cantidad"]


def ordenar_bloques(bloques, creditos_oficiales):
    """
    Descuenta los bloques anidados del bloque que los contiene, para no contar dos veces sus créditos,
    y separa los ramos obligatorios que vienen como bloque. Retorna (bloques, ramos obligatorios, avisos).
    """
    avisos = []
    for bloque in bloques:
        oficial = creditos_oficiales.get(clave(bloque["nombre"]))
        if oficial and not bloque["cantidad"]:
            bloque.update(cantidad=oficial, unidad="creditos")
            avisos.append(f"bloque '{bloque['nombre']}' pide 0 en UCampus: se usan los {oficial} créditos oficiales")

    for hijo in [b for b in bloques if b["nivel"] >= 4 and b["ramos_validos"]]:
        creditos = creditos_pedidos(hijo)
        posibles = [b for b in bloques if b["nivel"] == 3 and b["unidad"] == "creditos" and b["cantidad"] >= creditos]
        posibles = [b for b in posibles if b["cantidad"] and not hay_que_tomar_todo(b)]
        exactos = [b for b in posibles if creditos and sum(r["creditos"] for r in b["ramos_validos"]) == b["cantidad"] - creditos]
        no_electivos = [b for b in posibles if "electiv" not in clave(b["nombre"])]
        candidatos = exactos or (posibles if len(posibles) == 1 else no_electivos)
        if len(candidatos) != 1:
            avisos.append(f"no se sabe de qué bloque es parte '{hijo['nombre']}': se cuenta aparte")
            continue
        padre = candidatos[0]
        padre["cantidad"] -= creditos
        if creditos:
            avisos.append(f"'{hijo['nombre']}' se cuenta dentro de '{padre['nombre']}'")
        else:
            conocidos = {r["codigo"] for r in padre["ramos_validos"]}
            padre["ramos_validos"] += [r for r in hijo["ramos_validos"] if r["codigo"] not in conocidos]
            avisos.append(f"los ramos de '{hijo['nombre']}' se agregan a '{padre['nombre']}'")

    obligatorios = [r for b in bloques if hay_que_tomar_todo(b) for r in b["ramos_validos"]]
    return [b for b in bloques if not hay_que_tomar_todo(b)], obligatorios, avisos


def repartir_bloque(bloque):
    """Separa un bloque en cuadros. Retorna los créditos de cada uno: 15 créditos son [6, 6, 3]."""
    frecuencias = Counter(r["creditos"] for r in bloque["ramos_validos"] if r["creditos"] > 0)
    comun = frecuencias.most_common(1)[0][0] if frecuencias else CREDITOS_ELECTIVO
    if bloque["unidad"] == "cursos":
        return [comun] * bloque["cantidad"]

    total = bloque["cantidad"]
    if len(frecuencias) == 1 and total % comun == 0:
        return [comun] * (total // comun)
    enteros, resto = divmod(total, CREDITOS_ELECTIVO)
    return [CREDITOS_ELECTIVO] * enteros + ([resto] if resto else [])


def nombre_corto(bloque):
    """
    Sin la versión del plan ni las palabras "Opciones" o "Subplan": 'Minería de Datos Opciones' es 'Minería de Datos'.
    Si el bloque se llama 'CC5205/CC5206', usa los nombres de los ramos.
    """
    if es_alternativa(bloque):
        nombres = list(dict.fromkeys(r["nombre"] for r in bloque["ramos_validos"]))
        if nombres:
            return "/ ".join(nombres)
    nombre = re.sub(r"[,_\s]*v\d+$", "", bloque["nombre"], flags=re.IGNORECASE)
    return re.sub(r"^(opciones|subplan)\s+|\s+opciones$", "", nombre, flags=re.IGNORECASE)


def es_alternativa(bloque):
    return bool(re.fullmatch(rf"{CODIGO_RAMO}(/{CODIGO_RAMO})+", bloque["nombre"]))


def codigos_plantilla(bloque, cantidad, ocupados):
    """
    Códigos de los cuadros de un bloque. Un mismo código no puede ser de dos bloques distintos,
    ni siquiera en otra malla: en Multimalla se verían como el mismo electivo. Tampoco el de un ramo real.
    """
    if cantidad == 1 and es_alternativa(bloque):
        return [bloque["nombre"]]
    ignorar = {"en", "de", "del", "la", "el", "y", "e", "para", "con", "mencion", "a", "los", "las", "por", "al"}
    palabras = [p for p in re.findall(r"[a-z0-9]+", clave(bloque["nombre"])) if p not in ignorar and len(p) > 1]
    iniciales = "".join(p[0] for p in palabras)[-2:].upper() or "EL"
    for largo in range(2, len(bloque["id"]) + 1):
        codigos = [f"{iniciales}{bloque['id'][-largo:].upper()}{i + 1:02d}" for i in range(cantidad)]
        if all(ocupados.get(codigo, bloque["id"]) == bloque["id"] for codigo in codigos):
            return codigos
    raise ValueError(f"No hay código libre para {bloque['nombre']}")


def semestres_electivos(cuadros, plan):
    """
    Asigna a los cuadros [(bloque_id, créditos)] los semestres del plan oficial [[semestre, créditos]].
    Si los créditos no calzan justo retorna None: es mejor dejarlos sin semestre que inventarlo.
    """
    resultado, pendientes = [], list(cuadros)
    for semestre, creditos in plan:
        while creditos > 0 and pendientes and pendientes[0][1] <= creditos:
            creditos -= pendientes.pop(0)[1]
            resultado.append(semestre)
        if creditos:
            return None
    return resultado if not pendientes else None


def cumple_a_tiempo(requisitos, semestre, semestres):
    """
    Dice si los requisitos se alcanzan a dar antes de ese semestre. La coma es "y", el slash es "o",
    y una S al final del código permite darlo en el mismo semestre.

    Lo que no se puede comparar (AUTOR, créditos, ramos de otra malla o sin semestre) no se toma en cuenta.
    Retorna None si no hay nada que comparar.
    """
    piezas = re.findall(r"[(),/]|[^(),/]+", requisitos or "")

    def leer_y():
        partes = [leer_o()]
        while piezas and piezas[0] == ",":
            piezas.pop(0)
            partes.append(leer_o())
        conocidas = [p for p in partes if p is not None]
        return all(conocidas) if conocidas else None

    def leer_o():
        partes = [leer_uno()]
        while piezas and piezas[0] == "/":
            piezas.pop(0)
            partes.append(leer_uno())
        conocidas = [p for p in partes if p is not None]
        return any(conocidas) if conocidas else None

    def leer_uno():
        if not piezas or piezas[0] in "),/":
            return None
        pieza = piezas.pop(0).strip()
        if pieza == "(":
            valor = leer_y()
            if piezas and piezas[0] == ")":
                piezas.pop(0)
            return valor
        if pieza in semestres:
            return semestres[pieza] < semestre
        if pieza.endswith("S") and pieza[:-1] in semestres:
            return semestres[pieza[:-1]] <= semestre
        return None

    return leer_y()


def revisar_orden(ramos):
    """Avisa de los ramos que piden otro de su mismo semestre o de uno posterior."""
    semestres = {codigo: int(r["semestre"]) for codigo, r in ramos.items() if int(r["semestre"]) > 0}
    return [
        f"{codigo} ({ramos[codigo]['nombre']}) está en el semestre {semestre}, pero pide {ramos[codigo]['requisitos']}: "
        + ", ".join(f"{c} va en el {s}" for c, s in semestres.items() if c in ramos[codigo]["requisitos"] and s >= semestre)
        for codigo, semestre in semestres.items()
        if cumple_a_tiempo(ramos[codigo]["requisitos"], semestre, semestres) is False
    ]


def malla_oficial(carrera, plan, catalogo):
    """
    Para las mallas que UCampus no publica: las arma con el plan oficial, en el mismo formato de `parsear_malla`.
    El id de los bloques no viene de UCampus, así que se inventa uno con la misma forma.
    """
    conocidos = dict(catalogo)
    for ruta in glob.glob("data/carreras/*/*/electivos.json"):
        for bloque in leer_json(ruta).values():
            for ramo in bloque["ramos_validos"]:
                conocidos.setdefault(ramo["codigo"], ramo)  # los que ya no se dictan no están en el catálogo

    def ramo(codigo):
        return {"codigo": codigo, "nombre": conocidos[codigo]["nombre"], "creditos": conocidos[codigo]["creditos"]}

    bloques = [
        {
            "id": hashlib.md5(f"{carrera['codigo']} {bloque['nombre']}".encode()).hexdigest(),
            "nombre": bloque["nombre"],
            "nivel": 3,
            "cantidad": bloque["creditos"],
            "unidad": "creditos",
            "ramos_validos": [ramo(codigo) for codigo in bloque["ramos"]],
        }
        for bloque in plan["malla"]["bloques"]
    ]
    return [ramo(codigo) for codigo in plan["malla"]["ramos"]], bloques, ["UCampus no la publica: se usa el plan oficial"]


def armar_malla(carrera, soup, catalogo, plan, ocupados):
    """Retorna (ramos, electivos, config, avisos), con el mismo formato de las otras mallas."""
    dibujados, bloques, avisos = parsear_malla(soup) if soup else malla_oficial(carrera, plan, catalogo)
    creditos_oficiales = {clave(nombre): creditos for nombre, creditos in plan.get("creditos_bloques", {}).items()}
    bloques, obligatorios, mas_avisos = ordenar_bloques(bloques, creditos_oficiales)
    dibujados += [r for r in obligatorios if r["codigo"] not in {d["codigo"] for d in dibujados}]
    avisos += mas_avisos
    es_minor = carrera["categoria"] == "Minor"
    por_nombre = {clave(nombre): (nombre, semestre) for nombre, semestre in plan.get("ramos", {}).items()}
    usados = set()

    def semestre_oficial(*nombres):
        for nombre in nombres:
            if clave(nombre) in por_nombre:
                usados.add(clave(nombre))
                return por_nombre[clave(nombre)][1]
        return None

    ramos = {}
    for dibujado in dibujados:
        codigo = dibujado["codigo"]
        ficha = catalogo.get(codigo)
        if not ficha:
            avisos.append(f"{codigo} ({dibujado['nombre']}) no está en el catálogo: se agrega con lo que dice la malla")
            ficha = {}
        nombre = ficha.get("nombre") or dibujado["nombre"]
        semestre = OBLIGATORIOS if es_minor else semestre_oficial(codigo, nombre, dibujado["nombre"])
        if semestre is None:
            semestre = SIN_SEMESTRE
            if plan.get("ramos"):
                avisos.append(f"{codigo} ({nombre}, {dibujado['creditos']} créditos) no aparece en el plan oficial")
        ramos[codigo] = {
            "codigo": codigo,
            "nombre": nombre,
            "creditos": ficha.get("creditos", dibujado["creditos"]),
            "url_programa": ficha.get("url_programa", ""),
            "semestre": str(semestre),
            "requisitos": ficha.get("requisitos", ""),
            "estaciones": ficha.get("estaciones", []),
            "equivalencias": ficha.get("equivalencias", ""),
            "ultimo_anio": ficha.get("ultimo_anio", 0),
        }

    electivos, config, cuadros_libres = {}, {}, []
    for bloque in bloques:
        if not bloque["cantidad"]:
            avisos.append(f"bloque '{bloque['nombre']}' pide 0 {bloque['unidad']}: no se muestra")
            continue
        if not bloque["ramos_validos"]:
            avisos.append(f"bloque '{bloque['nombre']}' no trae ningún ramo")

        cuadros = repartir_bloque(bloque)
        electivos[bloque["id"]] = {
            "id": bloque["id"],
            "nombre": bloque["nombre"],
            "creditos": sum(cuadros),
            "ramos_validos": bloque["ramos_validos"],
        }
        # Un bloque puede ser un ramo obligatorio con varias versiones: toma el semestre si todas dicen lo mismo
        propio = semestre_oficial(bloque["nombre"], nombre_corto(bloque))
        if propio is None and bloque["ramos_validos"] and plan.get("ramos"):
            opciones = [semestre_oficial(r["codigo"], r["nombre"]) for r in bloque["ramos_validos"]]
            propio = opciones[0] if len(set(opciones)) == 1 else None

        for codigo, creditos in zip(codigos_plantilla(bloque, len(cuadros), ocupados), cuadros):
            ocupados[codigo] = bloque["id"]
            config[codigo] = {
                "bloque_id": bloque["id"],
                "nombre": bloque["nombre"],
                "nombre_alt": nombre_corto(bloque),
                "semestre": ELECTIVOS if es_minor else (propio or SIN_SEMESTRE),
                "creditos": creditos,
            }
            if not es_minor and propio is None:
                cuadros_libres.append((codigo, creditos))

    if plan.get("electivos"):
        semestres = semestres_electivos(cuadros_libres, plan["electivos"])
        if semestres:
            for (codigo, _), semestre in zip(cuadros_libres, semestres):
                config[codigo]["semestre"] = semestre
        else:
            hay = Counter(config[codigo]["nombre"] for codigo, creditos in cuadros_libres for _ in range(creditos))
            avisos.append(f"los electivos no calzan con el plan oficial {plan['electivos']}: hay {dict(hay)}")
    for llave, (nombre, _) in por_nombre.items():
        if llave not in usados:
            avisos.append(f"el plan oficial nombra '{nombre}' y no está en la malla")
    return ramos, electivos, config, avisos + revisar_orden(ramos)


def carpeta_malla(carrera):
    categoria = quitar_tildes(carrera["categoria"]).lower().replace(" ", "_")
    return f"data/carreras/{categoria}/{carrera['codigo'].lower()}"


def main():
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    opciones = argparse.ArgumentParser(description="Agrega las mallas que faltan.")
    opciones.add_argument("--rehacer", nargs="+", default=[], metavar="CODIGO", help="mallas que se hacen de nuevo")
    opciones.add_argument("--paginas", metavar="CARPETA", help="carpeta donde guardar o leer las páginas")
    opciones = opciones.parse_args()

    carreras = [{**c, "categoria": cat} for cat, lista in leer_json("data/carreras.json").items() for c in lista]
    rehacer = {codigo.upper() for codigo in opciones.rehacer}
    desconocidas = rehacer - {c["codigo"].upper() for c in carreras}
    if desconocidas:
        sys.exit(f"No están en data/carreras.json: {', '.join(sorted(desconocidas))}")

    lista = lambda c: os.path.exists(os.path.join(carpeta_malla(c), "ramos.json"))
    por_hacer = [c for c in carreras if (c["codigo"].upper() in rehacer if rehacer else not lista(c))]

    catalogo, planes = leer_json("data/catalogo.json"), leer_json(RUTA_SEMESTRES)
    ocupados = {codigo: "ramo" for codigo in catalogo}
    for carrera in carreras:
        ruta = os.path.join(carpeta_malla(carrera), "config_electivos.json")
        if carrera not in por_hacer and os.path.exists(ruta):
            ocupados.update({k: v["bloque_id"] for k, v in leer_json(ruta).items() if not k.startswith("_")})

    print(f"Mallas por hacer: {len(por_hacer)}")
    fallidas = []
    for carrera in por_hacer:
        print(f"\n{carrera['codigo']}: {carrera['nombre']}")
        plan = planes.get(carrera["codigo"], {})
        try:
            soup = None if "malla" in plan else obtener_pagina(carrera, opciones.paginas)
        except requests.RequestException as error:
            print(f"  No se pudo descargar: {error}")
            soup = None
        if soup is None and "malla" not in plan:
            print("  La página no trae una malla: no se guardó nada")
            fallidas.append(carrera["codigo"])
            continue

        ramos, electivos, config, avisos = armar_malla(carrera, soup, catalogo, plan, ocupados)
        carpeta = carpeta_malla(carrera)
        guardar_json(ramos, f"{carpeta}/ramos.json")
        guardar_json(electivos, f"{carpeta}/electivos.json")
        guardar_json(config, f"{carpeta}/config_electivos.json")

        creditos = sum(r["creditos"] for r in ramos.values()) + sum(c["creditos"] for c in config.values())
        print(f"  {len(ramos)} ramos, {len(electivos)} bloques de electivos, {creditos} créditos en total")
        for aviso in avisos:
            print(f"  - {aviso}")

    print(f"\nListas: {len(por_hacer) - len(fallidas)} de {len(por_hacer)}")
    if fallidas:
        sys.exit(f"Faltaron: {', '.join(fallidas)}. Corre el script de nuevo para reintentar solo esas.")


if __name__ == "__main__":
    main()
