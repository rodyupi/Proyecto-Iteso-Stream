// Persistencia de usuarios: MongoDB cuando MONGODB_URI está configurada; JSON local solo para desarrollo.
const fs = require('fs/promises');
const path = require('path');
const { mongoose, User, Favorite, History } = require('../models');
const FILE = path.join(__dirname, '..', 'data', 'users.json');
const mongo = () => !!process.env.MONGODB_URI;
const validId = id => mongoose.Types.ObjectId.isValid(String(id));
const withId = d => (d ? { ...d, id: String(d._id) } : null);

async function read() {
  try { return JSON.parse(await fs.readFile(FILE, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return []; throw e; }
}
let queue = Promise.resolve();
async function write(data) {
  queue = queue.then(async () => {
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    const tmp = FILE + '.tmp';
    await fs.writeFile(tmp, JSON.stringify(data, null, 2));
    await fs.rename(tmp, FILE);
  });
  return queue;
}

module.exports = {
  async findAll() {
    if (!mongo()) return read();
    return (await User.find().sort({ createdAt: -1 }).lean()).map(withId);
  },
  async findById(id) {
    if (!mongo()) return (await read()).find(u => u.id === id) || null;
    if (!validId(id)) return null;
    return withId(await User.findById(id).select('+passwordHash').lean());
  },
  async findByLogin(value) {
    const q = String(value).trim().toLowerCase();
    if (!mongo()) return (await read()).find(u => u.username.toLowerCase() === q || u.email.toLowerCase() === q) || null;
    return withId(await User.findOne({ $or: [{ username: q }, { email: q }] }).select('+passwordHash').lean());
  },
  async findByEmail(email) {
    const q = String(email).trim().toLowerCase();
    if (!mongo()) return (await read()).find(u => u.email.toLowerCase() === q) || null;
    return withId(await User.findOne({ email: q }).lean());
  },
  async create(user) {
    if (mongo()) {
      const { id, ...data } = user;
      const d = await User.create(data);
      return withId(d.toObject());
    }
    const a = await read(); a.push(user); await write(a); return user;
  },
  async update(id, changes) {
    if (mongo()) {
      if (!validId(id)) return null;
      return withId(await User.findByIdAndUpdate(id, { $set: changes }, { new: true, runValidators: true }).lean());
    }
    const a = await read(), i = a.findIndex(u => u.id === id);
    if (i < 0) return null;
    a[i] = { ...a[i], ...changes }; await write(a); return a[i];
  },
  // Al eliminar una cuenta también se borran sus favoritos e historial.
  async remove(id) {
    if (mongo()) {
      if (!validId(id)) return false;
      const deleted = await User.findByIdAndDelete(id);
      if (!deleted) return false;
      await Promise.all([Favorite.deleteMany({ user: id }), History.deleteMany({ user: id })]);
      return true;
    }
    const a = await read(), n = a.filter(u => u.id !== id);
    if (n.length === a.length) return false;
    await write(n); return true;
  }
};
