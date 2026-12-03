const mongoose = require('mongoose');
const { Schema } = mongoose;
const opts = { timestamps: true, strict: true };
const userSchema = new Schema({
  nombre: { type: String, required: true, trim: true }, apellido: { type: String, required: true, trim: true },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  tipo_usuario: { type: String, enum: ['usuario','administrador'], default: 'usuario' },
  fecha_registro: { type: Date, default: Date.now }, activo: { type: Boolean, default: true }
}, opts);
const trailerSchema = new Schema({ url_trailer: {type:String,required:true,trim:true}, duracion:{type:Number,min:1}, plataforma:{type:String,default:'YouTube',trim:true}, activo:{type:Boolean,default:true}, contenidoTipo:{type:String,enum:['movie','series'],required:true}, contenido:{type:Schema.Types.ObjectId,required:true} }, opts);
trailerSchema.index({contenidoTipo:1,contenido:1},{unique:true});
const categorySchema = new Schema({ nombre:{type:String,required:true,unique:true,trim:true}, descripcion:String }, opts);
const movieSchema = new Schema({
  title:{type:String,required:true,trim:true}, description:{type:String,required:true}, releaseYear:{type:Number,min:1888,max:2100}, fecha_estreno:Date,
  duration:{type:Number,min:1}, rating:{type:String,enum:['A','B','B15','C']}, clasificacion_edad:{type:String,enum:['A','B','B15','C']}, director:String, genre:String, categoryIds:[{type:Schema.Types.ObjectId,ref:'Category'}],
  thumbnail:String, imagen_portada:String, backgroundImage:String, imagen_fondo:String, trailerUrl:String, trailer:{type:Schema.Types.ObjectId,ref:'Trailer'},
  status:{type:String,enum:['active','inactive'],default:'active'}, activo:{type:Boolean,default:true}
}, opts);
const seriesSchema = new Schema({
  titulo:{type:String,required:true,trim:true}, descripcion:String, fecha_estreno:Date, clasificacion_edad:{type:String,enum:['A','B','B15','C']},
  imagen_portada:String, imagen_fondo:String, trailer:{type:Schema.Types.ObjectId,ref:'Trailer'},
  categoryIds:[{type:Schema.Types.ObjectId,ref:'Category'}], activo:{type:Boolean,default:true}
}, opts);
const seasonSchema = new Schema({ serie:{type:Schema.Types.ObjectId,ref:'Series',required:true}, numero_temporada:{type:Number,required:true,min:1}, descripcion:String, fecha_estreno:Date }, opts);
const episodeSchema = new Schema({ temporada:{type:Schema.Types.ObjectId,ref:'Season',required:true}, numero_episodio:{type:Number,required:true,min:1}, titulo:{type:String,required:true,trim:true}, descripcion:String, duracion:{type:Number,min:1}, fecha_estreno:Date, url_video:{type:String,required:true,trim:true} }, opts);
episodeSchema.index({temporada:1,numero_episodio:1},{unique:true});
const historySchema = new Schema({ user:{type:Schema.Types.ObjectId,ref:'User',required:true}, contentType:{type:String,enum:['movie','series','episode'],required:true}, content:{type:Schema.Types.ObjectId,required:true}, watchedAt:{type:Date,default:Date.now} }, opts);
historySchema.index({user:1,watchedAt:-1});
const favoriteSchema = new Schema({ user:{type:Schema.Types.ObjectId,ref:'User',required:true}, contentType:{type:String,enum:['movie','series'],required:true}, content:{type:Schema.Types.ObjectId,required:true} }, opts);
favoriteSchema.index({user:1,contentType:1,content:1},{unique:true});
const model = (name,schema) => mongoose.models[name] || mongoose.model(name,schema);
module.exports = {
  mongoose, User:model('User',userSchema), Movie:model('Movie',movieSchema), Series:model('Series',seriesSchema),
  Category:model('Category',categorySchema), Trailer:model('Trailer',trailerSchema), Season:model('Season',seasonSchema),
  Episode:model('Episode',episodeSchema), Favorite:model('Favorite',favoriteSchema), History:model('History',historySchema)
};
