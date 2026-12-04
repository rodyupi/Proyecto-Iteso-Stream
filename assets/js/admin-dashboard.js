// Dashboard: conteos reales y contenido reciente obtenidos de la API.
document.addEventListener('DOMContentLoaded', async () => {
  const token = sessionStorage.getItem('itesostreamToken');
  if (!token) return;
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const get = url => fetch(url, { headers: { Authorization: `Bearer ${token}` } }).then(r => (r.ok ? r.json() : null)).catch(() => null);
  const [movies, series, users, trailers] = await Promise.all([
    get('/api/v1/movies?includeInactive=1&limit=100'),
    get('/api/v1/series?includeInactive=1'),
    get('/api/v1/users'),
    get('/api/v1/trailers')
  ]);
  const set = (key, list) => {
    const el = document.querySelector(`[data-metric="${key}"]`);
    if (el) el.textContent = Array.isArray(list) ? list.length : '—';
  };
  set('movies', movies?.data); set('series', series?.data); set('users', users?.users); set('trailers', trailers?.data);

  const body = document.getElementById('recentContent');
  if (!body) return;
  const items = [
    ...(movies?.data || []).map(m => ({ title: m.title, type: 'Película', img: m.thumbnail || m.imagen_portada, active: m.status !== 'inactive' && m.activo !== false, date: m.createdAt })),
    ...(series?.data || []).map(s => ({ title: s.titulo, type: 'Serie', img: s.imagen_portada, active: s.activo !== false, date: s.createdAt }))
  ].sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 5);
  body.innerHTML = items.length
    ? items.map(i => `<tr><td><img class="table-thumb" alt="" src="${esc(i.img)}" onerror="this.style.visibility='hidden'"> ${esc(i.title)}</td><td>${i.type}</td><td><span class="badge ${i.active ? 'text-bg-success' : 'text-bg-secondary'}">${i.active ? 'Activo' : 'Inactivo'}</span></td></tr>`).join('')
    : '<tr><td colspan="3" class="text-secondary">Todavía no hay contenido registrado.</td></tr>';
});
