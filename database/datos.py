from db import Carrera, Ramo, CarreraRamo, create_carrera, create_carrera_ramo # importa tus modelos
from utils.extraccion_ramos import extraer_ramos_desde_url
from utils.carreras import Carreras, RamosDIE

DCC= Carreras[0]  # Computación
DIE= Carreras[1]  # Eléctrica
DIM = Carreras[2]  # Matemática
def cargar_datos():
    # Cargar datos de la carrera DIE
    create_carrera(DIE["codigo"], DIE["nombre"])
    create_carrera_ramo(RamosDIE, DIE["codigo"])