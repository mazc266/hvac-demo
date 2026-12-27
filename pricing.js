'use strict'
// 单价保留录入精度；按行四舍五入至分，再累加整数分。
function lineCents(price,quantity){
  if(!/^\d+(\.\d+)?$/.test(price)||!Number.isSafeInteger(quantity)||quantity<1)return null
  const [whole,fraction='']=String(price).split('.')
  const scale=10n**BigInt(fraction.length)
  const value=BigInt(whole+fraction)*BigInt(quantity)*100n
  return (value+scale/2n)/scale
}
function money(cents){
  return cents===null?'待询价':String(cents/100n)+'.'+String(cents%100n).padStart(2,'0')
}
function calculateQuote(items){
  let subtotal=0n
  const missing=[]
  const lines=items.map(({id,price,qty})=>{
    const cents=lineCents(price,qty)
    if(cents===null)missing.push(id)
    else subtotal+=cents
    return {id,price,qty,cents}
  })
  return {lines,missing,subtotal,total:missing.length?null:subtotal}
}
if(typeof module!=='undefined')module.exports={lineCents,money,calculateQuote}

function pricedMode(){return field('priceMode').value==='priced'}
function quoteRows(){
  return [...field('configTable').rows].filter(tr=>/^\d+$/.test(tr.cells[0].textContent))
}
function currentQuote(){
  const prices=new Map(currentEquipment.map(item=>[item[0],item[5]]))
  return calculateQuote(quoteRows().map(tr=>{
    const id=tr.cells[0].textContent
    const quantity=[...tr.cells].find(td=>td.dataset.address.startsWith('H'))
    return {id,price:prices.get(id)??'',qty:Number(quantity.textContent)}
  }))
}
function quoteMessage(q){
  return q.missing.length?'已计价小计 '+money(q.subtotal)+' 元 · '+q.missing.length+' 项待询价，整机总价待定':'机组总价 '+money(q.total)+' 元'
}
function updateChoiceTotals(){
  const table=field('equipmentPreview')
  if(!table.rows.length)return
  const q=currentQuote()
  const cells=(row,values)=>{
    for(const [i,value] of values.entries()){
      const el=row.cells[6+i]||row.appendChild(document.createElement(row.rowIndex?'td':'th'))
      el.textContent=value
    }
  }
  cells(table.rows[0],['数量','合价（元）'])
  q.lines.forEach((item,i)=>cells(table.rows[i+1],[item.qty,money(item.cents)]))
  field('projectAmount').textContent=quoteMessage(q)
}
function renderQuote(table){
  const priced=pricedMode()
  field('printList').textContent=priced?'打印 / 保存带价 PDF':'打印 / 保存无价 PDF'
  field('downloadList').textContent=priced?'导出带价 Excel':'导出无价 Excel'
  field('quoteHint').textContent=priced?'':'无价方案不含单价、合价和总价。'
  if(!priced)return
  const q=currentQuote()
  field('quoteHint').textContent=quoteMessage(q)
  const rows=quoteRows()
  const group=table.querySelector('colgroup')
  group.append(document.createElement('col'),document.createElement('col'))
  const widths=[5,11,9,13,7,6,5,8,9,6,9,10,11]
  const sum=widths.reduce((a,b)=>a+b)
  ;[...group.children].forEach((el,i)=>el.style.width=widths[i]/sum*100+'%')
  function add(row,col,text,formula){
    const td=row.insertCell()
    td.dataset.address=col+(row.rowIndex+1)
    td.textContent=text
    if(formula)td.dataset.formula=formula
    return td
  }
  for(const row of table.rows){
    if(row.classList.contains('head')){
      add(row,'M','单价（元）')
      add(row,'N','合价（元）')
    }else if(row.className) row.lastElementChild.colSpan+=2
  }
  rows.forEach((row,i)=>{
    const item=q.lines[i],n=row.rowIndex+1
    const unit=item.cents===null?'待询价':item.price.replace(/^(\d+)(?:\.(\d*))?$/,(_,a,b='')=>a+'.'+b.padEnd(2,'0'))
    const td=add(row,'M',unit)
    if(item.cents!==null)td.dataset.currency='unit'
    add(row,'N',money(item.cents),'IF(COUNT(H'+n+',M'+n+')=2,ROUND(H'+n+'*M'+n+',2),"待询价")').dataset.currency='amount'
  })
  const range='N'+(rows[0].rowIndex+1)+':N'+(rows.at(-1).rowIndex+1)
  function summary(label,value,formula){
    const row=table.tBodies[0].insertRow()
    row.className='quoteTotal'
    add(row,'B',label).colSpan=12
    add(row,'N',value,formula).dataset.currency='amount'
  }
  if(q.missing.length)summary('已计价小计（元） · 待询价序号 '+q.missing.join('、'),money(q.subtotal),'ROUND(SUM('+range+'),2)')
  summary('机组总价（元） · 按清单所列设备汇总',q.total===null?'待定':money(q.total),
    'IF(COUNT('+range+')='+rows.length+',ROUND(SUM('+range+'),2),"待定")')
}
function addPriceStyles(doc){
  const xfs=doc.querySelector('cellXfs')
  const formats=doc.querySelector('numFmts')||doc.documentElement.insertBefore(doc.createElementNS(doc.documentElement.namespaceURI,'numFmts'),doc.documentElement.firstChild)
  for(const [offset,code] of ['0.00##########','0.00'].entries()){
    const format=doc.createElementNS(doc.documentElement.namespaceURI,'numFmt')
    const id=1+Math.max(163,...Array.from(formats.children,x=>Number(x.getAttribute('numFmtId'))))
    format.setAttribute('numFmtId',id)
    format.setAttribute('formatCode',code)
    formats.appendChild(format)
    const xf=xfs.children[2].cloneNode(true)
    xf.setAttribute('numFmtId',id)
    xf.setAttribute('applyNumberFormat','1')
    xf.querySelector('alignment').setAttribute('horizontal','right')
    xfs.appendChild(xf)
  }
  formats.setAttribute('count',formats.children.length)
  xfs.setAttribute('count',xfs.children.length)
}
