// render.js — every pixel of THE CRUSH DEPTH is drawn here, procedurally:
// the brass bathysphere, eleven abyssal silhouettes, riveted cards, the
// dive chart and the forge. No image files; the sea is gradients, glow
// and marine snow. Layout rule: deck, hand, energy, intents and pressure
// must all read in two seconds at thumbnail size, so numbers are BIG.

import { cardDef, cardNumbers, cardText, relicDef, makeCard } from './cards.js';
import { INTENT_LABEL } from './enemies.js';
import { ROOM_TYPES, reachableRooms } from './mapgen.js';
import { FORGE_COST } from './forge.js';

export const W = 1280;
export const H = 800;

const INK = '#eafcff';
const MUTED = '#9fd3dc';
const CYAN = '#4dd8c2';
const BRASS = '#e8b64c';
const CORAL = '#ff7a4d';
const DANGER = '#ff4d5e';
const ARCH_COLOR = { basic: '#2e7f96', pressure: '#ff7a4d', vent: '#2fae94', forge: '#c9932f' };

// Clickable regions rebuilt every frame; input.js hit-tests this list.
export let hits = [];
function hit(x, y, w, h, action, data) {
  hits.push({ x, y, w, h, action, data });
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `600 ${size}px "Segoe UI", Arial, sans-serif`;
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    if (ctx.measureText(`${line} ${word}`).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'center', 600);
      line = word;
      yy += lineH;
    } else line = line ? `${line} ${word}` : word;
  }
  if (line) text(ctx, line, x, yy, size, color, 'center', 600);
  return yy;
}

// ---------- the sea itself ----------
function drawSea(ctx, run, time) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  const deep = Math.min(1, run.depth / 3200);
  g.addColorStop(0, deep > 0.6 ? '#03202e' : '#0a4258');
  g.addColorStop(0.55, '#052c3d');
  g.addColorStop(1, '#02121c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // light shafts from a surface that gets further away every room
  ctx.save();
  ctx.globalAlpha = 0.10 * (1 - deep * 0.8);
  ctx.fillStyle = '#bff3ff';
  for (let i = 0; i < 4; i++) {
    const x = 180 + i * 320 + Math.sin(time / 2400 + i) * 24;
    ctx.beginPath();
    ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 230, H); ctx.lineTo(x + 40, H);
    ctx.fill();
  }
  ctx.restore();
  // marine snow, deterministic drift
  ctx.fillStyle = 'rgba(210,245,255,0.5)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 173 + Math.sin(time / 900 + i * 2.1) * 14) % W;
    const y = (i * 97 + time / (26 + (i % 5) * 7)) % H;
    ctx.beginPath();
    ctx.arc(x, y, i % 7 === 0 ? 2.4 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // seabed silhouette with vents
  ctx.fillStyle = '#031a26';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H - 26 - Math.abs(Math.sin(x * 0.011)) * 34);
  ctx.lineTo(W, H);
  ctx.fill();
}

// ---------- HUD: hull, depth, pressure, salvage, deck ----------
function bar(ctx, x, y, w, frac, color, back = 'rgba(255,255,255,0.14)', h = 18) {
  rr(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = back;
  ctx.fill();
  if (frac > 0) {
    rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function drawHud(ctx, run, ui) {
  ctx.fillStyle = 'rgba(2,24,34,0.88)';
  ctx.fillRect(0, 0, W, 66);
  ctx.fillStyle = BRASS;
  ctx.fillRect(0, 66, W, 3);
  text(ctx, 'HULL', 20, 20, 17, MUTED);
  bar(ctx, 20, 34, 210, run.hull / run.maxHull, run.hull <= 18 ? DANGER : CYAN);
  ctx.save();
  ctx.shadowColor = 'rgba(2,18,28,0.9)';
  ctx.shadowBlur = 4;
  text(ctx, `${run.hull}/${run.maxHull}`, 125, 43, 19, '#ffffff', 'center', 800);
  ctx.restore();
  text(ctx, 'DEPTH', 262, 20, 17, MUTED);
  text(ctx, run.depth ? `-${run.depth.toLocaleString('en-US')} m` : 'SURFACE', 262, 45, 27, INK, 'left', 800);
  // pressure gauge with the limit ticked in brass
  const over = run.pressure > run.pressureLimit;
  text(ctx, over ? '⚠ PRESSURE — HULL GROANS' : 'PRESSURE', 452, 20, 17, over ? DANGER : MUTED);
  bar(ctx, 452, 34, 300, run.pressure / 100, over ? DANGER : run.pressure >= 50 ? CORAL : CYAN);
  const tickX = 452 + 300 * (run.pressureLimit / 100);
  ctx.fillStyle = BRASS;
  ctx.fillRect(tickX - 2, 30, 4, 26);
  ctx.save();
  ctx.shadowColor = 'rgba(2,18,28,0.9)';
  ctx.shadowBlur = 4;
  text(ctx, `${run.pressure}/${run.pressureLimit}`, 602, 43, 19, '#ffffff', 'center', 800);
  ctx.restore();
  text(ctx, `⚙ ${run.salvage}`, 786, 34, 30, BRASS, 'left', 800);
  text(ctx, 'SALVAGE', 786, 57, 13, MUTED);
  const c = run.combat;
  text(ctx, `🂠 DECK ${c ? c.draw.length : run.deck.length}`, 900, 26, 20, INK);
  text(ctx, `DISCARD ${c ? c.discard.length : 0}`, 900, 52, 17, MUTED);
  text(ctx, `seed ${run.seed}${ui.muted ? '  🔇 M' : ''}`, 1262, 52, 14, MUTED, 'right', 600);
  // relics as labeled pills under the HUD: a name you can read beats
  // an icon you have to guess, and the strip sits clear of every scene
  let rx = 20;
  for (const id of run.relics) {
    const label = `${relicDef(id).icon} ${relicDef(id).name}`;
    ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
    const pw = ctx.measureText(label).width + 24;
    rr(ctx, rx, 74, pw, 26, 13);
    ctx.fillStyle = 'rgba(2,24,34,0.88)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = BRASS;
    ctx.stroke();
    text(ctx, label, rx + pw / 2, 88, 15, INK, 'center', 800);
    rx += pw + 8;
  }
}

// ---------- the bathysphere ----------
function drawBathysphere(ctx, x, y, r, run, time) {
  const bob = Math.sin(time / 700) * 5;
  ctx.save();
  ctx.translate(x, y + bob);
  // lamp cone into the dark
  const cone = ctx.createLinearGradient(r * 0.6, 0, r * 3.4, 0);
  cone.addColorStop(0, 'rgba(255,240,190,0.20)');
  cone.addColorStop(1, 'rgba(255,240,190,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(r * 0.55, -r * 0.25); ctx.lineTo(r * 3.4, -r * 1.15); ctx.lineTo(r * 3.4, r * 1.25); ctx.lineTo(r * 0.55, r * 0.35);
  ctx.fill();
  // hull sphere, brass over teal steel
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.2, 0, 0, r);
  g.addColorStop(0, '#f4d488');
  g.addColorStop(0.55, '#c9932f');
  g.addColorStop(1, '#6e4f16');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#3d2c0c';
  ctx.stroke();
  // riveted seams
  ctx.strokeStyle = 'rgba(61,44,12,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.98, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.45, r * 0.98, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#3d2c0c';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
  // porthole with the pilot's silhouette
  const pg = ctx.createRadialGradient(r * 0.28, -r * 0.2, 4, r * 0.34, -r * 0.08, r * 0.42);
  pg.addColorStop(0, '#c8fbff');
  pg.addColorStop(1, '#14708c');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(r * 0.34, -r * 0.08, r * 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#3d2c0c';
  ctx.stroke();
  ctx.fillStyle = 'rgba(4,34,46,0.85)';
  ctx.beginPath();
  ctx.arc(r * 0.3, -r * 0.16, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  rr(ctx, r * 0.1, r * 0.02, r * 0.42, r * 0.3, r * 0.14);
  ctx.fill();
  // conning tower, keel skid, claw arm
  ctx.fillStyle = '#8a6420';
  rr(ctx, -r * 0.34, -r * 1.22, r * 0.68, r * 0.34, 8); ctx.fill();
  ctx.strokeStyle = '#3d2c0c'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#5d4517';
  rr(ctx, -r * 0.85, r * 0.92, r * 1.7, r * 0.16, 8); ctx.fill();
  ctx.strokeStyle = '#8a6420';
  ctx.lineWidth = r * 0.11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(r * 0.7, r * 0.55);
  ctx.quadraticCurveTo(r * 1.35, r * 0.8, r * 1.5, r * 0.35);
  ctx.stroke();
  ctx.fillStyle = BRASS;
  ctx.beginPath(); ctx.arc(r * 1.52, r * 0.3, r * 0.13, 0, Math.PI * 2); ctx.fill();
  // cracks when the gauge is past the limit
  if (run.pressure > run.pressureLimit) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1.2, r * 0.025);
    const crack = (x0, y0, pts) => {
      ctx.beginPath(); ctx.moveTo(x0, y0);
      pts.forEach(([dx, dy]) => ctx.lineTo(x0 + dx, y0 + dy));
      ctx.stroke();
    };
    crack(-r * 0.55, -r * 0.5, [[r*0.25, r*0.17], [r*0.13, r*0.42], [r*0.36, r*0.63]]);
    crack(-r * 0.2, r * 0.62, [[r*0.29, -r*0.13], [r*0.5, r*0.08], [r*0.75, -r*0.06]]);
    crack(r * 0.62, r * 0.5, [[-r*0.19, r*0.25], [r*0.04, r*0.46]]);
  }
  ctx.restore();
}

// ---------- abyssal silhouettes, one shape per species ----------
function drawFoe(ctx, foe, x, y, s, time) {
  const bob = Math.sin(time / 620 + x) * 6;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  const body = '#14506a';
  const rim = CYAN;
  ctx.lineWidth = 3.5 / s + 1.5;
  const silhouette = (draw) => {
    ctx.beginPath();
    draw();
    ctx.fillStyle = body;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.stroke();
  };
  const eye = (ex, ey, r = 6) => {
    ctx.fillStyle = '#ffd166';
    ctx.shadowColor = '#ffb703';
    ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(ex, ey, r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#04222e';
    ctx.beginPath(); ctx.arc(ex, ey, r * 0.45, 0, Math.PI * 2); ctx.fill();
  };
  const teeth = (x0, y0, n, w, h, flip = 1) => {
    ctx.fillStyle = '#eafcff';
    for (let i = 0; i < n; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + i * w, y0);
      ctx.lineTo(x0 + i * w + w * 0.5, y0 + h * flip);
      ctx.lineTo(x0 + i * w + w, y0);
      ctx.fill();
    }
  };
  const id = foe.defId;
  if (id === 'angler') {
    silhouette(() => { ctx.ellipse(0, 10, 95, 68, 0, 0, Math.PI * 2); });
    silhouette(() => { ctx.moveTo(80, 0); ctx.lineTo(150, -38); ctx.lineTo(150, 52); ctx.closePath(); });
    ctx.strokeStyle = rim; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-30, -52); ctx.quadraticCurveTo(-95, -118, -128, -88); ctx.stroke();
    ctx.fillStyle = '#ffe9a8'; ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 30;
    ctx.beginPath(); ctx.arc(-132, -84, 13, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    teeth(-88, 26, 7, 17, 26);
    teeth(-84, 52, 6, 17, -20);
    eye(-46, -18, 8);
  } else if (id === 'gulper') {
    ctx.strokeStyle = body; ctx.lineWidth = 34; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(150, -30); ctx.quadraticCurveTo(40, 70, -40, 6); ctx.stroke();
    ctx.strokeStyle = rim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(150, -46); ctx.quadraticCurveTo(40, 52, -40, -12); ctx.stroke();
    silhouette(() => { ctx.ellipse(-88, 2, 66, 52, -0.25, 0, Math.PI * 2); });
    teeth(-148, 18, 6, 15, 20);
    eye(-104, -26, 7);
  } else if (id === 'viperfish') {
    silhouette(() => {
      ctx.moveTo(-130, 6); ctx.quadraticCurveTo(-40, -52, 90, -26);
      ctx.lineTo(150, -58); ctx.lineTo(138, 0); ctx.lineTo(152, 56); ctx.lineTo(88, 30);
      ctx.quadraticCurveTo(-40, 52, -130, 6);
    });
    teeth(-128, 8, 5, 15, 34);
    teeth(-120, 30, 4, 15, -26);
    eye(-88, -16, 7);
    ctx.fillStyle = CYAN;
    for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-40 + i * 26, 26, 4, 0, Math.PI * 2); ctx.fill(); }
  } else if (id === 'keelbreaker') {
    // THE KEELBREAKER: a monumental leviathan, nothing like the isopod.
    // A steel-plated keel for a lower jaw, a cluster of compound eyes,
    // blade fins down its back and a forked tail that fills the frame.
    const steel = '#1d3249';
    const plateEdge = BRASS;
    const fin = (draw) => {
      ctx.beginPath();
      draw();
      ctx.fillStyle = steel;
      ctx.fill();
      ctx.strokeStyle = plateEdge;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    };
    // forked tail fluke, far right and taller than the bathysphere
    fin(() => {
      ctx.moveTo(142, -30);
      ctx.quadraticCurveTo(196, -96, 230, -112);
      ctx.quadraticCurveTo(212, -44, 202, -4);
      ctx.quadraticCurveTo(214, 44, 228, 98);
      ctx.quadraticCurveTo(188, 66, 146, 36);
      ctx.quadraticCurveTo(162, 0, 142, -30);
    });
    // three curved blade fins along the spine
    [[-58, -86, -34, -152], [14, -100, 48, -164], [88, -84, 126, -140]].forEach(([bx, by, tx, ty]) => {
      fin(() => {
        ctx.moveTo(bx - 26, by + 18);
        ctx.quadraticCurveTo(bx, ty + 34, tx, ty);
        ctx.quadraticCurveTo(tx - 6, by + 6, bx + 34, by + 22);
        ctx.closePath();
      });
    });
    // the great body: whale-long, snout to the left, belly low
    const bodyGrad = ctx.createLinearGradient(-210, -120, 190, 120);
    bodyGrad.addColorStop(0, '#33536e');
    bodyGrad.addColorStop(0.55, '#1d3249');
    bodyGrad.addColorStop(1, '#0e1e30');
    ctx.beginPath();
    ctx.moveTo(-210, -16);
    ctx.quadraticCurveTo(-176, -84, -88, -102);
    ctx.quadraticCurveTo(28, -124, 132, -66);
    ctx.quadraticCurveTo(182, -38, 178, 8);
    ctx.quadraticCurveTo(174, 56, 102, 84);
    ctx.quadraticCurveTo(0, 114, -106, 86);
    ctx.quadraticCurveTo(-178, 64, -204, 30);
    ctx.quadraticCurveTo(-218, 4, -210, -16);
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = plateEdge;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    // riveted keel plates armoring the belly, clipped to the body
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 6; i++) {
      const px = -148 + i * 54;
      const py = 62 + Math.sin(i * 0.9) * 14;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(0.16 - i * 0.05);
      rr(ctx, -30, -20, 60, 46, 9);
      ctx.fillStyle = i % 2 ? '#6e5320' : '#8a6420';
      ctx.fill();
      ctx.strokeStyle = '#3d2c0c';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#3d2c0c';
      [[-20, -10], [20, -10], [-20, 16], [20, 16]].forEach(([dx, dy]) => {
        ctx.beginPath(); ctx.arc(dx, dy, 3.4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    // pale flank sheen so the mass reads as one animal, not a blob
    ctx.fillStyle = 'rgba(190,240,255,0.10)';
    ctx.beginPath();
    ctx.ellipse(-20, -58, 170, 42, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // glowing gill slits behind the head
    ctx.strokeStyle = CYAN;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 12;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-72 + i * 20, -56);
      ctx.quadraticCurveTo(-88 + i * 20, 0, -70 + i * 20, 52);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // a row of lure-lights down the flank
    ctx.fillStyle = '#aef7ff';
    ctx.shadowColor = CYAN;
    ctx.shadowBlur = 10;
    for (let i = 0; i < 7; i++) {
      ctx.beginPath();
      ctx.arc(-34 + i * 30, 26 - Math.abs(i - 3) * 4, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    // one huge pectoral fin sweeping under the belly
    fin(() => {
      ctx.moveTo(-16, 58);
      ctx.quadraticCurveTo(38, 112, 104, 122);
      ctx.quadraticCurveTo(58, 76, 34, 52);
      ctx.quadraticCurveTo(4, 44, -16, 58);
    });
    ctx.strokeStyle = 'rgba(232,182,76,0.55)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(2 + i * 14, 60 + i * 4);
      ctx.quadraticCurveTo(44 + i * 16, 92 + i * 8, 92 - i * 6, 116 - i * 4);
      ctx.stroke();
    }
    // armored brow plate over the head, riveted like a hull
    ctx.beginPath();
    ctx.moveTo(-216, -24);
    ctx.quadraticCurveTo(-186, -78, -118, -84);
    ctx.quadraticCurveTo(-84, -78, -88, -40);
    ctx.quadraticCurveTo(-140, -22, -196, -8);
    ctx.quadraticCurveTo(-214, -12, -216, -24);
    ctx.fillStyle = '#47627e';
    ctx.fill();
    ctx.strokeStyle = plateEdge;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = BRASS;
    [[-196, -34], [-158, -58], [-116, -64], [-98, -44]].forEach(([dx, dy]) => {
      ctx.beginPath(); ctx.arc(dx, dy, 4.2, 0, Math.PI * 2); ctx.fill();
    });
    // the open mouth: a dark red cavern between the jaws
    ctx.beginPath();
    ctx.moveTo(-210, 2);
    ctx.quadraticCurveTo(-146, 24, -94, 16);
    ctx.quadraticCurveTo(-128, 54, -188, 50);
    ctx.quadraticCurveTo(-212, 34, -210, 2);
    ctx.fillStyle = '#57101f';
    ctx.fill();
    // upper fangs, long enough to read at thumbnail size
    teeth(-206, 8, 6, 17, 34);
    // the keel itself: a brass-edged steel blade for a lower jaw
    ctx.beginPath();
    ctx.moveTo(-218, 62);
    ctx.quadraticCurveTo(-168, 104, -84, 96);
    ctx.quadraticCurveTo(-56, 76, -72, 48);
    ctx.quadraticCurveTo(-138, 44, -196, 44);
    ctx.quadraticCurveTo(-216, 48, -218, 62);
    const jawGrad = ctx.createLinearGradient(-218, 44, -70, 104);
    jawGrad.addColorStop(0, '#c9932f');
    jawGrad.addColorStop(1, '#5d4517');
    ctx.fillStyle = jawGrad;
    ctx.fill();
    ctx.strokeStyle = '#3d2c0c';
    ctx.lineWidth = 4;
    ctx.stroke();
    teeth(-202, 50, 6, 16, -26);
    // compound eye cluster: four glowing eyes under the brow plate
    eye(-148, -40, 14);
    eye(-112, -54, 10);
    eye(-182, -56, 9);
    eye(-122, -24, 7);
  } else if (id === 'isopod') {
    // seven pairs of jointed legs under the shell
    ctx.strokeStyle = '#0d3d52'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const lx = -78 + i * 27;
      ctx.beginPath(); ctx.moveTo(lx, 38); ctx.quadraticCurveTo(lx - 16, 66, lx - 26, 96); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(lx + 8, 40); ctx.quadraticCurveTo(lx + 26, 68, lx + 34, 94); ctx.stroke();
    }
    // domed segmented shell
    silhouette(() => { ctx.ellipse(0, 0, 122, 64, 0, 0, Math.PI * 2); });
    ctx.save();
    ctx.beginPath(); ctx.ellipse(0, 0, 122, 64, 0, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.ellipse(-30, -34, 86, 30, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(4,34,46,0.65)'; ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const px = -78 + i * 32;
      ctx.beginPath();
      ctx.moveTo(px, -62);
      ctx.quadraticCurveTo(px + 18, 0, px, 62);
      ctx.stroke();
    }
    ctx.restore();
    // head plate, glowing eyes, mandible teeth at the front (left)
    silhouette(() => { ctx.ellipse(-104, 12, 42, 40, 0, 0, Math.PI * 2); });
    eye(-118, -6, 8);
    eye(-92, -16, 6);
    teeth(-140, 30, 5, 15, 20);
  } else if (id === 'squid' || id === 'colossal') {
    silhouette(() => {
      ctx.moveTo(0, -118); ctx.quadraticCurveTo(64, -60, 52, 26);
      ctx.quadraticCurveTo(0, 52, -52, 26); ctx.quadraticCurveTo(-64, -60, 0, -118);
    });
    ctx.strokeStyle = body; ctx.lineWidth = 13; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const tx = -44 + i * 18;
      ctx.beginPath();
      ctx.moveTo(tx, 34);
      ctx.quadraticCurveTo(tx + Math.sin(time / 400 + i) * 22, 86, tx + (i - 2.5) * 16, 128);
      ctx.stroke();
    }
    ctx.strokeStyle = rim; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-52, 26); ctx.quadraticCurveTo(0, 52, 52, 26); ctx.stroke();
    eye(-24, -34, 10);
    eye(26, -34, 10);
  } else if (id === 'hatchetfish') {
    silhouette(() => {
      ctx.moveTo(-86, -8); ctx.quadraticCurveTo(-20, -78, 58, -44);
      ctx.lineTo(126, -84); ctx.lineTo(112, 0); ctx.lineTo(128, 70);
      ctx.quadraticCurveTo(20, 76, -58, 44); ctx.quadraticCurveTo(-92, 22, -86, -8);
    });
    eye(-44, -26, 11);
    ctx.fillStyle = '#aef7ff'; ctx.shadowColor = CYAN; ctx.shadowBlur = 12;
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(-52 + i * 24, 40 - Math.abs(i - 3) * 5, 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.shadowBlur = 0;
    teeth(-84, 2, 4, 13, 16);
  } else if (id === 'tripod') {
    ctx.strokeStyle = body; ctx.lineWidth = 9; ctx.lineCap = 'round';
    [[-70, 150], [6, 168], [76, 146]].forEach(([lx, ly]) => {
      ctx.beginPath(); ctx.moveTo(lx * 0.4, 26); ctx.lineTo(lx, ly); ctx.stroke();
    });
    silhouette(() => { ctx.ellipse(0, 0, 104, 44, -0.08, 0, Math.PI * 2); });
    silhouette(() => { ctx.moveTo(88, -8); ctx.lineTo(148, -52); ctx.lineTo(140, 34); ctx.closePath(); });
    eye(-72, -14, 8);
    teeth(-102, 12, 5, 14, 18);
  } else if (id === 'boneworm') {
    for (let i = 0; i < 5; i++) {
      const tx = -80 + i * 40;
      ctx.strokeStyle = '#d8e6ea'; ctx.lineWidth = 15; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, 96); ctx.quadraticCurveTo(tx + 8, 30, tx + Math.sin(time / 500 + i * 2) * 14, -34 - (i % 2) * 26); ctx.stroke();
      ctx.fillStyle = CORAL;
      ctx.beginPath();
      ctx.arc(tx + Math.sin(time / 500 + i * 2) * 14, -44 - (i % 2) * 26, 17, 0, Math.PI * 2);
      ctx.fill();
    }
    eye(0, -6, 7);
  } else if (id === 'crystal') {
    ctx.save();
    ctx.globalAlpha = 0.82;
    silhouette(() => {
      ctx.moveTo(-84, 16); ctx.quadraticCurveTo(-84, -92, 0, -104);
      ctx.quadraticCurveTo(84, -92, 84, 16);
      for (let i = 0; i < 6; i++) ctx.quadraticCurveTo(70 - i * 28, 44, 56 - i * 28, 16);
    });
    ctx.restore();
    ctx.strokeStyle = 'rgba(174,247,255,0.85)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const tx = -66 + i * 22;
      ctx.beginPath();
      ctx.moveTo(tx, 30);
      ctx.quadraticCurveTo(tx + Math.sin(time / 380 + i * 1.7) * 26, 84, tx + (i - 3) * 12, 136);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd6e8'; ctx.shadowColor = '#ff8fb8'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(0, -44, 20, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    eye(-30, -8, 7);
    eye(32, -8, 7);
  }
  ctx.restore();
}

// ---------- cards ----------
export function drawCard(ctx, run, card, x, y, w, h, opts = {}) {
  const def = cardDef(card.id);
  const n = cardNumbers(card, run);
  ctx.save();
  if (opts.dim) ctx.globalAlpha = 0.55;
  ctx.shadowColor = opts.selected ? CORAL : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.selected ? 26 : 12;
  ctx.shadowOffsetY = 6;
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#0d4356');
  g.addColorStop(1, '#062635');
  rr(ctx, x, y, w, h, 14);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = card.up ? 6 : 3.5;
  ctx.strokeStyle = card.up ? BRASS : '#3fa8bf';
  ctx.stroke();
  // archetype band
  ctx.save();
  rr(ctx, x, y, w, h, 14);
  ctx.clip();
  ctx.fillStyle = ARCH_COLOR[def.arch];
  ctx.fillRect(x, y, w, h * 0.17);
  ctx.restore();
  const name = def.name + (card.up ? ' +' : '');
  let nameSize = w * 0.105;
  ctx.font = `800 ${nameSize}px "Segoe UI", Arial, sans-serif`;
  while (ctx.measureText(name).width > w - 72 && nameSize > 11) {
    nameSize -= 1;
    ctx.font = `800 ${nameSize}px "Segoe UI", Arial, sans-serif`;
  }
  text(ctx, name, x + w / 2 + 15, y + h * 0.088, nameSize, '#ffffff', 'center', 800);
  // cost orb
  ctx.fillStyle = opts.unaffordable ? DANGER : '#0a5c74';
  ctx.beginPath(); ctx.arc(x + 24, y + 24, 21, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = BRASS; ctx.stroke();
  text(ctx, String(def.cost), x + 24, y + 25, 26, '#ffffff', 'center', 800);
  // icon porthole
  const cx = x + w / 2;
  const cy = y + h * 0.37;
  const pg = ctx.createRadialGradient(cx - 12, cy - 14, 6, cx, cy, w * 0.3);
  pg.addColorStop(0, '#bdf3ff');
  pg.addColorStop(1, '#0d5a73');
  ctx.fillStyle = pg;
  ctx.beginPath(); ctx.arc(cx, cy, w * 0.27, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = card.up ? BRASS : '#3d2c0c'; ctx.stroke();
  text(ctx, def.icon, cx, cy + 2, w * 0.3, INK, 'center');
  text(ctx, `${def.kind.toUpperCase()} · ${def.arch.toUpperCase()}`, cx, y + h * 0.565, w * 0.082, MUTED, 'center', 700);
  // rules text, with the live damage figure in green when boosted
  let ty = y + h * 0.65;
  for (const line of cardText(card, run)) {
    const boosted = def.dmg && line.startsWith('Deal') && n.bonus > 0;
    text(ctx, line, cx, ty, w * 0.096, boosted ? '#7dff9a' : INK, 'center', 700);
    ty += h * 0.085;
    // name the depth bonus out loud: the green figure is not magic,
    // it is the sea itself adding weight to every blow
    if (def.dmg && line.startsWith('Deal') && n.depthBonus > 0) {
      text(ctx, `▼ +${n.depthBonus} DEPTH`, cx, ty - h * 0.012, w * 0.09, '#7dff9a', 'center', 800);
      ty += h * 0.072;
    }
  }
  if (card.up) {
    ctx.save();
    ctx.translate(x + w - 44, y + h - 24);
    ctx.rotate(-0.14);
    rr(ctx, -42, -13, 84, 26, 6);
    ctx.fillStyle = BRASS;
    ctx.fill();
    text(ctx, 'FORGED +', 0, 1, 15, '#3d2c0c', 'center', 800);
    ctx.restore();
  }
  if (opts.keyLabel) text(ctx, opts.keyLabel, x + 17, y + h - 17, 16, MUTED, 'center', 700);
  ctx.restore();
}

function button(ctx, x, y, w, h, label, action, data, opts = {}) {
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = opts.dim ? 'rgba(20,60,76,0.7)' : opts.color || CORAL;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = opts.dim ? '#2e7f96' : BRASS;
  ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 24, opts.dim ? MUTED : '#ffffff', 'center', 800);
  if (!opts.dim) hit(x, y, w, h, action, data);
}

// ---------- scenes ----------
function drawTitle(ctx, run, ui, time) {
  drawSea(ctx, run, time);
  drawBathysphere(ctx, 950, 360, 150, run, time);
  text(ctx, 'THE CRUSH', 70, 150, 96, INK, 'left', 800);
  text(ctx, 'DEPTH', 70, 240, 96, BRASS, 'left', 800);
  text(ctx, 'a roguelike deckbuilder', 74, 306, 34, CYAN, 'left', 700);
  wrap(ctx, 'Dive deeper to strengthen your cards. Forge salvage into power. Vent before the hull fails.',
    330, 372, 520, 25, INK, 34);
  const chips = ['🂠 25 CARDS', '👁 11 FOES', '🗺 13 ROOMS', '⚙ 5 RELICS'];
  chips.forEach((chip, i) => {
    const x = 70 + i * 168;
    rr(ctx, x, 452, 156, 44, 10);
    ctx.fillStyle = 'rgba(6,44,60,0.9)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#3fa8bf'; ctx.stroke();
    text(ctx, chip, x + 78, 475, 19, INK, 'center', 800);
  });
  text(ctx, 'Click a card, then a foe · 1–5 cards · E end turn · M mute', 74, 540, 21, MUTED);
  text(ctx, `seed ${run.seed} — same seed, same dive`, 74, 574, 19, MUTED, 'left', 600);
  button(ctx, 70, 616, 300, 72, '▼  START THE DIVE', 'start', null, { size: 27 });
  if (ui.muted) text(ctx, '🔇 muted (M)', 1180, 40, 18, MUTED, 'right');
}

function drawMap(ctx, run, ui, time) {
  drawSea(ctx, run, time);
  drawHud(ctx, run, ui);
  text(ctx, 'DIVE CHART — 13 ROOMS TO THE SEABED', 640, 100, 30, INK, 'center', 800);
  if (run.message) text(ctx, run.message, 640, 130, 20, CYAN, 'center', 600);
  const px = (n) => 190 + n.x * 900;
  const py = (n) => 166 + n.y * 524;
  // depth ruler
  for (let layer = 0; layer < 8; layer++) {
    const y = 166 + (layer / 7) * 524;
    text(ctx, `-${400 + layer * 400}m`, 130, y, 17, MUTED, 'right', 600);
    ctx.strokeStyle = 'rgba(127,216,235,0.13)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(150, y); ctx.lineTo(1180, y); ctx.stroke();
  }
  const reach = new Set(reachableRooms(run).map((n) => n.id));
  for (const node of run.map) {
    for (const nextId of node.next) {
      const below = run.map[nextId];
      const travelled = node.visited && below.visited;
      ctx.strokeStyle = travelled ? BRASS : reach.has(nextId) && node.id === run.pos ? CORAL : 'rgba(159,211,220,0.4)';
      ctx.lineWidth = travelled ? 6 : 3;
      ctx.setLineDash(travelled || reach.has(nextId) ? [] : [7, 7]);
      ctx.beginPath();
      ctx.moveTo(px(node), py(node));
      ctx.lineTo(px(below), py(below));
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (const node of run.map) {
    const info = ROOM_TYPES[node.type];
    const r = node.type === 'boss' ? 44 : 30;
    const isReach = reach.has(node.id);
    if (isReach) {
      const pulse = r + 9 + Math.sin(time / 260) * 4;
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px(node), py(node), pulse, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = node.visited ? '#5d4517' : '#08384c';
    ctx.beginPath(); ctx.arc(px(node), py(node), r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = isReach ? 5 : 3;
    ctx.strokeStyle = isReach ? CORAL : info.color;
    ctx.stroke();
    text(ctx, info.icon, px(node), py(node) + 1, node.type === 'boss' ? 38 : 26, INK, 'center');
    if (node.id === run.pos) drawBathysphere(ctx, px(node) - 66, py(node) - 6, 25, run, time);
    if (isReach) hit(px(node) - r - 8, py(node) - r - 8, (r + 8) * 2, (r + 8) * 2, 'room', node.id);
  }
  // room labels last, shadowed, so no node below can swallow them
  ctx.save();
  ctx.shadowColor = 'rgba(2,18,28,0.95)';
  ctx.shadowBlur = 5;
  for (const node of run.map) {
    const info = ROOM_TYPES[node.type];
    const r = node.type === 'boss' ? 44 : 30;
    text(ctx, info.label, px(node), py(node) + r + 12, 14, reach.has(node.id) ? '#ffffff' : MUTED, 'center', 800);
  }
  ctx.restore();
  text(ctx, '⚔ fight   ☠ elite = relic   ⚙ forge salvage   ♨ vent pressure   ? signal   👁 boss', 640, 772, 19, MUTED, 'center', 600);
}

function drawCombat(ctx, run, ui, time) {
  drawSea(ctx, run, time);
  drawHud(ctx, run, ui);
  const c = run.combat;
  if (c.banner) text(ctx, c.banner, 640, 126, 38, DANGER, 'center', 800);
  drawBathysphere(ctx, 228, 318, 104, run, time);
  if (c.block > 0) {
    ctx.fillStyle = 'rgba(77,216,194,0.92)';
    ctx.beginPath(); ctx.arc(330, 408, 30, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    text(ctx, `🛡${c.block}`, 330, 409, 24, '#04222e', 'center', 800);
  }
  text(ctx, 'YOUR BATHYSPHERE', 228, 462, 18, MUTED, 'center', 700);
  const bossFight = c.foes.length === 1 && c.foes[0].defId === 'keelbreaker';
  const spots = bossFight ? [[905, 302, 1.2]]
    : c.foes.length === 1 ? [[915, 336, 1.16]]
    : c.foes.length === 2 ? [[700, 312, 0.9], [1002, 306, 0.95]]
    : [[610, 318, 0.76], [880, 304, 0.82], [1128, 318, 0.76]];
  c.foes.forEach((foe, i) => {
    const [x, y, s] = spots[i];
    if (foe.hp <= 0) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      drawFoe(ctx, foe, x, y + 46, s * 0.9, time);
      ctx.restore();
      text(ctx, '💀 SUNK', x, y - 60, 26, MUTED, 'center', 800);
      return;
    }
    drawFoe(ctx, foe, x, y, s, time);
    // intent pill: the number you plan around, readable across the room
    const label = INTENT_LABEL[foe.intent.kind](foe.intent.value);
    const pillW = 150;
    const pillY = Math.max(86, y - 196 * s);
    rr(ctx, x - pillW / 2, pillY, pillW, 58, 16);
    ctx.fillStyle = foe.intent.kind === 'attack' ? DANGER : foe.intent.kind === 'defend' ? '#1d7a9e' : '#7a4dd8';
    ctx.fill();
    ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffffff'; ctx.stroke();
    text(ctx, label, x, pillY + 30, 36, '#ffffff', 'center', 800);
    rr(ctx, x - 34, pillY + 62, 68, 19, 9);
    ctx.fillStyle = 'rgba(2,24,34,0.85)';
    ctx.fill();
    text(ctx, 'INTENT', x, pillY + 72, 13, MUTED, 'center', 700);
    const isBoss = foe.defId === 'keelbreaker';
    text(ctx, foe.name.toUpperCase(), x, y + (isBoss ? 140 : 128) * s, isBoss ? 34 : 24, INK, 'center', 800);
    const barW = isBoss ? 380 : 210;
    const barH = isBoss ? 26 : 18;
    const barY = y + (isBoss ? 154 : 142) * s;
    bar(ctx, x - barW / 2, barY, barW, foe.hp / foe.maxHp,
      foe.hp <= foe.maxHp * 0.3 ? DANGER : CORAL, 'rgba(255,255,255,0.14)', barH);
    text(ctx, `${Math.max(0, foe.hp)}/${foe.maxHp}`, x, barY + barH / 2, isBoss ? 22 : 18, '#ffffff', 'center', 800);
    const tags = [];
    if (foe.block > 0) tags.push(`🛡${foe.block}`);
    if (foe.vuln > 0) tags.push(`VULN ${foe.vuln}`);
    if (foe.weak > 0) tags.push(`WEAK ${foe.weak}`);
    if (foe.strength > 0) tags.push(`▲+${foe.strength}`);
    if (tags.length) text(ctx, tags.join('  '), x, isBoss ? barY + barH + 17 : y + 182 * s, 18, BRASS, 'center', 800);
    const halfW = (isBoss ? 238 : 140) * s;
    if (ui.selected >= 0) {
      ctx.strokeStyle = CORAL;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([9, 7]);
      rr(ctx, x - halfW, y - 150 * s, halfW * 2, 300 * s, 18);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    hit(x - halfW, y - 150 * s, halfW * 2, 310 * s, 'foe', i);
  });
  // floating combat text
  const now = Date.now();
  c.fx = c.fx.filter((f) => now - f.t < 1300);
  c.fx.forEach((f, i) => {
    const age = (now - f.t) / 1300;
    ctx.save();
    ctx.globalAlpha = 1 - age;
    const fx = f.kind === 'hurt' ? 228 : 900 + (i % 3 - 1) * 150;
    text(ctx, f.text, fx, 250 - age * 70 - i * 8, 34, f.kind === 'hurt' ? DANGER : f.kind === 'salvage' ? BRASS : '#7dff9a', 'center', 800);
    ctx.restore();
  });
  // energy orbs, big enough to count at a glance
  text(ctx, 'ENERGY', 140, 578, 18, MUTED, 'center', 800);
  for (let i = 0; i < c.maxEnergy; i++) {
    const x = 62 + i * 78;
    const filled = i < c.energy;
    const g = ctx.createRadialGradient(x - 10, 622, 6, x, 636, 36);
    g.addColorStop(0, filled ? '#c8fbff' : '#274b58');
    g.addColorStop(1, filled ? '#0d8aa8' : '#12303d');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, 636, 34, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = filled ? BRASS : '#2e7f96'; ctx.stroke();
    text(ctx, '⚡', x, 638, 30, filled ? '#ffffff' : MUTED, 'center');
  }
  text(ctx, `${c.energy}/${c.maxEnergy}`, 140, 694, 24, INK, 'center', 800);
  text(ctx, `TURN ${c.turn}`, 140, 728, 17, MUTED, 'center', 700);
  // deck back beside the hand
  rr(ctx, 238, 612, 74, 104, 10);
  ctx.fillStyle = '#08384c'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = BRASS; ctx.stroke();
  text(ctx, '⚓', 275, 648, 38, CYAN, 'center');
  text(ctx, `DECK ${c.draw.length}`, 275, 692, 16, INK, 'center', 800);
  // the hand
  const cw = 168;
  const ch = 232;
  const totalW = c.hand.length * cw + (c.hand.length - 1) * 10;
  const startX = 640 - totalW / 2 + 118;
  c.hand.forEach((card, i) => {
    const lift = i === ui.selected ? 38 : i === ui.hoverCard ? 24 : 0;
    const x = startX + i * (cw + 10);
    const y = H - ch - 14 - lift;
    drawCard(ctx, run, card, x, y, cw, ch, {
      selected: i === ui.selected,
      unaffordable: cardDef(card.id).cost > c.energy,
      dim: cardDef(card.id).cost > c.energy,
      keyLabel: String(i + 1),
    });
    hit(x, y, cw, ch, 'card', i);
  });
  const hintX = bossFight ? 500 : 730;
  if (ui.selected >= 0) {
    text(ctx, 'Click a foe to strike — Esc to cancel', hintX, 528, 22, CORAL, 'center', 800);
  } else if (run.pressure > run.pressureLimit) {
    text(ctx, '⚠ Pressure past the limit: hull -2 each turn. Vent!', hintX, 528, 22, DANGER, 'center', 800);
  } else if (run.pressure >= 50) {
    text(ctx, 'Gauge hot: attacks +2 damage. Ride it or vent it.', hintX, 528, 20, BRASS, 'center', 700);
  }
  button(ctx, 1096, 84, 168, 60, 'END TURN ▸', 'endturn', null, { size: 23 });
}

function drawReward(ctx, run, ui, time) {
  drawSea(ctx, run, time);
  drawHud(ctx, run, ui);
  drawBathysphere(ctx, 150, 330, 84, run, time);
  text(ctx, 'THE WATER SETTLES — CHOOSE A CARD', 690, 128, 38, INK, 'center', 800);
  text(ctx, `Salvage ⚙ ${run.salvage} in the claw. One card joins your deck of ${run.deck.length}.`, 690, 172, 22, CYAN, 'center', 600);
  if (run.message) text(ctx, run.message, 690, 206, 21, BRASS, 'center', 700);
  run.reward.forEach((id, i) => {
    const x = 330 + i * 252;
    const lift = ui.hoverCard === i ? 16 : 0;
    drawCard(ctx, run, makeCard(id), x, 240 - lift, 216, 298, { keyLabel: String(i + 1) });
    hit(x, 240 - lift, 216, 298, 'reward', i);
  });
  button(ctx, 520, 592, 340, 62, 'SKIP — TAKE +2 ⚙', 'skip', null, { color: '#1d7a9e', size: 23 });
}

function drawForge(ctx, run, ui, time) {
  drawSea(ctx, run, time);
  drawHud(ctx, run, ui);
  text(ctx, '⚙ THE FORGE — SALVAGE INTO POWER', 640, 122, 40, BRASS, 'center', 800);
  text(ctx, `You hold ⚙ ${run.salvage} salvage. Forging rivets a brass upgrade on: +3 damage, +3 block, +10 vent.`, 640, 162, 22, CYAN, 'center', 600);
  run.forge.forEach((choice, i) => {
    const x = 96 + i * 392;
    const before = makeCard(choice.id, false);
    const after = makeCard(choice.id, true);
    drawCard(ctx, run, before, x, 196, 152, 210, { dim: true });
    text(ctx, '➜', x + 176, 300, 44, BRASS, 'center', 800);
    drawCard(ctx, run, after, x + 202, 196, 152, 210, {});
    const afford = run.salvage >= FORGE_COST;
    button(ctx, x + 52, 428, 252, 56, `FORGE ⚙ ${FORGE_COST}`, 'forge', choice.uid,
      { dim: !afford, size: 24 });
  });
  if (!run.forge.length) text(ctx, 'Every card already wears brass. Spend salvage on the hull instead.', 640, 300, 26, INK, 'center', 700);
  const afford = run.salvage >= FORGE_COST;
  button(ctx, 300, 548, 420, 64, `REINFORCE HULL ⚙ ${FORGE_COST}  (+10 limit)`, 'reinforce', null,
    { dim: !afford, color: '#1d7a9e', size: 22 });
  button(ctx, 760, 548, 300, 64, 'LEAVE THE FORGE ▸', 'leave', null, { size: 23 });
  text(ctx, 'One choice per forge visit. Deeper rooms pay more salvage — and squeeze harder.', 640, 668, 20, MUTED, 'center', 600);
}

function drawChoiceRoom(ctx, run, ui, time) {
  drawSea(ctx, run, time);
  drawHud(ctx, run, ui);
  drawBathysphere(ctx, 270, 380, 120, run, time);
  const isVent = run.phase === 'vent';
  const title = isVent ? '♨ A VENTING SHELF' : run.event.title;
  const body = isVent
    ? 'A flat shelf of rock where the bathysphere can blow its tanks and breathe. Pressure is a debt; here you pay it down.'
    : run.event.text;
  text(ctx, title, 790, 190, 42, isVent ? CYAN : BRASS, 'center', 800);
  wrap(ctx, body, 790, 262, 640, 25, INK, 36);
  const choices = isVent
    ? [
        { label: 'BLOW TANKS: vent 40 pressure, repair 4', action: 'ventblow' },
        { label: 'STRIP THE SHELF: +4 salvage ⚙', action: 'ventstrip' },
      ]
    : run.event.choices.map((c, i) => ({ label: c.label, action: 'event', data: i }));
  choices.forEach((choice, i) => {
    button(ctx, 480, 380 + i * 104, 620, 78, choice.label, choice.action, choice.data, { size: 23, color: i ? '#1d7a9e' : CORAL });
  });
  text(ctx, `Pressure ${run.pressure}/${run.pressureLimit} · Hull ${run.hull}/${run.maxHull} · Salvage ⚙ ${run.salvage}`, 790, 640, 22, MUTED, 'center', 700);
}

function drawEnd(ctx, run, ui, time) {
  drawSea(ctx, run, time);
  if (run.won) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.moveTo(430, 0); ctx.lineTo(850, 0); ctx.lineTo(1080, H); ctx.lineTo(200, H);
    ctx.fill();
    ctx.restore();
  }
  drawBathysphere(ctx, 640, run.won ? 300 : 430, 128, run, time);
  text(ctx, run.won ? '☀ YOU SURFACE' : 'THE HULL FAILS', 640, 112, 64, run.won ? BRASS : DANGER, 'center', 800);
  text(ctx, run.won
    ? 'The Keelbreaker sinks behind you. Daylight, at last, through brass and glass.'
    : `The sea keeps the bathysphere at -${run.depth.toLocaleString('en-US')} m. The next dive starts smarter.`,
    640, 168, 24, INK, 'center', 600);
  const rows = [
    ['Deepest point', `-${run.depth.toLocaleString('en-US')} m`],
    ['Foes sunk', String(run.kills)],
    ['Cards forged', String(run.forged)],
    ['Hull remaining', `${run.hull}/${run.maxHull}`],
    ['Relics carried', run.relics.length ? run.relics.map((id) => relicDef(id).name).join(', ') : 'none'],
    ['SCORE', String(run.score || 0)],
  ];
  rows.forEach(([label, value], i) => {
    const y = 520 + i * 34;
    text(ctx, label, 470, y, 21, MUTED, 'right', 600);
    text(ctx, value, 500, y, 23, i === rows.length - 1 ? BRASS : INK, 'left', 800);
  });
  button(ctx, 490, 726, 300, 56, '↻ DIVE AGAIN (R)', 'restart', null, { size: 24 });
}

export function render(ctx, run, ui, time) {
  hits = [];
  if (run.phase === 'title') drawTitle(ctx, run, ui, time);
  else if (run.phase === 'map') drawMap(ctx, run, ui, time);
  else if (run.phase === 'combat') drawCombat(ctx, run, ui, time);
  else if (run.phase === 'reward') drawReward(ctx, run, ui, time);
  else if (run.phase === 'forge') drawForge(ctx, run, ui, time);
  else if (run.phase === 'vent' || run.phase === 'event') drawChoiceRoom(ctx, run, ui, time);
  else if (run.phase === 'end') drawEnd(ctx, run, ui, time);
}
