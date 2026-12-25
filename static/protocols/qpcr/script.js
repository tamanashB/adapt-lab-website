'use strict';
const mean=arr=>arr.reduce((s,x)=>s+x,0)/arr.length;
const sd=arr=>arr.length<2?null:Math.sqrt(arr.reduce((s,x)=>s+(x-mean(arr))**2,0)/(arr.length-1));
const keys=(...a)=>JSON.stringify(a);
// Delimited text parser: CSV or TSV, including quoted cells and escaped quotes.
function parseDelimited(text){
 text=text.replace(/^\uFEFF/,'').trim();
 if(!text)throw Error('No Ct data entered.');
 const sep=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';
 const lines=[];let row=[],cell='',quoted=false,closed=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c===sep||c==='\r'||c==='\n'){row.push(cell.trim());cell='';closed=false;if(c!==sep){if(row.some(x=>x!==''))lines.push(row);row=[];if(c==='\r'&&text[i+1]==='\n')i++;}continue;}
  if(c==='"'&&cell.trim()===''&&!closed){cell='';quoted=true;continue;}
  if(closed&&c.trim()!=='')throw Error('Unexpected character after a quoted field.');
  if(!closed)cell+=c;
 }
 if(quoted)throw Error('Unclosed quoted field.');
 row.push(cell.trim());if(row.some(x=>x!==''))lines.push(row);
 return lines;
}
function parseData(text,format){
 let lines=parseDelimited(text);
 const norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'');
 const last=lines[0].slice(-2).map(norm);
 if(['targetct','cttarget','targetcq','cqtarget'].includes(last[0])&&['referencect','ctreference','referencecq','cqreference','refct'].includes(last[1]))lines=lines.slice(1);
 if(!lines.length)throw Error('No measured rows after the header.');
 return lines.map((r,i)=>{
  if(r.length!==format)throw Error('Data row '+(i+1)+': expected '+format+' columns, found '+r.length+'.');
  const [group,sample,gene,t,ref]=format===5?r:[r[0],'row '+(i+1),r[1],r[2],r[3]];
  if(!group||!sample||!gene)throw Error('Data row '+(i+1)+': group, sample and gene must not be blank.');
  const valid=x=>x.trim()!==''&&/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(x)&&Number.isFinite(Number(x))&&Number(x)>0;
  if(!valid(t)||!valid(ref))throw Error('Data row '+(i+1)+': both Ct values must be finite positive numbers. Resolve missing or undetermined values before analysis.');
  return {group,sample,gene,target:+t,reference:+ref};
 });
}
function analyze(rows,calibrator,efficiencies=null){
 const map=new Map();
 rows.forEach(r=>{const key=keys(r.group,r.sample,r.gene);if(!map.has(key))map.set(key,{group:r.group,sample:r.sample,gene:r.gene,target:[],reference:[]});const d=map.get(key);d.target.push(r.target);d.reference.push(r.reference);});
 const samples=Array.from(map.values(),r=>({group:r.group,sample:r.sample,gene:r.gene,technicalN:r.target.length,meanTarget:mean(r.target),meanReference:mean(r.reference),delta:mean(r.target)-mean(r.reference)}));
 const grouped=new Map();
 samples.forEach(r=>{const key=keys(r.group,r.gene);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(r);});
 const stats=Array.from(grouped.values(),a=>({group:a[0].group,gene:a[0].gene,n:a.length,meanTarget:mean(a.map(r=>r.meanTarget)),meanReference:mean(a.map(r=>r.meanReference)),delta:mean(a.map(r=>r.delta)),sd:sd(a.map(r=>r.delta))}));
 const base=new Map(stats.filter(r=>r.group===calibrator).map(r=>[r.gene,r]));
 const genes=Array.from(new Set(stats.map(r=>r.gene)));
 if(!base.size)throw Error('Select a valid calibrator group.');
 const missing=genes.filter(g=>!base.has(g));
 if(missing.length)throw Error('Calibrator lacks target data for: '+missing.join(', ')+'.');
 if(efficiencies){
  const valid=e=>Number.isFinite(e)&&e>0;
  if(!valid(efficiencies.reference)||genes.some(g=>!valid(efficiencies.targets.get(g))))throw Error('Enter positive measured efficiency percentages for every assay.');
 }
 const summary=stats.map(r=>{
  const c=base.get(r.gene),dd=r.delta-c.delta,fold=2**(-dd);
  const low=r.sd===null?null:2**(-dd-r.sd),high=r.sd===null?null:2**(-dd+r.sd);
  const pfaffl=efficiencies?Math.exp((c.meanTarget-r.meanTarget)*Math.log1p(efficiencies.targets.get(r.gene)/100)-(c.meanReference-r.meanReference)*Math.log1p(efficiencies.reference/100)):null;
  if(![fold,low,high,pfaffl].filter(x=>x!==null).every(x=>Number.isFinite(x)&&x>0))throw Error('One or more results exceed the numeric range.');
  return {...r,dd,fold,low,high,pfaffl,calibrator};
 });
 return {samples,summary,genes};
}
if(typeof module!=='undefined'&&module.exports)module.exports={parseData,analyze};
if(typeof document!=='undefined')(()=>{
 const $=id=>document.getElementById(id);
 let data=null,results=null,effInputs=new Map();
 const settings=$('settings'),resultPanel=$('results');
 function msg(id,text,ok=false){$(id).textContent=text;$(id).classList.toggle('ok',ok);}
 function invalidate(){results=null;resultPanel.hidden=true;msg('calc-message','');}
 function resetParsed(){data=null;settings.hidden=true;invalidate();msg('data-message','');}
 function formatHelp(){const five=$('format').value==='5';$('format-help').textContent=five?'Use the same biological sample ID for technical repeats. Paste CSV or tab-separated data with or without a header.':'Each row represents one independent biological observation (Ct means if technical repeats have already been averaged). Paste CSV or tab-separated data.';$('data').placeholder=five?'Group,Sample,Gene,Target Ct,Reference Ct':'Group,Gene,Target Ct,Reference Ct';resetParsed();}
 $('format').addEventListener('change',formatHelp);$('data').addEventListener('input',resetParsed);$('clear').addEventListener('click',()=>{$('data').value='';$('file').value='';resetParsed();});
 $('example').addEventListener('click',()=>{
  $('format').value='5';formatHelp();
  $('data').value='Group,Sample,Gene,Target Ct,Reference Ct\nControl,C1,Gene A,26,20\nControl,C1,Gene A,26.2,20.2\nControl,C2,Gene A,26.5,20.3\nControl,C3,Gene A,25.8,20\nTreatment,T1,Gene A,24,20\nTreatment,T2,Gene A,23.5,19.8\nTreatment,T3,Gene A,24.4,20.1\nControl,C1,Gene B,22,20\nControl,C2,Gene B,22.3,20.3\nControl,C3,Gene B,22,20\nTreatment,T1,Gene B,23,20\nTreatment,T2,Gene B,22.8,19.8\nTreatment,T3,Gene B,23.1,20.1';
  readData();$('calibrator').value='Control';calculate();
 });
 $('file').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;try{$('data').value=await f.text();resetParsed();msg('data-message','Imported '+f.name+'. Select the matching column format and read the data.',true);}catch{msg('data-message','Unable to read file.');}e.target.value='';});
 function options(select,values){select.replaceChildren();for(const v of values){const o=document.createElement('option');o.value=v;o.textContent=v;select.append(o);}}
 function efficiencyField(label){const wrap=document.createElement('label');wrap.textContent=label;const i=document.createElement('input');i.type='number';i.min='0';i.step='any';i.placeholder='Measured %';i.addEventListener('input',invalidate);wrap.append(i);$('efficiency-fields').append(wrap);return i;}
 function readData(){
  resetParsed();
  try{data=parseData($('data').value,Number($('format').value));
    options($('calibrator'),Array.from(new Set(data.map(r=>r.group))));
    $('efficiency-fields').replaceChildren();effInputs=new Map();$('efficiency-fields').append();
    const ref=efficiencyField('Reference gene');ref.id='eff-reference';
    for(const gene of new Set(data.map(r=>r.gene)))effInputs.set(gene,efficiencyField(gene));
    settings.hidden=false;msg('data-message',data.length+' valid input rows · '+new Set(data.map(r=>r.gene)).size+' target gene(s) · '+new Set(data.map(r=>r.group)).size+' group(s)',true);
  }catch(err){msg('data-message',err.message);}
 }
 $('parse').addEventListener('click',readData);
 $('method').addEventListener('change',()=>{$('efficiency').hidden=$('method').value!=='both';invalidate();});
 $('calibrator').addEventListener('change',invalidate);
 const numeric=i=>i.value.trim()===''?NaN:Number(i.value);
 const number=x=>x===null?'—':Math.abs(x)>=10000||(x!==0&&Math.abs(x)<.001)?x.toExponential(3):x.toFixed(3);
 const sumHeader=['Group','Target gene','Biological n','Mean target Ct','Mean reference Ct','Mean ΔCt','SD ΔCt','ΔΔCt','Fold change','Log₂ fold change','SD range low','SD range high','Calibrator'];
 const sampleHeader=['Group','Biological sample','Target gene','Technical n','Mean target Ct','Mean reference Ct','ΔCt'];
 const sumRaw=r=>[r.group,r.gene,r.n,r.meanTarget,r.meanReference,r.delta,r.sd,r.dd,r.fold,-r.dd,r.low,r.high,r.calibrator];
 const sampleRaw=r=>[r.group,r.sample,r.gene,r.technicalN,r.meanTarget,r.meanReference,r.delta];
 function renderTable(id,header,rows,base){const t=$(id);t.tHead.replaceChildren();t.tBodies[0].replaceChildren();const tr=t.tHead.insertRow();for(const h of header){const th=document.createElement('th');th.scope='col';th.textContent=h;tr.append(th);}rows.forEach(row=>{const tr=t.tBodies[0].insertRow();if(row[0]===base)tr.className='calibrator';row.forEach(v=>{const c=tr.insertCell();c.textContent=typeof v==='number'?Number.isInteger(v)?String(v):number(v):v===null?'—':String(v);});});}
 function calculate(){
  invalidate();if(!data)return;
  try{
   const both=$('method').value==='both';
   const eff=both?{reference:numeric($('eff-reference')),targets:new Map(Array.from(effInputs,([g,i])=>[g,numeric(i)]))}:null;
   results=analyze(data,$('calibrator').value,eff);
   results.both=both;
   const header=[...sumHeader,...(both?['Pfaffl ratio']:[])];
   renderTable('summary',header,results.summary.map(r=>[...sumRaw(r),...(both?[r.pfaffl]:[])]),$('calibrator').value);
   renderTable('samples',sampleHeader,results.samples.map(sampleRaw),$('calibrator').value);
   $('summary-note').textContent='Calibrator: '+$('calibrator').value+' · Biological samples are equally weighted. SD range uses group SD only (calibrator fixed).';
   options($('chart-gene'),results.genes);
   const method=$('chart-method');method.replaceChildren(new Option('Livak','livak'));if(both)method.add(new Option('Pfaffl','pfaffl'));
   resultPanel.hidden=false;draw();msg('calc-message','Calculation complete.',true);
  }catch(err){results=null;resultPanel.hidden=true;msg('calc-message',err.message);}
 }
 $('calculate').addEventListener('click',calculate);
 function draw(){
  if(!results)return;
  const gene=$('chart-gene').value,method=$('chart-method').value,rows=results.summary.filter(r=>r.gene===gene);
  const val=r=>method==='livak'?-r.dd:Math.log2(r.pfaffl);
  const spread=r=>method==='livak'&&r.sd!==null?r.sd:0;
  const min=Math.min(-.25,...rows.map(r=>val(r)-spread(r))),max=Math.max(.25,...rows.map(r=>val(r)+spread(r)));
  const extent=Math.max(Math.abs(min),Math.abs(max)),range=Math.ceil(extent*2)/2||.5;
  const canvas=$('chart'),w=900,h=105+Math.max(1,rows.length)*48;canvas.width=w*2;canvas.height=h*2;canvas.style.width=w+'px';canvas.style.height=h+'px';
  const ctx=canvas.getContext('2d');ctx.scale(2,2);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);
  const left=185,right=w-80,top=46,bottom=h-49,x=v=>left+(v+range)/(2*range)*(right-left);
  ctx.font='600 16px system-ui';ctx.fillStyle='#21333b';ctx.fillText(gene+' · '+(method==='livak'?'Livak':'Pfaffl'),18,25);
  ctx.font='12px system-ui';ctx.textAlign='center';for(let k=0;k<=4;k++){const v=-range+2*range*k/4;const xx=x(v);ctx.strokeStyle=k===2?'#596c74':'#dae3e5';ctx.lineWidth=k===2?1.5:1;ctx.beginPath();ctx.moveTo(xx,top);ctx.lineTo(xx,bottom);ctx.stroke();ctx.fillStyle='#536872';ctx.fillText(v.toPrecision(3),xx,bottom+17);}
  rows.forEach((r,i)=>{const y=top+24+i*48;const v=val(r);ctx.textAlign='right';ctx.fillStyle='#21333b';ctx.font='13px system-ui';let name=r.group;while(ctx.measureText(name).width>left-24&&name.length>1)name=name.slice(0,-2)+'…';ctx.fillText(name,left-12,y+4);
   ctx.fillStyle=r.group===r.calibrator?'#8a9da4':v<0?'#b06d48':'#28768c';ctx.fillRect(Math.min(x(0),x(v)),y-10,Math.max(2,Math.abs(x(v)-x(0))),20);
   if(method==='livak'&&r.sd!==null){ctx.strokeStyle='#21333b';ctx.lineWidth=1.7;const l=x(v-r.sd),u=x(v+r.sd);ctx.beginPath();ctx.moveTo(l,y-5);ctx.lineTo(l,y+5);ctx.moveTo(l,y);ctx.lineTo(u,y);ctx.moveTo(u,y-5);ctx.lineTo(u,y+5);ctx.stroke();}
   ctx.textAlign='left';ctx.font='12px system-ui';ctx.fillStyle='#21333b';ctx.fillText(number(v),right+12,y+4);
  });
  ctx.textAlign='center';ctx.font='13px system-ui';ctx.fillStyle='#21333b';ctx.fillText('log₂ fold change', (left+right)/2,h-12);
 }
 $('chart-gene').addEventListener('change',draw);$('chart-method').addEventListener('change',draw);
 function csvCell(v){let s=v===null?'':String(v);if(typeof v==='string'&&/^[\s\uFEFF]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
 function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 function csv(header,rows,name){download(new Blob(['\uFEFF'+[header,...rows].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'}),name);}
 $('csv').addEventListener('click',()=>{if(results)csv([...sumHeader,...(results.both?['Pfaffl ratio']:[])],results.summary.map(r=>[...sumRaw(r),...(results.both?[r.pfaffl]:[])]),'qPCR_relative_expression.csv');});
 $('sample-csv').addEventListener('click',()=>{if(results)csv(sampleHeader,results.samples.map(sampleRaw),'qPCR_biological_sample_means.csv');});
 $('png').addEventListener('click',()=>{if(results)$('chart').toBlob(blob=>{if(blob)download(blob,'qPCR_expression_chart.png');},'image/png');});
 formatHelp();
})();
