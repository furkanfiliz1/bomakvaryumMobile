const {test}=require('node:test');
const assert=require('node:assert/strict');
const store=require('./helpers/store.cjs');
test('mobile view excludes orphan and legacy records even with matching visible code',()=>{
  const {load}=store();
  const {currentInventory,stocksInSection}=load('src/v2/mobile/model.ts');
  const published={inventoryId:'live',plan:{tanks:[{id:'real',rackId:'rack'}],racks:[{id:'rack',roomId:'room'}],rooms:[{id:'room',name:'Çift'}],floors:[]}};
  const real={id:'real',name:'E3',code:'E3',inventoryId:'live',isActive:true,partitions:[{id:'a',label:'D3',slots:['a','old-a'],share:5000},{id:'b',label:'D4',slots:['b'],share:5000}]};
  const orphan={id:'orphan',name:'D3',code:'D3',inventoryId:'live',isActive:true};
  const stocks=[{id:'s',tankId:'real',sectionId:'old-a',inventoryId:'live',quantity:25},{id:'o',tankId:'orphan',inventoryId:'live',quantity:50}];
  const view=currentInventory({published,tanks:[real,orphan],stocks},[],[]);
  assert.equal(view.summary.physical,1);assert.equal(view.summary.sections,2);assert.equal(view.summary.empty,1);
  assert.equal(view.stocks.length,1);assert.equal(stocksInSection(view.stocks,real,'a')[0].id,'s');
});
test('never expose old manual tanks when publication is missing',()=>{
  const {currentInventory}=store().load('src/v2/mobile/model.ts');
  const view=currentInventory({tanks:[{id:'t',isActive:true}],stocks:[{tankId:'t',quantity:100}]},[],[]);
  assert.equal(view.rows.length,0);assert.equal(view.stocks.length,0);
});
test('transaction refuses a tank removed from published layout',async()=>{
  const {load,state}=store();const {receive}=load('src/v2/services/stockMovementService.ts');
  state['aquariumLayouts/current'].plan.tanks=[];
  await assert.rejects(receive({tankId:'t',sectionId:'main',fishTypeId:'f',grade:'Satış',quantity:2},'orphan'),/güncel yerleşimde/);
  assert.equal(state['tankMovements/orphan'],undefined);
});
test('numeric fields reject blanks, fractional counts and negatives; accept decimal comma',()=>{
  const {parseNumber}=store().load('src/v2/mobile/model.ts');
  assert.equal(parseNumber('12,50'),12.5);assert.throws(()=>parseNumber(''));assert.throws(()=>parseNumber('2,5',true));assert.throws(()=>parseNumber('-1'));
});
