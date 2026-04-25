const $ = id => document.getElementById(id);
const vid = $('vid');
const bgC = $('bgCanvas'), fxC = $('fxCanvas'), drawC = $('drawCanvas');
const bgX = bgC.getContext('2d');
const fxX = fxC.getContext('2d');
const drX = drawC.getContext('2d');

let W = 0, H = 0;
let mode = 'play'; // play | shapes | write
let hands = [];
let fps = 0, fpsCount = 0, fpsTimer = 0;
let t = 0; // global time tick

// ── Particles & Ripples
let particles = [], ripples = [];

// ── Draw mode state
let drawPaths = [], activePath = null, penDown = false;
let wristXHistory = [], shakeReversals = 0, lastShakeDir = 0;
let shakeCooldown = 0;
let drawHue = 0;

// ── Pinch cool-down per hand
let pinchCooldown = [0,0];

// ── Audio
let audioCtx = null, humOsc = null, humGain = null;

// ── Toast timer
let toastTimeout = null;

// ── Hand velocity
let prevWristPos = [];
let handVelocity = 0;

// ══════════════════════════════════════════════════════════
//  RESIZE
// ══════════════════════════════════════════════════════════
function resize(){
  W = window.innerWidth; H = window.innerHeight;
  [bgC,fxC,drawC].forEach(c=>{c.width=W;c.height=H});
  initMatrix();
}
window.addEventListener('resize', resize);

// ══════════════════════════════════════════════════════════
//  AUDIO
// ══════════════════════════════════════════════════════════
function initAudio(){
  if(audioCtx) return;
  audioCtx = new (window.AudioContext||window.webkitAudioContext)();
  humOsc = audioCtx.createOscillator();
  humGain = audioCtx.createGain();
  humGain.gain.value = 0;
  humOsc.type = 'sine';
  humOsc.frequency.value = 80;
  humOsc.connect(humGain);
  humGain.connect(audioCtx.destination);
  humOsc.start();
}
function playZap(){
  if(!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type='sawtooth';
  o.frequency.setValueAtTime(700, audioCtx.currentTime);
  o.frequency.exponentialRampToValueAtTime(30, audioCtx.currentTime+.12);
  g.gain.setValueAtTime(.35, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime+.12);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime+.13);
}
function playPop(){
  if(!audioCtx) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type='sine';
  const f = 320+Math.random()*120;
  o.frequency.setValueAtTime(f, audioCtx.currentTime);
  o.frequency.exponentialRampToValueAtTime(f*.5, audioCtx.currentTime+.08);
  g.gain.setValueAtTime(.3, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(.001, audioCtx.currentTime+.08);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime+.09);
}
function setHum(freq, vol){
  if(!audioCtx||!humOsc) return;
  humOsc.frequency.setTargetAtTime(freq, audioCtx.currentTime, .05);
  humGain.gain.setTargetAtTime(vol, audioCtx.currentTime, .05);
}

// ══════════════════════════════════════════════════════════
//  MATRIX RAIN
// ══════════════════════════════════════════════════════════
let drops = [], matrixCols = 0, matrixHue = 0;
function initMatrix(){
  const col = Math.floor(W/15);
  matrixCols = col;
  drops = Array.from({length:col}, ()=>Math.random()*H/15|0);
}
function drawMatrix(vel){
  const speed = 1 + vel*3;
  const fade = Math.min(.22, .08 + vel*.25);
  bgX.globalCompositeOperation='destination-out';
  bgX.fillStyle=`rgba(0,0,0,${fade})`;
  bgX.fillRect(0,0,W,H);
  bgX.globalCompositeOperation='source-over';
  matrixHue = (matrixHue + .4)%360;
  bgX.fillStyle=`hsla(${matrixHue},100%,70%,.78)`;
  bgX.font=`${15}px 'DM Mono',monospace`;
  for(let i=0;i<matrixCols;i++){
    const char = String.fromCharCode(0x30A0+Math.random()*96|0);
    bgX.fillText(char, i*15, drops[i]*15);
    if(drops[i]*15>H && Math.random()>.975) drops[i]=0;
    drops[i] += speed*.35;
  }
}

// ══════════════════════════════════════════════════════════
//  PARTICLES & RIPPLES
// ══════════════════════════════════════════════════════════
function spawnParticles(x,y,count,color){
  for(let i=0;i<count;i++){
    const a = Math.random()*Math.PI*2;
    const s = 1.5+Math.random()*4;
    particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-2,life:45,maxLife:45,color,r:3+Math.random()*3});
  }
}
function spawnRipple(x,y,color){
  ripples.push({x,y,r:0,maxR:90,life:1,color});
}
function drawParticles(){
  fxX.save();
  fxX.globalCompositeOperation='screen';
  fxX.shadowBlur=0;
  particles = particles.filter(p=>{
    p.x+=p.vx; p.y+=p.vy; p.vy+=.15; p.life--;
    const a=p.life/p.maxLife;
    p.r*=.985;
    fxX.globalAlpha=a*.9;
    fxX.fillStyle=p.color;
    fxX.beginPath();
    fxX.arc(p.x,p.y,Math.max(.2,p.r*a),0,Math.PI*2);
    fxX.fill();
    return p.life>0;
  });
  fxX.restore();
}
function drawRipples(){
  fxX.save();
  fxX.globalCompositeOperation='screen';
  fxX.shadowBlur=0;
  ripples = ripples.filter(r=>{
    r.r += (r.maxR-r.r)*.06+.8;
    r.life -= .025;
    if(r.life<=0) return false;
    const a=r.life*.65;
    [1,1.45].forEach(m=>{
      fxX.globalAlpha=a*(1/m);
      fxX.strokeStyle=r.color;
      fxX.lineWidth=2;
      fxX.beginPath();
      fxX.arc(r.x,r.y,r.r*m,0,Math.PI*2);
      fxX.stroke();
    });
    return true;
  });
  fxX.restore();
}

// ══════════════════════════════════════════════════════════
//  LANDMARK UTILS
// ══════════════════════════════════════════════════════════
function lm(hand, idx){ return {x:(1-hand[idx].x)*W, y:hand[idx].y*H}; }
function dist(a,b){ return Math.hypot(a.x-b.x,a.y-b.y); }
function normDist(hand,a,b){ return Math.hypot(hand[a].x-hand[b].x,hand[a].y-hand[b].y); }
function palmSize(hand){ return normDist(hand,0,9); }
function fingerSpread(hand){
  const tips=[4,8,12,16,20];
  const cen=hand[9];
  return tips.reduce((s,i)=>s+Math.hypot(hand[i].x-cen.x,hand[i].y-cen.y),0)/5;
}
function isFingerExtended(hand, tip, pip){
  return hand[tip].y < hand[pip].y - .02;
}
function countExtended(hand){
  const pairs=[[8,6],[12,10],[16,14],[20,18]];
  return pairs.filter(([t,p])=>isFingerExtended(hand,t,p)).length;
}

// ══════════════════════════════════════════════════════════
//  TOAST
// ══════════════════════════════════════════════════════════
function showToast(msg){
  const el=$('toastInner');
  el.textContent=msg;
  el.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout=setTimeout(()=>el.classList.remove('show'),1600);
}

// ══════════════════════════════════════════════════════════
//  GESTURE LABEL
// ══════════════════════════════════════════════════════════
function setGest(label, active=false){
  $('gestLabel').textContent = label;
  $('gestDot').className = active?'on':'';
}

// ══════════════════════════════════════════════════════════
//  LIGHTNING BOLT
// ══════════════════════════════════════════════════════════
function drawLightning(ctx, x1,y1,x2,y2,segs=8){
  ctx.beginPath();
  ctx.moveTo(x1,y1);
  const dx=(x2-x1)/segs, dy=(y2-y1)/segs;
  for(let i=1;i<segs;i++){
    const rx=(Math.random()-.5)*30, ry=(Math.random()-.5)*30;
    ctx.lineTo(x1+dx*i+rx, y1+dy*i+ry);
  }
  ctx.lineTo(x2,y2);
}

// ══════════════════════════════════════════════════════════
//  PLAY MODE RENDER
// ══════════════════════════════════════════════════════════
const PLAY_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [0,9],[9,10],[10,11],[11,12],
  [0,13],[13,14],[14,15],[15,16],
  [0,17],[17,18],[18,19],[19,20],
  [5,9],[9,13],[13,17]
];
const TIP_IDS=[4,8,12,16,20];

function renderPlay(){
  fxX.save();
  fxX.globalCompositeOperation='source-over';

  if(hands.length===0){
    setGest('No hand detected', false);
    fxX.restore();
    return;
  }

  let anyPinch=false;
  hands.forEach((hand,hi)=>{
    const hue = (t*0.9 + hi*140)%360;

    // ── Skeleton bones
    fxX.lineCap='round';
    PLAY_CONNECTIONS.forEach(([a,b])=>{
      const pa=lm(hand,a), pb=lm(hand,b);
      const g=fxX.createLinearGradient(pa.x,pa.y,pb.x,pb.y);
      g.addColorStop(0,`hsla(${hue},100%,68%,1)`);
      g.addColorStop(1,`hsla(${(hue+70)%360},100%,68%,1)`);
      fxX.strokeStyle=g;
      fxX.lineWidth=2.8;
      fxX.shadowBlur=12;
      fxX.shadowColor=`hsl(${hue},100%,72%)`;
      fxX.beginPath();
      fxX.moveTo(pa.x,pa.y);
      fxX.lineTo(pb.x,pb.y);
      fxX.stroke();
    });

    // ── Fingertip blobs + sparkle trails
    TIP_IDS.forEach((tid,i)=>{
      const p=lm(hand,tid);
      const bHue=(hue+i*30)%360;
      const radius=6+Math.sin(t*.1+i*1.3)*2;
      fxX.shadowBlur=28;
      fxX.shadowColor=`hsl(${bHue},100%,72%)`;
      fxX.fillStyle=`hsl(${bHue},100%,78%)`;
      fxX.beginPath();
      fxX.arc(p.x,p.y,radius,0,Math.PI*2);
      fxX.fill();
      // Sparkle trail
      if(Math.random()<.5){
        const angle=Math.random()*Math.PI*2;
        const r=6+Math.random()*20;
        particles.push({
          x:p.x+Math.cos(angle)*r*.4,
          y:p.y+Math.sin(angle)*r*.4,
          vx:(Math.random()-.5)*.7,
          vy:-Math.random()*1.2-.3,
          life:32, maxLife:32,
          color:`hsl(${bHue},100%,85%)`,
          r:1.8+Math.random()*2
        });
      }
    });

    // ── Pinch detection
    if(pinchCooldown[hi]>0) pinchCooldown[hi]--;
    const pd=normDist(hand,4,8);
    if(pd<.06 && pinchCooldown[hi]===0){
      anyPinch=true;
      const thumb=lm(hand,4), idx=lm(hand,8);
      const mx=(thumb.x+idx.x)/2, my=(thumb.y+idx.y)/2;
      spawnRipple(mx,my,`hsl(${hue},100%,72%)`);
      spawnParticles(mx,my,20,`hsl(${hue},100%,72%)`);
      playZap();
      showToast('⚡ Pinch');
      pinchCooldown[hi]=26;
    }
  });

  // Reset shadow before two-hand section
  fxX.shadowBlur=0;

  // ── Two-hand interactions
  if(hands.length===2){
    const h0=hands[0], h1=hands[1];
    const tips0=TIP_IDS.map(i=>lm(h0,i));
    const tips1=TIP_IDS.map(i=>lm(h1,i));

    // Gradient connector lines between matching tips
    tips0.forEach((p,i)=>{
      const q=tips1[i];
      const hA=(t*.9)%360, hB=(t*.9+180)%360;
      const g=fxX.createLinearGradient(p.x,p.y,q.x,q.y);
      g.addColorStop(0,`hsla(${hA},100%,72%,.45)`);
      g.addColorStop(1,`hsla(${hB},100%,72%,.45)`);
      fxX.strokeStyle=g;
      fxX.lineWidth=1.8;
      fxX.shadowBlur=6;
      fxX.shadowColor=`hsl(${hA},100%,72%)`;
      fxX.beginPath(); fxX.moveTo(p.x,p.y); fxX.lineTo(q.x,q.y); fxX.stroke();

      // Lightning between close tips
      if(dist(p,q)<130){
        fxX.strokeStyle=`rgba(240,255,200,.95)`;
        fxX.lineWidth=1.5;
        fxX.shadowBlur=22;
        fxX.shadowColor='rgba(255,255,200,1)';
        drawLightning(fxX,p.x,p.y,q.x,q.y);
        fxX.stroke();
      }
    });

    // Rotating wireframe mandala at centroid of all 10 tips
    const allTips=[...tips0,...tips1];
    const cx=allTips.reduce((s,p)=>s+p.x,0)/10;
    const cy=allTips.reduce((s,p)=>s+p.y,0)/10;
    fxX.shadowBlur=10;
    fxX.shadowColor=`hsl(${(t*.7)%360},100%,72%)`;
    fxX.strokeStyle=`hsla(${(t*.7)%360},100%,75%,.5)`;
    fxX.lineWidth=1;
    fxX.save();
    fxX.translate(cx,cy);
    fxX.rotate(t*.02);
    allTips.forEach((p,i)=>{
      allTips.forEach((q,j)=>{
        if(i>=j) return;
        fxX.beginPath();
        fxX.moveTo(p.x-cx,p.y-cy);
        fxX.lineTo(q.x-cx,q.y-cy);
        fxX.stroke();
      });
    });
    fxX.restore();

    // Hum oscillator pitch scales with inter-hand distance
    const d=dist(lm(hands[0],0),lm(hands[1],0));
    setHum(80+Math.min(d,380)*.75, .09);
    setGest('🙌 Two Hands', true);
  } else {
    setHum(80,0);
    if(!anyPinch) setGest('✋ Play Mode', false);
  }

  // Always clean up state
  fxX.shadowBlur=0;
  fxX.globalAlpha=1;
  fxX.restore();
}

// ══════════════════════════════════════════════════════════
//  SHAPES MODE
// ══════════════════════════════════════════════════════════
let lastShape='', shapeCooldown=0;

function renderShapes(){
  fxX.save();
  if(hands.length<2){ setGest('Need both hands'); fxX.restore(); return; }
  if(shapeCooldown>0) shapeCooldown--;
  const h0=hands[0], h1=hands[1];
  const wrist0=lm(h0,0), wrist1=lm(h1,0);
  const palmsClose = Math.hypot(h0[0].x-h1[0].x, h0[0].y-h1[0].y) < .35;
  const spread0=fingerSpread(h0), spread1=fingerSpread(h1);
  const bothOpen=spread0>.09&&spread1>.09;
  const bothFisted=spread0<.09&&spread1<.09;

  // HEART
  if(palmsClose && bothOpen){
    if(shapeCooldown===0&&lastShape!=='heart'){
      playPop(); showToast('♥ Heart'); lastShape='heart'; shapeCooldown=30;
    }
    const cx=(wrist0.x+wrist1.x)/2, cy=(wrist0.y+wrist1.y)/2;
    const scale=60+Math.sin(t*.08)*4;
    fxX.save();
    fxX.translate(cx,cy);
    const g=fxX.createRadialGradient(0,-10,4,0,0,scale*1.3);
    g.addColorStop(0,'rgba(255,107,202,.95)');
    g.addColorStop(.6,'rgba(255,107,202,.7)');
    g.addColorStop(1,'rgba(255,107,202,0)');
    fxX.fillStyle=g;
    fxX.strokeStyle='rgba(255,150,220,.9)';
    fxX.lineWidth=2.5;
    fxX.shadowBlur=30; fxX.shadowColor=`rgba(255,107,202,1)`;
    fxX.beginPath();
    for(let ti=0;ti<200;ti++){
      const theta=(ti/200)*Math.PI*2;
      const hx=16*Math.pow(Math.sin(theta),3);
      const hy=-(13*Math.cos(theta)-5*Math.cos(2*theta)-2*Math.cos(3*theta)-Math.cos(4*theta));
      const px=hx*(scale/16), py=hy*(scale/16);
      ti===0?fxX.moveTo(px,py):fxX.lineTo(px,py);
    }
    fxX.closePath();
    fxX.fill(); fxX.stroke();
    // Inner shine
    fxX.globalAlpha=.35;
    fxX.fillStyle='rgba(255,255,255,.6)';
    fxX.beginPath();
    for(let ti=0;ti<80;ti++){
      const theta=(ti/80)*Math.PI*2;
      const hx=16*Math.pow(Math.sin(theta),3)*.45;
      const hy=-(13*Math.cos(theta)-5*Math.cos(2*theta)-2*Math.cos(3*theta)-Math.cos(4*theta))*.45;
      const px=hx*(scale/16)-4, py=hy*(scale/16)-4;
      ti===0?fxX.moveTo(px,py):fxX.lineTo(px,py);
    }
    fxX.closePath(); fxX.fill();
    fxX.globalAlpha=1;
    fxX.restore();
    setGest('♥ Heart', true);
  }
  // PEACE (single hand check – h0)
  else if(hands.length>=1){
    const hand=h0;
    const ext8=isFingerExtended(hand,8,6);
    const ext12=isFingerExtended(hand,12,10);
    const ext16=!isFingerExtended(hand,16,14);
    const ext20=!isFingerExtended(hand,20,18);
    if(ext8&&ext12&&ext16&&ext20 && !palmsClose && shapeCooldown===0){
      if(lastShape!=='peace'){ playPop(); showToast('✌ Peace'); lastShape='peace'; shapeCooldown=30; }
      const cx=lm(hand,9).x, cy=lm(hand,9).y;
      const r=55;
      fxX.strokeStyle='rgba(255,107,202,.9)';
      fxX.lineWidth=3; fxX.shadowBlur=20; fxX.shadowColor='rgba(255,107,202,1)';
      fxX.beginPath(); fxX.arc(cx,cy,r,0,Math.PI*2); fxX.stroke();
      // Three lines
      [[0,1],[-.5,.86],[.5,.86]].forEach(([sx,sy])=>{
        fxX.beginPath(); fxX.moveTo(cx,cy); fxX.lineTo(cx+sx*r,cy+sy*r); fxX.stroke();
      });
      fxX.shadowBlur=0;
      setGest('✌ Peace', true);
    }
    // STAR BURST
    else if(bothFisted && shapeCooldown===0){
      if(lastShape!=='star'){ playZap(); showToast('💥 Star Burst!'); lastShape='star'; shapeCooldown=30;
        const cx=(wrist0.x+wrist1.x)/2, cy=(wrist0.y+wrist1.y)/2;
        spawnParticles(cx,cy,25,'rgba(255,220,80,1)');
      }
      const cx=(wrist0.x+wrist1.x)/2, cy=(wrist0.y+wrist1.y)/2;
      const pts=8, outer=80, inner=35;
      fxX.save(); fxX.translate(cx,cy); fxX.rotate(t*.025);
      const sg=fxX.createRadialGradient(0,0,inner*.3,0,0,outer);
      sg.addColorStop(0,'rgba(255,255,255,1)');
      sg.addColorStop(.4,'rgba(255,200,60,.9)');
      sg.addColorStop(1,'rgba(255,200,60,0)');
      fxX.fillStyle=sg;
      fxX.shadowBlur=35; fxX.shadowColor='rgba(255,220,80,1)';
      fxX.beginPath();
      for(let i=0;i<pts*2;i++){
        const a=(i/pts)*Math.PI, r=i%2===0?outer:inner;
        i===0?fxX.moveTo(Math.cos(a)*r,Math.sin(a)*r):fxX.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      fxX.closePath(); fxX.fill();
      fxX.restore();
      setGest('💥 Star Burst!', true);
    } else {
      if(!['heart','peace','star'].includes(lastShape)) lastShape='';
      setGest('Show a gesture',false);
    }
  }
  fxX.shadowBlur=0;
  fxX.globalAlpha=1;
  fxX.restore();
}

// ══════════════════════════════════════════════════════════
//  WRITE MODE
// ══════════════════════════════════════════════════════════
function renderWrite(){
  if(hands.length===0){ setGest('No hand detected'); return; }
  const hand=hands[0];
  const wrist=lm(hand,0);
  const tip=lm(hand,8);

  // Shake detection
  const wx=hand[0].x;
  wristXHistory.push(wx);
  if(wristXHistory.length>30) wristXHistory.shift();
  if(shakeCooldown>0) shakeCooldown--;

  // Count reversals
  if(wristXHistory.length>=3){
    let revs=0, dir=0;
    for(let i=1;i<wristXHistory.length;i++){
      const d=wristXHistory[i]-wristXHistory[i-1];
      const nd=d>0?1:(d<0?-1:0);
      if(nd!==0 && nd!==dir && dir!==0) revs++;
      if(nd!==0) dir=nd;
    }
    shakeReversals=revs;
    const prog=Math.min(revs/6,1);
    const dash=94.25*(1-prog);
    $('shakeFill').style.strokeDashoffset=dash;
    const hue=200+prog*60;
    $('shakeFill').style.stroke=`hsl(${hue},100%,65%)`;
    $('shakeRingWrap').classList.toggle('show', prog>0);

    if(revs>=6 && shakeCooldown===0){
      // Check open palm
      const ext=countExtended(hand);
      if(ext>=3){
        drawPaths=[]; activePath=null; penDown=false;
        drX.clearRect(0,0,W,H);
        playPop(); showToast('🌊 Canvas cleared');
        shakeCooldown=60; wristXHistory=[];
        shakeReversals=0;
      }
    }
  }

  // Pen logic
  const pinchDist=normDist(hand,4,8);
  const tipFromPalm=normDist(hand,8,0);

  if(pinchDist<.06){
    // pen up
    if(penDown && activePath && activePath.length>1){
      drawPaths.push({pts:activePath, hue:drawHue, done:true});
    }
    activePath=null; penDown=false;
    setGest('✊ Pen Up',false);
  } else if(tipFromPalm>.17){
    // pen down
    penDown=true;
    if(!activePath){ activePath=[]; drawHue=(drawHue+15)%360; }
    activePath.push({x:tip.x,y:tip.y});
    setGest('✏ Drawing',true);
    // Cursor
    fxX.globalCompositeOperation='screen';
    fxX.globalAlpha=.6+Math.sin(t*.2)*.2;
    fxX.strokeStyle=`hsl(${drawHue},100%,70%)`;
    fxX.lineWidth=2; fxX.shadowBlur=16; fxX.shadowColor=`hsl(${drawHue},100%,70%)`;
    fxX.beginPath(); fxX.arc(tip.x,tip.y,12,0,Math.PI*2); fxX.stroke();
    fxX.globalAlpha=1; fxX.shadowBlur=0;
  } else {
    if(penDown && activePath && activePath.length>1){
      drawPaths.push({pts:activePath, hue:drawHue, done:true});
    }
    activePath=null; penDown=false;
    setGest('☝ Lift to draw',false);
  }

  // Render draw canvas
  drX.clearRect(0,0,W,H);
  const allPaths=[...drawPaths];
  if(activePath && activePath.length>1) allPaths.push({pts:activePath,hue:drawHue,done:false});
  allPaths.forEach(path=>{
    if(path.pts.length<2) return;
    drX.save();
    drX.strokeStyle=`hsl(${path.hue},100%,70%)`;
    drX.lineWidth=4.5;
    drX.lineCap='round'; drX.lineJoin='round';
    drX.shadowBlur=18; drX.shadowColor=`hsl(${path.hue},100%,70%)`;
    drX.globalCompositeOperation='source-over';
    drX.beginPath();
    drX.moveTo(path.pts[0].x,path.pts[0].y);
    for(let i=1;i<path.pts.length-1;i++){
      const mx=(path.pts[i].x+path.pts[i+1].x)/2;
      const my=(path.pts[i].y+path.pts[i+1].y)/2;
      drX.quadraticCurveTo(path.pts[i].x,path.pts[i].y,mx,my);
    }
    drX.lineTo(path.pts[path.pts.length-1].x,path.pts[path.pts.length-1].y);
    drX.stroke();
    drX.restore();
  });
}

// ══════════════════════════════════════════════════════════
//  RENDER LOOP
// ══════════════════════════════════════════════════════════
let lastFpsTime=performance.now();

function render(){
  t++;
  fxX.clearRect(0,0,W,H);

  // Hand velocity
  if(hands.length>0){
    const w=lm(hands[0],0);
    if(prevWristPos.length>0){
      handVelocity=Math.hypot(w.x-prevWristPos[0],w.y-prevWristPos[1])/W;
    }
    prevWristPos=[w.x,w.y];
  } else {
    handVelocity*=.9;
  }

  // Matrix
  drawMatrix(handVelocity);

  // Mode
  fxX.shadowBlur=0;
  if(mode==='play') renderPlay();
  else if(mode==='shapes') renderShapes();
  else if(mode==='write') renderWrite();

  // Particles & ripples
  drawParticles();
  drawRipples();
  // Ensure clean state for next frame
  fxX.globalCompositeOperation='source-over';
  fxX.globalAlpha=1;
  fxX.shadowBlur=0;

  // FPS
  fpsCount++;
  const now=performance.now();
  if(now-lastFpsTime>=1000){
    fps=fpsCount;
    $('fpsVal').textContent=fps;
    $('camDot').className=fps>5?'live':'';
    fpsCount=0; lastFpsTime=now;
  }

  requestAnimationFrame(render);
}

// ══════════════════════════════════════════════════════════
//  MEDIAPIPE
// ══════════════════════════════════════════════════════════
async function initCamera(){
  const stream = await navigator.mediaDevices.getUserMedia({
    video:{width:{ideal:1920},height:{ideal:1080},frameRate:{ideal:30}}
  });
  vid.srcObject=stream;
  await new Promise(r=>vid.onloadedmetadata=r);
  vid.play();

  const mpHands = new Hands({locateFile:f=>`https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`});
  mpHands.setOptions({
    maxNumHands:2,
    modelComplexity:1,
    minDetectionConfidence:.72,
    minTrackingConfidence:.72
  });
  mpHands.onResults(results=>{
    hands = results.multiHandLandmarks||[];
    $('handVal').textContent=hands.length;
  });

  const cam = new Camera(vid,{
    onFrame:async()=>{ await mpHands.send({image:vid}); },
    width:1280, height:720
  });
  cam.start();
}

// ══════════════════════════════════════════════════════════
//  MODE SWITCHING
// ══════════════════════════════════════════════════════════
const modeColors = {play:'#7cffc4',shapes:'#ff6bca',write:'#6bb5ff'};
const modeHelp = {
  play:{title:'Play Mode',text:'👆 Move fingers for trails\n🤏 Pinch to spark lightning\n🙌 Both hands for mandala & hum'},
  shapes:{title:'Shapes Mode',text:'🤲 Both hands together → ♥ Heart\n✌ Index+middle up → Peace\n✊ Both fists → 💥 Star Burst'},
  write:{title:'Write Mode',text:'☝ Extend index → Draw\n🤏 Pinch → Pen Up\n🤚 Shake open hand → Clear'}
};

document.querySelectorAll('.mode-btn').forEach(btn=>{
  btn.addEventListener('click',()=>{
    mode=btn.dataset.mode;
    document.querySelectorAll('.mode-btn').forEach(b=>b.classList.remove('active'));
    btn.classList.add('active');
    document.documentElement.style.setProperty('--mode-color',modeColors[mode]);
    $('writeControls').className = mode==='write'?'show':'';
    if(mode!=='write'){ drX.clearRect(0,0,W,H); drawPaths=[]; activePath=null; }
    const h=modeHelp[mode];
    $('helpTitle').textContent=h.title;
    $('helpText').innerHTML=h.text.replace(/\n/g,'<br>');
    lastShape=''; shapeCooldown=0;
    setGest('Awaiting gesture…',false);
  });
});

// ── Clear canvas button
$('clearBtn').addEventListener('click',()=>{
  drX.clearRect(0,0,W,H); drawPaths=[]; activePath=null; playPop(); showToast('🗑 Canvas cleared');
});

// ══════════════════════════════════════════════════════════
//  ENTRY POINT
// ══════════════════════════════════════════════════════════
$('enterBtn').addEventListener('click',async()=>{
  initAudio();
  $('splash').classList.add('hidden');
  resize();
  render();
  try {
    await initCamera();
  } catch(e){
    showToast('⚠ Camera error');
    console.error(e);
  }
});

// Initial help text
$('helpTitle').textContent=modeHelp.play.title;
$('helpText').innerHTML=modeHelp.play.text.replace(/\n/g,'<br>');