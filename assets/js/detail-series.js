// Detalle de serie: datos, temporadas, episodios, tráiler, favoritos y recomendaciones desde la API.
(async () => {
  const id = new URLSearchParams(location.search).get('id');
  const $ = sel => document.getElementById(sel);
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  if (!id) { $('detailTitle').textContent = 'Selecciona una serie del catálogo.'; return; }

  function setBackdrop(backdrop, poster) {
    const bg = $('detailBackdrop'), img = $('detailPoster');
    const ownBackdrop = backdrop && backdrop !== poster;
    if (bg && (backdrop || poster)) { bg.style.backgroundImage = `url("${encodeURI(ownBackdrop ? backdrop : poster)}")`; bg.classList.toggle('is-poster', !ownBackdrop); }
    if (img && poster && !ownBackdrop) { img.src = poster; img.alt = 'Póster'; img.hidden = false; }
  }
  const year = date => (date ? new Date(date).getFullYear() : '');

  try {
    const r = await fetch(`/api/v1/series/${encodeURIComponent(id)}`);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Serie no encontrada');
    const s = d.data;
    document.title = `${s.titulo} · ITESOSTREAM`;
    $('detailTitle').textContent = s.titulo;
    $('detailDescription').textContent = s.descripcion || '';
    $('detailSynopsis').textContent = s.descripcion || 'Sin sinopsis disponible.';
    setBackdrop(s.imagen_fondo, s.imagen_portada);
    $('detailTrailer').href = `reproductor.html?type=series&id=${encodeURIComponent(id)}`;
    if (!s.trailer || s.trailer.activo === false) $('detailTrailer').classList.add('disabled');
    const categories = (s.categoryIds || []).map(c => c.nombre).filter(Boolean).join(', ');

    // Temporadas y episodios.
    const sr = await fetch(`/api/v1/series/${encodeURIComponent(id)}/seasons`);
    const seasons = sr.ok ? (await sr.json()).data || [] : [];
    const accordion = $('seasonAccordion');
    accordion.innerHTML = '';
    for (const [i, season] of seasons.entries()) {
      const er = await fetch(`/api/v1/seasons/${encodeURIComponent(season._id)}/episodes`);
      const episodes = er.ok ? (await er.json()).data || [] : [];
      const node = document.createElement('div');
      node.className = 'accordion-item';
      node.innerHTML = `<h2 class="accordion-header"><button class="accordion-button ${i ? 'collapsed' : ''}" data-bs-toggle="collapse" data-bs-target="#s${esc(season._id)}">Temporada ${esc(season.numero_temporada)} · ${episodes.length} episodio(s)</button></h2><div id="s${esc(season._id)}" class="accordion-collapse collapse ${i ? '' : 'show'}"><div class="accordion-body">${episodes.map(ep => `<div class="episode-row"><span>${esc(ep.numero_episodio)}. ${esc(ep.titulo)}${ep.duracion ? ` · ${esc(ep.duracion)} min` : ''}</span><a class="btn btn-sm btn-outline-success" href="reproductor.html?type=episode&id=${encodeURIComponent(ep._id)}">▶ Ver</a></div>`).join('') || '<p class="mb-0 text-secondary">No hay episodios registrados.</p>'}</div></div>`;
      accordion.append(node);
    }
    if (!seasons.length) accordion.innerHTML = '<p class="text-secondary">Todavía no hay temporadas registradas.</p>';

    $('detailTags').innerHTML = [year(s.fecha_estreno), seasons.length ? `${seasons.length} temporada(s)` : '', s.clasificacion_edad ? `Clasificación ${s.clasificacion_edad}` : '', categories]
      .filter(Boolean).map(v => `<span>${esc(v)}</span>`).join('');
    const info = [['Tipo', 'Serie'], ['Estreno', year(s.fecha_estreno)], ['Temporadas', seasons.length], ['Clasificación', s.clasificacion_edad], ['Categorías', categories]];
    $('detailInfo').innerHTML = info.filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('') + '<dt>Disponibilidad</dt><dd><span class="badge text-bg-success">Disponible</span></dd>';

    // Recomendaciones: otras series.
    const list = await fetch('/api/v1/series').then(x => x.json()).then(x => x.data || []).catch(() => []);
    $('relatedGrid').innerHTML = list.filter(x => x._id !== s._id).slice(0, 5).map(x => `<div class="col"><a class="content-card" href="detalle-serie.html?id=${encodeURIComponent(x._id)}"><div class="poster"><img loading="lazy" alt="Póster de ${esc(x.titulo)}" src="${esc(x.imagen_portada || '')}"><span class="poster-label">Serie</span><span class="poster-play">▶</span></div><div class="pt-2"><h3>${esc(x.titulo)}</h3><p>${esc([year(x.fecha_estreno), x.clasificacion_edad].filter(Boolean).join(' · '))}</p></div></a></div>`).join('') || '<p class="text-secondary">No hay más series por ahora.</p>';
  } catch (e) {
    $('detailTitle').textContent = e.message;
    $('detailActions').hidden = true;
    return;
  }

  const token = sessionStorage.getItem('itesostreamToken');
  if (!token) return;
  const b = document.createElement('button');
  b.className = 'btn btn-outline-light'; b.type = 'button'; b.textContent = '＋ Mi lista';
  $('detailTrailer').after(b);
  b.onclick = async () => {
    try {
      const r = await fetch('/api/v1/favorites', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ contentType: 'series', content: id }) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'No se pudo guardar');
      b.textContent = '✓ En mi lista'; b.disabled = true;
    } catch (e) { alert(e.message); }
  };
})();
