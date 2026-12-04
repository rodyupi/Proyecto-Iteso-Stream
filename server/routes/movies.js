// Películas: catálogo público y CRUD exclusivo de administradores.
const express = require('express');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const repository = require('../repositories/movieRepository');
const { authenticate, requireAdmin, adminWhenIncludingInactive } = require('./auth');
const { Movie, Trailer, Category } = require('../models');
const router = express.Router();

// ---------- Carga opcional de portada como archivo ----------
// Nota: en Render el disco es temporal; los archivos subidos se pierden al reiniciar. Se recomienda usar URL.
const uploadDir = path.join(__dirname, '..', 'uploads');
const storage = multer.diskStorage({
  destination: uploadDir,
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(5).toString('hex')}${path.extname(file.originalname).toLowerCase()}`)
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype))
});

// Comprueba la firma real del archivo (no solo la extensión).
async function validImageFile(file) {
  const b = await fs.readFile(file.path);
  return (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ||
    b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    b.subarray(0, 3).toString() === 'GIF' ||
    (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP');
}
function validHttpUrl(value) {
  try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}
function validYouTubeUrl(value) {
  try {
    const url = new URL(value);
    if (!['youtube.com', 'www.youtube.com', 'youtu.be', 'm.youtube.com'].includes(url.hostname)) return false;
    return url.hostname === 'youtu.be' ? url.pathname.length > 1 : url.searchParams.has('v') || url.pathname.startsWith('/embed/');
  } catch { return false; }
}
const RATINGS = ['A', 'B', 'B15', 'C'];
const toBoolean = value => (value === true || value === 'true') ? true : (value === false || value === 'false') ? false : undefined;

// ---------- Consulta ----------
// GET /api/v1/movies?search=&categoryId=&sortBy=&order=&page=&limit=
router.get('/', adminWhenIncludingInactive, async (req, res, next) => {
  try { res.json({ data: await repository.findAll(req.query) }); } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const movie = await repository.findById(req.params.id);
    if (!movie) return res.status(404).json({ error: 'Película no encontrada.' });
    res.json({ data: movie });
  } catch (e) { next(e); }
});

// ---------- Alta ----------
router.post('/', authenticate, requireAdmin, upload.single('thumbnailFile'), async (req, res, next) => {
  try {
    const { title, description, trailerUrl, releaseYear, rating, duration, genre, thumbnailUrl, director, backgroundImage } = req.body;
    let categoryIds = [];
    try { categoryIds = Array.isArray(req.body.categoryIds) ? req.body.categoryIds : JSON.parse(req.body.categoryIds || '[]'); } catch { categoryIds = []; }
    if (req.file && !(await validImageFile(req.file))) {
      await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ error: 'El archivo no contiene una imagen válida.' });
    }
    const thumbnail = req.file ? `/uploads/${req.file.filename}` : (thumbnailUrl || '').trim();

    const errors = [];
    if (!title?.trim()) errors.push('El nombre de la película es obligatorio.');
    if (!description?.trim()) errors.push('La descripción es obligatoria.');
    if (!thumbnail) errors.push('Debes proporcionar una portada mediante URL o archivo.');
    if (!req.file && thumbnail && !validHttpUrl(thumbnail)) errors.push('La URL de portada debe utilizar HTTP o HTTPS.');
    if (backgroundImage && !validHttpUrl(backgroundImage)) errors.push('La URL de fondo debe utilizar HTTP o HTTPS.');
    if (!validYouTubeUrl(trailerUrl || '')) errors.push('El enlace del tráiler debe ser una URL válida de YouTube.');
    if (!Number.isInteger(Number(releaseYear)) || Number(releaseYear) < 1888 || Number(releaseYear) > 2100) errors.push('El año de estreno no es válido.');
    if (!RATINGS.includes(rating)) errors.push('Selecciona una clasificación válida.');
    if (!Number.isInteger(Number(duration)) || Number(duration) < 1) errors.push('La duración debe ser mayor a cero minutos.');
    if (errors.length) {
      if (req.file) await fs.unlink(req.file.path).catch(() => {});
      return res.status(400).json({ error: errors.join(' ') });
    }

    const movie = {
      _id: crypto.randomUUID(), title: title.trim(), description: description.trim(),
      thumbnail, imagen_portada: thumbnail,
      backgroundImage: (backgroundImage || '').trim(), imagen_fondo: (backgroundImage || '').trim(),
      trailerUrl: trailerUrl.trim(), releaseYear: Number(releaseYear), rating, clasificacion_edad: rating,
      duration: Number(duration), genre: (genre || 'General').trim(), director: (director || '').trim(),
      categoryIds: Array.isArray(categoryIds) ? categoryIds : [], status: 'active', activo: true,
      createdAt: new Date().toISOString()
    };

    if (process.env.MONGODB_URI) {
      // Solo se guardan categorías que existen y el tráiler se registra en su propia colección.
      const cats = await Category.find({ _id: { $in: movie.categoryIds.filter(id => /^[a-f\d]{24}$/i.test(id)) } }).select('_id');
      movie.categoryIds = cats.map(c => c._id);
      const created = await Movie.create({ ...movie, _id: undefined });
      const trailer = await Trailer.create({ url_trailer: movie.trailerUrl, plataforma: 'YouTube', activo: true, contenidoTipo: 'movie', contenido: created._id });
      created.trailer = trailer._id;
      await created.save();
      return res.status(201).json({ data: created.toObject() });
    }
    res.status(201).json({ data: await repository.create(movie) });
  } catch (e) { next(e); }
});

// ---------- Edición ----------
router.patch('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const body = req.body || {};
    if (body.trailerUrl && !validYouTubeUrl(body.trailerUrl)) return res.status(400).json({ error: 'El enlace del tráiler debe ser una URL válida de YouTube.' });
    if (body.thumbnail && !validHttpUrl(body.thumbnail)) return res.status(400).json({ error: 'La URL de portada debe utilizar HTTP o HTTPS.' });
    if (body.backgroundImage && !validHttpUrl(body.backgroundImage)) return res.status(400).json({ error: 'La URL de fondo debe utilizar HTTP o HTTPS.' });
    if (body.rating !== undefined && !RATINGS.includes(body.rating)) return res.status(400).json({ error: 'Selecciona una clasificación válida.' });

    const allowed = ['title', 'description', 'releaseYear', 'rating', 'duration', 'genre', 'thumbnail', 'trailerUrl', 'director', 'backgroundImage', 'categoryIds'];
    const changes = {};
    const notEmpty = ['title', 'description', 'thumbnail', 'trailerUrl'];
    for (const k of allowed) {
      if (body[k] === undefined) continue;
      if (notEmpty.includes(k) && !String(body[k]).trim()) continue; // un campo obligatorio vacío no borra el valor actual
      changes[k] = typeof body[k] === 'string' ? body[k].trim() : body[k];
    }
    // Se mantienen sincronizados los campos en español que usa el modelo del documento de back-end.
    if (changes.thumbnail) changes.imagen_portada = changes.thumbnail;
    if (changes.backgroundImage !== undefined) changes.imagen_fondo = changes.backgroundImage;
    if (changes.rating) changes.clasificacion_edad = changes.rating;
    if (!Object.keys(changes).length) return res.status(400).json({ error: 'No hay cambios que guardar.' });

    const updated = await repository.update(req.params.id, changes);
    if (!updated) return res.status(404).json({ error: 'Película no encontrada.' });

    if (process.env.MONGODB_URI && changes.trailerUrl) {
      if (updated.trailer) {
        await Trailer.findByIdAndUpdate(updated.trailer, { $set: { url_trailer: changes.trailerUrl } });
      } else {
        const trailer = await Trailer.create({ url_trailer: changes.trailerUrl, plataforma: 'YouTube', activo: true, contenidoTipo: 'movie', contenido: updated._id });
        await Movie.findByIdAndUpdate(updated._id, { $set: { trailer: trailer._id } });
        updated.trailer = trailer._id;
      }
    }
    res.json({ data: updated });
  } catch (e) { next(e); }
});

// Activar / desactivar (baja lógica): body { "activo": true | false }
router.patch('/:id/status', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const active = toBoolean(req.body?.activo);
    if (active === undefined) return res.status(400).json({ error: 'Envía activo: true o false.' });
    const updated = await repository.update(req.params.id, { status: active ? 'active' : 'inactive', activo: active });
    if (!updated) return res.status(404).json({ error: 'Película no encontrada.' });
    res.json({ message: active ? 'Película activada.' : 'Película desactivada.', data: updated });
  } catch (e) { next(e); }
});

// ---------- Eliminación definitiva (también elimina su tráiler y los favoritos asociados) ----------
router.delete('/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    let trailerId = null;
    if (process.env.MONGODB_URI && /^[a-f\d]{24}$/i.test(req.params.id)) trailerId = (await Movie.findById(req.params.id).select('trailer').lean())?.trailer;
    const deleted = await repository.delete(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Película no encontrada.' });
    if (trailerId) await Trailer.findByIdAndDelete(trailerId);
    res.json({ message: 'Película eliminada.' });
  } catch (e) { next(e); }
});

module.exports = router;
