import json,glob,re,sys,os
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
top={n['id'] for n in json.load(open(root+'/agentic-course/study/topics.json'))['nodes']}
G={n['id']:n for n in json.load(open(root+'/learning-brain/data/graph.json'))['nodes']}
bad=0;seen=set();ids=set();tot=0
for fn in sorted(glob.glob(os.path.dirname(os.path.abspath(__file__))+'/pairs-*.json')):
    d=json.load(open(fn));w=0
    for p in d['pairs']:
        tot+=1;e=[]
        for k in ('id','agent','human','type','mapping','design_takeaway','breaks','strength'):
            if not p.get(k): e.append('missing '+k)
        if p.get('agent') not in top: e.append('bad agent id')
        h=G.get(p.get('human'))
        if not h: e.append('bad human id')
        elif h['theme'] in 'IJ': e.append('human node theme I/J not allowed')
        if p.get('type') not in ('analog','design_lever','contrast'): e.append('bad type')
        if p.get('strength') not in ('close','loose'): e.append('bad strength')
        if not str(p.get('id','')).startswith('p-') or p.get('id') in ids: e.append('bad or duplicate id')
        ids.add(p.get('id'))
        k=(p.get('agent'),p.get('human'))
        if k in seen: e.append('duplicate pair')
        seen.add(k)
        for f in ('mapping','design_takeaway','breaks'):
            t=p.get(f,'')
            if len(t)>220: e.append(f+' too long')
            if '—' in t or 'http' in t: e.append(f+' has em dash or url')
        if e: bad+=1;w+=1;print(fn.split('/')[-1],p.get('id'),e)
    n=len(d['pairs'])
    if not 18<=n<=22: print(fn,'pair count',n);bad+=1
    print(os.path.basename(fn),'ok' if not w else 'problems',n)
print('total',tot);sys.exit(1 if bad else 0)
