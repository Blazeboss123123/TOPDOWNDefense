// Play a friend with a room code. Messages go through our own server (server.js) so phones on mobile data work;
// where that server is missing (index.html opened as a file) the browsers connect directly with PeerJS. Both run the same battle and only
// swap armies and orders. Every turn is 3 steps; a turn runs once both players' orders for it are in.
const TURN=3,DELAY=3,net={on:false,conn:null,link:null,me:0,code:'',round:0,seed:1,budget:1500,map:0,rev:0,score:[0,0],hist:[],seen:0,mine:null,theirs:null,turn:0,q:[new Map(),new Map()],out:[],wait:0,bad:false,dr:null};
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',ROOM='blotfield9-';
const netTx=o=>{if(net.conn)net.conn.tx(JSON.stringify(o))};
const setRules=o=>{net.budget=Math.max(100,Math.min(5000,o.budget|0));net.map=Math.max(0,Math.min(MAPS.length-1,o.map|0))};
function netClose(){const c=net.conn,l=net.link;net.on=false;net.conn=net.link=null;net.mine=net.theirs=null;if(l)l.close();else if(c)c.close()}
// on: {status(text), start(), msg(o), lost(text), note(text)}
function netOpen(code,opt,on){
  netClose();const host=!code;
  if(host){net.code=Array.from(crypto.getRandomValues(new Uint8Array(5)),v=>ABC[v%ABC.length]).join('');net.me=0;Object.assign(net,opt)}else{net.code=code;net.me=1}
  net.round=0;net.rev=0;net.score=[0,0];net.hist=[];net.seen=0;on.status(host?'Getting a code…':'Looking for your friend…');
  const hello=()=>netTx({k:'hi',seed:net.seed,budget:net.budget,map:net.map,d:net.dr&&{need:net.dr.need,uniq:net.dr.uniq}}),hear=s=>{let o;try{o=JSON.parse(s)}catch(e){return}
    if(o.k=='hi'&&!host){net.seed=o.seed|0;setRules(o);net.dr=o.d?newDraft(o.d):null;netTx({k:'hey'});net.on=true;on.start()}else if(o.k=='hey'&&host){net.on=true;on.start()}else if(net.on)on.msg(o)};
  if(/^http/.test(location.protocol))viaServer(host,on,hello,hear,()=>direct(host,on,hello,hear));else direct(host,on,hello,hear)}
// Through our server. Messages are numbered and resent after a reconnect, so a locked phone or a network change loses nothing.
function viaServer(host,on,hello,hear,fallback){
  const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(36)).join('');let ws=null,in_=false,ready=false,sent=0,got=0,quiet=0,down=0,joined=false,log=[];
  const link=net.link={close(){clearInterval(beat);document.removeEventListener('visibilitychange',wake);if(net.link==link)net.link=null;const w=ws;ws=null;if(w){if(w.readyState==1)w.send('{"k":"bye"}');w.close()}},
    tx(d){const m={n:++sent,d};log.push(m);if(ready)raw(m)}};net.conn=link;
  const raw=o=>{if(ws&&ws.readyState==1)ws.send(JSON.stringify(o))},end=t=>{if(net.link!=link)return;netClose();on.lost(t)},other=()=>{if(net.link!=link)return;link.close();net.conn=null;fallback()};
  const dial=()=>{quiet=0;ready=false;let w;try{w=ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/play')}catch(e){return other()}
    w.onopen=()=>{if(ws==w)raw({k:'in',room:ROOM+net.code,id,host,back:in_,got})};
    w.onclose=()=>{if(ws!=w)return;ws=null;ready=false;if(!in_)other()};
    w.onmessage=e=>{if(ws!=w)return;quiet=0;const m=JSON.parse(e.data);
      if(m.k=='ok'){in_=ready=true;if(down)on.note('');down=0;log=log.filter(x=>x.n>m.got);log.forEach(raw);if(host&&!joined)on.status('')}
      else if(m.k=='no'){if(m.why=='none')other();else end(m.why=='full'?'Someone already joined with that code. Ask for a new one.':m.why=='taken'?'That code was taken. Try again.':'The match was lost. Start a new one.')}
      else if(m.k=='join'){if(host&&!joined)hello();joined=true}
      else if(m.k=='away'){if(net.on)on.note('Your friend lost connection. Waiting for them to come back…');else if(!host)on.status('Found it. Ask your friend to open the game again.')}
      else if(m.k=='back'){if(net.on)on.note('Your friend is back')}
      else if(m.k=='gone')end('Your friend left the match.')
      else if(m.k=='p')log=log.filter(x=>x.n>m.got);
      else if(m.n==got+1){got=m.n;hear(m.d)}}};
  // Every 2 seconds: say hello, and redial if the line has gone quiet. Time asleep does not count.
  const tick=()=>{if(net.link!=link)return;if(ws&&++quiet>4){const w=ws;ws=null;ready=false;w.close();if(!in_)return other()}
    if(ready)raw({k:'p',got});else if(in_){if(++down>45)return end('Lost the connection to the match.');on.note('Reconnecting…');if(!ws)dial()}};
  const beat=setInterval(tick,2000),wake=()=>{if(!document.hidden){if(ready)quiet=Math.max(quiet,3);tick()}};document.addEventListener('visibilitychange',wake);dial()}
// Straight from browser to browser.
function direct(host,on,hello,hear){
  if(typeof Peer=='undefined')return on.lost('Online play could not load. Refresh and try again.');let buf='',done=false;const p=host?new Peer(ROOM+net.code):new Peer(),link=net.link={close(){if(net.link==link)net.link=null;try{p.destroy()}catch(e){}}};
  const live=()=>net.link==link,end=t=>{if(!live())return;netClose();on.lost(t)};
  const wire=c=>{let seen=Date.now();const me=net.conn={tx(s){if(!c.open)return;const n=Math.ceil(s.length/9000);for(let i=0;i<n;i++)c.send({i,n,s:s.slice(i*9000,(i+1)*9000)})}};c.on('open',()=>{done=true;if(host)hello()});
    c.on('data',d=>{seen=Date.now();if(!d||typeof d.s!='string'||d.s.length>9000||!(d.n<200))return;buf=d.i?buf+d.s:d.s;if(d.i==d.n-1)hear(buf)});
    const bye=()=>{if(net.conn==me)end('Your friend left the match.')};c.on('close',bye);c.on('error',bye);
    // a closed laptop never says goodbye, so give up after 15 silent seconds
    const beat=setInterval(()=>{if(net.conn!=me)return clearInterval(beat);if(!net.on)return seen=Date.now();netTx({k:'p'});if(Date.now()-seen>15000)bye()},2000)};
  p.on('open',()=>{if(host)on.status('');else{wire(p.connect(ROOM+net.code,{reliable:true,serialization:'json'}));setTimeout(()=>{if(!done)end('Found the code but could not connect. One of your networks may be blocking it.')},20000)}});
  p.on('connection',c=>{if(!host||net.conn){c.on('open',()=>c.close());return}wire(c)});
  p.on('disconnected',()=>{if(live()&&!p.destroyed)try{p.reconnect()}catch(e){}});
  p.on('error',e=>{if(net.on)return;end(e.type=='peer-unavailable'?'No match with that code. Check it, and both refresh the page.':e.type=='unavailable-id'?'That code was taken. Try again.':'Could not reach the online service. Check your connection.')})}
// armies travel as [type,x,y,orderIndex] so both sides build exactly the same battle
const packArmy=u=>{const os=[],a=u.map(v=>{let i=-1;if(v.o){i=os.indexOf(v.o);if(i<0)i=os.push(v.o)-1}return[v.t,v.x,v.y,i]});return{a,o:os.map(o=>({h:o.h,m:o.m,w:o.w||0}))}};
function unpackArmy(p,team,budget){const out=[];let left=budget,kings=0;if(!p||!Array.isArray(p.a)||!Array.isArray(p.o))return out;const fin=Number.isFinite,os=p.o.map(o=>({h:Math.max(0,Math.min(FOREVER,+o.h||0)),m:Array.isArray(o.m)&&o.m.length==4&&o.m.every(fin)?o.m:null,w:Math.max(0,Math.min(FOREVER,+o.w||0))}));
  for(const[t,x,y,o]of p.a.slice(0,MAXU/2)){if(!Number.isInteger(t)||t<0||t>=NT||!fin(x)||!fin(y)||x<0||x>W||(team?y<H-DEPLOY-.01:y>DEPLOY+.01)||y<0||y>H)continue;if(t==KING&&kings++)continue;if((left-=U[t].cost)<0)break;out.push({t,x,y,team,o:os[o]||null})}return out}

addEventListener('pagehide',()=>{if(net.on)netClose()});
