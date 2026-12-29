// Play a friend: a room code connects two browsers directly (PeerJS). Both run the same battle and only
// swap armies and orders. Every turn is 3 steps; a turn runs once both players' orders for it are in.
const TURN=3,DELAY=3,net={on:false,conn:null,peer:null,me:0,code:'',round:0,seed:1,budget:1500,map:0,rev:0,score:[0,0],hist:[],seen:0,mine:null,theirs:null,turn:0,q:[new Map(),new Map()],out:[],wait:0,bad:false};
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789',ROOM='blotfield8-';
const netTx=o=>{if(!net.conn||!net.conn.open)return;const s=JSON.stringify(o),n=Math.ceil(s.length/9000);for(let i=0;i<n;i++)net.conn.send({i,n,s:s.slice(i*9000,(i+1)*9000)})};
const setRules=o=>{net.budget=Math.max(100,Math.min(5000,o.budget|0));net.map=Math.max(0,Math.min(MAPS.length-1,o.map|0))};
function netClose(){const p=net.peer;net.on=false;net.conn=null;net.peer=null;net.mine=net.theirs=null;if(p)try{p.destroy()}catch(e){}}
// on: {status(text), start(), msg(o), lost(text)}
function netOpen(code,opt,on){
  netClose();const host=!code;let buf='',done=false;if(typeof Peer=='undefined')return on.lost('Online play could not load. Refresh and try again.');
  const wire=c=>{net.conn=c;let seen=Date.now();c.on('open',()=>{done=true;if(host)netTx({k:'hi',seed:net.seed,budget:net.budget,map:net.map})});
    c.on('data',d=>{seen=Date.now();if(!d||typeof d.s!='string'||d.s.length>9000||!(d.n<200))return;buf=d.i?buf+d.s:d.s;if(d.i<d.n-1)return;let o;try{o=JSON.parse(buf)}catch(e){return}
      if(o.k=='hi'&&!host){net.seed=o.seed|0;setRules(o);netTx({k:'hey'});net.on=true;on.start()}
      else if(o.k=='hey'&&host){net.on=true;on.start()}else if(net.on)on.msg(o)});
    const bye=()=>{if(net.conn==c){netClose();on.lost('Your friend left the match.')}};c.on('close',bye);c.on('error',bye);
    // a closed laptop never says goodbye, so give up after 15 silent seconds
    const beat=setInterval(()=>{if(net.conn!=c)return clearInterval(beat);if(!net.on)return seen=Date.now();netTx({k:'p'});if(Date.now()-seen>15000)bye()},2000)};
  if(host){net.code=Array.from(crypto.getRandomValues(new Uint8Array(5)),v=>ABC[v%ABC.length]).join('');net.me=0;Object.assign(net,opt)}else{net.code=code;net.me=1}
  net.round=0;net.rev=0;net.score=[0,0];net.hist=[];net.seen=0;
  const p=net.peer=host?new Peer(ROOM+net.code):new Peer();on.status(host?'Getting a code…':'Looking for your friend…');
  p.on('open',()=>{if(host)on.status('');else{wire(p.connect(ROOM+net.code,{reliable:true,serialization:'json'}));setTimeout(()=>{if(net.peer==p&&!done){netClose();on.lost('Found the code but could not connect. One of your networks may be blocking it.')}},20000)}});
  p.on('connection',c=>{if(!host||net.conn){c.on('open',()=>c.close());return}wire(c)});
  p.on('disconnected',()=>{if(net.peer==p&&!p.destroyed)try{p.reconnect()}catch(e){}});
  p.on('error',e=>{if(net.peer!=p||net.on)return;netClose();on.lost(e.type=='peer-unavailable'?'No match with that code. Check it, and both refresh the page.':e.type=='unavailable-id'?'That code was taken. Try again.':'Could not reach the online service. Check your connection.')});
}
// armies travel as [type,x,y,orderIndex] so both sides build exactly the same battle
const packArmy=u=>{const os=[],a=u.map(v=>{let i=-1;if(v.o){i=os.indexOf(v.o);if(i<0)i=os.push(v.o)-1}return[v.t,v.x,v.y,i]});return{a,o:os.map(o=>({h:o.h,m:o.m,w:o.w||0}))}};
function unpackArmy(p,team,budget){const out=[];let left=budget,kings=0;if(!p||!Array.isArray(p.a)||!Array.isArray(p.o))return out;const fin=Number.isFinite,os=p.o.map(o=>({h:Math.max(0,Math.min(FOREVER,+o.h||0)),m:Array.isArray(o.m)&&o.m.length==4&&o.m.every(fin)?o.m:null,w:Math.max(0,Math.min(FOREVER,+o.w||0))}));
  for(const[t,x,y,o]of p.a.slice(0,MAXU/2)){if(!Number.isInteger(t)||t<0||t>=NT||!fin(x)||!fin(y)||x<0||x>W||(team?y<H-DEPLOY-.01:y>DEPLOY+.01)||y<0||y>H)continue;if(t==KING&&kings++)continue;if((left-=U[t].cost)<0)break;out.push({t,x,y,team,o:os[o]||null})}return out}

addEventListener('pagehide',()=>{if(net.on)netClose()});
