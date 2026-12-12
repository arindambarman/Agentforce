import json,glob,re,sys
sk=json.load(open('data/skeleton.json'));ids={n['id']:n for n in sk['nodes']}
nodes={};links=[]
for fn in sorted(glob.glob('data/part-*.json')):
    d=json.load(open(fn))
    for n in d['nodes']:
        b=dict(ids[n['id']]);b.update(n);nodes[n['id']]=b
    links+=d['links']
miss=[i for i in ids if i not in nodes]
if miss: print('MISSING nodes (parts not ready):',len(miss))
seen=set();out=[]
for l in links:
    k=(l['s'],l['t'],l['type'])
    if k in seen or l['s'] not in nodes or l['t'] not in nodes: continue
    seen.add(k);out.append(l)
deg={i:0 for i in nodes}
for l in out: deg[l['s']]+=1;deg[l['t']]+=1
for i,n in nodes.items(): n['deg']=deg[i]
js=json.load(open('data/journeys.json'))
for j in js:
    for s in j['steps']:
        if s['id'] not in ids: print('BAD journey step',j['id'],s['id'])
import subprocess
days=json.loads(subprocess.check_output(['node','-e',"global.window={};require('../agentic-course/data.js');console.log(JSON.stringify(window.COURSE.days.map(d=>d.t)))"]))
g={'themes':[{'id':k,'name':v} for k,v in sk['themes'].items()],'nodes':list(nodes.values()),'links':out,'journeys':js,'days':days[:30]}
ap=[]
for fn in sorted(glob.glob('data/appr-*.json')): ap+=json.load(open(fn))['approaches']
g['approaches']=ap
import os
if os.path.exists('data/xmap.json'): g['xmap']=json.load(open('data/xmap.json'))['pairs']
if os.path.exists('data/dayappr.json'): g['dayappr']=json.load(open('data/dayappr.json'))['days']
g['trainability']=json.load(open('data/trainability.json'))['nodes']
json.dump(g,open('data/graph.json','w'),separators=(',',':'))
print(len(ap),'approaches');print(len(nodes),'nodes',len(out),'links',len(days),'day titles')
