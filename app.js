import {layout} from './layout.js'
import {viewer} from './viewer.js?v=2'
const $=q=>document.querySelector(q)
const paths={
  cube:'M12 2 21 7 21 17 12 22 3 17 3 7Z M3 7 12 12 21 7 M12 12V22',
  plan:'M9 21H3V3H21V21H14 M3 12H9 M14 12H21 M14 3V7 M14 12V16',
  walk:'M13.5 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z M5 13l1.5-4 5-1.6 3.2 4.3 4.3 1.5 M11.5 7.4 10 14l4.6 3.1L16 22 M10 14l-2.2 4.4L4 21',
  expand:'M4 9V4H9 M15 4H20V9 M4 15V20H9 M20 15V20H15',
  shrink:'M9 4V9H4 M15 4V9H20 M9 20V15H4 M15 20V15H20',
  reset:'M4 10a8.3 8.3 0 1 1 .8 6.1 M4 4v6h6',
  plus:'M12 5V19 M5 12H19',minus:'M5 12H19',
  share:'M12 15V2 M7.5 6.5 12 2 16.5 6.5 M6 10H4V20a1 1 0 0 0 1 1H19a1 1 0 0 0 1-1V10H18',
  pin:'M19.5 10c0 5-7.5 12-7.5 12S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0Z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  down:'M6 9 12 15 18 9',left:'M14 6 8 12 14 18',right:'M10 6 16 12 10 18',
  close:'M5 5L19 19 M19 5L5 19',arrow:'M6 18 18 6 M6 6H18V18'
}
function icon(name,size=21){
  return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'
}
document.querySelectorAll('i').forEach(n=>n.innerHTML=icon(n.dataset.i,n.closest('.modes')?18:21))
const query=new URLSearchParams(location.search)
if(query.has('embed'))document.body.classList.add('embed')
const id=query.get('object')
const base=new URL(id&&/^[a-z0-9_-]+$/i.test(id)?'./objects/'+id+'/':'./',location.href)
const money=n=>new Intl.NumberFormat('ru-RU').format(Math.round(n))+' ₽'
const area=n=>n.toFixed(1).replace('.',',')+' м²'
function facts(el,values){
  for(const [name,value] of Object.entries(values)){
    const row=document.createElement('div')
    row.innerHTML='<dt></dt><dd></dd>';row.firstChild.textContent=name;row.lastChild.textContent=value
    el.append(row)
  }
}
async function run(){
  const response=await fetch(new URL('apartment.json',base))
  if(!response.ok)throw Error('Missing apartment')
  const d=await response.json(),plan=layout(d)
  const title=d.title+', '+area(d.area)
  $('h1').textContent=title;document.title=title+' · Вертолёт'
  $('#location span').textContent=d.location
  $('.price strong').textContent=money(d.price);$('.price div').textContent=money(d.price/d.area)+' за м²'
  facts($('#facts'),{'Этаж':d.floor+' из '+d.floors,'Общая площадь':area(d.area),'Потолки':d.height.toFixed(2).replace('.',',')+' м','Ремонт':d.finish})
  facts($('#house dl'),d.house);facts($('#house dl:last-child'),d.features)
  let api
  for(const [i,r] of d.rooms.entries()){
    const btn=document.createElement('button');btn.className='room'
    btn.append(r.name);btn.insertAdjacentHTML('beforeend','<span>'+area(r.area)+'</span>'+icon('arrow'))
    btn.onclick=()=>api?.select(i,true);$('#rooms').append(btn)
    const photo=document.createElement('button');photo.dataset.index=i;photo.className='shot'
    photo.innerHTML='<img alt=""><span></span>';photo.lastChild.append(r.name)
    photo.lastChild.insertAdjacentHTML('beforeend',icon('arrow',17))
    if(r.preview)photo.firstChild.src=new URL(r.preview,base).href
    photo.onclick=()=>{api?.change('3d');api?.select(i);api?.change('walk');api?.scrollHere()}
    $('#gallery').append(photo)
  }
  for(const dir of [-1,1])$(dir===1?'#next':'#prev').onclick=()=>{
    const g=$('#gallery'),step=g.children[1]?.offsetLeft-g.children[0].offsetLeft
    let x=g.scrollLeft+dir*step
    if(dir===1&&g.scrollLeft+g.clientWidth>=g.scrollWidth-2)x=0
    if(dir===-1&&g.scrollLeft<2)x=g.scrollWidth
    g.scrollTo({left:x,behavior:'smooth'})
  }
  $('#share').onclick=async()=>{
    const url=new URL(location.href);url.hash='';url.searchParams.delete('embed')
    if(navigator.share)try{await navigator.share({title,url:url.href});return}catch(e){if(e.name==='AbortError')return}
    $('dialog input').value=url.href;$('#sharing').showModal()
  }
  $('#close').onclick=()=>$('#sharing').close()
  $('#copy').onclick=async()=>{
    const el=$('dialog input');el.select()
    try{await navigator.clipboard.writeText(el.value)}catch{if(!document.execCommand('copy'))return}
    $('#copy').textContent='Ссылка скопирована';setTimeout(()=>$('#copy').textContent='Скопировать ссылку',1800)
  }
  api=await viewer(d,plan,base,icon)
}
run().catch(e=>{console.error(e);$('#loading').textContent='Не удалось открыть квартиру'})
