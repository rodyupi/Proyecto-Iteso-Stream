const fs=require('fs/promises'),path=require('path');
const {Movie}=require('../models');const filePath=path.join(__dirname,'..','data','movies.json');
const mongo=()=>!!process.env.MONGODB_URI;
async function readAll(){try{return JSON.parse(await fs.readFile(filePath,'utf8'));}catch(e){if(e.code==='ENOENT')return[];throw e;}}
async function writeAll(data){await fs.mkdir(path.dirname(filePath),{recursive:true});await fs.writeFile(filePath,JSON.stringify(data,null,2),'utf8');}
module.exports={
 async findAll(filters={}){if(mongo()){const q=filters.includeInactive==='1'?{}:{status:{$ne:'inactive'},activo:{$ne:false}};if(filters.search)q.title={$regex:String(filters.search).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'};if(filters.categoryId)q.categoryIds=filters.categoryId;let query=Movie.find(q);if(['title','releaseYear','duration','createdAt'].includes(filters.sortBy))query=query.sort({[filters.sortBy]:filters.order==='desc'?-1:1});const page=Math.max(1,Number(filters.page)||1),limit=Math.min(100,Math.max(1,Number(filters.limit)||50));return query.skip((page-1)*limit).limit(limit).lean();}let a=await readAll();if(filters.includeInactive!=='1')a=a.filter(m=>m.status!=='inactive'&&m.activo!==false);if(filters.search)a=a.filter(m=>m.title.toLowerCase().includes(String(filters.search).toLowerCase()));if(filters.categoryId)a=a.filter(m=>(m.categoryIds||[]).includes(filters.categoryId));return a;},
 async findById(id){return mongo()?Movie.findOne({_id:id,status:{$ne:'inactive'},activo:{$ne:false}}).populate('categoryIds','nombre').populate('trailer').lean():(await readAll()).find(m=>m._id===id&&m.status!=='inactive'&&m.activo!==false)||null;},
 async create(movie){if(mongo()){const { _id,...data}=movie;return (await Movie.create(data)).toObject();}const a=await readAll();a.unshift(movie);await writeAll(a);return movie;},
 async update(id,changes){if(mongo())return Movie.findByIdAndUpdate(id,{$set:changes},{new:true,runValidators:true}).lean();const a=await readAll(),i=a.findIndex(m=>m._id===id);if(i<0)return null;a[i]={...a[i],...changes};await writeAll(a);return a[i];},
 async delete(id){if(mongo())return !!(await Movie.findByIdAndDelete(id));const a=await readAll(),n=a.filter(m=>m._id!==id);if(n.length===a.length)return false;await writeAll(n);return true;}
};
