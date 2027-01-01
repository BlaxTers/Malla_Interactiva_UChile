/**
 * archivoPlan.js - Descarga un plan como archivo JSON y lo vuelve a leer.
 * Lo usan la malla normal (tipo 'malla') y la multimalla (tipo 'multimalla').
 *
 * El archivo pudo venir de otra persona o estar editado a mano: nada de lo que trae se usa sin pasar
 * por `limpiar`, porque los nombres terminan escritos en la página.
 */

const APP = 'malla-interactiva-uchile';
const VERSION = 1;
const PESO_MAXIMO = 2 * 1024 * 1024;

const esObjeto = (x) => Boolean(x) && typeof x === 'object' && !Array.isArray(x);
// Con /: hay electivos como FI2004/IQ2212
const esCodigo = (x) => typeof x === 'string' && /^[\w/-]{1,40}$/.test(x);
const esSemestre = (x) => typeof x === 'number' && x >= 1 && x <= 60 && Number.isInteger(x * 2);

const limpiarTexto = (texto) => {
    const limpio = texto.slice(0, 2000).replace(/[<>]/g, '').replace(/["`\\]/g, "'");
    // El navegador ignora los espacios y saltos de línea en un link: "java\nscript:" también cuenta
    return /^(javascript|data|vbscript):/i.test(limpio.replace(/[\u0000-\u0020]/g, '')) ? '' : limpio;
};

// Los únicos links de un plan son los programas de los ramos, y todos están en UCampus
const esLink = (clave) => /^url/i.test(clave);
const limpiarLink = (link) => (typeof link === 'string' && /^https:\/\/ucampus\.uchile\.cl\/[^\s<>"'`\\]*$/.test(link) ? link : '');

function limpiar(valor) {
    if (typeof valor === 'string') return limpiarTexto(valor);
    if (Array.isArray(valor)) return valor.map(limpiar);
    if (esObjeto(valor)) {
        return Object.fromEntries(Object.entries(valor)
            .filter(([clave]) => clave !== '__proto__')
            .map(([clave, v]) => [limpiarTexto(clave), esLink(clave) ? limpiarLink(v) : limpiar(v)]));
    }
    return valor;
}

const ramosConSemestre = (lista) => Array.isArray(lista) && lista.every((r) => esCodigo(r?.codigo) && esSemestre(r?.semestre));
const ramosSueltos = (lista) => Array.isArray(lista) && lista.every((r) => esCodigo(r?.codigo));
const semestres = (lista) => Array.isArray(lista) && lista.every(esSemestre);

const VALIDOS = {
    malla: (p) => esCodigo(p.carrera)
        && ramosConSemestre(p.ramosEnGenerador)
        && Array.isArray(p.ramosSeleccionados) && p.ramosSeleccionados.every((r) => esCodigo(r) || esCodigo(r?.codigo))
        && esObjeto(p.ramosElectivos)
        && ramosSueltos(p.ramosFueraMalla)
        && semestres(p.semestresVeranoActivos)
        && esSemestre(p.semestreActual),
    multimalla: (p) => esCodigo(p.carrera1) && esCodigo(p.carrera2)
        && ramosConSemestre(p.seleccionados)
        && esObjeto(p.electivosSeleccionados)
        && ramosSueltos(p.ramosFueraMalla)
        && semestres(p.semestresVeranoActivos)
        && esSemestre(p.semestreActual)
};

const NOMBRE_TIPO = { malla: 'Malla', multimalla: 'Multimalla' };

/** Descarga el plan. `titulo` va en el nombre del archivo y se muestra al cargarlo. `aprobados` son códigos de ramos. */
export function descargarPlan({ tipo, titulo, plan, aprobados = [] }) {
    const contenido = { app: APP, version: VERSION, tipo, titulo, guardado: new Date().toISOString(), plan, aprobados };
    const url = URL.createObjectURL(new Blob([JSON.stringify(contenido, null, 2)], { type: 'application/json' }));

    const hoy = new Date();
    const fecha = [hoy.getFullYear(), hoy.getMonth() + 1, hoy.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const nombre = titulo.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

    const link = document.createElement('a');
    link.href = url;
    link.download = `plan-${nombre}-${fecha}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Revisa el texto de un archivo. Si no sirve, lanza un Error con un mensaje para la persona.
 * Sin `tipoEsperado` acepta planes de Malla y de Multimalla.
 * `aprobados` viene en null si el archivo es de antes de que existiera la página de avance.
 */
export function leerPlan(texto, tipoEsperado = null) {
    let archivo;
    try {
        archivo = JSON.parse(texto);
    } catch {
        throw new Error('No se pudo leer el archivo. Tiene que ser el .json que descargaste desde esta página.');
    }
    if (!esObjeto(archivo) || archivo.app !== APP || !VALIDOS[archivo.tipo] || !esObjeto(archivo.plan)) {
        throw new Error('Este archivo no es un plan de esta página.');
    }
    if (archivo.version > VERSION) {
        throw new Error('Este plan se guardó con una versión más nueva de la página. Recárgala e inténtalo de nuevo.');
    }
    if (tipoEsperado && archivo.tipo !== tipoEsperado) {
        throw new Error(`Este plan es de ${NOMBRE_TIPO[archivo.tipo]}. Cárgalo desde esa sección.`);
    }
    const plan = limpiar(archivo.plan);
    if (!VALIDOS[archivo.tipo](plan)) {
        throw new Error('El archivo está incompleto o fue modificado, así que no se cargó.');
    }
    return {
        tipo: archivo.tipo,
        titulo: limpiarTexto(String(archivo.titulo || '')).slice(0, 120),
        plan,
        aprobados: Array.isArray(archivo.aprobados) ? archivo.aprobados.filter(esCodigo) : null
    };
}

/** Abre el selector de archivos y entrega el plan leído. Si algo falla, llama a `alFallar(mensaje)`. */
export function elegirPlan({ tipo = null, alLeer, alFallar }) {
    const entrada = document.createElement('input');
    entrada.type = 'file';
    entrada.accept = '.json,application/json';
    entrada.addEventListener('change', async () => {
        const [archivo] = entrada.files;
        if (!archivo) {
            return;
        }
        try {
            if (archivo.size > PESO_MAXIMO) {
                throw new Error('El archivo es demasiado grande para ser un plan.');
            }
            await alLeer(leerPlan(await archivo.text(), tipo));
        } catch (error) {
            alFallar(error.message);
        }
    });
    entrada.click();
}
