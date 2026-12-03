// Inicio de sesión contra la API local.
document.addEventListener('DOMContentLoaded', () => {
 const form = document.getElementById('loginForm'); if (!form) return;
 const box = document.getElementById('authMessage');
 form.addEventListener('submit', async e => {
  e.preventDefault(); box.className = 'alert alert-info'; box.textContent = 'Validando credenciales…';
  try {
   const response = await fetch('/api/v1/auth/login', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ identifier:document.getElementById('loginIdentifier').value.trim(), password:document.getElementById('loginPassword').value }) });
   const data = await response.json(); if (!response.ok) throw new Error(data.error || 'No se pudo iniciar sesión.');
   sessionStorage.setItem('itesostreamToken', data.token); sessionStorage.setItem('itesostreamUser', JSON.stringify(data.user));
   box.className = 'alert alert-success'; box.textContent = 'Acceso correcto. Redirigiendo…';
   location.href = data.user.tipo_usuario === 'administrador' ? '../../admin/dashboard.html' : 'perfil.html';
  } catch (err) { box.className = 'alert alert-danger'; box.textContent = err.message; }
 });
});
