import pathlib as p
d=p.Path(__file__).parent;r=lambda f:(d/f).read_text()
game="(()=>{'use strict';\n"+''.join(r('src/'+f) for f in('sim.js','progress.js','modes.js','audio.js','gfx.js','net.js','ui.js'))+"\nif(location.hash=='#test')window.BF={get sim(){return sim},get units(){return units},get S(){return S},set S(v){S=v},net,g,draw,get mode(){return mode},get Au(){return Au},get heat(){return heat}}})();"
(d/'index.html').write_text(r('src/shell.html').replace('/*PEER*/',r('vendor/peerjs.min.js')).replace('/*GAME*/',game))
