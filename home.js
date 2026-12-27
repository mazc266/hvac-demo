// 城市候选名称，未核验分区的城市不套用通用表。
const cityNames = new Set(`北京 天津 上海 重庆 石家庄 唐山 秦皇岛 邯郸 邢台 保定 张家口 承德 沧州 廊坊 衡水 雄安新区 辛集 定州
太原 大同 阳泉 长治 晋城 朔州 晋中 运城 忻州 临汾 吕梁
呼和浩特 包头 乌海 赤峰 通辽 鄂尔多斯 呼伦贝尔 巴彦淖尔 乌兰察布 兴安盟 锡林郭勒盟 阿拉善盟
沈阳 大连 鞍山 抚顺 本溪 丹东 锦州 营口 阜新 辽阳 盘锦 铁岭 朝阳 葫芦岛
长春 吉林 四平 辽源 通化 白山 松原 白城 延边 延吉
哈尔滨 齐齐哈尔 鸡西 鹤岗 双鸭山 大庆 伊春 佳木斯 七台河 牡丹江 黑河 绥化 大兴安岭
济南 青岛 淄博 枣庄 东营 烟台 潍坊 济宁 泰安 威海 日照 临沂 德州 聊城 滨州 菏泽
郑州 开封 洛阳 平顶山 安阳 鹤壁 新乡 焦作 濮阳 许昌 漯河 三门峡 南阳 商丘 信阳 周口 驻马店 济源
西安 铜川 宝鸡 咸阳 渭南 延安 汉中 榆林 安康 商洛
兰州 嘉峪关 金昌 白银 天水 武威 张掖 平凉 酒泉 庆阳 定西 陇南 临夏 甘南
西宁 海东 海北 黄南 海南州 果洛 玉树 海西 格尔木 银川 石嘴山 吴忠 固原 中卫
乌鲁木齐 克拉玛依 吐鲁番 哈密 昌吉 博尔塔拉 巴音郭楞 阿克苏 克孜勒苏 喀什 和田 伊犁 塔城 阿勒泰 库尔勒 伊宁 石河子 阿拉尔 五家渠
南京 无锡 徐州 常州 苏州 南通 连云港 淮安 盐城 扬州 镇江 泰州 宿迁
合肥 芜湖 蚌埠 淮南 马鞍山 淮北 铜陵 安庆 黄山 滁州 阜阳 宿州 六安 亳州 池州 宣城
杭州 宁波 温州 嘉兴 湖州 绍兴 金华 衢州 舟山 台州 丽水
武汉 黄石 十堰 宜昌 襄阳 鄂州 荆门 孝感 荆州 黄冈 咸宁 随州 恩施
成都 绵阳 长沙 南昌 福州 厦门 广州 深圳 南宁 海口 贵阳 昆明 拉萨 日喀则 林芝 昌都 那曲 山南 阿里`.split(/\s+/))
const field = id=>document.getElementById(id)
function initHome(){
  try {
    for(const source of JSON.parse(localStorage.getItem('hvac.dev003.v1'))?.sources||[])
      if(source.city) cityNames.add(source.city)
  } catch {}
  for(const city of zones.keys())cityNames.add(city)
  const cities=[...cityNames].sort((a,b)=>a.localeCompare(b,'zh-CN'))
  setupCityPicker(cities)
  updateReference()
  for(const id of ['worstSupply','worstReturn','worstSecondary','worstBack','worstLoad'])
    field(id).addEventListener('input',calc)
}
function worstCase(supply,back,secondary,return2,load,k){
  if(![supply,back,secondary,return2].every(Number.isFinite))
    return {error:'请填写最不利工况的一次供水和回水温度。'}
  if(!(load>0 && k>0)) return {error:'请检查负荷和传热系数。'}
  if(supply<=back || secondary<=return2) return {error:'最不利工况各侧供水温度须高于回水温度。'}
  const hot=supply-secondary,cold=back-return2
  if(hot<=0 || cold<=0) return {error:'最不利工况端温差须为正，热端 '+hot+' K，冷端 '+cold+' K。'}
  const low=Math.min(hot,cold),gap=Math.abs(hot-cold)
  const lm=gap===0?low:gap/Math.log1p(gap/low)
  return {area:load*1000/(k*lm),lm}
}
if(typeof module!=='undefined') module.exports=worstCase
