'use strict'
const libraryHeaders=['设备名称','品牌','型号','参数','单价（元）','板换实际面积（m²）',
  ...pumpFields.slice(2).map(([,name,unit])=>name+(unit?'（'+unit+'）':''))]
const productKey=record=>JSON.stringify(record.slice(0,3))
const dbMessage=message=>{field('libraryStatus').textContent=message}
let libraryDB,products=[],pendingProducts=[]
const selectedBrands=new Map()
function validPrice(value){
  return value===''||(/^\d+(\.\d+)?$/.test(value)&&Number.isFinite(+value))
}
async function connectLibrary(){
  libraryDB=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('HVAC-DEV-equipment',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('products')
    req.onerror=()=>reject(req.error)
    req.onsuccess=()=>resolve(req.result)
  })
  libraryDB.onversionchange=()=>libraryDB.close()
  await refreshLibrary()
  field('bookFile').disabled=false
  field('backupBook').disabled=false
  dbMessage('本机设备库已连接')
}
function transact(records){
  return new Promise((resolve,reject)=>{
    const tx=libraryDB.transaction('products',records?'readwrite':'readonly')
    const store=tx.objectStore('products')
    tx.onabort=()=>reject(tx.error||Error('未保存'))
    if(records) for(const record of records) store.put(record,productKey(record))
    const result=store.getAll()
    tx.oncomplete=()=>resolve(result.result)
  })
}
async function refreshLibrary(records){
  products=await transact(records)
  field('libraryCount').textContent=products.length+' 个型号'
  renderLibrary()
  if(currentEquipment.length&&field('configTable').rows.length) renderChoices()
}
function viewCell(row,text){
  const cell=row.insertCell()
  cell.textContent=text
  return cell
}
let productPage=0
function renderLibrary(){
  const target=field('productRows')
  target.replaceChildren()
  const query=field('productFilter').value.trim().toLowerCase()
  const matches=catalogRows().filter(r=>(query||r[0]===field("category").value)&&r.slice(0,4).join(' ').toLowerCase().includes(query))
  const pages=Math.max(1,Math.ceil(matches.length/30))
  productPage=Math.min(productPage,pages-1)
  field('matchCount').textContent='匹配 '+matches.length+' 项，第 '+(productPage+1)+' / '+pages+' 页'
  field('prevProducts').disabled=productPage===0
  field('nextProducts').disabled=productPage===pages-1
  for(const item of matches.slice(productPage*30,productPage*30+30)){
    const row=target.insertRow()
    for(const v of item.slice(0,3)) viewCell(row,v)
    viewCell(row,[item[3],...item.slice(5).map((v,i)=>v?libraryHeaders[i+5]+' '+v:'')].filter(Boolean).join(' · ')||'—')
    const price=priceEditor(item[4],'库单价 '+item[2])
    row.insertCell().append(price)
    const save=document.createElement('button')
    save.className='btn secondary'
    save.textContent='保存库价'
    save.onclick=async()=>{
      const updated=item.slice()
      if(pendingProducts.length) return dbMessage('存在未确认的 Excel 导入。请先完成导入或取消。')
      updated[4]=price.value.trim()
      if(!validPrice(updated[4])) return dbMessage('请输入非负单价或留空。')
      try{
        await refreshLibrary([updated])
        dbMessage('库价已保存。已选项目保留原单价，重新选择型号可取新价。')
      }catch(e){dbMessage('保存失败：'+e.message)}
    }
    row.insertCell().append(save)
  }
}
function priceEditor(value,title){
  const input=document.createElement('input')
  input.inputMode='decimal'
  input.placeholder='待询价'
  input.value=value
  input.setAttribute('aria-label',title)
  return input
}
function selectBox(title,items,chosen,empty){
  const el=document.createElement('select')
  el.setAttribute('aria-label',title)
  el.add(new Option(empty,''))
  for(const entry of new Set([...items,chosen].filter(Boolean))) el.add(new Option(entry,entry))
  el.value=chosen
  return el
}
function fillSelection(id,name,brand,record){
  const previous=importedEquipment.get(id)
  if(name==='循环泵'){
    selectedPump=record?.slice()||null
  }
  if(name==='板式换热器'&&(record?.[5]||previous?.area)){
    field('actualArea').value=record?.[5]||''
  }
  selectedBrands.set(id,brand)
  if(record){
    const details=[record[3]]
    if(name!=='循环泵'){
      for(let i=6;i<record.length;i++) if(record[i]) details.push(libraryHeaders[i]+' '+record[i])
    }
    const data=[id,name,brand,record[2],details.filter(Boolean).join(' · '),record[4]]
    data.area=record[5]
    importedEquipment.set(id,data)
  }else importedEquipment.delete(id)
  calc()
}
function renderChoices(){
  renderPumps()
  const preview=field('equipmentPreview')
  preview.replaceChildren()
  const labels=preview.insertRow()
  for(const value of columnsEquipment) labels.appendChild(document.createElement('th')).textContent=value
  for(const values of currentEquipment){
    const [id,name,brand,model,params,price]=values
    const row=preview.insertRow()
    viewCell(row,id);viewCell(row,name)
    const options=catalogRows().filter(p=>p[0]===name)
    const chosen=brand||selectedBrands.get(id)||''
    const brands=selectBox('品牌 '+id,options.map(p=>p[1]),chosen,options.length?'选择品牌':'暂无数据')
    const byBrand=options.filter(p=>p[1]===chosen)
    const models=selectBox('型号 '+id,byBrand.map(p=>p[2]),model,'选择型号')
    brands.onchange=()=>fillSelection(id,name,brands.value,null)
    models.onchange=()=>fillSelection(id,name,chosen,byBrand.find(p=>p[2]===models.value))
    row.insertCell().append(brands)
    row.insertCell().append(models)
    viewCell(row,params||'—')
    const input=priceEditor(price,'项目单价 '+id)
    if(name==='管路、管件'&&pipeLinked()){
      brands.disabled=models.disabled=input.disabled=true
      input.title='由管路管件明细汇总，请在管路管件页修改'
    }
    input.oninput=()=>{
      const value=input.value.trim()
      input.setCustomValidity(validPrice(value)?'':'请输入非负单价或留空')
      if(!input.reportValidity()) return
      values[5]=value
      const prev=importedEquipment.get(id)
      const data=values.slice()
      data.area=prev?.area
      importedEquipment.set(id,data)
      updateChoiceTotals()
    }
    input.onblur=()=>{input.value=values[5]}
    row.insertCell().append(input)
  }
  updateChoiceTotals()
}
async function downloadBook(backup){
  const wb=new ExcelJS.Workbook()
  const ws=wb.addWorksheet('设备库',{views:[{state:'frozen',ySplit:1,xSplit:3}]})
  ws.columns=libraryHeaders.map((header,i)=>({header,width:i===3?42:Math.max(19,header.length*2+6)}))
  const header=ws.getRow(1)
  header.height=29
  header.eachCell(cell=>{
    cell.font={bold:true,color:{argb:'FFFFFFFF'}}
    cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF176B87'}}
    cell.alignment={vertical:'middle',horizontal:'center'}
  })
  for(const i of [1,2,3]) ws.getColumn(i).numFmt='@'
  if(backup) for(const item of products) ws.addRow(item)
  const info=wb.addWorksheet('填写说明')
  info.getColumn(1).width=95
  for(const note of ['第一张表每行一个型号，设备名称、品牌、型号必填，单价为元，未知可空。','板换面积和泵参数按表头单位填写数字，效率以百分数填写。请粘贴数值，不要使用公式。','相同设备名称、品牌、型号会整行更新，空白字段会清空原值。','项目设备名称必须与清单一致。以下列出可匹配的名称。',...new Set(currentEquipment.length?currentEquipment.map(v=>v[1]):['板式换热器','法兰蝶阀','电动调节阀','Y型过滤器','排污阀','温度计','压力表','热表','温度传感器','压力传感器','循环泵','软连接','止回阀','蝶阀','补水泵','水表','补水箱','电控柜','管路、管件','底座'])])info.addRow([note])
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}))
  link.download=backup?'设备库备份.xlsx':'设备库导入模板.xlsx'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
async function readBook(file){
  if(!/\.xlsx$/i.test(file.name)) throw Error('请选择 .xlsx 文件')
  const wb=new ExcelJS.Workbook()
  await wb.xlsx.load(await file.arrayBuffer())
  const sheet=wb.worksheets[0]
  if(!sheet) throw Error('没有可用工作表')
  const indexes=new Map()
  sheet.getRow(1).eachCell((cell,col)=>{
    const label=cell.text.trim()
    const index=libraryHeaders.indexOf(label==='单价'?'单价（元）':label)
    if(index<0) return
    if(indexes.has(index)) throw Error('重复表头 '+label)
    indexes.set(index,col)
  })
  if(![0,1,2,4].every(i=>indexes.has(i))) throw Error('首行需要设备名称、品牌、型号和单价（元）。请使用模板。')
  const category=equipmentTypes.includes(sheet.name)?sheet.name:null
  const previous=new Map(catalogRows().map(r=>[productKey(r),r]))
  const staged=new Map()
  sheet.eachRow((row,n)=>{
    if(n===1)return
    const data=libraryHeaders.map((title,i)=>{
      if(!indexes.has(i))return ''
      const cell=row.getCell(indexes.get(i))
      if(cell.formula||cell.type===ExcelJS.ValueType.Formula||cell.type===ExcelJS.ValueType.Error)
        throw Error('第 '+n+' 行 '+title+' 请粘贴实际值')
      const value=cell.text.trim()
      if(value&&i===4&&!validPrice(value)) throw Error('第 '+n+' 行单价无效')
      if(value&&(i===5||(i>=6&&pumpFields[i-4]?.[2]))){
        const num=i===8&&typeof cell.value==='number'&&cell.numFmt?.includes('%')?cell.value*100:Number(value)
        if(!(num>0)||!Number.isFinite(num)||(i===8&&num>100)) throw Error('第 '+n+' 行 '+title+' 无效')
        return String(num)
      }
      return value
    })
    if(!data.some(Boolean))return
    if(!data.slice(0,3).every(Boolean))throw Error('第 '+n+' 行缺设备名称、品牌或型号')
    const key=productKey(data)
    if(staged.has(key))throw Error('第 '+n+' 行重复：'+data.slice(0,3).join(' / '))
    if(category&&data[0]!==category)throw Error('第 '+n+' 行设备类别与工作表不符')
    const old=previous.get(key)
    staged.set(key,category&&old?data.map((v,i)=>v||old[i]):data)
  })
  if(!staged.size)throw Error('没有数据行')
  return [...staged.values()]
}
function setupLibrary(){
  setupCategories()
  renderLibrary()
  const file=field('bookFile'),confirm=field('saveBook')
  const cancel=field('cancelBook')
  cancel.onclick=()=>{
    pendingProducts=[]
    cancel.hidden=confirm.hidden=true
    dbMessage('已取消，设备库未更改。')
  }
  field('productFilter').oninput=()=>{productPage=0;renderLibrary()}
  field('prevProducts').onclick=()=>{productPage--;renderLibrary()}
  field('nextProducts').onclick=()=>{productPage++;renderLibrary()}
  field('blankBook').onclick=()=>downloadBook(false).catch(e=>dbMessage(e.message))
  field('backupBook').onclick=()=>downloadBook(true).catch(e=>dbMessage(e.message))
  file.onchange=async()=>{
    if(!file.files.length)return
    cancel.hidden=confirm.hidden=true
    pendingProducts=[]
    file.disabled=true
    dbMessage('正在读取第一张工作表…')
    try{
      pendingProducts=await readBook(file.files[0])
      const existing=new Set(products.map(productKey))
      const updates=pendingProducts.filter(r=>existing.has(productKey(r))).length
      dbMessage('新增 '+(pendingProducts.length-updates)+' 项，更新 '+updates+' 项。按设备名称、品牌、型号匹配。分类模板留空保留原值，通用模板整行替换。')
      cancel.hidden=confirm.hidden=false
    }catch(e){dbMessage('未导入：'+e.message)}
    finally{file.value='';file.disabled=false}
  }
  confirm.onclick=async()=>{
    cancel.disabled=confirm.disabled=file.disabled=true
    try{
      await refreshLibrary(pendingProducts)
      dbMessage('已保存 '+pendingProducts.length+' 项，项目已选设备保留原值。')
      cancel.hidden=confirm.hidden=true
      pendingProducts=[]
    }catch(e){dbMessage('未保存：'+e.message)}
    finally{cancel.disabled=confirm.disabled=file.disabled=false}
  }
  connectLibrary().catch(e=>dbMessage('本机存储不可用：'+e.message))
}
