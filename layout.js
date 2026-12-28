export function layout(d) {
  const segments=[], gaps=[], blocks=[]
  d.walls.forEach(([axis,line,start,end,outer],id)=>{
    const horizontal=axis==='x', thick=outer?d.outer:d.partition
    const base=outer&&line===0?-thick:line
    function add(a,b,type='wall'){
      if(b<=a)return
      const rect=horizontal?[a,base,b,base+thick]:[base,a,base+thick,b]
      const obj={rect,horizontal,type,outer,span:b-a}
      if(type==='wall')segments.push(obj)
      else gaps.push(obj)
      if(type!=='door')blocks.push(rect)
    }
    let p=start
    for(const [type,,a,b] of d.openings.filter(o=>o[1]===id).sort((a,b)=>a[2]-b[2])){
      add(p,a); add(a,b,type); p=b
    }
    add(p,end)
  })
  const items=d.furniture.map(([type,x,z,w,l,angle,y=0])=>{
    const [u,v]=angle%180?[l/2,w/2]:[w/2,l/2]
    const rect=[x-u,z-v,x+u,z+v]
    if(!['rug','art'].includes(type)&&!y)blocks.push(rect)
    return {type,x,z,w,l,angle,y,rect}
  })
  const roomAt=(x,z)=>d.rooms.findIndex(({bounds:[a,b,c,e]})=>x>=a&&x<=c&&z>=b&&z<=e)
  const free=(x,z)=>x>0&&z>0&&x<d.size[0]&&z<d.size[1]&&!blocks.some(([a,b,c,e])=>
    Math.max(a-x,0,x-c)**2+Math.max(b-z,0,z-e)**2<.145**2)
  function clear([x,z],[a,b]){
    const steps=Math.ceil(Math.hypot(x-a,z-b)/.024)
    for(let i=1;i<=steps;i++)if(!free(x+(a-x)*i/steps,z+(b-z)*i/steps))return false
    return true
  }
  // Breadth-first search on a 5 cm grid, followed by line-of-sight pruning.
  function path(from,to){
    if(!free(...to))return []
    if(clear(from,to))return [to]
    const grid=20,queue=[{pt:from}],seen=new Set()
    for(let k=0;k<queue.length;k++){
      const n=queue[k], [x,z]=n.pt
      if(Math.hypot(x-to[0],z-to[1])<.09&&clear(n.pt,to)){
        let points=[to]
        for(let v=n;v;v=v.prev)points.push(v.pt)
        let result=[]
        for(let i=points.length-1;i>0;){
          let j=0
          while(j<i-1&&!clear(points[i],points[j]))j++
          result.push(points[j]);i=j
        }
        return result
      }
      for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]){
        let a=Math.round(x*grid)+dx,b=Math.round(z*grid)+dz,key=a+','+b
        if(seen.has(key))continue
        seen.add(key)
        const pt=[a/grid,b/grid]
        if(free(...pt)&&clear(n.pt,pt))queue.push({pt,prev:n})
      }
    }
    return []
  }
  return {segments,gaps,items,roomAt,free,path,clear}
}
