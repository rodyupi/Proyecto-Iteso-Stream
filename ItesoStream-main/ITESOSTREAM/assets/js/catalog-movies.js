// Sustituye las tarjetas de ejemplo por los registros persistidos en la API.
(async () => {
  const grid = document.getElementById('catalogGrid');
  const status = document.getElementById('catalogStatus');
  if (!grid) return;
  const safe = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  try {
    const response = await fetch('/api/v1/movies?'+new URLSearchParams(location.search)); const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'API no disponible');
    const movies = result.data || [];
    grid.innerHTML = movies.map(movie => `<div class="col"><a class="content-card" href="../contenido/detalle-pelicula.html?id=${encodeURIComponent(movie._id)}">
      <div class="poster"><img alt="${safe(movie.title)}" loading="lazy" src="${safe(movie.thumbnail)}"><span class="poster-label">Top ${movie.netflixRank || ''}</span><span class="poster-play">▶</span></div>
      <div class="pt-2"><h3>${safe(movie.title)}</h3><p>${safe(movie.releaseYear)} <span>·</span> ${safe(movie.genre || 'General')}</p><p class="small text-secondary">${safe(movie.viewsLabel || '')}</p></div>
      </a></div>`).join('') || '<p class="text-secondary">Todavía no hay películas registradas.</p>';
    if (status) status.textContent = `${movies.length} película(s) disponibles`;
    document.dispatchEvent(new Event('iteso:catalog-loaded'));
  } catch (error) { if (status) status.textContent = 'Mostrando contenido de ejemplo (API no disponible)'; }
})();
