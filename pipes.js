'use strict'
// 金额按每行四舍五入到分，长度以米计，离散管件以整件计。
function pipeLineCost(quantity,price,unit){
  const q=String(quantity).trim(),p=String(price).trim()
  const decimal=/^\d+(?:\.\d+)?$/
  if(!q)return {unused:true}
  if(!decimal.test(q)||!Number.isFinite(+q)||(unit!=='m'&&!/^\d+$/.test(q)))
    return {error:unit==='m'?'长度须为非负数':'数量须为非负整数'}
  const [whole,fraction='']=q.split('.')
  const count=BigInt(whole+fraction)
  if(!count)return {cents:0n}
  if(!p)return {error:'待询价'}
  if(!decimal.test(p)||!Number.isFinite(+p))return {error:'单价须为非负数'}
  const [yuan,sub='']=p.split('.')
  const scale=10n**BigInt(fraction.length+sub.length)
  return {cents:(count*BigInt(yuan+sub)*100n+scale/2n)/scale}
}
function pipeSummary(items){
  let subtotal=0n,errors=0,used=0
  const lines=items.map(item=>{
    const result=pipeLineCost(item.qty,item.price,item.unit)
    if(item.custom&&(!item.name||!item.unit)) result.error='请补齐名称和单位'
    if(!result.unused)used++
    if(result.error)errors++
    else subtotal+=result.cents??0n
    return result
  })
  return {lines,subtotal,total:used&&!errors?subtotal:null,errors}
}
if(typeof module!=='undefined')module.exports={pipeLineCost,pipeSummary}

const pipeSides=['一次侧','二次侧']
const pipeDrafts=new Map()
const pipeKeys=(side,dn)=>'hvac.pipe.v1.'+side+'.'+dn
const emptyPipeItems=()=>['直管','弯头','三通','法兰','异径管','垫片','螺栓'].map((name,i)=>({
  name,unit:i===0?'m':i===3||i===5?'片':i===6?'套':'个',qty:'',price:'',spec:''
}))
let activePipes=[],pipeMode=null,pipeAmount=null
function pipeLinked(){
  return activePipes.length===2 && field('pipeLinked').checked
}
function pipeDraft(side,dn){
  const key=pipeKeys(side,dn)
  if(!pipeDrafts.has(key)){
    let saved
    try{saved=JSON.parse(localStorage.getItem(key))}catch{field('pipeNotice').textContent='无法读取本机模板，请检查浏览器存储。'}
    pipeDrafts.set(key,{side,dn,key,items:saved||emptyPipeItems(),saved:!!saved})
  }
  return pipeDrafts.get(key)
}
function syncPipes(dn1,dn2){
  if(!dn1||!dn2){
    activePipes=[]
    pipeAmount=null
    field('pipeContent').hidden=true
    field('pipeWait').hidden=false
    return
  }
  if(activePipes[0]?.dn===dn1&&activePipes[1]?.dn===dn2)return
  field('pipeNotice').textContent=''
  activePipes=[pipeDraft(0,dn1),pipeDraft(1,dn2)]
  field('pipeWait').hidden=true
  field('pipeContent').hidden=false
  if(pipeMode===null&&activePipes.some(p=>p.saved))pipeMode=true
  field('pipeLinked').checked=!!pipeMode
  buildPipeTables()
  updatePipeSummary()
}
function editPipe(draft){
  field('pipeNotice').textContent=''
  draft.saved=false
  field('pipeState'+draft.side).textContent='项目已修改'
  pipeMode=true
  field('pipeLinked').checked=true
  updatePipeSummary()
  calc()
}
function buildPipeTables(){
  const host=field('pipeTables')
  host.replaceChildren()
  activePipes.forEach(draft=>{
    const {side,dn,items}=draft
    const card=document.createElement('section')
    card.className='card'
    card.innerHTML='<h2><span></span><small class="tag" id="pipeState'+side+'"></small><strong id="pipeSum'+side+'"></strong></h2>'+
      '<div style="overflow:auto"><table><thead><tr><th>材料名称</th><th>规格补充</th><th>单位</th><th>数量</th><th>单价（元）</th><th>合价（元）</th><th></th></tr></thead><tbody></tbody></table></div>'+
      '<button class="btn secondary" type="button">＋ 添加管件</button> <button class="btn" type="button">保存该侧管径模板</button>'
    host.append(card)
    card.querySelector('h2 span').textContent=pipeSides[side]+' · '+dn
    field('pipeState'+side).textContent=draft.saved?'已保存模板':'项目用量'
    const body=card.querySelector('tbody')
    items.forEach((item,i)=>{
      const row=body.insertRow()
      function input(key,label,placeholder){
        const el=document.createElement('input')
        el.id='pipe_'+side+'_'+i+'_'+key
        el.setAttribute('aria-label',pipeSides[side]+item.name+label)
        el.value=item[key]
        el.placeholder=placeholder
        if(['qty','price'].includes(key))el.inputMode='decimal'
        el.oninput=()=>{item[key]=el.value.trim();editPipe(draft)}
        row.insertCell().append(el)
      }
      if(item.custom)input('name','名称','材料名称')
      else viewCell(row,item.name)
      input('spec','规格','如材质、壁厚')
      if(item.custom)input('unit','单位','个')
      else viewCell(row,item.unit)
      input('qty','数量','未使用')
      input('price','单价','待询价')
      row.insertCell().id='pipeCost'+side+'_'+i
      const remove=row.insertCell()
      if(item.custom){
        const btn=document.createElement('button')
        btn.textContent='移除'
        btn.onclick=()=>{items.splice(i,1);buildPipeTables();editPipe(draft)}
        remove.append(btn)
      }
    })
    const [add,save]=card.querySelectorAll('.btn')
    add.onclick=()=>{
      items.push({name:'',spec:'',unit:'个',qty:'',price:'',custom:true})
      buildPipeTables()
      editPipe(draft)
      field('pipe_'+side+'_'+(items.length-1)+'_name').focus()
    }
    save.onclick=()=>{
      if(items.some(x=>!x.name||!x.unit||pipeLineCost(x.qty,'0',x.unit).error||!validPrice(x.price))){
        field('pipeNotice').textContent='请检查名称、单位、数量或单价格式。'
        return
      }
      try{
        localStorage.setItem(draft.key,JSON.stringify(items))
        draft.saved=true
        field('pipeState'+side).textContent='已保存模板'
        field('pipeNotice').textContent=pipeSides[side]+' '+dn+' 模板已保存。下次匹配时自动读取。'
      }catch{field('pipeNotice').textContent='模板未保存，请检查本机存储空间。'}
    }
  })
}
function updatePipeSummary(){
  const totals=activePipes.map(({side,items})=>{
    const q=pipeSummary(items)
    q.lines.forEach((line,i)=>{
      const cell=field('pipeCost'+side+'_'+i)
      cell.textContent=line.error||(line.unused?'—':money(line.cents))
      cell.className=line.error?'pipeError':''
    })
    field('pipeSum'+side).textContent=q.total===null?(q.errors?'待补 · 已计 '+money(q.subtotal)+' 元':'待填写数量'):money(q.total)+' 元'
    return q.total
  })
  pipeAmount=totals.every(t=>t!==null)?money(totals[0]+totals[1]):null
  field('pipeTotal').textContent='管路管件合计　'+(pipeAmount===null?'待补齐':pipeAmount+' 元')
  field('pipeLinkStatus').textContent=pipeLinked()?(pipeAmount===null?'整机清单已标记待询价':'已计入整机清单，仅计一次'):'整机清单使用原整项报价'
}
function setupPipes(){
  field('pipeLinked').onchange=()=>{
    pipeMode=field('pipeLinked').checked
    updatePipeSummary()
    calc()
  }
  field('pipeExcel').onclick=async()=>{
    try{
      const wb=new ExcelJS.Workbook()
      const ws=wb.addWorksheet('管路管件',{views:[{state:'frozen',ySplit:2}]})
      ws.mergeCells('A1:H1')
      ws.getCell('A1').value=field('projectName').value+' · 管路管件估价'
      ws.addRow(['系统','估算管径','材料名称','规格补充','单位','数量','单价（元）','合价（元）'])
      ;[20,15,20,32,10,14,17,18].forEach((w,i)=>ws.getColumn(i+1).width=w)
      for(const {side,dn,items} of activePipes){
        const q=pipeSummary(items)
        items.forEach((x,i)=>{
          if(!x.qty)return
          const {error,cents}=q.lines[i]
          ws.addRow([pipeSides[side],dn,x.name,x.spec,x.unit,error?x.qty:Number(x.qty),x.price&&validPrice(x.price)?Number(x.price):x.price,error||Number(cents)/100])
        })
        ws.addRow([pipeSides[side]+'小计',null,null,null,null,null,null,q.total===null?'待补齐':Number(q.total)/100])
      }
      ws.addRow(['管路管件合计',null,null,null,null,null,null,pipeAmount===null?'待补齐':Number(pipeAmount)])
      ws.getColumn(8).numFmt='0.00'
      for(const n of [1,2,ws.rowCount]){
        ws.getRow(n).height=24
        ws.getRow(n).eachCell(cell=>{
          cell.font={bold:true,color:{argb:'FFFFFFFF'}}
          cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF176B87'}}
        })
      }
      const a=document.createElement('a')
      a.href=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()]))
      a.download='管路管件估价.xlsx'
      a.click()
      setTimeout(()=>URL.revokeObjectURL(a.href),30000)
    }catch(e){field('pipeNotice').textContent='导出失败：'+e.message}
  }
}
