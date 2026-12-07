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

  // Paginación: se muestran PAGE_SIZE películas por página, aplicando antes la búsqueda, la categoría y el orden.
  const PAGE_SIZE = 10;
  const pagination = document.getElementById('catalogPagination');
  const search = document.getElementById('catalogSearch');
  const genre = document.getElementById('genreFilter');
  const sort = document.getElementById('sortFilter');
  let movies = [];
  let page = 1;

  function filteredMovies() {
    const query = (search?.value || '').trim().toLowerCase();
    const category = (genre?.value || '').trim().toLowerCase();
    const list = movies.filter(movie => {
      const text = `${movie.title || ''} ${movie.releaseYear || ''} ${movie.genre || ''}`.toLowerCase();
      return text.includes(query) && (!category || text.includes(category));
    });
    if (sort?.value === 'az') list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'es'));
    if (sort?.value === 'za') list.sort((a, b) => (b.title || '').localeCompare(a.title || '', 'es'));
    return list;
  }

  function renderPagination(totalPages) {
    if (!pagination) return;
    if (totalPages <= 1) { pagination.replaceChildren(); return; }
    const item = (label, target, { disabled = false, active = false } = {}) =>
      `<li class="page-item${disabled ? ' disabled' : ''}${active ? ' active' : ''}"><button class="page-link" type="button" data-page="${target}"${disabled ? ' disabled' : ''}>${label}</button></li>`;
    let html = item('Anterior', page - 1, { disabled: page === 1 });
    for (let n = 1; n <= totalPages; n++) html += item(n, n, { active: n === page });
    html += item('Siguiente', page + 1, { disabled: page === totalPages });
    pagination.innerHTML = `<ul class="pagination justify-content-center mt-4">${html}</ul>`;
  }

  function render() {
    const list = filteredMovies();
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    page = Math.min(Math.max(1, page), totalPages);
    const visible = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    grid.replaceChildren();
    if (visible.length) visible.forEach(movie => grid.append(renderMovie(movie)));
    else showMessage(movies.length ? 'No hay películas que coincidan con la búsqueda.' : 'Todavía no hay películas registradas.');
    if (status) status.textContent = `${list.length} película(s) · página ${page} de ${totalPages}`;
    renderPagination(totalPages);
  }

  pagination?.addEventListener('click', event => {
    const button = event.target.closest('[data-page]');
    if (!button || button.disabled) return;
    page = Number(button.dataset.page);
    render();
    grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  // Al cambiar un filtro se vuelve a la primera página.
  [search, genre, sort].forEach(control => control?.addEventListener('input', () => { page = 1; render(); }));

  try {
    const params = new URLSearchParams(location.search);
    if (search && params.get('q')) search.value = params.get('q');
    params.delete('q'); // la búsqueda por texto se aplica en la página, junto con la paginación
    const response = await fetch('/api/v1/movies?' + params);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudo cargar el catálogo.');
    if (!Array.isArray(result.data)) throw new Error('La respuesta del catálogo no es válida.');
    movies = result.data;
    render();
  } catch (error) {
    showMessage('No se pudo cargar el catálogo. Comprueba que el servidor esté activo e inténtalo de nuevo.', 'text-danger');
    if (status) status.textContent = 'Catálogo no disponible';
  }
})();
