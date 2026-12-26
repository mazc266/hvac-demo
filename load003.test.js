const {test}=require('node:test')
const a=require('node:assert/strict')
const L=require('./load003')
const d={province:'测试省',city:'测试市',type:'测试',state:'新建',standard:'测试版',project:'算例',operator:'测试',
  area:50000,q:45,unit:'W/m²',areaUnit:'m²',loss:'已含',reason:'测试依据',confirmed:true}
const s={...d,rec:45,file:'测试',clause:'测试',year:'测试',limits:'仅测试',status:'已核验'}
const c={name:'最不利',link:true,pIn:90,pOut:60,sOut:50,sIn:40,dp1:20,dp2:30,note:'仅测试'}
const calc=(v={})=>L.building({...d,...v})
test('01 基准',()=>a.equal(calc().base,2250))
test('02 调整',()=>{a.equal(L.building({...d,q:40},s).base,2000);a.equal(s.rec,45)})
test('03 已含',()=>a.throws(()=>calc({add:true,beta:.05,approved:true,basis:'测试'}),/禁止/))
test('04 未含',()=>a.equal(calc({loss:'未含',add:true,beta:.05,approved:true,basis:'测试'}).net,2362.5))
test('05 继承',()=>a.equal(L.condition(c,calc().base).load,2250))
test('06 独立',()=>{const b=calc();a.equal(L.condition({...c,link:false,load:2500},b.base).load,2500);a.equal(b.base,2250)})
test('07 无匹配',()=>{a.ok(!L.matches(d,{...s,city:'其他'}));a.equal(calc().base,2250);a.throws(()=>calc({reason:''}))})
test('08 非法输入',()=>{for(const v of [{area:0},{q:''},{q:-1},{area:Infinity},{unit:''},{q:'abc'}]) a.throws(()=>calc(v))})
test('09 关联重算',()=>a.equal(L.condition(c,calc({area:10000}).base).load,450))
test('10 草案',()=>a.throws(()=>L.building({...d,confirmed:false},{...s,status:'草案'}),/确认/))
test('未知口径及确认',()=>{
  for(const v of [{loss:'未知'},{loss:'未知',handling:'不附加',basis:'测试',add:true},{loss:'未含',add:true,basis:'测试',beta:.05}]) a.throws(()=>calc(v))
})
test('工况输入',()=>{for(const v of [{pIn:''},{sIn:50},{dp1:0},{dp2:-1},{link:false,load:0}]) a.throws(()=>L.condition({...c,...v},2250))})
