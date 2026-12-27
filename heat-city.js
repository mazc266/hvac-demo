'use strict'
// GB 50189-2015 表 3.1.2 代表城市，仅用于初筛；不以冷热程度插值。
const zoneCities={
  严寒:'伊春 黑河 齐齐哈尔 哈尔滨 牡丹江 大庆 佳木斯 阿勒泰 那曲 长春 通化 延吉 通辽 四平 抚顺 阜新 沈阳 本溪 鞍山 呼和浩特 包头 鄂尔多斯 赤峰 大同 乌鲁木齐 克拉玛依 酒泉 西宁 日喀则',
  寒冷:'丹东 大连 张家口 承德 唐山 青岛 洛阳 太原 阳泉 晋城 天水 榆林 延安 宝鸡 银川 平凉 兰州 咸阳 伊宁 拉萨 林芝 北京 天津 石家庄 保定 邢台 济南 德州 郑州 安阳 徐州 运城 西安 吐鲁番 库尔勒 哈密',
  夏热冬冷:'南京 蚌埠 盐城 南通 合肥 安庆 武汉 黄石 汉中 安康 上海 杭州 宁波 温州 宜昌 长沙 南昌 重庆 成都 绵阳',
  夏热冬暖:'福州 厦门 广州 深圳 南宁 海口'
}
const zones=new Map(Object.entries(zoneCities).flatMap(([zone,cities])=>cities.split(' ').map(c=>[c,zone])))
// 河北省公开文件冀环气候〔2023〕189号，附录三表3。县级例外单列。
const hbCold='唐山 秦皇岛 张家口 承德 邯郸 邢台 衡水 石家庄 沧州 保定 廊坊'.split(' ')
const hbSevere='围场 丰宁 隆化 沽源 康保 张北 尚义 赤城 崇礼 蔚县'.split(' ')
for(const city of hbCold)zones.set(city,'寒冷')
for(const city of hbSevere)zones.set(city,'严寒')
function heatMatch(city,type,eff,table,local){
  const zone=zones.get(city)||'分区待核实'
  const range=['严寒','寒冷'].includes(zone)?table[eff]?.[type]:null
  if(local&&local.city===city&&local.type===type&&local.eff===eff&&local.source&&
    Number.isFinite(local.q)&&local.q>0&&['已含','未含'].includes(local.loss))
    return {zone,range,value:local.q,source:'本机确认 · '+local.source,loss:local.loss}
  if(range)return {zone,range,value:(range[0]+range[1])/2,source:'CJJ/T 34-2022 表 3.1.2-1 · 区间中值试算',loss:'已含'}
  return {zone,range:null,value:'',source:'暂无经核验的匹配值',loss:'未知'}
}
function cityFilter(cities,input){
  const key=input.trim().replace(/\s/g,'').replace(/市$/,'')
  return cities.filter(city=>{
    let i=0
    for(const c of city) if(c===key[i])i++
    return i===key.length
  }).sort((a,b)=>Number(b.startsWith(key))-Number(a.startsWith(key)))
}
if(typeof module!=='undefined')module.exports={heatMatch,cityFilter}
function setupCityPicker(cities){
  const dialog=field('cityDialog'),search=field('citySearch'),list=field('cityOptions')
  function showCities(){
    const filtered=cityFilter(cities,search.value)
    list.replaceChildren()
    field('cityCount').textContent=filtered.length?'共 '+filtered.length+' 个选项':'未找到匹配城市，请更换关键词'
    for(const name of filtered){
      const btn=document.createElement('button')
      btn.type='button'
      btn.textContent=name
      btn.setAttribute('aria-pressed',name===field('city').value)
      btn.onclick=()=>{
        dialog.close()
        if(field('city').value===name)return
        field('city').value=name
        updateReference()
      }
      list.append(btn)
    }
    list.scrollTop=0
  }
  field('chooseCity').onclick=()=>{
    search.value=''
    dialog.showModal()
    showCities()
    search.focus()
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'center'})
  }
  field('closeCity').onclick=()=>dialog.close()
  search.oninput=showCities
  search.onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&list.childElementCount===1)list.firstChild.click()
    if(e.key==='ArrowDown')list.firstChild?.focus()
  }
  field('saveHeat').onclick=saveCityRule
  field('restoreHeat').onclick=()=>updateReference(true)
  field('q').addEventListener('input',()=>{showHeatOrigin();calc()})
}
let currentHeat
function heatKey(){
  return 'hvac.heat.v1.'+JSON.stringify([field('city').value,field('building').value,field('efficiency').value])
}
function showHeatOrigin(){
  const unchanged=field('q').value!==''&&+field('q').value===currentHeat.value
  field('qSource').textContent=unchanged||!field('q').value?currentHeat.source:
    '项目手填 · '+(currentHeat.value===''?'须复核项目依据':'原参考 '+currentHeat.value+' W/m²（'+currentHeat.source+'）')
}
function updateReference(generic=false){
  const city=field('city').value,type=field('building').selectedIndex,eff=field('efficiency').value
  let local
  if(generic!==true)try{local=JSON.parse(localStorage.getItem(heatKey()))}catch{}
  currentHeat=heatMatch(city,type,eff,ranges,local)
  const {zone,value,range,loss}=currentHeat
  field('chooseCity').textContent=city+'　·　'+zone
  const exception=city==='承德'?'围场、丰宁、隆化请单独选择。':city==='张家口'?'沽源、康保、张北、尚义、赤城、崇礼、蔚县请单独选择。':''
  field('zoneNotice').textContent=exception
  field('zoneBasis').textContent=hbCold.includes(city)||hbSevere.includes(city)?'河北省冀环气候〔2023〕189号附录三表 3':zones.has(city)?'GB 50189-2015 表 3.1.2':'尚未核实城市分区'
  field('qRec').textContent=range?range.join('～')+' W/m²':'无适用通用区间'
  field('q').value=value
  field('q').placeholder='请按项目资料填写'
  field('heatInfo').textContent=city+' · '+field('building').value+' · '+field('efficiency').selectedOptions[0].text
  field('heatOrigin').value=''
  field('heatLoss').value=''
  field('heatSaved').textContent=''
  field('loss').value='0'
  field('loss').disabled=loss!=='未含'
  field('lossNote').textContent=loss==='已含'?'已含管网损失，不再附加。':loss==='未含'?'按已确认项目依据填写，默认不附加。':'口径未确认，不附加损失。'
  showHeatOrigin()
  calc()
}
function saveCityRule(){
  const source=field('heatOrigin').value.trim(),loss=field('heatLoss').value,q=field('q').valueAsNumber
  const msg=field('heatSaved')
  if(!source||!loss||!(q>0)){msg.textContent='请填写正热指标、依据并确认损失口径。';return}
  const rule={city:field('city').value,type:field('building').selectedIndex,eff:field('efficiency').value,
    q,source,loss,time:new Date().toISOString()}
  try{
    localStorage.setItem(heatKey(),JSON.stringify(rule))
  }catch{msg.textContent='本机保存失败，请检查浏览器存储。';return}
  updateReference()
  msg.textContent='已保存本组合，后续项目自动带入。'
}
