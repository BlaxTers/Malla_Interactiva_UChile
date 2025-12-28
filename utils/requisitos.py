def parsear_seguro(texto):
    try:
        return cumple_requisito(texto)
    except Exception as e:
        return {
            "tipo": "error",
            "mensaje": str(e),
            "entrada": texto
        }

""""
def parsear_requisitos(texto):
    
    Parsea los requisitos de un ramo en formato texto.
    
    Parámetros:
        texto (str): Texto con los requisitos, por ejemplo: "(CC1001/CC1002),CR90".
        estado (dict): Estado del alumno (ramos aprobados, créditos).
    
    Retorna:
        dict: Estructura de requisitos parseada.
    

    if not texto:
        return ""
    
    texto = texto.replace(" ", "").strip() # Eliminar espacios en blanco del texto

    abre_par = texto.count("(")  # Buscar paréntesis
    cierre_par = texto.count(")")

    if abre_par != cierre_par:
        raise ValueError("Los paréntesis no están balanceados en el texto de los requisitos.")
    
    if texto.startswith("("):
        # Si no termina con paréntesis, lo buscamos
        index = buscar_parentesis(texto)
        if index == len(texto) -1:
            return parsear_requisitos(texto[1:-1])  # Si el cierre está al final, lo quitamos y parseamos el interior
        operacion_char = texto[index + 1]
        operacion = "all" if operacion_char == "," else "any" if operacion_char == "/" else None
        if operacion is None:
            raise ValueError("Operación no reconocida después de los paréntesis.")
        else:
            # Partimos el texto en dos partes: antes y después del paréntesis
            partes1 = split(texto[1:index], ",") if operacion == "all" else split(texto[1:index], "/")
            partes2 = split(texto[index + 2:], ",") if operacion == "all" else split(texto[index + 2:], "/")
            return {
                "tipo": operacion,
                "elementos": [parsear_requisitos(p) for p in (partes1 + partes2)]
            }
    
    # Primero intentamos partir por "/" (disyunción, 'any')
    elif buscar_operador_principal(texto) == "/":
        partes = split(texto, "/")
        return {
            "tipo": "any",
            "elementos": [parsear_requisitos(p) for p in partes]
        }

    # Luego por "," (conjunción, 'all')
    elif buscar_operador_principal(texto) == ",":
        partes = split(texto, ",")
        return {
            "tipo": "all",
            "elementos": [parsear_requisitos(p) for p in partes]
        }
    
    # De aquí en adelante, asumimos que ya no hay más listas anidadas, por lo que es un ramo o un crédito
    if texto.startswith("CR"):
        return {
            "tipo": "creditos",
            "creditos": int(texto[2:])
        }
    
    # Un solo ramo
    elif texto == "AUTOR":
        return {
            "tipo": "autor",
            "codigo": texto
        }
    else:
        return {
            "tipo": "ramo",
            "codigo": texto
        }
"""""

def cumple_requisito(texto, estado):
    """
    Verifica si una lista de ramos aprobados cumple con un requisito dado.
    
    Parámetros:
        texto (string): Estructura de requisito parseada.
        estado (dict): Estado del alumno con información relevante
    
    Retorna:
        bool: True si se cumple el requisito, False en caso contrario.
    """
    if not texto:
        return True # Sin requisitos es un requisito cumplido
    
    texto = texto.replace(" ", "").strip() # Eliminar espacios en blanco del texto

    abre_par = texto.count("(")  # Buscar paréntesis
    cierre_par = texto.count(")")

    if abre_par != cierre_par:
        raise ValueError("Los paréntesis no están balanceados en el texto de los requisitos.")
    
    if texto.startswith("("):
        # Buscamos el paréntesis de cierre
        index = buscar_parentesis(texto)
        
        # Si el paréntesis cierra al final, quitamos los paréntesis y recursamos
        if index == len(texto) - 1:
            return cumple_requisito(texto[1:-1], estado)
        
        # Si hay contenido después del paréntesis, necesitamos un operador
        operacion_char = texto[index + 1]
        if operacion_char not in ["/", ","]:
            raise ValueError(f"Operación no reconocida después de los paréntesis: '{operacion_char}'")
        
        # Splitear todo el texto por el operador encontrado
        separador = operacion_char
        partes = split(texto, separador)
        
        # Aplicar lógica según el operador
        if separador == ",":
            return all(cumple_requisito(p, estado) for p in partes)
        else:  # separador == "/"
            return any(cumple_requisito(p, estado) for p in partes)
    
    # Primero intentamos partir por "/" (disyunción, 'any')
    elif buscar_operador_principal(texto) == "/":
        partes = split(texto, "/")
        return any(cumple_requisito(p, estado) for p in partes)

    # Luego por "," (conjunción, 'all')
    elif buscar_operador_principal(texto) == ",":
        partes = split(texto, ",")
        return all(cumple_requisito(p, estado) for p in partes)
    
    # De aquí en adelante, asumimos que ya no hay más listas anidadas, por lo que es un código de ramo, AUTOR o un crédito
    if texto.startswith("CR"):
        creditos = int(texto[2:])
        return estado["creditos"] >= creditos
    
    # Un solo ramo, puede ser AUTOR o un código de ramo
    elif texto == "AUTOR":
        return True
    # Si es un ramo
    else:
        return texto in estado["ramos_aprobados"]

def split(texto, separador):
    partes = []
    nivel = 0
    actual = ""

    for char in texto:
        if char == "(":
            nivel += 1

        elif char == ")":
            nivel -= 1

        if char == separador and nivel == 0:
            partes.append(actual)
            actual = ""
        else:
            actual += char
    
    if actual:
        partes.append(actual)
    return partes

def buscar_parentesis(texto):
    """
    Asumiendo que el texto tiene paréntesis balanceados y que empieza con un paréntesis,
    busca el índice del paréntesis de cierre correspondiente al primer paréntesis de apertura.
        Parámetros:
        texto (str): Texto con paréntesis balanceados.
        Retorna:
        int: Índice del paréntesis de cierre correspondiente al primer paréntesis de apertura.
    """
    if not texto.startswith("("):
        raise ValueError("El texto debe comenzar con un paréntesis de apertura.")

    nivel = 0
    for i, char in enumerate(texto):
        if char == "(":
            nivel += 1
        elif char == ")":
            nivel -= 1
            if nivel == 0:
                return i

    raise ValueError("No se encontró un paréntesis de cierre correspondiente.")

def buscar_operador_principal(texto): # Busca el operador principal (/,,) en el texto, ignorando los que están dentro de paréntesis.
    nivel = 0
    for char in texto:
        if char == "(":
            nivel += 1
        elif char == ")":
            nivel -= 1
        elif nivel == 0 and char in ["/", ","]:
            return char
    return None