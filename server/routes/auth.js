// Autenticación (registro, login, sesión) y administración de cuentas.
// Las rutas documentadas de usuarios viven en /api/v1/users (ver routes/users.js);
// las rutas /api/v1/auth/users* se conservan como alias por compatibilidad.
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const users = require('../repositories/userRepository');
const router = express.Router();
const SECRET = process.env.JWT_SECRET || 'DEV_ONLY_change_this_secret_before_deployment_itesostream';
const ROLES = ['usuario', 'administrador'];
const safeUser = ({ passwordHash, ...user }) => user;
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const toBoolean = value => (value === true || value === 'true') ? true : (value === false || value === 'false') ? false : undefined;

// ---------- Middlewares ----------
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Debes iniciar sesión.' });
  let current;
  try {
    const claims = jwt.verify(token, SECRET);
    current = await users.findById(claims.sub);
  } catch (e) {
    if (e.name === 'JsonWebTokenError' || e.name === 'TokenExpiredError') return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    return next(e);
  }
  if (!current || !current.activo) return res.status(401).json({ error: 'La cuenta no está disponible.' });
  req.auth = { sub: current.id, role: current.tipo_usuario };
  next();
}

function requireAdmin(req, res, next) {
  if (req.auth?.role !== 'administrador') return res.status(403).json({ error: 'Se requiere el rol administrador.' });
  next();
}

// Listados públicos: solo un administrador puede pedir también el contenido inactivo (?includeInactive=1).
function adminWhenIncludingInactive(req, res, next) {
  if (req.query.includeInactive !== '1') return next();
  authenticate(req, res, err => (err ? next(err) : requireAdmin(req, res, next)));
}

// ---------- Cuenta propia ----------
async function register(req, res, next) {
  try {
    const { nombre, apellido, username, email, password } = req.body || {};
    if (![nombre, apellido, username, email, password].every(v => typeof v === 'string' && v.trim())) return res.status(400).json({ error: 'Completa nombre, apellido, username, correo y contraseña.' });
    if (!validEmail(email.trim())) return res.status(400).json({ error: 'El correo no tiene un formato válido.' });
    if (password.length < 8) return res.status(400).json({ error: 'La contraseña debe tener al menos 8 caracteres.' });
    if (!/^[a-zA-Z0-9_.-]{3,24}$/.test(username.trim())) return res.status(400).json({ error: 'El username debe tener 3–24 caracteres (letras, números, punto, guion o guion bajo).' });
    if (await users.findByLogin(username.trim())) return res.status(409).json({ error: 'Ese username ya está registrado.' });
    if (await users.findByEmail(email.trim())) return res.status(409).json({ error: 'Ese correo ya está registrado.' });
    const user = {
      id: crypto.randomUUID(), nombre: nombre.trim(), apellido: apellido.trim(), username: username.trim(),
      email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 12),
      tipo_usuario: 'usuario', fecha_registro: new Date().toISOString(), activo: true
    };
    const created = await users.create(user);
    res.status(201).json({ message: 'Cuenta creada correctamente.', user: safeUser(created) });
  } catch (e) { next(e); }
}

async function login(req, res, next) {
  try {
    const { identifier, password } = req.body || {};
    if (!identifier || !password) return res.status(400).json({ error: 'Ingresa tu usuario o correo y contraseña.' });
    const user = await users.findByLogin(identifier);
    if (!user || !user.activo || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: 'Credenciales incorrectas o cuenta desactivada.' });
    const token = jwt.sign({ sub: user.id, role: user.tipo_usuario }, SECRET, { expiresIn: '8h' });
    res.json({ message: 'Inicio de sesión correcto.', token, user: safeUser(user) });
  } catch (e) { next(e); }
}

// El token es stateless: cerrar sesión consiste en descartarlo en el cliente.
function logout(_req, res) {
  res.json({ message: 'Sesión cerrada. El cliente debe eliminar el token.' });
}

async function getMe(req, res, next) {
  try {
    const user = await users.findById(req.auth.sub);
    if (!user || !user.activo) return res.status(401).json({ error: 'La cuenta no está disponible.' });
    res.json({ user: safeUser(user) });
  } catch (e) { next(e); }
}

async function updateMe(req, res, next) {
  try {
    const { nombre, apellido, email } = req.body || {};
    const changes = {};
    if (nombre !== undefined) { if (typeof nombre !== 'string' || !nombre.trim()) return res.status(400).json({ error: 'Nombre inválido.' }); changes.nombre = nombre.trim(); }
    if (apellido !== undefined) { if (typeof apellido !== 'string' || !apellido.trim()) return res.status(400).json({ error: 'Apellido inválido.' }); changes.apellido = apellido.trim(); }
    if (email !== undefined) {
      if (typeof email !== 'string' || !validEmail(email.trim())) return res.status(400).json({ error: 'Correo inválido.' });
      const duplicate = await users.findByEmail(email.trim());
      if (duplicate && duplicate.id !== req.auth.sub) return res.status(409).json({ error: 'Ese correo ya está en uso.' });
      changes.email = email.trim().toLowerCase();
    }
    const user = await users.update(req.auth.sub, changes);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ message: 'Perfil actualizado.', user: safeUser(user) });
  } catch (e) { next(e); }
}

async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    const user = await users.findById(req.auth.sub);
    if (!user || !(await bcrypt.compare(currentPassword || '', user.passwordHash))) return res.status(400).json({ error: 'La contraseña actual es incorrecta.' });
    if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ error: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    await users.update(user.id, { passwordHash: await bcrypt.hash(newPassword, 12) });
    res.json({ message: 'Contraseña actualizada.' });
  } catch (e) { next(e); }
}

// ---------- Administración de usuarios (requieren rol administrador) ----------
async function listUsers(_req, res, next) {
  try { res.json({ users: (await users.findAll()).map(safeUser) }); } catch (e) { next(e); }
}

async function getUser(req, res, next) {
  try {
    const user = await users.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ user: safeUser(user) });
  } catch (e) { next(e); }
}

// Aplica únicamente los campos permitidos para cada endpoint.
function adminUpdate(allowed) {
  return async (req, res, next) => {
    try {
      const body = req.body || {};
      const changes = {};
      if (allowed.includes('activo') && body.activo !== undefined) {
        const activo = toBoolean(body.activo);
        if (activo === undefined) return res.status(400).json({ error: 'activo debe ser booleano.' });
        changes.activo = activo;
      }
      if (allowed.includes('tipo_usuario') && body.tipo_usuario !== undefined) {
        if (!ROLES.includes(body.tipo_usuario)) return res.status(400).json({ error: 'Rol inválido.' });
        changes.tipo_usuario = body.tipo_usuario;
      }
      for (const field of ['nombre', 'apellido']) {
        if (allowed.includes(field) && body[field] !== undefined) {
          if (typeof body[field] !== 'string' || !body[field].trim()) return res.status(400).json({ error: `${field} inválido.` });
          changes[field] = body[field].trim();
        }
      }
      if (!Object.keys(changes).length) return res.status(400).json({ error: `Indica al menos uno de estos campos: ${allowed.join(', ')}.` });
      if (req.params.id === req.auth.sub && (changes.activo === false || changes.tipo_usuario === 'usuario')) return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta ni quitarte el rol administrador.' });
      const user = await users.update(req.params.id, changes);
      if (!user) return res.status(404).json({ error: 'Usuario no encontrado.' });
      res.json({ message: 'Usuario actualizado.', user: safeUser(user) });
    } catch (e) { next(e); }
  };
}
const updateUser = adminUpdate(['nombre', 'apellido', 'activo', 'tipo_usuario']);
const setUserStatus = adminUpdate(['activo']);
const setUserRole = adminUpdate(['tipo_usuario']);

async function deleteUser(req, res, next) {
  try {
    if (req.params.id === req.auth.sub) return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta.' });
    if (!(await users.remove(req.params.id))) return res.status(404).json({ error: 'Usuario no encontrado.' });
    res.json({ message: 'Usuario eliminado.' });
  } catch (e) { next(e); }
}

// ---------- Rutas /api/v1/auth ----------
router.post('/register', register);
router.post('/login', login);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, getMe);
// Alias por compatibilidad (las rutas documentadas están en /api/v1/users).
router.patch('/me', authenticate, updateMe);
router.patch('/me/password', authenticate, changePassword);
router.get('/users', authenticate, requireAdmin, listUsers);
router.get('/users/:id', authenticate, requireAdmin, getUser);
router.patch('/users/:id', authenticate, requireAdmin, updateUser);
router.delete('/users/:id', authenticate, requireAdmin, deleteUser);

router.authenticate = authenticate;
router.requireAdmin = requireAdmin;
router.adminWhenIncludingInactive = adminWhenIncludingInactive;
router.handlers = { getMe, updateMe, changePassword, listUsers, getUser, updateUser, setUserStatus, setUserRole, deleteUser };
module.exports = router;
