document.addEventListener('DOMContentLoaded', function () {
  const search = document.getElementById('catalogSearch');
  const genre = document.getElementById('genreFilter');
  const sort = document.getElementById('sortFilter');
  const grid = document.getElementById('catalogGrid');
  function filterCatalog() {
    if (!grid) return;
    const query = (search?.value || new URLSearchParams(location.search).get('q') || '').toLowerCase();
    const category = genre?.value || '';
    const cards = Array.from(grid.children);
    cards.forEach(card => {
      const text = card.innerText.toLowerCase();
      card.hidden = !(text.includes(query) && (!category || text.includes(category.toLowerCase())));
    });
    if (sort?.value) {
      cards.sort((a,b) => sort.value === 'az' ? a.innerText.localeCompare(b.innerText) : b.innerText.localeCompare(a.innerText));
      cards.forEach(card => grid.appendChild(card));
    }
  }
  [search, genre, sort].forEach(el => el?.addEventListener('input', filterCatalog));
  if (search && new URLSearchParams(location.search).has('q')) search.value = new URLSearchParams(location.search).get('q');
  filterCatalog();
  document.querySelectorAll('[data-table-search]').forEach(input => input.addEventListener('input', function () {
    const rows = this.closest('.admin-panel').querySelectorAll('tbody tr');
    rows.forEach(row => row.hidden = !row.innerText.toLowerCase().includes(this.value.toLowerCase()));
  }));
});

// Reaplica filtros cuando el catálogo termina de cargar sus datos desde la API.
document.addEventListener('iteso:catalog-loaded', function () {
  const search = document.getElementById('catalogSearch');
  const genre = document.getElementById('genreFilter');
  const sort = document.getElementById('sortFilter');
  const grid = document.getElementById('catalogGrid');
  if (!grid) return;
  const query = (search?.value || '').toLowerCase();
  const category = genre?.value || '';
  const cards = Array.from(grid.children);
  cards.forEach(card => { const text = card.innerText.toLowerCase(); card.hidden = !(text.includes(query) && (!category || text.includes(category.toLowerCase()))); });
  if (sort?.value) { cards.sort((a,b) => sort.value === 'az' ? a.innerText.localeCompare(b.innerText) : b.innerText.localeCompare(a.innerText)); cards.forEach(card => grid.appendChild(card)); }
});

// La portada usa la primera película disponible como destacada y divide el resto del catálogo en tarjetas.
document.addEventListener('DOMContentLoaded', async function () {
  const featured = document.getElementById('homeFeatured');
  const discoveryGrid = document.getElementById('homeDiscoveryGrid');
  const moviesGrid = document.getElementById('homeMoviesGrid');
  if (!featured && !discoveryGrid && !moviesGrid) return;

  const title = document.getElementById('homeFeaturedTitle');
  const description = document.getElementById('homeFeaturedDescription');
  const meta = document.getElementById('homeFeaturedMeta');
  const image = document.getElementById('homeFeaturedImage');
  const trailerLink = document.getElementById('homeFeaturedTrailer');
  const detailsLink = document.getElementById('homeFeaturedDetails');

  function renderMovieCard(movie) {
    const column = document.createElement('div');
    column.className = 'col';
    const link = document.createElement('a');
    link.className = 'content-card';
    link.href = `pages/contenido/detalle-pelicula.html?id=${encodeURIComponent(movie._id)}`;
    const poster = document.createElement('div');
    poster.className = 'poster';
    const posterImage = document.createElement('img');
    posterImage.alt = `Póster de ${movie.title || 'película'}`;
    posterImage.loading = 'lazy';
    posterImage.src = movie.thumbnail || '';
    const label = document.createElement('span');
    label.className = 'poster-label';
    label.textContent = 'Película';
    const play = document.createElement('span');
    play.className = 'poster-play';
    play.textContent = '▶';
    poster.append(posterImage, label, play);

    const info = document.createElement('div');
    info.className = 'pt-2';
    const movieTitle = document.createElement('h3');
    movieTitle.textContent = movie.title || 'Sin título';
    const movieMeta = document.createElement('p');
    movieMeta.textContent = `${movie.releaseYear || ''}${movie.genre ? ` · ${movie.genre}` : ''}`;
    info.append(movieTitle, movieMeta);
    link.append(poster, info);
    column.append(link);
    return column;
  }

  function renderGrid(grid, movies, emptyMessage) {
    if (!grid) return;
    grid.replaceChildren();
    if (!movies.length) {
      const message = document.createElement('p');
      message.className = 'text-secondary';
      message.textContent = emptyMessage;
      grid.append(message);
      return;
    }
    movies.forEach(movie => grid.append(renderMovieCard(movie)));
  }

  function setFeaturedMessage(message) {
    if (title) title.textContent = message;
    if (description) description.textContent = '';
    if (meta) meta.textContent = '';
    if (image) image.hidden = true;
    if (trailerLink) trailerLink.hidden = true;
    if (detailsLink) detailsLink.hidden = true;
  }

  try {
    const response = await fetch('/api/v1/movies');
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'No se pudo cargar el catálogo');
    if (!Array.isArray(result.data)) throw new Error('La respuesta del catálogo no es válida');
    const movies = result.data;
    const featuredMovie = movies[0];

    if (!featuredMovie) {
      setFeaturedMessage('Aún no hay películas disponibles');
      renderGrid(discoveryGrid, [], 'Todavía no hay películas registradas.');
      if (moviesGrid) moviesGrid.closest('.section-block').hidden = true;
      return;
    }

    if (title) title.textContent = featuredMovie.title || 'Película destacada';
    if (description) description.textContent = featuredMovie.description || '';
    if (meta) {
      meta.textContent = [
        featuredMovie.releaseYear,
        featuredMovie.duration ? `${featuredMovie.duration} min` : '',
        featuredMovie.rating,
        featuredMovie.genre
      ].filter(Boolean).join(' · ');
    }
    // Fondo a lo ancho: imagen de fondo propia si existe; si no, el póster difuminado y el póster a la derecha.
    const poster = featuredMovie.thumbnail || featuredMovie.imagen_portada;
    const backdrop = featuredMovie.backgroundImage || featuredMovie.imagen_fondo;
    const ownBackdrop = backdrop && backdrop !== poster;
    const bg = document.getElementById('homeFeaturedBackdrop');
    if (bg && (ownBackdrop || poster)) {
      bg.style.backgroundImage = `url("${encodeURI(ownBackdrop ? backdrop : poster)}")`;
      bg.classList.toggle('is-poster', !ownBackdrop);
    }
    if (image && poster && !ownBackdrop) {
      image.src = poster;
      image.alt = `Póster de ${featuredMovie.title || 'película destacada'}`;
      image.hidden = false;
    }
    const movieUrl = `pages/contenido/detalle-pelicula.html?id=${encodeURIComponent(featuredMovie._id)}`;
    if (detailsLink) detailsLink.href = movieUrl;
    if (trailerLink) trailerLink.href = `pages/contenido/reproductor.html?id=${encodeURIComponent(featuredMovie._id)}`;

    renderGrid(discoveryGrid, movies.slice(0, 5), 'Todavía no hay películas registradas.');
    renderGrid(moviesGrid, movies.slice(5), 'No hay más películas por mostrar.');
    if (moviesGrid) moviesGrid.closest('.section-block').hidden = movies.length <= 5;
  } catch (error) {
    setFeaturedMessage('No se pudo cargar el catálogo');
    renderGrid(discoveryGrid, [], 'Comprueba que el servidor esté activo e inténtalo de nuevo.');
    if (moviesGrid) moviesGrid.closest('.section-block').hidden = true;
  }
});

// El enlace al panel administrativo solo se muestra a administradores (la API valida el rol de todos modos).
document.addEventListener('DOMContentLoaded', function () {
  let user = null;
  try { user = JSON.parse(sessionStorage.getItem('itesostreamUser') || 'null'); } catch { user = null; }
  if (user?.tipo_usuario === 'administrador') return;
  document.querySelectorAll('a[href$="admin/dashboard.html"]').forEach(link => {
    const separator = link.nextSibling;
    if (separator && separator.nodeType === Node.TEXT_NODE && separator.textContent.trim() === '·') separator.textContent = '';
    (link.closest('.nav-item') || link).hidden = true;
  });
});
