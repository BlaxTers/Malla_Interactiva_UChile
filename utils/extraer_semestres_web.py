import requests
from bs4 import BeautifulSoup

def romano_a_arabigo(s):
    romanos = {'I': 1, 'V': 5, 'X': 10, 'L': 50, 'C': 100, 'D': 500, 'M': 1000}
    total = 0
    prev = 0
    for c in reversed(s.upper()):
        val = romanos.get(c, 0)
        if val < prev:
            total -= val
        else:
            total += val
        prev = val
    return total if total > 0 else None

def get_semestres_desde_web(url, nombre_mencion=None):
    """
    Extrae un diccionario {codigo: semestre} desde la página web de la carrera,
    detectando el semestre desde los encabezados de la tabla.
    Si nombre_mencion está definido, solo extrae los ramos de esa sección.
    """
    resp = requests.get(url)
    resp.raise_for_status()
    soup = BeautifulSoup(resp.text, 'html.parser')
    semestres = {}

    # Si se filtra por mención, buscar el <h3> correspondiente y solo procesar las tablas siguientes
    tablas = []
    if nombre_mencion:
        # Buscar todos los <h3> y comparar el texto
        h3s = soup.find_all('h3')
        for h3 in h3s:
            texto_h3 = h3.get_text(strip=True).lower()
            if nombre_mencion.lower() in texto_h3:
                # Tomar las tablas siguientes a este h3 hasta el próximo h3
                tablas = []
                siguiente = h3.find_next_sibling()
                while siguiente:
                    if siguiente.name == 'h3':
                        break
                    if siguiente.name == 'table':
                        tablas.append(siguiente)
                    siguiente = siguiente.find_next_sibling()
                break
        # Si no se encontró, usar todas las tablas
        if not tablas:
            tablas = soup.find_all('table')
    else:
        tablas = soup.find_all('table')

    semestre_actual = None
    for tabla in tablas:
        filas = tabla.find_all('tr')
        for fila in filas:
            # Buscar encabezado de semestre en <td> o <th> con clase 'celda-encabezado1' (compatibilidad)
            encabezados = fila.find_all(['td', 'th'], class_='celda-encabezado1')
            # También buscar encabezados en cualquier <td> o <th> si no hay clase (para casos especiales)
            if not encabezados:
                encabezados = fila.find_all(['td', 'th'])
            for celda in encabezados:
                # Extraer texto del <p> si existe, si no, del td/th
                p = celda.find('p')
                texto = p.get_text(strip=True) if p else celda.get_text(strip=True)
                # Buscar "SEMESTRE X" en el texto (soporta "Curso - SEMESTRE X" y variantes)
                import re
                match = re.search(r'SEMESTRE\s*([IVXLCDM0-9]+)', texto, re.IGNORECASE)
                if match:
                    semestre_str = match.group(1)
                    # Convertir números romanos a arábigos si es necesario
                    if semestre_str.isdigit():
                        semestre_actual = int(semestre_str)
                    else:
                        semestre_actual = romano_a_arabigo(semestre_str)
                    break  # Solo tomar el primer match de la fila
            # Buscar filas de ramos (formato clásico)
            celdas = fila.find_all('td', class_='celdas2')
            if semestre_actual and len(celdas) >= 2:
                codigo = celdas[0].get_text(strip=True)
                if codigo and any(char.isdigit() for char in codigo):
                    semestres[codigo] = semestre_actual
            # Buscar filas de ramos (formato Geología: <td> sin clase, con <p> o texto directo)
            elif semestre_actual:
                celdas_genericas = fila.find_all('td')
                if len(celdas_genericas) == 4:
                    # Extraer texto del <p> si existe, si no, del td
                    def get_texto_celda(td):
                        p = td.find('p')
                        return p.get_text(strip=True) if p else td.get_text(strip=True)
                    codigo = get_texto_celda(celdas_genericas[0])
                    if codigo and any(char.isdigit() for char in codigo):
                        semestres[codigo] = semestre_actual
    return semestres

if __name__ == "__main__":
    url = input("URL de la página de la carrera: ").strip()
    semestres = get_semestres_desde_web(url)
    print(f"Se extrajeron {len(semestres)} ramos con semestre:")
    for codigo, semestre in semestres.items():
        print(f"{codigo}: Semestre {semestre}")
