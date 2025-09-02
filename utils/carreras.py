from utils.ramos import RamosDIE, ElectivosDIE
# Aquí se guardan los datos de las carreras, sus ramos y los respectivos electivos que se deben tomar.

Carreras = [
    {"codigo": "DCC", "nombre": "Ingenieria Civil en Computación"},
    {"codigo": "DIE", "nombre": "Ingenieria Civil Eléctrica"},
    {"codigo": "DIM", "nombre": "Ingenieria Civil Matemática"},
    {"codigo": "DIMEC", "nombre": "Ingenieria Civil Mecánica"}
]

RamosYElectivos = {
    "DCC": [],
    "DIE": [RamosDIE, ElectivosDIE],
    "DIM": [],
    "DIMEC": []
}