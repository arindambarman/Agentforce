import json,glob,os,subprocess
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..');M=R+'/mirror-course'
G=json.load(open(R+'/learning-brain/data/graph.json'))
old=json.loads(subprocess.check_output(['node','-e',"global.window={};require('%s/agentic-course/data.js');console.log(JSON.stringify(window.COURSE.days.map(d=>({t:d.t,s:d.s,obj:d.obj,lab:d.lab,uc:d.uc}))))"%R]))
days=[]
for f in sorted(glob.glob(M+'/data/days-*.json')): days+=json.load(open(f))['days']
days.sort(key=lambda d:d['day'])
for d in days:
    o=old[d['day']-1];d['old']={'summary':o['s'],'objective':(' · '.join(o['obj']) if isinstance(o['obj'],list) else o['obj']),'lab':o['lab'],'uc':o['uc']}
tech=json.load(open(M+'/data/techniques.json'))['techniques'] if os.path.exists(M+'/data/techniques.json') else []
nodes=[{'id':n['id'],'label':n['label'],'theme':n['theme'],'summary':n['summary'],'evidence':n['evidence']} for n in G['nodes']]
engaged=set()
for d in days:
    for x in d['neuro']: engaged.add(x['node'])
    for t in d['techniques']:
        for tt in tech:
            if tt['id']==t: engaged.update(tt['neuro'])
# previous design: union of strengthened nodes of approaches tagged on old days
ap={a['id']:a for a in G['approaches']};used=set()
for v in G['dayappr'].values(): used.update(v['approaches'])
oldcov=set(e['node'] for i in used for e in ap[i]['effects'] if e['direction']!='may_impair')
weeks=[{'id':1,'name':'Shu: copy the form','days':[1,7],'stage':'shu','blurb':'Full worked examples, one clean build, and the rhythm of the six beats. The goal is a working agent loop and a stable learning routine.'},
{'id':2,'name':'Shu to Ha: vary the form','days':[8,14],'stage':'shu-ha','blurb':'Guidance is half faded and every day mixes in earlier material. Patterns and multi-agent design.'},
{'id':3,'name':'Ha: break the form','days':[15,22],'stage':'ha','blurb':'Evals, observability, safety and memory with constraints only. Red teaming and pre-mortems replace worked examples.'},
{'id':4,'name':'Ha to Ri: transfer','days':[23,28],'stage':'ha-ri','blurb':'Six domains, each mixed with an earlier one, so the skill transfers instead of staying tied to one setting.'},
{'id':5,'name':'Ri: leave the form','days':[29,30],'stage':'ri','blurb':'Own design, own spec, then a defense and a 90 day plan.'}]
tp={n['id']:n for n in json.load(open(R+'/agentic-course/study/topics.json'))['nodes']}
al={d['mirror']['agent']:(tp[d['mirror']['agent']]['label'] if tp[d['mirror']['agent']]['type']=='concept' else 'Day %d: %s'%(tp[d['mirror']['agent']]['day'],tp[d['mirror']['agent']]['label'])) for d in days}
out={'agentLabels':al,'themes':G['themes'],'nodes':nodes,'days':days,'techniques':tech,'weeks':weeks,'engaged':sorted(engaged),'oldcov':sorted(oldcov),'oldused':sorted(used)}
json.dump(out,open(M+'/data/course.json','w'),separators=(',',':'))
print(len(days),'days',len(tech),'techniques',len(engaged),'engaged nodes vs',len(oldcov),'before')
