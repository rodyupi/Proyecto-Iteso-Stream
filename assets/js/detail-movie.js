// Detalle de película: datos, tráiler, favoritos y recomendaciones desde la API.
(async () => {
  const id = new URLSearchParams(location.search).get('id');
  const $ = sel => document.getElementById(sel);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  if (!id) { $('detailTitle').textContent = 'Selecciona una película del catálogo.'; return; }

  // Imagen de fondo: si hay una imagen de fondo propia se usa nítida; si solo hay póster, se difumina.
  function setBackdrop(backdrop, poster) {
    const bg = $('detailBackdrop'), img = $('detailPoster');
    const ownBackdrop = backdrop && backdrop !== poster;
    if (bg && (backdrop || poster)) { bg.style.backgroundImage = `url("${encodeURI(ownBackdrop ? backdrop : poster)}")`; bg.classList.toggle('is-poster', !ownBackdrop); }
    if (img && poster && !ownBackdrop) { img.src = poster; img.alt = 'Póster'; img.hidden = false; }
  }

  function card(m) {
    return `<div class="col"><a class="content-card" href="detalle-pelicula.html?id=${encodeURIComponent(m._id)}"><div class="poster"><img loading="lazy" alt="Póster de ${esc(m.title)}" src="${esc(m.thumbnail || m.imagen_portada || '')}"><span class="poster-label">Película</span><span class="poster-play">▶</span></div><div class="pt-2"><h3>${esc(m.title)}</h3><p>${esc([m.releaseYear, m.genre].filter(Boolean).join(' · '))}</p></div></a></div>`;
  }

  try {
    const r = await fetch(`/api/v1/movies/${encodeURIComponent(id)}`);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Película no encontrada');
    const m = d.data;
    document.title = `${m.title} · ITESOSTREAM`;
    $('detailTitle').textContent = m.title;
    $('detailDescription').textContent = m.description || '';
    $('detailSynopsis').textContent = m.description || 'Sin sinopsis disponible.';
    setBackdrop(m.backgroundImage || m.imagen_fondo, m.thumbnail || m.imagen_portada);
    const categories = (m.categoryIds || []).map(c => c.nombre).filter(Boolean);
    $('detailTags').innerHTML = [m.releaseYear, m.duration ? `${m.duration} min` : '', m.rating ? `Clasificación ${m.rating}` : '', m.genre]
      .filter(Boolean).map(v => `<span>${esc(v)}</span>`).join('');
    $('detailTrailer').href = `reproductor.html?id=${encodeURIComponent(id)}`;
    const info = [['Tipo', 'Película'], ['Estreno', m.releaseYear], ['Duración', m.duration ? `${m.duration} min` : ''], ['Clasificación', m.rating], ['Director', m.director], ['Categorías', categories.join(', ') || m.genre]];
    $('detailInfo').innerHTML = info.filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('') + '<dt>Disponibilidad</dt><dd><span class="badge text-bg-success">Disponible</span></dd>';

    // Recomendaciones: primero las de la misma categoría.
    const list = await fetch('/api/v1/movies').then(x => x.json()).then(x => x.data || []).catch(() => []);
    const catIds = (m.categoryIds || []).map(c => String(c._id || c));
    const others = list.filter(x => x._id !== m._id);
    const score = x => (x.categoryIds || []).some(c => catIds.includes(String(c._id || c))) ? 0 : 1;
    const related = others.sort((a, b) => score(a) - score(b)).slice(0, 5);
    $('relatedGrid').innerHTML = related.map(card).join('') || '<p class="text-secondary">No hay más películas por ahora.</p>';
  } catch (e) {
    $('detailTitle').textContent = e.message;
    $('detailActions').hidden = true;
    return;
  }

  // Botón de favoritos (solo con sesión iniciada).
  const token = sessionStorage.getItem('itesostreamToken');
  if (!token) return;
  const b = document.createElement('button');
  b.className = 'btn btn-outline-light'; b.type = 'button'; b.textContent = '＋ Mi lista';
  $('detailTrailer').after(b);
  b.onclick = async () => {
    try {
      const r = await fetch('/api/v1/favorites', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ contentType: 'movie', content: id }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'No se pudo guardar');
      b.textContent = '✓ En mi lista'; b.disabled = true;
    } catch (e) { alert(e.message); }
  };
})();
