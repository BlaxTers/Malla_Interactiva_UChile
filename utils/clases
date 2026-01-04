from utils.requisitos import cumple_requisito, parsear_seguro


class Ramo:
    def __init__(self, codigo, nombre, creditos, requisitos=""):
        self.codigo = codigo
        self.nombre = nombre
        self.creditos = creditos
        self.requisitos = requisitos

        # flags derivados
        self.requiere_autor = "AUTOR" in requisitos

    def puede_ser_tomado_por(self, alumno):
        if not self.requisitos:
            return True
        return cumple_requisito(self.requisitos, alumno.estado())
    
class Alumno:
    def __init__(self, ramos_aprobados):
        self.ramos_aprobados = ramos_aprobados

    def estado(self):
        return {
            "ramos_aprobados": {r.codigo for r in self.ramos_aprobados},
            "creditos": sum(r.creditos for r in self.ramos_aprobados)
        }
