"""Merge shared pairs and day tags into data files read by both apps."""
import json,glob,os
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
top={n['id']:n for n in json.load(open(R+'/agentic-course/study/topics.json'))['nodes']}
G=json.load(open(R+'/learning-brain/data/graph.json'))
hn={n['id']:n for n in G['nodes']}
days=G['days']
pairs=[]
for fn in sorted(glob.glob(R+'/shared/pairs-*.json')): pairs+=json.load(open(fn))['pairs']
for p in pairs:
    a=top[p['agent']];h=hn[p['human']]
    p['agent_label']=a['label'] if a['type']=='concept' else 'Day %d: %s'%(a['day'],a['label'])
    p['agent_day']=a['day'];p['agent_day_title']=days[a['day']-1] if a.get('day') else ''
    p['human_label']=h['label'];p['human_theme']=h['theme']
ap={a['id']:a for g in sorted(glob.glob(R+'/learning-brain/data/appr-*.json')) for a in json.load(open(g))['approaches']}
dd=json.load(open(R+'/shared/day-approaches.json'))['days'] if os.path.exists(R+'/shared/day-approaches.json') else {}
slim={}
for k,v in dd.items():
    slim[k]={'approaches':v['approaches'],'evidence':v.get('evidence',''),'suggest':v.get('suggest',[]),'suggest_why':v.get('suggest_why','')}
# app 1 gets approach text too
appinfo={i:{'name':a['name'],'description':a['description'],'tips':a['design_tips'],'examples':a['examples']} for i,a in ap.items()}
json.dump({'pairs':pairs},open(R+'/learning-brain/data/xmap.json','w'),separators=(',',':'))
json.dump({'pairs':pairs,'days':slim,'approaches':appinfo},open(R+'/agentic-course/study/xmap.json','w'),separators=(',',':'))
json.dump({'days':slim},open(R+'/learning-brain/data/dayappr.json','w'),separators=(',',':'))
print(len(pairs),'pairs',len(slim),'days')
