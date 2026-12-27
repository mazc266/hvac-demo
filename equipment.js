'use strict'
const columnsEquipment=['序号','设备名称','品牌','型号','参数','单价（元）']
const importedEquipment=new Map()
let currentEquipment=[]
function parseEquipment(text,items){
  const input=text.trimStart().replace(/\r\n?/g,'\n')
  const delimiter=input.split('\n')[0].includes('\t')?'\t':','
  const rows=[]
  let row=[],cell='',quoted=false
  for(let i=0;i<=input.length;i++){
    const ch=input[i]??'\n'
    if(ch==='"'){
      if(quoted&&input[i+1]==='"'){cell+='"';i++}
      else quoted=!quoted
    }else if(!quoted&&(ch===delimiter||ch==='\n')){
      row.push(cell.trim());cell=''
      if(ch==='\n'){if(row.some(Boolean))rows.push(row);row=[]}
    }else cell+=ch
  }
  if(quoted||rows.shift()?.join('|')!==columnsEquipment.join('|')||!rows.length)
    throw Error('请使用当前模板，保留表头和至少一行设备。')
  const changes=new Map()
  for(const values of rows){
    const [id,name,brand,model,params,price]=values
    const item=items.find(r=>r[0]===id)
    if(values.length!==6||!item||item[1]!==name) throw Error('请核对序号、名称及列数：'+id+' '+name)
    if(changes.has(id)) throw Error('重复序号 '+id)
    if(price&&(!/^\d+(\.\d+)?$/.test(price)||!Number.isFinite(+price))) throw Error('序号 '+id+' 的单价须为非负数字')
    if(name==='循环泵'&&(brand!==item[2]||model!==item[3])) throw Error('请在上方填写循环泵品牌、型号，再更新模板。')
    if([brand,model,params].some(s=>/^[=+@-]/.test(s)||s.length>120)) throw Error('序号 '+id+' 的文本须为普通文字且每项不超过 120 字')
    changes.set(id,values)
  }
  return changes
}
function applyEquipment(table){
  currentEquipment=[]
  for(const row of table.rows){
    const id=row.cells[0].textContent
    if(!/^\d+$/.test(id)) continue
    const name=row.cells[1].textContent
    const data=importedEquipment.get(id)
    const values=data?.[1]===name?[...data]:[id,name,'','','','']
    const cells=[...row.cells].slice(-4)
    if(name==='管路、管件'&&pipeLinked()){
      values.splice(2,4,'','','一次侧 '+activePipes[0].dn+' / 二次侧 '+activePipes[1].dn,pipeAmount??'')
    }
    if(name==='循环泵'){
      values[2]=field('pump_brand').value.trim()
      values[3]=field('pump_model').value.trim()
    }
    if(values[2]) cells[0].textContent=values[2]
    if(values[3]) cells[1].textContent=values[3]
    if(values[4]) cells[3].textContent=[cells[3].textContent,values[4]].filter(Boolean).join(' · ')
    currentEquipment.push(values)
  }
  field('template').disabled=field('applyData').disabled=false
  renderChoices()
}
function setupEquipment(){
  for(const key of ['brand','model']) field('pump_'+key).addEventListener('input',()=>{
    const pump=currentEquipment.find(v=>v[1]==='循环泵')
    if(pump){
      importedEquipment.delete(pump[0])
      selectedBrands.delete(pump[0])
    }
  })
  const status=field('importStatus'),paste=field('pasteData')
  field('csv').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    try{
      paste.value=await file.text()
      status.textContent='已读取，请核对后导入。'
    }catch{status.textContent='文件读取失败。'}
    e.target.value=''
  }
  field('applyData').onclick=()=>{
    try{
      const changes=parseEquipment(paste.value,currentEquipment)
      for(const [id,values] of changes){selectedBrands.delete(id);importedEquipment.set(id,values)}
      calc()
      status.textContent='已更新 '+changes.size+' 项设备。'
    }catch(error){status.textContent=error.message}
  }
  field('template').onclick=()=>{
    const rows=[columnsEquipment,...currentEquipment]
    const csv=rows.map(row=>row.map(x=>'"'+x.replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
    const link=document.createElement('a')
    link.download='设备参数与价格.csv'
    link.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
}
if(typeof module!=='undefined') module.exports=parseEquipment
