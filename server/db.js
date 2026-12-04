// Opcional: servidores DNS propios (útil en Windows si falla la consulta SRV de MongoDB Atlas).
if (process.env.DNS_SERVERS) require('dns').setServers(process.env.DNS_SERVERS.split(','));
const { mongoose } = require('./models');
async function connectDatabase() {
  if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.includes('REEMPLAZA'))) throw new Error('JWT_SECRET debe ser un secreto privado de al menos 32 caracteres en producción.');
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    if (process.env.NODE_ENV === 'production') throw new Error('MONGODB_URI es obligatorio en producción.');
    console.warn('⚠️ MONGODB_URI no configurado: se usará persistencia JSON local de desarrollo.');
    return 'json-local';
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB conectado: ${mongoose.connection.name}`);
  return 'mongodb';
}
module.exports = { connectDatabase };
