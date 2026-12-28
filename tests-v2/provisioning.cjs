const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateProfile}=require('../scripts/validate-firebase-profile.cjs');
const profile=(id='example-aquarium')=>({expectedProjectId:id,shopOperatorId:'shop',firebase:{projectId:id,authDomain:id+'.firebaseapp.com',storageBucket:id+'.firebasestorage.app',apiKey:'test',appId:'test',messagingSenderId:'test'}});
test('valid independent Firebase profile accepted without connecting',()=>assert.deepEqual(validateProfile(profile()),{projectId:'example-aquarium'}));
test('live and shared test projects rejected for independent distribution',()=>{for(const id of ['bomakvaryum-d98d2','bomakvaryum-test'])assert.throws(()=>validateProfile(profile(id)));});
test('mismatched project, auth and storage rejected',()=>{for(const field of ['projectId','authDomain','storageBucket']){const p=profile();p.firebase[field]='another-project';assert.throws(()=>validateProfile(p));}});
test('missing operator and private service credential fields rejected',()=>{const p=profile();p.shopOperatorId='';assert.throws(()=>validateProfile(p));const q=profile();q.firebase.private_key='placeholder';assert.throws(()=>validateProfile(q));});
