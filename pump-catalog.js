'use strict'
const pumpStock=new Map()
for(const [code,kw,page,rated,curve] of pumpCurves){
  const name=rated?'循环泵':'补水泵'
  const models=code.startsWith('CDM/CDMF')?['CDM','CDMF'].map(prefix=>code.replace('CDM/CDMF',prefix)):[code]
  for(const model of models){
    const [q,h,n,s,v]=rated||[]
    const source=(rated?'TD':'CDM-CDMF')+'.pdf 第'+page+'页'
    const record=[name,'南方泵业',model,'样册流量 '+curve[0][0]+'–'+curve.at(-1)[0]+' m³/h','','',q,h,'',kw,
      rated?(v?'三相380V / 单相220V':'三相380V'):'',n,s,'','','','',source,''].map(x=>String(x??''))
    pumpStock.set(productKey(record),{record,curve,page})
  }
}
function catalogRows(){
  const merged=new Map([...pumpStock].map(([key,v])=>[key,v.record]))
  for(const item of products)merged.set(productKey(item),item)
  return [...merged.values()]
}
function headAt(points,q){
  const i=points.findIndex(([x])=>x>=q)
  if(i<0)return null
  const [x,h]=points[i]
  if(x===q)return {h,method:'原表'}
  if(!i)return null
  const [prev,low]=points[i-1]
  return {h:low+(h-low)*(q-prev)/(x-prev),method:'插值 '+prev+'–'+x}
}
let pumpDesign=null
function renderPumps(){
  const box=field('pumpResults')
  box.replaceChildren()
  if(!pumpDesign){box.textContent='请先在设计计算中填全工况。';return}
  const name=field('pumpType').value
  const [q,h]=pumpDesign[name]
  const selected=currentEquipment.find(r=>r[1]===name)
  if(!selected||!(q>0&&h>0)){box.textContent='请检查单台流量与扬程。';return}
  const matches=[]
  const series=field('pumpSeries')
  series.hidden=name==='循环泵'
  for(const record of catalogRows()){
    const item=pumpStock.get(productKey(record))
    if(!item||record[0]!==name)continue
    if(!series.hidden&&series.value&&record[2].match(/^[A-Z]+/)[0]!==series.value)continue
    const point=headAt(item.curve,q)
    if(point&&point.h>=h)matches.push({record,...point,page:item.page})
  }
  matches.sort((a,b)=>a.h-b.h||Number(a.record[9])-Number(b.record[9])||a.record[2].localeCompare(b.record[2]))
  const current=selected[3]
  const note=document.createElement('p')
  note.textContent='单台 '+q.toFixed(3)+' m³/h，需求扬程 '+h.toFixed(2)+' m。符合 '+matches.length+' 款。'+(current?'项目已选 '+current:'尚未选择')
  const active=pumpStock.get(productKey(selected.slice(1)))
  if(active&&(headAt(active.curve,q)?.h??-1)<h){
    note.textContent+='。已选型号超出样册范围或扬程不足，请重选。'
    note.style.color='#a1430b'
  }
  box.append(note)
  if(!matches.length){box.append('请检查设计工况或在项目设备选择中手动指定其他型号。');return}
  const table=document.createElement('table')
  table.className='dbtable'
  const tr=table.createTHead().insertRow()
  const tbody=table.createTBody()
  for(const title of ['型号','扬程 (m)','余量 (m)','功率 (kW)','库价 (元)','取值方式','PDF 页','操作'])tr.appendChild(document.createElement('th')).textContent=title
  for(const {record,h:actual,method,page} of matches){
    const row=tbody.insertRow(-1)
    for(const v of [record[2],actual.toFixed(2),(actual-h).toFixed(2),record[9],record[4]||'待报价',method,page])viewCell(row,v)
    const btn=document.createElement('button')
    btn.className='btn secondary'
    btn.textContent=selected[2]===record[1]&&current===record[2]?'已选 · 重取库价':'选用'
    btn.onclick=()=>fillSelection(selected[0],name,record[1],record)
    row.insertCell().append(btn)
  }
  box.append(table)
}
const equipmentTypes=['循环泵','补水泵','板式换热器','法兰蝶阀','电动调节阀','Y型过滤器','过滤器','排污阀','温度计','压力表','热表','温度传感器','压力传感器','软连接','止回阀','蝶阀','水表','补水箱','电控柜','管路、管件','底座']
function setupCategories(){
  const category=field('category')
  for(const name of equipmentTypes)category.add(new Option(name,name))
  category.onchange=()=>{
    productPage=0
    field('productFilter').value=''
    field('libraryView').open=true
    renderLibrary()
  }
  field('pumpType').onchange=field('pumpSeries').onchange=renderPumps
  field('typeDownload').onclick=()=>categoryBook(category.value).catch(e=>dbMessage(e.message))
}
async function categoryBook(name){
  const book=new ExcelJS.Workbook()
  const sheet=book.addWorksheet(name,{views:[{state:'frozen',ySplit:1,xSplit:3}]})
  const columns=[0,1,2,4,3]
  if(name==='板式换热器')columns.push(5)
  if(name.endsWith('泵'))columns.push(6,7,9,11,12,10,8,13,14,15,16,17,18)
  sheet.columns=columns.map(i=>({header:libraryHeaders[i],width:i===3?40:i===2||i===17?31:Math.max(18,libraryHeaders[i].length*2+5)}))
  const rows=catalogRows().filter(r=>r[0]===name)
  if(name==='补水泵')rows.sort((a,b)=>Number(a[2].startsWith('CDMF'))-Number(b[2].startsWith('CDMF')))
  for(const record of rows){
    sheet.addRow(columns.map(i=>!record[i]?null:(i===4||i===5||pumpFields[i-4]?.[2])?Number(record[i]):record[i]))
  }
  for(const i of [1,2,3])sheet.getColumn(i).numFmt='@'
  sheet.getColumn(4).numFmt='#,##0.00'
  sheet.getColumn(4).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFFFF2C7'}}
  sheet.getRow(1).height=30
  sheet.getRow(1).eachCell((cell,i)=>{
    cell.font={bold:true,color:{argb:'FFFFFFFF'}}
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:i===4?'FF997112':'FF10546B'}}
    cell.alignment={vertical:'middle',horizontal:'center'}
  })
  sheet.autoFilter={from:'A1',to:{row:Math.max(2,sheet.rowCount),column:columns.length}}
  const help=book.addWorksheet('填写说明')
  help.getColumn(1).width=105
  for(const text of ['每行一个型号。设备名称填写“'+name+'”，品牌和型号必填。','黄色列填写单价（元）。空白保留旧值，0 表示零元。请粘贴数值，不使用公式。','内置南方泵的工况曲线按型号关联，仅需填写单价。补水泵没有额定值时保留空白。','在设备参数与价格页导入此文件，核对数量后确认。已有项目单价保持不变。'])help.addRow([text])
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([await book.xlsx.writeBuffer()]))
  link.download=name+'参数与价格.xlsx'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
