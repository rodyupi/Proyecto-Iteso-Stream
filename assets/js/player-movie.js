// Reproducir los trailers
(async()=>{
 const params=new URLSearchParams(location.search),id=params.get('id'),type=params.get('type')||'movie';
 const title=document.getElementById('playerTitle'),frame=document.getElementById('moviePlayer');if(!id)return;
 try{
  let endpoint=type==='series'?`/api/v1/series/${encodeURIComponent(id)}/trailer`:type==='episode'?`/api/v1/episodes/${encodeURIComponent(id)}`:`/api/v1/movies/${encodeURIComponent(id)}/trailer`;
  const r=await fetch(endpoint),d=await r.json();if(!r.ok)throw new Error(d.error||'Tráiler no disponible.');
  const item=d.data,raw=type==='episode'?item.url_video:item.url_trailer;
  if(!raw)throw new Error('Este contenido todavía no tiene un tráiler disponible.');
  const url=new URL(raw),videoId=url.hostname==='youtu.be'?url.pathname.slice(1):(url.searchParams.get('v')||url.pathname.split('/').pop());
  if(!videoId)throw new Error('La URL del video no es válida.');
  title.textContent=`${type==='episode'?item.titulo:type==='series'?'Tráiler de serie':'Tráiler de película'}`;
  frame.src=`https://www.youtube.com/embed/${encodeURIComponent(videoId)}?autoplay=1&rel=0`;frame.title=title.textContent;
  const token=sessionStorage.getItem('itesostreamToken');if(token){const contentType=type==='episode'?'episode':type==='series'?'series':'movie';fetch('/api/v1/history',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({contentType,content:id})}).catch(()=>{});}
  const back=document.querySelector('main a.btn-outline-secondary');if(back)back.href=type==='series'?`detalle-serie.html?id=${encodeURIComponent(id)}`:type==='episode'?'javascript:history.back()':`detalle-pelicula.html?id=${encodeURIComponent(id)}`;
  const note=document.querySelector('main p.small');if(note)note.textContent='El reproductor muestra únicamente el tráiler externo asociado al contenido.';
 }catch(e){title.textContent=e.message;frame.removeAttribute('src');}
})();
