// Persistencia de películas: MongoDB cuando MONGODB_URI está configurada; JSON local solo para desarrollo.
const fs = require('fs/promises');
const path = require('path');
const { mongoose, Movie, Favorite } = require('../models');
const filePath = path.join(__dirname, '..', 'data', 'movies.json');
const mongo = () => !!process.env.MONGODB_URI;
const validId = id => mongoose.Types.ObjectId.isValid(String(id));
const escapeRegex = value => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTABLE = ['title', 'releaseYear', 'duration', 'createdAt'];

async function readAll() {
  try { return JSON.parse(await fs.readFile(filePath, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
async function writeAll(data) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), 'utf8');
}

module.exports = {
  // Filtros soportados: search (o q), categoryId, sortBy, order, page, limit, includeInactive.
  async findAll(filters = {}) {
    const search = filters.search || filters.q;
    if (mongo()) {
      const q = filters.includeInactive === '1' ? {} : { status: { $ne: 'inactive' }, activo: { $ne: false } };
      if (search) q.title = { $regex: escapeRegex(search), $options: 'i' };
      if (filters.categoryId) {
        if (!validId(filters.categoryId)) return [];
        q.categoryIds = filters.categoryId;
      }
      let query = Movie.find(q);
      if (SORTABLE.includes(filters.sortBy)) query = query.sort({ [filters.sortBy]: filters.order === 'desc' ? -1 : 1 });
      const page = Math.max(1, Number(filters.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(filters.limit) || 50));
      return query.skip((page - 1) * limit).limit(limit).lean();
    }
    let a = await readAll();
    if (filters.includeInactive !== '1') a = a.filter(m => m.status !== 'inactive' && m.activo !== false);
    if (search) a = a.filter(m => m.title.toLowerCase().includes(String(search).toLowerCase()));
    if (filters.categoryId) a = a.filter(m => (m.categoryIds || []).includes(filters.categoryId));
    return a;
  },
  async findById(id) {
    if (!mongo()) return (await readAll()).find(m => m._id === id && m.status !== 'inactive' && m.activo !== false) || null;
    if (!validId(id)) return null;
    return Movie.findOne({ _id: id, status: { $ne: 'inactive' }, activo: { $ne: false } }).populate('categoryIds', 'nombre').populate('trailer').lean();
  },
  async create(movie) {
    if (mongo()) { const { _id, ...data } = movie; return (await Movie.create(data)).toObject(); }
    const a = await readAll(); a.unshift(movie); await writeAll(a); return movie;
  },
  async update(id, changes) {
    if (mongo()) {
      if (!validId(id)) return null;
      return Movie.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean();
    }
    const a = await readAll(), i = a.findIndex(m => m._id === id);
    if (i < 0) return null;
    a[i] = { ...a[i], ...changes }; await writeAll(a); return a[i];
  },
  async delete(id) {
    if (mongo()) {
      if (!validId(id)) return false;
      const deleted = await Movie.findByIdAndDelete(id);
      if (deleted) await Favorite.deleteMany({ contentType: 'movie', content: id });
      return !!deleted;
    }
    const a = await readAll(), n = a.filter(m => m._id !== id);
    if (n.length === a.length) return false;
    await writeAll(n); return true;
  }
};
