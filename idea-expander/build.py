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
learn={}
for f in sorted(glob.glob('data/learn_*.json')): learn.update(json.load(open(f)))
for i in ids:
    if learn and i in learn:
        L=learn[i]; assert len(L['quiz']['options'])==4 and L['quiz']['answer'] in range(4) and len(L['terms'])==2 and L['exercise'],i
if learn: print('learn entries',len(learn),'missing',sorted(ids-set(learn)))
html=open('template.html').read().replace('/*DATA*/[]',json.dumps(nodes,ensure_ascii=False)).replace('/*LEARN*/{}',json.dumps(learn,ensure_ascii=False))
open('index.html','w').write(html); print('built index.html',len(html))
