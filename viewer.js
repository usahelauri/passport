import * as T from './vendor/three.js'
import {makeModel} from './model.js'
import {drawPlan} from './plan.js'
const $=q=>document.querySelector(q), clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const speed=matchMedia('(prefers-reduced-motion: reduce)').matches?0:600
export async function viewer(d,plan,base,icons){
  const surface=$('#surface'),el=$('#viewer'),drawing=$('#plan'),stick=$('#stick')
  let mode="3d",renderer,model,world,canvas,active=-1,dirty=true,route=[],endView
  const [W,L]=d.size, ortho=new T.OrthographicCamera(-1,1,1,-1,.1,120)
  const eye=new T.PerspectiveCamera(69,1,.028,80),ray=new T.Raycaster()
  const origin={x:W/2,z:L/2,angle:-.32,elev:.955,scale:1}
  let orbit={...origin},flat={x:0,y:0,scale:1},tween=null
  let pos=[0,0],yaw=0,pitch=-.16,joy=[0,0],keys=new Set(),pts=new Map(),gesture=null
  const startRoom=d.tourStart??d.rooms.length-1
  const aim=([x,z,a,b])=>Math.atan2(a-x,z-b)
  function start(i){
    const v=d.rooms[i].view
    pos=v.slice(0,2);yaw=aim(v);pitch=-.19;route=[];endView=null;dirty=true
  }
  function showRoom(i){
    active=i
    $('#current span').textContent=i<0?'Комнаты':d.rooms[i].name
    $('#picker').hidden=mode!=='walk'&&i<0
    drawing.querySelectorAll('[data-room]').forEach((n,j)=>n.classList.toggle('on',i===j))
  }
  function fit(){
    const a=surface.clientWidth/surface.clientHeight
    const width=W+d.outer*2,depth=L+d.outer*2
    const u=Math.cos(origin.angle),v=Math.abs(Math.sin(origin.angle))
    const h=(depth*u+width*v)*Math.sin(origin.elev)+1.4*Math.cos(origin.elev)
    const span=Math.max(h*(a<1.2?1.27:1.115),(width*u+depth*v)*(a<1.2?1.14:1.12)/a)/orbit.scale
    Object.assign(ortho,{top:span/2,bottom:-span/2,left:-span*a/2,right:span*a/2})
    const {x,z,angle,elev}=orbit,dist=27*Math.cos(elev),mid=a<1.2?.66:.56
    ortho.position.set(x+dist*Math.sin(angle),mid+27*Math.sin(elev),z+dist*Math.cos(angle))
    ortho.lookAt(x,mid,z);ortho.updateProjectionMatrix();ortho.updateMatrixWorld()
  }
  function look(cam,pt,az,el){
    cam.position.set(pt[0],1.65,pt[1]);cam.rotation.set(el,-az,0,'YXZ');cam.updateMatrixWorld()
  }
  function paint(){
    if(mode==='plan'){
      drawing.firstChild.style.transform='translate('+flat.x+'px,'+flat.y+'px) scale('+flat.scale+')'
    }else if(world){
      if(mode==='3d'){fit();renderer.render(world,ortho)}
      else{
        look(eye,pos,yaw,pitch);renderer.render(world,eye)
        const i=plan.roomAt(...pos)
        if(i!==active&&i>=0)showRoom(i)
      }
    }
    dirty=false
  }
  function resize(){
    const w=surface.clientWidth,h=surface.clientHeight
    if(!w||!h)return
    renderer?.setSize(w,h,false);eye.aspect=w/h;eye.fov=w<h?83:68;eye.updateProjectionMatrix();dirty=true
  }
  function change(m){
    if(m!=='plan'&&!world)return
    const old=mode;mode=m;tween=null;route=[];keys.clear();joy=[0,0];closePlaces()
    drawing.hidden=m!=='plan'
    if(canvas)canvas.hidden=!drawing.hidden
    $('#zoom').hidden=m==='walk';stick.hidden=m!=='walk'
    document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===m))
    if(m==='walk'&&old!=='walk')start(active<0?startRoom:active)
    if(m==='plan')flat={x:0,y:0,scale:1}
    if(m==='3d')orbit={...origin}
    showRoom(m==='walk'?plan.roomAt(...pos):-1)
    if(model){model.inside(m==='walk');renderer.shadowMap.needsUpdate=true}
    dirty=true
  }
  function scrollHere(){
    if(!document.fullscreenElement&&!el.classList.contains('full'))el.scrollIntoView({block:'center',behavior:speed?'smooth':'instant'})
    surface.focus({preventScroll:true})
  }
  function fly(target){
    orbit.angle=target.angle+Math.atan2(Math.sin(orbit.angle-target.angle),Math.cos(orbit.angle-target.angle))
    tween={from:{...orbit},target,time:performance.now()};dirty=true
  }
  function select(i,scroll=false){
    closePlaces()
    const {bounds:[a,b,c,e],view}=d.rooms[i]
    if(mode==='walk'){
      route=plan.path(pos,view.slice(0,2));endView=aim(view)
    }else{
      showRoom(i)
      if(mode==='3d')fly({...origin,x:(a+c)/2,z:(b+e)/2,scale:Math.min(3.35,Math.min(W/(c-a),L/(e-b))*1.18),elev:1.12})
      else{
        const s=Math.min(surface.clientWidth/(W+1.85),drawing.clientHeight/(L+2.55))
        flat.scale=Math.min(2.6,Math.min(W/(c-a),L/(e-b))*1.07)
        flat.x=((W-.25)/2-(a+c)/2)*s*flat.scale;flat.y=((L+.23)/2-(b+e)/2)*s*flat.scale
      }
    }
    if(scroll)scrollHere()
    dirty=true
  }
  drawPlan(drawing,d,plan,i=>{if(!gesture?.moved)select(i)})
  function reset(){
    if(mode==='walk')start(startRoom)
    else if(mode==='3d')fly({...origin})
    else flat={x:0,y:0,scale:1}
    showRoom(mode==='walk'?startRoom:-1);dirty=true
  }
  function zoom(factor){
    if(mode==='walk')return
    tween=null
    const s=mode==='3d'?orbit:flat
    const prev=s.scale;s.scale=clamp(s.scale*factor,.65,5)
    if(s===flat){s.x*=s.scale/prev;s.y*=s.scale/prev}
    dirty=true
  }
  function closePlaces(){$('#places').hidden=true;$('#current').setAttribute('aria-expanded','false')}
  $('#current').onclick=()=>{
    $('#places').hidden=!$('#places').hidden
    $('#current').setAttribute('aria-expanded',!$('#places').hidden)
  }
  document.addEventListener('pointerdown',e=>{if(!$('#picker').contains(e.target))closePlaces()})
  for(const [i,r] of d.rooms.entries()){
    const btn=document.createElement('button');btn.textContent=r.name;btn.onclick=()=>select(i)
    $('#places').append(btn)
  }
  for(const btn of el.querySelectorAll('[data-mode]'))btn.onclick=()=>{change(btn.dataset.mode);surface.focus({preventScroll:true})}
  $('#go').onclick=()=>{change('walk');scrollHere()}
  $('#reset').onclick=reset;$('#plus').onclick=()=>zoom(1.23);$('#minus').onclick=()=>zoom(1/1.23)
  function expanded(){
    const on=!!document.fullscreenElement||el.classList.contains('full')
    document.body.classList.toggle('lock',on)
    $('#expand').title=on?'Выйти из полного экрана':'На весь экран'
    $('#expand').setAttribute('aria-label',$('#expand').title)
    $('#expand').innerHTML=icons(on?'shrink':'expand');resize()
  }
  document.addEventListener('fullscreenchange',expanded)
  $('#expand').onclick=async()=>{
    if(document.fullscreenElement)return document.exitFullscreen()
    if(el.classList.contains('full')){el.classList.remove('full');expanded();return}
    try{await el.requestFullscreen()}catch{el.classList.add('full');expanded()}
  }
  function hit(e){
    const r=surface.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2((e.clientX-r.left)*2/r.width-1,1-(e.clientY-r.top)*2/r.height),mode==='walk'?eye:ortho)
    const p=ray.ray.at(-ray.ray.origin.y/ray.ray.direction.y,new T.Vector3())
    if(mode==='walk'){
      if(ray.ray.direction.y<-.01&&plan.free(p.x,p.z)){route=plan.path(pos,[p.x,p.z]);endView=null}
    }else{
      const i=plan.roomAt(p.x,p.z)
      if(i>=0)select(i)
    }
  }
  function center(){
    const [a,b]=[...pts.values()]
    return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]:[...a,0]
  }
  surface.oncontextmenu=e=>e.preventDefault()
  surface.onpointerdown=e=>{
    if(mode!=='plan')surface.setPointerCapture(e.pointerId)
    pts.set(e.pointerId,[e.clientX,e.clientY]);tween=null
    gesture={p:center(),moved:pts.size>1,pan:e.button!==0||e.shiftKey}
  }
  window.addEventListener('pointermove',e=>{
    if(!pts.has(e.pointerId))return
    pts.set(e.pointerId,[e.clientX,e.clientY])
    const [x,y,dist]=center(),[u,v,old]=gesture.p
    const dx=x-u,dy=y-v
    if(!gesture.moved&&Math.hypot(dx,dy)<4)return
    gesture.moved=true;gesture.p=[x,y,dist]
    if(dist&&old)zoom(dist/old)
    if(mode==='plan'){flat.x+=dx;flat.y+=dy}
    else if(mode==='walk'){
      yaw-=dx*.005;pitch=clamp(pitch-dy*.005,-1.34,1.3);endView=null
    }else if(gesture.pan||dist){
      const k=2*ortho.top/surface.clientHeight,si=Math.sin(orbit.angle),co=Math.cos(orbit.angle)
      orbit.x=clamp(orbit.x-k*(dx*co+dy*si/Math.sin(orbit.elev)),-2,W+2)
      orbit.z=clamp(orbit.z+k*(dx*si-dy*co/Math.sin(orbit.elev)),-2,L+2)
    }else{
      orbit.angle-=dx*.008;orbit.elev=clamp(orbit.elev+dy*.006,.22,1.565)
    }
    dirty=true
  })
  for(const action of ['pointerup','pointercancel'])window.addEventListener(action,e=>{
    if(!pts.delete(e.pointerId))return
    if(pts.size){gesture.p=center();gesture.moved=true}
    else if(action==='pointerup'&&!gesture.moved&&mode!=='plan'&&world)hit(e)
  })
  surface.addEventListener('wheel',e=>{
    if(mode==='walk')return
    e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-150,150)*.002))
  },{passive:false})
  function steer(e){
    const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2
    const u=Math.max(r.width*.28,Math.hypot(x,y))
    joy=[x/u,y/u];stick.firstChild.style.transform='translate('+joy.map(n=>n*r.width*.28+'px').join(',')+')'
  }
  stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);steer(e)}
  stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))steer(e)}
  stick.onlostpointercapture=()=>{joy=[0,0];stick.firstChild.style.transform=''}
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){closePlaces();el.classList.remove('full');expanded()}
    if(mode==='walk'&&/^(Key[WASD]|Arrow(Up|Down|Left|Right))$/.test(e.code)&&!$('dialog').open){
      e.preventDefault();keys.add(e.code)
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>{keys.clear();pts.clear();joy=[0,0]})
  function walk(dt){
    const key=k=>Number(keys.has(k)),turn=key('ArrowRight')-key('ArrowLeft')
    const forward=key('KeyW')-key('KeyS')+key('ArrowUp')-key('ArrowDown')-joy[1],side=key('KeyD')-key('KeyA')+joy[0]
    if(turn||forward||side){
      route=[];endView=null;yaw+=turn*dt*1.9
      const k=dt*1.5/Math.max(1,Math.hypot(forward,side)),si=Math.sin(yaw),co=Math.cos(yaw)
      const [x,z]=pos,a=x+(forward*si+side*co)*k,b=z+(side*si-forward*co)*k
      if(plan.clear(pos,[a,z]))pos[0]=a
      if(plan.clear(pos,[pos[0],b]))pos[1]=b
      dirty=true
    }else if(route.length){
      const [a,b]=route[0],dx=a-pos[0],dz=b-pos[1],dist=Math.hypot(dx,dz)
      const k=Math.min(1,dt*1.95/(dist||.001))
      pos=[pos[0]+dx*k,pos[1]+dz*k]
      if(k===1||dist<.0001)route.shift()
      if(endView!=null&&dist>.03){
        const t=Math.atan2(dx,-dz)-yaw
        yaw+=Math.atan2(Math.sin(t),Math.cos(t))*Math.min(1,dt*6)
      }
      dirty=true
    }else if(endView!=null){
      const t=endView-yaw,dif=Math.atan2(Math.sin(t),Math.cos(t))
      yaw+=dif*Math.min(1,dt*8);pitch+=(-.22-pitch)*Math.min(1,dt*8)
      if(Math.abs(dif)<.003)endView=null
      dirty=true
    }
  }
  let last=0
  function loop(now){
    if(mode==='walk')walk(Math.min(.06,(now-last)/1000))
    last=now
    if(tween){
      const {time,from,target}=tween,k=speed?clamp((now-time)/speed,0,1):1
      for(const field of Object.keys(from))orbit[field]=from[field]+(target[field]-from[field])*k*k*(3-2*k)
      if(k===1)tween=null
      dirty=true
    }
    if(dirty)paint()
    requestAnimationFrame(loop)
  }
  new ResizeObserver(resize).observe(surface)
  try{
    const output=document.createElement('canvas')
    const context=output.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'})
    if(context)renderer=new T.WebGLRenderer({canvas:output,context,antialias:true,alpha:true})
    else renderer=(await import('./software.js')).software(d)
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1))
    canvas=renderer.domElement;surface.prepend(canvas)
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
    model=await makeModel(d,plan,base);world=model.scene
    change('3d');resize();paint()
  }catch(err){
    console.error(err);world=null;change('plan')
    document.querySelectorAll('[data-mode]:not([data-mode="plan"]),#interior,#go').forEach(n=>n.hidden=true)
  }
  $('#loading').hidden=true
  requestAnimationFrame(loop)
  if(world&&!document.body.classList.contains('embed')){
    const photos=[...document.querySelectorAll('.shot')].filter(btn=>!d.rooms[btn.dataset.index].preview)
    const photoCam=new T.PerspectiveCamera(67,1.56,.024,60)
    function shot(btn){
      const view=d.rooms[+btn.dataset.index].view
      model.inside(true);renderer.shadowMap.needsUpdate=true
      const w=Math.min(880,Math.round(750/renderer.getPixelRatio()))
      renderer.setSize(w,Math.round(w/1.56),false)
      look(photoCam,view,aim(view),[4,5].includes(+btn.dataset.index)?-.59:-.29);renderer.render(world,photoCam)
      btn.querySelector('img').src=canvas.toDataURL('image/webp',.89)
      model.inside(mode==='walk');renderer.shadowMap.needsUpdate=true;resize();paint()
    }
    const observer=new IntersectionObserver(entries=>{
      for(const p of entries)if(p.isIntersecting){
        observer.unobserve(p.target)
        const run=()=>{if(pts.size||route.length||tween)setTimeout(run,350);else shot(p.target)}
        setTimeout(run,+p.target.dataset.index*280+200)
      }
    },{rootMargin:'180px'})
    photos.forEach(b=>observer.observe(b))
  }
  return {select,change,scrollHere}
}
