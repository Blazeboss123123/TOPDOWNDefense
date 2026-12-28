import pathlib as p
d=p.Path(__file__).parent;r=lambda f:(d/f).read_text()
game="(()=>{'use strict';\n"+''.join(r('src/'+f) for f in('sim.js','progress.js','gfx.js','net.js','ui.js'))+"\nif(location.hash=='#test')window.BF={get sim(){return sim},get units(){return units},get S(){return S},set S(v){S=v},net,g,draw}})();"
(d/'index.html').write_text(r('src/shell.html').replace('/*PEER*/',r('vendor/peerjs.min.js')).replace('/*GAME*/',game))
