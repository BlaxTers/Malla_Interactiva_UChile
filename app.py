from flask import Flask, request, render_template, redirect, url_for, session, jsonify
from markupsafe import escape
from utils.requisitos import cumple_requisito
from utils.utils import cargar_carreras, agrupar_y_ordenar, construir_catalogo_equivalencias, quitar_tildes
import json
import os

UPLOAD_FOLDER = 'static/uploads'

app = Flask(__name__)

app.secret_key = "key" # Debo definir una clave aquí para?
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# --- Cargar datos en memoria al iniciar ---
catalogo = {}
ramos_carreras = {}
electivos_carreras = {}
config_electivos_carreras = {}
Carreras = []  # Lista de carreras
catalogo_equivalentes = {}

def cargar_datos():
    """Carga catálogo, ramos, electivos y config desde JSON."""
    global catalogo, catalogo_equivalentes, ramos_carreras, electivos_carreras, config_electivos_carreras, Carreras

    with open("data/catalogo.json", "r", encoding="utf-8") as f:
        catalogo = json.load(f)
    
    catalogo_equivalentes = construir_catalogo_equivalencias(catalogo)

    Carreras = cargar_carreras()

    for carrera in Carreras:
        try:
            num_carrera = int(carrera["carr_codigo"])
        except ValueError:
            continue  # Saltar si no es un número válido
        codigo = carrera["codigo"].lower()
        categoria = quitar_tildes(carrera["categoria"]).lower().replace(' ', '_')

        # Ramos obligatorios
        ruta_ramos = f"data/carreras/{categoria}/{codigo}/ramos.json"
        if os.path.exists(ruta_ramos):
            with open(ruta_ramos, "r", encoding="utf-8") as f:
                ramos_carreras[num_carrera] = json.load(f)

        # Bloques de electivos (para el modal)
        ruta_electivos = f"data/carreras/{categoria}/{codigo}/electivos.json"
        if os.path.exists(ruta_electivos):
            with open(ruta_electivos, "r", encoding="utf-8") as f:
                electivos_carreras[num_carrera] = json.load(f)

        # Configuración de plantillas (para mostrar en malla)
        ruta_config = f"data/carreras/{categoria}/{codigo}/config_electivos.json"
        if os.path.exists(ruta_config):
            with open(ruta_config, "r", encoding="utf-8") as f:
                config_electivos_carreras[num_carrera] = json.load(f)

cargar_datos()

# --- Routes ---
@app.route("/")
def portada():
    carreras_por_categoria = {}
    for carrera in Carreras:
        categoria = carrera["categoria"]
        if categoria not in carreras_por_categoria:
            carreras_por_categoria[categoria] = []
        carreras_por_categoria[categoria].append(carrera)
    # Se muestra la portada
    return render_template("index.html", carreras=carreras_por_categoria)

@app.route("/malla")
def malla():
    malla_codigo = request.args.get("carrera", type=str)
    if not malla_codigo:
        return render_template("index.html", error="Debe ser una carrera válida"), 400
    
    carrera_encontrada = next((c for c in Carreras if c["carr_codigo"] == malla_codigo), None)
    if not carrera_encontrada:
        return render_template("index.html", error="Carrera no encontrada"), 404
    
    try:
        codigo = str(malla_codigo).lower()
        
        # Obtener ramos obligatorios
        ramos_dict = ramos_carreras.get(int(codigo), {})
        if not ramos_dict:
            return render_template("index.html", error="No se encontraron ramos para la carrera seleccionada."), 404
        
        ramos_lista = list(ramos_dict.values())
        
        # Obtener plantillas de electivos (con semestre recomendado)
        config_electivos = config_electivos_carreras.get(int(codigo), {})
        plantillas = []
        validaciones_especiales = config_electivos.get("_validaciones_especiales", {})
        ids_esp = set()
        if validaciones_especiales:
            bloque_principal = validaciones_especiales.get("bloque_principal")
            ids_esp.add(bloque_principal)
            bloque_otras = validaciones_especiales.get("bloque_otras")
            if bloque_otras:
                ids_esp.add(bloque_otras)
        for codigoPlantilla, info in config_electivos.items():
            if not codigoPlantilla.startswith("_"):
                es_especial = info["bloque_id"] in ids_esp
                nota = validaciones_especiales.get("nota", "") if es_especial else ""
                plantillas.append({
                    "codigo": codigoPlantilla,
                    "nombre": info["nombre"] if not info.get("nombre_alt") else info["nombre_alt"],
                    "creditos": info["creditos"],
                    "semestre": str(info["semestre"]),
                    "bloque_id": info["bloque_id"],
                    "requisitos": None,
                    "equivalencias": None,
                    "url_programa": None,
                    "estaciones": [],
                    "ultimo_anio": None,
                    "es_electivo": True,
                    "nota": nota
                })
        # Combinar ramos obligatorios + plantillas de electivos
        todos_ramos = ramos_lista + plantillas
        
        ramos_agrupados = agrupar_y_ordenar(todos_ramos, "semestre")
        
        return render_template("malla.html", ramos=ramos_agrupados, carrera=carrera_encontrada["nombre"])
    
    except Exception as e:
        return render_template("index.html", error=f"Error interno del servidor: {e}"), 500

# --- API Routes ---
@app.route("/api/electivos/<carrera>/<bloque_id>/ramos-validos")
def get_ramos_validos(carrera, bloque_id):
    """
    Obtiene los ramos válidos de un bloque de electivos con info completa del catálogo.
    Usada cuando el usuario clickea una plantilla de electivo para ver qué ramos puede elegir.
    """
    try:
        codigo = carrera.lower()
        electivos = electivos_carreras.get(int(codigo), {})
        
        if bloque_id not in electivos:
            return jsonify({"error": "Bloque no encontrado"}), 404
        
        bloque = electivos[bloque_id]

        especial = {}
        bloque_especial = {}
        nota = ""
        validaciones = config_electivos_carreras[int(carrera)].get("_validaciones_especiales")
        if validaciones and bloque_id in validaciones.get("bloque_principal", []):
            id_especial = validaciones.get("bloque_otras")
            bloque_especial = electivos.get(id_especial, {})
            nota = bloque_especial.get("nota", "")
            especial = {
                "id": bloque_especial.get("id", ""),
                "nombre": bloque_especial.get("nombre", ""),
                "creditos": bloque_especial.get("creditos", 0),
                "ramos": [],
                "nota": nota
            }
        
        # Obtener info completa de cada ramo válido
        ramos = []
        for ramo_info in bloque.get("ramos_validos", []):
            cod = ramo_info["codigo"]
            if cod in catalogo:
                ramo_completo = {**ramo_info, **catalogo[cod]}
                ramos.append(ramo_completo)
            else:
                ramos.append(ramo_info)  # Si no está en catálogo, devolver info básica
        ramos_especial = []
        if bloque_especial:
            for ramo_info in bloque_especial.get("ramos_validos", []):
                cod = ramo_info["codigo"]
                if cod in catalogo:
                    ramo_completo = {**ramo_info, **catalogo[cod]}
                    ramos_especial.append(ramo_completo)
                else:
                    ramos_especial.append(ramo_info)  # Si no está en catálogo, devolver info básica
            especial["ramos"] = ramos_especial
        
        return jsonify({
            "bloque": {
                "id": bloque_id,
                "nombre": bloque["nombre"],
                "creditos": bloque["creditos"],
                "ramos": ramos
            },
            "bloque_especial": especial
        })
    
    except Exception as e:
        return jsonify({"error": str(e)}), 500 # Mirar este error y si es correcto mandar solo el mensaje


@app.route("/api/verificar-requisitos", methods=["POST"])
def verificar_requisitos():
    """
    Verifica qué ramos están disponibles y cuáles están bloqueados.
    Recibe:
    - ramos_aprobados: lista de códigos de ramos ya completados
    - creditos: cantidad de créditos acumulados
    - todos_los_ramos: lista de todos los ramos con sus requisitos
    
    Devuelve:
    - disponibles: lista de códigos de ramos que cumplen requisitos
    - bloqueados: lista de códigos de ramos que no cumplen requisitos
    """
    try:
        datos = request.json
        ramos_aprobados = set(datos.get("ramos_aprobados", []))
        creditos = datos.get("creditos", 0)
        todos_los_ramos = datos.get("todos_los_ramos", {})

        # Expandir ramos_aprobados con equivalentes transitivos usando catalogo_equivalentes
        ramos_aprobados_expandidos = set(ramos_aprobados)
        for codigo in list(ramos_aprobados):
            equivalentes = catalogo_equivalentes.get(codigo, [])
            ramos_aprobados_expandidos.update(equivalentes)

        estado = {
            "ramos_aprobados": ramos_aprobados_expandidos,
            "creditos": creditos
        }

        disponibles = []
        bloqueados = []

        for codigo, ramo in todos_los_ramos.items():
            requisitos = ramo.get("requisitos")

            # Revisar equivalentes transitivos
            equivalentes = set([codigo])
            equivalentes.update(catalogo_equivalentes.get(codigo, []))

            # No verificar ramos ya aprobados ni equivalentes
            if equivalentes & ramos_aprobados_expandidos:
                continue

            # Verificar si cumple requisitos
            if cumple_requisito(requisitos, estado):
                disponibles.append(codigo)
            else:
                bloqueados.append(codigo)

        return jsonify({
            "disponibles": disponibles,
            "bloqueados": bloqueados
        })
    
    except Exception as e:
        return jsonify({
            "error": str(e)
        }), 500
    
@app.route("/api/catalogo-equivalentes")
def api_catalogo_equivalentes():
    """Devuelve el catálogo de equivalencias transitivas (clave: ramo, valor: lista de equivalentes)."""
    return jsonify(catalogo_equivalentes)
    
# --- Filters ---
@app.template_filter('a_romano')
def a_romano_filter(num):
    # Convierte un número entero a romano (si el número es mayor a 3999, no se convierte)
    if num < 1 or num > 3999:
        return "Número fuera de rango"
    valores = [
        (1000, "M"), (900, "CM"), (500, "D"), (400, "CD"),
        (100, "C"), (90, "XC"), (50, "L"), (40, "XL"),
        (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")
    ]
    resultado = ""
    i = 0
    valor, simbolo = valores[0][0], valores[0][1]
    while num > 0:
        if num >= valor:
            resultado += simbolo
            num -= valor
        elif num < valor and num != 0:
            i += 1
            valor, simbolo = valores[i][0], valores[i][1]
    return resultado

@app.template_filter('escape') # No sé si lo vaya a usar, pero lo dejo por si acaso
def escape_filter(s):
    return escape(s)