const OPCIONES_KEY = 'malla_opciones_v1';

const OPCIONES_POR_DEFECTO = {
    ignorarAutorEnRequisitos: false,
    considerarEquivalentesAprobados: true,
    autoAprobarPlantillasCortas: true,
    maxRamosAutoAprobadosPlantilla: 3,
    permitirSeleccionarBloqueados: true,
    mostrarRamosQueAbre: false,
    mostrarFlechasRequisitosYApertura: false
};

let opcionesActuales = cargarOpciones();

function normalizarOpciones(entrada = {}) {
    const maxRamos = Number.parseInt(entrada.maxRamosAutoAprobadosPlantilla, 10);

    return {
        ...OPCIONES_POR_DEFECTO,
        ...entrada,
        ignorarAutorEnRequisitos: Boolean(entrada.ignorarAutorEnRequisitos ?? OPCIONES_POR_DEFECTO.ignorarAutorEnRequisitos),
        considerarEquivalentesAprobados: Boolean(entrada.considerarEquivalentesAprobados ?? OPCIONES_POR_DEFECTO.considerarEquivalentesAprobados),
        autoAprobarPlantillasCortas: Boolean(entrada.autoAprobarPlantillasCortas ?? OPCIONES_POR_DEFECTO.autoAprobarPlantillasCortas),
        maxRamosAutoAprobadosPlantilla: Number.isFinite(maxRamos) ? Math.max(2, Math.min(10, maxRamos)) : OPCIONES_POR_DEFECTO.maxRamosAutoAprobadosPlantilla,
        permitirSeleccionarBloqueados: Boolean(entrada.permitirSeleccionarBloqueados ?? OPCIONES_POR_DEFECTO.permitirSeleccionarBloqueados),
        mostrarRamosQueAbre: Boolean(entrada.mostrarRamosQueAbre ?? OPCIONES_POR_DEFECTO.mostrarRamosQueAbre),
        mostrarFlechasRequisitosYApertura: Boolean(entrada.mostrarFlechasRequisitosYApertura ?? OPCIONES_POR_DEFECTO.mostrarFlechasRequisitosYApertura)
    };
}

function cargarOpciones() {
    try {
        const raw = localStorage.getItem(OPCIONES_KEY);
        if (!raw) {
            return { ...OPCIONES_POR_DEFECTO };
        }
        const parsed = JSON.parse(raw);
        return normalizarOpciones(parsed);
    } catch {
        return { ...OPCIONES_POR_DEFECTO };
    }
}

function guardarOpciones(opciones) {
    localStorage.setItem(OPCIONES_KEY, JSON.stringify(opciones));
}

function aplicarClasesGlobales() {
    if (typeof document === 'undefined') {
        return;
    }
    document.documentElement.classList.toggle('opt-permitir-bloqueados', Boolean(opcionesActuales.permitirSeleccionarBloqueados));
}

function notificarCambio() {
    window.dispatchEvent(new CustomEvent('app-opciones-cambiadas', {
        detail: getOpciones()
    }));
}

function setOpcion(clave, valor) {
    opcionesActuales = normalizarOpciones({
        ...opcionesActuales,
        [clave]: valor
    });
    guardarOpciones(opcionesActuales);
    aplicarClasesGlobales();
    notificarCambio();
}

export function getOpciones() {
    return { ...opcionesActuales };
}

export function initMenuOpciones() {
    const themeToggle = document.getElementById('theme-toggle');
    if (!themeToggle || document.getElementById('opciones-toggle')) {
        return;
    }

    const controles = document.createElement('div');
    controles.className = 'top-controls';

    const optionsBtn = document.createElement('button');
    optionsBtn.id = 'opciones-toggle';
    optionsBtn.className = 'options-toggle';
    optionsBtn.type = 'button';
    optionsBtn.setAttribute('aria-expanded', 'false');
    optionsBtn.setAttribute('aria-controls', 'menu-opciones');
    optionsBtn.title = 'Opciones';
    optionsBtn.textContent = '⚙ Opciones';

    const menu = document.createElement('div');
    menu.id = 'menu-opciones';
    menu.className = 'options-menu hidden';
    menu.setAttribute('aria-hidden', 'true');
    menu.innerHTML = `
        <h3>Opciones Generales</h3>
        <label class="option-item">
            <input type="checkbox" id="opt-ignorar-autor">
            <span>No considerar AUTOR en requisitos</span>
            <span class="option-help" title="Si activas esta opción, AUTOR se ignora al evaluar requisitos: en AUTOR/X se trata como falso; en AUTOR,X como verdadero; y si está solo, equivale a no tener requisito.">ⓘ</span>
        </label>
        <label class="option-item">
            <input type="checkbox" id="opt-equivalentes">
            <span>Considerar equivalentes como aprobados</span>
        </label>
        <label class="option-item">
            <input type="checkbox" id="opt-auto-plantillas">
            <span>Auto-aprobar plantillas cortas</span>
        </label>
        <label class="option-item option-inline" for="opt-max-plantillas">
            <span>Máx. ramos en plantilla para auto-aprobar</span>
            <input type="number" id="opt-max-plantillas" min="2" max="10" step="1">
        </label>
        <label class="option-item">
            <input type="checkbox" id="opt-permitir-bloqueados">
            <span>Permitir seleccionar ramos bloqueados por requisitos</span>
        </label>
        <label class="option-item">
            <input type="checkbox" id="opt-mostrar-abre">
            <span>Mostrar ramos que abre</span>
        </label>
        <label class="option-item disabled" title="Próximamente">
            <input type="checkbox" id="opt-flechas" disabled>
            <span>Mostrar flechas de requisitos/apertura (próximamente)</span>
        </label>
    `;

    const parent = themeToggle.parentElement;
    if (parent) {
        parent.insertBefore(controles, themeToggle);
        controles.appendChild(themeToggle);
        controles.appendChild(optionsBtn);
        controles.appendChild(menu);
    }

    const optIgnorarAutor = menu.querySelector('#opt-ignorar-autor');
    const optEquivalentes = menu.querySelector('#opt-equivalentes');
    const optAutoPlantillas = menu.querySelector('#opt-auto-plantillas');
    const optMaxPlantillas = menu.querySelector('#opt-max-plantillas');
    const optPermitirBloqueados = menu.querySelector('#opt-permitir-bloqueados');
    const optMostrarAbre = menu.querySelector('#opt-mostrar-abre');

    function syncControles() {
        const opt = getOpciones();
        optIgnorarAutor.checked = opt.ignorarAutorEnRequisitos;
        optEquivalentes.checked = opt.considerarEquivalentesAprobados;
        optAutoPlantillas.checked = opt.autoAprobarPlantillasCortas;
        optMaxPlantillas.value = String(opt.maxRamosAutoAprobadosPlantilla);
        optMaxPlantillas.disabled = !opt.autoAprobarPlantillasCortas;
        optPermitirBloqueados.checked = opt.permitirSeleccionarBloqueados;
        optMostrarAbre.checked = opt.mostrarRamosQueAbre;
        aplicarClasesGlobales();
    }

    function abrirMenu() {
        menu.classList.remove('hidden');
        menu.setAttribute('aria-hidden', 'false');
        optionsBtn.setAttribute('aria-expanded', 'true');
    }

    function cerrarMenu() {
        menu.classList.add('hidden');
        menu.setAttribute('aria-hidden', 'true');
        optionsBtn.setAttribute('aria-expanded', 'false');
    }

    optionsBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (menu.classList.contains('hidden')) {
            abrirMenu();
        } else {
            cerrarMenu();
        }
    });

    menu.addEventListener('click', (e) => e.stopPropagation());

    document.addEventListener('click', () => {
        if (!menu.classList.contains('hidden')) {
            cerrarMenu();
        }
    });

    optIgnorarAutor.addEventListener('change', () => setOpcion('ignorarAutorEnRequisitos', optIgnorarAutor.checked));
    optEquivalentes.addEventListener('change', () => setOpcion('considerarEquivalentesAprobados', optEquivalentes.checked));
    optAutoPlantillas.addEventListener('change', () => setOpcion('autoAprobarPlantillasCortas', optAutoPlantillas.checked));
    optPermitirBloqueados.addEventListener('change', () => setOpcion('permitirSeleccionarBloqueados', optPermitirBloqueados.checked));
    optMostrarAbre.addEventListener('change', () => setOpcion('mostrarRamosQueAbre', optMostrarAbre.checked));

    optMaxPlantillas.addEventListener('change', () => {
        const val = Number.parseInt(optMaxPlantillas.value, 10);
        setOpcion('maxRamosAutoAprobadosPlantilla', Number.isFinite(val) ? val : OPCIONES_POR_DEFECTO.maxRamosAutoAprobadosPlantilla);
    });

    window.addEventListener('app-opciones-cambiadas', syncControles);

    syncControles();
}
