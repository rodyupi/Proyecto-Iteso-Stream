// Guard de navegación del panel; la autorización real siempre se verifica en la API.
document.addEventListener('DOMContentLoaded', async () => {
  const token = sessionStorage.getItem('itesostreamToken');
  if (!token) { location.replace('../pages/cuenta/login.html'); return; }
  try {
    const r = await fetch('/api/v1/auth/me', { headers: { Authorization: `Bearer ${token}` } });
    const d = await r.json();
    if (!r.ok) throw new Error('Sesión inválida');
    // Un usuario común con sesión válida vuelve al inicio sin cerrar su sesión.
    if (d.user?.tipo_usuario !== 'administrador') { location.replace('../index.html'); return; }
  } catch {
    sessionStorage.removeItem('itesostreamToken');
    sessionStorage.removeItem('itesostreamUser');
    location.replace('../pages/cuenta/login.html');
  }
});
