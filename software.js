// CPU fallback for environments with disabled WebGL 2. Uses the same Three.js
// scene graph, cameras and meshes. Perspective-correct UVs and a depth buffer.
import {Matrix4,Vector3} from './vendor/three.js'
const S=1024
export function software(d){
  const domElement=document.createElement('canvas'),ctx=domElement.getContext('2d')
  const cache=new WeakMap(),textures=new WeakMap(),maps=[]
  const scale=S/(Math.max(...d.size)+4)
  let pixels,zbuf,w,h,frame,shadows,lightPass=false,inside=false
  function setSize(width,height){
    const ratio=Math.min(1.45,Math.sqrt(1000000/(width*height)),window.devicePixelRatio||1)
    w=domElement.width=Math.ceil(width*ratio);h=domElement.height=Math.ceil(height*ratio)
    zbuf=new Float32Array(w*h);frame=ctx.createImageData(w,h);pixels=frame.data
  }
  function sampler(mat){
    const img=mat.map?.image
    if(!img||!img.width)return null
    if(!textures.has(img)){
      const c=document.createElement('canvas')
      c.width=img.width;c.height=img.height
      const g=c.getContext('2d');g.drawImage(img,0,0)
      textures.set(img,{w:c.width,h:c.height,data:g.getImageData(0,0,c.width,c.height).data})
    }
    return textures.get(img)
  }
  function mesh(m){
    if(cache.has(m))return cache.get(m)
    const geom=m.geometry,mat=Array.isArray(m.material)?m.material[0]:m.material
    const {position,normal,uv}=geom.attributes,col=mat.color.clone().convertLinearToSRGB()
    const vertices=[],p=new Vector3(),n=new Vector3()
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld)
      if(normal)n.fromBufferAttribute(normal,i).transformDirection(m.matrixWorld)
      vertices.push({x:p.x,y:p.y,z:p.z,u:uv?.getX(i)||0,v:1-(uv?.getY(i)||0),
        sun:Math.max(0,(-n.x*4+9*n.y-4*n.z)/10.63),ny:n.y,X:0,Y:0,D:0,Q:0,Z:0})
    }
    const result={vertices,indices:geom.index?.array,tex:sampler(mat),r:col.r,g:col.g,b:col.b,unlit:mat.isMeshBasicMaterial,transparent:mat.transparent}
    cache.set(m,result);return result
  }
  function triangle(a,b,c,mat){
    const ax=a.X,ay=a.Y,dx=b.X-ax,dy=b.Y-ay,ex=c.X-ax,ey=c.Y-ay
    const det=dx*ey-dy*ex
    if(Math.abs(det)<.00001||(!lightPass&&det>=0))return
    const width=lightPass?S:w,height=lightPass?S:h
    const minX=Math.max(0,Math.ceil(Math.min(ax,b.X,c.X))),maxX=Math.min(width-1,Math.floor(Math.max(ax,b.X,c.X)))
    const minY=Math.max(0,Math.ceil(Math.min(ay,b.Y,c.Y))),maxY=Math.min(height-1,Math.floor(Math.max(ay,b.Y,c.Y)))
    if(maxX<minX||maxY<minY)return
    const {tex,unlit}=mat,inv=1/det
    const ambient=inside?.881:.762,brightness=(a.sun+b.sun+c.sun)*.111
    for(let y=minY;y<=maxY;y++){
      let i=width*y+minX
      for(let x=minX;x<=maxX;x++,i++){
        const B=((x-ax)*ey-(y-ay)*ex)*inv,C=((y-ay)*dx-(x-ax)*dy)*inv,A=1-B-C
        if(B<-.00001||C<-.00001||A<-.00001)continue
        if(lightPass){
          const altitude=A*a.y+B*b.y+C*c.y
          if(altitude>shadows[i])shadows[i]=altitude
          continue
        }
        const depth=A*a.D+B*b.D+C*c.D
        if(depth>=zbuf[i])continue
        const norm=1/(A*a.Q+B*b.Q+C*c.Q),u=A*a.Q*norm,v=B*b.Q*norm,t=C*c.Q*norm
        let r=255,g=255,bl=255,alpha=255
        if(tex){
          const ix=Math.min(tex.w-1,Math.max(0,(tex.w*(a.u*u+b.u*v+c.u*t))|0))
          const iy=Math.min(tex.h-1,Math.max(0,(tex.h*(a.v*u+b.v*v+c.v*t))|0))
          const k=(iy*tex.w+ix)*4
          r=tex.data[k];g=tex.data[k+1];bl=tex.data[k+2];alpha=tex.data[k+3]
          if(!alpha)continue
        }
        let light=1
        if(!unlit){
          const Y=a.y*u+b.y*v+c.y*t
          const X=((a.x*u+b.x*v+c.x*t+2+Y*4/9)*scale)|0
          const Z=((a.z*u+b.z*v+c.z*t+2+Y*4/9)*scale)|0
          const idx=Z*S+X
          const lit=Number(shadows[idx]<Y+.025)+Number(shadows[idx+1]<Y+.025)+Number(shadows[idx+S]<Y+.025)+Number(shadows[idx+S+1]<Y+.025)
          light=ambient+brightness*(inside?.16:.23)*lit+.025*(a.ny+b.ny+c.ny)
          if(Y>.002&&Y<.17)light*=.8+1.18*Y
        }
        zbuf[i]=depth
        const off=i*4
        pixels[off]=r*mat.r*light;pixels[off+1]=g*mat.g*light*.986
        pixels[off+2]=bl*mat.b*light*.962;pixels[off+3]=alpha
      }
    }
  }
  function project(p){
    p.X=(p.X*p.Q+1)*w/2-.5;p.Y=(1-p.Y*p.Q)*h/2-.5;p.D*=p.Q
  }
  function clip(a,b,near){
    const f=(near-a.Z)/(b.Z-a.Z),p={}
    for(const k of ['x','y','z','X','Y','D','u','v','sun','ny']){
      const x=k==='X'||k==='Y'||k==='D'
      const l=x?a['raw'+k]:a[k],r=x?b['raw'+k]:b[k]
      p[k]=l+f*(r-l)
    }
    p.Q=1/near;project(p);return p
  }
  function draw(m,cam,transform){
    if(lightPass&&!m.castShadow)return
    const mat=mesh(m),vs=mat.vertices,ids=mat.indices,near=cam.near
    for(const p of vs){
      const {x,y,z}=p
      if(lightPass){
        p.X=(x+2+y*4/9)*scale;p.Y=(z+2+y*4/9)*scale
      }else{
        const s=transform
        p.X=p.rawX=s[0]*x+s[4]*y+s[8]*z+s[12]
        p.Y=p.rawY=s[1]*x+s[5]*y+s[9]*z+s[13]
        p.D=p.rawD=s[2]*x+s[6]*y+s[10]*z+s[14]
        p.Z=s[3]*x+s[7]*y+s[11]*z+s[15]
        if(p.Z>=near){p.Q=1/p.Z;project(p)}
      }
    }
    const count=ids?ids.length:vs.length
    for(let i=0;i<count;i+=3){
      const a=vs[ids?ids[i]:i],b=vs[ids?ids[i+1]:i+1],c=vs[ids?ids[i+2]:i+2]
      if(lightPass||a.Z>=near&&b.Z>=near&&c.Z>=near)triangle(a,b,c,mat)
      else if(a.Z>=near||b.Z>=near||c.Z>=near){
        const poly=[]
        let prev=c
        for(const v of [a,b,c]){
          if((v.Z>=near)!==(prev.Z>=near))poly.push(clip(prev,v,near))
          if(v.Z>=near)poly.push(v)
          prev=v
        }
        triangle(poly[0],poly[1],poly[2],mat)
        if(poly.length===4)triangle(poly[0],poly[2],poly[3],mat)
      }
    }
  }
  function render(scene,camera){
    inside=camera.isPerspectiveCamera===true
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true)
    const transform=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
    const visit=m=>{if(m.isMesh)draw(m,camera,transform)}
    shadows=maps[+inside]
    if(!shadows){
      shadows=maps[+inside]=new Float32Array(S*S)
      lightPass=true;scene.traverseVisible(visit);lightPass=false
    }
    pixels.fill(0);zbuf.fill(Infinity)
    scene.traverseVisible(visit);ctx.putImageData(frame,0,0)
  }
  return {domElement,setSize,render,setPixelRatio(){},getPixelRatio:()=>1,shadowMap:{}}
}
