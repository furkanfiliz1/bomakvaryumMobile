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
test('expense retry does not duplicate expense or linked cash',async()=>{
  const {state,load}=store();
  const {expenseService}=load('src/v2/services/expenseService.ts');
  const input={date:new Date(),category:'yem',amount:200,userId:'operator',userName:'Test',paymentType:'nakit'};
  await expenseService.addExpense(input,undefined,'same-expense');
  await expenseService.addExpense(input,undefined,'same-expense');
  assert.equal(Object.keys(state).filter(k=>k.startsWith('expenses/')).length,1);
  assert.equal(state['cash_transactions/expense-same-expense'].amount,200);
});
test('walking perspective clips near-plane intersections and does not project behind camera',()=>{
  const {load}=store();const {projectFace,initialCamera,clipNear}=load('src/v2/mobile/sceneGeometry.ts');
  const camera=initialCamera(0,0,'walk');
  const behind=[{x:-1,y:1,z:-10},{x:1,y:1,z:-10},{x:1,y:2,z:-10}];
  assert.equal(projectFace(behind,camera,1,300,300).points.length,0);
  const poly=[{x:-10,y:0,z:3},{x:10,y:0,z:40},{x:10,y:10,z:40},{x:-10,y:10,z:3}];
  assert.ok(clipNear(poly).every(p=>p.z>=12));
  assert.ok(projectFace(poly,camera,1,300,300).points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});
test('walk camera stays outside rotated racks and faces the selected rack',()=>{
 const {canWalk,walkStart,faceRack,rotate}=store().load('src/v2/mobile/sceneGeometry.ts');
 const room=[{x:0,z:0},{x:500,z:0},{x:500,z:400},{x:0,z:400}],r={x:250,z:200,w:160,d:45,angle:90};
 assert.equal(canWalk({x:250,z:210},room,[r]),false);
 assert.equal(canWalk({x:-1,z:200},room,[r]),false);
 assert.ok(canWalk(walkStart(r,room,[r]),room,[r]));
 const c=faceRack(r,room,[r]),v=rotate(r.x-c.x,r.z-c.z,c.yaw);
 assert.ok(Math.abs(v.x)<0.001&&v.z>0);
});
test('report export quotes separators, escapes formulas and includes every row',()=>{
 const {reportText}=store().load('src/v2/mobile/reportExport.ts');
 const out=reportText([{label:'=A1',value:'1;2',detail:'a"b'},{label:'D2',value:'3',detail:'a\nb'}]);
 assert.equal(out.split('\r\n').length,3);assert.ok(out.includes(`"'=A1";"1;2";"a""b"`));
});

test('room choices exclude other zones on each floor without hiding inventory', () => {
  const { selectableRooms, currentInventory } = store().load('src/v2/mobile/model.ts');
  const rooms = ['corridor', 'stairs', 'pool', 'void', 'storage', 'room'].map(kind =>
    ({ id: kind, name: kind, kind, floorId: 'a' }));
  rooms.push({ id: 'nursery', name: 'Yavru', kind: 'room', floorId: 'b' });
  const plan = {
    rooms, floors: [], racks: [{ id: 's', roomId: 'pool' }, { id: 'd', roomId: 'room' }],
    tanks: [{ id: 't', rackId: 's' }, { id: 't2', rackId: 'd' }],
  };
  assert.deepEqual(Array.from(selectableRooms(plan, 'a'), r => r.id), ['room']);
  assert.deepEqual(Array.from(selectableRooms(plan, 'b'), r => r.id), ['nursery']);
  assert.equal(selectableRooms(plan, 'empty').length, 0);
  const current = currentInventory({
    published: { plan, inventoryId: 'live' },
    tanks: plan.tanks.map(({id}) => ({id, name:id, code:id, isActive:true, inventoryId:'live'})),
    stocks: [],
  }, [], []);
  assert.deepEqual(Array.from(current.roomOptions, r => r.id), ['room']);
  assert.equal(current.summary.physical, 2);
  assert.equal(current.rooms.length, 2);
});
