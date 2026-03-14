<svelte:head>
    <title>Listado de Carreras | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/listado.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';

    export let data;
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
