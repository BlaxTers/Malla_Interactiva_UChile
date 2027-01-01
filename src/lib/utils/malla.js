export function aRomano(num) {
    if (num < 1 || num > 3999) {
        return 'Numero fuera de rango';
    }

    const valores = [
        [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'],
        [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'],
        [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ];

    let restante = num;
    let resultado = '';

    for (const [valor, simbolo] of valores) {
        while (restante >= valor) {
            resultado += simbolo;
            restante -= valor;
        }
    }

    return resultado;
}

// Lo que no tiene un semestre conocido, y las dos columnas de los minors
const COLUMNAS_SIN_NUMERO = { 0: 'Sin semestre', '-1': 'Obligatorios', '-2': 'Electivos' };

export function tituloSemestre(semestre) {
    const numero = Number.parseInt(semestre, 10);
    if (!Number.isFinite(numero)) {
        return semestre;
    }
    return COLUMNAS_SIN_NUMERO[numero] || aRomano(numero);
}

export function obtenerSimbolosRamo(ramo) {
    const simbolos = [];
    const requisitos = String(ramo?.requisitos || '');
    const estaciones = Array.isArray(ramo?.estaciones) ? ramo.estaciones : [];

    if (requisitos.includes('AUTOR')) {
        simbolos.push({
            clase: 'simbolo simbolo-especial',
            texto: '⭐',
            titulo: 'Este ramo considera AUTOR en sus requisitos'
        });
    }

    const normalizar = (s) =>
        String(s || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();

    const estacionesNorm = new Set(estaciones.map(normalizar));
    const tieneOtonio = estacionesNorm.has('otono');
    const tienePrimavera = estacionesNorm.has('primavera');
    const tieneVerano = estacionesNorm.has('verano');

    if (tieneOtonio && !tienePrimavera) {
        simbolos.push({
            clase: 'simbolo simbolo-estacion simbolo-otonio',
            texto: 'O',
            titulo: 'Disponible en Otoño'
        });
    }

    if (tienePrimavera && !tieneOtonio) {
        simbolos.push({
            clase: 'simbolo simbolo-estacion simbolo-primavera',
            texto: 'P',
            titulo: 'Disponible en Primavera'
        });
    }

    if (tieneVerano) {
        simbolos.push({
            clase: 'simbolo simbolo-estacion simbolo-verano',
            texto: 'V',
            titulo: 'Disponible en Verano'
        });
    }

    return simbolos;
}
