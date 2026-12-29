// Render Web Service. Serves index.html and passes friend-match messages between two players (/play).
// Phones on mobile data usually cannot reach each other directly, so every match goes through here.
const fs=require('fs'),path=require('path'),{WebSocketServer}=require('./vendor/ws'),page=fs.readFileSync(path.join(__dirname,'index.html'));
const http=require('http').createServer((q,r)=>{const ok=q.url.split('?')[0]=='/'||q.url.startsWith('/index.html');r.writeHead(ok?200:404,{'content-type':ok?'text/html; charset=utf-8':'text/plain','cache-control':'no-cache'});r.end(ok?page:'Not found')});
// A room holds two sides (0 host, 1 guest). Messages are numbered and kept until the other side confirms them,
// so a phone that sleeps or changes network can come back and miss nothing.
const rooms=new Map(),AWAY=+process.env.AWAY_MS||90000,LOBBY=+process.env.LOBBY_MS||600000,wss=new WebSocketServer({noServer:true,maxPayload:1<<19});
const tell=(s,o)=>{if(s&&s.ws&&s.ws.readyState==1)s.ws.send(JSON.stringify(o))};
const shut=(key,room)=>{if(rooms.get(key)==room)rooms.delete(key);for(const s of room)if(s){clearTimeout(s.timer);tell(s,{k:'gone'});if(s.ws){s.ws.side=null;s.ws.close()}}};
http.on('upgrade',(q,sock,head)=>{let same=false;try{same=new URL(q.headers.origin).host==q.headers.host}catch(e){}
  if(q.url!='/play'||!same||wss.clients.size>400)return sock.destroy();wss.handleUpgrade(q,sock,head,ws=>wss.emit('connection',ws))});
wss.on('connection',ws=>{ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});let key,room,me;const no=why=>{ws.send(JSON.stringify({k:'no',why}));ws.close()};
  ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch(e){return}if(!m)return;
    if(!room){ // first message: who I am, and the last message I got if I am coming back
      if(m.k!='in'||typeof m.room!='string'||m.room.length>40||typeof m.id!='string'||m.id.length>40)return ws.close();
      const i=m.host?0:1,r=rooms.get(m.room);let s=r&&r[i];
      if(s?s.id!=m.id:m.back)return no(m.back?'gone':i?'full':'taken');
      if(!r&&i)return no('none');
      if(!s){s={id:m.id,ws:null,got:0,log:[],size:0};if(r)r[i]=s;else rooms.set(m.room,[s,null])}
      key=m.room;room=rooms.get(key);me=s;ws.side=s;clearTimeout(s.timer);if(s.ws&&s.ws!=ws){s.ws.side=null;s.ws.terminate()}s.ws=ws;
      const o=room[1-i];tell(s,{k:'ok',got:s.got});for(const x of s.log)if(x.n>m.got)tell(s,x);
      if(!m.back&&o){tell(o,{k:'join'});tell(s,{k:'join'})}else if(o){tell(s,{k:'join'});tell(o,{k:'back'})}if(o&&!o.ws)tell(s,{k:'away'});return}
    if(ws.side!=me)return;const o=room[room[0]==me?1:0];
    if(m.k=='bye')return shut(key,room);
    if(m.k=='p'){while(me.log.length&&me.log[0].n<=m.got)me.size-=me.log.shift().d.length;return tell(me,{k:'p',got:me.got})}
    if(typeof m.d=='string'&&o&&m.n==me.got+1){me.got=m.n;const x={n:m.n,d:m.d};o.log.push(x);o.size+=m.d.length;if(o.size>8e6)return shut(key,room);tell(o,x)}});
  ws.on('close',()=>{if(!room||ws.side!=me)return;me.ws=null;const o=room[room[0]==me?1:0];tell(o,{k:'away'});me.timer=setTimeout(()=>shut(key,room),o?AWAY:LOBBY)})});
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},8000).unref();
http.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Blotfield is up'));
