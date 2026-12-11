"""Builds solutions/index.json: which solution-map nodes use each course concept, and which maps relate to each day."""
import json,glob,collections
topics=json.load(open('study/topics.json'));cid={n['label'].lower():n['id'] for n in topics['nodes'] if n['type']=='concept'}
idx={'maps':[], 'concepts':collections.defaultdict(list),'days':collections.defaultdict(list)}
for fn in sorted(glob.glob('solutions/uc-*.json'),key=lambda f:int(f.split('-')[1].split('.')[0])):
    d=json.load(open(fn));n=int(d['id'].split('-')[1])
    idx['maps'].append({'n':n,'name':d['name'],'day':d['day']})
    days=set([d['day']])
    for nd in d['nodes']:
        for c in nd.get('concepts',[]):
            if c.lower() in cid: idx['concepts'][cid[c.lower()]].append({'n':n,'uc':d['name'],'node':nd['id'],'label':nd['label'],'type':nd['type']})
        for dd in nd.get('days',[]): days.add(dd)
    for dd in days: idx['days'][str(dd)].append({'n':n,'uc':d['name'],'primary':dd==d['day']})
json.dump(idx,open('solutions/index.json','w'),separators=(',',':'))
print(len(idx['maps']),'maps',len(idx['concepts']),'concepts linked',len(idx['days']),'days')
