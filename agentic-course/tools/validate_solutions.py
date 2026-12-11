import json,sys,glob,re,collections
topics=json.load(open('study/topics.json'));concepts={n['label'] for n in topics['nodes'] if n['type']=='concept'}
TYPES="usecase objective solution input agent tool memory data guardrail human eval output metric".split()
KINDS="flow data guard feedback eval".split()
def check(fn):
    e=[];w=[]
    d=json.load(open(fn));txt=json.dumps(d,ensure_ascii=False)
    if '—' in txt:e.append('em dash')
    if re.search(r'https?://|www\.',txt):e.append('url')
    for k in('id','name','day','useCase','objective','solution','nodes','edges','paths'):
        if k not in d:e.append('missing '+k)
    if e:return e,w
    ns={n['id']:n for n in d['nodes']}
    if len(ns)!=len(d['nodes']):e.append('dup ids')
    if not 16<=len(ns)<=24:e.append(f'{len(ns)} nodes (16-24)')
    c=collections.Counter(n['type'] for n in d['nodes'])
    for t in('usecase','objective','solution'):
        if c[t]!=1:e.append(f'{t} count {c[t]}')
    for need,k in(('input',1),('agent',2),('guardrail',0),('eval',0),('output',1)):
        if c[need]<k:e.append(f'need {k} {need}')
    if c['guardrail']+c['human']<2:e.append('need 2 guardrail/human')
    if c['eval']+c['metric']<1:e.append('need eval/metric')
    if c['tool']+c['data']+c['memory']<3:e.append('need 3 tool/data/memory')
    for n in d['nodes']:
        if n['type'] not in TYPES:e.append(f"{n['id']} bad type {n['type']}")
        for k in('label','does','why','risk'):
            if not str(n.get(k,'')).strip():e.append(f"{n['id']} empty {k}")
        if len(n.get('label',''))>34:e.append(f"{n['id']} label long")
        if n['type'] not in('usecase','objective','solution'):
            if not n.get('inputs') or not n.get('outputs'):e.append(f"{n['id']} inputs/outputs")
            if not 1<=len(n.get('days',[]))<=3:e.append(f"{n['id']} days")
        if n.get('does','').strip()==n.get('why','').strip():e.append(f"{n['id']} does==why")
        for cn in n.get('concepts',[]):
            if cn not in concepts:w.append(f"{n['id']} unknown concept '{cn}'")
    for x in('uc','obj','sol'):
        if x not in ns:e.append('missing id '+x)
    es=set()
    for ed in d['edges']:
        if ed['s'] not in ns or ed['t'] not in ns:e.append(f'edge {ed}');continue
        if ed.get('kind') not in KINDS:e.append(f'edge kind {ed}')
        if not ed.get('label'):e.append(f'edge label {ed}')
        es.add((ed['s'],ed['t']))
    for k in('uc','obj'):pass
    if ('uc','obj') not in es or ('obj','sol') not in es:e.append('spine edges')
    touched={x for p in es for x in p}
    for i in ns:
        if i not in touched:e.append(f'isolated {i}')
    # DAG check ignoring feedback
    adj=collections.defaultdict(list)
    for ed in d['edges']:
        if ed.get('kind')!='feedback' and ed['s'] in ns and ed['t'] in ns:adj[ed['s']].append(ed['t'])
    st={}
    def dfs(u):
        st[u]=1
        for v in adj[u]:
            if st.get(v)==1:return True
            if v not in st and dfs(v):return True
        st[u]=2;return False
    if any(i not in st and dfs(i) for i in ns):e.append('cycle outside feedback edges')
    ps=d['paths'];kinds={p['kind'] for p in ps}
    if not 3<=len(ps)<=5:e.append(f'{len(ps)} paths')
    for k in('happy','exception','human'):
        if k not in kinds:e.append('no '+k+' path')
    onp=set()
    for p in ps:
        s=p['steps']
        if not 7<=len(s)<=14:e.append(f"path {p['id']} len {len(s)}")
        if s[:3]!=['uc','obj','sol']:e.append(f"path {p['id']} must start uc,obj,sol")
        for a,b in zip(s,s[1:]):
            if (a,b) not in es:e.append(f"path {p['id']} no edge {a}->{b}")
        onp|=set(s)
        if not p.get('story'):e.append(f"path {p['id']} story")
    for i in ns:
        if i not in onp:w.append(f'{i} on no path')
    fl=d.get('failures')
    if STRICT_FAIL or fl is not None:
        if not fl or not 4<=len(fl)<=6:e.append(f'failures count {0 if not fl else len(fl)} (4-6)')
        else:
            pids={p['id'] for p in d['paths']}
            for f in fl:
                for k in('id','name','story','at','caught_by','without','lesson'):
                    if not f.get(k):e.append(f"failure {f.get('id')} empty {k}")
                if f.get('at') not in ns:e.append(f"failure {f.get('id')} bad at")
                cb=f.get('caught_by') or []
                if not 1<=len(cb)<=3 or any(c not in ns for c in cb):e.append(f"failure {f.get('id')} bad caught_by")
                if f.get('at') in cb:e.append(f"failure {f.get('id')} at in caught_by")
                if f.get('path') is not None and f['path'] not in pids:e.append(f"failure {f.get('id')} bad path")
    return e,w
STRICT_FAIL='--strict' in sys.argv
bad=0
for fn in sorted(glob.glob('solutions/uc-*.json')):
    try:e,w=check(fn)
    except Exception as ex:e,w=[f'parse {ex}'],[]
    print(fn,'ok' if not e else 'FAIL',len(w),'warn');[print('  E',x) for x in e];[print('  w',x) for x in w[:6]]
    bad+=bool(e)
sys.exit(bad)
