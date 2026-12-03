// Genera las tarjetas del catálogo con los datos recibidos de la API.
(async () => {
  const grid = document.getElementById('catalogGrid');
  const status = document.getElementById('catalogStatus');
  if (!grid) return;

  function showMessage(message, className = 'text-secondary') {
    const paragraph = document.createElement('p');
    paragraph.className = className;
    paragraph.textContent = message;
    grid.replaceChildren(paragraph);
  }

  function renderMovie(movie) {
    const column = document.createElement('div');
    column.className = 'col';

    const link = document.createElement('a');
    link.className = 'content-card';
    link.href = `../contenido/detalle-pelicula.html?id=${encodeURIComponent(movie._id)}`;

    const poster = document.createElement('div');
    poster.className = 'poster';
    const image = document.createElement('img');
    image.alt = `Póster de ${movie.title || 'película'}`;
    image.loading = 'lazy';
    image.src = movie.thumbnail || '';
    const label = document.createElement('span');
    label.className = 'poster-label';
    label.textContent = 'Película';
    const play = document.createElement('span');
    play.className = 'poster-play';
    play.textContent = '▶';
    poster.append(image, label, play);

    const info = document.createElement('div');
    info.className = 'pt-2';
    const title = document.createElement('h3');
    title.textContent = movie.title || 'Sin título';
    const metadata = document.createElement('p');
    metadata.textContent = [movie.releaseYear, movie.genre || 'General'].filter(Boolean).join(' · ');
    info.append(title, metadata);
    link.append(poster, info);
    column.append(link);
    return column;
  }

  try {
    const response = await fetch('/api/v1/movies?' + new URLSearchParams(location.search));
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudo cargar el catálogo.');
    if (!Array.isArray(result.data)) throw new Error('La respuesta del catálogo no es válida.');

    const movies = result.data;
    grid.replaceChildren();
    if (movies.length) movies.forEach(movie => grid.append(renderMovie(movie)));
    else showMessage('Todavía no hay películas registradas.');

    if (status) status.textContent = `${movies.length} película(s) disponibles`;
    document.dispatchEvent(new Event('iteso:catalog-loaded'));
  } catch (error) {
    showMessage('No se pudo cargar el catálogo. Comprueba que el servidor esté activo e inténtalo de nuevo.', 'text-danger');
    if (status) status.textContent = 'Catálogo no disponible';
  }
})();
