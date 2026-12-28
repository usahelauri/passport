export function drawPlan(el,d,plan,select){
  const [W,L]=d.size
  const fmt=n=>n.toFixed(2).replace('.',',')
  const rect=([a,b,c,e],color,more='')=>'<rect x="'+a+'" y="'+b+'" width="'+(c-a)+'" height="'+(e-b)+'" fill="'+color+'" '+more+'/>'
  const line=(x,y,a,b)=>'<path d="M'+x+' '+y+' L'+a+' '+b+'" fill="none" stroke="#484842" stroke-width=".017"/>'
  const label=(x,y,str,size=.21)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="middle" fill="#222">'+str+'</text>'
  let body=''
  d.rooms.forEach(({bounds:r},i)=>{
    body+='<g data-room="'+i+'">'+rect(r,'#fffdf7','class="tile"')+'</g>'
  })
  let furniture=''
  for(const {type:t,x,z,w,l,angle} of plan.items){
    if(t==='art')continue
    furniture+='<g transform="translate('+x+' '+z+') rotate('+(-angle)+')" stroke="#999489" stroke-width=".016">'
    if(['plant','dining','lamp'].includes(t))furniture+='<circle r="'+w/2+'" fill="'+(t==='plant'?'#aab597':'#efe7d8')+'"/>'
    else furniture+=rect([-w/2,-l/2,w/2,l/2],t==='rug'?'#f7f4ed':'#ede7db','rx=".055"')
    if(t==='bed'||t==='sofa'){
      for(let j of [-1,1])furniture+=rect([w*j/4-w*.19,-l/2+.065,w*j/4+w*.19,-l/2+.38],'#fffbf6','rx=".05"')
      furniture+=line(-w/2,-l/2+.46,w/2,-l/2+.46)
    }
    if(t==='bath'||t==='sink')furniture+=rect([-.41*w,-.37*l,.41*w,.37*l],'white','rx=".14"')
    if(t==='kitchen')furniture+='<circle cx="-.62" r=".19" fill="none"/><circle cx=".47" r=".18" fill="white"/>'
    furniture+='</g>'
  }
  body+='<g pointer-events="none">'+furniture
  for(const {rect:r} of plan.segments)body+=rect(r,'#4e4b46')
  for(const {rect:r,horizontal:h,type,span:s} of plan.gaps){
    const [a,b,c,e]=r
    if(type==='window'){
      body+=rect(r,'#e1eff1','stroke="#708b96" stroke-width=".025"')+(h?line(a,(b+e)/2,c,(b+e)/2):line((a+c)/2,b,(a+c)/2,e))
    }else{
      const flip=b>=L||b<L/2?1:-1
      const start=h?(flip===1?e:b):a
      body+=h?line(a,start,a,start+flip*s)+'<path d="M'+c+' '+start+'a'+s+' '+s+' 0 0 '+(flip===1?1:0)+' '+(-s)+' '+(flip*s)+'" stroke="#927d5e" fill="none" stroke-width=".018"/>':
      line(start,e,start-s,e)+'<path d="M'+start+' '+b+'a'+s+' '+s+' 0 0 0 '+(-s)+' '+s+'" stroke="#927d5e" fill="none" stroke-width=".018"/>'
    }
  }
  body+=line(0,-.55,W,-.55)+line(0,-.43,0,-.67)+line(W,-.43,W,-.67)+label(W/2,-.68,fmt(W)+' м',.25)
  body+=line(-.55,0,-.55,L)+line(-.43,0,-.67,0)+line(-.43,L,-.67,L)+'<g transform="translate(-.69 '+L/2+') rotate(-90)">'+label(0,0,fmt(L)+' м',.25)+'</g>'
  body+='</g>'
  el.innerHTML='<svg viewBox="-1.05 -1.16 '+(W+1.85)+' '+(L+2.55)+'" xmlns="http://www.w3.org/2000/svg">'+body+'</svg>'
  d.rooms.forEach(({bounds:[a,b,c,e],name,area},i)=>{
    const x=(a+c)/2,z=(b+e)/2,small=c-a<1.6
    const g=el.querySelector('[data-room="'+i+'"]')
    const txt=document.createElementNS('http://www.w3.org/2000/svg','g')
    txt.setAttribute('pointer-events','none')
    txt.innerHTML=rect([x-(small?.588:.74),z-.294,x+(small?.588:.74),z+.294],'#fffffff2','rx=".1"')+label(x,z-.048,'',small?.198:.234)+label(x,z+.192,area.toFixed(1).replace('.',',')+' м²',.221)
    txt.querySelector('text').textContent=name
    el.firstChild.append(txt)
    g.addEventListener('click',()=>select(i))
  })
}
