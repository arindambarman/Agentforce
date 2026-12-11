import json,glob,re,sys
g=json.load(open('data/graph.json'));ids={n['id'] for n in g['nodes']}
bad=0
def chk(fn):
    e=[];d=json.load(open(fn));t=json.dumps(d,ensure_ascii=False)
    if '—' in t:e.append('em dash')
    if re.search(r'https?://|www\.',t):e.append('url')
    for a in d['approaches']:
        for k in('id','name','group','description','watch_out'):
            if not a.get(k):e.append(f"{a.get('id')} missing {k}")
        if a.get('evidence') not in('established','strong','emerging','contested'):e.append(f"{a['id']} evidence")
        if len(a.get('examples',[]))!=3:e.append(f"{a['id']} needs 3 examples")
        if len(a.get('design_tips',[]))!=3:e.append(f"{a['id']} needs 3 tips")
        ef=a.get('effects',[])
        if not 8<=len(ef)<=15:e.append(f"{a['id']} {len(ef)} effects")
        seen=set()
        for x in ef:
            if x['node'] not in ids:e.append(f"{a['id']} bad node {x['node']}")
            if x['node'] in seen:e.append(f"{a['id']} dup {x['node']}")
            seen.add(x['node'])
            if x['strength'] not in('high','medium','low'):e.append(f"{a['id']} strength")
            if x['direction'] not in('strengthens','may_impair'):e.append(f"{a['id']} direction")
            if len(x.get('how','').split())<6:e.append(f"{a['id']} {x['node']} how short")
        th={next(n['theme'] for n in g['nodes'] if n['id']==x['node']) for x in ef if x['node'] in ids}
        if len(th)<4:e.append(f"{a['id']} only {len(th)} themes")
    return e
for fn in sorted(glob.glob('data/appr-*.json')):
    try:e=chk(fn)
    except Exception as ex:e=[f'parse {ex}']
    print(fn,'ok' if not e else 'FAIL');[print('  E',x) for x in e];bad+=bool(e)
try:
    d=json.load(open('data/trainability.json'))['nodes'];e=[]
    if set(d)!=ids:e.append(f'node set mismatch missing={ids-set(d)} extra={set(d)-ids}')
    for i,v in d.items():
        if v['level'] not in('direct','indirect','state','structural','myth','analog'):e.append(f'{i} level')
        if len(v.get('note','').split())<6:e.append(f'{i} note short')
        n=next((x for x in g['nodes'] if x['id']==i),None)
        if n and n['theme']=='I' and v['level']!='myth':e.append(f'{i} should be myth')
        if n and n['theme']=='J' and v['level']!='analog':e.append(f'{i} should be analog')
    print('data/trainability.json','ok' if not e else 'FAIL');[print('  E',x) for x in e[:12]];bad+=bool(e)
except FileNotFoundError:print('trainability missing')
sys.exit(bad)
