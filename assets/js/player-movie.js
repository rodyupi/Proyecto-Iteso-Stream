// Reproductor: solo muestra el tráiler (YouTube) de una película, serie o episodio.
(async () => {
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const type = params.get('type') || 'movie'; // movie | series | episode
  const title = document.getElementById('playerTitle');
  const frame = document.getElementById('moviePlayer');
  if (!title || !frame) return;
  if (!id) { title.textContent = 'Elige una película o serie para ver su tráiler.'; return; }

  // Devuelve el id del video si la URL es de YouTube; null en cualquier otro caso.
  function youTubeId(raw) {
    try {
      const url = new URL(raw);
      if (url.hostname === 'youtu.be') return url.pathname.slice(1) || null;
      if (!['youtube.com', 'www.youtube.com', 'm.youtube.com'].includes(url.hostname)) return null;
      if (url.searchParams.get('v')) return url.searchParams.get('v');
      return url.pathname.startsWith('/embed/') ? url.pathname.split('/').pop() : null;
    } catch { return null; }
  }

  const endpoints = {
    movie: `/api/v1/movies/${encodeURIComponent(id)}/trailer`,
    series: `/api/v1/series/${encodeURIComponent(id)}/trailer`,
    episode: `/api/v1/episodes/${encodeURIComponent(id)}`
  };

  try {
    const r = await fetch(endpoints[type] || endpoints.movie);
    const d = await r.json();
    if (!r.ok) throw new Error(d.error || 'Tráiler no disponible.');
    const item = d.data;
    const raw = type === 'episode' ? item.url_video : item.url_trailer;
    if (!raw) throw new Error('Este contenido todavía no tiene un tráiler disponible.');
    const videoId = youTubeId(raw);
    if (!videoId) throw new Error('El video registrado no es un enlace de YouTube y no se puede reproducir aquí.');

    title.textContent = type === 'episode' ? item.titulo : `${item.titulo || (type === 'series' ? 'Serie' : 'Película')} — Tráiler`;
    frame.src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;
    frame.title = title.textContent;

    // Registra la reproducción en el historial si hay sesión iniciada.
    const token = sessionStorage.getItem('itesostreamToken');
    if (token) {
      fetch('/api/v1/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ contentType: type in endpoints ? type : 'movie', content: id })
      }).catch(() => {});
    }

    const back = document.querySelector('main a.btn-outline-secondary');
    if (back) back.href = type === 'series' ? `detalle-serie.html?id=${encodeURIComponent(id)}` : type === 'episode' ? 'javascript:history.back()' : `detalle-pelicula.html?id=${encodeURIComponent(id)}`;
    const note = document.querySelector('main p.small');
    if (note) note.textContent = 'El reproductor muestra únicamente el tráiler externo asociado al contenido.';
  } catch (e) {
    title.textContent = e.message;
    frame.removeAttribute('src');
  }
})();
