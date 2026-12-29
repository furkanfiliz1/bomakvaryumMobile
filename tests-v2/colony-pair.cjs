const {test}=require('node:test');
const assert=require('node:assert/strict');
const store=require('./helpers/store.cjs');
const prefix='src/v2';
const path=prefix+'/services/stockMovementService.ts';
function fixture(){
 const {load,state}=store();
 const service=load(path);
 state['tankStocks/s']={...state['tankStocks/s'],quantity:20,unitCost:3,totalCost:60,purpose:'breeding',colony:true,version:1};
 const source={...state['tankStocks/s'],id:'s'};
 return {state,service,source};
}
test('colony separation atomically moves two fish into a pair only once',async()=>{
 const {state,service,source}=fixture();
 const target={tankId:'u',sectionId:'main'};
 await service.separateColonyPair(source,target,'U-1','2025-01-01','pair1');
 await service.separateColonyPair(source,target,'U-1','2025-01-01','pair1');
 assert.equal(state['tankStocks/s'].quantity,18);
 assert.equal(state['tankStocks/s'].totalCost,54);
 assert.equal(state['breedingPairs/pair1'].maleFishId,'f');
 assert.equal(state['breedingPairs/pair1'].femaleFishId,'f');
 assert.equal(state['breedingPairs/pair1'].tankId,'u');
 assert.equal(state['breedingPairs/pair1'].trialStartedOn,'2025-01-01');
 assert.equal(state['tankMovements/pair1'].quantity,2);
 assert.equal(state['tankMovements/pair1'].unitCost,3);
 assert.equal(state['tankStocks/s'].version,2);
 await assert.rejects(service.separateColonyPair(source,target,'U-2',null,'pair2'),/Stok değişti/);
 assert.equal(state['tankStocks/s'].quantity,18);
});
test('invalid colony extraction leaves source and pair unchanged',async()=>{
 const {state,service,source}=fixture();
 await assert.rejects(service.separateColonyPair(source,{tankId:'t',sectionId:'main'},'T',null,'bad'),/farklı/);
 await assert.rejects(service.separateColonyPair({...source,unknown:true},{tankId:'u',sectionId:'main'},'U',null,'bad'),/iki sayılmış/);
 state['breedingPairs/other']={pairCode:'other',tankId:'u',sectionId:'main',isActive:true};
 await assert.rejects(service.separateColonyPair(source,{tankId:'u',sectionId:'main'},'U',null,'bad'),/aktif çift/);
 assert.equal(state['tankStocks/s'].quantity,20);
 assert.equal(state['breedingPairs/bad'],undefined);
});
test('visual front uses actual section IDs and proportional widths, not labels',()=>{
 const {load}=store(),{targetFront}=load(prefix+'/utils/targetGeometry.ts');
 const rack={id:'r',w:100,shelfHeights:[0]};
 const plan={tanks:[{id:'u',rackId:'r',level:0,w:100,h:40,x:0}]};
 const tanks=[{id:'u',isActive:true,partitions:[{id:'a',slots:['a'],share:2500,label:'D1'},{id:'b',slots:['b'],share:7500,label:'D2'}]}];
 const front=targetFront(plan,rack,tanks,[{id:'u|b',name:'D2'}]);
 assert.equal(front.parts[0].w,25);assert.equal(front.parts[1].x,25);assert.equal(front.parts[1].w,75);assert.equal(front.parts[0].enabled,false);assert.equal(front.parts[1].enabled,true);
});

test('returning a sourced pair restores exactly two stock fish, preserves pair history and is idempotent',async()=>{
 const {state,service,source}=fixture();
 await service.separateColonyPair(source,{tankId:'u',sectionId:'main'},'U-1',null,'pair1');
 await service.returnColonyPair('pair1','return1','2026-12-29');
 await service.returnColonyPair('pair1','return1','2026-12-29');
 assert.equal(state['tankStocks/s'].quantity,20);
 assert.equal(state['tankStocks/s'].totalCost,60);
 assert.equal(state['breedingPairs/pair1'].isActive,false);
 assert.equal(state['breedingPairEvents/return1'].type,'retired');
 assert.equal(state['tankMovements/return1'].quantity,2);
 await assert.rejects(service.returnColonyPair('pair1','return2','2026-12-29'),/aktif koloni çifti/);
});
