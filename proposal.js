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
function setupProposal(){
  const container=field('pumpData')
  for(const [key,label,unit] of pumpFields){
    const div=document.createElement('div')
    div.className='field'
    const input=document.createElement('input')
    input.id='pump_'+key
    if(unit){input.type='number';input.step='any';input.min='0'}
    const title=document.createElement('label')
    title.htmlFor=input.id
    title.textContent=label+(unit?'（'+unit+'）':'')
    div.append(title,input)
    container.append(div)
  }
  field('selection').addEventListener('input',calc)
  field('actualArea').addEventListener('input',calc)
}
function proposal(c){
  const get=id=>field(id).value.trim()
  const pump=Object.fromEntries(pumpFields.map(([k])=>[k,get('pump_'+k)]))
  const missing=[]
  const params=pumpFields.flatMap(([key,title,unit])=>{
    const value=pump[key]
    if(key==='other'&&!value) return []
    const invalid=unit && (!(+value>0)||!Number.isFinite(+value)||(key==='eff'&&+value>100))
    if(!value||invalid) missing.push(title)
    return [title+' '+(!value||invalid?'待补':value+(unit?' '+unit:''))]
  })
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
  return {sections,plate,pump,params,missing,duty}
}
