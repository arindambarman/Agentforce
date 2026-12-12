import json,glob,sys
nodes=[]
for f in sorted(glob.glob('data/stage_*.json')): nodes+=json.load(open(f))
ids={n['id'] for n in nodes}
exp={'s1_root'}|{f's{s}_{l}' for s in range(2,26) for l in range(4)}
miss=exp-ids; extra=ids-exp
print(len(nodes),'nodes; missing',sorted(miss),'extra',sorted(extra))
for n in nodes:
    for k in ['title','entryLabel','teaser','discussion','insight','ponder']:
        assert n.get(k),(n['id'],k)
    if n['stage']==25: assert n['blueprint']['bullets'],n['id']
if miss: sys.exit(1)
html=open('template.html').read().replace('/*DATA*/[]',json.dumps(nodes,ensure_ascii=False))
open('index.html','w').write(html); print('built index.html',len(html))
