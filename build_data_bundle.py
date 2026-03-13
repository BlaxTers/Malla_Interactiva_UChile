import json
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_DIR = ROOT / 'data'
OUTPUT_FILE = DATA_DIR / 'data_bundle.json'


def normalizar_categoria_para_ruta(categoria: str) -> str:
    categoria = unicodedata.normalize('NFD', str(categoria or ''))
    categoria = ''.join(ch for ch in categoria if unicodedata.category(ch) != 'Mn')
    return categoria.lower().replace(' ', '_')


def leer_json(path: Path, default):
    if not path.exists():
        return default
    with path.open('r', encoding='utf-8') as file:
        return json.load(file)


def construir_bundle(data_dir: Path) -> dict:
    carreras = leer_json(data_dir / 'carreras.json', {})
    catalogo = leer_json(data_dir / 'catalogo.json', {})

    detalle_por_carrera = {}
    disponibilidad_ramos = {}

    for categoria, lista in carreras.items():
        categoria_norm = normalizar_categoria_para_ruta(categoria)
        carreras_lista = lista if isinstance(lista, list) else []

        for carrera in carreras_lista:
            codigo = str(carrera.get('codigo', '')).strip()
            carr_codigo = str(carrera.get('carr_codigo', '')).strip()
            if not codigo or not carr_codigo:
                continue

            codigo_lower = codigo.lower()
            base = data_dir / 'carreras' / categoria_norm / codigo_lower

            ramos_path = base / 'ramos.json'
            electivos_path = base / 'electivos.json'
            config_path = base / 'config_electivos.json'

            ramos = leer_json(ramos_path, {})
            electivos = leer_json(electivos_path, {})
            config_electivos = leer_json(config_path, {})

            tiene_ramos = bool(ramos)
            disponibilidad_ramos[f'{categoria_norm}|{codigo_lower}'] = tiene_ramos

            detalle_por_carrera[carr_codigo] = {
                'ramos': ramos,
                'electivos': electivos,
                'config_electivos': config_electivos,
            }

    return {
        'version': 1,
        'generated_at': datetime.now(timezone.utc).isoformat(),
        'carreras': carreras,
        'catalogo': catalogo,
        'disponibilidad_ramos': disponibilidad_ramos,
        'detalle_por_carrera': detalle_por_carrera,
    }


def main() -> None:
    bundle = construir_bundle(DATA_DIR)
    OUTPUT_FILE.write_text(
        json.dumps(bundle, ensure_ascii=False, separators=(',', ':')),
        encoding='utf-8'
    )
    print(f"✔ Bundle generado: {OUTPUT_FILE}")


if __name__ == '__main__':
    main()
