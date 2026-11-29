/* SMART KBU Emergency Center v2 tests; run: node tests/emergency-center.test.js */
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
(async function () {
  const store = {'smartkbu.loginRole.v1':'admin'};
  const rows = [];
  function query(table) {
    const q = { _op:'select', _row:null,
      select(){ return this; }, order(){ return this; }, limit(){ return Promise.resolve({data:rows.slice(),error:null}); },
      insert(row){ this._op='insert'; this._row=row; return this; },
      update(row){ this._op='update'; this._row=row; return this; },
      eq(k,v){ this._key=k; this._value=v; return this; },
      single(){
        if(this._op==='insert'){ rows.unshift({...this._row}); return Promise.resolve({data:{...this._row},error:null}); }
        if(this._op==='update'){ const r=rows.find(x=>x[this._key]===this._value); if(!r)return Promise.resolve({data:null,error:{message:'not found'}}); Object.assign(r,this._row); return Promise.resolve({data:{...r},error:null}); }
        return Promise.resolve({data:null,error:null});
      }
    };
    return q;
  }
  const window = { KBUStudent:{ services:{ directory(){ return [
    {id:'b1',floor:0,building:'Building 1',name:'Building 1'},
    {id:'b2',floor:0,building:'Building 2',name:'Building 2'}
  ]; } } }, localStorage:{ getItem(k){return store[k]||null;} },
    SMARTKBUSupa:{ auth:{async getSession(){return {data:{session:{user:{id:'admin-id'}}},error:null};}}, from:query,
      channel(){ return {on(){return this;},subscribe(){return this;}}; } }
  };
  vm.runInNewContext(fs.readFileSync(__dirname + '/../student/emergency-center.js','utf8'), {window, console, Date, Math, JSON, String, Array, Object});
  const api = window.KBUStudent.emergency;
  assert(api, 'Emergency API registers');
  assert.strictEqual(api.integration.connected, false, 'sensor feed is not falsely marked connected');
  const viewNode = { innerHTML:'', querySelectorAll(){ return []; }, querySelector(){ return null; } };
  store['smartkbu.loginRole.v1'] = 'student';
  assert.strictEqual((await api.create({type:'flood',title:'Student cannot publish'})).ok, false, 'student cannot create alerts');
  api.render(viewNode);
  assert(!viewNode.innerHTML.includes('ADMIN CONTROL CONSOLE'), 'student view hides administrator controls');
  assert(!viewNode.innerHTML.includes('Mark resolved'), 'student view cannot resolve alerts');
  store['smartkbu.loginRole.v1'] = 'admin';
  assert.strictEqual((await api.create({type:'unknown',title:'test'})).ok, false, 'unknown emergency type is rejected');
  const result = await api.create({type:'flood',title:'Campus water advisory',locationId:'b1',locationName:'Building 1',severity:'warning',details:'Approved demo instruction'});
  assert(result.ok, 'admin alert is saved through shared backend');
  assert.strictEqual(rows.length, 1, 'alert is stored in shared database mock');
  await api.refresh();
  assert.strictEqual(api.list().length, 1, 'alerts are loaded from shared backend');
  assert.strictEqual(api.list()[0].type, 'flood', 'alert type is retained');
  const simulated = await api.create({type:'fire',title:'Demo sensor event',source:'Simulated auto trigger (admin demo)'});
  assert(simulated.ok, 'simulated workflow publishes through shared backend');
  assert.strictEqual(api.list()[0].source, 'Simulated auto trigger (admin demo)', 'simulated source is clearly labelled');
  assert.strictEqual(await api.update(result.alert.id, 'resolved'), true, 'admin can resolve shared alert');
  assert.strictEqual(api.list().find(x => x.id === result.alert.id).status, 'resolved', 'resolved state is updated');
  assert.strictEqual(await api.update(result.alert.id, 'invented'), false, 'unsupported statuses are rejected');
  console.log('Emergency Center tests passed: shared storage, admin authorization, student read-only view, alert loading, publishing and resolution.');
})().catch(e => { console.error(e); process.exit(1); });
