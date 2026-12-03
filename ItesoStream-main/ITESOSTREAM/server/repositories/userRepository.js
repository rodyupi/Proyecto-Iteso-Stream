const fs = require('fs/promises');
const path = require('path');
const { User } = require('../models');
const FILE = path.join(__dirname, '..', 'data', 'users.json');
const mongo = () => !!process.env.MONGODB_URI;
const plain = doc => doc ? (doc.toObject ? doc.toObject() : doc) : null;
async function read() { try { return JSON.parse(await fs.readFile(FILE,'utf8')); } catch(e) { if(e.code==='ENOENT') return []; throw e; } }
let queue=Promise.resolve();
async function write(data) { queue=queue.then(async()=>{await fs.mkdir(path.dirname(FILE),{recursive:true});const tmp=FILE+'.tmp';await fs.writeFile(tmp,JSON.stringify(data,null,2));await fs.rename(tmp,FILE);});return queue; }
module.exports = {
 async findAll(){return mongo()? (await User.find().select('+passwordHash').lean()).map(x=>({...x,id:String(x._id)})) : read();},
 async findById(id){if(!mongo())return (await read()).find(u=>u.id===id)||null;const d=await User.findById(id).select('+passwordHash').lean();return d?{...d,id:String(d._id)}:null;},
 async findByLogin(v){const q=String(v).toLowerCase();if(!mongo())return (await read()).find(u=>u.username.toLowerCase()===q||u.email.toLowerCase()===q)||null;const d=await User.findOne({$or:[{username:q},{email:q}]}).select('+passwordHash').lean();return d?{...d,id:String(d._id)}:null;},
 async findByEmail(email){if(!mongo())return (await read()).find(u=>u.email.toLowerCase()===String(email).toLowerCase())||null;const d=await User.findOne({email:String(email).toLowerCase()}).select('+passwordHash').lean();return d?{...d,id:String(d._id)}:null;},
 async create(user){if(mongo()){const {id,...data}=user;const d=await User.create(data);return {...d.toObject(),id:String(d._id)};}const a=await read();a.push(user);await write(a);return user;},
 async update(id,changes){if(mongo()){const d=await User.findByIdAndUpdate(id,{$set:changes},{new:true,runValidators:true}).select('+passwordHash').lean();return d?{...d,id:String(d._id)}:null;}const a=await read(),i=a.findIndex(u=>u.id===id);if(i<0)return null;a[i]={...a[i],...changes};await write(a);return a[i];},
 async remove(id){if(mongo())return !!(await User.findByIdAndDelete(id));const a=await read(),n=a.filter(u=>u.id!==id);if(n.length===a.length)return false;await write(n);return true;}
};
