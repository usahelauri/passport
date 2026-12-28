import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {layout} from './layout.js'
const file=new URL(process.argv[2]||'apartment.json',import.meta.url)
const data=JSON.parse(readFileSync(file,'utf8'))
const {free,path,roomAt,clear,segments,gaps}=layout(data)
let tests=0
for(const [i,room] of data.rooms.entries()){
  const [a,b,c,e]=room.bounds
  assert.ok(Math.abs((c-a)*(e-b)-room.area)<.051,room.name)
  const start=room.view.slice(0,2)
  assert.ok(free(...start),room.name)
  assert.equal(roomAt(...start),i)
  for(const other of data.rooms){
    let last=start
    const target=other.view.slice(0,2)
    for(const step of path(start,target)){
      assert.ok(clear(last,step),room.name+' → '+other.name)
      last=step
    }
    assert.deepEqual(last,target)
    tests++
  }
}
assert.ok(Math.abs(data.rooms.reduce((n,r)=>n+r.area,0)-data.area)<.051)
for(const {type,rect:[a,b,c,e]} of [...segments,...gaps]){
  assert.equal(free((a+c)/2,(b+e)/2),type==='door',type+' '+a+' '+b)
}
console.log(tests+' маршрутов проверено. Площади, стены и проёмы согласованы.')
