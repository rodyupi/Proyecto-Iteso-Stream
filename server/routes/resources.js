// Categorías, series, temporadas, episodios, tráilers, favoritos e historial (requieren MongoDB).
const express = require('express');
const { mongoose, Category, Series, Season, Episode, Trailer, Favorite, History, Movie } = require('../models');
const { authenticate, requireAdmin, adminWhenIncludingInactive } = require('./auth');
const router = express.Router();

router.use((req, res, next) => {
  if (!process.env.MONGODB_URI) return res.status(503).json({ error: 'Este recurso requiere MongoDB. Configura MONGODB_URI en .env.' });
  next();
});

// ---------- Utilidades ----------
const asyncRoute = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const validId = id => mongoose.Types.ObjectId.isValid(String(id));
const httpUrl = value => { try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; } };
const youtube = value => {
  try {
    const u = new URL(value);
    if (!['youtube.com', 'www.youtube.com', 'youtu.be', 'm.youtube.com'].includes(u.hostname)) return false;
    return u.hostname === 'youtu.be' ? u.pathname.length > 1 : u.searchParams.has('v') || u.pathname.startsWith('/embed/');
  } catch { return false; }
};
const escapeRegex = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const toBoolean = value => (value === true || value === 'true') ? true : (value === false || value === 'false') ? false : undefined;
function pick(source, keys) { const out = {}; for (const key of keys) if (source?.[key] !== undefined) out[key] = source[key]; return out; }
const ACTIVE = { activo: { $ne: false } };
const SERIES_FIELDS = ['titulo', 'descripcion', 'fecha_estreno', 'clasificacion_edad', 'imagen_portada', 'imagen_fondo', 'categoryIds'];
const EPISODE_FIELDS = ['numero_episodio', 'titulo', 'descripcion', 'duracion', 'fecha_estreno', 'url_video'];

// Cualquier :id que no sea un ObjectId válido responde 400 en lugar de un error interno.
router.param('id', (req, res, next, id) => (validId(id) ? next() : res.status(400).json({ error: 'Identificador inválido.' })));

// ---------- Categorías: lectura pública, escritura de administradores ----------
router.get('/categories', asyncRoute(async (_req, res) => {
  res.json({ data: await Category.find().sort({ nombre: 1 }).lean() });
}));
router.get('/categories/:id', asyncRoute(async (req, res) => {
  const d = await Category.findById(req.params.id).lean();
  if (!d) return res.status(404).json({ error: 'Categoría no encontrada.' });
  res.json({ data: d });
}));
router.post('/categories', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  res.status(201).json({ data: await Category.create(pick(req.body, ['nombre', 'descripcion'])) });
}));
router.patch('/categories/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const d = await Category.findByIdAndUpdate(req.params.id, { $set: pick(req.body, ['nombre', 'descripcion']) }, { new: true, runValidators: true }).lean();
  if (!d) return res.status(404).json({ error: 'Categoría no encontrada.' });
  res.json({ data: d });
}));
router.delete('/categories/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const id = req.params.id;
  const d = await Category.findByIdAndDelete(id);
  if (!d) return res.status(404).json({ error: 'Categoría no encontrada.' });
  await Movie.updateMany({ categoryIds: id }, { $pull: { categoryIds: id } });
  await Series.updateMany({ categoryIds: id }, { $pull: { categoryIds: id } });
  res.json({ message: 'Categoría eliminada y desvinculada del contenido.' });
}));

// ---------- Series ----------
// GET /api/v1/series?search=&categoryId=   (includeInactive=1 solo para administradores)
router.get('/series', adminWhenIncludingInactive, asyncRoute(async (req, res) => {
  const q = req.query.includeInactive === '1' ? {} : { ...ACTIVE };
  if (req.query.categoryId) {
    if (!validId(req.query.categoryId)) return res.json({ data: [] });
    q.categoryIds = req.query.categoryId;
  }
  const search = req.query.search || req.query.q;
  if (search) q.titulo = { $regex: escapeRegex(search), $options: 'i' };
  res.json({ data: await Series.find(q).populate('categoryIds', 'nombre').populate('trailer').sort({ titulo: 1 }).lean() });
}));
router.get('/series/:id', asyncRoute(async (req, res) => {
  const d = await Series.findOne({ _id: req.params.id, ...ACTIVE }).populate('categoryIds', 'nombre').populate('trailer').lean();
  if (!d) return res.status(404).json({ error: 'Serie no encontrada o inactiva.' });
  res.json({ data: d });
}));
router.post('/series', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  for (const field of ['imagen_portada', 'imagen_fondo']) {
    if (req.body[field] && !httpUrl(req.body[field])) return res.status(400).json({ error: `${field} debe ser una URL HTTP o HTTPS.` });
  }
  const data = pick(req.body, SERIES_FIELDS);
  if (data.fecha_estreno === '') delete data.fecha_estreno;
  res.status(201).json({ data: await Series.create(data) });
}));
router.patch('/series/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  for (const field of ['imagen_portada', 'imagen_fondo']) {
    if (req.body[field] && !httpUrl(req.body[field])) return res.status(400).json({ error: `${field} debe ser una URL HTTP o HTTPS.` });
  }
  const changes = pick(req.body, [...SERIES_FIELDS, 'activo']);
  if (changes.fecha_estreno === '') delete changes.fecha_estreno;
  const d = await Series.findByIdAndUpdate(req.params.id, { $set: changes }, { new: true, runValidators: true }).lean();
  if (!d) return res.status(404).json({ error: 'Serie no encontrada.' });
  res.json({ data: d });
}));
// Activar / desactivar (baja lógica): body { "activo": true | false }
router.patch('/series/:id/status', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const activo = toBoolean(req.body?.activo);
  if (activo === undefined) return res.status(400).json({ error: 'Envía activo: true o false.' });
  const d = await Series.findByIdAndUpdate(req.params.id, { $set: { activo } }, { new: true }).lean();
  if (!d) return res.status(404).json({ error: 'Serie no encontrada.' });
  res.json({ message: activo ? 'Serie activada.' : 'Serie desactivada.', data: d });
}));
// Eliminación definitiva: borra también temporadas, episodios, tráiler y favoritos de la serie.
router.delete('/series/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const d = await Series.findByIdAndDelete(req.params.id).lean();
  if (!d) return res.status(404).json({ error: 'Serie no encontrada.' });
  const seasonIds = (await Season.find({ serie: d._id }).select('_id').lean()).map(s => s._id);
  await Promise.all([
    Episode.deleteMany({ temporada: { $in: seasonIds } }),
    Season.deleteMany({ serie: d._id }),
    Trailer.deleteMany({ contenidoTipo: 'series', contenido: d._id }),
    Favorite.deleteMany({ contentType: 'series', content: d._id })
  ]);
  res.json({ message: 'Serie eliminada junto con sus temporadas, episodios y tráiler.' });
}));

// ---------- Temporadas ----------
router.get('/series/:id/seasons', asyncRoute(async (req, res) => {
  const s = await Series.findOne({ _id: req.params.id, ...ACTIVE });
  if (!s) return res.status(404).json({ error: 'Serie no encontrada o inactiva.' });
  res.json({ data: await Season.find({ serie: req.params.id }).sort({ numero_temporada: 1 }).lean() });
}));
router.post('/series/:id/seasons', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  if (!(await Series.exists({ _id: req.params.id }))) return res.status(404).json({ error: 'Serie no encontrada.' });
  const d = await Season.create({ serie: req.params.id, ...pick(req.body, ['numero_temporada', 'descripcion', 'fecha_estreno']) });
  res.status(201).json({ data: d });
}));
router.get('/seasons/:id', asyncRoute(async (req, res) => {
  const d = await Season.findById(req.params.id).lean();
  if (!d) return res.status(404).json({ error: 'Temporada no encontrada.' });
  if (!(await Series.exists({ _id: d.serie, ...ACTIVE }))) return res.status(404).json({ error: 'Temporada no disponible.' });
  res.json({ data: d });
}));
router.patch('/seasons/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const d = await Season.findByIdAndUpdate(req.params.id, { $set: pick(req.body, ['numero_temporada', 'descripcion', 'fecha_estreno']) }, { new: true, runValidators: true }).lean();
  if (!d) return res.status(404).json({ error: 'Temporada no encontrada.' });
  res.json({ data: d });
}));
router.delete('/seasons/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const d = await Season.findByIdAndDelete(req.params.id);
  if (!d) return res.status(404).json({ error: 'Temporada no encontrada.' });
  await Episode.deleteMany({ temporada: req.params.id });
  res.json({ message: 'Temporada y episodios eliminados.' });
}));

// ---------- Episodios ----------
router.get('/seasons/:id/episodes', asyncRoute(async (req, res) => {
  const season = await Season.findById(req.params.id).lean();
  if (!season) return res.status(404).json({ error: 'Temporada no encontrada.' });
  if (!(await Series.exists({ _id: season.serie, ...ACTIVE }))) return res.status(404).json({ error: 'Temporada no disponible.' });
  res.json({ data: await Episode.find({ temporada: req.params.id }).sort({ numero_episodio: 1 }).lean() });
}));
router.post('/seasons/:id/episodes', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  if (!httpUrl(req.body.url_video)) return res.status(400).json({ error: 'La URL del episodio debe ser HTTP o HTTPS.' });
  if (!(await Season.exists({ _id: req.params.id }))) return res.status(404).json({ error: 'Temporada no encontrada.' });
  const d = await Episode.create({ temporada: req.params.id, ...pick(req.body, EPISODE_FIELDS) });
  res.status(201).json({ data: d });
}));
router.get('/episodes/:id', asyncRoute(async (req, res) => {
  const d = await Episode.findById(req.params.id).lean();
  if (!d) return res.status(404).json({ error: 'Episodio no encontrado.' });
  const season = await Season.findById(d.temporada).lean();
  if (!season || !(await Series.exists({ _id: season.serie, ...ACTIVE }))) return res.status(404).json({ error: 'El episodio no está disponible.' });
  res.json({ data: d });
}));
router.patch('/episodes/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  if (req.body.url_video && !httpUrl(req.body.url_video)) return res.status(400).json({ error: 'La URL del episodio debe ser HTTP o HTTPS.' });
  const d = await Episode.findByIdAndUpdate(req.params.id, { $set: pick(req.body, EPISODE_FIELDS) }, { new: true, runValidators: true }).lean();
  if (!d) return res.status(404).json({ error: 'Episodio no encontrado.' });
  res.json({ data: d });
}));
router.delete('/episodes/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const d = await Episode.findByIdAndDelete(req.params.id);
  if (!d) return res.status(404).json({ error: 'Episodio no encontrado.' });
  res.json({ message: 'Episodio eliminado.' });
}));

// ---------- Tráilers (cada uno ligado a una película o a una serie) ----------
const modelFor = tipo => (tipo === 'movie' ? Movie : Series);
// Guarda en la película/serie la referencia a su tráiler (y la URL en películas, que la usa el catálogo).
const linkTrailer = (t) => modelFor(t.contenidoTipo).findByIdAndUpdate(t.contenido, { $set: { trailer: t._id, ...(t.contenidoTipo === 'movie' ? { trailerUrl: t.url_trailer } : {}) } });
const unlinkTrailer = (tipo, contenido) => modelFor(tipo).findByIdAndUpdate(contenido, { $unset: { trailer: 1, ...(tipo === 'movie' ? { trailerUrl: 1 } : {}) } });

router.get('/trailers', authenticate, requireAdmin, asyncRoute(async (_req, res) => {
  res.json({ data: await Trailer.find().sort({ createdAt: -1 }).lean() });
}));
router.get('/trailers/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const d = await Trailer.findById(req.params.id).lean();
  if (!d) return res.status(404).json({ error: 'Tráiler no encontrado.' });
  res.json({ data: d });
}));
router.post('/trailers', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const { url_trailer, duracion, plataforma, activo, contenidoTipo, contenido } = req.body;
  if (!youtube(url_trailer)) return res.status(400).json({ error: 'La URL debe ser un enlace válido de YouTube.' });
  if (!['movie', 'series'].includes(contenidoTipo) || !validId(contenido)) return res.status(400).json({ error: 'Selecciona una película o serie válida.' });
  const item = await modelFor(contenidoTipo).findById(contenido);
  if (!item) return res.status(404).json({ error: 'Contenido asociado no encontrado.' });
  // Cada contenido tiene un solo tráiler: si ya existía, se reemplaza.
  await Trailer.deleteMany({ contenidoTipo, contenido });
  const d = await Trailer.create({ url_trailer, duracion, plataforma, activo: toBoolean(activo) !== false, contenidoTipo, contenido });
  await linkTrailer(d);
  res.status(201).json({ data: d });
}));
router.patch('/trailers/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const t = await Trailer.findById(req.params.id);
  if (!t) return res.status(404).json({ error: 'Tráiler no encontrado.' });
  const changes = pick(req.body, ['url_trailer', 'duracion', 'plataforma', 'activo', 'contenidoTipo', 'contenido']);
  if (changes.url_trailer && !youtube(changes.url_trailer)) return res.status(400).json({ error: 'La URL debe ser un enlace válido de YouTube.' });
  if (changes.activo !== undefined) changes.activo = toBoolean(changes.activo) !== false;
  const oldType = t.contenidoTipo, oldContent = String(t.contenido);
  Object.assign(t, changes);
  const moved = oldType !== t.contenidoTipo || oldContent !== String(t.contenido);
  if (moved) {
    if (!validId(t.contenido) || !(await modelFor(t.contenidoTipo).exists({ _id: t.contenido }))) return res.status(404).json({ error: 'El nuevo contenido asociado no existe.' });
    if (await Trailer.exists({ _id: { $ne: t._id }, contenidoTipo: t.contenidoTipo, contenido: t.contenido })) return res.status(409).json({ error: 'Ese contenido ya tiene un tráiler; edítalo o elimínalo primero.' });
  }
  await t.save();
  if (moved) await unlinkTrailer(oldType, oldContent);
  await linkTrailer(t);
  res.json({ data: t });
}));
// Activar / desactivar: body { "activo": true | false }
router.patch('/trailers/:id/status', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const activo = toBoolean(req.body?.activo);
  if (activo === undefined) return res.status(400).json({ error: 'Envía activo: true o false.' });
  const d = await Trailer.findByIdAndUpdate(req.params.id, { $set: { activo } }, { new: true }).lean();
  if (!d) return res.status(404).json({ error: 'Tráiler no encontrado.' });
  res.json({ message: activo ? 'Tráiler activado.' : 'Tráiler desactivado.', data: d });
}));
router.delete('/trailers/:id', authenticate, requireAdmin, asyncRoute(async (req, res) => {
  const d = await Trailer.findById(req.params.id);
  if (!d) return res.status(404).json({ error: 'Tráiler no encontrado.' });
  await unlinkTrailer(d.contenidoTipo, d.contenido);
  await d.deleteOne();
  res.json({ message: 'Tráiler eliminado y desvinculado.' });
}));

// Tráiler público de una película o serie (solo si el contenido y el tráiler están activos).
router.get('/movies/:id/trailer', asyncRoute(async (req, res) => {
  const m = await Movie.findOne({ _id: req.params.id, status: { $ne: 'inactive' }, ...ACTIVE }).populate('trailer').lean();
  if (!m) return res.status(404).json({ error: 'Película no encontrada o inactiva.' });
  const t = m.trailer || null;
  const url = t ? (t.activo ? t.url_trailer : null) : m.trailerUrl;
  if (!url) return res.status(404).json({ error: 'Tráiler no disponible.' });
  res.json({ data: { url_trailer: url, duracion: t?.duracion, plataforma: t?.plataforma || 'YouTube', titulo: m.title } });
}));
router.get('/series/:id/trailer', asyncRoute(async (req, res) => {
  const s = await Series.findOne({ _id: req.params.id, ...ACTIVE }).populate('trailer').lean();
  if (!s) return res.status(404).json({ error: 'Serie no encontrada o inactiva.' });
  if (!s.trailer?.activo) return res.status(404).json({ error: 'Tráiler no disponible.' });
  res.json({ data: { ...s.trailer, titulo: s.titulo } });
}));

// ---------- Favoritos e historial del usuario autenticado ----------
const availableFilter = type => (type === 'movie' ? { status: { $ne: 'inactive' }, ...ACTIVE } : type === 'series' ? { ...ACTIVE } : {});
const contentModel = type => (type === 'movie' ? Movie : type === 'series' ? Series : Episode);

router.get('/favorites', authenticate, asyncRoute(async (req, res) => {
  res.json({ data: await Favorite.find({ user: req.auth.sub }).sort({ createdAt: -1 }).lean() });
}));
router.post('/favorites', authenticate, asyncRoute(async (req, res) => {
  const { contentType, content } = req.body;
  if (!['movie', 'series'].includes(contentType) || !validId(content)) return res.status(400).json({ error: 'Contenido favorito inválido.' });
  if (!(await contentModel(contentType).exists({ _id: content, ...availableFilter(contentType) }))) return res.status(404).json({ error: 'Contenido no encontrado.' });
  const d = await Favorite.findOneAndUpdate({ user: req.auth.sub, contentType, content }, { $setOnInsert: { user: req.auth.sub, contentType, content } }, { new: true, upsert: true });
  res.status(201).json({ data: d });
}));
router.delete('/favorites/:id', authenticate, asyncRoute(async (req, res) => {
  const d = await Favorite.findOneAndDelete({ _id: req.params.id, user: req.auth.sub });
  if (!d) return res.status(404).json({ error: 'Favorito no encontrado.' });
  res.json({ message: 'Favorito eliminado.' });
}));
router.get('/history', authenticate, asyncRoute(async (req, res) => {
  res.json({ data: await History.find({ user: req.auth.sub }).sort({ watchedAt: -1 }).limit(100).lean() });
}));
router.post('/history', authenticate, asyncRoute(async (req, res) => {
  const { contentType, content } = req.body;
  if (!['movie', 'series', 'episode'].includes(contentType) || !validId(content)) return res.status(400).json({ error: 'Registro de reproducción inválido.' });
  if (!(await contentModel(contentType).exists({ _id: content, ...availableFilter(contentType) }))) return res.status(404).json({ error: 'Contenido no encontrado.' });
  res.status(201).json({ data: await History.create({ user: req.auth.sub, contentType, content }) });
}));

module.exports = router;
