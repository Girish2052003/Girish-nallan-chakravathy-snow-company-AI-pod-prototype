'use strict';
const byId=id=>document.getElementById(id);
let frame=null, generation=0;
function showReading(){
  const part=frame?.parts.find(row=>row.id===byId('part').value);
  byId('selected').textContent=part?.tag||'Component readings';
  byId('identity').textContent=part?part.kind+' · '+part.id:'';
  const tbody=byId('values');tbody.replaceChildren();
  const values=Object.entries(part?.readings||{}).sort(([a],[b])=>a.localeCompare(b));
  for(const [field,value] of values){
    const tr=document.createElement('tr');
    const name=document.createElement('th');name.scope='row';name.textContent=field;
    const cell=document.createElement('td');cell.textContent=value===null?'Unknown':String(value);
    tr.append(name,cell);tbody.append(tr);
  }
  byId('empty').textContent=part?(values.length?'':'The editor returned no scalar readings for this component.'):'No matching component.';
}
function filter(){
  const text=byId('filter').value.trim().toLowerCase(),select=byId('part'),prior=select.value;
  select.replaceChildren();
  for(const row of frame?.parts||[]){
    if(![row.tag,row.id,row.kind,...Object.keys(row.readings)].some(s=>s.toLowerCase().includes(text)))continue;
    select.add(new Option(row.tag+' · '+row.kind,row.id));
  }
  if([...select.options].some(o=>o.value===prior))select.value=prior;
  showReading();
}
async function load(file){
  const revision=++generation,layout=byId('source').value;
  frame=null;filter();byId('status').textContent='Loading equipment…';
  try {
    let source;
    if(file){if(file.size>2*1024*1024)throw Error('File exceeds the 2 MiB limit');source=JSON.parse(await file.text());}
    else{
      const response=await fetch('/api/editor-observations?layout='+encodeURIComponent(layout));
      if(!response.ok)throw Error('Start the distributed demo or open a local observation file.');
      source=await response.json();
    }
    const result=SnowEditorObservations.checked(source,file?undefined:SnowEditorObservations.layouts[layout]);
    if(revision!==generation)return;
    frame=result;byId('status').textContent=(file?'Local file':'Published editor capture')+' · '+frame.profile+' · '+frame.parts.length+' components · '+frame.atSeconds+' simulated seconds';
    filter();
  }catch(e){if(revision===generation)byId('status').textContent='Unavailable. '+e.message;}
}
byId('source').addEventListener('change',()=>{byId('local-frame').value='';load();});
byId('local-frame').addEventListener('change',event=>load(event.target.files[0]));
byId('filter').addEventListener('input',filter);
byId('part').addEventListener('change',showReading);
load();
