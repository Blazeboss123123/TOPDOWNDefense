// Render Web Service. Serves index.html and passes friend-match messages between two or four players (/play).
// Phones on mobile data usually cannot reach each other directly, so every match goes through here.
const fs=require('fs'),path=require('path'),{WebSocketServer}=require('./vendor/ws'),page=fs.readFileSync(path.join(__dirname,'index.html'));
const http=require('http').createServer((q,r)=>{const ok=q.url.split('?')[0]=='/'||q.url.startsWith('/index.html');r.writeHead(ok?200:404,{'content-type':ok?'text/html; charset=utf-8':'text/plain','cache-control':'no-cache'});r.end(ok?page:'Not found')});
// A room holds 2 or 4 players (0 is the host). Every message goes to all the others, numbered for each of them and kept until they confirm it,
// so a phone that sleeps or changes network can come back and miss nothing.
const rooms=new Map(),AWAY=+process.env.AWAY_MS||90000,LOBBY=+process.env.LOBBY_MS||600000,wss=new WebSocketServer({noServer:true,maxPayload:1<<19});
const tell=(s,o)=>{if(s&&s.ws&&s.ws.readyState==1)s.ws.send(JSON.stringify(o))};
const shut=(key,room,why)=>{if(rooms.get(key)==room)rooms.delete(key);for(const s of room)if(s){clearTimeout(s.timer);tell(s,{k:'gone',why});if(s.ws){s.ws.side=null;s.ws.close()}}};
const post=(key,room,to,f,d)=>{const x={n:++to.out,f,d};to.log.push(x);to.size+=d.length;if(to.size>8e6)return shut(key,room);tell(to,x)};
const seats=room=>{if(room.length==4)for(const s of room)tell(s,{k:'seats',on:room.map(s=>s?1:0)})};
// one of four players goes: before the start their seat is free again, after it the others play on (told in the same numbered stream as
// their last orders, so everyone drops them at the same moment)
const leave=(key,room,s)=>{const i=room.indexOf(s);if(rooms.get(key)!=room||i<0)return;if(room.length==2||!i)return shut(key,room,'host');clearTimeout(s.timer);room[i]=null;if(s.ws){s.ws.side=null;s.ws.close()}
  if(room.done){if(room.filter(Boolean).length<2)return shut(key,room,'alone');for(const o of room)if(o)post(key,room,o,i,'{"k":"left"}')}else seats(room)};
http.on('upgrade',(q,sock,head)=>{let same=false;try{same=new URL(q.headers.origin).host==q.headers.host}catch(e){}
  if(q.url!='/play'||!same||wss.clients.size>400)return sock.destroy();wss.handleUpgrade(q,sock,head,ws=>wss.emit('connection',ws))});
wss.on('connection',ws=>{ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});let key,room,me;const no=why=>{ws.send(JSON.stringify({k:'no',why}));ws.close()};
  ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch(e){return}if(!m)return;
    if(!room){ // first message: who I am, and the last message I got if I am coming back
      if(m.k!='in'||typeof m.room!='string'||m.room.length>40||typeof m.id!='string'||m.id.length>40)return ws.close();
      const r=rooms.get(m.room);let i=m.host?0:r?r.findIndex((s,k)=>k&&s&&s.id==m.id):-1,s=r&&r[i];
      if(m.host?(s?s.id!=m.id:m.back):!s&&m.back)return no(m.back?'gone':'taken');
      if(!r&&!m.host)return no('none');
      if(!s){if(r){i=r.done?-1:r.findIndex((s,k)=>k&&!s);if(i<0)return no('full')}
        s={id:m.id,ws:null,got:0,out:0,log:[],size:0};if(r)r[i]=s;else rooms.set(m.room,m.size===4?[s,null,null,null]:[s,null])}
      key=m.room;room=rooms.get(key);me=s;if(room.every(Boolean))room.done=true;ws.side=s;clearTimeout(s.timer);if(s.ws&&s.ws!=ws){s.ws.side=null;s.ws.terminate()}s.ws=ws;
      tell(s,{k:'ok',got:s.got,me:i,size:room.length});for(const x of s.log)if(x.n>m.got)tell(s,x);const rest=room.filter(o=>o&&o!=s);
      if(room.length==4){seats(room);if(m.back)for(const o of rest)tell(o,{k:'back',p:i})}
      else for(const o of rest){tell(s,{k:'join'});tell(o,{k:m.back?'back':'join',p:i})}
      for(const o of rest)if(!o.ws)tell(s,{k:'away',p:room.indexOf(o)});return}
    if(ws.side!=me)return;
    if(m.k=='bye')return leave(key,room,me);
    if(m.k=='p'){while(me.log.length&&me.log[0].n<=m.got)me.size-=me.log.shift().d.length;return tell(me,{k:'p',got:me.got})}
    if(typeof m.d=='string'&&m.n==me.got+1&&room.some(o=>o&&o!=me)){me.got=m.n;const f=room.indexOf(me);for(const o of room.slice())if(o&&o!=me&&rooms.get(key)==room)post(key,room,o,f,m.d)}});
  ws.on('close',()=>{if(!room||ws.side!=me)return;me.ws=null;const i=room.indexOf(me),rest=room.filter(o=>o&&o!=me);for(const o of rest)tell(o,{k:'away',p:i});me.timer=setTimeout(()=>leave(key,room,me),rest.length&&(room.done||i)?AWAY:LOBBY)})});
setInterval(()=>{for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}},8000).unref();
http.listen(process.env.PORT||3000,'0.0.0.0',()=>console.log('Blotfield is up'));
