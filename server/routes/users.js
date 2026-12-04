// Rutas de usuarios según el diseño de la API (/api/v1/users).
const express = require('express');
const { authenticate, requireAdmin, handlers: h } = require('./auth');
const router = express.Router();

// Perfil propio (cualquier usuario autenticado). Van antes de /:id para que "me" no se tome como id.
router.get('/me', authenticate, h.getMe);
router.patch('/me', authenticate, h.updateMe);
router.patch('/me/password', authenticate, h.changePassword);

// Administración (solo administrador).
router.get('/', authenticate, requireAdmin, h.listUsers);
router.get('/:id', authenticate, requireAdmin, h.getUser);
router.patch('/:id', authenticate, requireAdmin, h.updateUser);
router.patch('/:id/status', authenticate, requireAdmin, h.setUserStatus);
router.patch('/:id/role', authenticate, requireAdmin, h.setUserRole);
router.delete('/:id', authenticate, requireAdmin, h.deleteUser);

module.exports = router;
