import json,glob,os,sys
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..')
G={n['id']:n for n in json.load(open(R+'/learning-brain/data/graph.json'))['nodes']}
T={n['id'] for n in json.load(open(R+'/agentic-course/study/topics.json'))['nodes']}
TID="predict-first see-one-build-one-teach-one flight-sim-scenarios after-action-review pre-mortem failure-case-clinic shu-ha-ri slow-loop-drill trace-puzzles periodized-load immersion-hour red-team-hypotheses pre-flight-checklist confidence-ledger sleep-bookends teach-back-pairs echo-schedule interleaved-blend boss-incident mirror-practice".split()
RNG={'cold_open':(8,12),'prime':(10,15),'encode':(30,45),'forge':(60,110),'debrief':(20,30),'echo':(10,20)}
bad=0
def chk(t,where,e):
    if isinstance(t,str):
        if '—' in t or 'http' in t: e.append(where+' em dash/url')
    elif isinstance(t,dict):
        for k,v in t.items(): chk(v,where+'.'+k,e)
    elif isinstance(t,list):
        for i,v in enumerate(t): chk(v,where+'[%d]'%i,e)
seen=set();D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data')
for fn in sorted(glob.glob(D+'/days-*.json')):
    for d in json.load(open(fn))['days']:
        e=[];n=d.get('day');seen.add(n)
        m=d.get('mirror',{})
        if G.get(m.get('human'),{}).get('theme','Z') not in 'ABCDEFGH': e.append('mirror.human bad')
        if m.get('agent') not in T: e.append('mirror.agent bad')
        for k in('principle','self_exercise','stops'):
            if not m.get(k): e.append('mirror.'+k)
        if not 4<=len(d.get('neuro',[]))<=6: e.append('neuro count')
        for x in d.get('neuro',[]):
            if G.get(x.get('node'),{}).get('theme','Z') in 'IJZ' or not x.get('why'): e.append('neuro bad '+str(x.get('node')))
        b=d.get('beats',{})
        for k,(lo,hi) in RNG.items():
            x=b.get(k)
            if not x: e.append('beat '+k);continue
            if not lo<=x.get('minutes',0)<=hi: e.append('minutes '+k)
            if x.get('technique') not in TID or len(x.get('activity',''))<40: e.append('beat bad '+k)
        l=d.get('lab',{})
        if not(l.get('title') and l.get('deliverable') and 3<=len(l.get('steps',[]))<=5 and l.get('fading') in('full example','half example','constraints only','own design')): e.append('lab')
        if len(d.get('echo_cards',[]))!=4: e.append('echo_cards')
        for k in('calibration','teachback','recovery'):
            if not d.get(k): e.append(k)
        if not 4<=len(d.get('techniques',[]))<=7 or any(t not in TID for t in d.get('techniques',[])): e.append('techniques')
        if d.get('boss') and not d.get('incident'): e.append('boss needs incident')
        if d.get('stage') not in('shu','shu-ha','ha','ha-ri','ri') or not 1<=d.get('load',0)<=5: e.append('stage/load')
        chk(d,'day%s'%n,e)
        if e: bad+=1;print(os.path.basename(fn),'day',n,e)
    print(os.path.basename(fn),'checked')
miss=[i for i in range(1,31) if i not in seen]
if seen and miss: print('missing days',miss)
tf=D+'/techniques.json'
if os.path.exists(tf):
    ts=json.load(open(tf))['techniques'];e=[]
    if sorted(t['id'] for t in ts)!=sorted(TID): e.append('technique ids mismatch')
    for t in ts:
        for k in('name','origin_field','origin_practice','in_course','evidence','caveat'):
            if not t.get(k): e.append(t['id']+' '+k)
        if any(x not in G for x in t.get('neuro',[])): e.append(t['id']+' neuro id')
        if not 3<=len(t.get('steps',[]))<=4: e.append(t['id']+' steps')
    chk(ts,'tech',e)
    print('techniques',e or 'ok');bad+=bool(e)
sys.exit(1 if bad else 0)
