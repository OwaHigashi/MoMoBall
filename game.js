'use strict'

const field = document.querySelector('#game')
const hud = document.querySelector('#score')
const pause = document.querySelector('#pause')
const sound = document.querySelector('#sound')
const movie = document.querySelector('#movie')
const buttons = [...document.querySelectorAll('[data-side]')]
const portrait = matchMedia('(max-aspect-ratio:4/5)')
const g = field.getContext('2d')
g.scale(3,3)
g.imageSmoothingEnabled = false
const load = src => {
  const img = new Image()
  img.src = src
  return img
}
const fruits = load('fruit.png'), rings = load('rings.png')
const ink = '#1a0f3b', cream = '#fff9d4', gold = '#ffda4b', pink = '#ff7ba3'
const targets = [
  [107,76,20],[58,110,17],[156,110,17],
  [107,150,17],[49,186,16],[165,186,16]
].map(([x,y,r])=>({x,y,r,hit:0}))
const stars = [77,107,137].map(x=>({x,y:36,lit:false}))
const bats = [1,-1].map(dir=>({dir,x:107-50*dir,y:290,angle:.48,omega:0}))
let mode = 'ready', score = 0, lives = 3, best = 0, clock = 0
let ball, wait, audio, filmTimeout, previousMode
let effects = [], trail = [], muted = false
const held = new Map()
try { best = Number(localStorage.getItem('momoball.best')) || 0 } catch {}

function beep(hz,end,t,volume=.036,type='square') {
  if (!audio || muted) return
  const osc=audio.createOscillator(), gain=audio.createGain(), now=audio.currentTime
  osc.type=type
  osc.frequency.setValueAtTime(hz,now)
  osc.frequency.exponentialRampToValueAtTime(end,now+t)
  gain.gain.setValueAtTime(volume,now)
  gain.gain.exponentialRampToValueAtTime(.0001,now+t)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(now+t)
}
function unlock() {
  try {
    audio ??= new AudioContext()
    if (audio.state==='suspended') audio.resume()
  } catch {}
}
function resetBall() {
  ball={x:217,y:266,vx:0,vy:0,lane:true,idle:0,launching:true,angle:0}
  trail=[]
  effects=[]
  for (const bat of bats) { bat.angle=.48; bat.omega=0; bat.stroke=false }
}
resetBall()

function launch() {
  if (mode==='lost') {
    score=0
    lives=3
    stars.forEach(star=>star.lit=false)
    resetBall()
    drawHUD()
  }
  mode='play'
  ball.vy=-585-Math.random()*80
  beep(120,960,.28)
}
function pauseGame() {
  if (mode==='paused') {
    mode=previousMode
  } else if (mode==='play'||mode==='next') {
    previousMode=mode
    mode='paused'
    held.clear()
  } else return
  const paused=mode==='paused'
  pause.setAttribute('aria-label',paused?'再開':'一時停止')
  pause.title=pause.getAttribute('aria-label')+' (P)'
  pause.querySelector('path').setAttribute('d', paused ?
    'M3 2h2v1h2v1h2v1h2v1h2v1h2v2h-2v1h-2v1H9v1H7v1H5v1H3z' :
    'M3 2h4v12H3zM9 2h4v12H9z')
}
function endMovie() {
  if (mode!=='movie') return
  clearTimeout(filmTimeout)
  movie.pause()
  movie.hidden=true
  mode='lost'
}
function gameOver() {
  mode='movie'
  held.clear()
  movie.hidden=false
  movie.currentTime=0
  movie.muted=true
  filmTimeout=setTimeout(endMovie,9000)
  movie.play().catch(showPoster)
}
function showPoster() {
  if (mode!=='movie') return
  clearTimeout(filmTimeout)
  filmTimeout=setTimeout(endMovie,3000)
}
movie.onended=endMovie
movie.onerror=showPoster
movie.onpointerdown=()=>{ if (movie.currentTime>1) endMovie() }
movie.ontimeupdate=()=>{
  if (mode==='movie' && movie.currentTime>.7 && movie.currentTime<5.6)
    beep(80+Math.random()*130,34,.24,.07,'sawtooth')
}

function press(id,side) {
  if (mode==='movie') return
  unlock()
  if (mode==='ready'||mode==='lost'||mode==='next') launch()
  else if (mode==='paused') pauseGame()
  else if (side!==undefined) {
    held.set(id,side)
    // Even a touch released between frames gets a full upstroke.
    bats.forEach((bat,i)=>{ if (side===2 || i===side) bat.stroke=true })
  }
}
function down(side) {
  for (const value of held.values()) if (value===side || value===2) return true
  return false
}
function bindTouch(el,side) {
  el.onpointerdown=e=>{
    if (e.button!==0) return
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    const rect=el.getBoundingClientRect()
    press(e.pointerId,side ?? Number(e.clientX>rect.left+rect.width/2))
  }
  el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>held.delete(e.pointerId)
}
buttons.forEach((btn,i)=>{
  bindTouch(btn,i)
  btn.onclick=e=>{
    if (e.detail) return
    press('assist'+i,i)
    setTimeout(()=>held.delete('assist'+i),125)
  }
})
bindTouch(field)
document.body.onpointerdown=e=>{
  if (e.target.closest('button,canvas#game,video')) return
  document.body.setPointerCapture(e.pointerId)
  press(e.pointerId,Number(e.clientX>innerWidth/2))
}
document.body.onlostpointercapture=e=>held.delete(e.pointerId)
pause.onclick=()=>{ unlock(); pauseGame() }
sound.onclick=()=>{
  unlock()
  muted=!muted
  sound.setAttribute('aria-pressed',String(!muted))
  beep(500,920,.14)
}
const keys={ArrowLeft:0,ArrowRight:1,KeyA:0,KeyD:1,Space:2,Enter:2}
window.onkeydown=e=>{
  if (e.code==='KeyP'||e.code==='Escape') {
    if (!e.repeat) mode==='movie'?endMovie():pauseGame()
  } else if (e.code==='KeyM'&&!e.repeat) sound.click()
  else if (Object.hasOwn(keys,e.code)) {
    if (e.target.tagName==='BUTTON'&&e.code==='Enter') return
    e.preventDefault()
    if (!e.repeat) press(e.code,keys[e.code])
  }
}
window.onkeyup=e=>held.delete(e.code)
window.onblur=()=>{
  held.clear()
  if (mode==='play'||mode==='next') pauseGame()
}
document.onvisibilitychange=()=>{ if (document.hidden) window.onblur() }

// The table is measured in artwork pixels. Each rail segment is a capsule.
const rails=[]
function rail(points,r=0,k=.62,boost=0) {
  for (let i=1;i<points.length;i++) {
    const [x,y]=points[i-1], [u,v]=points[i]
    const dx=u-x,dy=v-y
    rails.push({x,y,dx,dy,len:dx*dx+dy*dy,r,k,boost})
  }
}
const arch=[]
for (let i=0;i<=64;i++) {
  const a=Math.PI*(1+i/64)
  arch.push([122+110*Math.cos(a),98+86*Math.sin(a)])
}
rail(arch,0,.22)
rail([[12,98],[12,260]])
rail([[232,98],[232,321]])
rail([[202,90],[202,320]],3)
for (const dir of [-1,1]) {
  const mirror=pts=>pts.map(([x,y])=>[107+dir*(x-107),y])
  rail(mirror([[12,260],[57,290]]),3,.31)
  rail(mirror([[36,88],[37,77],[42,66],[50,57],[58,52]]),3)
  rail(mirror([[37,222],[68,263]]),3,.82,86)
  rail(mirror([[68,263],[37,246],[37,222]]),3,.5)
}
const R=7.5
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
function bounce(x,y,r,k,boost=0,bat=null) {
  const b=ball, dx=b.x-x, dy=b.y-y, dist2=dx*dx+dy*dy
  if (dist2>=(R+r)**2) return false
  const d=Math.sqrt(dist2)||.001, nx=dx/d, ny=dy/d
  b.x=x+nx*(R+r)
  b.y=y+ny*(R+r)
  const normalSpeed=nx*b.vx+ny*b.vy
  // Relative impact speed includes the velocity of the rotating flipper.
  const moving=bat ? bat.omega*bat.dir*((x-bat.x)*ny-(y-bat.y)*nx) : 0
  const impact=moving-normalSpeed
  if (impact<=0) return false
  const impulse=(1+k)*impact+boost
  b.vx+=nx*impulse
  b.vy+=ny*impulse
  if (bat && bat.omega<0 && ny<0) {
    b.vy=Math.min(b.vy,-365)
    b.vx+=bat.dir*48
  }
  if (impact>55 && boost===86) {
    burst(x,y,'#8affff',7)
    beep(290,570,.1)
  } else if (impact>95 && !boost) beep(160,62,.045,.019,'triangle')
  return true
}
function addPoints(x,y,n,color) {
  score+=n
  if (score>best) {
    best=score
    try {localStorage.setItem('momoball.best',best)} catch {}
  }
  drawHUD()
  burst(x,y,color,12)
  effects.push({x,y:y-18,vx:0,vy:-32,life:.6,color,text:'+'+n})
}
function burst(x,y,color,n) {
  for (let i=0;i<n;i++) {
    const a=Math.random()*2*Math.PI,speed=60+Math.random()*80
    effects.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.18+Math.random()*.23,color:i%2?cream:color})
  }
}
function step(dt) {
  if (mode==='paused'||mode==='movie') return
  clock+=dt
  if (mode==='next' && (wait-=dt)<=0) launch()
  if (mode!=='play') return
  for (const p of effects) {
    p.life-=dt
    p.x+=p.vx*dt
    p.y+=p.vy*dt
    if (!p.text) p.vy+=160*dt
  }
  effects=effects.filter(p=>p.life>0)
  const b=ball
  b.vy+=399*dt
  b.x+=b.vx*dt
  b.y+=b.vy*dt
  b.angle+=b.vx*dt*.04
  if (b.y<58) b.lane=false
  if (b.launching && b.x<=148) {
    b.launching=false
    b.vx=-85-Math.random()*185
    b.vy=90+Math.random()*90
  }
  // A one-way gate keeps the peach out of the plunger after launch.
  if (!b.lane) {
    const u=clamp((b.x-202-(b.y-90))*.5,0,30)
    bounce(202+u,90-u,2,.36)
  }
  for (const wall of rails) {
    const {x,y,dx,dy,len,r,k,boost}=wall
    const f=clamp(((b.x-x)*dx+(b.y-y)*dy)/len,0,1)
    bounce(x+dx*f,y+dy*f,r,k,boost)
  }
  bats.forEach((bat,i)=>{
    const raised=down(i)||bat.stroke
    if (raised && bat.angle===.48) beep(135,65,.07,.04,'triangle')
    const delta=clamp((raised?-.49:.48)-bat.angle,-15*dt,9*dt)
    bat.omega=delta/dt
    bat.angle+=delta
    if (bat.angle<=-.49) bat.stroke=false
    const dx=bat.dir*Math.cos(bat.angle), dy=Math.sin(bat.angle)
    const f=clamp((b.x-bat.x)*dx+(b.y-bat.y)*dy,0,40)
    bounce(bat.x+dx*f,bat.y+dy*f,6-f*.05,.48,0,bat)
  })
  targets.forEach((t,i)=>{
    t.hit=Math.max(0,t.hit-dt)
    if (!bounce(t.x,t.y,t.r,.92,110)) return
    if (t.hit<.12) {
      addPoints(t.x,t.y,100,[pink,gold,'#eeabff',pink,'#64ffac',gold][i])
      t.hit=.19
      beep(610+i*67,1230+i*78,.14)
    }
  })
  for (const star of stars) {
    if (star.lit || Math.hypot(star.x-b.x,star.y-b.y)>13) continue
    star.lit=true
    const all=stars.every(s=>s.lit)
    addPoints(star.x,star.y,all?500:50,gold)
    beep(1040,all?3050:1520,.15)
    if (all) stars.forEach(s=>s.lit=false)
  }
  const speed=Math.hypot(b.vx,b.vy)
  // Nudge a peach balanced on a hinge, but allow players to cradle it.
  b.idle=speed<10 && !held.size ? b.idle+dt : 0
  if (b.idle>1) {
    b.vx=b.x<107?78:-78
    b.vy=-125
    b.idle=0
  }
  if (!b.lane && speed>530) { b.vx*=530/speed; b.vy*=530/speed }
  if (b.y>326) {
    held.clear()
    beep(324,36,.48,.05)
    lives--
    drawHUD()
    if (!lives) gameOver()
    else {
      mode='next'
      wait=1.25
      resetBall()
    }
  }
}

// Pixel lettering is drawn on the same grid as the cabinet art.
const glyph={
  A:[14,17,17,31,17,17,17],B:[30,17,17,30,17,17,30],C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30],E:[31,16,16,30,16,16,31],F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,15],H:[17,17,17,31,17,17,17],I:[31,4,4,4,4,4,31],
  L:[16,16,16,16,16,16,31],M:[17,27,21,21,17,17,17],N:[17,25,21,19,17,17,17],
  O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],T:[31,4,4,4,4,4,4],U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4],Y:[17,17,10,4,4,4,4],
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,6,8,16,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14],'+':[0,4,4,31,4,4,0],'>':[16,24,28,30,28,24,16],
  '★':[4,4,31,14,14,10,17]
}
function box(ctx,x,y,w,h,c) {
  ctx.fillStyle=c
  ctx.fillRect(x,y,w,h)
}
function label(ctx,txt,x,y,s,color,shadow=ink) {
  const left=x-(txt.length*6-1)*s/2
  const snap=n=>Math.round(n*3)/3
  for (const offset of [s*.82,0]) {
    ctx.fillStyle=offset?shadow:color
    for (let i=0;i<txt.length;i++) glyph[txt[i]]?.forEach((row,j)=>{
      for (let k=0;k<5;k++) if (row & (16>>k)) {
        const a=left+(i*6+k)*s,b=y+j*s+offset
        ctx.fillRect(snap(a),snap(b),snap(a+s)-snap(a),snap(b+s)-snap(b))
      }
    })
  }
}
function bevel(ctx,x,y,w,h,r,c) {
  box(ctx,x+r,y,w-2*r,h,c)
  box(ctx,x,y+r,w,h-2*r,c)
  box(ctx,x+r/2,y+r/2,w-r,h-r,c)
}
function fruit(ctx,i,x,y,size) {
  if (fruits.naturalWidth) ctx.drawImage(fruits,i*32,0,32,32,x-size/2,y-size/2,size,size)
}
function drawHUD() {
  const small=portrait.matches, w=small?182:112, h=small?50:148
  hud.width=w*3
  hud.height=h*3
  const c=hud.getContext('2d')
  c.scale(3,3)
  c.imageSmoothingEnabled=false
  hud.setAttribute('aria-label','スコア '+score+'　ベスト '+best+'　残り '+lives+'球')
  for (const [i,col] of [ink,'#9663d1','#492875','#221445','#150f34'].entries())
    bevel(c,i*1.5,i*1.5,w-i*3,h-i*3,8-i,col)
  const digits=n=>String(n).padStart(6,'0')
  if (small) {
    label(c,'SCORE',36,11,1.25,pink)
    label(c,digits(score),36,25,1.4,cream)
    label(c,'BEST',94,11,1.25,gold)
    label(c,digits(best),94,25,1.4,gold)
    label(c,'BALL',148,11,1.25,'#82fff5')
    for (let i=0;i<lives;i++) fruit(c,6,133+i*15,30,15)
  } else {
    for (const x of [9,103]) for (const y of [9,139]) {
      box(c,x-1,y-1,3,3,'#c66459')
      box(c,x-1,y-1,2,2,gold)
    }
    for (const y of [49,93]) for (let x=15;x<98;x+=5) box(c,x,y,3,1,'#664786')
    label(c,'SCORE',56,14,1.5,pink)
    label(c,digits(score),56,29,2,cream,'#783374')
    label(c,'BEST',56,58,1.5,gold)
    label(c,digits(best),56,73,2,gold,'#8b3655')
    label(c,'BALL',56,103,1.5,'#7ef7ef')
    for (let i=0;i<3;i++) {
      c.globalAlpha=i<lives?1:.18
      fruit(c,6,31+i*25,127,22)
    }
  }
}
portrait.onchange=drawHUD
fruits.onload=drawHUD
drawHUD()

function disc(x,y,r,c) {
  for (let j=-r;j<=r;j++) {
    const dx=Math.round(Math.sqrt(r*r-j*j))
    box(g,Math.round(x)-dx,Math.round(y)+j,2*dx+1,1,c)
  }
}
function flipper({x,y,angle,dir}) {
  const dx=dir*Math.cos(angle), dy=Math.sin(angle)
  for (const [offset,r,c] of [[2,7,ink],[1,6,'#a21f69'],[0,6,'#ff3c76'],[-1,5,'#ff7899'],[-2,3,'#ffe89c'],[-3,2,cream]]) {
    for (let i=0;i<=40;i+=2)
      disc(x+i*dx,y+i*dy+offset,Math.max(1,r-Math.round(i*.05)),c)
  }
  disc(x,y,5,'#972256')
  disc(x,y-1,4,gold)
  disc(x,y-1,2,'#ef873b')
  box(g,x-2,y-4,3,2,cream)
}
function bumper(t,i) {
  const r=t.r+(t.hit>.1?2:0), d=r*2.2
  if (rings.naturalWidth) g.drawImage(rings,i*44,0,44,46,t.x-d/2,t.y-d/2,d,d*46/44)
  if (t.hit>0) {
    g.globalAlpha=t.hit*4
    disc(t.x,t.y,r,'#fffad6')
    g.globalAlpha=1
  }
  fruit(g,i,t.x,t.y-1,Math.round(r*1.64))
}
function banner(title,sub) {
  const y=sub?194:209,h=sub?52:28
  for (const [i,c] of [ink,'#fd628d','#ffdaa0','#4f164d','#341349'].entries())
    bevel(g,34+i,y+i,146-2*i,h-2*i,8-i,c)
  if (!sub) {
    const glow=Math.sin(clock*4)>-.45
    label(g,'>',49,217,1.66,glow?gold:pink)
    label(g,title,114,217,1.5,glow?cream:'#ffe587','#b02c64')
  } else {
    label(g,title,107,204,2.1,pink)
    label(g,sub,107,228,1.38,cream)
  }
}
function draw() {
  if (mode==='movie') return
  g.clearRect(0,0,244,344)
  for (const s of stars) {
    if (s.lit) disc(s.x,s.y,10,'#fa6c4877')
    if (s.lit || Math.sin(clock*4+s.x*.17)>.56) {
      box(g,s.x+5,s.y-7,1,5,cream)
      box(g,s.x+3,s.y-5,5,1,cream)
    }
  }
  targets.forEach(bumper)
  bats.forEach(flipper)
  buttons.forEach((b,i)=>b.classList.toggle('pressed',down(i)))
  for (const p of effects) {
    if (p.text) label(g,p.text,p.x,p.y,1.2,p.color)
    else box(g,p.x,p.y,p.life*7,p.life*7,p.color)
  }
  if (mode==='play') {
    for (let i=0;i<trail.length;i++) {
      const p=trail[i]
      g.globalAlpha=(i+1)*.06
      disc(p.x,p.y,i+1,'#ffaaaf')
    }
    g.globalAlpha=1
  }
  if (mode!=='lost') {
    g.save()
    g.translate(ball.x,ball.y)
    if (!ball.lane) {
      disc(0,0,9,'#fff6d0')
      g.rotate(ball.angle)
    }
    fruit(g,6,0,-1,19)
    g.restore()
  }
  if (mode==='ready') banner('TAP TO START')
  if (mode==='next') banner('BALL '+(4-lives))
  if (mode==='paused') banner('PAUSED','> TAP TO RESUME')
  if (mode==='lost') banner('GAME OVER','> TAP TO RETRY')
}
let lastTime=0, elapsed=0
function frame(now) {
  elapsed+=Math.min(.06,(now-lastTime)/1000)
  lastTime=now
  while (elapsed>=1/240) { step(1/240); elapsed-=1/240 }
  if (mode==='play') {
    trail.push({x:ball.x,y:ball.y})
    if (trail.length>6) trail.shift()
  }
  draw()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
