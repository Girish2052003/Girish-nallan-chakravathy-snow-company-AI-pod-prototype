'use strict';

(() => {
  const byId=id=>document.getElementById(id);
  const number=v=>v===null||v===undefined?'Unavailable':new Intl.NumberFormat('en',{maximumFractionDigits:2}).format(v);
  const mark=p=>({1:'■ P1',2:'▲ P2',3:'● P3'}[p]||'○');
  const styles={facility:['#1267a0',''],it:['#202c34',''],cooling:['#384650','9 5'],heat:['#475661','2 4'],limit:['#707b84','16 6'],
    rack_inlet_c:['#253a4a',''],server_room_c:['#253a4a','8 3'],tcs_supply_c:['#253a4a','']};
  let history,pod,window,frames,index;
  let guideById;
  function element(tag,text){
    const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;
  }
  function svgNode(tag,attrs,text){
    const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs))e.setAttribute(key,String(value));
    if(text!==undefined)e.textContent=text;return e;
  }
  function table(target,head,rows){
    const t=element('table'),h=t.createTHead().insertRow();
    for(const label of head){const th=element('th',label);th.scope='col';h.append(th);}
    const b=t.createTBody();
    for(const row of rows){const tr=b.insertRow();for(const cell of row){const td=tr.insertCell();if(cell instanceof Node)td.append(cell);else td.textContent=cell;}}
    const scroller=element('div');scroller.className='scroll';scroller.append(t);target.replaceChildren(scroller);
  }
  const left=48,right=776,top=17,bottom=157;
  function chart(id,names,get,limits,unit,showEvents){
    const host=byId(id),label=unit==='°C'?'Temperature and profile limits':'Electric power used and heat delivered';
    const svg=svgNode('svg',{viewBox:'0 0 800 185',role:'img','aria-label':label+' from '+window.from+' to '+window.to+' seconds'});
    const values=frames.flatMap(f=>names.map(key=>get(f,key))).filter(Number.isFinite);
    const highest=Math.max(1,...values,...limits),lowest=Math.min(0,...values,...limits);
    const x=t=>left+(t-window.from)/window.span*(right-left);
    const y=v=>bottom-(v-lowest)/(highest-lowest)*(bottom-top);
    svg.append(svgNode('path',{d:'M'+left+' '+top+'V'+bottom+'H'+right,fill:'none',stroke:'#9ba7ae'}));
    for(const t of limits){
      svg.append(svgNode('line',{x1:left,x2:right,y1:y(t),y2:y(t),stroke:'#a4abb0','stroke-dasharray':'4 5'}));
    }
    for(const key of names){
      let d='',previous=null;
      for(let j=0;j<frames.length;j++){
        const f=frames[j],v=get(f,key);
        if(!Number.isFinite(v)){previous=null;continue;}
        const end=Math.min(frames[j+1]?.at??window.to,f.at+history.holdSeconds,window.to);
        d+=(previous===f.at?' L ':' M ')+x(f.at)+' '+y(v)+' H '+x(end);previous=end;
      }
      const [color,dash]=styles[key];
      svg.append(svgNode('path',{d,fill:'none',stroke:color,'stroke-width':2.4,'stroke-dasharray':dash}));
    }
    if(showEvents){
      const offset=new Map();
      for(const e of pod.events.filter(e=>e.at>=window.from&&e.at<=window.to)){
        const level=offset.get(e.at)||0;offset.set(e.at,level+1);
        svg.append(svgNode('text',{x:x(e.at),y:bottom-4-level*14,'text-anchor':'middle'},e.kind==='CLEARED'?'○':mark(e.priority)[0]));
      }
    }
    svg.append(svgNode('line',{x1:x(frames[index].at),x2:x(frames[index].at),y1:top,y2:bottom,stroke:'#151a1e'}));
    for(const [xx,yy,text,align] of [[4,top+9,number(highest),'start'],[4,bottom,unit,'start'],[left,178,window.from+' s','start'],[right,178,window.to+' s','end']])
      svg.append(svgNode('text',{x:xx,y:yy,'text-anchor':align},text));
    host.replaceChildren(svg);
  }
  function eventList(){
    const items=pod.events.filter(e=>e.at>=window.from&&e.at<=window.to);
    if(!items.length){byId('events').textContent='No alarm changes in this time range.';return;}
    table(byId('events'),['Time','Change','Alarm'],items.map(e=>{
      const jump=element('button',e.at+' s');jump.type='button';jump.setAttribute('aria-label','Inspect '+e.id+' at '+e.at+' s');
      jump.onclick=()=>selectInstant(frames.findIndex(f=>f.at===e.at));
      return [jump,(e.kind==='CLEARED'?'○':mark(e.priority))+' '+e.kind,e.id];
    }));
  }
  function statistics(){
    table(byId('stats'),['Meter group','At the end','Lowest','Average','Highest','Energy','Coverage'],Object.entries(history.channels).map(([id,ch])=>{
      const s=window.stats[id];return [ch.label+' ('+ch.unit+')',number(s.now),number(s.min),number(s.mean),number(s.max),
        s.complete?number(s.energy)+' '+s.energyUnit:'Unavailable ('+number(s.partialEnergy)+' '+s.energyUnit+' covered)',s.coveredSeconds+' / '+window.span+' s'];
    }));
    byId('window-ratio').textContent='Window PUE: '+number(window.pue.value)+(window.pue.reason?' · '+window.pue.reason:'');
  }
  function sparkline(point,at){
    const from=Math.max(0,at-180),rows=pod.frames.filter(f=>f.at>=from&&f.at<=at);
    const values=rows.map(f=>f.temperatures[point]).filter(Number.isFinite);
    const svg=svgNode('svg',{viewBox:'0 0 165 38',role:'img','aria-label':'Temperature captures from '+from+' to '+at+' seconds'});
    svg.classList.add('spark');
    if(!values.length)return svg;
    const min=Math.min(...values),max=Math.max(...values);
    let path='',connected=false;
    for(const f of rows){
      const v=f.temperatures[point];if(!Number.isFinite(v)){connected=false;continue;}
      const x=4+(f.at-from)/Math.max(1,at-from)*157,y=max===min?19:33-(v-min)/(max-min)*28;
      path+=(connected?' L ':' M ')+x+' '+y;connected=true;
    }
    svg.append(svgNode('path',{d:path,stroke:'#314954','stroke-width':2,fill:'none'}));
    return svg;
  }
  function gauge(t,f){
    const value=f.temperatures[t.point],active=f.temperatureAlarms[t.point];
    if(value===null)return element('span','Unavailable · missing capture');
    const div=element('div');
    const svg=svgNode('svg',{viewBox:'0 0 170 24',role:'img','aria-label':t.label+' '+value+' degrees Celsius; '+t.bands});
    svg.classList.add('spark');
    const floor=Math.min(0,...t.limits,value),ceiling=Math.max(...t.limits,value)+4;
    const pos=v=>5+(v-floor)/(ceiling-floor)*160;
    svg.append(svgNode('line',{x1:5,x2:165,y1:14,y2:14,stroke:'#8c999d','stroke-width':3}));
    if(t.point==='rack_inlet_c')svg.append(svgNode('line',{x1:pos(18),x2:pos(27),y1:14,y2:14,stroke:'#47565c','stroke-width':7}));
    for(const limit of t.limits)svg.append(svgNode('line',{x1:pos(limit),x2:pos(limit),y1:9,y2:20,stroke:'#526066'}));
    const priority=active[0]?.priority;
    const advice=t.point==='rack_inlet_c'&&(value<18||value>27)&&!priority;
    const color=priority===1?'#9e2626':priority===2?'#825304':advice?'#485760':'#1267a0';
    svg.append(svgNode('path',{d:'M'+(pos(value)-4)+' 2h8l-4 8z',fill:color}));
    div.append(svg,document.createTextNode(number(value)+' °C'+(priority?' · '+mark(priority)+' '+active[0].id:advice?' · ● advisory outside band':'')));
    return div;
  }
  function inspection(f){
    table(byId('power-path'),['Stage / source','Historical observation'],[
      ['Generation / incoming 11 kV line','No upstream meter in this replay'],
      ['TX-01 · ELE-301',number(f.transformerLimitKW)+' kW at captured power factor'],
      ['PM-01 utility · ELE-301',number(f.power.facility)+' kW'],
      ['Busways A and B · ELE-302',(f.connectedFeedA?'A available':'A lost')+' · '+(f.connectedFeedB?'B available':'B lost')],
      ['Servers + networking · ELE-302',number(f.power.it)+' kW · '+f.loadMode],
      ['Cooling + heaters · '+(pod.profile==='XS'?'MEC-101':'P-001'),number(f.power.cooling)+' kW'],
      ...(pod.profile==='XS'?[['HTR-103 louvre',f.heaterStages+' / 3 stages · '+number(f.louvreHeaterKW)+' kW']]:[]),
      ['Greenhouse delivery · GRH-001',number(f.power.heat)+' kWth'],
      ['Local alarm observations · CTL-601 / FIR-401',f.alarm.status+' · '+f.alarm.active.length+' active']
    ]);
    table(byId('sparks'),['Reading','Historical value','Reference limits','Previous 3 min'],pod.temperatures.map(t=>[
      t.label,gauge(t,f),t.bands,sparkline(t.point,f.at)]));
  }
  function alarmContext(a,f){
    const row=element('details'),summary=element('summary',mark(a.priority)+' '+a.id);
    row.className='context p'+a.priority;
    const temperatures=pod.temperatures.filter(t=>f.temperatureAlarms[t.point].some(x=>x.id===a.id));
    let context=temperatures.map(t=>t.label+' '+number(f.temperatures[t.point])+' °C; '+t.bands).join(' / ');
    if(!context&&['feed-lost','server-single-feed'].includes(a.id))context='A feed '+(f.connectedFeedA?'available':'lost')+', B feed '+(f.connectedFeedB?'available':'lost')+'. Check the A and B power feeds for each server below.';
    if(!context&&a.id==='storm')context=f.weather+'. Compare the cooling and heat needed now with earlier readings.';
    if(!context)context='Compare this reading with the last one and check the alarm history.';
    row.append(summary,element('p',f.at+' s · '+context));
    const guidance=guideById.get(a.id);
    if(guidance)row.append(element('div',guidance.guidance));
    if(a.manualRow)row.append(element('small','Snow Power manual · '+a.manualRow));
    row.addEventListener('pointerenter',ev=>{if(ev.pointerType==='mouse')row.open=true;});
    row.addEventListener('pointerleave',()=>{if(!row.contains(document.activeElement))row.open=false;});
    return row;
  }
  function selectInstant(next){
    if(next<0||next>=frames.length)return;
    index=next;const f=frames[index],alarm=f.alarm;
    byId('instant').value=String(index);byId('clock').value=f.at+' s';byId('instant').setAttribute('aria-valuetext',f.at+' simulated seconds');
    byId('pod-state').textContent=pod.pod+' · '+alarm.status+' · '+f.weather+' · ■ P1 '+alarm.counts.P1+' · ▲ P2 '+alarm.counts.P2+' · ● P3 '+alarm.counts.P3+
      (alarm.uncertain?' · uncertain evidence':'')+(alarm.hold?' · local hold latched':'');
    byId('header-meters').textContent=Object.entries(history.channels).map(([key,ch])=>ch.label+' '+number(f.power[key])+' '+ch.unit).join(' · ')+
      ' · Instant PUE '+number(f.pue.value)+(f.pue.reason?' ('+f.pue.reason+')':'')+' · TX-01 '+pod.transformerKVA+' kVA × power factor '+number(f.powerFactor)+' = '+number(f.transformerLimitKW)+' kW';
    byId('alarms').replaceChildren();
    for(const a of alarm.active)byId('alarms').append(alarmContext(a,f));
    if(!alarm.active.length)byId('alarms').textContent='No active alarm at this time.';
    if(alarm.unknown.length)byId('alarms').append(document.createTextNode(' Readings missing or unclear for: '+alarm.unknown.join(', ')));
    chart('power-chart',[...Object.keys(history.channels),'limit'],(r,key)=>key==='limit'?r.transformerLimitKW:r.power[key],[],'kW*',true);
    chart('temp-chart',pod.temperatures.map(x=>x.point),(r,k)=>r.temperatures[k],pod.temperatures.flatMap(x=>x.limits),'°C',false);
    byId('selected-temps').textContent=f.at+' s · '+pod.temperatures.map(t=>t.label+' '+number(f.temperatures[t.point])+' °C').join(' · ');
    inspection(f);
    const rack=element('div');rack.className='rack';
    for(const s of f.servers){
      const cell=element('div');cell.append(element('strong','Server '+s.id),element('br'),document.createTextNode(number(s.kW)+' kW'),element('br'));
      const rating=pod.profile==='XS'?14.3:11.7;
      {
        const meter=element('meter');meter.max=rating;meter.value=s.kW;meter.setAttribute('aria-label','Server '+s.id+' power, full load '+rating+' kW');cell.append(meter,element('br'));
      }
      cell.append(document.createTextNode((s.a?'■ A on':'□ A lost')+' · '+(s.b?'■ B on':'□ B lost')));rack.append(cell);
    }
    byId('servers').replaceChildren(rack);
  }
  function selectWindow(){
    pod=history.profiles.find(p=>p.profile===byId('pod').value);
    window=pod.windows.find(w=>w.span===Number(byId('duration').value));
    frames=pod.frames.filter(f=>f.at>=window.from&&f.at<=window.to);
    byId('instant').max=String(frames.length-1);
    byId('temp-legend').textContent=pod.temperatures.map(t=>t.label+' · '+t.bands).join(' / ');
    statistics();eventList();selectInstant(frames.length-1);
  }
  function onPoint(ev){
    const el=ev.currentTarget.querySelector('svg');
    // Use the rendered SVG coordinate system, including letterboxing.
    if(!el)return;
    const ctm=el.getScreenCTM();if(!ctm)return;
    const pt=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(ctm.inverse());
    const time=window.from+Math.max(0,Math.min(1,(pt.x-left)/(right-left)))*window.span;
    const nearest=frames.reduce((n,f,i)=>Math.abs(f.at-time)<Math.abs(frames[n].at-time)?i:n,0);
    if(index!==nearest)selectInstant(nearest);
  }
  async function load(){
    const response=await fetch('/api/operator-trends');
    if(!response.ok)throw Error('Replay unavailable');
    history=await response.json();
    if(history.mode!=='SIMULATED_HISTORICAL_REPLAY'||history.version!==1)throw Error('Unexpected replay format');
    const guide=history.alarmGuide??[];
    guideById=new Map(guide.map(g=>[g.id,g]));
    if(guide.length) {
      table(byId('guide-rows'),['Priority','Alarm','Operator guidance','Manual reference'],
        guide.map(g=>[mark(g.priority),g.id,g.guidance,g.manualRow]));
    } else {
      byId('alarm-guide').querySelector('summary').textContent='Guidance unavailable for this replay';
    }
    selectWindow();
    byId('load-status').textContent='Recorded test readings. kW shows electric power. kWth shows heat delivered. All values on this page come from the simulation.';
    byId('replay').hidden=false;
    const expand=byId('expand');
    if(document.fullscreenEnabled){
      expand.hidden=false;
      expand.addEventListener('click',async()=>{
        try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
        catch{byId('load-status').textContent='Full screen is unavailable in this browser session. The replay remains available below.';}
      });
      document.addEventListener('fullscreenchange',()=>{expand.textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
      document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
    }
    for(const id of ['pod','duration'])byId(id).addEventListener('change',selectWindow);
    byId('instant').addEventListener('input',ev=>selectInstant(Number(ev.target.value)));
    for(const id of ['power-chart','temp-chart'])byId(id).addEventListener('pointermove',onPoint);
  }
  load().catch(()=>{byId('replay').hidden=true;byId('load-status').textContent='Replay unavailable. Start the local fleet with node runtime/demo.js and open /operator.html at its printed address.';});
})();
