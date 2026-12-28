// Only needed when hosted as a Render Web Service. The whole game is index.html, so that is all this serves.
const fs=require('fs'),path=require('path'),page=fs.readFileSync(path.join(__dirname,'index.html'));
require('http').createServer((q,r)=>{const ok=q.url.split('?')[0]=='/'||q.url.startsWith('/index.html');r.writeHead(ok?200:404,{'content-type':ok?'text/html; charset=utf-8':'text/plain','cache-control':'no-cache'});r.end(ok?page:'Not found')}).listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Blotfield is up'));
