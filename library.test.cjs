const {test}=require('node:test')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const Excel=require('./exceljs.min.js')
const fs=require('node:fs')
const path=require('node:path')
test('设备库 Excel、跨重启、回填、改价及备份',async()=>{
 const profile=fs.mkdtempSync(path.resolve('.library-test-'))
 let context,p
 async function start(){
   context=await chromium.launchPersistentContext(profile,{channel:'msedge',headless:true,viewport:{width:1450,height:960}})
   p=context.pages()[0]
   p.setDefaultTimeout(6000)
   p.on('pageerror',console.error)
   await p.goto(require('node:url').pathToFileURL(path.resolve('index.html')).href)
   await p.click('[data-tab=equipmentTab]')
   await p.waitForFunction(()=>!document.querySelector('#bookFile').disabled)
 }
 async function download(id){
   const pending=p.waitForEvent('download')
   await p.click(id)
   return fs.readFileSync(await (await pending).path())
 }
 async function upload(buffer){
   await p.setInputFiles('#bookFile',{name:'样本.xlsx',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer})
   await p.waitForFunction(()=>!document.querySelector('#bookFile').disabled)
   return p.textContent('#libraryStatus')
 }
 async function save(){
   await p.click('#saveBook')
   await p.waitForFunction(()=>document.querySelector('#libraryStatus').textContent.includes('已保存'))
 }
 async function design(){
   await p.click('[data-tab=designTab]')
   await p.fill('#worstSupply','90')
   await p.fill('#worstReturn','70')
   await p.click('[data-tab=equipmentTab]')
 }
 const choice=(label,id)=>'[aria-label="'+label+' '+id+'"]'
 try{
   await start()
   const template=await download('#blankBook')
   fs.writeFileSync('设备库导入模板.xlsx',template)
   const wb=new Excel.Workbook()
   await wb.xlsx.load(template)
   const sheet=wb.worksheets[0]
   sheet.addRow(['循环泵','验收品牌','PX','模拟泵',1500,'',38,30,81,15,'测试供电',1450,3,'测试口径','测试压力','测试材质','变频','测试来源'])
   sheet.addRow(['板式换热器','模拟厂家','HX','测试板换',2000,72])
   sheet.addRow(['循环泵','验收品牌','PY','备用测试型号',0])
   assert.match(await upload(await wb.xlsx.writeBuffer()),/新增 3/)
   await p.click('#cancelBook')
   assert.equal(await p.textContent('#libraryCount'),'0 个型号')
   sheet.getCell('E2').value=-10
   assert.match(await upload(await wb.xlsx.writeBuffer()),/单价无效/)
   sheet.getCell('E2').value=1500
   await upload(await wb.xlsx.writeBuffer())
   await save()
   sheet.addRow(['循环泵','验收品牌','PY','重复',1])
   assert.match(await upload(await wb.xlsx.writeBuffer()),/重复/)
   assert.equal(await p.textContent('#libraryCount'),'3 个型号')
   await context.close()
   await start()
   assert.equal(await p.textContent('#libraryCount'),'3 个型号')
   await design()
   await p.selectOption(choice('品牌',11),'验收品牌')
   await p.selectOption(choice('型号',11),'PX')
   assert.equal(await p.locator('#pumpData').count(),0)
   for(const value of ['15 kW','38 m³/h','测试来源'])assert.ok((await p.textContent('#configTable')).includes(value))
   assert.equal(await p.inputValue(choice('项目单价',11)),'1500')
   assert.match(await p.textContent('#projectAmount'),/3000.00/)
   await p.fill(choice('项目单价',11),'1388')
   assert.match(await p.textContent('#projectAmount'),/2776.00/)
   await p.selectOption(choice('品牌',1),'模拟厂家')
   await p.selectOption(choice('型号',1),'HX')
   assert.equal(await p.inputValue('#actualArea'),'72')
   assert.equal(await p.inputValue(choice('项目单价',11)),'1388')
   assert.match(await p.textContent('#configTable'),/测试板换/)
   assert.doesNotMatch(await p.textContent('#configTable'),/1388/)
   await p.click('#libraryView summary')
   await p.fill('#productFilter','PX')
   assert.equal(await p.inputValue('#productRows input'),'1500')
   await p.fill('#productRows input','1610')
   await p.click('#productRows button')
   await p.waitForFunction(()=>document.querySelector('#libraryStatus').textContent.includes('库价已保存'))
   assert.equal(await p.inputValue(choice('项目单价',11)),'1388')
   const backup=await download('#backupBook')
   assert.match(await upload(backup),/更新 3/)
   await save()
   await p.reload()
   await p.waitForFunction(()=>!document.querySelector('#bookFile').disabled)
   await design()
   await p.selectOption(choice('品牌',11),'验收品牌')
   await p.selectOption(choice('型号',11),'PX')
   assert.equal(await p.inputValue(choice('项目单价',11)),'1610')
   await p.selectOption(choice('型号',11),'PY')
   assert.equal(await p.inputValue(choice('项目单价',11)),'0')
   assert.doesNotMatch(await p.textContent('#configTable'),/测试来源/)
 }finally{
   await context?.close()
   if(path.dirname(profile)===process.cwd()&&/^\.library-test-[a-zA-Z0-9]{6}$/.test(path.basename(profile)))
     fs.rmSync(profile,{recursive:true,force:true,maxRetries:3})
 }
})
