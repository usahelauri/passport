import * as T from './vendor/three.js'
const pi=Math.PI
let seed=31
const rand=()=>((seed=seed*16807%2147483647)/2147483647)
function texture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return map
}
function floorMap(d,plan){
  const [W,L]=d.size,k=208
  return texture(W*k,L*k,(c,w,h)=>{
    c.scale(k,k);c.fillStyle='#cca682';c.fillRect(0,0,W,L)
    for(const {bounds:[a,b,e,f],floor} of d.rooms){
      c.save();c.beginPath();c.rect(a,b,e-a,f-b);c.clip()
      if(floor==='oak'){
        for(let i=0;i<L;i+=.163){
          for(let j=-1.52*rand();j<W;j+=1.52){
            const v=rand()*18
            c.fillStyle='rgb('+(206+v)+','+(167+v)+','+(123+v)+')';c.fillRect(j,i,1.52,.164)
            c.fillStyle='rgba(87,55,30,.28)';c.fillRect(j,i,1.52,.004);c.fillRect(j,i,.004,.163)
            for(let s=0;s<46;s++){
              c.fillStyle=rand()<.52?'rgba(85,52,16,.07)':'rgba(255,244,218,.15)'
              c.fillRect(j+rand()*.78,i+rand()*.157,rand()*.73,.002+rand()*.005)
            }
          }
        }
      }else{
        c.fillStyle='#baa997';c.fillRect(a,b,e-a,f-b)
        for(let i=a;i<e;i+=.45)for(let j=b;j<f;j+=.45){
          c.fillStyle=floor==='tile'?'#e1d6c6':'#bcb8af';c.fillRect(i,j,.444,.444)
        }
      }
      c.restore()
    }
    for(const {rect:[a,b,e,f],type,y} of [...plan.segments,...plan.gaps,...plan.items]){
      if(type==='door'||type==='art'||y)continue
      for(const size of [.025,.09,.24]){
        c.shadowBlur=size*k;c.shadowColor='rgba(52,29,9,.45)';c.shadowOffsetX=3000
        c.fillStyle='#000';c.fillRect(a-3000/k,b,e-a,f-b)
      }
    }
  })
}
export async function makeModel(d,plan,base){
  const scene=new T.Scene(), fixed=new T.Group(), cut=new T.Group(), full=new T.Group()
  scene.add(fixed,cut,full)
  const [W,L]=d.size,H=d.height,O=d.outer
  let group=fixed
  const cache=new Map()
  function material(color){
    if(color.isMaterial)return color
    if(!cache.has(color))cache.set(color,new T.MeshStandardMaterial({color,roughness:.83}))
    return cache.get(color)
  }
  function put(g,x,y,z,color,ry=0,rx=0,rz=0){
    const m=new T.Mesh(g,material(color))
    m.position.set(x,y,z);m.rotation.set(rx,ry,rz,'YXZ')
    m.castShadow=m.receiveShadow=true;group.add(m);return m
  }
  function box(x,y,z,w,h,l,color,r=0,ry=0,rx=0,rz=0){
    return put(r?new T.RoundedBoxGeometry(w,h,l,2,r):new T.BoxGeometry(w,h,l),x,y,z,color,ry,rx,rz)
  }
  function cyl(x,y,z,r,h,color,r2=r){
    return put(new T.CylinderGeometry(r,r2,h,28),x,y,z,color)
  }
  function ball(x,y,z,w,h,l,color,rot=0){
    const b=put(new T.SphereGeometry(1,16,10),x,y,z,color,0,0,rot);b.scale.set(w,h,l);return b
  }
  const ivory='#f8f3e8',wood='#b47b49',oak='#d6ab7b',dark='#383331',metal='#8d9394',sage='#809079',clay='#b46645',linen='#e7d8c0',white='#fffcf6',gray='#999891'
  function noise(base){
    const map=texture(256,256,(c,w,h)=>{
      c.fillStyle=base;c.fillRect(0,0,w,h)
      for(let i=0;i<42000;i++){
        c.fillStyle=rand()<.5?'#ffffff23':'#43281422';c.fillRect(rand()*w,rand()*h,2,1.5)
      }
    })
    return new T.MeshStandardMaterial({map})
  }
  const sofa=noise('#a19e99'),cream=noise('#eadfce'),duvet=noise('#c59773')
  const rug=new T.MeshStandardMaterial({map:texture(512,512,c=>{
    c.fillStyle='#e6d9c6';c.fillRect(0,0,512,512)
    for(let i=0;i<512;i+=6){
      c.fillStyle=i%30===0?'#ab978577':'#fff9e93a';c.fillRect(i,0,1.5,512)
    }
    for(let i of [9,15,23,489,497,503]){c.fillStyle='#9e8a73';c.fillRect(0,i,512,2)}
  })})
  const floor=put(new T.PlaneGeometry(W,L),W/2,0,L/2,new T.MeshStandardMaterial({map:floorMap(d,plan)}),0,-pi/2)
  floor.castShadow=false
  box(W/2,-.12,L/2,W+O*2,.23,L+O*2,'#b3a99b',.025)
  const shadow=put(new T.PlaneGeometry(W+4,L+4),W/2,-.245,L/2+.06,new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture(1024,1024,(c,w,h)=>{
    for(let blur of [8,20,45,78]){
      c.fillStyle='#5946374a';c.shadowColor='#382718b3';c.shadowBlur=blur;c.fillRect((2-O)*w/(W+4),(2-O)*h/(L+4),(W+2*O)*w/(W+4),(L+2*O)*h/(L+4))
    }
  })}),0,-pi/2)
  shadow.castShadow=shadow.receiveShadow=false
  const sky=new T.MeshBasicMaterial({map:texture(768,512,(c,w,h)=>{
    c.fillStyle='#e2f0f9';c.fillRect(0,0,w,h)
    for(let i=0;i<8;i++){
      const y=95+rand()*173
      c.fillStyle=i%2?'#e7e5df':'#f3ede6';c.fillRect(i*112,y,101,h-y)
      c.fillStyle='#cdd9dd'
      for(let j=0;j<4;j++)for(let k=0;k<8;k++)c.fillRect(i*112+8+j*24,y+12+k*36,13,22)
    }
    for(let i=0;i<700;i++){
      c.fillStyle=['#a4b993','#b3c598','#d4ddad','#98af87'][i%4]
      let x=rand()*w
      c.beginPath();c.arc(x,350+Math.sin(x*.019)*48+rand()*190,rand()*37+7,0,2*pi);c.fill()
    }
  })})
  const cap='#54514d',wall='#ede3d4'
  for(const room of d.rooms.filter(r=>r.floor==='stone')){
    const [a,b,c,e]=room.bounds
    const tile=new T.MeshStandardMaterial({map:texture(512,512,(ctx,w,h)=>{
      ctx.fillStyle='#bfbbb4';ctx.fillRect(0,0,w,h)
      for(let i=0;i<4;i++)for(let j=0;j<8;j++){
        ctx.fillStyle=(i+j)%3===0?'#e9e9e4':'#f1f0eb';ctx.fillRect(128*i,64*j,126,63)
      }
    })})
    for(const high of [true,false]){
      group=high?full:cut
      const ht=high?H:.955
      box((a+c)/2,ht/2,e-.005,c-a,ht,.008,tile)
      for(const x of [a+.005,c-.005])box(x,ht/2,(b+e)/2,.008,ht,e-b,tile)
    }
  }
  for(const {rect:[a,b,e,f],type,horizontal:h,span:s,outer} of [...plan.segments,...plan.gaps]){
    const x=(a+e)/2,z=(b+f)/2,t=h?f-b:e-a
    function piece(y,height,color,width=s,depth=t,offset=0,side=0,r=0){
      return box(x+(h?offset:side),y,z+(h?side:offset),h?width:depth,height,h?depth:width,color,r)
    }
    group=fixed
    if(type==='wall'){
      const low=outer?.96:1.04
      const [left,right,line,depth,height]=d.recess||[]
      if(h&&Math.abs(f-line)<.001&&a<=left&&e>=right){
        piece((low+height)/2,low-height,wall)
        piece(height/2,height,wall,s,t-depth,0,-depth/2)
        for(const [lo,hi] of [[a,left],[right,e]]){
          if(hi>lo)piece(height/2,height,wall,hi-lo,depth,(lo+hi)/2-x,(t-depth)/2)
        }
      }else piece(low/2,low,wall)
      piece(.045,.09,ivory,s,t+.031)
      group=cut;piece(low+.011,.024,cap)
      group=full;piece((H+low)/2,H-low,wall)
    }else if(type==='window'){
      const sign=z<0?1:-1,y=d.sill,wh=d.windowHeight
      piece(y/2,y,wall);piece(y,.047,white,s,t+.11)
      piece(.365,.57,ivory,s*.81,.095,0,sign*(t/2+.077))
      for(let i=-8;i<=8;i++)piece(.37,.54,white,.041,.045,i*s*.044,sign*(t/2+.135),.008)
      for(let top of [false,true]){
        group=top?full:cut
        let height=top?wh:.215
        piece(y+height/2,height,top?sky:'#c1d7dc',s,.048)
        for(let n of [-1,0,1])piece(y+height/2,height,white,.055,.091,n*(s-.05)/2)
        piece(y+height,.053,white,s,.09)
        if(top)piece((H+wh+y)/2,H-wh-y,wall)
        const dh=top?H-.14:1.13
        for(let k of [-1,1])for(let i=0;i<7;i++){
          cyl(x+k*(s/2+.16-i*.055),dh/2+.03,z+sign*(t/2+.19+.03*(i%2)),.047,dh-.055,i%2?linen:'#c8b7a3')
        }
      }
    }else{
      const door=type==='entry'
      piece(.012,.024,oak)
      for(let n of [-1,1]){
        group=fixed;piece(.52,1.04,door?wood:ivory,.041,t+.065,n*(s-.04)/2)
        group=full;piece((1.04+d.doorHeight)/2,d.doorHeight-1.04,door?wood:ivory,.041,t+.065,n*(s-.04)/2)
      }
      group=full;piece((H+d.doorHeight)/2,H-d.doorHeight,wall);piece(d.doorHeight,.065,ivory,s+.05,t+.065)
      if(door){
        piece(1.05,2.1,wood,s-.08,.09);piece(1.04,.04,dark,.16,.055,.26,-.08)
        group=cut;piece(.46,.92,wood,s-.08,.09)
      }
    }
  }
  group=full;box(W/2,H+.035,L/2,W+.6,.07,L+.6,white).castShadow=false
  function plant(x,y,z,size){
    const u=size
    cyl(x,y+.135*u,z,.17*u,.27*u,ivory,.127*u)
    cyl(x,y+.27*u,z,.15*u,.016*u,'#544436')
    for(let j=0;j<20;j++){
      const a=rand()*pi*2,k=rand()*.245
      const leaf=ball(x+Math.sin(a)*k*u,y+(.47+rand()*.38)*u,z+Math.cos(a)*k*u,.076*u,.28*u,.043*u,['#465d2f','#627a42','#829547','#3e623c'][j%4],(rand()-.5)*1.8)
      leaf.rotation.y=a
    }
  }
  const bookColors=[ivory,clay,sage,oak,dark]
  function books(x,y,z){
    for(let i=0;i<3;i++)box(x,y+.018+.036*i,z,.226,.035,.16,bookColors[i+1],.004,i*.15)
  }
  function legs(w,l,h,c=wood){
    for(const a of [-1,1])for(const b of [-1,1])cyl(a*w,h/2,b*l,.026,h,c,.019)
  }
  function tap(x,y,z){
    cyl(x,y+.115,z,.021,.23,metal);box(x,y+.23,z+.063,.04,.04,.162,metal,.01)
    cyl(x,y+.21,z+.135,.02,.07,metal)
  }
  function lamp(h,r){
    cyl(0,.026,0,r*.78,.05,dark);cyl(0,h/2,0,.017,h,wood)
    cyl(0,h,0,r*.75,r*1.35,ivory,r)
  }
  function fronts(w,l,h,n,c){
    box(0,h/2,0,w,h,l,'#aa9884',.009)
    for(let i=0;i<n;i++){
      const x=-w/2+w/n*(i+.5)
      box(x,h/2+.026,l/2,w/n-.009,h-.06,.04,c,.008)
      box(x+w/n*.32,h*.65,l/2+.035,.018,.14,.026,dark,.006)
    }
  }
  for(const {type,x,z,w,l,angle,y} of plan.items){
    group=new T.Group();fixed.add(group);group.position.set(x,y,z);group.rotation.y=angle*pi/180
    switch(type){
      case 'rug':box(0,.013,0,w,.022,l,rug);break
      case 'sofa':
        legs(w*.43,.36,.15,dark)
        box(0,.235,0,w,.25,l,sofa,.073)
        box(0,.53,-.38,w,.69,.21,sofa,.078)
        for(let i of [-1,1]){
          box(i*(w/2-.095),.437,0,.19,.52,l,sofa,.08)
          box(i*.534,.393,.091,1.04,.19,.732,sofa,.079)
          box(i*.532,.696,-.194,1.054,.552,.232,sofa,.108,0,-.17)
          box(i*.787,.701,.065,.445,.443,.19,i===1?sage:cream,.092,-i*.34,-.31,i*.16)
        }
        box(.386,.65,.14,.45,.32,.196,clay,.095,.15,-.27,.1);break
      case 'coffee':
        legs(.41,.19,.36,dark);box(0,.378,0,w,.063,l,oak,.03);books(-.19,.41,0);plant(.28,.413,.023,.34);break
      case 'tv':
        legs(w*.44,.15,.13);box(0,.276,0,w,.332,l,wood,.022)
        for(let i of [-1,0,1])box(i*w/3,.29,.21,w/3-.01,.277,.026,oak,.007)
        box(0,.47,0,.55,.045,.24,dark,.016);box(0,.56,0,.11,.18,.07,dark)
        box(0,.981,0,1.46,.84,.062,'#292827',.018)
        box(0,.981,.034,1.42,.797,.009,'#394149');plant(.892,.45,0,.56);books(-.9,.45,0);break
      case 'lamp': lamp(1.49,.216);break
      case 'plant':plant(0,0,0,w*2.35);break
      case 'art':
        full.add(group)
        for(const i of [-1,1]){
          const a=i*w*.255
          box(a,1.58,0,w*.45,w*.56,.045,wood)
          box(a,1.58,.027,w*.417,w*.525,.015,ivory)
          ball(a,1.63,.042,w*.125,w*.14,.005,i>0?sage:clay)
          box(a,1.46,.049,w*.324,w*.128,.008,i>0?oak:'#675847')
        }break
      case 'books':
        box(0,.38,0,w,.72,l,oak,.012)
        for(let i=-1;i<=1;i++){
          box(i*.645,.382,.169,.615,.612,.015,'#846247')
          box(i*.645,.382,.176,.615,.031,.033,wood)
          for(let j=0;j<6;j++)box(i*.645-.231+j*.064,.25,.19,.059,.213,.04,bookColors[(j+1+i)%5])
        }
        plant(.69,.744,0,.6);books(-.51,.746,0);break
      case 'bed':
        box(0,.217,0,w,.39,l,wood,.041)
        box(0,.55,-.969,w+.09,1.085,.085,wood,.039)
        box(0,.455,0,w,.265,l,ivory,.113)
        box(0,.583,.232,w+.088,.226,1.557,cream,.111)
        box(0,.655,.622,w+.117,.148,.71,duvet,.071)
        box(0,.732,.314,w+.106,.077,.156,duvet,.035)
        for(let i of [-1,1]){
          box(i*.392,.686,-.682,.728,.236,.465,white,.114,i*.025,.21)
          box(i*.362,.78,-.422,.595,.182,.399,duvet,.09,i*.037,.38)
        }break
      case 'night':
        fronts(w,l,.5,1,oak);cyl(0,.534,0,.092,.049,wood);cyl(0,.643,0,.016,.23,dark);cyl(0,.79,0,.115,.203,ivory,.147);break
      case 'wardrobe':case 'fridge':case 'shelf':{
        const fridge=type==='fridge',shelf=type==='shelf'
        const tall=fridge?1.87:2.26
        for(let high of [false,true]){
          const par=group;group=new T.Group();(high?full:cut).add(group);group.position.copy(par.position);group.rotation.copy(par.rotation)
          const h=high?tall:1.025
          if(shelf){
            for(let i of [-1,1])box(i*(w/2-.018),h/2,0,.036,h,l,wood)
            for(let i=0;i<=(high?5:2);i++){
              box(0,.06+i*.43,0,w,.04,l,oak)
              if(i<(high?5:2))for(let j of [-1,1])box(j*w*.208,.22+i*.43,0,w*.36,.28,l-.045,i%2?sage:linen,.013)
            }
          }else{
            fronts(w,l,h,fridge?1:Math.round(w/.58),fridge?'#dadbd6':'#e0c29e')
            if(fridge)box(0,.614,l/2+.021,w-.008,.016,.01,gray)
            box(0,h,0,w,.027,l+.036,fridge?'#d8d8d4':oak,.008)
          }
          group=par
        }break
      }
      case 'kitchen':case 'counter':
        fronts(w,l,.87,Math.round(w/.52),'#d0d1cb');box(0,.889,0,w,.047,l+.035,oak,.009)
        if(type==='kitchen'){
          box(-.542,.923,0,.59,.024,.502,dark,.01)
          for(let i of [-1,1])for(let j of [-1,1])cyl(-.542+i*.143,.938,j*.117,.091,.005,'#555452')
          box(-.542,.51,.334,.57,.53,.035,dark,.012)
          box(-.542,.706,.365,.46,.026,.03,metal)
          box(.485,.921,0,.576,.027,.421,metal,.013);box(.485,.94,0,.503,.023,.35,'#646866',.011);tap(.485,.932,-.21)
          const upper=group;group=new T.Group();full.add(group);group.position.copy(upper.position);group.rotation.copy(upper.rotation);for(let i=0;i<4;i++)box((i-1.5)*.546,1.928,-.131,.539,.736,.334,ivory,.012)
        }else if(w>.7){plant(.263,.914,-.068,.428);books(-.15,.914,0)}
        break
      case 'dining':
        cyl(0,.73,0,w/2,.055,oak);cyl(0,.375,0,.049,.696,dark,.09);cyl(0,.034,0,.237,.045,dark)
        plant(0,.76,0,.352);for(let i of [-1,1])cyl(i*.244,.768,0,.109,.019,ivory);break
      case 'chair':
        legs(.164,.16,.44);box(0,.459,0,w,.075,l,sage,.034)
        box(0,.663,-.183,w,.424,.057,oak,.028);break
      case 'bath':
        box(0,.234,0,w,.445,l,white,.048)
        box(0,.459,0,w-.11,.048,l-.115,'#b9cfce',.023)
        for(let i of [-1,1]){
          box(i*(w/2-.047),.473,0,.092,.15,l,white,.04)
          box(0,.473,i*(l/2-.047),w,.15,.093,white,.043)
        }tap(-.55,.55,-.29);break
      case 'toilet':
        cyl(0,.201,.039,.18,.38,ivory,.137)
        ball(0,.387,.058,.202,.066,.247,white);ball(0,.425,.089,.133,.032,.168,'#b2bdbb')
        box(0,.473,-.209,.405,.718,.182,white,.042);cyl(0,.835,-.209,.037,.011,metal);break
      case 'washer':
        box(0,.439,0,w,.866,l,white,.028)
        ball(0,.398,.286,.206,.206,.046,metal);ball(0,.398,.306,.16,.16,.049,dark)
        box(.116,.756,.287,.221,.07,.012,dark);break
      case 'sink':
        fronts(w,l,.781,2,oak);box(0,.809,0,w,.122,l,white,.052)
        ball(0,.858,.021,.248,.021,.154,'#b4c7c5');tap(0,.877,-.183)
        const glass=group;group=new T.Group();full.add(group);group.position.copy(glass.position);group.rotation.copy(glass.rotation)
        box(0,1.484,-.207,w,.823,.035,'#b6c7ca',.013);break
      case 'shoe':
        fronts(w,l,.632,2,oak);books(0,.638,0)
        const mirror=group;group=new T.Group();full.add(group);group.position.copy(mirror.position);group.rotation.copy(mirror.rotation)
        box(0,1.444,-.101,w*.82,1.202,.034,wood)
        box(0,1.444,-.08,w*.76,1.15,.015,'#c7d7d6');break
    }
  }
  // Batch static geometry by material. Only the cutaway changes when entering the tour.
  // Use distance to each room boundary for soft ambient shading near corners.
  const formula=d.rooms.map(({bounds:[a,b,c,e]})=>'edge = max(edge, min(min(p.x-('+a.toFixed(3)+'),'+c.toFixed(3)+'-p.x),min(p.z-('+b.toFixed(3)+'),'+e.toFixed(3)+'-p.z)));').join('\n')
  function shade(shader){
    shader.vertexShader='varying vec3 worldPoint;\n'+shader.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n worldPoint=(modelMatrix*vec4(transformed,1.)).xyz;')
    shader.fragmentShader='varying vec3 worldPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 p=worldPoint;
      float edge=-10.;
      ${formula}
      float wallDistance=max(edge,0.);
      float floorContact=smoothstep(0.,.39,p.y);
      float ceilingContact=smoothstep(0.,.48,${H.toFixed(3)}-p.y);
      float ao=(.78+.22*smoothstep(0.,.43,wallDistance))*(.72+.28*floorContact)*(.84+.16*ceilingContact);
      if(p.y>.002)outgoingLight*=ao;
      #include <opaque_fragment>
    `)
  }
  for(const layer of [fixed,cut,full]){
    layer.updateMatrixWorld(true)
    const batches=new Map(),skip=[]
    layer.traverse(m=>{
      if(!m.isMesh)return
      if(!m.castShadow){skip.push(m);return}
      if(!batches.has(m.material))batches.set(m.material,[])
      const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry
      g.applyMatrix4(m.matrixWorld);batches.get(m.material).push(g)
    })
    layer.clear();if(skip.length)layer.add(...skip)
    for(const [mat,geos] of batches){
      if(mat.isMeshStandardMaterial)mat.onBeforeCompile=shade
      const m=new T.Mesh(T.mergeGeometries(geos),mat)
      m.castShadow=m.receiveShadow=true;layer.add(m)
    }
  }
  if(d.model){
    const manager=new T.LoadingManager()
    manager.setURLModifier(url=>{
      if(/^(blob:|data:)/.test(url))return url
      const u=new URL(url,location.href)
      if(u.origin!==location.origin)throw Error('Local assets only')
      return u.href
    })
    const gltf=await new T.GLTFLoader(manager).loadAsync(new URL(d.model.src,base).href)
    const m=gltf.scene;m.scale.setScalar(d.model.scale||1);m.position.fromArray(d.model.position||[0,0,0]);m.rotation.y=(d.model.rotation||0)*pi/180
    m.traverse(n=>{if(n.isMesh)n.castShadow=n.receiveShadow=true})
    ;({full,cut,fixed}[d.model.layer||'full']).add(m)
  }
  const ambient=new T.HemisphereLight(0xfffdfb,0xfff7f0,2)
  const sun=new T.DirectionalLight(0xfff6e8,2.04)
  sun.position.set(W/2-4,9,L/2-4);sun.target.position.set(W/2,0,L/2)
  sun.castShadow=true;sun.shadow.mapSize.set(1536,1536)
  const s=Math.hypot(W,L)*.61
  Object.assign(sun.shadow.camera,{left:-s,right:s,bottom:-s,top:s,near:.1,far:28})
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.014;sun.shadow.bias=-.00015;sun.shadow.radius=3
  scene.add(sun,sun.target,ambient)
  function inside(on){
    cut.visible=!on;full.visible=on
    ambient.intensity=on?2.54:1.84;sun.intensity=on?1.48:2.08
  }
  inside(false)
  return {scene,inside}
}
