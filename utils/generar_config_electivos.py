"""
Script para generar configuración de electivos del die que mapea plantillas a bloques reales.
Lee los bloques extraídos y crea el archivo de configuración.
"""
from utils import quitar_tildes
import json
import os

def generar_config_die():
    """Genera configuración para DIE basándose en electivos extraídos."""
    categoria = quitar_tildes("Título Profesional").lower().replace(' ', '_')
    codigo = "die"
    ruta_electivos = f"data/carreras/{categoria}/{codigo}/electivos.json"
    ruta_config = f"data/carreras/{categoria}/{codigo}/config_electivos.json"

    # Leer bloques reales extraídos
    with open(ruta_electivos, "r", encoding="utf-8") as f:
        bloques = json.load(f)

    # Semestres recomendados por plantilla (de ElectivosDIE en ramos.py)
    semestres = {
        "FX0001": 2, "FX0002": 4, 
        "FI2004/IQ2212": 4,
        "FX0003": 6, "FX0004": 6,
        "EX0001": 7, "EX0002": 8,
        "NX0001": 8, "LX0001": 8,
        "EE0001": 9, "EE0002": 9, "EE0003": 9,
        "EE0004": 10, "EE0005": 10, "EE0006": 10
    }
    
    # Créditos por plantilla: FX tienen 3 créditos, el resto 6
    creditos_plantilla = {
        "FX0001": 3, "FX0002": 3, "FX0003": 3, "FX0004": 3,
        "FI2004/IQ2212": 6,
        "EX0001": 6, "EX0002": 6,
        "NX0001": 6, "LX0001": 6,
        "EE0001": 6, "EE0002": 6, "EE0003": 6,
        "EE0004": 6, "EE0005": 6, "EE0006": 6
    }
    
    # Nombres alternativos cortos para mostrar en la malla
    nombres_alternativos = {
        "FX0001": "Formación Integral",
        "FX0002": "Formación Integral",
        "FI2004/IQ2212": "Termodinámica/ Termodinámica Química",
        "FX0003": "Formación Integral Licenciatura",
        "FX0004": "Formación Integral Licenciatura",
        "EX0001": "Electivo de Licenciatura",
        "EX0002": "Electivo de Licenciatura",
        "NX0001": "Núcleo de Especialización",
        "LX0001": "Laboratorio de Especialización",
        "EE0001": "Electivo de Especialización",
        "EE0002": "Electivo de Especialización",
        "EE0003": "Electivo de Especialización",
        "EE0004": "Electivo de Especialización",
        "EE0005": "Electivo de Especialización",
        "EE0006": "Electivo de Especialización"
    }
    
    # Mapeo manual: nombre del bloque → plantillas que usan ese bloque
    mapeo_plantillas = {
        "Formación Integral (FG/EH/EI/DR/FT)": ["FX0001", "FX0002"],
        "Formación Integral Licenciatura (FG/EH)": ["FX0003", "FX0004"],
        "FI2004/IQ2212": ["FI2004/IQ2212"],
        "Licenciatura Electivos Eléctrica V5": ["EX0001", "EX0002"],
        "Núcleo Línea de Especialización Eléctrica V5": ["NX0001"],
        "Laboratorio de Línea de Especialización Eléctrica V5": ["LX0001"],
        "Ingeniería Electivos Eléctrica, V5": ["EE0001", "EE0002", "EE0003", "EE0004", "EE0005", "EE0006"]
    }
    
    config = {}
    bloque_especialidad_id = None
    bloque_otras_id = None
    
    # Buscar bloques y mapear plantillas
    for bloque_id, bloque in bloques.items():
        nombre = bloque["nombre"]
        
        # Guardar IDs para validaciones especiales
        if "Ingeniería Electivos Eléctrica" in nombre:
            bloque_especialidad_id = bloque_id
        elif "Electivos Otros Departamentos" in nombre:
            bloque_otras_id = bloque_id
        
        # Mapear plantillas que correspondan a este bloque
        if nombre in mapeo_plantillas:
            for plantilla_id in mapeo_plantillas[nombre]:
                config[plantilla_id] = {
                    "bloque_id": bloque_id,
                    "nombre": nombre,
                    "nombre_alt": nombres_alternativos.get(plantilla_id),
                    "semestre": semestres.get(plantilla_id),
                    "creditos": creditos_plantilla.get(plantilla_id, 6)
                }
    
    # Configuración opcional para métricas de sub-bloque Otras Especialidades (sin mínimos obligatorios)
    if bloque_especialidad_id and bloque_otras_id:
        config["_validaciones_especiales"] = {
            "electivos_especialidad": {
                "bloque_principal": bloque_especialidad_id,
                "bloque_otras": bloque_otras_id,
                "creditos_totales": 36,
                "plantillas": ["EE0001", "EE0002", "EE0003", "EE0004", "EE0005", "EE0006"],
                "nota": "Se reportarán métricas de créditos de Otras Especialidades; no se aplica mínimo obligatorio" # De esto no estoy seguro aún
            }
        }
    
    # Guardar
    os.makedirs(f"data/carreras/{categoria}/{codigo}", exist_ok=True)
    with open(ruta_config, "w", encoding="utf-8") as f:
        json.dump(config, f, ensure_ascii=False, indent=2)
    
    return config


if __name__ == "__main__":
    print("Carreras con configuración disponible: DIE")
    
    while True:
        carrera = input("\nIngresa el código de carrera: ").strip().lower()
        
        if not carrera:
            print("Debes ingresar un código.")
            continue
        
        if carrera == "die":
            config = generar_config_die()
            print(f"\n✓ Configuración generada para DIE con {len(config)} plantillas")
            break
        else:
            print(f"Configuración para '{carrera.upper()}' no implementada aún.")
            continuar = input("¿Intentar con otra carrera? (s/n): ").strip().lower()
            if continuar != 's':
                break
