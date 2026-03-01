from flask import Flask, request, render_template, redirect, url_for, session, jsonify
from database import db
from werkzeug.utils import secure_filename
from markupsafe import escape
from utils.carreras import Carreras
from utils.utils import get_ramos_de_carrera, agrupar_y_ordenar
from utils.requisitos import cumple_requisito
import os
UPLOAD_FOLDER = 'static/uploads'

app = Flask(__name__)

app.secret_key = "your_secret_key" # Debo definir una clave aquí para?
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# --- Routes ---
@app.route("/")
def portada():
    # Se muestra la portada
    return render_template("index.html", carreras=Carreras)

@app.route("/malla")
def malla():
    malla = request.args.get("carrera", type=str)
    if not malla:
        return render_template("index.html", error = "Debe ser una carrera válida"), 400
    carrera_encontrada = next((c for c in Carreras if c["codigo"] == malla), None) # Next devuelve el primer elemento del iterador que hace el for, si no encuentra nada devuelve None
    if not carrera_encontrada:
        return render_template("index.html", error="Carrera no encontrada"), 404
    try:
        ramos = get_ramos_de_carrera(malla, 0) # Aquí se obtiene la lista de ramos de la carrera seleccionada (0 si extrae de los archivos locales, 1 si extrae de la base de datos)
        if not ramos:
            return render_template("index.html", error="No se encontraron ramos para la carrera seleccionada."), 404
        ramos = agrupar_y_ordenar(ramos, "semestre") # Agrupa y ordena los ramos por semestre
        return render_template("malla.html", ramos=ramos, carrera=carrera_encontrada["nombre"])
    except Exception as e:
        # Esto es un error real de servidor
        return render_template("error.html", error=f"Error interno del servidor: {e}"), 500

# --- API Routes ---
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
        todos_los_ramos = datos.get("todos_los_ramos", [])
        
        estado = {
            "ramos_aprobados": ramos_aprobados,
            "creditos": creditos
        }
        
        disponibles = []
        bloqueados = []
        
        for ramo in todos_los_ramos:
            codigo = ramo.get("codigo")
            requisitos = ramo.get("requisitos")
            
            # No verificar ramos ya aprobados
            if codigo in ramos_aprobados:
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