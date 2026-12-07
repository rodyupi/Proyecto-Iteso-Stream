require('dotenv').config();
const express = require('express');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const multer = require('multer');
const authRouter = require('./routes/auth');
const usersRouter = require('./routes/users');
const moviesRouter = require('./routes/movies');
const resourcesRouter = require('./routes/resources');
const { connectDatabase } = require('./db');

const app = express();
const root = path.join(__dirname, '..');

app.disable('x-powered-by');
// Render (y otros hostings) ponen un proxy delante: sin esto todos los usuarios comparten la misma IP en el rate limit.
if (process.env.TRUST_PROXY === '1' || process.env.RENDER === 'true') app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' }, contentSecurityPolicy: false }));
app.use(express.json({ limit: '1mb' }));
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

// Estado del servicio (también sirve como Health Check Path en Render).
app.get('/api/v1/health', (_req, res) => res.json({
  status: 'ok',
  persistence: process.env.MONGODB_URI ? 'mongodb' : 'json-local',
  environment: process.env.NODE_ENV || 'development'
}));

// API REST /api/v1
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', usersRouter);
app.use('/api/v1/movies', moviesRouter);
app.use('/api/v1', resourcesRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta de la API no encontrada.' }));

// Front-end estático e imágenes subidas. Solo se publican las carpetas del cliente:
// así no quedan expuestos server/, package.json ni los datos locales.
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
for (const folder of ['assets', 'pages', 'admin']) app.use(`/${folder}`, express.static(path.join(root, folder)));
app.get(['/', '/index.html'], (_req, res) => res.sendFile(path.join(root, 'index.html')));

// Cualquier otra dirección del sitio muestra la página de error 404.
app.use((_req, res) => res.status(404).sendFile(path.join(root, 'pages', 'error', '404.html')));

// Manejo centralizado de errores: siempre responde JSON.
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo de la petición no es JSON válido.' });
  if (error.name === 'ValidationError') return res.status(400).json({ error: 'Datos inválidos.', details: Object.values(error.errors).map(e => e.message) });
  if (error.name === 'CastError') return res.status(400).json({ error: `Valor inválido para ${error.path}.` });
  if (error.code === 11000) return res.status(409).json({ error: 'Ya existe un registro con ese dato único.' });
  if (error instanceof multer.MulterError) return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'La imagen supera el límite de 5 MB.' : 'No se pudo procesar la imagen.' });
  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

const PORT = process.env.PORT || 3000;
connectDatabase()
  .then(() => app.listen(PORT, () => console.log(`ITESOSTREAM disponible en http://localhost:${PORT}`)))
  .catch(error => { console.error('No se pudo iniciar ITESOSTREAM:', error.message); process.exit(1); });
