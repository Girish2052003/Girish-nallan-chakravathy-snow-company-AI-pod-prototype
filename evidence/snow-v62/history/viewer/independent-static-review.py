#!/usr/bin/env python3
"""Static source/escaping audit only; does not launch a browser."""
import json, subprocess, re, sys
from pathlib import Path
from html.parser import HTMLParser
repo=Path(sys.argv[1]).resolve()
report=Path(sys.argv[2]).resolve()
js=r'''const fs=require('node:fs');
const {renderReport}=require('./runtime/snow-v6/report-viewer');
const report=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));
const attack='</td><svg onload="alert(1)"></svg><script>alert(2)</script><img src="https://invalid.example/x" onerror="alert(3)">&\\\'"';
const r=structuredClone(report);
r.checks[0].title=attack;r.requirements[0].title=attack;r.requirements[0].remaining[0]=attack;
r.scope.assumptions[0]=attack;r.sourceGaps[0]=attack;
const sensor=r.checks.find(c=>c.id==='manual-sensors').evidence.readings[0];sensor.label=attack;sensor.captureConfiguration.revision=attack;
r.checks.find(c=>c.id==='meters').evidence.rows[0].source=attack;
process.stdout.write(JSON.stringify({normal:renderReport(report),hostile:renderReport(r),attack}));'''
p=subprocess.run(['node','-e',js,str(report)],cwd=repo,capture_output=True,text=True)
assert p.returncode==0,p.stderr
value=json.loads(p.stdout)
class Audit(HTMLParser):
 def __init__(self):super().__init__();self.tags=[];self.bad=[];self.text=[];self.csp=False
 def handle_starttag(self,tag,attrs):
  self.tags.append(tag)
  if tag in {'script','iframe','object','embed','form','input','button','a','link','img','audio','video','base'}:self.bad.append(tag)
  for key,val in attrs:
   if key.lower().startswith('on') or key.lower() in {'href','src','action','srcdoc'}:self.bad.append(tag+':'+key)
  a=dict(attrs)
  if tag=='meta' and a.get('http-equiv','').lower()=='content-security-policy':
   self.csp="default-src 'none'" in a.get('content','') and "connect-src 'none'" in a.get('content','')
  if tag=='meta' and a.get('http-equiv','').lower()=='refresh':self.bad.append('meta refresh')
 def handle_data(self,data):self.text.append(data)
summary=[]
for name in ['normal','hostile']:
 audit=Audit();audit.feed(value[name]);assert not audit.bad,audit.bad;assert audit.csp
 assert not re.search(r'url\((?!#)',value[name],re.I)
 assert 'Static rendering, schema and escaping checks do not establish browser layout' in value[name]
 assert 'Window-end value — historical, not live' in value[name]
 summary.append({'case':name,'htmlBytes':len(value[name].encode()),'parsedElements':len(audit.tags),'tables':audit.tags.count('table'),'svgElements':audit.tags.count('svg'),'scriptsFormsNetworkAssets':0,'explicitNoBrowserAcceptance':True})
 if name=='hostile':assert value['attack'] in ''.join(audit.text)
print(json.dumps({'command':sys.argv,'results':summary,'attackFields':8,'actualBrowserExecuted':False,'scope':'STATIC_PARSE_AND_ESCAPING_ONLY'},indent=2))
