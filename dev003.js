'use strict'
const $ = id => document.getElementById(id)
const L = Load003
function fields(container,spec) {
  for(const [id,title,...choices] of spec) {
    const label=document.createElement('label')
    label.textContent=title
    const el=document.createElement(choices.length?'select':'input')
    el.id=id
    if(choices.length) for(const v of choices) el.add(new Option(v||'请选择',v))
    label.append(el)
    container.append(label)
  }
}
const lossOptions=['','已含','未含','未知']
fields($('building'),[['project','项目名称'],['province','省级地区'],['city','城市'],['district','区县（选填）'],
  ['type','建筑类型'],['state','建筑状态','','既有','新建'],['standard','节能标准及版本'],['area','供暖面积 m²']])
fields($('entry'),[['file','来源文件'],['clause','条款 / 表格'],['year','年份'],['limits','适用限制'],
  ['status','来源状态','','已核验','待核实','草案'],['rec','推荐值 W/m²'],['range','范围 W/m²（如有）'],['sourceLoss','损失口径',...lossOptions]])
fields($('adoption'),[['q','采用值 W/m²'],['operator','操作者'],['reason','人工依据 / 修改原因'],['loss','管网损失口径',...lossOptions],
  ['handling','未知口径处理','','不附加','已核实未含'],['basis','口径处理 / β 依据']])
fields($('extra'),[['beta','额外损失系数 β（无量纲）']])
const read = root => Object.fromEntries([...root.querySelectorAll('input,select')].map(e=>
  [e.id,e.type==='checkbox'?e.checked:e.value.trim()]))
const unit='W/m²'
const storageKey='hvac.dev003.v1'
let db={sources:[],versions:[]}
try { db=JSON.parse(localStorage.getItem(storageKey))||db }
catch { $('message').textContent='本地数据读取失败，请检查浏览器存储'; throw Error('存储不可用') }
function persist(next) {
  if((localStorage.getItem(storageKey)||JSON.stringify(db))!==JSON.stringify(db))
    throw Error('其他窗口已修改数据，请刷新后操作')
  localStorage.setItem(storageKey,JSON.stringify(next))
  db=next
}
function selected() {return db.sources.find(s=>String(s.id)===$('record').value)}
function choose() {
  const s=selected()
  $('description').textContent=s ? [s.status==='已核验'?'已核验':s.status+' · 仅供参考',
    '推荐 '+s.rec+' '+unit,s.range,s.file,s.clause,s.year,s.limits,'管网损失 '+s.loss,s.time].join(' ｜ '):
    ($('record').options.length===1?'暂无经核验的匹配值，请人工填写采用值及依据':'请选择来源或人工填写')
  $('confirmed').checked=false
  $('confirmed').disabled=!s
  $('q').value=s?.rec||''
  $('loss').value=s?.loss||''
  $('loss').disabled=!!s
  for(const key of ['reason','handling','basis','beta']) $(key).value=''
  $('add').checked=$('approved').checked=false
}
function match() {
  const select=$('record')
  select.replaceChildren(new Option('人工录入',''))
  const d=read($('building'))
  for(const s of db.sources.filter(s=>L.matches(s,d)))
    select.add(new Option('#'+s.id+' · '+s.status+' · '+s.file+' · '+s.rec+' '+unit,s.id))
  choose()
}
function showError(e,prefix='') {
  const el=$(prefix+e.field)
  $('message').textContent=(el?.parentElement.firstChild.textContent||'')+' '+e.message
  el?.focus()
}
$('insert').onclick=()=>{
  try {
    const d=read($('building')), entry=read($('entry'))
    const region=Object.fromEntries(L.keys.map(k=>[k,d[k]]))
    const s={...region,...entry,loss:entry.sourceLoss,unit,id:db.sources.length+1,time:new Date().toISOString()}
    L.source(s)
    persist({...db,sources:[...db.sources,s]})
    $('feedback').textContent='来源已保存 #'+s.id
    list()
    match()
    update()
  } catch(e) {if(e.field==='loss') e.field='sourceLoss';showError(e)}
}
function addCase(name,c={link:true,name}) {
  const i=$('cases').children.length, prefix='c'+i+'_'
  const box=document.createElement('fieldset')
  box.innerHTML='<legend></legend><label><input type="checkbox" id="'+prefix+'link"> 关联建筑 Qb</label><div class="grid"></div><output></output>'
  box.querySelector('legend').textContent=name
  fields(box.querySelector('div'),[['name','工况名称'],['load','负荷 kW'],['pIn','一次供水'],['pOut','一次回水'],
    ['sOut','二次供水'],['sIn','二次回水'],['dp1','一次允许压降'],['dp2','二次允许压降'],['note','参数来源 / 备注']]
    .map(([k,t])=>[prefix+k,t]))
  $('cases').append(box)
  $(prefix+'link').checked=c.link
  for(const k in c) if(k!=='link') $(prefix+k).value=c[k]
  $(prefix+'name').disabled=i<2
  if(i>=2) {
    const remove=document.createElement('button')
    remove.textContent='移除此自定义工况'
    remove.onclick=()=>{
      const keep=cases().filter((_,j)=>j!==i)
      $('cases').replaceChildren()
      keep.forEach(c=>addCase(c.name,c))
      update()
    }
    box.append(remove)
  }
}
function cases() {
  return [...$('cases').children].map((box,i)=>Object.fromEntries(
    Object.entries(read(box)).map(([k,v])=>[k.slice(('c'+i+'_').length),v])))
}
function inputs() {
  return {...read($('building')),...read($('adoption')),...read($('extra')),unit,areaUnit:'m²',
    confirmed:$('confirmed').checked,add:$('add').checked,approved:$('approved').checked}
}
function update() {
  $('message').textContent='输入未校核 · 旧结果已过期，请重算保存'
  $('handling').disabled=$('loss').value!=='未知'
  $('beta').disabled=$('approved').disabled=!$('add').checked
  let result
  try {
    result=L.building(inputs(),selected())
    $('preview').textContent='试算 Qb = '+result.base+' kW'+($('add').checked?'　Qb,net = '+result.net+' kW':'')
  } catch(e) { $('preview').textContent='试算待补充 · '+e.message }
  cases().forEach((c,i)=>{
    const load=$('c'+i+'_load')
    load.disabled=c.link
    if(c.link) load.value=result?.base??''
    $('cases').children[i].querySelector('output').textContent=c.link?'关联结果待重算':'独立负荷待校核'
  })
}
function restore(v) {
  const setInputs=()=>{
    for(const [id,value] of Object.entries(v.input)) {
      const el=$(id)
      if(!el) continue
      if(el.type==='checkbox') el.checked=value
      else el.value=value
    }
  }
  setInputs()
  match()
  $('record').value=v.source?.id??''
  choose()
  setInputs()
  $('cases').replaceChildren()
  v.conditions.forEach(c=>addCase(c.name,c))
  update()
  $('message').textContent='已载入 V'+v.version+' · 请重新校核，保存将新增版本'
}
function list() {
  $('records').textContent=JSON.stringify(db.sources,null,2)
  $('history').replaceChildren()
  for(const v of [...db.versions].reverse()) {
    const item=document.createElement('details')
    item.innerHTML='<summary></summary><pre></pre>'
    item.firstChild.textContent='V'+v.version+' · '+v.input.project+' · '+v.time+' · '+v.result.base+' kW'
    item.lastChild.textContent=JSON.stringify(v,null,2)
    const button=document.createElement('button')
    button.textContent='载入本版输入（替换当前表单）'
    button.onclick=()=>{restore(v);window.scrollTo(0,0)}
    item.prepend(button)
    item.prepend(item.querySelector('summary'))
    $('history').append(item)
  }
}
$('save').onclick=()=>{
  let prefix=''
  try {
    const input=inputs(),source=selected()||null,result=L.building(input,source)
    const conditions=cases().map((c,i)=>{prefix='c'+i+'_';return L.condition(c,result.base)})
    const version=db.versions.length+1
    const snapshot={version,time:new Date().toISOString(),input,source,result,conditions}
    persist({...db,versions:[...db.versions,snapshot]})
    list()
    conditions.forEach((c,i)=>$('cases').children[i].querySelector('output').textContent='V'+version+' · '+c.load+' kW')
    $('message').textContent='已保存 V'+version+' · Qb '+result.base+' kW · '+conditions.length+' 个工况'
  } catch(e) {showError(e,prefix)}
}
$('more').onclick=()=>{addCase('自定义工况');update()}
document.oninput=({target:t})=>{
  if($('library').contains(t)) return
  if(L.keys.includes(t.id)) match()
  if(t.id==='record') choose()
  if(['loss','handling','basis','beta','add'].includes(t.id)) $('approved').checked=false
  update()
}
match()
addCase('设计工况')
addCase('最不利工况')
list()
update()
$('message').textContent='新项目 · 已保存版本可在计算历史查看'
