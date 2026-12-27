'use strict'
// CALC-005 §5，面积单位 m²，分母取未舍入的控制面积。
function areaReserve(selected,required){
  if(!Number.isFinite(selected)||selected<=0||!Number.isFinite(required)||required<=0) return null
  return (selected-required)/required*100
}
if(typeof module!=='undefined') module.exports=areaReserve

const pumpFields=[
 ['brand','品牌'],['model','型号'],['flow','额定流量','m³/h'],['head','额定扬程','m'],
 ['eff','效率','%'],['power','电机功率','kW'],['supply','供电参数'],['speed','转速','r/min'],
 ['npsh','必需汽蚀余量','m'],['port','进出口口径'],['pressure','承压等级'],['material','材质'],
 ['control','控制方式'],['source','厂家资料来源'],['other','其他参数']
]
let selectedPump=null
function setupProposal(){
  field('operationNotes').addEventListener('input',calc)
  field('actualArea').addEventListener('input',calc)
}
function proposal(c){
  const get=id=>field(id).value.trim()
  const pump=Object.fromEntries(pumpFields.map(([key],i)=>[key,selectedPump?.[i<2?i+1:i+4]||'']))
  const params=pumpFields.slice(2).flatMap(([key,title,unit])=>{
    const value=pump[key]
    return value?[title+' '+value+(unit?' '+unit:'')]:[]
  })
  const stock=selectedPump&&pumpStock.get(productKey(selectedPump))
  let pointText='',pumpStatus='待复核'
  if(stock){
    const q=c.f2/c.n,required=val('dp')/9.80665
    const point=headAt(stock.curve,q)
    if(!point||point.h<required)pumpStatus='需重选'
    pointText='单台流量 '+q.toFixed(3)+' m³/h，需求扬程 '+required.toFixed(2)+' m。'+
      (point?'对应扬程 '+point.h.toFixed(2)+' m，余量 '+(point.h-required).toFixed(2)+' m（'+point.method+'）。':'超出样册流量范围。')+
      (pumpStatus==='需重选'?'请重新选型。':'')
  }
  const selected=field('actualArea').valueAsNumber
  const reserve=areaReserve(selected,c.area)
  const status=reserve===null?'实际选用面积待补，实际富余量待核算':
    '实际选用面积 '+selected+' m²，实际富余量 '+reserve.toFixed(3)+'%（'+
    (reserve<0?'面积不足':selected<c.areaM?'未达到目标余量':'达到目标余量')+'）'
  field('actualStatus').textContent=status
  const plate='控制计算面积 '+fmt(c.area,3)+' m²，目标余量 '+val('margin')+'%，目标面积 '+fmt(c.areaM,3)+' m²。'+status+'。'
  const project=(get('projectName')||'项目名称待补')+' · '+get('city')+' · '+get('building')+' · '+field('efficiency').selectedOptions[0].text
  const load='供暖面积 '+get('area')+' m²，通用参考 '+field('qRec').textContent+'，'+field('qSource').textContent+'，项目采用 '+get('q')+' W/m²，损失附加 '+get('loss')+'%，估算负荷 '+fmt(c.Q,2)+' kW。'
  const duty='总台数 '+c.n+' 台，运行 / 备用配置 '+(get('pumpDuty')||'待确认')+'。单台需求按总台数均分试算，备用配置需另行复核。'
  const operation='一次侧热水经板式换热器向二次侧供热，循环泵将热水送往用户。系统配置循环泵 '+c.n+' 台、补水泵 '+c.nm+' 台。'
  const sections=[['项目概况',project],['建筑负荷',load],['工艺描述',operation]]
  if(get('processNote')) sections.push(['工艺补充',get('processNote')])
  return {sections,plate,pump,params,pointText,pumpStatus,duty}
}
