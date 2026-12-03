const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const users = require('../repositories/userRepository');
const router = express.Router();
const SECRET = process.env.JWT_SECRET || 'DEV_ONLY_change_this_secret_before_deployment_itesostream';
const safeUser = ({ passwordHash, ...user }) => user;
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Debes iniciar sesión.' });
  try {
    const claims = jwt.verify(token, SECRET);
    const current = await users.findById(claims.sub);
    if (!current || !current.activo) return res.status(401).json({ error: 'La cuenta no está disponible.' });
    req.auth = { sub: current.id, role: current.tipo_usuario };
    next();
  } catch (e) {
    if (e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError') return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    next(e);
  }
}
function requireAdmin(req, res, next) {
  if (req.auth.role !== 'administrador') return res.status(403).json({ error: 'Se requiere el rol administrador.' });
  next();
}
router.post('/register', async (req, res, next) => {
  try {
    const { nombre, apellido, username, email, password } = req.body || {};
    if (![nombre, apellido, username, email, password].every(v => typeof v === 'string' && v.trim())) return res.status(400).json({ error: 'Completa nombre, apellido, username, correo y contraseña.' });
    if (!validEmail(email.trim())) return res.status(400).json({ error: 'El correo no tiene un formato válido.' });
    if (password.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username.trim())) return res.status(400).json({ error: 'El username debe tener 3–24 caracteres (letras, números, punto, guion o guion bajo).' });
    const existing = await users.findAll();
    if (existing.some(u => u.username.toLowerCase() === username.trim().toLowerCase())) return res.status(409).json({ error: 'Ese username ya está registrado.' });
    if (existing.some(u => u.email.toLowerCase() === email.trim().toLowerCase())) return res.status(409).json({ error: 'Ese correo ya está registrado.' });
    const user = { id: crypto.randomUUID(), nombre: nombre.trim(), apellido: apellido.trim(), username: username.trim(), email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 12), tipo_usuario: 'usuario', fecha_registro: new Date().toISOString(), activo: true };
    await users.create(user);
    res.status(201).json({ message: 'Cuenta creada correctamente.', user: safeUser(user) });
  } catch (e) { next(e); }
});
router.post('/login', async (req, res, next) => {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) return res.status(400).json({ error: 'Ingresa tu usuario o correo y contraseña.' });
    const user = await users.findByLogin(identifier);
    if (!user || !user.activo || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Credenciales incorrectas o cuenta desactivada.' });
    const role = user.tipo_usuario;
    const token = jwt.sign({ sub: user.id, role }, SECRET, { expiresIn: '8h' });
    res.json({ message: 'Inicio de sesión correcto.', token, user: safeUser(user) });
  } catch (e) { next(e); }
});
router.post('/logout', authenticate, (_req, res) => res.json({ message: 'Cierra la sesión eliminando el token del cliente.' }));
router.get('/me', authenticate, async (req, res, next) => {
  try { const user = await users.findById(req.auth.sub); if (!user || !user.activo) return res.status(401).json({ error: 'La cuenta no está disponible.' }); res.json({ user: safeUser(user) }); }
  catch (e) { next(e); }
});
router.patch('/me', authenticate, async (req, res, next) => {
  try {
    const { nombre, apellido, email } = req.body || {};
    const changes = {};
    if (nombre !== undefined) { if (typeof nombre !== 'string' || !nombre.trim()) return res.status(400).json({ error: 'Nombre inválido.' }); changes.nombre = nombre.trim(); }
    if (apellido !== undefined) { if (typeof apellido !== 'string' || !apellido.trim()) return res.status(400).json({ error: 'Apellido inválido.' }); changes.apellido = apellido.trim(); }
    if (email !== undefined) {
      if (!validEmail(email)) return res.status(400).json({ error: 'Correo inválido.' });
      const duplicate = await users.findByEmail(email); if (duplicate && duplicate.id !== req.auth.sub) return res.status(409).json({ error: 'Ese correo ya está en uso.' });
      changes.email = email.trim().toLowerCase();
    }
    const user = await users.update(req.auth.sub, changes); if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ message: 'Perfil actualizado.', user: safeUser(user) });
  } catch (e) { next(e); }
});
router.patch('/me/password', authenticate, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const user = await users.findById(req.auth.sub);
    if (!user || !(await bcrypt.compare(currentPassword || '', user.passwordHash))) return res.status(400).json({ error: 'La contraseña actual es incorrecta.' });
    if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    await users.update(user.id, { passwordHash: await bcrypt.hash(newPassword, 12) });
    res.json({ message: 'Contraseña actualizada. Vuelve a iniciar sesión en tus otros dispositivos.' });
  } catch (e) { next(e); }
});
// Administración de cuentas: todas estas rutas requieren Bearer token + rol administrador.
router.get('/users', authenticate, requireAdmin, async (_req, res, next) => {
  try { res.json({ users: (await users.findAll()).map(safeUser) }); } catch (e) { next(e); }
});
router.get('/users/:id', authenticate, requireAdmin, async (req, res, next) => {
  try { const user = await users.findById(req.params.id); if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' }); res.json({ user: safeUser(user) }); }
  catch (e) { next(e); }
});
router.patch('/users/:id', authenticate, requireAdmin, async (req, res, next) => {
  try {
    const { activo, tipo_usuario, nombre, apellido } = req.body || {};
    const changes = {};
    if (activo !== undefined) { if (typeof activo !== 'boolean') return res.status(400).json({ error: 'activo debe ser booleano.' }); changes.activo = activo; }
    if (tipo_usuario !== undefined) { if (!['usuario', 'administrador'].includes(tipo_usuario)) return res.status(400).json({ error: 'Rol inválido.' }); changes.tipo_usuario = tipo_usuario; }
    if (nombre !== undefined) changes.nombre = String(nombre).trim();
    if (apellido !== undefined) changes.apellido = String(apellido).trim();
    if (req.params.id === req.auth.sub && (changes.activo === false || changes.tipo_usuario === 'usuario')) return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta ni quitarte el rol administrador.' });
    const user = await users.update(req.params.id, changes); if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ message: 'Usuario actualizado.', user: safeUser(user) });
  } catch (e) { next(e); }
});
router.delete('/users/:id', authenticate, requireAdmin, async (req, res, next) => {
  try { if (req.params.id === req.auth.sub) return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta.' }); if (!(await users.remove(req.params.id))) return res.status(404).json({ error: 'Usuario no encontrado.' }); res.json({ message: 'Usuario eliminado.' }); }
  catch (e) { next(e); }
});
router.authenticate = authenticate;
router.requireAdmin = requireAdmin;
module.exports = router;
