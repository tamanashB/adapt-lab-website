'use strict';
// Shared input checking for the two published methods.
function validate(initial, factor, volume, observations) {
  if (!Number.isFinite(initial) || initial > 0) throw Error('Enter a valid initial log₁₀ dilution (zero or negative).');
  if (!Number.isFinite(factor) || factor <= 1) throw Error('Dilution factor must exceed 1.');
  if (!Number.isFinite(volume) || volume <= 0) throw Error('Volume must be greater than zero.');
  if (observations.length < 2) throw Error('At least two observed dilution rows are required.');
  for (const [i,r] of observations.entries()) {
    if (!Number.isSafeInteger(r.positive) || !Number.isSafeInteger(r.total) || r.total < 1 || r.positive < 0 || r.positive > r.total)
      throw Error('Row '+(i+1)+': enter integer counts with 0 ≤ positive ≤ total and total ≥ 1.');
  }
  // The linked reference expects equal numbers of observed units per dilution.
  if (observations.some(r=>r.total!==observations[0].total)) throw Error('Observed totals must be identical across rows, as in the reference calculator.');
  return observations.map((r,i)=>({...r,logDilution:initial-i*Math.log10(factor)}));
}
function reedMuench(initial, factor, volume, observations) {
  const rows=validate(initial,factor,volume,observations);
  let positive=0,negative=0;
  for(let i=rows.length-1;i>=0;i--){positive+=rows[i].positive;rows[i].cumulativePositive=positive;}
  for(const r of rows){negative+=r.total-r.positive;r.cumulativeNegative=negative;const sum=r.cumulativePositive+negative;r.fraction=sum?r.cumulativePositive/sum:NaN;}
  if(rows.some(r=>!Number.isFinite(r.fraction)))throw Error('A cumulative percentage is undefined for this dataset.');
  const exact=rows.map((r,i)=>r.fraction===0.5?i:-1).filter(i=>i>=0);
  const pairs=[];
  for(let i=0;i<rows.length-1;i++)if(rows[i].fraction>0.5&&rows[i+1].fraction<0.5)pairs.push(i);
  let endpoint,pd,indices;
  if(exact.length===1){endpoint=rows[exact[0]].logDilution;pd=null;indices=exact;}
  else if(exact.length>1)throw Error('Multiple rows equal 50%; the endpoint is not uniquely defined.');
  else if(pairs.length===1){const i=pairs[0],a=rows[i],b=rows[i+1];pd=(a.fraction-0.5)/(a.fraction-b.fraction);endpoint=a.logDilution+pd*(b.logDilution-a.logDilution);indices=[i,i+1];}
  else throw Error('The observed series does not uniquely bracket 50%; no endpoint is reported.');
  const logTiter=-endpoint-Math.log10(volume);
  if(!Number.isFinite(logTiter))throw Error('Result is outside the supported numeric range.');
  return {rows,endpoint,pd,indices,logTiter,nonmonotonic:observations.some((r,i)=>i>0&&r.positive>observations[i-1].positive)};
}
// Improved Kärber as reported in Lei et al. (2021), equations 4–6.
function improvedKarber(initial,factor,volume,observations){
  const rows=validate(initial,factor,volume,observations).map(r=>{
    const p=r.positive/r.total;
    return {...r,p,variance:p*(1-p)/r.total};
  });
  if(rows[0].p!==Math.max(...rows.map(r=>r.p)))throw Error('The first observed dilution must have the highest response for this implementation. Review the order and counts.');
  if(rows[0].p<0.5||rows[rows.length-1].p>0.5||!rows.some(r=>r.p!==0.5))throw Error('Observed responses do not bracket the 50% endpoint.');
  const step=Math.log10(factor);
  const sum=rows.reduce((a,r)=>a+r.p,0);
  const se=step*Math.sqrt(rows.reduce((a,r)=>a+r.variance,0));
  const endpoint=initial-step*(sum-0.5);
  const logTiter=-endpoint-Math.log10(volume);
  const margin=1.96*se;
  if(![endpoint,logTiter,se,margin].every(Number.isFinite))throw Error('Result is outside the supported numeric range.');
  if(endpoint>rows[0].logDilution||endpoint<rows[rows.length-1].logDilution)throw Error('Estimated endpoint falls outside the observed dilution range.');
  const warnings=[];
  if(rows[rows.length-1].p>0)warnings.push('The final observed response is above zero; the series may truncate the response tail.');
  if(se===0)warnings.push('The calculated standard error is zero. This does not establish absence of uncertainty.');
  return {rows,endpoint,logTiter,se,margin,logLower:logTiter-margin,logUpper:logTiter+margin,warnings};
}
if(typeof module!=='undefined'&&module.exports)module.exports={reedMuench,improvedKarber};
if(typeof document!=='undefined')(() => {
 const $=id=>document.getElementById(id), body=$('rows'), form=$('calculator');
 const fields=['initial','factor','volume'];
 function numeric(input){return input.value.trim()===''?NaN:Number(input.value);}
 function invalidate(){$('results').hidden=true;$('ik-results').hidden=true;$('message').textContent='';$('message').className='';}
 function sync(){const initial=numeric($('initial')),factor=numeric($('factor'));Array.from(body.rows).forEach((row,i)=>{row.cells[0].textContent=Number.isFinite(initial)&&initial<=0&&factor>1?'10^'+(initial-i*Math.log10(factor)).toFixed(3).replace(/\.?0+$/,''):'—'; row.querySelector('.p').setAttribute('aria-label','Positive count, row '+(i+1));row.querySelector('.n').setAttribute('aria-label','Total count, row '+(i+1));row.querySelector('.remove').setAttribute('aria-label','Remove row '+(i+1));row.querySelector('.remove').disabled=body.rows.length<=2;});}
 function add(){const row=body.insertRow();row.insertCell();for(const cls of ['p','n']){const input=document.createElement('input');input.type='number';input.step='1';input.min=cls==='p'?'0':'1';input.className=cls;input.required=true;row.insertCell().append(input);}
 const remove=document.createElement('button');remove.type='button';remove.className='remove';remove.textContent='×';remove.addEventListener('click',()=>{if(body.rows.length>2){row.remove();sync();invalidate();}});row.insertCell().append(remove);sync();invalidate();}
 function reset(){form.reset();body.replaceChildren();for(let i=0;i<6;i++)add();invalidate();}
 function sci(log){const exponent=Math.floor(log),mantissa=10**(log-exponent);if(mantissa.toFixed(3)==='10.000')return '1.000 × 10^'+(exponent+1);return mantissa.toFixed(3)+' × 10^'+exponent;}
 $('add-row').addEventListener('click',add);$('reset').addEventListener('click',reset);
 form.addEventListener('input',()=>{sync();invalidate();});
 function methodPanel(section,content,error,run) {
  $(section).hidden=false;$(content).hidden=false;$(error).hidden=true;
  try{run();return true;}catch(err){$(content).hidden=true;$(error).textContent=err.message;$(error).hidden=false;return false;}
 }
 function renderRM(result){
  $('titer').textContent=sci(result.logTiter);$('log-titer').textContent=result.logTiter.toFixed(4);$('endpoint').textContent=result.endpoint.toFixed(4);
  $('bracket').textContent=result.pd===null?'An observed cumulative response equals 50% exactly.':'Proportionate distance: '+result.pd.toFixed(4)+'; interpolated between the highlighted rows.';
  $('calculated').replaceChildren();
  result.rows.forEach((r,i)=>{const tr=$('calculated').insertRow();if(result.indices.includes(i))tr.className='crossing';[r.logDilution.toFixed(4),r.positive+' / '+r.total,r.cumulativePositive,r.cumulativeNegative,(r.fraction*100).toFixed(2)+'%'].forEach(v=>tr.insertCell().textContent=v);});
 }
 function renderIK(result){
  $('ik-titer').textContent=sci(result.logTiter);$('ik-log-titer').textContent=result.logTiter.toFixed(4);$('ik-endpoint').textContent=result.endpoint.toFixed(4);
  $('ik-ci').textContent=sci(result.logLower)+' – '+sci(result.logUpper);
  $('ik-log-ci').textContent=result.logLower.toFixed(4)+' – '+result.logUpper.toFixed(4);
  $('ik-se').textContent=result.se.toFixed(4);
  $('ik-warning').textContent=result.warnings.join(' ');
  $('ik-calculated').replaceChildren();
  result.rows.forEach(r=>{const tr=$('ik-calculated').insertRow();[r.logDilution.toFixed(4),r.positive+' / '+r.total,(r.p*100).toFixed(2)+'%',r.variance.toFixed(6)].forEach(v=>tr.insertCell().textContent=v);});
 }
 form.addEventListener('change',e=>{if(e.target.name==='method')invalidate();});
 form.addEventListener('submit',e=>{e.preventDefault();invalidate();
 const obs=Array.from(body.rows).map(row=>({positive:numeric(row.querySelector('.p')),total:numeric(row.querySelector('.n'))}));
 const args=[...fields.map(id=>numeric($(id))),obs];
 const method=form.elements.method.value;
 try{validate(...args);}catch(err){$('message').textContent=err.message;return;}
 const successes=[];
 if(method==='both'||method==='rm')successes.push(methodPanel('results','rm-content','rm-error',()=>renderRM(reedMuench(...args))));
 if(method==='both'||method==='ik')successes.push(methodPanel('ik-results','ik-content','ik-error',()=>renderIK(improvedKarber(...args))));
 if(obs.some((r,i)=>i>0&&r.positive>obs[i-1].positive)){$('message').textContent='Review the input: observed positive counts increase at one or more successive dilutions.';}
 else if(successes.every(Boolean)){$('message').className='ok';$('message').textContent='Calculation complete.';}
 else if(successes.some(Boolean)){$('message').textContent='One method could not estimate an endpoint. See its result panel.';}
 else{$('message').textContent='No endpoint could be estimated. See the result panel.';}
 });
 reset();
})();
