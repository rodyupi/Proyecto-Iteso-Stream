const express = require('express');
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const repository = require('../repositories/movieRepository');
const router = express.Router();
const { authenticate, requireAdmin } = require('./auth');
const { mongoose, Movie, Trailer, Category } = require('../models');
const uploadDir = path.join(__dirname, '..', 'uploads');
const storage = multer.diskStorage({ destination: uploadDir, filename: (_req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  cb(null, `${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`);
}});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (_req, file, cb) => {
  cb(null, /^image\/(jpeg|png|webp|gif)$/.test(file.mimetype));
}});
async function validImageFile(file){const b=await fs.readFile(file.path);return (b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)||(b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))||b.subarray(0,3).toString()==='GIF'||(b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP');}
function validHttpUrl(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol);}catch{return false;}}
function validYouTubeUrl(value) {
  try { const url = new URL(value); return ['youtube.com','www.youtube.com','youtu.be','m.youtube.com'].includes(url.hostname) && (url.hostname === 'youtu.be' ? url.pathname.length > 1 : url.searchParams.has('v') || url.pathname.startsWith('/embed/')); }
  catch { return false; }
}
router.get('/', async (req, res, next) => { try { if(req.query.includeInactive==='1'){await new Promise((resolve,reject)=>authenticate(req,res,e=>e?reject(e):requireAdmin(req,res,resolve)));} res.json({ data: await repository.findAll(req.query) }); } catch (e) { next(e); } });
router.get('/:id', async (req, res, next) => { try { const movie = await repository.findById(req.params.id); if (!movie) return res.status(404).json({ error: 'Película no encontrada.' }); res.json({ data: movie }); } catch (e) { next(e); } });
router.post('/', authenticate, requireAdmin, upload.single('thumbnailFile'), async (req, res, next) => {
  try {
    const { title, description, trailerUrl, releaseYear, rating, duration, genre, thumbnailUrl, director, backgroundImage } = req.body;
    let categoryIds=[];try{categoryIds=Array.isArray(req.body.categoryIds)?req.body.categoryIds:JSON.parse(req.body.categoryIds||'[]');}catch{categoryIds=[];}
    if(req.file&&!(await validImageFile(req.file))){await fs.unlink(req.file.path).catch(()=>{});return res.status(400).json({error:'El archivo no contiene una imagen válida.'});}
    const thumbnail = req.file ? `/uploads/${req.file.filename}` : (thumbnailUrl || '').trim();
    const errors = [];
    if (!title?.trim()) errors.push('El nombre de la película es obligatorio.');
    if (!description?.trim()) errors.push('La descripción es obligatoria.');
    if (!thumbnail) errors.push('Debes proporcionar un thumbnail mediante URL o archivo.');
    if (!req.file && thumbnail && !validHttpUrl(thumbnail)) errors.push('La URL de portada debe utilizar HTTP o HTTPS.');
    if (backgroundImage && !validHttpUrl(backgroundImage)) errors.push('La URL de fondo debe utilizar HTTP o HTTPS.');
    if (!validYouTubeUrl(trailerUrl || '')) errors.push('El enlace debe ser una URL válida de YouTube.');
    if (!Number.isInteger(Number(releaseYear)) || Number(releaseYear) < 1888 || Number(releaseYear) > 2100) errors.push('El año de estreno no es válido.');
    if (!['A','B','B15','C'].includes(rating)) errors.push('Selecciona una clasificación válida.');
    if (!Number.isInteger(Number(duration)) || Number(duration) < 1) errors.push('La duración debe ser mayor a cero minutos.');
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });
    const movie = { _id: crypto.randomUUID(), title: title.trim(), description: description.trim(), thumbnail, imagen_portada:thumbnail, backgroundImage:(backgroundImage||'').trim(), imagen_fondo:(backgroundImage||'').trim(), trailerUrl: trailerUrl.trim(), releaseYear: Number(releaseYear), rating, clasificacion_edad:rating, duration: Number(duration), genre: (genre || 'General').trim(), director:(director||'').trim(), categoryIds:Array.isArray(categoryIds)?categoryIds:[], status: 'active', activo:true, createdAt: new Date().toISOString() };
    if(process.env.MONGODB_URI){const cats=await Category.find({_id:{$in:movie.categoryIds}}).select('_id');movie.categoryIds=cats.map(c=>c._id);const created=await Movie.create({...movie,_id:undefined});const trailer=await Trailer.create({url_trailer:trailerUrl.trim(),plataforma:'YouTube',activo:true,contenidoTipo:'movie',contenido:created._id});created.trailer=trailer._id;await created.save();return res.status(201).json({data:created.toObject()});}
    res.status(201).json({ data: await repository.create(movie) });
  } catch (e) { next(e); }
});
router.patch('/:id', authenticate, requireAdmin, async (req,res,next)=>{ try { if(req.body.trailerUrl&&!validYouTubeUrl(req.body.trailerUrl))return res.status(400).json({error:'El enlace debe ser una URL válida de YouTube.'});if(req.body.thumbnail&&!validHttpUrl(req.body.thumbnail))return res.status(400).json({error:'La URL de portada debe utilizar HTTP o HTTPS.'});if(req.body.backgroundImage&&!validHttpUrl(req.body.backgroundImage))return res.status(400).json({error:'La URL de fondo debe utilizar HTTP o HTTPS.'}); const allowed=['title','description','releaseYear','rating','duration','genre','thumbnail','trailerUrl','director','backgroundImage','categoryIds','activo','status']; const changes={}; for(const k of allowed) if(req.body[k]!==undefined) changes[k]=req.body[k]; if(changes.thumbnail)changes.imagen_portada=changes.thumbnail;if(changes.backgroundImage)changes.imagen_fondo=changes.backgroundImage;if(changes.rating)changes.clasificacion_edad=changes.rating;if(changes.status==='inactive')changes.activo=false;if(changes.status==='active')changes.activo=true; const updated=await repository.update(req.params.id,changes); if(updated&&changes.trailerUrl&&updated.trailer&&process.env.MONGODB_URI)await Trailer.findByIdAndUpdate(updated.trailer,{$set:{url_trailer:changes.trailerUrl}}); if(!updated)return res.status(404).json({error:'Película no encontrada.'}); res.json({data:updated}); } catch(e){next(e);} });
router.patch('/:id/status', authenticate, requireAdmin, async (req,res,next)=>{ try { const active=!!req.body.activo; const updated=await repository.update(req.params.id,{status:active?'active':'inactive',activo:active}); if(!updated)return res.status(404).json({error:'Película no encontrada.'}); res.json({data:updated}); }catch(e){next(e);} });
router.delete('/:id', authenticate, requireAdmin, async (req, res, next) => { try { if(process.env.MONGODB_URI){const current=await Movie.findById(req.params.id);if(!current)return res.status(404).json({error:'Película no encontrada.'});if(current.trailer)await Trailer.findByIdAndDelete(current.trailer);await Movie.findByIdAndDelete(req.params.id);res.json({message:'Película eliminada.'});return;}const deleted = await repository.delete(req.params.id); if (!deleted) return res.status(404).json({ error: 'Película no encontrada.' }); res.json({ message: 'Película eliminada.' }); } catch (e) { next(e); } });
module.exports = router;
