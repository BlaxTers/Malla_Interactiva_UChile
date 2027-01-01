/**
 * guiaPasos.js - Textos de la guía de cada página. Para cambiar una explicación, se edita aquí.
 */

// Con el dedo se usa distinto: no hay "pasar el mouse"
const conDedo = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
const segun = (conMouse, tactil) => (conDedo ? tactil : conMouse);

const HAZ_CLIC = segun('Haz clic en', 'Toca');

const uno = (selector) => document.querySelector(selector);
const todos = (selector) => [...document.querySelectorAll(selector)];

const muestra = (clase, texto) => `<li><span class="guia-muestra ${clase}"></span>${texto}</li>`;

const COLORES = `
    <ul class="guia-lista">
        ${muestra('disponible', '<b>Borde verde:</b> ya lo puedes tomar.')}
        ${muestra('bloqueado', '<b>Gris:</b> te falta algún requisito.')}
        ${muestra('seleccionado', '<b>Azul:</b> lo elegiste para este semestre.')}
        ${muestra('tomado', '<b>Verde relleno:</b> lo cursaste en un semestre anterior.')}
    </ul>`;

const SIMBOLOS = `
    <ul class="guia-lista">
        <li>⭐ Pide AUTOR (autorización) o una cantidad de créditos.</li>
        <li><b>O</b> Solo se dicta en otoño. <b>P</b> Solo en primavera.</li>
        <li><b>V</b> También se dicta en verano.</li>
        <li>☠️ No se dicta hace más de dos años. ❓ Sin datos de cuándo se dictó.</li>
    </ul>
    <p>Son datos referenciales: confírmalos antes de inscribir.</p>`;

const VER_HORARIO = `
    <p><b>Ver horario tentativo</b> abre estos ramos en otra pestaña, para probar cómo quedaría tu semana.</p>`;

const AVISOS = `
    <ul class="guia-lista">
        <li>⚠️ Le faltan requisitos en ese semestre.</li>
        <li><i>Suele dictarse en primavera:</i> lo pusiste en otoño, o al revés. Es solo un dato, puedes dejarlo ahí.</li>
    </ul>`;

const OPCIONES = `
    <ul class="guia-lista">
        <li><b>Ignorar AUTOR:</b> revisa solo los ramos que se piden como requisito.</li>
        <li><b>Contar ramos equivalentes:</b> si pasaste un ramo, cuentan también sus equivalentes.</li>
        <li><b>Aprobar solos los electivos con pocas opciones:</b> si un electivo tiene pocas alternativas (como Termodinámica o Termodinámica Química), se cuentan todas como aprobadas aunque no hayas elegido una. <b>Hasta cuántas opciones</b> fija qué es “pocas”.</li>
        <li><b>Permitir ramos sin cumplir requisitos:</b> deja elegir cualquier ramo. Mientras esté activa, sacar un ramo no quita los que dependían de él.</li>
        <li><b>Marcar los ramos que se abren:</b> marca en celeste lo que se desbloquea con cada ramo.</li>
        <li><b>Mostrar flechas entre ramos:</b> une con flechas el ramo con sus requisitos y con lo que abre.</li>
        <li><b>Avisar si un ramo se dicta en otra época:</b> muestra “Suele dictarse en…” cuando no calza con el semestre.</li>
    </ul>`;

const tarjetaElectivo = (selector) => uno(`${selector} .btn-config-electivo`)?.closest(selector);

// Muestra el engranaje mientras dura el paso
const conEngranaje = (selector) => ({
    zona: () => tarjetaElectivo(selector),
    antes: () => tarjetaElectivo(selector).classList.add('guia-ver-engranaje'),
    despues: () => tarjetaElectivo(selector).classList.remove('guia-ver-engranaje')
});

const menuCerrado = () => uno('#menu-opciones')?.classList.contains('hidden');
const abrirOpciones = () => menuCerrado() && uno('#opciones-toggle').click();
const cerrarOpciones = () => !menuCerrado() && uno('#opciones-toggle').click();

// Se ve una sola carrera a la vez (ver celular.css)
const angosta = () => window.matchMedia('(max-width: 760px)').matches;

// Un ramo de la primera malla con requisito a la vista, que además abra otros: así el ejemplo muestra los dos colores
function ramoDeEjemplo(selector) {
    const ramos = todos(selector).filter((el) => el.getClientRects().length);
    const codigos = new Set(ramos.map((el) => el.dataset.codigo));
    const pide = (el) => (el.dataset.requisitos || '').split(/[^A-Z0-9]+/i).filter((codigo) => codigos.has(codigo));
    const pedidos = new Set(ramos.flatMap(pide));
    const candidatos = ramos.filter((el) => pide(el).length);
    return candidatos.find((el) => pedidos.has(el.dataset.codigo)) || candidatos[0];
}

// Usa el mismo evento que el mouse, para mostrar el resaltado real de la página
const simularMouse = (el, tipo) => el?.dispatchEvent(new PointerEvent(tipo, { pointerType: 'mouse' }));

function pasoRequisitos(selector) {
    // En pantallas angostas la página se detiene en la primera zona: tiene que ser la de más arriba
    const arriba = (el) => el.getBoundingClientRect().top;
    const deArribaAbajo = (els) => (angosta() ? els.sort((a, b) => arriba(a) - arriba(b)) : els);
    return {
        titulo: 'Requisitos de un ramo',
        zona: () => deArribaAbajo([ramoDeEjemplo(selector), ...todos(`${selector}.requerido, ${selector}.abre`)]),
        antes: () => {
            ramoDeEjemplo(selector).classList.add('guia-ejemplo');
            simularMouse(ramoDeEjemplo(selector), 'pointerenter');
        },
        despues: () => {
            ramoDeEjemplo(selector).classList.remove('guia-ejemplo');
            simularMouse(ramoDeEjemplo(selector), 'pointerleave');
        },
        texto: () => `<p>${segun('Pasa el mouse sobre un ramo', 'Toca un ramo y la malla se pinta')}. Por ejemplo:</p>
            <ul class="guia-lista">
                ${muestra('ejemplo', `<b>Azul:</b> ${ramoDeEjemplo(selector).dataset.nombre}, el ramo del ejemplo.`)}
                ${muestra('requerido', '<b>Naranjo:</b> lo que necesitas antes de tomarlo.')}
                ${muestra('abre', '<b>Celeste:</b> lo que se abre cuando lo apruebas.')}
            </ul>`,
        paraQue: 'ver qué te frena y qué ramos conviene no atrasar.'
    };
}

const pasoSemestres = {
    titulo: 'Avanzar de semestre',
    zona: () => todos('.barra-semestre, .navegacion-semestres').find((el) => el.getClientRects().length && getComputedStyle(el).position === 'fixed')
        || uno('.navegacion-semestres'),
    texto: `<p>Con <b>→</b> pasas al semestre siguiente. Lo que elegiste antes cuenta como aprobado, así que se abren ramos nuevos en la malla.</p>
        <p>Con <b>←</b> vuelves a corregir. ${segun('<b>Seleccionar Semestre</b> salta directo a uno.', 'Toca el centro para ir a “Arma tu semestre” y volver.')}</p>`
};

const pasoVerano = (selector) => ({
    titulo: 'Semestre de verano',
    zona: () => uno(selector),
    texto: `<p>¿Vas a tomar ramos en verano? Desde un semestre par, presiona <b>Agregar semestre de verano</b>. Por ejemplo, desde el 2 se crea el <b>2&#8209;V</b>, que va antes del 3, y eliges sus ramos igual que en los demás.</p>
        <p>Para borrarlo, vuelve al 2&#8209;V con las flechas y presiona <b>Quitar semestre de verano</b>. También se quitan los ramos que pusiste ahí.</p>`
});

const pasoPasarAMultimalla = {
    titulo: 'Combinar con otra malla',
    zona: () => uno('#pasar-a-multimalla'),
    texto: '<p><b>Pasar a Multimalla</b> lleva una copia de tu plan para combinarlo con otra malla. Lo que tienes aquí queda igual.</p>',
    paraQue: 'ver cuánto te falta para una doble titulación o un magíster.'
};

const pasoMenu = {
    titulo: 'Menú y modo oscuro',
    zona: () => uno('#nav-toggle'),
    texto: '<p>Con <b>☰</b> vas a las otras secciones. Al final del menú, <b>Tema</b> cambia entre modo claro y oscuro.</p>'
};

const pasoArchivo = {
    titulo: 'Tu avance y tu plan en un archivo',
    zona: () => ['#ver-avance', '#descargar-plan', '#cargar-plan'].map(uno),
    texto: `<p><b>Ver mi avance</b> muestra tu plan completo en otra pestaña, para ir tachando los ramos que apruebas.</p>
        <p><b>Descargar plan</b> guarda en tu equipo un archivo con todos tus semestres, y <b>Cargar plan</b> lo abre de nuevo.</p>`,
    paraQue: 'pasar tu plan a otro equipo, respaldarlo o compartirlo.'
};

const pasoInfo = {
    titulo: 'Ver detalles de ramos',
    zona: () => uno('#toggle-ramo-info'),
    texto: `<p>Con este botón activo, hacer clic en un ramo muestra su ficha en vez de elegirlo: requisitos, equivalencias, cuándo se dicta, el programa y su historial en U-Cursos (con tu cuenta). Pasa el mouse sobre un código para ver el nombre del ramo.</p>
        <p>Presiónalo de nuevo para volver a elegir ramos.</p>`
};

const pasoOpciones = (extra = '') => ({
    titulo: 'Opciones',
    zona: () => (menuCerrado() ? uno('#opciones-toggle') : uno('#menu-opciones')),
    antes: abrirOpciones,
    despues: cerrarOpciones,
    texto: OPCIONES + extra
});

const pasoFueraDeMalla = (selector) => ({
    titulo: 'Ramos no usados',
    zona: () => uno(selector),
    texto: `<p><b>Agregar desde catálogo</b> busca cualquier ramo de la facultad, aunque no esté en tu malla. Queda guardado en esta lista.</p>
        <p>${segun('Haz clic en él', 'Tócalo y presiona <b>Agregar</b>')} para ponerlo en el semestre que estás viendo.</p>`,
    paraQue: 'sumar ramos extra o tener a mano los que te interesan.'
});

// ----- Ventana de electivos -----

// Los filtros parten cerrados: se abren para el paso y quedan como estaban
const filtrosAbiertos = (boton, zona) => {
    let losAbri = false;
    const abiertos = () => uno(boton).getAttribute('aria-expanded') === 'true';
    return {
        zona: () => (abiertos() ? uno(zona) : uno(boton)),
        antes: () => {
            losAbri = !abiertos();
            if (losAbri) uno(boton).click();
        },
        despues: () => losAbri && uno(boton).click()
    };
};

const LISTA_ELECTIVOS = {
    titulo: 'La lista',
    zona: () => uno('.electivos-lista'),
    texto: `<p>Estos ramos sirven para este espacio. ${HAZ_CLIC} uno para ponerlo; si ya estaba elegido, lo quita.</p>
        <p>Arriba está cuántos créditos pide el espacio. Si eliges un ramo de menos, la ventana sigue abierta para que sumes otro.</p>
        <p>Los que se ven apagados no se pueden elegir: ya están en tu malla o pasan un límite de la malla.</p>`
};

const SIN_SELECCION = {
    titulo: 'Sin selección',
    zona: () => uno('.electivo-item.sin-seleccion') || uno('.electivos-lista'),
    texto: '<p>Saca lo que elegiste y deja el espacio vacío, como al principio.</p>'
};

const BUSCAR_ELECTIVO = {
    titulo: 'Buscar',
    zona: () => uno('.electivos-busca'),
    texto: '<p>Escribe parte del nombre o del código. No importan las tildes ni las mayúsculas.</p>'
};

const TEXTO_FILTROS = `
    <p>Esconden ramos de la lista, sin cambiar tu malla. Quedan guardados para la próxima vez.</p>
    <ul class="guia-lista">
        <li><b>Ramos no disponibles:</b> los que no puedes elegir ahora.</li>
        <li><b>Ramos descontinuados:</b> los que no se dictan hace más de dos años, y los cursos validados, que no tienen datos de cuándo se dictan.</li>
    </ul>`;

const pasosElectivos = [
    LISTA_ELECTIVOS,
    SIN_SELECCION,
    BUSCAR_ELECTIVO,
    { titulo: 'Filtros', ...filtrosAbiertos('.filtros-toggle-btn', '.electivos-filtros'), texto: TEXTO_FILTROS }
];

const COINCIDIR = {
    titulo: 'Coincidir con la otra malla',
    ...filtrosAbiertos('.filtros-toggle-btn-mm', '.electivos-filtros-mm'),
    texto: `<ul class="guia-lista">
            <li><b>Buscar ramos que sirvan en ambas mallas:</b> los marca con “Coincide”. Activa las opciones de abajo.</li>
            <li><b>Electivo de la otra malla:</b> con cuál se compara la lista.</li>
            <li><b>Solo ramos que coinciden:</b> esconde el resto.</li>
            <li><b>Ponerlo también en la otra malla:</b> al elegir un ramo que coincide, queda puesto en las dos.</li>
        </ul>`,
    paraQue: 'cumplir un electivo de cada malla con un solo ramo.'
};

const pasosElectivosMultimalla = [
    LISTA_ELECTIVOS,
    SIN_SELECCION,
    BUSCAR_ELECTIVO,
    { titulo: 'Filtros', ...filtrosAbiertos('.filtros-toggle-btn-mm', '.electivos-filtros-mm'), texto: TEXTO_FILTROS },
    COINCIDIR
];

// En la guía principal va solo lo esencial; el detalle está en el botón "? Guía" de la ventana
const RESUMEN_VENTANA = {
    titulo: 'Elegir el ramo',
    // En pantallas angostas basta con los primeros ramos: así la tarjeta va abajo y no tapa el botón
    zona: () => [
        uno('.guia-boton-ventana'),
        ...(angosta() ? todos('.electivos-lista .electivo-item').slice(0, 3) : []),
        ...(angosta() && uno('.electivo-item') ? [] : [uno('.electivos-lista')])
    ],
    texto: `<p>Estos ramos sirven para este espacio. ${HAZ_CLIC} uno para ponerlo; si ya estaba elegido, lo quita.</p>
        <p>Arriba, el botón <b>? Guía</b> de esta ventana explica el resto: el buscador, los filtros y cómo dejar el espacio vacío.</p>`
};

// Abre la ventana de un electivo dentro de la guía principal y la cierra al salir de esos pasos
const enVentana = (selector, pasos) => pasos.map((paso) => {
    const ventana = () => uno('.modal-electivos-overlay, .modal-electivos-overlay-mm');
    return {
        ...paso,
        titulo: `Electivos: ${paso.titulo}`,
        deVentana: true,
        zona: () => (ventana() ? paso.zona() : tarjetaElectivo(selector)),
        antes: () => {
            if (!ventana()) {
                tarjetaElectivo(selector).querySelector('.btn-config-electivo').click();
                ventana().inert = true;
            }
            paso.antes?.();
        },
        despues: (siguiente) => {
            paso.despues?.();
            if (!siguiente?.deVentana) {
                ventana()?.querySelector('.modal-cerrar').click();
            }
        }
    };
});

// En el celular los ramos se usan desde su ficha (ver celular.js)
const TOCAR = '<p>Toca un ramo para ver su ficha: qué necesita, qué abre y los botones <b>Agregar</b> o <b>Quitar</b>. Toca un código para ver el nombre.</p>';

const pasosMalla = [
    {
        titulo: 'Tu malla',
        zona: () => uno('.malla-container'),
        texto: `<p>Cada columna es un semestre y cada tarjeta, un ramo. El color dice cómo está cada uno:</p>${COLORES}`
    },
    {
        titulo: 'Elegir un ramo',
        zona: () => uno('.ramo-bloque.disponible') || uno('.ramo-bloque'),
        texto: segun(
            '<p>Haz clic en un ramo para agregarlo al semestre que estás armando. Otro clic lo quita.</p>',
            TOCAR
        ) + '<p>Si quitas uno que era requisito, también salen los ramos de semestres siguientes que dependían de él, y los que dependían de esos. Abajo te aviso cuáles y puedes deshacerlo.</p>'
    },
    pasoRequisitos('.ramo-bloque'),
    {
        titulo: 'Elegir una columna entera',
        zona: () => uno('.semestre-header'),
        texto: `<p>${HAZ_CLIC} el número de un semestre para elegir todos sus ramos de una vez. Si ya estaban elegidos, los quita.</p>`,
        paraQue: 'marcar rápido los semestres que ya cursaste.'
    },
    {
        titulo: 'Símbolos',
        zona: () => uno('.mini-leyenda'),
        texto: SIMBOLOS
    },
    {
        titulo: 'Electivos',
        ...conEngranaje('.ramo-bloque'),
        texto: `<p>Algunas tarjetas son espacios para un electivo. ${segun('Al pasar el mouse sobre una aparece <b>⚙</b>: presiónalo', 'Toca una, presiona <b>Elegir electivo</b>')} y elige un ramo de la lista. Si es de menos créditos, puedes sumar otro.</p>
            <p>Si el electivo ya estaba en un semestre, al cambiarlo el nuevo toma su lugar.</p>
            <p>Ahora te muestro esa ventana.</p>`
    },
    ...enVentana('.ramo-bloque', [RESUMEN_VENTANA]),
    {
        titulo: 'Arma tu semestre',
        zona: () => ['#semestre-actual', '.semestre-ramos', '#creditos-semestre-actual', '#ver-horario'].map(uno),
        texto: `<p>Aquí está lo que llevas en el semestre actual y cuántos créditos suma. ${HAZ_CLIC} un ramo de la lista para quitarlo.</p>${VER_HORARIO}` + AVISOS
    },
    pasoSemestres,
    pasoVerano('#agregar-verano'),
    {
        titulo: 'Empezar de nuevo',
        zona: () => uno('#resetear-generador'),
        texto: `<p><b>Resetear mi malla</b> borra todo y parte de cero.</p>
            <p>Tu avance se guarda solo, en este navegador.</p>`
    },
    pasoArchivo,
    pasoPasarAMultimalla,
    pasoFueraDeMalla('.pool-fuera-malla'),
    pasoInfo,
    pasoOpciones(),
    pasoMenu
];

const pasosMultimallaInicio = [
    {
        titulo: 'Elige dos mallas',
        zona: () => uno('#carreras-contenedor'),
        texto: `<p>${HAZ_CLIC} la primera malla y después en la segunda.</p>`,
        paraQue: 'planificar dos planes a la vez, por ejemplo una doble titulación o un magíster.'
    },
    {
        titulo: 'Tu selección',
        zona: () => uno('.panel-seleccion'),
        texto: `<p>Aquí ves las dos que elegiste. ${HAZ_CLIC} una para sacarla. Con las dos listas, presiona <b>Continuar</b>.</p>
            <p><b>Cargar</b> abre un plan que hayas guardado antes.</p>`
    }
];

const pasosMultimalla = [
    {
        titulo: 'Dos mallas a la vez',
        zona: () => uno('.mallas-y-split'),
        texto: () => `<p>${angosta() ? 'Cambia de malla con los botones de arriba.' : 'Cada lado es una malla.'} Un ramo que está en ambas se marca en las dos con ${segun('un solo clic', 'tocarlo una vez')}. Si quitas uno que era requisito, también salen los ramos de semestres siguientes que dependían de él, y los que dependían de esos. Abajo te aviso cuáles y puedes deshacerlo.</p>${COLORES}
            ${angosta() ? '' : '<p>Arrastra la línea del centro para agrandar un lado.</p>'}`
    },
    ...(conDedo ? [{
        titulo: 'Elegir un ramo',
        zona: () => uno('.ramo-chip.disponible') || uno('.ramo-chip'),
        texto: TOCAR + '<p>Los créditos también están ahí.</p>'
    }] : []),
    pasoRequisitos('.ramo-chip[data-lado="c1"]'),
    {
        titulo: 'Elegir un semestre entero',
        zona: () => uno('.semestre-row-header'),
        texto: `<p>${HAZ_CLIC} el título de un semestre para elegir todos sus ramos. Si ya estaban elegidos, los quita.</p>`,
        paraQue: 'marcar rápido los semestres que ya cursaste.'
    },
    {
        titulo: 'Símbolos',
        zona: () => todos('.mini-leyenda .leyenda-item'),
        texto: SIMBOLOS
    },
    {
        titulo: 'Mover las mallas',
        zona: () => uno('.controles-mallas'),
        texto: '<p><b>Intercambiar mallas</b> cambia de lado las dos mallas. <b>Movimiento sincronizado</b> hace que ambas bajen juntas.</p>',
        paraQue: 'comparar el mismo semestre en las dos mallas.'
    },
    {
        titulo: 'Electivos que sirven para las dos',
        ...conEngranaje('.ramo-chip'),
        texto: `<p>${segun('Pasa el mouse sobre una tarjeta de electivo y presiona <b>⚙</b>', 'Toca una tarjeta de electivo y presiona <b>Elegir electivo</b>')}. En <b>Filtros</b>, activa <b>Buscar ramos que sirvan en ambas mallas</b>: los ramos que sirven en ambas aparecen con la marca “Coincide”.</p>
            <p>Ahora te muestro esa ventana.</p>`,
        paraQue: 'cumplir dos electivos con un solo ramo.'
    },
    ...enVentana('.ramo-chip', [RESUMEN_VENTANA, COINCIDIR]),
    {
        titulo: 'Arma tu semestre',
        zona: () => ['#generador-semestre-texto', '#generador-lista', '#generador-creditos', '#ver-horario'].map(uno),
        texto: `<p>Los ramos que llevas en el semestre actual, sumando las dos mallas, y sus créditos. ${HAZ_CLIC} uno para quitarlo.</p>${VER_HORARIO}` + AVISOS
    },
    pasoSemestres,
    pasoVerano('#generador-verano'),
    {
        titulo: 'Guardar y reiniciar',
        zona: () => ['#guardar-config-btn', '#resetear-config-btn'].map(uno),
        texto: `<p><b>Guardar configuración</b> guarda este plan con un nombre. Aquí el avance no queda guardado hasta que lo haces una vez; después puedes dejar el guardado automático. Lo abres con “Cargar”, en la pantalla donde se eligen las mallas.</p>
            <p><b>Resetear mi malla</b> borra el plan actual.</p>`,
        paraQue: 'tener varios planes y compararlos.'
    },
    pasoArchivo,
    pasoFueraDeMalla('.pool-fuera-malla-mm'),
    pasoInfo,
    pasoOpciones(`
        <ul class="guia-lista">
            <li><b>Auto-guardar:</b> después del primer guardado, cada cambio se guarda solo.</li>
            <li><b>Preguntar al repetir las mismas dos mallas:</b> si ya guardaste un plan con ellas, te ofrece abrirlo.</li>
        </ul>`),
    pasoMenu
];

const pasosHorario = [
    {
        titulo: 'Elige la época',
        zona: () => uno('#horario-epocas'),
        texto: '<p>Otoño, primavera y verano tienen horarios distintos. Cada época guarda su propia lista de ramos, solo en este navegador. Si tienes ramos en otra época, al final de la lista puedes traerlos.</p>'
    },
    {
        titulo: 'Agregar ramos',
        zona: () => uno('.horario-buscar'),
        texto: '<p>Busca por código o nombre. Para traer un semestre completo de tu plan, presiona <b>Ver horario tentativo</b> en Malla o Multimalla.</p>'
    },
    {
        titulo: 'Elegir una sección',
        zona: () => uno('.horario-ramo') || uno('.horario-panel'),
        texto: `<p>${HAZ_CLIC} un ramo de tu lista para ver las secciones que ha tenido cada año, y elige una. ${segun('Al pasar el mouse sobre una sección, aparece punteada en la semana antes de elegirla.', '')}</p>
            <p><i>También en 2025 y 2024</i> dice en qué otros años hubo ese mismo horario. Mientras más años, más estable ha sido.</p>`
    },
    {
        titulo: 'Tu semana',
        zona: () => uno('#horario-grilla'),
        texto: `<ul class="guia-lista">
                <li><b>Fondo de color:</b> cátedra.</li>
                <li><b>Solo el borde de color:</b> auxiliar, laboratorio u otra actividad.</li>
                <li><b>Borde rojo:</b> choca con otro ramo.</li>
            </ul>
            <p>${HAZ_CLIC} un bloque para ver el detalle.</p>`
    },
    {
        titulo: 'Choques permitidos',
        zona: () => uno('#horario-tope')?.closest('label'),
        texto: '<p>Con <b>Hasta 2</b> no puedes elegir una sección que te deje con más de dos choques en la semana. Los controles no cuentan.</p>'
    },
    {
        titulo: 'Mostrar controles',
        zona: () => uno('#horario-controles'),
        texto: '<p>Agrega a la semana los horarios de los controles, que son solo algunas semanas del semestre.</p>'
    },
    pasoMenu
];

// La página muestra la lista de planes o un plan: los pasos de la otra vista se saltan solos
const pasosAvance = [
    {
        titulo: 'Tus planes',
        zona: () => uno('.avance-planes'),
        texto: '<p>Aquí están los planes que armaste en Malla, los que guardaste en Multimalla y los que cargaste desde un archivo. Elige uno para ver tu avance.</p>'
    },
    {
        titulo: 'Quitar un plan',
        zona: () => uno('.avance-quitar'),
        texto: '<p>La <b>×</b> saca de esta lista un plan que cargaste desde un archivo. Los de Malla y Multimalla no la tienen, porque se manejan en su propia sección.</p>'
    },
    {
        titulo: 'Tachar ramos',
        zona: () => uno('.avance-columna'),
        texto: `<p>${HAZ_CLIC} un ramo para tacharlo como aprobado, o el número del semestre para tachar todos los suyos. Si lo haces de nuevo, se destachan.</p>
            <p>Esto no cambia tu plan, y se guarda solo en este navegador.</p>`
    },
    {
        titulo: 'Tu progreso',
        zona: () => uno('#avance-resumen'),
        texto: '<p>Los créditos y ramos tachados, sobre el total de <b>tu plan</b>. Si aún no lo terminas de armar, el total será menor que el de la malla.</p>'
    },
    {
        titulo: 'Ver requisitos',
        zona: () => uno('#avance-requisitos'),
        texto: `<p>Con este botón activo, ${segun('al pasar el mouse por un ramo', 'al tocar un ramo')} se ven con flechas sus requisitos, en naranjo, y lo que abre, en celeste.${segun('', ' Tócalo otra vez para tacharlo.')}</p>`
    },
    {
        titulo: 'Editar plan',
        zona: () => uno('.avance-editar'),
        texto: '<p>Te lleva a Malla o Multimalla para agregar, quitar o mover ramos. Lo que tachaste se mantiene.</p>'
    },
    {
        titulo: 'Descargar plan',
        zona: () => uno('.avance-descargar'),
        texto: '<p>Guarda en un archivo tu plan y lo que tachaste. Sirve de respaldo o para llevarlo a otro equipo.</p>'
    },
    {
        titulo: 'Cargar plan',
        zona: () => uno('.avance-cargar'),
        texto: '<p>Abre un archivo que hayas descargado de Malla, Multimalla o Avance. Se agrega a tu lista de planes, sin reemplazar los que ya tienes.</p>'
    },
    {
        titulo: 'Ver mis planes',
        zona: () => uno('.avance-volver'),
        texto: '<p>Vuelve a la lista para elegir otro plan.</p>'
    },
    pasoMenu
];

export const GUIAS = {
    malla: { id: 'malla', pasos: pasosMalla },
    multimallaInicio: { id: 'multimalla_inicio', pasos: pasosMultimallaInicio },
    multimalla: { id: 'multimalla', pasos: pasosMultimalla },
    horario: { id: 'horario', pasos: pasosHorario },
    avance: { id: 'avance', pasos: pasosAvance },
    electivos: { id: 'electivos', pasos: pasosElectivos },
    electivosMultimalla: { id: 'electivos_multimalla', pasos: pasosElectivosMultimalla }
};
