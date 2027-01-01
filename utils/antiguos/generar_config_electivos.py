"""
Script para generar configuración de electivos del die que mapea plantillas a bloques reales.
Lee los bloques extraídos y crea el archivo de configuración.
"""
import json
import os
import sys

# Para encontrar lo que está en utils/apoyo
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from apoyo.utils import quitar_tildes
from apoyo.carreras import Carreras

# Ramos obligatorios
carreras = Carreras if Carreras else []

def generar_codigo(nombre):
    """Genera código usando iniciales en mayúscula."""
    # Obtener iniciales de palabras significativas (ignorar preposiciones cortas)
    palabras_ignorar = {"en", "de", "del", "la", "el", "y", "e", "para", "con", "mención", "mencion", "a", "los", "las", "por", "al"}
    palabras = nombre.split()
    iniciales = "".join(
        p[0].upper() 
        for p in palabras 
        if p.lower() not in palabras_ignorar and len(p) > 1 and not p.startswith('(')
    )
    
    return iniciales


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
            "bloque_principal": bloque_especialidad_id,
            "bloque_otras": bloque_otras_id,
            "creditos_totales": 36,
            "creditos_otras_max": 18,
            "plantillas": ["EE0001", "EE0002", "EE0003", "EE0004", "EE0005", "EE0006"],
            "nota": "Se reportarán métricas de créditos de Otras Especialidades; no se aplica mínimo obligatorio" # De esto no estoy seguro aún
        }
    
    # Guardar
    os.makedirs(f"data/carreras/{categoria}/{codigo}", exist_ok=True)
    with open(ruta_config, "w", encoding="utf-8") as f:
        json.dump(config, f, ensure_ascii=False, indent=2)
    
    return config


if __name__ == "__main__":
    print(f"Carreras disponibles ({len(carreras)}):")
    for c in carreras:
        print(f"- {c['codigo']} ")
    
    while True:
        codigo = input("\nIngresa el código de carrera: ").strip().lower()
        
        if not codigo:
            print("Debes ingresar un código.")
            continue
        
        if codigo == "die":
            config = generar_config_die()
            print(f"\n✓ Configuración generada para DIE con {len(config)} plantillas")
            break
        else:
            carrera = next((c for c in Carreras if c["codigo"].lower() == codigo), None)
            if carrera:
                categoria = quitar_tildes(carrera["categoria"]).lower().replace(' ', '_')
                ruta_electivos = f"data/carreras/{categoria}/{codigo}/electivos.json"
                ruta_config = f"data/carreras/{categoria}/{codigo}/config_electivos.json"

                with open(ruta_electivos, "r", encoding="utf-8") as f:
                    bloques = json.load(f)

                config = {}
                print(f"\nConfigurando electivos para {carrera['nombre']} ({carrera['codigo']})")
                for bloque_id, bloque in bloques.items():
                    res = input(f"\nBloque: {bloque['nombre']}\nDesea asginar plantilla(s) a este bloque? (s/n): ")
                    if res.strip().lower() == 'n':
                        continue
                    elif res.strip().lower() == 's':
                        while True:
                            creditos = input("Ingrese los créditos asignados a cada plantilla: ")
                            if not creditos.isdigit() or bloque["creditos"] % int(creditos) != 0:
                                print(f"Créditos inválidos. El bloque tiene {bloque['creditos']} créditos.")
                                continue
                            break
                        while True:
                            plantillas_res = input("Desea asignar el código de las plantillas manualmente o usar los generados automáticamente? (m/a): ")
                            if plantillas_res.strip().lower() == 'm':
                                codigos_plantillas = input("Ingrese los códigos de las plantillas separados por comas: ")
                                codigos_plantillas = [n.strip() for n in codigos_plantillas.split(",") if n.strip()]
                                break
                            elif plantillas_res.strip().lower() == 'a':
                                num_plantillas = bloque["creditos"] // int(creditos)
                                # Se generan códigos automáticos a partir de las iniciales del nombre del bloque ignorando lo que esté dentro de paréntesis
                                # Seguido de los dos primeros dígitos del id del bloque y un número secuencial
                                iniciales = generar_codigo(bloque["nombre"])
                                codigos_plantillas = [f"{iniciales[-2:]}{bloque_id[-2:].upper()}{i+1:02d}" for i in range(num_plantillas)]
                                break
                            else:
                                print("Opción inválida. Intente nuevamente.")
                                continue
                        for codigo_plantilla in codigos_plantillas:
                            while True:
                                semestre = input(f"Ingrese el semestre recomendado para la plantilla {codigo_plantilla}: ")
                                if semestre.isdigit() and 1 <= int(semestre) <= 15:
                                    config[codigo_plantilla] = {
                                        "bloque_id": bloque_id,
                                        "nombre": bloque["nombre"],
                                        "nombre_alt": None,
                                        "semestre": int(semestre),
                                        "creditos": int(creditos)
                                    }
                                    break
                                else:
                                    print("Semestre inválido. Intente nuevamente.")
                                    continue 
                        while True:
                            nombre_alt_res = input("Desea asignar un nombre alternativo para mostrar en la malla? (s/n): ")
                            if nombre_alt_res.strip().lower() == 's':
                                res2 = input("¿Asignar el mismo nombre alternativo a todas las plantillas de este bloque? (s/n): ")
                                if res2.strip().lower() == 's':
                                    nombre_alt = input("Ingrese el nombre alternativo: ")
                                    for codigo_plantilla in codigos_plantillas:
                                        config[codigo_plantilla]["nombre_alt"] = nombre_alt
                                    break
                                elif res2.strip().lower() == 'n':
                                    for codigo_plantilla in codigos_plantillas:
                                        nombre_alt = input(f"Ingrese el nombre alternativo para la plantilla {codigo_plantilla}: ")
                                        config[codigo_plantilla]["nombre_alt"] = nombre_alt
                                    break
                            elif nombre_alt_res.strip().lower() == 'n':
                                break
                            else:
                                print("Opción inválida. Intente nuevamente.")
                                continue
                # Guardar
                os.makedirs(f"data/carreras/{categoria}/{codigo}", exist_ok=True)
                with open(ruta_config, "w", encoding="utf-8") as f:
                    json.dump(config, f, ensure_ascii=False, indent=2)
                print(f"\n✓ Configuración generada para {carrera['nombre']} con {len(config)} plantillas")
            else:
                print(f"Configuración para '{codigo.upper()}' no implementada aún.")
                continuar = input("¿Intentar con otra carrera? (s/n): ").strip().lower()
                if continuar != 's':
                    break
