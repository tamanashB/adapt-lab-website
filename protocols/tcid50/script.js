'use strict';
(() => {
  const form = document.getElementById('worksheet');
  const byId = id => document.getElementById(id);
  const textFields = ['experiment','sample','operator','date','project','sop','raw','notes','report','reviewer','reviewDate','reviewNotes'];
  const checkFields = ['sopChecked','rawChecked','controlsChecked','reviewChecked'];
  const labels = {
    experiment:'Experiment ID', sample:'Sample ID', operator:'Operator', date:'Date', project:'Project / notebook reference',
    sop:'Approved SOP / protocol reference', raw:'Raw data location', notes:'Observations and deviations',
    report:'Results / report reference', reviewer:'Reviewed by', reviewDate:'Review date', reviewNotes:'Review comments',
    sopChecked:'Approved laboratory SOP referenced', rawChecked:'Raw observations recorded',
    controlsChecked:'Control records documented', reviewChecked:'Results independently reviewed'
  };
  const reference = 'https://www.virosin.org/tcid50/TCID50.html#Reed-Muench-method';
  // Scope storage to the deployment path, including subdirectory installations on GitHub Pages.
  const key = 'tcid50-documentation:v1:' + location.pathname.replace(/index\.html$/,'').replace(/\/$/,'');
  const localDate = () => {
    const d = new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const uid = () => globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const blank = () => ({id:uid(), updated:new Date().toISOString(), ...Object.fromEntries(textFields.map(f=>[f,f==='date'?localDate():''])), ...Object.fromEntries(checkFields.map(f=>[f,false]))});
  let state = {active:null, records:[]};
  let storageAvailable = true;
  let loadWarning = '';
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (!Array.isArray(parsed.records) || parsed.records.some(r=>!r || typeof r.id!=='string')) throw Error('Invalid record store');
      state = {active:parsed.active, records:parsed.records};
    }
  } catch (error) {
    storageAvailable = false;
    loadWarning = 'Storage unavailable or unreadable — export records before closing.';
  }
  const current = () => state.records.find(r=>r.id===state.active);
  if (!current()) {
    const r = blank();
    state.records.push(r);
    state.active = r.id;
  }
  function status(message, error=false) {
    byId('save-status').textContent=message;
    byId('save-status').classList.toggle('error',error);
  }
  function persist() {
    if (!storageAvailable) { status(loadWarning || 'Not saved — export records before closing.', true); return; }
    try {
      localStorage.setItem(key,JSON.stringify(state));
      status('Saved on this device');
    } catch {
      storageAvailable=false;
      status('Storage write failed — export records before closing.', true);
    }
  }
  function progress() {
    const n = checkFields.filter(f=>form.elements[f].checked).length;
    byId('review-progress').value=n;
    byId('review-count').textContent=n+' / '+checkFields.length;
  }
  function optionText(r) { return [r.experiment || 'Untitled record',r.sample,r.date].filter(Boolean).join(' · '); }
  function refreshOptions() {
    const select = byId('record-select');
    select.replaceChildren();
    for (const r of state.records) {
      const option = document.createElement('option');
      option.value=r.id; option.textContent=optionText(r); select.append(option);
    }
    select.value=state.active;
  }
  function populate() {
    const r=current();
    for (const f of textFields) form.elements[f].value=typeof r[f]==='string'?r[f]:'';
    for (const f of checkFields) form.elements[f].checked=r[f]===true;
    refreshOptions();progress();
  }
  function capture() {
    const r=current();
    let changed=false;
    for (const f of textFields) {
      const value=form.elements[f].value;
      if (r[f]!==value) {r[f]=value;changed=true;}
    }
    for (const f of checkFields) {
      const value=form.elements[f].checked;
      if (r[f]!==value) {r[f]=value;changed=true;}
    }
    if (changed) r.updated=new Date().toISOString();
    progress();refreshOptions();persist();
  }
  form.addEventListener('submit',e=>e.preventDefault());
  form.addEventListener('input',capture);
  form.addEventListener('change',capture);
  byId('record-select').addEventListener('change',e=>{
    state.active=e.target.value;populate();persist();
  });
  byId('new-record').addEventListener('click',()=>{
    capture();const r=blank();state.records.push(r);state.active=r.id;populate();persist();form.elements.experiment.focus();
  });
  byId('delete-record').addEventListener('click',()=>{
    if (!window.confirm('Delete this record from this browser? Export it first if you need a copy.')) return;
    state.records=state.records.filter(r=>r.id!==state.active);
    if (!state.records.length) state.records.push(blank());
    state.active=state.records[state.records.length-1].id;
    populate();persist();
  });
  // CSV escaping and spreadsheet formula-injection mitigation.
  function cell(value) {
    let s=String(value??'');
    if (/^[\s\uFEFF]*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s)) s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }
  function exportCsv(records,name) {
    const cols=['id','updated',...textFields,...checkFields];
    const header=['Record ID','Last updated (UTC)',...cols.slice(2).map(f=>labels[f])];
    const lines=[header.map(cell).join(','),...records.map(r=>cols.map(f=>cell(checkFields.includes(f)?(r[f]?'Yes':'No'):r[f])).join(','))];
    const blob=new Blob(['\uFEFF'+lines.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function filename(r) {return (r.experiment||'record').replace(/[^a-zA-Z0-9_-]/g,'_').slice(0,60);}
  byId('export-current').addEventListener('click',()=>{capture();exportCsv([current()],'TCID50_'+filename(current())+'_'+localDate()+'.csv');});
  byId('export-all').addEventListener('click',()=>{capture();exportCsv(state.records,'TCID50_all_records_'+localDate()+'.csv');});
  function preparePrint() {
    const r=current(), report=byId('print-report');
    report.replaceChildren();
    const add=(tag,content,parent=report)=>{const el=document.createElement(tag);el.textContent=content;parent.append(el);return el;};
    add('h1','TCID₅₀ · Reed–Muench');
    add('p','Experiment record · Record ID: '+r.id+' · Last updated: '+r.updated).className='print-meta';
    const group=(name,fields)=>{add('h2',name);const list=add('dl','');for(const f of fields){add('dt',labels[f],list);add('dd',r[f]||'—',list);}};
    group('Experiment information',textFields.slice(0,6));
    group('Experimental record',textFields.slice(6,9));
    add('h2','Documentation checklist');
    for(const f of checkFields) add('p',(r[f]?'[x] ':'[ ] ')+labels[f]).className='print-check';
    group('Review',textFields.slice(9));
    add('h2','Method reference');
    const a=add('a',reference);a.href=reference;
  }
  window.addEventListener('beforeprint',()=>{capture();preparePrint();});
  byId('print-record').addEventListener('click',()=>{capture();preparePrint();window.print();});
  populate();persist();
})();
