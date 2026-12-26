'use strict'
const Load003 = (() => {
  const keys = ['province','city','district','type','state','standard']
  const matches = (a,b) => keys.every(k => a[k] === b[k])
  function check(ok, field, message) {
    if (!ok) throw Object.assign(new Error(message), {field})
  }
  function number(data,k,positive=true) {
    const v = data[k]
    check(v != null && String(v).trim() && Number.isFinite(+v) && (!positive || +v>0),
      k, positive ? '请填写正数' : '请填写有效数字')
    return +v
  }
  function required(data,fields) {
    for(const k of fields) check(String(data[k] ?? '').trim(),k,'请补充必填信息')
  }
  function region(d) {
    required(d, keys.filter(k=>k!=='district'))
  }
  function source(s) {
    region(s)
    required(s,['file','clause','year','limits','status','loss'])
    number(s,'rec')
    check(s.unit==='W/m²','unit','热指标单位缺失或错误')
  }
  function building(d,s) {
    region(d)
    required(d,['project','operator','loss'])
    check(d.unit==='W/m²' && d.areaUnit==='m²','area','面积或热指标单位错误')
    const base = number(d,'area') * number(d,'q') / 1000
    check(Number.isFinite(base) && base>0,'area','负荷超出范围')
    if(s) {
      source(s)
      check(matches(d,s) && s.loss===d.loss,'record','来源与建筑或损失口径不匹配')
      check(d.confirmed,'confirmed','请明确确认来源适用性')
    }
    if(!s || +d.q!==+s.rec) required(d,['reason'])
    if(d.loss==='未知') {
      required(d,['handling','basis'])
      check(d.handling==='不附加' || d.handling==='已核实未含','handling','请选择处理方式')
    }
    let net = base
    if(d.add) {
      check(d.loss==='未含' || (d.loss==='未知' && d.handling==='已核实未含'),
        'add','已含或未明确排除管网损失，禁止附加')
      required(d,['basis'])
      check(d.approved,'approved','请确认项目要求及系数')
      const beta = number(d,'beta',false)
      check(beta>=0,'beta','系数不能为负')
      net *= 1+beta
      check(Number.isFinite(net),'beta','负荷超出范围')
    }
    return {base,net}
  }
  function condition(c,base) {
    required(c,['name','note'])
    for(const k of ['pIn','pOut','sOut','sIn']) number(c,k,false)
    check(+c.pIn>+c.pOut,'pIn','一次供水须高于回水')
    check(+c.sOut>+c.sIn,'sOut','二次供水须高于回水')
    number(c,'dp1')
    number(c,'dp2')
    return {...c,load:number(c.link ? {load:base}:c,'load')}
  }
  return {keys,matches,source,building,condition}
})()
if(typeof module!=='undefined') module.exports=Load003
