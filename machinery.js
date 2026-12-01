"use strict";

(() => {
  const TAU = Math.PI * 2;
  const WIDTH = 1100, HEIGHT = 430;
  let steelwork, cachedScale;

  function fill(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(x, y, w, h);
  }

  function gradient(c, x, y, x2, y2, colors) {
    const g = c.createLinearGradient(x, y, x2, y2);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function polygon(c, points, surface, outline, weight = 1) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
    c.closePath();
    if (surface) { c.fillStyle = surface; c.fill(); }
    if (outline) { c.strokeStyle = outline; c.lineWidth = weight; c.stroke(); }
  }

  function stroke(c, points, color, width = 1) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) c.lineTo(...points[i]);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }

  function ellipse(c, x, y, rx, ry, color, outline, weight = 1) {
    c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU);
    if (color) { c.fillStyle = color; c.fill(); }
    if (outline) { c.lineWidth = weight; c.strokeStyle = outline; c.stroke(); }
  }

  function halo(c, x, y, rx, ry, tint, strength) {
    if (strength <= 0) return;
    c.save(); c.translate(x, y); c.scale(rx, ry);
    const light = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, 'rgba(' + tint + ',' + strength + ')');
    light.addColorStop(.42, 'rgba(' + tint + ',' + strength * .40 + ')');
    light.addColorStop(1, 'rgba(' + tint + ',0)');
    fill(c, -1, -1, 2, 2, light); c.restore();
  }

  function bolt(c, x, y, r = 1.35) {
    ellipse(c, x, y + .7, r + .5, r + .5, '#08121a');
    ellipse(c, x, y, r, r, '#63757d');
    stroke(c, [[x - r * .5, y + .3], [x + r * .5, y - .4]], '#26333a', .75);
  }

  function steel(c, x, y, w, h, palette = ['#75868a','#3d525a','#26373e','#15232a']) {
    fill(c, x, y, w, h, '#0a141b');
    fill(c, x + 1, y + 1, w - 2, h - 2, gradient(c, x, y, x + w * .12, y + h, palette));
    fill(c, x + 1, y + 1, w - 2, .85, '#92a0a0');
    fill(c, x + 1, y + 2, .7, h - 4, '#52656c');
    fill(c, x + 2, y + h - 2, w - 3, 1, '#101c22');
  }

  function brace(c, a, b, width = 6) {
    stroke(c, [a,b], '#0b171e', width + 2);
    stroke(c, [a,b], '#4b6067', width);
    stroke(c, [[a[0]-1,a[1]-1],[b[0]-1,b[1]-1]], '#7b8c8d', .8);
    stroke(c, [[a[0]+1,a[1]+1],[b[0]+1,b[1]+1]], '#23343b', 1.2);
  }

  function label(c, str, x, y, size, tint = '#9eaaa4') {
    c.save(); c.font = 'bold ' + size + 'px Consolas,monospace';
    c.fillStyle = tint; c.fillText(str, x, y); c.restore();
  }

  function hazard(c, x, y, w, h) {
    c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
    fill(c,x,y,w,h,'#ac7736');
    for (let n=x-h; n<x+w+h; n+=9)
      polygon(c,[[n,y+h],[n+5,y+h],[n+h+5,y],[n+h,y]],'#263038');
    fill(c,x,y,w,1,'rgba(235,201,129,.48)'); c.restore();
  }

  function wear(c, x, y, w, h, seed = 10) {
    // Keep every scratch in the same place when the scene changes resolution.
    let value = seed >>> 0;
    function rnd() { value = (Math.imul(value,1664525)+1013904223)>>>0; return value / 4294967296; }
    c.save(); c.beginPath(); c.rect(x,y,w,h); c.clip();
    const area = w*h;
    for (let i=0; i<area*.14; i++) {
      const px=x+rnd()*w, py=y+rnd()*h;
      const v=rnd(); fill(c,px,py,.5+rnd()*.85,.45+rnd()*.65,v>.56?'rgba(207,209,185,.11)':'rgba(6,13,17,.22)');
    }
    for (let i=0; i<Math.ceil(w/10); i++) {
      const px=x+rnd()*w, py=y+rnd()*h;
      if (rnd()>.4) fill(c,px,py,.5+rnd()*2,rnd()*h*.48,'rgba(30,22,15,.20)');
      else stroke(c,[[px,py],[px+3+rnd()*5,py-.7]],'rgba(212,219,193,.25)',.65);
    }
    c.restore();
  }

  function cable(c, x1,y1, cx1,cy1, cx2,cy2, x2,y2, width=4) {
    c.beginPath(); c.moveTo(x1,y1); c.bezierCurveTo(cx1,cy1,cx2,cy2,x2,y2);
    c.strokeStyle='#080f16'; c.lineWidth=width+1; c.stroke();
    c.save(); c.translate(0,-.9); c.beginPath(); c.moveTo(x1,y1); c.bezierCurveTo(cx1,cy1,cx2,cy2,x2,y2);
    c.strokeStyle='#394952'; c.lineWidth=Math.max(.65,width*.2); c.stroke(); c.restore();
  }

  function foundations(c) {
    // Pinned concrete shoes buried at different levels along the ridge.
    const piers = [[183,365,407],[307,363,395],[424,359,389],[678,359,390],[805,361,400],[909,361,406]];
    for (const [x,top,bottom] of piers) {
      polygon(c, [[x-24,bottom+4],[x-18,bottom-10],[x+10,bottom-13],[x+26,bottom+2],[x+17,bottom+10],[x-21,bottom+12]], '#414a4a','#18262c');
      polygon(c, [[x-18,bottom-10],[x+10,bottom-13],[x+20,bottom-4],[x-13,bottom-2]], '#697374');
      stroke(c, [[x-14,bottom],[x-6,bottom-3],[x-4,bottom-1],[x+2,bottom-4]], '#27373a');
      steel(c,x-12,top-21,23,13);
      steel(c,x-7,top-9,13,bottom-top+3,['#a9b3ad','#61767a','#34484f','#738081']);
      steel(c,x-13,bottom-13,25,10);
      for (const dx of [-11,10]) brace(c,[x+dx,top-17],[x+dx*.5,bottom-11],3);
      bolt(c,x-8,bottom-8); bolt(c,x+7,bottom-8);
    }
    for (const [x1,x2] of [[181,308],[307,428],[677,806],[806,911]]) {
      brace(c,[x1,344],[x2,379],5); brace(c,[x1,373],[x2,345],4);
    }
    for (let i=0;i<4;i++) {
      cable(c,138+i*2,329+i*.9,195,360+i*4,221,408+i*1.8,273,402+i*1.6,4.8-i*.55);
      cable(c,724+i*3,325,757,383+i*4,848,395+i*2,912,354+i*1.7,5.5-i*.5);
      cable(c,401,334+i*2,452,379+i*3,515,383+i*2,537,347,4-i*.4);
    }
    polygon(c,[[262,405],[265,397],[277,396],[286,403],[284,411],[265,413]],'#434c49','#253338');
    steel(c,268,396,9,11); bolt(c,272,401,1.5);
    steel(c,158,323,782,20);
    for (let x=164;x<930;x+=41) {
      polygon(c,[[x,327],[x+31,327],[x+14,339]],'#111e25');
      stroke(c,[[x+31,327],[x+14,339],[x,327]],'#65777a',.8);
    }
    hazard(c,178,341,50,4); hazard(c,875,341,43,4);
  }

  function bay(c, x, w, tint) {
    // Main weather hood, chamfered lintel and an open equipment bay.
    const y=206;
    polygon(c,[[x-8,y+18],[x+5,y],[x+w-22,y],[x+w,y+14],[x+w,y+112],[x+w-9,y+122],[x+2,y+122],[x-8,y+108]],
      gradient(c,x,y,x+w*.2,y+124,['#74858a','#455a64','#25353e','#17252c']),'#101b24',2);
    polygon(c,[[x+7,223],[x+w-18,223],[x+w-8,231],[x+w-8,298],[x+w-20,310],[x+10,310],[x,299],[x,233]],'#0c171e','#829095',1.5);
    fill(c,x+5,231,w-18,71,gradient(c,x,231,x,304,['#14242c','#344149','#17272f']));
    fill(c,x+6,231,w-20,6,'#0b1218');
    // Back-wall seams, grilles and conduits are visible even on emergency power.
    for (let dx=12; dx<w-18; dx+=33) {
      fill(c,x+dx,236,1,64,'#0d1b23'); fill(c,x+dx+1,236,1,64,'#49575b');
      for (let k=0;k<3;k++) fill(c,x+dx+4,240+k*3,17,1.2,'#151f23');
    }
    fill(c,x+10,300,w-24,5,'#51636a');
    steel(c,x-6,213,w+2,10); wear(c,x-5,214,w,8,1+x);
    steel(c,x-5,311,w+1,13); wear(c,x-4,312,w-2,10,8+x);
    for(let dx=8;dx<w-8;dx+=34) {
      stroke(c,[[x+dx,214],[x+dx+4,218],[x+dx+4,221]],'#1a2a33',1.6);
      bolt(c,x+dx,317);
    }
    for(const dx of [-3,w-12]) {
      steel(c,x+dx,226,9,78); hazard(c,x+dx+2,286,5,13);
    }
    fill(c,x+17,222,49,1,tint); fill(c,x+w-71,222,46,1,tint);
  }

  function oxygenHardware(c) {
    for(let i=0;i<2;i++){
      const x=159+i*15;
      steel(c,x,182+i*7,11,28-i*7); steel(c,x-2,180+i*7,15,4);
      for(let j=0;j<4;j++) fill(c,x+2,187+i*7+j*3,7,.8,'#1c2c33');
    }
    steel(c,207,192,87,17);
    for(let x=212;x<290;x+=5) stroke(c,[[x,205],[x+3,195]],'#172b35',2);
    stroke(c,[[322,210],[322,197],[335,193],[362,193],[367,207]],'#1b2a32',6);
    stroke(c,[[322,208],[322,197],[335,193],[362,193]],'#6c7c7c',2);
    bay(c,146,270,'#64b1b8');
    // Raised compressor flywheel, bolted flange and an instrument bank.
    steel(c,167,246,70,50);
    ellipse(c,199,269,28,28,'#17252d','#62777c',3);
    ellipse(c,199,269,24,24,'#0a161e','#111f29',3);
    for(let i=0;i<8;i++) {
      const a=i*TAU/8; bolt(c,199+Math.cos(a)*26,269+Math.sin(a)*26,1.35);
    }
    steel(c,241,239,76,62);
    for(const x of [249,275,302]) {
      ellipse(c,x,249,3.2,3.2,'#1c3942','#879b98',1);
      stroke(c,[[x-1,250],[x+1.4,247]],'#a6bcb6',.8);
    }
    for(let i=0;i<5;i++) fill(c,249,261+i*5,16,2,'#13252d');
    label(c,'O2',271,279,16,'#a3bbb6');
    label(c,'ELECTROLYSIS',248,294,6.4,'#a0afaa');
    for(const x of [329,352,375]) {
      steel(c,x-3,235,19,68);
      fill(c,x,241,13,54,'#0a171e'); fill(c,x,240,13,2,'#738d91');
      steel(c,x-2,235,17,6); steel(c,x-2,294,17,7);
    }
    for(const x of [173,231,245,314]) { bolt(c,x,244); bolt(c,x,297); }
    hazard(c,172,315,25,4); label(c,'01 / OXYGEN PLANT',206,320,7.8,'#c3c6b6');
    wear(c,241,240,73,60,12);
  }

  function cargoHardware(c) {
    steel(c,720,194,74,15); steel(c,729,188,43,7);
    for(let x=724;x<791;x+=5) stroke(c,[[x,206],[x+4,197]],'#1b2a32',1.8);
    for(let x=835;x<925;x+=25) {
      steel(c,x,197,18,10); steel(c,x+2,194,14,4);
    }
    bay(c,691,270,'#c89a60');
    const skin=gradient(c,0,240,0,302,['#92785b','#7b6048','#584a3f','#483d34']);
    polygon(c,[[708,247],[717,239],[923,239],[938,249],[938,294],[929,302],[714,302],[708,296]],skin,'#22292a',2);
    for(let x=722;x<925;x+=15) {
      polygon(c,[[x,247],[x+6,247],[x+6,291],[x+2,295],[x,295]],'#64503d','#382f29',1);
      stroke(c,[[x+6,248],[x+6,291],[x+3,294]],'#9a7c58',.95);
    }
    for(const x of [711,927]) {
      steel(c,x,246,8,50);
      hazard(c,x+2,251,4,15);
      bolt(c,x+4,291,1);
    }
    steel(c,713,292,219,8,['#9d8668','#796955','#4d493d','#343b38']);
    fill(c,803,257,56,22,'#544736');
    label(c,'C-09',805,274,17,'#ded3b2'); label(c,'COLD CHAIN',807,283,6.8,'#d9c3a0');
    fill(c,871,262,25,19,'#ae976b');
    for (const x of [878,887]) {
      stroke(c,[[x,274],[x,265],[x-2.5,268]],'#473c2d',1);
      stroke(c,[[x,265],[x+2.5,268]],'#473c2d',1);
    }
    for(let j=0;j<8;j++) fill(c,872+j*2.7,277,1+j%2*.5,3,'#403e31');
    hazard(c,902,259,14,12);
    wear(c,711,241,224,57,248);
    hazard(c,717,315,25,4); label(c,'03 / FREIGHT HOLD',751,320,7.8,'#c3c6b6');
  }

  function platform(c, x,y, width) {
    fill(c,x,y,width,3,'#657780'); fill(c,x,y+3,width,4,'#17242d');
    for(let i=0;i<width;i+=5) fill(c,x+i,y,.8,2,'#1f323a');
    for(let i=0;i<=width;i+=18) {
      stroke(c,[[x+i,y],[x+i,y-13]],'#16242d',2.6);
      stroke(c,[[x+i-.3,y-12],[x+i-.3,y-1]],'#828d8c',.75);
    }
    stroke(c,[[x,y-13],[x+width,y-13]],'#829392',1.4);
    stroke(c,[[x,y-7],[x+width,y-7]],'#52636b',1);
  }

  function tower(c) {
    // Split-height observation block with recessed glazing, generator below.
    polygon(c,[[412,227],[428,207],[472,207],[487,188],[615,188],[628,210],[666,210],[693,229],[693,312],[677,327],[422,327],[408,311]],
      gradient(c,430,190,480,329,['#72838a','#425860','#263943','#192831']),'#14212b',2.4);
    steel(c,425,225,250,11);
    polygon(c,[[442,242],[456,233],[641,233],[661,245],[661,287],[649,297],[452,297],[442,287]],'#152731','#72828a',1.3);
    for(let i=0;i<6;i++){
      const x=453+i*32;
      polygon(c,[[x+2,242],[x+29,242],[x+29,268],[x,268]],gradient(c,x,242,x+9,268,['#152831','#43585b','#1e3035']),'#101f28',2);
      polygon(c,[[x+7,243],[x+15,243],[x+2,265],[x+1,258]],'rgba(132,165,162,.15)');
      fill(c,x+2,272,26,13,'#1e3039');
      for(let j=0;j<4;j++) fill(c,x+4,274+j*2.5,21,.8,'#647273');
    }
    for(const x of [417,671]) {
      steel(c,x,240,15,65);
      for(let k=0;k<4;k++) fill(c,x+2,244+14*k,11,3,'#25343b');
      hazard(c,x+2,291,11,8);
    }
    steel(c,487,190,128,17); wear(c,488,191,126,15,89);
    label(c,'OUTPOST / 09',506,202,10,'#edf0dc');
    platform(c,446,219,208);
    for(let x=455;x<650;x+=27) brace(c,[x,224],[x+13,230],2.8);
    const orange=['#c19e61','#977445','#77603f','#4c4437'];
    steel(c,493,290,113,30,orange);
    for(let i=0;i<5;i++) {
      fill(c,499,296+i*3,21,1.2,'#393b34'); fill(c,580,296+i*3,20,1.2,'#393b34');
    }
    label(c,'09',531,314,24,'#d9cc9e'); wear(c,495,291,110,28,79);
    platform(c,414,310,76); platform(c,609,310,77);
    // Articulated bipod with polished piston rods and pinned feet.
    for(const flip of [-1,1]) {
      const foot=[551+flip*40,190], mid=[551+flip*12,151], shoulder=[551+flip*3,135];
      brace(c,foot,shoulder,9); brace(c,[551+flip*23,186],mid,5);
      stroke(c,[[551+flip*30,178],[551+flip*19,160]],'#bdc5bb',2.8);
      ellipse(c,...foot,7,4,'#55636a','#1d2b34',1.3);
      ellipse(c,...mid,4,4,'#53676c','#a1adab',1.3);
    }
    steel(c,537,133,28,17); ellipse(c,551,138,9,9,'#5f7375','#14242b',2);
    ellipse(c,551,138,4,4,'#253840','#a0aca7',1.3);
    for(const offset of [0,3]) cable(c,550+offset,146,542,174,531,163,524+offset,186,2.2);
    // Antenna mast, inclined whip and insulators.
    brace(c,[643,209],[643,153],2.5);
    stroke(c,[[643,160],[628,209]],'#596b71',.8);
    stroke(c,[[643,171],[657,210]],'#56656a',.8);
    for(let i=0;i<3;i++) steel(c,640,159+i*4,6,2.5);
    ellipse(c,643,152,1.8,1.4,'#d76d53');
  }

  function generatorHousing(c) {
    polygon(c,[[498,324],[508,317],[595,317],[606,327],[606,349],[597,357],[506,357],[498,348]],
      gradient(c,0,317,0,358,['#a08a5f','#625a4a','#353c37']),'#192125',2);
    for (const x of [502,589]) {
      steel(c,x,325,13,23);
      for(let j=0;j<4;j++) fill(c,x+2,328+j*4,9,1.4,'#213037');
    }
    steel(c,520,321,65,31);
    for(const x of [501,598]) { bolt(c,x,326); bolt(c,x,348); }
    hazard(c,524,351,57,3);
    for(let k=0;k<2;k++) {
      cable(c,497,327+k*7,479,321+k*8,473,342+k*9,458,336+k*7,4);
      cable(c,606,327+k*6,627,319+k*9,633,348+k*6,650,334+k*9,4);
    }
  }

  function build(scale) {
    const surface=document.createElement('canvas');
    surface.width=WIDTH*scale; surface.height=HEIGHT*scale;
    const c=surface.getContext('2d'); c.setTransform(scale,0,0,scale,0,0);
    foundations(c); oxygenHardware(c); cargoHardware(c); tower(c); generatorHousing(c);
    platform(c,111,306,32); platform(c,961,306,38);
    brace(c,[113,314],[139,332],5); brace(c,[992,314],[960,333],5);
    for(const x of [119,978]) {
      steel(c,x,309,9,34);
      for(let j=0;j<8;j++) fill(c,x+1,312+j*4,7,1,'#192831');
    }
    return surface;
  }

  function fan(c,time,active) {
    c.save(); c.translate(199,269); c.rotate(time);
    for(let i=0;i<8;i++) {
      c.rotate(TAU/8);
      c.beginPath(); c.moveTo(3,-1); c.bezierCurveTo(8,-3,14,-13,20,-10);
      c.quadraticCurveTo(24,-5,22,.3); c.quadraticCurveTo(13,-3,4,2);
      c.closePath(); c.fillStyle=active?'#69858b':'#4c646b'; c.fill();
      stroke(c,[[5,0],[11,-3],[19,-7]],'#9aa9a7',.65);
    }
    c.restore();
    for(const r of [9,16,23]) ellipse(c,199,269,r,r,null,'#18272f',1);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2+.65;
      stroke(c,[[199,269],[199+Math.cos(a)*24,269+Math.sin(a)*24]],'#1d2b30',1.4);
    }
    ellipse(c,199,269,5,5,'#6f7f7c','#1b2c34',1.7);
    ellipse(c,199,268,2,2,'#9daba1');
  }

  function bayLight(c,x,w,tint,power) {
    // Overhead strip washes the back wall while the bay remains in shadow.
    c.save(); c.beginPath(); c.rect(x,229,w,75); c.clip();
    const shade = c.createLinearGradient(0,229,0,304);
    shade.addColorStop(0, 'rgba(7,20,29,' + (.37*(1-power)) + ')');
    shade.addColorStop(1, 'rgba(4,13,20,' + (.53*(1-power)) + ')');
    fill(c,x,229,w,75,shade);
    c.globalCompositeOperation = 'screen';
    halo(c,x+w*.5,229,w*.64,77,tint,.06+.53*power);
    fill(c,x+w*.18,229,w*.64,2.1,'rgba('+tint+','+(.15+.82*power)+')');
    for(const t of [.21,.78]) halo(c,x+w*t,231,30,24,tint,.10+.50*power);
    c.restore();
  }

  function oxygen(c,frame,strength) {
    const {state,time,reduced}=frame;
    fan(c,frame.fanAngle,state.route === "oxygen");
    const reserve=state.oxygen;
    for(let n=0;n<3;n++) {
      const x=329+n*23, y=293-reserve*10;
      fill(c,x,242,13,52,gradient(c,x,0,x+13,0,['#304850','#10232b','#223841','#628488']));
      if (reserve>0) {
        fill(c,x+.8,y,11.3,294-y,gradient(c,x,y,x+11,294,['#83c6c5','#46878f','#285560']));
        fill(c,x+1,y,10.8,1.6,'#aaddcf');
        halo(c,x+6,y+12,14,35,'76,207,214',reserve/5*(.1+.28*strength));
      }
      if (strength>.05 && reserve>0) {
        const depth=Math.max(3,293-y);
        for(let j=0;j<5;j++) {
          const p=((reduced?0:time*7)+j*9.1+n*4.3)%depth;
          ellipse(c,x+3+(Math.sin(j*3+n+p*.15)+1)*3.1,292-p,.75+(j%2)*.25,.85+(j%2)*.3,null,'rgba(190,246,242,.7)',.65);
        }
      }
      fill(c,x+1,242,1.5,51,'rgba(218,242,234,.55)');
      fill(c,x+9,242,.7,51,'rgba(227,252,243,.32)');
      for(let yTick=248;yTick<292;yTick+=8) fill(c,x+9,yTick,3,.8,'#adcac8');
      if (reserve<=1) for(let j=0;j<5;j++) {
        const yIce=244+j*9; stroke(c,[[x,yIce],[x+2.8,yIce+2],[x+4.8,yIce+.5]],'#b6d2d4',.85);
        stroke(c,[[x+12,yIce+5],[x+10,yIce+4],[x+9,yIce+5]],'#a6c7ce',.8);
      }
    }
    bayLight(c,151,247,'93,229,235',strength);
  }

  function dish(c,frame,strength) {
    const {time,state,reduced}=frame;
    const lit=state.beacon;
    c.save(); c.translate(552,129);
    const scanning = state.route === 'beacon' && frame.commitAge < .8 && !reduced;
    const sweep = scanning ? Math.sin(Math.PI * frame.commitAge / .8) : 0;
    c.rotate(-.33+(reduced?0:Math.sin(time*.36)*.025) + sweep*.23);
    if (scanning) {
      const progress = frame.commitAge / .8;
      c.strokeStyle = 'rgba(134,245,244,' + (.85 * (1-progress)) + ')';
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(0,-42,5+progress*130,-1.84,-.64);
      c.stroke();
    }
    if (lit>=2) {
      const wave=reduced?.4:(1+Math.sin(time*2))/2;
      const beam=gradient(c,0,-10,0,-159,['rgba(188,238,252,'+(.13+wave*.17)+')','rgba(150,230,252,.045)','rgba(150,230,252,0)']);
      polygon(c,[[-1.7,-8],[2,-9],[10,-183],[-8,-183]],beam);
    }
    // The cavity has a bright oblique ellipse and a solid ribbed paraboloid behind it.
    c.beginPath(); c.moveTo(-58,-8); c.bezierCurveTo(-45,9,-22,20,0,22); c.bezierCurveTo(24,22,48,6,58,-8);
    c.lineTo(55,-12); c.lineTo(-55,-12); c.closePath();
    c.fillStyle=gradient(c,0,-14,12,24,['#acb5b3','#667d87','#32454f','#152734']); c.fill();
    c.strokeStyle='#213039'; c.lineWidth=2; c.stroke();
    for(let i=-3;i<=3;i++){
      const x=i*15; stroke(c,[[x,-7],[x*.85,3],[x*.48,15],[0,21]],'#273941',1.8);
      stroke(c,[[x+.9,-7],[x*.85+.9,2],[x*.48+1,14]],'#829398',.7);
    }
    ellipse(c,0,-10,59,12,gradient(c,0,-22,0,3,['#889ba0','#556f7a','#3c535f','#8e9c9d']),'#a8b6b5',1.85);
    for(let k=0;k<2;k++){
      const powered=lit>=k+1;
      ellipse(c,0,-10,49-k*17,8.7-k*3,null,powered?'#d7eff0':'#6f8890',powered?1.6:.9);
      if(powered) { ellipse(c,0,-10,49-k*17,8.7-k*3,null,'rgba(156,226,246,.23)',4); }
    }
    brace(c,[-52,-10],[0,-42],1.8); brace(c,[52,-10],[0,-42],1.8);
    stroke(c,[[0,-10],[0,-41]],'#142a35',3.3); stroke(c,[[-.7,-10],[-.7,-41]],'#c2ceca',1);
    ellipse(c,0,-42,4.3,2.2,'#acbab9','#273841',1);
    if (strength || lit===2) halo(c,0,-41,13,10,'188,230,249',.12+.42*strength);
    c.restore();
    const bulb=reduced?.7:(1+Math.sin(time*2))/2;
    halo(c,643,152,8,8,'235,84,66',.15+.32*bulb);
    if (strength) halo(c,552,146,73,42,'182,225,246',.19*strength);
    fill(c,503,210,94,1.7,'rgba(203,235,244,'+(.26+.74*strength)+')');
    halo(c,551,211,72,23,'189,224,243',.04+.34*strength);
  }

  function latches(c,frame,strength) {
    const {state,previous,commitAge,reduced}=frame;
    for(let i=0;i<3;i++) {
      const x=744+60*i, locked=i<state.cargo;
      const engaging=locked && previous && previous.cargo<=i && state.route==='cargo' && commitAge<.45 && !reduced;
      const amount=locked?(engaging?1-Math.pow(Math.max(0,1-commitAge/.45),3):1):0;
      steel(c,x-8,232,22,8);
      const piston=241+amount*7;
      fill(c,x-4,239,13,piston-233,'#15252c');
      fill(c,x-2,239,3,piston-234,'#9baca6'); fill(c,x+4,239,2,piston-234,'#5a6e71');
      steel(c,x-6,piston,18,7,['#b3a690','#8b7b63','#514d43','#41423b']);
      fill(c,x-4,piston+6,4,3,'#374447'); fill(c,x+6,piston+6,4,3,'#374447');
      fill(c,x-11,257,8,5,'#151e22'); fill(c,x-10,258,6,2,locked?'#9ddeaf':'#e38b78');
      halo(c,x-7,259,9,6,locked?'92,222,142':'238,98,78',.26);
    }
    bayLight(c,696,247,'246,172,95',strength);
  }

  function generator(c,time,reduced) {
    const pulse=reduced?.78:.78+Math.sin(time*3)*.12;
    halo(c,552,336,100,44,'252,156,59',.23*pulse);
    fill(c,523,325,59,21,'#231f1c');
    for(let i=0;i<11;i++) {
      const x=526+i*4.95;
      fill(c,x,326,2.65,18,gradient(c,0,326,0,345,['#794326','#e39a42','#ffe0a2','#c97d32','#7d482a']));
      fill(c,x,329,2,2,'#f0c37d'); fill(c,x,341,2,1,'#ffd58c');
    }
    stroke(c,[[523,333],[581,333]],'#624c32',1.5); stroke(c,[[523,339],[581,339]],'#634e37',1.5);
    halo(c,553,335,43,18,'255,182,81',.29*pulse);
  }

  window.drawOutpostMachinery = function drawOutpostMachinery(c,frame) {
    const matrix=c.getTransform();
    const scale=Math.min(3,Math.max(1,Math.ceil(Math.hypot(matrix.a,matrix.b))));
    if(!steelwork || cachedScale!==scale) { steelwork=build(scale); cachedScale=scale; }
    c.save(); c.drawImage(steelwork,0,0,WIDTH,HEIGHT);
    const power = function(route) {
      if(frame.route!==route) return 0;
      const surge=frame.state.route===route && frame.commitAge<.65 ? .25*(1-frame.commitAge/.65):0;
      return Math.min(1,(frame.preview ? .93 : .68)+surge);
    };
    oxygen(c,frame,power('oxygen')); dish(c,frame,power('beacon'));
    latches(c,frame,power('cargo')); generator(c,frame.time,frame.reduced);
    c.restore();
  };
})();
