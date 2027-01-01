import unicodedata

def quitar_tildes(s):
    """Elimina tildes/acentos de un string unicode."""
    return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')