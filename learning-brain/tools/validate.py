import json,glob,sys,re,collections
sk=json.load(open('data/skeleton.json'));ids={n['id']:n for n in sk['nodes']}
KINDS="structure system process mechanism state strategy factor myth analog".split();EV="established strong emerging contested myth".split()
LT="part_of supports impairs requires exploits debunks analog_of precedes".split()
bad=0
def check(fn):
    th=re.search(r'part-(\w)\.json',fn).group(1);e=[];w=[]
    d=json.load(open(fn));txt=json.dumps(d,ensure_ascii=False)
    if '—' in txt:e.append('em dash')
    if re.search(r'https?://|www\.',txt):e.append('url')
    mine=[i for i,n in ids.items() if n['theme']==th]
    got=[n['id'] for n in d['nodes']]
    if sorted(got)!=sorted(mine):e.append(f'node set mismatch missing={set(mine)-set(got)} extra={set(got)-set(mine)}')
    for n in d['nodes']:
        for k in('summary','explain','for_learning','example'):
            if len(str(n.get(k,'')).split())<6:e.append(f"{n['id']} short {k}")
        if n.get('kind') not in KINDS:e.append(f"{n['id']} kind")
        if n.get('evidence') not in EV:e.append(f"{n['id']} evidence")
        if n.get('evidence') in('emerging','contested','myth') and not n.get('caveat'):e.append(f"{n['id']} needs caveat")
        if th=='I' and (n.get('kind')!='myth' or n.get('evidence')!='myth'):e.append(f"{n['id']} myth kind/evidence")
        if th!='I' and n.get('evidence')=='myth':e.append(f"{n['id']} myth outside I")
        b=n.get('bridge')
        if th=='J' and not b:e.append(f"{n['id']} needs bridge")
        if b:
            for k in('analog','mapping','limit'):
                if not b.get(k):e.append(f"{n['id']} bridge {k}")
            if not all(isinstance(x,int) and 1<=x<=30 for x in b.get('days',[])):e.append(f"{n['id']} bridge days")
        if len(n['summary'].split())>34:w.append(f"{n['id']} long summary")
    ls=d['links'];seen=set();cross=0;deg=collections.Counter()
    if not 18<=len(ls)<=34:e.append(f'{len(ls)} links')
    for l in ls:
        if l['s'] not in ids or l['t'] not in ids:e.append(f'bad id {l}');continue
        if l['s']==l['t']:e.append('self link')
        if l['type'] not in LT:e.append(f"type {l['type']}")
        k=(l['s'],l['t'],l['type'])
        if k in seen:e.append(f'dup {k}')
        seen.add(k);
        if len(l.get('why','').split())<5:e.append(f'why short {k}')
        if ids[l['s']]['theme']!=ids[l['t']]['theme']:cross+=1
        deg[l['s']]+=1;deg[l['t']]+=1
        if l['type']=='debunks' and ids[l['s']]['theme']!='I':e.append(f'debunks from non-myth {k}')
        if l['type']=='analog_of' and ids[l['t']]['theme']!='J' :e.append(f'analog_of target must be J {k}')
    if ls and cross*2<len(ls):e.append(f'cross links {cross}/{len(ls)} <50%')
    for i in mine:
        if deg[i]<2:e.append(f'{i} degree {deg[i]}')
    return e,w
for fn in sorted(glob.glob('data/part-*.json')):
    try:e,w=check(fn)
    except Exception as ex:e,w=[f'parse {ex}'],[]
    print(fn,'ok' if not e else 'FAIL',len(w),'warn');[print('  E',x) for x in e];[print('  w',x) for x in w[:4]];bad+=bool(e)
sys.exit(bad)
