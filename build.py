import pathlib as p
d=p.Path(__file__).parent/'src';r=lambda f:(d/f).read_text()
(d.parent/'index.html').write_text(r('shell.html').replace('/*GAME*/',"(()=>{'use strict';\n"+r('sim.js')+r('gfx.js')+r('ui.js')+"\nif(location.hash=='#test')window.BF={get sim(){return sim},get units(){return units},g,draw}})();"))
