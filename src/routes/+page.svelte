<svelte:head>
    <title>Inicio | Malla Interactiva UChile</title>
    <link rel="stylesheet" href={`${base}/css/index.css`} />
</svelte:head>

<script>
    import { base } from '$app/paths';
</script>

<section class="home-page">
    <h1>Malla Interactiva UChile</h1>
    <p>Selecciona el modo que deseas utilizar.</p>

    <div class="carreras">
        <a class="carrera-btn" href={`${base}/listado`}>Malla Interactiva</a>
        <a class="carrera-btn" href={`${base}/multimalla`}>Multi-malla</a>
    </div>
</section>
