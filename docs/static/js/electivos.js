import { estadoGlobal, guardarRamosElectivos, guardarRamosSeleccionados, guardarRamosEnGenerador } from './estado.js?v=af02b3c1';
import { actualizarEstadosRamos, agregarListenerAElementoRamo } from './seleccion.js?v=af02b3c1';
import { agregarInfoARamo, actualizarSimbolosDeRamo } from './ramoInfo.js?v=af02b3c1';
import { quitarTildes } from './utils.js?v=af02b3c1';
import { cargarRamosEnGenerador, consumirRamoFueraMallaPorElectivo } from './generador.js?v=af02b3c1';

const FILTROS_GLOBALES_KEY = 'malla_filtros_global_v1';
const FILTROS_GLOBALES_EVENT = 'malla:filtros-globales-actualizados';

function getFiltrosGlobales() {
  try {
    const data = JSON.parse(localStorage.getItem(FILTROS_GLOBALES_KEY) || '{}');
    return {
      ocultarNoDisponibles: !!data.ocultarNoDisponibles,
      ocultarDescontinuados: !!data.ocultarDescontinuados
    };
  } catch {
    return {
      ocultarNoDisponibles: false,
      ocultarDescontinuados: false
    };
  }
}

function setFiltrosGlobales(parcial) {
  const actual = getFiltrosGlobales();
  const siguiente = { ...actual, ...parcial };
  localStorage.setItem(FILTROS_GLOBALES_KEY, JSON.stringify(siguiente));
  window.dispatchEvent(new CustomEvent(FILTROS_GLOBALES_EVENT, { detail: siguiente }));
  return siguiente;
}

function crearDatoElectivo(ramo) {
  return {
    codigo: ramo.codigo,
    nombre: ramo.nombre,
    creditos: Number(ramo.creditos || 0),
    requisitos: ramo.requisitos || '',
    equivalencias: ramo.equivalencias || '',
    url_programa: ramo.url_programa || '',
    estaciones: ramo.estaciones || [],
    ultimo_anio: ramo.ultimo_anio || null
  };
}

export function initElectivos() {
  // Leer código de carrera directo de la URL
  const params = new URLSearchParams(window.location.search);
  const carreraCodigo = params.get('carrera');

  if (!carreraCodigo) {
    console.warn('No se encontró parámetro carrera en la URL');
    return;
  }

  // Listener para botones de engranaje
  document.querySelectorAll('.btn-config-electivo').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const bloqueEl = btn.closest('.ramo-bloque');
      const bloqueId = bloqueEl.dataset.bloqueId;
      const plantillaNombre = bloqueEl.dataset.plantillaNombre;
      const plantillaCreditos = bloqueEl.dataset.plantillaCreditos;
      const plantillaCodigo = bloqueEl.dataset.plantillaCodigo;

      abrirModalElectivo(carreraCodigo, bloqueEl, bloqueId, plantillaNombre, parseInt(plantillaCreditos), plantillaCodigo);
    });
  });

  // Restaurar electivos guardados al cargar la página
  restaurarElectivosGuardados();
}

function abrirModalElectivo(carreraCodigo, bloqueEl, bloqueId, plantillaNombre, plantillaCreditos, plantillaCodigo) {
  // Crear modal
  const modal = crearModal(plantillaNombre, plantillaCreditos);
  document.body.appendChild(modal);

  // Insertar controles de filtro
  const header = modal.querySelector('.modal-header');
  const filtrosDiv = document.createElement('div');
  filtrosDiv.className = 'electivos-filtros';
  filtrosDiv.style.display = 'flex';
  filtrosDiv.style.gap = '1em';
  filtrosDiv.style.alignItems = 'center';

  // Checkbox y label juntos para área clickeable y tooltip
  const filtroNoSeleccionables = document.createElement('label');
  filtroNoSeleccionables.style.display = 'flex';
  filtroNoSeleccionables.style.alignItems = 'center';
  filtroNoSeleccionables.style.gap = '0.5em';
  filtroNoSeleccionables.htmlFor = 'chk-no-seleccionables';

  const chkNoSeleccionables = document.createElement('input');
  chkNoSeleccionables.type = 'checkbox';
  chkNoSeleccionables.id = 'chk-no-seleccionables';
  const textoNoSeleccionables = document.createTextNode('Ocultar ramos no disponibles');

  filtroNoSeleccionables.appendChild(chkNoSeleccionables);
  filtroNoSeleccionables.appendChild(textoNoSeleccionables);
  filtrosDiv.appendChild(filtroNoSeleccionables);

  // Checkbox y label juntos para área clickeable y tooltip (descontinuados)
  const filtroDescontinuados = document.createElement('label');
  filtroDescontinuados.style.display = 'flex';
  filtroDescontinuados.style.alignItems = 'center';
  filtroDescontinuados.style.gap = '0.5em';
  filtroDescontinuados.htmlFor = 'chk-descontinuados';

  const chkDescontinuados = document.createElement('input');
  chkDescontinuados.type = 'checkbox';
  chkDescontinuados.id = 'chk-descontinuados';
  const textoDescontinuados = document.createTextNode('Ocultar ramos descontinuados y cursos validados');

  filtroDescontinuados.appendChild(chkDescontinuados);
  filtroDescontinuados.appendChild(textoDescontinuados);
  filtrosDiv.appendChild(filtroDescontinuados);

  // Insertar filtros debajo del buscador
  const buscador = modal.querySelector('.electivos-busca');
  const btnToggleFiltros = document.createElement('button');
  btnToggleFiltros.type = 'button';
  btnToggleFiltros.className = 'filtros-toggle-btn';
  btnToggleFiltros.textContent = '⚙ Filtros';
  btnToggleFiltros.setAttribute('aria-expanded', 'false');

  const setFiltrosVisibles = (visible) => {
    filtrosDiv.style.display = visible ? 'flex' : 'none';
    btnToggleFiltros.setAttribute('aria-expanded', visible ? 'true' : 'false');
    btnToggleFiltros.classList.toggle('activo', visible);
  };

  buscador.parentNode.insertBefore(btnToggleFiltros, buscador.nextSibling);
  buscador.parentNode.insertBefore(filtrosDiv, btnToggleFiltros.nextSibling);
  setFiltrosVisibles(false);

  btnToggleFiltros.addEventListener('click', () => {
    const visible = filtrosDiv.style.display === 'none';
    setFiltrosVisibles(visible);
  });

  const filtrosGlobales = getFiltrosGlobales();
  chkNoSeleccionables.checked = !!filtrosGlobales.ocultarNoDisponibles;
  chkDescontinuados.checked = !!filtrosGlobales.ocultarDescontinuados;

  // Cargar ramos válidos desde datos locales
  const electivos = window.datosCarrera.electivos;
  const catalogo = window.datosCarrera.catalogo;
  const catalogoEquivalentes = window.datosCarrera.catalogoEquivalentes;
  let cleanupFiltrosListener = () => {};

  Promise.resolve().then(() => {
    // Obtener bloque de electivos
    const bloque = electivos[bloqueId];
    if (!bloque) {
      throw new Error('Bloque de electivos no encontrado');
    }

    // Obtener info completa de cada ramo válido desde el catálogo
    const ramos = [];
    for (const ramoInfo of bloque.ramos_validos || []) {
      const cod = ramoInfo.codigo;
      if (catalogo[cod]) {
        ramos.push({ ...ramoInfo, ...catalogo[cod] });
      } else {
        ramos.push(ramoInfo);
      }
    }

    // Obtener bloque especial si existe
    let bloqueEspecial = {};
    let ramosEspecial = [];
    const validaciones = window.datosCarrera.configElectivos._validaciones_especiales;
    if (validaciones && bloqueId === validaciones.bloque_principal) {
      const idEspecial = validaciones.bloque_otras;
      bloqueEspecial = electivos[idEspecial] || {};
      if (bloqueEspecial.ramos_validos) {
        for (const ramoInfo of bloqueEspecial.ramos_validos) {
          const cod = ramoInfo.codigo;
          if (catalogo[cod]) {
            ramosEspecial.push({ ...ramoInfo, ...catalogo[cod] });
          } else {
            ramosEspecial.push(ramoInfo);
          }
        }
      }
    }

    const data = {
      bloque: {
        id: bloqueId,
        nombre: bloque.nombre,
        creditos: bloque.creditos,
        ramos: ramos
      },
      bloque_especial: {
        id: bloqueEspecial.id || '',
        nombre: bloqueEspecial.nombre || '',
        creditos: bloqueEspecial.creditos || 0,
        ramos: ramosEspecial,
        nota: bloqueEspecial.nota || ''
      }
    };
    
    return [data, catalogoEquivalentes];
  }).then(([data, catalogoEquivalentes]) => {
            if (!modal.isConnected) {
              return;
            }
            // Recalcular siempre desde el DOM para no dejar bloqueado un ramo recien deseleccionado.
            const construirCodigosEquivalentesEnMalla = () => {
              const codigosEnMalla = new Set();
              document.querySelectorAll('.ramo-bloque').forEach(bloque => {
                const codigo = bloque.dataset.codigo;
                if (codigo) codigosEnMalla.add(codigo);
              });
              document.querySelectorAll('.ramo-bloque-extra').forEach(bloque => {
                const codigo = bloque.dataset.codigo;
                if (codigo) codigosEnMalla.add(codigo);
              });

              const codigosEquivalentes = new Set();
              codigosEnMalla.forEach(cod => {
                codigosEquivalentes.add(cod);
                const eqs = catalogoEquivalentes[cod];
                if (Array.isArray(eqs)) {
                  eqs.forEach(eq => codigosEquivalentes.add(eq));
                }
              });

              return codigosEquivalentes;
            };
      const ramos = data.bloque["ramos"];
      let ramos_especial = [];
      if (data.bloque_especial && ("ramos" in data.bloque_especial)) {
        ramos_especial = data.bloque_especial["ramos"];
      }
      const listaCont = modal.querySelector('.electivos-lista');

      // Set con los códigos de ramos de otras especialidades (para buscar más rápido)
      const codigosOtrasEspecialidades = new Set(ramos_especial.map(r => r.codigo));
      const codigosEspecialidad = new Set(ramos.map(r => r.codigo));

      const seleccionados = estadoGlobal.ramosElectivos?.[bloqueId]?.[plantillaCodigo] ?? [];
      const LIMITE_OTRAS = data.bloque_especial?.creditos || 0;

      // Opción "Sin selección"
      const sinSeleccion = document.createElement('div');
      sinSeleccion.className = 'electivo-item sin-seleccion';
      sinSeleccion.innerHTML = '<strong>Sin selección</strong><p>Restaurar a plantilla</p>';
      sinSeleccion.addEventListener('click', () => {
        const ramosAnteriores = [...(estadoGlobal.ramosElectivos?.[bloqueId]?.[plantillaCodigo] ?? [])];
        restaurarPlantilla(bloqueEl);
        limpiarBloqueExtras(plantillaCodigo);
        actualizarElectivos(bloqueId, plantillaCodigo, plantillaCreditos, null);
        guardarRamosElectivos();
        sincronizarConGenerador(ramosAnteriores, [], plantillaCodigo);
        cerrarModal(modal);
      });
      listaCont.appendChild(sinSeleccion);

      // Unir ramos de especialidad y otras especialidades, eliminando duplicados por código
      const todosRamos = [];
      const codigosAgregados = new Set();
      for (const r of [...ramos, ...ramos_especial]) {
        if (!codigosAgregados.has(r.codigo)) {
          todosRamos.push(r);
          codigosAgregados.add(r.codigo);
        }
      }
      // Ordenar: primero seleccionados, luego el resto
      const ramoSeleccionados = seleccionados;
      const codigosSeleccionados = new Set(ramoSeleccionados.map(r => r.codigo));
      const ramosOrdenados = [...todosRamos].sort((a, b) => {
        const aSeleccionado = codigosSeleccionados.has(a.codigo);
        const bSeleccionado = codigosSeleccionados.has(b.codigo);
        if (aSeleccionado && !bSeleccionado) return -1;
        if (!aSeleccionado && bSeleccionado) return 1;
        // Si ambos no están seleccionados, ordenar por código
        if (!aSeleccionado && !bSeleccionado) {
          return a.codigo.localeCompare(b.codigo);
        }
        return 0;
      });

      // Filtrar ramos descontinuados (sin datos en los últimos 2-3 años)
      const anioActual = new Date().getFullYear();
      const descontinuados = new Set(todosRamos.filter(r => (anioActual - (r.ultimo_anio ?? 0) > 2)).map(r => r.codigo));

      ramosOrdenados.forEach(ramo => {
        const item = document.createElement('div');
        item.className = 'electivo-item';
        item.dataset.codigo = ramo.codigo;
        item.dataset.creditos = String(parseInt(ramo.creditos, 10) || 0);

        // Verificar si el ramo ya está seleccionado en ESTA plantilla
        const yaSeleccionado = codigosSeleccionados.has(ramo.codigo);
        // Verificar si el ramo ya está seleccionado en OTRA plantilla (en cualquier bloqueId y plantillaCodigo, excepto la actual)
        let enOtraPlantilla = false;
        for (const [otroBloqueId, plantillas] of Object.entries(estadoGlobal.ramosElectivos)) {
          for (const [otroPlantillaCodigo, ramos] of Object.entries(plantillas)) {
            if (otroBloqueId === bloqueId && otroPlantillaCodigo === plantillaCodigo) continue;
            if ((ramos || []).some(r => r.codigo === ramo.codigo)) {
              enOtraPlantilla = true;
              break;
            }
          }
          if (enOtraPlantilla) break;
        }

        // Verificar si el ramo es equivalente a alguno ya presente en la malla
        const esEquivalenteEnMalla = construirCodigosEquivalentesEnMalla().has(ramo.codigo);

        // Estado inicial: luego se recalcula dinámicamente tras cada cambio.
        if (yaSeleccionado) {
          item.classList.add('seleccionado');
        }
        else if ((enOtraPlantilla) || (esEquivalenteEnMalla)) {
          item.classList.add('no-seleccionable');
        }

        if (descontinuados.has(ramo.codigo)) {
          item.classList.add('descontinuado');
        }

        item.innerHTML = `
          <strong>${ramo.codigo}</strong>
          <p>${ramo.nombre}</p>
          <span class="creditos">${ramo.creditos} cr</span>
        `;

        item.addEventListener('click', () => {
          // Solo permitir acción si no está bloqueado
          if (item.classList.contains('no-seleccionable')) return;
          const resultado = seleccionarDeseleccionarRamo(bloqueEl, plantillaCodigo, plantillaCreditos, ramo);
          guardarRamosElectivos();
          if (resultado.error) return;
          recalcularEstadoElectivos();
          aplicarFiltrosElectivos();
          if (resultado.completado) {
            cerrarModal(modal);
          }
        });
        listaCont.appendChild(item);
      });
      const inputBusca = modal.querySelector('.electivos-busca');

      function recalcularEstadoElectivos() {
        let creditosOtrasActual = 0;
        Object.values(estadoGlobal.ramosElectivos[bloqueId] || {}).forEach((lista) => {
          (lista || []).forEach((r) => {
            if (codigosOtrasEspecialidades.has(r.codigo)) {
              creditosOtrasActual += parseInt(r.creditos, 10) || 0;
            }
          });
        });

        const seleccionadosActuales = estadoGlobal.ramosElectivos?.[bloqueId]?.[plantillaCodigo] ?? [];
        const codigosSeleccionadosActuales = new Set(seleccionadosActuales.map((r) => r.codigo));
        const codigosEquivalentesEnMalla = construirCodigosEquivalentesEnMalla();

        listaCont.querySelectorAll('.electivo-item[data-codigo]').forEach((item) => {
          const codigo = item.dataset.codigo || '';
          const yaSeleccionado = codigosSeleccionadosActuales.has(codigo);

          let enOtraPlantilla = false;
          for (const [otroBloqueId, plantillas] of Object.entries(estadoGlobal.ramosElectivos)) {
            for (const [otroPlantillaCodigo, ramos] of Object.entries(plantillas)) {
              if (otroBloqueId === bloqueId && otroPlantillaCodigo === plantillaCodigo) continue;
              if ((ramos || []).some((r) => r.codigo === codigo)) {
                enOtraPlantilla = true;
                break;
              }
            }
            if (enOtraPlantilla) break;
          }

          const esEquivalenteEnMalla = codigosEquivalentesEnMalla.has(codigo);
          const bloqueadoPorOtras =
            codigosOtrasEspecialidades.has(codigo) &&
            !codigosEspecialidad.has(codigo) &&
            creditosOtrasActual >= LIMITE_OTRAS;

          const noSeleccionable = !yaSeleccionado && (bloqueadoPorOtras || enOtraPlantilla || esEquivalenteEnMalla);
          item.classList.toggle('seleccionado', yaSeleccionado);
          item.classList.toggle('no-seleccionable', noSeleccionable);
        });
      }

      // Listeners para los filtros
      function aplicarFiltrosElectivos() {
        recalcularEstadoElectivos();
        const query = quitarTildes((inputBusca?.value || '').toLowerCase());
        const items = listaCont.querySelectorAll('.electivo-item');
        items.forEach(item => {
          const codigo = item.querySelector('strong')?.textContent.toLowerCase() || '';
          const nombre = quitarTildes(item.querySelector('p')?.textContent.toLowerCase() || '');
          const match = codigo.includes(query) || nombre.includes(query);
          let visible = match;
          if (chkNoSeleccionables.checked && item.classList.contains('no-seleccionable')) visible = false;
          if (chkDescontinuados.checked && item.classList.contains('descontinuado')) visible = false;
          item.style.display = visible ? '' : 'none';
        });
      }
      chkNoSeleccionables.addEventListener('change', () => {
        setFiltrosGlobales({ ocultarNoDisponibles: chkNoSeleccionables.checked });
        aplicarFiltrosElectivos();
      });
      chkDescontinuados.addEventListener('change', () => {
        setFiltrosGlobales({ ocultarDescontinuados: chkDescontinuados.checked });
        aplicarFiltrosElectivos();
      });

      const onFiltrosGlobalesActualizados = (event) => {
        const filtros = event.detail || getFiltrosGlobales();
        chkNoSeleccionables.checked = !!filtros.ocultarNoDisponibles;
        chkDescontinuados.checked = !!filtros.ocultarDescontinuados;
        aplicarFiltrosElectivos();
      };
      window.addEventListener(FILTROS_GLOBALES_EVENT, onFiltrosGlobalesActualizados);

      const cerrarConLimpieza = () => {
        window.removeEventListener(FILTROS_GLOBALES_EVENT, onFiltrosGlobalesActualizados);
      };
      cleanupFiltrosListener = cerrarConLimpieza;
      modal.querySelector('.modal-cerrar')?.addEventListener('click', cerrarConLimpieza, { once: true });

      aplicarFiltrosElectivos();

      // Búsqueda en tiempo real (código Y nombre)
      inputBusca.addEventListener('input', () => {
        aplicarFiltrosElectivos();
      });
      // TOOLTIPS
      // Tooltip para el área completa de filtro descontinuados
      const tooltipMsg = `Ramos descontinuados o validados: Son los ramos que no se han dictado desde ${anioActual - 2} o son cursos validados respectivamente.`;
      let tooltipTimeout = null;
      filtroDescontinuados.addEventListener('mouseenter', () => {
        tooltipTimeout = setTimeout(() => {
          mostrarTooltip(filtroDescontinuados, tooltipMsg);
        }, 500);
      });
      filtroDescontinuados.addEventListener('mouseleave', () => {
        clearTimeout(tooltipTimeout);
        ocultarTooltip();
      });

      // Tooltip para el área completa de filtro no seleccionables
      const tooltipMsgNoSel = 'Ramos no seleccionables: Son ramos que ya se encuentran en la malla o no son seleccionables por otras condiciones del bloque de electivos.';
      let tooltipTimeoutNoSel = null;
      filtroNoSeleccionables.addEventListener('mouseenter', () => {
        tooltipTimeoutNoSel = setTimeout(() => {
          mostrarTooltip(filtroNoSeleccionables, tooltipMsgNoSel);
        }, 500);
      });
      filtroNoSeleccionables.addEventListener('mouseleave', () => {
        clearTimeout(tooltipTimeoutNoSel);
        ocultarTooltip();
      });

    // Tooltip helpers
    function mostrarTooltip(elemento, texto) {
      let tooltip = document.getElementById('electivos-tooltip');
      if (!tooltip) {
        tooltip = document.createElement('div');
        tooltip.id = 'electivos-tooltip';
        document.body.appendChild(tooltip);
      }
      tooltip.textContent = texto;
      const rect = elemento.getBoundingClientRect();
      tooltip.style.top = (rect.bottom + 8) + 'px';
      tooltip.style.left = (rect.left + window.scrollX) + 'px';
      tooltip.style.display = 'block';
    }

    function ocultarTooltip() {
      const tooltip = document.getElementById('electivos-tooltip');
      if (tooltip) tooltip.style.display = 'none';
    }
    })
    .catch(err => {
      console.error('Error cargando electivos:', err);
      cerrarModal(modal);
    });

  // Cerrar modal: click fuera o Escape
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      cleanupFiltrosListener();
      cerrarModal(modal);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      cleanupFiltrosListener();
      cerrarModal(modal);
    }
  });
}

function crearModal(plantillaNombre, plantillaCreditos) {
  const modal = document.createElement('div');
  modal.className = 'modal-overlay modal-electivos-overlay';
  modal.innerHTML = `
    <div class="modal-contenido">
      <div class="modal-header">
        <h3>${plantillaNombre}</h3>
        <span class="modal-creditos">${plantillaCreditos} créditos</span>
        <button class="modal-cerrar" aria-label="Cerrar">✕</button>
      </div>
      <input type="text" class="electivos-busca" placeholder="Busca por código o nombre...">
      <div class="electivos-lista"></div>
    </div>
  `;
  
  modal.querySelector('.modal-cerrar').addEventListener('click', () => cerrarModal());
  
  return modal;
}

function seleccionarRamo(bloqueEl, ramo) {
  bloqueEl.dataset.ramoSeleccionado = ramo.codigo;
  bloqueEl.dataset.codigo = ramo.codigo;
  bloqueEl.dataset.nombre = ramo.nombre;
  bloqueEl.dataset.creditos = ramo.creditos;
  bloqueEl.dataset.requisitos = ramo.requisitos || '';
  bloqueEl.dataset.equivalencias = ramo.equivalencias || '';
  bloqueEl.dataset.urlPrograma = ramo.url_programa || '';
  bloqueEl.dataset.estaciones = ramo.estaciones ? ramo.estaciones.join(',') : '';
  bloqueEl.dataset.ultimoAnio = ramo.ultimo_anio || '';

  const codigoEl = bloqueEl.querySelector('.codigo');
  const nombreEl = bloqueEl.querySelector('.nombre');
  const creditosEl = bloqueEl.querySelector('.creditos');

  codigoEl.textContent = ramo.codigo;
  codigoEl.title = ramo.codigo;
  nombreEl.textContent = ramo.nombre;
  nombreEl.title = ramo.nombre;
  creditosEl.textContent = ramo.creditos + ' créditos';
  creditosEl.title = ramo.creditos + ' créditos';
  
  actualizarSimbolosDeRamo(bloqueEl);
}

function restaurarPlantilla(bloqueEl) {
  bloqueEl.dataset.ramoSeleccionado = '';
  bloqueEl.dataset.codigo = bloqueEl.dataset.plantillaCodigo;
  bloqueEl.dataset.nombre = bloqueEl.dataset.plantillaNombre;
  bloqueEl.dataset.creditos = bloqueEl.dataset.plantillaCreditos;
  bloqueEl.dataset.requisitos = '';
  bloqueEl.dataset.equivalencias = '';
  bloqueEl.dataset.urlPrograma = '';
  bloqueEl.dataset.estaciones = '';
  bloqueEl.dataset.ultimoAnio = '';

  // Actualizar vista
  // No mostrar el código de plantilla
  const codigoEl = bloqueEl.querySelector('.codigo');
  const nombreEl = bloqueEl.querySelector('.nombre');
  const creditosEl = bloqueEl.querySelector('.creditos');

  codigoEl.textContent = '';
  codigoEl.title = '';
  nombreEl.textContent = bloqueEl.dataset.plantillaNombre;
  nombreEl.title = bloqueEl.dataset.plantillaNombre;
  creditosEl.textContent = bloqueEl.dataset.plantillaCreditos + ' créditos';
  creditosEl.title = bloqueEl.dataset.plantillaCreditos + ' créditos';
  
  // Actualizar símbolos indicadores (los limpia porque ya no hay datos)
  actualizarSimbolosDeRamo(bloqueEl);
}

function actualizarElectivos(bloqueId, plantillaCodigo, plantillaCreditos, ramo) {
  if (!estadoGlobal.ramosElectivos[bloqueId]) {
    estadoGlobal.ramosElectivos[bloqueId] = {};
  }
  const ramosElectivos = estadoGlobal.ramosElectivos[bloqueId];
  // Caso especial: botón "Sin selección" pasa null para limpiar
  if (ramo === null) {
    delete ramosElectivos[plantillaCodigo];
    if (Object.keys(ramosElectivos).length === 0) {
      delete estadoGlobal.ramosElectivos[bloqueId];
    }
    return { completado: false };
  }
  if (!ramosElectivos[plantillaCodigo]) {
    ramosElectivos[plantillaCodigo] = [];
  }
  const listaRamos = ramosElectivos[plantillaCodigo];
  // Agregar ramo
  const datoElectivo = crearDatoElectivo(ramo);
  const creditosTotales = listaRamos.reduce((acc, x) => acc + Number(x.creditos || 0), 0);
  if (Number(ramo.creditos || 0) + creditosTotales >= plantillaCreditos) {
    // Ordenar de MAYOR a MENOR para priorizar ramos grandes y descartar pequeños innecesarios
    const ordenadas = [...listaRamos, datoElectivo].sort((a, b) => b.creditos - a.creditos);
    let conteo = 0;
    const listaNueva = [];
    for (let i = 0; i < ordenadas.length; i++) {
      conteo += ordenadas[i].creditos;
      listaNueva.push(ordenadas[i]);
      if (conteo >= plantillaCreditos) break;
    }
    // Filtrar manteniendo orden original + agregar el nuevo si quedó
    const resultado = listaRamos.filter(r => listaNueva.some(n => n.codigo === r.codigo));
    if (listaNueva.some(n => n.codigo === datoElectivo.codigo)) {
      resultado.push(datoElectivo);
    }
    ramosElectivos[plantillaCodigo] = resultado;
    return { completado: true };
  }
  listaRamos.push(datoElectivo);
  return { completado: false };
}

function cerrarModal() {
  const overlay = document.querySelector('.modal-electivos-overlay');
  if (overlay) overlay.remove();
  actualizarEstadosRamos();
}

// Sincroniza los cambios de electivos con el generador
// plantillaCodigo es opcional, se usa para quitar la plantilla del generador cuando se selecciona el primer ramo
function sincronizarConGenerador(ramosAnteriores, ramosActuales, plantillaCodigo = null) {
  const codigosAnteriores = new Set(ramosAnteriores.map(r => r.codigo));
  const codigosActuales = ramosActuales.map(r => r.codigo);
  const ramosAgregados = ramosActuales.filter(r => !codigosAnteriores.has(r.codigo));
  let huboCambios = false;
  
  // Si es la primera selección de un ramo (ramosAnteriores vacío), quitar la plantilla del generador
  if (plantillaCodigo && ramosAnteriores.length === 0 && ramosActuales.length > 0) {
    const plantillaEnGenerador = estadoGlobal.ramosEnGenerador.some(r => r.codigo === plantillaCodigo);
    
    if (plantillaEnGenerador) {
      quitarDelGenerador(plantillaCodigo);
      huboCambios = true;
    }
  }
  
  // Encontrar ramos eliminados (estaban antes pero ya no)
  const ramosEliminados = ramosAnteriores.filter(r => !codigosActuales.includes(r.codigo));
  let semestreReemplazo = null;
  let habiaReemplazoEnGenerador = false;
  
  // Eliminar del generador los ramos que fueron removidos
  ramosEliminados.forEach(ramoEliminado => {
    const enGenerador = estadoGlobal.ramosEnGenerador.find(r => r.codigo === ramoEliminado.codigo);
    
    if (enGenerador) {
      if (semestreReemplazo === null || semestreReemplazo === undefined) {
        semestreReemplazo = enGenerador.semestre;
      }
      habiaReemplazoEnGenerador = true;
      quitarDelGenerador(ramoEliminado.codigo);
      huboCambios = true;
    }
  });

  const esReemplazoDirecto = ramosEliminados.length === 1 && ramosAgregados.length === 1;
  if (esReemplazoDirecto && habiaReemplazoEnGenerador) {
    const nuevoRamo = ramosAgregados[0];
    const yaEnGenerador = estadoGlobal.ramosEnGenerador.some(r => r.codigo === nuevoRamo.codigo);

    if (!yaEnGenerador) {
      estadoGlobal.ramosEnGenerador.push({
        nombre: nuevoRamo.nombre,
        codigo: nuevoRamo.codigo,
        semestre: semestreReemplazo ?? estadoGlobal.semestreActual,
        creditos: Number(nuevoRamo.creditos || 0)
      });

      if (!estadoGlobal.ramosSeleccionados.some(r => r.codigo === nuevoRamo.codigo)) {
        estadoGlobal.ramosSeleccionados.push({ nombre: nuevoRamo.nombre, codigo: nuevoRamo.codigo });
      }

      huboCambios = true;
    }
  }
  
  // Si hubo cambios, guardar
  if (huboCambios) {
    guardarRamosSeleccionados();
    guardarRamosEnGenerador();
    cargarRamosEnGenerador();
  }
}

// Función auxiliar para quitar un ramo del generador por su código
function quitarDelGenerador(codigo) {
  // Quitar del estado
  estadoGlobal.ramosEnGenerador = estadoGlobal.ramosEnGenerador.filter(r => r.codigo !== codigo);
  estadoGlobal.ramosSeleccionados = estadoGlobal.ramosSeleccionados.filter(r => r.codigo !== codigo);
  
  // Quitar clase seleccionado del DOM de la malla si existe
  const ramoMalla = document.querySelector(`.ramo-bloque[data-codigo="${codigo}"]`);
  if (ramoMalla) ramoMalla.classList.remove('seleccionado');
  
  // Quitar del DOM del generador
  const ramoEnGeneradorDOM = document.querySelector(`.ramo-en-generador[data-codigo="${codigo}"]`);
  if (ramoEnGeneradorDOM) {
    const contenedor = ramoEnGeneradorDOM.closest('.ramo-en-generador-contenido');
    contenedor?.remove();
  }
}


function seleccionarDeseleccionarRamo(bloqueEl, plantillaCodigo, plantillaCreditos, ramo) {
  const bloqueId = bloqueEl.dataset.bloqueId;
  const ramosElectivos = estadoGlobal.ramosElectivos;
  const listaRamos = (ramosElectivos[bloqueId]?.[plantillaCodigo]) || [];
  const yaSeleccionado = listaRamos.some(r => r.codigo === ramo.codigo);

  // Guardar copia de los ramos anteriores para sincronizar con generador
  const ramosAnteriores = [...listaRamos];

  let resultado = {};

  if (yaSeleccionado) {
    // Deseleccionar: remover de la lista
    ramosElectivos[bloqueId][plantillaCodigo] = listaRamos.filter(r => r.codigo !== ramo.codigo);
    resultado.seleccionado = false;
    resultado.completado = false;

    // Si no quedan ramos, restaurar plantilla
    if (ramosElectivos[bloqueId][plantillaCodigo].length === 0) {
      delete ramosElectivos[bloqueId][plantillaCodigo];
      if (Object.keys(ramosElectivos[bloqueId]).length === 0) {
        delete ramosElectivos[bloqueId];
      }
      restaurarPlantilla(bloqueEl);
      limpiarBloqueExtras(plantillaCodigo);
    } else {
      // Siempre mostrar el PRIMER ramo de la lista en la plantilla
      const primerRamo = ramosElectivos[bloqueId][plantillaCodigo][0];
      seleccionarRamo(bloqueEl, primerRamo);

      if (ramosElectivos[bloqueId][plantillaCodigo].length === 1) {
        // Solo queda uno, limpiar extras
        limpiarBloqueExtras(plantillaCodigo);
      } else {
        // Siguen múltiples, actualizar bloques extras
        crearBloqueExtras(bloqueEl, ramosElectivos[bloqueId][plantillaCodigo]);
      }
    }
  } else {
    // Verificar si el ramo ya está seleccionado en otra plantilla (en cualquier bloqueId y plantillaCodigo, excepto la actual)
    let enOtraPlantilla = false;
    for (const [otroBloqueId, plantillas] of Object.entries(ramosElectivos)) {
      for (const [otroPlantillaCodigo, ramos] of Object.entries(plantillas)) {
        if (otroBloqueId === bloqueId && otroPlantillaCodigo === plantillaCodigo) continue;
        if ((ramos || []).some(r => r.codigo === ramo.codigo)) {
          enOtraPlantilla = true;
          break;
        }
      }
      if (enOtraPlantilla) break;
    }

    if (enOtraPlantilla) {
      resultado.error = `Este ramo ya está seleccionado en otra plantilla de electivos.`;
      resultado.seleccionado = false;
      return resultado;
    }

    // Verificar si los créditos ya están completos
    const creditosTotales = listaRamos.reduce((sum, r) => sum + (parseInt(r.creditos) || 0), 0);
    if (creditosTotales >= plantillaCreditos) {
      const reemplazoSimpleValido = (parseInt(ramo.creditos) || 0) >= plantillaCreditos;

      if (reemplazoSimpleValido) {
        ramosElectivos[bloqueId][plantillaCodigo] = [crearDatoElectivo(ramo)];
        resultado.completado = true;
        resultado.seleccionado = true;
      } else {
        resultado.error = `Los créditos ya están completos (${creditosTotales}/${plantillaCreditos}). Deselecciona un ramo si deseas cambiar.`;
        resultado.seleccionado = false;
        return resultado;
      }
    } else {
      // Seleccionar: agregar a la lista
      resultado = actualizarElectivos(bloqueId, plantillaCodigo, plantillaCreditos, ramo);
      resultado.seleccionado = true;
    }

    consumirRamoFueraMallaPorElectivo(ramo.codigo);

    // Siempre mostrar el PRIMER ramo en la plantilla
    const primerRamo = ramosElectivos[bloqueId][plantillaCodigo][0];
    seleccionarRamo(bloqueEl, primerRamo);

    // Limpiar extras previos (pueden haber quedado obsoletos si se eliminaron ramos)
    limpiarBloqueExtras(plantillaCodigo);

    // Si hay múltiples ramos, crear bloques extras
    if (ramosElectivos[bloqueId][plantillaCodigo].length > 1) {
      crearBloqueExtras(bloqueEl, ramosElectivos[bloqueId][plantillaCodigo]);
    }
  }

  // Sincronizar cambios con el generador
  sincronizarConGenerador(ramosAnteriores, (ramosElectivos[bloqueId]?.[plantillaCodigo]) || [], plantillaCodigo);

  return resultado;
}

function crearBloqueExtras(bloqueOriginal, listaRamos) {
  const semestre = bloqueOriginal.dataset.semestre;
  const plantillaCodigo = bloqueOriginal.dataset.plantillaCodigo;
  const carreraCodigo = new URLSearchParams(window.location.search).get('carrera');
  const bloqueId = bloqueOriginal.dataset.bloqueId;
  const plantillaNombre = bloqueOriginal.dataset.plantillaNombre;
  const plantillaCreditos = parseInt(bloqueOriginal.dataset.plantillaCreditos);
  
  // Limpiar extras previos
  limpiarBloqueExtras(plantillaCodigo);
  // Contar todos los bloques en esta columna (incluye plantilla y otros electivos/extras) para evitar solaparse entre grupos
  const gridContainer = bloqueOriginal.parentElement;
  const existentesEnColumna = Array.from(gridContainer.querySelectorAll(`.ramo-bloque[data-semestre="${semestre}"]`)).length;
  
  // Crear bloque para cada ramo adicional (a partir del segundo)
  for (let i = 1; i < listaRamos.length; i++) {
    const ramo = listaRamos[i];
    const bloqueExtra = document.createElement('div');
    bloqueExtra.className = 'ramo-bloque ramo-bloque-extra';
    bloqueExtra.dataset.semestre = semestre;
    bloqueExtra.dataset.plantillaCodigo = plantillaCodigo;
    bloqueExtra.dataset.codigo = ramo.codigo;
    bloqueExtra.dataset.nombre = ramo.nombre;
    bloqueExtra.dataset.creditos = ramo.creditos;
    bloqueExtra.dataset.requisitos = ramo.requisitos || '';
    bloqueExtra.dataset.equivalencias = ramo.equivalencias || '';
    bloqueExtra.dataset.urlPrograma = ramo.url_programa || '';
    bloqueExtra.dataset.estaciones = ramo.estaciones ? ramo.estaciones.join(',') : '';
    bloqueExtra.dataset.ultimoAnio = ramo.ultimo_anio || '';
    
    bloqueExtra.innerHTML = `
      <div class="codigo">${ramo.codigo}</div>
      <div class="nombre">${ramo.nombre}</div>
      <div class="creditos">${ramo.creditos} créditos</div>
      <button class="btn-config-electivo" title="Configurar electivo" aria-label="Configurar electivo">⚙</button>
    `;
    
    // Fijar posición en la misma columna y debajo de los existentes
    bloqueExtra.style.gridColumn = semestre;
    bloqueExtra.style.gridRow = existentesEnColumna + i; // Primera extra justo debajo del último presente en la columna

    // Agregar listener al botón de configuración del bloque extra
    const btnConfig = bloqueExtra.querySelector('.btn-config-electivo');
    btnConfig.addEventListener('click', (ev) => {
      ev.stopPropagation();
      // Abre el modal usando la plantilla original (bloqueOriginal)
      abrirModalElectivo(carreraCodigo, bloqueOriginal, bloqueId, plantillaNombre, plantillaCreditos, plantillaCodigo);
    });
    
    // Adjuntar listeners de selección/generador al nuevo bloque extra
    agregarListenerAElementoRamo(bloqueExtra);
    
    // Agregar símbolos y listener de info al nuevo bloque
    agregarInfoARamo(bloqueExtra);
    
    // Insertar al final del contenedor; gridRow fuerza ubicación
    gridContainer.appendChild(bloqueExtra);
  }
}

function limpiarBloqueExtras(plantillaCodigo) {
  document.querySelectorAll(`.ramo-bloque-extra[data-plantilla-codigo="${plantillaCodigo}"]`).forEach(el => el.remove());
}

function restaurarElectivosGuardados() {
  // Restaurar electivos desde localStorage al cargar la página
  Object.entries(estadoGlobal.ramosElectivos || {}).forEach(([_ , plantillas]) => {
    Object.entries(plantillas || {}).forEach(([plantillaCodigo, listaRamos]) => {
      if (!listaRamos || listaRamos.length === 0) return;

      const bloqueEl = document.querySelector(`.ramo-bloque[data-plantilla-codigo="${plantillaCodigo}"]`);
      if (!bloqueEl) return;

      const primerRamo = listaRamos[0];

      // Actualizar bloque principal
      bloqueEl.dataset.ramoSeleccionado = primerRamo.codigo;
      bloqueEl.dataset.codigo = primerRamo.codigo;
      bloqueEl.dataset.nombre = primerRamo.nombre;
      bloqueEl.dataset.creditos = primerRamo.creditos;
      bloqueEl.dataset.requisitos = primerRamo.requisitos || '';
      bloqueEl.dataset.equivalencias = primerRamo.equivalencias || '';
      bloqueEl.dataset.urlPrograma = primerRamo.url_programa || '';
      bloqueEl.dataset.estaciones = primerRamo.estaciones ? primerRamo.estaciones.join(',') : '';
      bloqueEl.dataset.ultimoAnio = primerRamo.ultimo_anio || '';

      bloqueEl.querySelector('.codigo').textContent = primerRamo.codigo;
      bloqueEl.querySelector('.nombre').textContent = primerRamo.nombre;
      bloqueEl.querySelector('.creditos').textContent = primerRamo.creditos + ' créditos';

      // Actualizar símbolos indicadores
      actualizarSimbolosDeRamo(bloqueEl);

      // Si hay múltiples, crear bloques extras
      if (listaRamos.length > 1) {
        crearBloqueExtras(bloqueEl, listaRamos);
      }
    });
  });
  
  // Recalcular estados de disponibilidad después de restaurar
  actualizarEstadosRamos();
}
