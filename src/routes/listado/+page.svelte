<svelte:head>
    <title>Listado de Carreras | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/listado.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';
    import { onMount } from 'svelte';

    export let data;

    onMount(() => {
        import(/* @vite-ignore */ `${base}/js/opciones.js`)
            .then((opciones) => {
                opciones.initMenuOpciones?.();
            })
            .catch((error) => {
                console.error('Error cargando opciones en listado:', error);
            });
    });
</script>

<h1>Malla Interactiva UChile</h1>
<p>Selecciona una carrera para ver su malla curricular.</p>

<div id="carreras-contenedor">
    {#each Object.entries(data.carreras) as [categoria, carreras]}
        <h2>{categoria}</h2>
        <div class="carreras">
            {#each carreras as carrera}
                <a class="carrera-btn" href={`${base}/malla/${carrera.carr_codigo}`}>
                    {carrera.nombre}
                </a>
            {/each}
        </div>
    {/each}
</div>
