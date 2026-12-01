"use strict";

(() => {
  const W = 1100;
  const H = 430;
  const TAU = Math.PI * 2;
  const canvas = document.getElementById("outpost-scene");
  const ctx = canvas.getContext("2d", { alpha: false });
  const stage = canvas.closest(".scene-stage");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function makeLayer(width, height, density = 1) {
    const surface = document.createElement("canvas");
    surface.width = Math.max(1, Math.ceil(width * density));
    surface.height = Math.max(1, Math.ceil(height * density));
    const brush = surface.getContext("2d");
    brush.scale(surface.width / width, surface.height / height);
    return [surface, brush];
  }

  function polygon(brush, points, fill) {
    brush.fillStyle = fill;
    brush.beginPath();
    points.forEach(([x, y], i) => i ? brush.lineTo(x, y) : brush.moveTo(x, y));
    brush.closePath();
    brush.fill();
  }

  function line(brush, points, color, width = 1) {
    brush.strokeStyle = color;
    brush.lineWidth = width;
    brush.beginPath();
    points.forEach(([x, y], i) => i ? brush.lineTo(x, y) : brush.moveTo(x, y));
    brush.stroke();
  }

  function bloom(brush, x, y, rx, ry, rgb, alpha) {
    brush.save();
    brush.translate(x, y);
    brush.scale(rx, ry);
    const light = brush.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, "rgba(" + rgb + "," + alpha + ")");
    light.addColorStop(.48, "rgba(" + rgb + "," + alpha * .42 + ")");
    light.addColorStop(1, "rgba(" + rgb + ",0)");
    brush.fillStyle = light;
    brush.fillRect(-1, -1, 2, 2);
    brush.restore();
  }

  function altitude(profile, x) {
    if (x <= profile[0][0]) return profile[0][1];
    for (let i = 1; i < profile.length; i++) {
      const [end, high] = profile[i];
      if (x <= end) {
        const [start, low] = profile[i - 1];
        return low + (high - low) * (x - start) / (end - start);
      }
    }
    return profile[profile.length - 1][1];
  }

  // Hand-placed summits keep each range legible; seeded erosion divides their
  // sides into narrow buttresses, scree gullies and wet, light-catching seams.
  const ranges = [
    { top: "#547585", base: "#2e4b5c", face: "181,204,204", shade: "19,47,65", grain: 3, relief: 46,
      profile: [[-30,136],[42,102],[79,109],[147,63],[164,73],[179,69],[238,109],[291,89],[358,110],[417,72],[432,75],[500,112],[565,87],[628,117],[687,98],[731,106],[810,61],[835,74],[852,71],[934,117],[976,103],[1027,118],[1090,79],[1140,90]] },
    { top: "#3c6071", base: "#233d4c", face: "158,192,196", shade: "13,32,47", grain: 5, relief: 65,
      profile: [[-30,120],[28,95],[59,107],[82,82],[110,107],[146,130],[188,117],[235,166],[290,148],[349,168],[405,132],[441,152],[501,124],[536,140],[565,115],[632,143],[679,118],[718,119],[754,86],[771,89],[813,120],[834,128],[875,111],[919,144],[960,130],[1026,152],[1082,109],[1140,135]] },
    { top: "#2a4a5a", base: "#172d39", face: "145,179,181", shade: "8,25,38", grain: 6, relief: 86,
      profile: [[-30,161],[33,176],[103,132],[137,143],[181,112],[194,118],[217,138],[243,142],[292,183],[313,178],[365,207],[416,184],[451,195],[495,178],[543,197],[606,161],[647,173],[671,154],[726,170],[759,147],[784,154],[827,119],[840,121],[876,96],[887,101],[897,99],[939,133],[971,149],[996,141],[1052,176],[1101,155],[1140,179]] },
    { top: "#1c3641", base: "#101f27", face: "101,140,148", shade: "3,14,21", grain: 6, relief: 107,
      profile: [[-30,180],[6,162],[23,170],[45,166],[89,203],[111,199],[149,218],[173,214],[205,236],[244,224],[317,261],[355,252],[382,266],[428,246],[490,269],[549,243],[595,255],[630,235],[714,253],[752,226],[795,235],[841,209],[877,217],[906,198],[928,204],[963,173],[978,177],[1016,147],[1037,156],[1056,150],[1083,171],[1116,159],[1140,172]] }
  ];

  function rangeLayer(spec, index, density) {
    const [surface, brush] = makeLayer(W + 48, H, density);
    brush.translate(24, 0);
    const rand = seeded(63474 + index * 886);
    const edge = [];
    for (let x = -26; x <= W + 30; x += 3) {
      const crag = (Math.sin(x * .39 + index) * .32 + Math.sin(x * .085) * .53 + rand() - .5) * spec.grain;
      edge.push([x, altitude(spec.profile, x) + crag]);
    }
    const fill = brush.createLinearGradient(0, 90, 0, 340);
    fill.addColorStop(0, spec.top);
    fill.addColorStop(1, spec.base);
    polygon(brush, [...edge, [W + 30, H], [-26, H]], fill);
    brush.save();
    brush.clip();
    for (let i = 0; i < edge.length - 7;) {
      const span = 3 + Math.floor(rand() * 10);
      const [x, y] = edge[i];
      const section = edge.slice(i, i + span + 1);
      const end = section[section.length - 1];
      const len = spec.relief * (.45 + rand() * .95);
      const toe = [x + len * (.21 + rand() * .44), y + len];
      const light = end[1] < y;
      const rgb = light ? spec.face : spec.shade;
      polygon(brush, [...section, [toe[0] + 8, toe[1] - 3], toe, [x + 4, y + len * .33]], "rgba(" + rgb + "," + (.06 + rand() * .2) + ")");
      if (light && rand() < .81) {
        line(brush, [[x + 2, y + 2], [x + 5, y + 9], [toe[0] - 7, toe[1] - 13]], "rgba(" + spec.face + ",.23)", .7);
        if (index < 3) line(brush, section.slice(0, 4), "rgba(196,216,215,.44)", .8);
      }
      for (let j = 0; j < 4; j++) {
        const [u, v] = section[Math.floor(rand() * section.length)];
        const z = rand() * .65;
        const sx = u + (toe[0] - u) * z;
        const sy = v + (toe[1] - v) * z;
        line(brush, [[sx, sy], [sx + 3, sy + 7], [sx + 4 + rand() * 8, sy + 12 + rand() * 9]], "rgba(" + rgb + ",.16)", .7);
      }
      i += span;
    }
    brush.restore();
    return surface;
  }

  function skyLayer(density) {
    const [surface, brush] = makeLayer(W, H, density);
    const gradient = brush.createLinearGradient(0, 0, 0, H);
    [[0,"#14222f"],[.22,"#354b5d"],[.43,"#758895"],[.69,"#405461"],[1,"#202e37"]].forEach(([a,b]) => gradient.addColorStop(a,b));
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, W, H);
    bloom(brush, 744, 123, 297, 91, "161,187,190", .29);
    // Broken banks of low stratus, painted once (including their fine grain).
    const rand = seeded(7799);
    for (let i = 0; i < 95; i++) {
      const x = rand() * (W + 240) - 120;
      const y = rand() ** 1.7 * 115 + 12 * Math.sin(x * .012);
      bloom(brush, x, y, 42 + rand() * 121, 3 + rand() * 13, i % 5 ? "14,28,44" : "153,171,181", i % 5 ? .17 : .14);
    }
    for (let i = 0; i < 19000; i++) {
      brush.fillStyle = i % 2 ? "rgba(183,200,208,.034)" : "rgba(0,9,22,.055)";
      brush.fillRect(rand() * W, rand() * 205, 1, 1);
    }
    return surface;
  }

  const ledgeProfile = [[-24,304],[8,307],[26,312],[58,320],[80,337],[104,335],[128,349],[167,344],[202,356],[238,351],[289,366],[325,357],[377,365],[417,362],[458,376],[499,371],[541,376],[583,369],[630,377],[656,365],[694,373],[748,355],[793,359],[835,351],[882,357],[908,342],[940,344],[963,329],[1003,327],[1029,316],[1053,318],[1083,305],[1124,307]];

  function rockLayer(density) {
    const [surface, brush] = makeLayer(W, H, density);
    const rand = seeded(90918);
    const edge = [];
    for (let x = -3; x < W + 6; x += 4) edge.push([x, altitude(ledgeProfile, x) + rand() * 4]);
    const fill = brush.createLinearGradient(0, 307, 0, H);
    fill.addColorStop(0, "#28383b");
    fill.addColorStop(.64, "#152127");
    fill.addColorStop(1, "#0d171c");
    polygon(brush, [...edge, [W + 5,H], [-4,H]], fill);
    brush.save();
    brush.clip();
    for (let i = 0; i < 950; i++) {
      const x = rand() * W;
      const y = altitude(ledgeProfile, x) + rand() * 98;
      const size = 2 + rand() ** 2 * 21;
      const lift = size * (.1 + rand() * .28);
      const shade = i % 3 === 0 ? "105,131,132" : "2,10,16";
      polygon(brush, [[x,y],[x+size*.55,y-lift],[x+size,y-lift*.72],[x+size*.62,y+.7],[x-size*.12,y+size*.51]], "rgba(" + shade + "," + (.10 + rand()*.36) + ")");
      if (i % 3 === 0) line(brush, [[x,y],[x+size*.55,y-lift],[x+size,y-lift*.72]], "rgba(151,170,168,.19)",.8);
    }
    for (let i = 0; i < 125; i++) {
      let x = rand()*W, y = altitude(ledgeProfile,x) + rand()*26;
      const vein = [[x,y]];
      for (let j=0; j<5; j++) { x -= rand()*13; y += rand()*12; vein.push([x,y]); }
      line(brush, vein, i % 4 ? "rgba(3,12,15,.6)" : "rgba(99,126,130,.24)", .7 + rand() * 1.2);
    }
    brush.restore();
    return surface;
  }

  const stations = [[65,184,20],[117,200,14],[741,158,10],[989,164,19],[1056,149,12]];
  function distantWorks() {
    ctx.save();
    stations.forEach(([x, y, height], id) => {
      const top = y - height;
      line(ctx, [[x - 3,y],[x,top],[x + 3,y]], "#1b333e", 1.1);
      for (let n = 3; n < height - 1; n += 4) line(ctx, [[x-1.7,top+n+3],[x+1.5,top+n]], "#1c343e", .8);
      line(ctx, [[x-4,top+4],[x+4,top+4]], "#203b46", 1);
      if (id === 0 || id === 3) {
        const [toX, toY, toHeight] = stations[id + 1];
        ctx.strokeStyle = "#253e48";
        ctx.lineWidth = .7;
        ctx.beginPath();
        ctx.moveTo(x, top + 4);
        ctx.quadraticCurveTo((x + toX) / 2, (top + toY - toHeight) / 2 + 14, toX, toY - toHeight + 4);
        ctx.stroke();
      }
      ctx.fillStyle = "#263c43";
      ctx.fillRect(x+3, y-3, 10, 3);
      ctx.fillStyle = "#947f60";
      ctx.fillRect(x+5, y-2, 2, .85);
    });
    ctx.restore();
  }

  function mistLayer() {
    const [surface, brush] = makeLayer(W + 70, 110);
    const rand = seeded(56191);
    for (let i = 0; i < 60; i++) {
      const x = rand() * (W + 140) - 30;
      const y = 50 + Math.sin(x*.013) * 18 + (rand()-.5)*32;
      bloom(brush, x, y, 35+rand()*111, 2+rand()*9, "151,180,186", .04+rand()*.08);
    }
    return surface;
  }

  const mist = mistLayer();
  let sky, mountains, ledge, density = 0;
  let backingWidth = 0, backingHeight = 0;
  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const ratio = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.round(rect.width * ratio));
    const height = Math.max(1, Math.round(rect.height * ratio));
    if (width === backingWidth && height === backingHeight) return;
    canvas.width = backingWidth = width;
    canvas.height = backingHeight = height;
    // The remote landscape is effectively a matte painting. Only the nearer
    // instruments and moving detail need the full display backing resolution.
    const matteDensity = width / W > 1.45 ? 1.6 : 1;
    if (matteDensity !== density) {
      density = matteDensity;
      sky = skyLayer(density);
      mountains = ranges.map((range, i) => rangeLayer(range, i, density));
      ledge = rockLayer(density);
    }
    requestPaint();
  }

  const weatherRand = seeded(58213);
  function rainField(count, speed, length) {
    return Array.from({length:count}, () => ({
      x: weatherRand()*(W+240), y: weatherRand()*(H+100),
      speed: speed*(.83+weatherRand()*.48), length: length*(.65+weatherRand()*.70)
    }));
  }
  const farRain = rainField(162, 150, 8);
  const middleRain = rainField(118, 283, 14);
  const nearRain = rainField(28, 480, 32);

  function rain(field, t, color, width) {
    ctx.beginPath();
    for (const drop of field) {
      const wind = .29;
      const y = (drop.y + t * drop.speed) % (H + 100) - 45;
      const x = (drop.x - t * drop.speed * wind % (W + 240) + (W + 240)) % (W + 240) - 70;
      ctx.moveTo(x, y);
      ctx.lineTo(x - drop.length * wind, y + drop.length);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  // A translucent bright edge at the tip of close rain is cheaper to tile as
  // a generated sprite than to rebuild a separate gradient for every drop.
  const [rainStreak, streakBrush] = makeLayer(14, 47, 1.5);
  const streak = streakBrush.createLinearGradient(12,0,1,46);
  streak.addColorStop(0,"rgba(158,194,210,0)");
  streak.addColorStop(.77,"rgba(169,202,211,.22)");
  streak.addColorStop(1,"rgba(183,215,222,.39)");
  line(streakBrush, [[12,1],[1,45]], streak, 1.3);
  function foregroundRain(t) {
    for (const drop of nearRain) {
      const y = (drop.y + t*drop.speed) % (H+100) - 45;
      const x = (drop.x - t*drop.speed*.29 % (W+240) + W+240) % (W+240) - 70;
      ctx.drawImage(rainStreak, x,y, drop.length*.32,drop.length);
    }
  }

  const impactSites = Array.from({length: 50}, (_, i) => {
    const side = i % 2;
    return {
      x: (side ? 660 : 151) + weatherRand()*278, y: 215,
      period: .60+weatherRand()*1.54, shift: weatherRand()*3,
      lift: 17+weatherRand()*21, wind: 8+weatherRand()*12,
      dish: i % 9 === 0, u: weatherRand()
    };
  });
  function splashes(t) {
    ctx.lineWidth = .8;
    for (const s of impactSites) {
      const age = (t+s.shift) % s.period;
      if (age > .31) continue;
      let x = s.x, y = s.y;
      if (s.dish) { x = 529+s.u*44; y = 145 - s.u*9; }
      const rise = -s.lift*age + 138*age*age;
      ctx.strokeStyle = "rgba(169,201,205," + (.48*(1-age/.31)) + ")";
      ctx.beginPath();
      for (const dir of [-1,1]) {
        const dx = dir*s.wind*age;
        ctx.moveTo(x+dx, y+rise);
        ctx.lineTo(x+dx+.8, y+rise+.8);
      }
      ctx.stroke();
    }
  }

  // Low-profile armored conduits along the plinth. Distances are measured
  // along each polyline so a charge travels at a constant visible speed.
  const circuits = {
    oxygen: {rgb:"104,231,221", points:[[530,338],[516,351],[329,351],[313,335],[296,335],[296,308]]},
    beacon: {rgb:"191,218,242", points:[[540,320],[520,308],[520,243],[509,232],[509,210],[536,210]]},
    cargo: {rgb:"255,172,87", points:[[571,338],[585,351],[773,351],[790,334],[805,334],[805,308]]}
  };
  for (const wire of Object.values(circuits)) {
    let distance = 0;
    wire.distances = [0];
    wire.points.slice(1).forEach(([x,y],i) => {
      distance += Math.hypot(x-wire.points[i][0], y-wire.points[i][1]);
      wire.distances.push(distance);
    });
    wire.length = distance;
  }
  function onWire(wire, distance) {
    const d = Math.min(wire.length, Math.max(0, distance));
    let i = 1;
    while (i < wire.points.length-1 && d > wire.distances[i]) i++;
    const u = (d-wire.distances[i-1])/(wire.distances[i]-wire.distances[i-1]);
    const [x,y] = wire.points[i-1], [ex,ey] = wire.points[i];
    return [x+(ex-x)*u, y+(ey-y)*u];
  }
  function wireSegment(wire, start, end, color, width) {
    if (end <= 0 || start >= wire.length) return;
    const pts = [onWire(wire,start)];
    wire.distances.forEach((d,i) => { if (d>start && d<end) pts.push(wire.points[i]); });
    pts.push(onWire(wire,end));
    line(ctx,pts,color,width);
  }

  function drawPower(frame) {
    const {state, preview, time, previewAge, commitAge, reduced} = frame;
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (const [id,wire] of Object.entries(circuits)) {
      const solid = state.route === id;
      const armed = preview?.route === id;
      const rgba = (alpha) => "rgba(" + wire.rgb + "," + alpha + ")";
      line(ctx,wire.points,"#080e13",7);
      line(ctx,wire.points,"#36444a",4.3);
      line(ctx,wire.points,"#17242b",2.7);
      if (!solid && !armed) continue;
      const reach = armed && !reduced ? Math.min(1, previewAge/.22) : 1;
      ctx.globalCompositeOperation = "screen";
      wireSegment(wire,0,wire.length*reach,rgba(armed ? .17 : .10),7);
      if (solid) line(ctx,wire.points,rgba(armed ? .65 : .50),1.7);
      if (armed) {
        ctx.setLineDash([8,4]);
        ctx.lineDashOffset = reduced ? 0 : -time*40;
        wireSegment(wire,0,wire.length*reach,rgba(.92),2.2);
        ctx.setLineDash([]);
      }
      if (!reduced) {
        // Additional charge fronts when a breaker physically closes.
        const t = solid && commitAge < .54 ? commitAge/.37 : time*1.2;
        for (let n=0; n<3; n++) {
          const pos = (t*wire.length + wire.length*n/3) % wire.length;
          if (pos > wire.length*reach) continue;
          wireSegment(wire,pos-12,pos,rgba(.72),2.3);
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.restore();
  }

  const sparkVelocities = Array.from({length:22}, () => {
    const angle = -Math.PI*(.08+weatherRand()*.86);
    const speed = 17+weatherRand()*84;
    return [Math.cos(angle)*speed,Math.sin(angle)*speed,.15+weatherRand()*.32];
  });
  const contacts = {oxygen:[296,308],beacon:[536,210],cargo:[805,308]};
  function contactsAndFault(frame) {
    const {state, commitAge: age, reduced, time} = frame;
    if (!reduced && state.route && age < .49) {
      const [x,y] = contacts[state.route];
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      bloom(ctx,x,y,37,22,circuits[state.route].rgb, .75*Math.exp(-age*11));
      sparkVelocities.forEach(([vx,vy,life]) => {
        if (age>life) return;
        const sx=x+vx*age, sy=y+vy*age+130*age*age;
        line(ctx,[[sx, sy],[sx-vx*.023,sy-(vy+260*age)*.023]],
          "rgba(255,205,135," + (1-age/life) + ")",1.3);
      });
      ctx.restore();
    }
    const failed = canvas.dataset.failed;
    if (failed) {
      const centers = {oxygen:[295,256,83,42],beacon:[550,151,47,53],cargo:[805,258,84,42]};
      const [x,y,rx,ry] = centers[failed];
      ctx.strokeStyle = "rgba(243,104,85," + (reduced ? .6 : .64+.16*Math.sin(time*2.2)) + ")";
      ctx.lineWidth = 1.4;
      for (const a of [-1,1]) for (const b of [-1,1]) {
        ctx.beginPath();
        ctx.moveTo(x+a*(rx-9),y+b*ry); ctx.lineTo(x+a*rx,y+b*ry);
        ctx.lineTo(x+a*rx,y+b*(ry-9)); ctx.stroke();
      }
    }
  }

  let state = null, preview = null, previous = null;
  let elapsed = 0, lastRaf = null, handle = 0, active = true;
  let committedAt = -Infinity, selectedAt = -Infinity, lightningAt = -Infinity;
  let stormAt = 15+Math.random()*10, boltX = 755, shake = null;
  let fanAngle = 0;
  let pointerX = 0, parallax = 0;

  function skyAndHills(frame) {
    const {time, reduced} = frame;
    ctx.drawImage(sky,0,0,W,H);
    if (state.result?.tone === "won") bloom(ctx, 842,116,440,106,"244,183,119",.46);
    const age = elapsed - lightningAt;
    if (!reduced && age >= 0 && age < .82) {
      const flash = Math.sin(Math.min(1,age/.12)*Math.PI*.5)*Math.exp(-age*5.3);
      bloom(ctx, boltX,70,349,113,"192,213,231",.63*flash);
    }
    const flow = reduced ? 0 : Math.sin(time*.11)*2.1+parallax;
    mountains.forEach((layer,i) => {
      const shift = flow*(.25+i*.24);
      ctx.drawImage(layer,-24+shift,0,W+48,H);
      if (i === 0 || i === 2) {
        ctx.globalAlpha = i ? .57 : .65;
        const wind = reduced ? 0 : Math.sin(time*.075+i)*11;
        ctx.drawImage(mist,-34+wind, i ? 138 : 73,W+70,i ? 100 : 88);
        ctx.globalAlpha = 1;
      }
      if (i === 2) {
        ctx.save();
        ctx.translate(shift,0);
        distantWorks();
        stations.forEach(([x,y,h],j) => {
          const intensity = reduced ? .6 : .21+.79*Math.pow((1+Math.sin(time*1.45+j*2.23))*.5,4);
          bloom(ctx,x,y-h,5,5,"245,86,60",intensity*.55);
          ctx.fillStyle = "rgba(255,123,93," + (.31+.66*intensity) + ")";
          ctx.fillRect(x-.7,y-h-1,1.5,1.6);
        });
        ctx.restore();
      }
    });
    if (!reduced) rain(farRain,time,"rgba(141,171,188,.12)",.65);
    ctx.drawImage(ledge,0,0,W,H);
  }

  function paint(now) {
    handle = 0;
    if (!active || document.hidden || !state || !sky) return;
    const reduced = motion.matches;
    // Freeze time offscreen. A tab returning from sleep never jumps through
    // missed weather events or replays their audio in a burst.
    const dt = lastRaf === null ? 0 : Math.min(.08, (now - lastRaf)/1000);
    lastRaf = now;
    if (!reduced) elapsed += Math.max(0,dt);
    if (!reduced && elapsed >= stormAt) {
      lightningAt = elapsed;
      boltX = 160+Math.random()*780;
      stormAt = elapsed+15+Math.random()*10;
      if (typeof shiftAudio !== "undefined") shiftAudio.play("thunder");
    }
    parallax += (pointerX - parallax)*(1-Math.exp(-dt*4));
    if (!reduced) {
      const speed = state.oxygen <= 2 ? (Math.sin(elapsed * 8) > .3 ? .78 : .08)
        : state.route === "oxygen" ? 2.5 : .8;
      fanAngle = (fanAngle + dt * speed) % TAU;
    }
    const frame = {
      fanAngle: reduced ? 0 : fanAngle,
      state, preview, previous,
      time: reduced ? 0 : elapsed,
      commitAge: reduced ? Infinity : elapsed-committedAt,
      previewAge: reduced ? Infinity : elapsed-selectedAt,
      route: preview?.route ?? state.route, reduced
    };
    ctx.setTransform(backingWidth/W,0,0,backingHeight/H,0,0);
    skyAndHills(frame);
    ctx.save();
    window.drawOutpostMachinery(ctx,frame);
    ctx.restore();
    drawPower(frame);
    if (!reduced) {
      rain(middleRain,elapsed,"rgba(154,185,200,.20)",.76);
      splashes(elapsed);
      foregroundRain(elapsed);
    }
    contactsAndFault(frame);
    if (!reduced) requestPaint();
  }

  function requestPaint() {
    if (!handle && active && !document.hidden && state) handle = window.requestAnimationFrame(paint);
  }

  function pause() {
    if (handle) window.cancelAnimationFrame(handle);
    handle = 0;
    lastRaf = null;
  }

  stage.addEventListener("pointermove", event => {
    if (motion.matches || event.pointerType === "touch") return;
    const r = stage.getBoundingClientRect();
    pointerX = ((event.clientX-r.left)/r.width-.5)*5;
  }, {passive:true});
  stage.addEventListener("pointerleave", () => { pointerX = 0; });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) pause(); else requestPaint();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(entries => {
      active = entries[0].isIntersecting;
      if (active) requestPaint(); else pause();
    }).observe(canvas);
  }
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener("resize",resize,{passive:true});
  // Browsers can move a window between equal-sized displays with different
  // pixel densities without changing its CSS layout.
  function watchDensity() {
    const media = window.matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)");
    media.addEventListener("change",() => { resize(); watchDensity(); },{once:true});
  }
  watchDensity();
  motion.addEventListener("change", () => {
    lastRaf = null;
    if (motion.matches) shake?.cancel();
    requestPaint();
  });

  window.renderScene = function renderScene(next, projection, before = null) {
    if (projection?.route !== preview?.route) selectedAt = elapsed;
    if (before && before.turn < next.turn) {
      committedAt = elapsed;
      previous = before;
      if (!motion.matches && stage.animate) {
        shake?.cancel();
        shake = stage.animate([
          {transform:"translate(0,0)"}, {transform:"translate(-1.6px,1px)"},
          {transform:"translate(1.4px,-.7px)"}, {transform:"translate(-.5px,.4px)"},
          {transform:"translate(0,0)"}
        ],{duration:120,easing:"ease-out"});
      }
    } else if (next.turn === 0 && !projection) {
      fanAngle = 0;
      lightningAt = -Infinity;
      previous = null;
      committedAt = -Infinity;
      shake?.cancel();
    }
    state = next;
    preview = projection;
    const tone = next.result?.tone ?? "";
    const failed = tone === "lost" ? (next.oxygen === 0 ? "oxygen" : next.turn === 4 ? "beacon" : "cargo") : "";
    canvas.dataset.powered = next.route ?? "";
    canvas.dataset.preview = projection?.route ?? "";
    canvas.dataset.result = tone;
    canvas.dataset.failed = failed;
    canvas.setAttribute("role","img");
    canvas.setAttribute("aria-label",
      (tone === "won" ? "Dawn at Outpost 09. " : "Rainy night at Outpost 09. ") +
      "Left, oxygen bay. Center, beacon tower. Right, cargo bay. " +
      (next.route ? "Powered: "+next.route+". " : "Generator ready. ") +
      (projection ? "Preview: "+projection.route+". " : "") + (failed ? "Fault: "+failed+"." : ""));
    requestPaint();
  };
  resize();
})();
