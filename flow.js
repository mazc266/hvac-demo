'use strict'
// 图纸只消费现有计算与选型结果，所有尺寸为 SVG 图纸坐标。
function flowPump(name,number,count){
  const row=currentEquipment.find(r=>r[1]===name)
  const [q,h]=pumpDesign[name]
  const [,,brand,model]=row||[]
  const key=productKey([name,brand,model])
  const stock=pumpStock.get(key)
  const record=name==='循环泵'?selectedPump:catalogRows().find(r=>productKey(r)===key)
  const point=stock&&headAt(stock.curve,q)
  const failed=stock&&(!point||point.h<h)
  const power=record?.[9]
  const status=!model?'待选型':failed?'需重选':!stock?'待核曲线':point.method==='原表'?'样册点':'插值'
  return {number,count,model:model||'待选型',brand:brand||'—',status,failed,
    power:power?fmt(+power):'—',flow:fmt(q,3),head:fmt(h),actual:point?fmt(point.h):'—',
    source:stock?(name==='循环泵'?'TD':'CDM/CDMF')+' 第 '+stock.page+' 页':'—'}
}
function drawFlow(c){
  const cp=flowPump('循环泵','01',c.n),mp=flowPump('补水泵','02',c.nm)
  const project=field('projectName').value.trim()||'项目名称待填'
  const escapeText=v=>String(v).replace(/[&<>]/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[s]))
  const tags=g=>g.count>3?' × '+g.count:g.count===1?'':'A–'+String.fromCharCode(64+g.count)
  const branches=g=>g.count>3?[0]:Array.from({length:g.count},(_,i)=>i-(g.count-1)/2)
  const label=(g,offset)=>'P-'+g.number+(g.count>3?' × '+g.count:g.count===1?'':String.fromCharCode(65+offset+(g.count-1)/2))
const I='#172f43',G='#496477',R='#b63829',B='#145695',W='#00776b',L='#b1c2ce'
let out=['<svg xmlns="http://www.w3.org/2000/svg" width="2100" height="1485" viewBox="0 0 2100 1485"><g font-family="Microsoft YaHei, sans-serif" stroke-linecap="round" stroke-linejoin="round">']
function rect(x,y,w,h,f='white',c=I,b=1.5){out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${c}" stroke-width="${b}"/>`)}
function t(x,y,v,z=19,c=I,a='middle',b=400,max=0){
 const width=Array.from(String(v)).reduce((n,ch)=>n+(ch.charCodeAt(0)>255?1:0.61)*z,0)
 const fit=max&&width>max?' textLength="'+max+'" lengthAdjust="spacingAndGlyphs"':''
 out.push(`<text x="${x}" y="${y}" font-size="${z}" fill="${c}" text-anchor="${a}" font-weight="${b}"${fit}>${escapeText(v)}</text>`)}
function p(d,c=I,w=2,f='none'){out.push(`<path d="${d}" stroke="${c}" stroke-width="${w}" fill="${f}"/>`)}
function cir(x,y,r,c=I,f='white'){out.push(`<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="2" fill="${f}"/>`)}
function sym(x,y,angle,d,c=I,f='white',w=2){out.push(`<g transform="translate(${x} ${y}) rotate(${angle})">`);p(d,c,w,f);out.push('</g>')}
function arr(x,y,c,d=0){sym(x,y,d,'M-12 -7L8 0 -12 7Z',c,c,1)}
function valve(x,y,c,d=0){sym(x,y,d,'M-15 -11L15 11V-11L-15 11Z',c);cir(x,y,3,c,c)}
function filt(x,y,c,d=0){sym(x,y,d,'M-16 0L0 -12 16 0 0 12Z M-6 6L6 -6 M1 10L12 21 M7 26L17 16',c)}
function check(x,y,c,d){sym(x,y,d,'M-12 -11L11 0 -12 11Z M12 -12V12',c)}
function flex(x,y,c){sym(x,y,0,'M-11 -10H11V10H-11Z M-6 -10V10M0 -10V10M6 -10V10',c)}
function pump(x,y,c,d){cir(x,y,24,c);sym(x,y,d,'M-12 -14L22 0 -12 14Z',c)}
function inst(x,y,k,id){p('M'+x+' '+y+'v-43',G);cir(x,y-66,23);t(x,y-68,k,15);t(x,y-51,id,14)}
function drain(x,y,id){p('M'+x+' '+y+'v78',G,2.5);valve(x,y+35,G,90);arr(x,y+77,G,90);t(x+(x===1730?44:0),y+108,id,16)}
function vent(x,y,id){p('M'+x+' '+y+'v-99',G);valve(x,y-32,G,90);rect(x-10,y-86,20,30);p('M'+(x-6)+' '+(y-91)+'h12');t(x,y-113,id,17)}
rect(0,0,2100,1485,'white','none');rect(22,22,2056,1441,'white',I,1);rect(34,34,2032,1417,'white',I,3)
t(70,94,'水水换热机组工艺流程图',38,I,'start',700)
t(2030,89,project+'     /     供暖面积 '+val('area')+' m²     /     设计热负荷 '+fmt(c.Q)+' kW',23,I,'end',400,1280)
p('M34 121H2066 M34 1060H2066 M34 1260H2066',I,2)
function title(x,y,n,v,c){rect(x,y-25,42,32,c,c);t(x+21,y,n,20,'white');t(x+58,y,v,23,c,'start',700)}
title(70,181,'01','一次侧热源管网',I);title(1040,181,'02','二次侧供暖系统',I);title(70,812,'03','定压补水系统',W)
const {dn1,dn2,f1,f2}=c
const back=c.trialReturn
for(const [y,c,k,u,v] of [[326,R,'供',val('p1s'),val('p2s')],[623,B,'回',back,val('p2r')]]){
 const d=y===326?0:180
 p('M78 '+y+'H807 M961 '+y+(d?'H1100 M1640 623H2025':'H2025'),c,4)
 for(const x of [100,764,1010,2006])arr(x,y,c,d)
 for(const x of [167,716,1945])valve(x,y,c)
 t(75,y-35,'一次'+k+'水',22,c,'start',700);t(2025,y-35,'二次'+k+'水',22,c,'end',700)
 t(75,y+52,dn1+'    '+u+' ℃    '+fmt(f1)+' m³/h',21,c,'start',600,390)
 t(2025,y+52,dn2+'    '+v+' ℃    '+fmt(f2)+' m³/h',21,c,'end',600,260)
 for(const [i,k] of ['TI','PI','TT','PT'].entries()){
 inst(245+61*i,y,k,d?'102':'101');inst(1710+60*i,y,k,d?'202':'201')
 }
}
filt(502,326,R);t(502,383,'Y 型过滤器',18)
valve(622,326,R);p('M622 326V292');rect(607,262,30,30);t(622,284,'M',18);t(622,383,'TCV-101',18);t(622,409,'电动调节阀',18)
cir(519,623,24,B);t(519,630,'HM',17,B);t(519,675,'热量表',18)
vent(556,326,'AV-101 放气');vent(1096,326,'AV-201 放气')
drain(637,623,'DV-101 排污 DN25');drain(1000,623,'DV-201 排污 DN25');drain(1730,623,'DV-202 排污 DN25')
rect(805,275,158,399,'white',I,3)
for(let i=0;i<10;i++){let x=824+i*13;p('M'+x+' 295v358',i%2?B:R,2);arr(x,i%2?385:564,i%2?B:R,i%2?-90:90)}
rect(810,418,148,104,'white','none');t(884,452,'HX-01',25,I,'middle',700);t(884,489,'板式换热器',21)
t(884,216,'目标面积 '+fmt(c.areaM)+' m²',21,I,'middle',600,264);t(884,245,'换热量 '+fmt(c.Q)+' kW',18,G,'middle',400,252)
function manifold(g,x1,x2,center,step,color){
  const offsets=branches(g)
  const top=center+offsets[0]*step,bottom=center+offsets.at(-1)*step
  p('M'+x1+' '+top+'V'+bottom+' M'+x2+' '+top+'V'+bottom,color,4)
  return offsets.map(i=>{
    const y=center+i*step
    p('M'+x1+' '+y+'H'+x2,color,4)
    return [y,label(g,i)]
  })
}
for(const [y,id] of manifold(cp,1100,1640,623,cp.count===2?166:97,B)){
 valve(1150,y,B);check(1214,y,B,180);flex(1284,y,B);pump(1360,y,B,180);flex(1436,y,B);filt(1500,y,B,180);valve(1586,y,B);arr(1544,y,B,180)
 t(1360,y-34,id+'    '+cp.model,19,B,'middle',600,470)
}
function pumpNote(g,x,y,color,name){
 t(x,y,name+'   '+g.count+' 台    '+g.status,22,g.failed?R:color,'middle',600)
 t(x,y+31,'单台 '+g.flow+' m³/h    需 '+g.head+' m    电机 '+g.power+' kW',18,G,'middle',400,528)
}
pumpNote(cp,1360,398,B,'循环泵组')
p('M70 768H1655 M1690 768H2000',L,1)
p('M78 920H352 M586 920H806 M1540 920H1672V623',W,4)
cir(1672,623,5,W,W);arr(1672,800,W,-90);arr(121,920,W);arr(1630,920,W)
t(77,884,'补水入口',21,W,'start',600);t(77,966,c.dnm+'    常温    '+fmt(c.mflow)+' m³/h',20,W,'start',400,254)
valve(214,920,W);rect(352,845,234,147,'white',I,3);rect(355,896,228,93,'#e7f5f2','none');p('M355 896h228',W);t(469,881,'TK-01',22);t(469,937,'补水箱',22);t(469,969,'容积待定',18,G)
inst(550,934,'LT','301');valve(682,920,W)
for(const [y,id] of manifold(mp,806,1540,920,mp.count===2?128:83,W)){
 valve(865,y,W);filt(947,y,W);pump(1080,y,W,0);check(1180,y,W,0);cir(1300,y,21,W);t(1300,y+6,'WM',15,W);valve(1460,y,W);arr(1390,y,W)
 t(1080,y-30,id+'    '+mp.model,18,W,'middle',600,395)
}
pumpNote(mp,556,798,W,'补水泵组')
t(1710,850,'补水接入二次回水',21,W,'start',600);t(1710,884,'循环泵吸入口侧',19,G,'start')
inst(1594,920,'PT','301')
rect(35,1061,2030,48,'#edf3f6','none')
let xs=[34,310,565,740,1010,1270,1540,1760,2066]
for(const x of xs.slice(1,-1))p('M'+x+' 1060V1260',G,1)
p('M34 1109H2066 M34 1184H2066',G,1)
for(let [i,row] of [
['设备位号','品牌 / 型号','台数','单台流量 (m³/h)','需求扬程 (m)','工况扬程 (m)','单机功率 (kW)','性能表来源'],
...[cp,mp].map((g,i)=>['P-'+g.number+tags(g)+'  '+(i?'补水泵':'循环泵'),g.brand+' / '+g.model,g.count,g.flow,g.head,g.actual,g.power,g.source])].entries())row.forEach((v,j)=>t((xs[j]+xs[j+1])/2,[1093,1154,1229][i],v,20,i===0?I:i===1?B:W,'middle',i===0?600:400,xs[j+1]-xs[j]-18))
for(let [x,fn,label] of [[90,valve,'隔断阀'],[260,check,'止回阀'],[439,filt,'过滤器'],[615,flex,'软连接'],[790,pump,'水泵']]){fn(x,1306,I,0);t(x+37,1313,label,19,I,'start')}
t(68,1369,'TI / PI   温度计 / 压力表      TT / PT   温度 / 压力变送器      LT   液位变送器      WM   水表',18,I,'start')
t(68,1419,'按总台数均分流量，超过 3 台以单支路代表。主管管径为试算值。'+(val('p1r')!==back?'一次回水按试算温度标注。':''),18,G,'start',400,980)
p('M1080 1260V1451 M1080 1331H2066 M1080 1393H2066 M1600 1331V1451 M1830 1331V1451')
t(1573,1307,project+'    水水换热机组工艺流程图',27,I,'middle',600,930)
for(let [x,u,v] of [[1340,'暖通专业    方案评审稿','工艺示意，非施工图'],[1715,'图号  HVAC-01','版次  02'],[1948,'图幅  A3','比例  不按比例']]){t(x,1371,u,20);t(x,1430,v,20)}
out.push('</g></svg>')

  return out.join('\n')
}

function updateFlow(c){
  const host=field('flowSheet')
  host.replaceChildren()
  field('flowPDF').disabled=!c
  field('flowInfo').textContent=c?'图纸随设计计算与项目选型更新。工况扬程取自样册点或相邻点插值。':'请先在设计计算中补齐有效工况。'
  if(c){
    const svg=new DOMParser().parseFromString(drawFlow(c),'image/svg+xml').documentElement
    if(svg.localName!=='svg')throw Error('流程图生成失败')
    host.append(document.importNode(svg,true))
  }
}

// 单页 PDF，MediaBox 单位为 pt。直接嵌入本机渲染的图，避免依赖客户机的中文字体。
function flowPDFBytes(jpeg,width,height){
  const w=(420*72/25.4).toFixed(4),h=(297*72/25.4).toFixed(4)
  const chunks=[],offsets=[0],encoder=new TextEncoder()
  let length=0
  function append(part){
    const bytes=typeof part==='string'?encoder.encode(part):part
    chunks.push(bytes)
    length+=bytes.length
  }
  function object(...parts){
    offsets.push(length)
    append((offsets.length-1)+' 0 obj\n')
    parts.forEach(append)
    append('\nendobj\n')
  }
  append('%PDF-1.4\n%âãÏÓ\n')
  object('<< /Type /Catalog /Pages 2 0 R >>')
  object('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  object('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Sheet 4 0 R >> >> /Contents 5 0 R >>')
  object('<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n',jpeg,'\nendstream')
  const command='q '+w+' 0 0 '+h+' 0 0 cm /Sheet Do Q\n'
  object('<< /Length '+command.length+' >>\nstream\n'+command+'endstream')
  const start=length
  append('xref\n0 6\n0000000000 65535 f \n')
  for(const pos of offsets.slice(1))append(String(pos).padStart(10,'0')+' 00000 n \n')
  append('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n')
  return new Blob(chunks,{type:'application/pdf'})
}
async function downloadFlow(){
  const svg=field('flowSheet').querySelector('svg')
  if(!svg)return
  const file=(field('projectName').value.trim()||'项目').replace(/[\\/:*?"<>|]/g,'_')+'-工艺流程图-A3.pdf'
  const src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}))
  field('flowPDF').disabled=true
  try{
    const img=new Image()
    img.src=src
    await img.decode()
    const canvas=document.createElement('canvas')
    canvas.width=5040
    canvas.height=3564
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
    const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.98))
    if(!jpeg)throw Error('图纸渲染失败')
    const pdf=flowPDFBytes(new Uint8Array(await jpeg.arrayBuffer()),canvas.width,canvas.height)
    const link=document.createElement('a')
    link.href=URL.createObjectURL(pdf)
    link.download=file
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }catch(e){field('flowInfo').textContent='导出失败，请重试。'+e.message}
  finally{URL.revokeObjectURL(src);field('flowPDF').disabled=!field('flowSheet').firstChild}
}
