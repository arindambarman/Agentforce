import re,json,glob,os,html
import markdown
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..');R=B+'/..'
PARTS=[('I','Foundations',1,4),('II','Interfaces and knowledge',5,8),('III','Architectures',9,11),('IV','Quality, safety and operation',12,18),('V','Applications',19,24),('VI','Practice',25,27)]
def part_of(n):
    for p in PARTS:
        if p[2]<=n<=p[3]: return p
md=markdown.Markdown(extensions=['tables','fenced_code','sane_lists'])
def render(src):
    md.reset();h=md.convert(src)
    h=re.sub(r'<pre><code class="language-mermaid">(.*?)</code></pre>',lambda m:'<pre class="mermaid">'+m.group(1)+'</pre>',h,flags=re.S)
    h=re.sub(r'<li>\[ \] ','<li class="ck"><label><input type="checkbox" data-ck> ',h)
    h=re.sub(r'(<li class="ck"><label>.*?)</li>',lambda m:m.group(1)+'</label></li>',h,flags=re.S)
    return h
def echo_fix(h):
    i=h.find('<h2>Echo questions</h2>')
    if i<0: return h
    head,tail=h[:i],h[i:]
    tail=re.sub(r'<li><strong>(.*?)</strong>\s*(.*?)</li>',r'<li><details><summary>\1</summary><p>\2</p></details></li>',tail,flags=re.S)
    return head+tail
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def load_json(n):
    p=B+'/data/'+n
    return json.load(open(p)) if os.path.exists(p) else None
def load_cards():
    d={}
    for f in sorted(glob.glob(B+'/data/cards-*.json')): d.update(json.load(open(f)))
    return d
def load_labs():
    d={}
    for f in sorted(glob.glob(B+'/data/labs-*.json')):
        for l in json.load(open(f)): d[str(l['ch'])]=l
    return d
chapters=[];gloss={};checks=[];fails=[];echos=[]
files=sorted(glob.glob(B+'/chapters/*.md'))
for fn in files:
    b=os.path.basename(fn);src=open(fn).read()
    m=re.match(r'ch(\d\d)-',b);title=re.match(r'# (.+)',src).group(1).strip()
    if m: n=int(m.group(1));cid='ch-%02d'%n;pt=part_of(n);part=pt[0]+' '+pt[1];num=n
    elif b.startswith('00-'): cid='preface';part='Front matter';num=0
    elif re.match(r'[c-k]-',b): L=b[0];cid='app-'+L;part='Appendices';num=101+ord(L)-ord('c')
    else: continue
    # chapter outline
    heads=[(slug(x),x) for x in re.findall(r'^## (.+)$',src,flags=re.M)]
    body=src.split('\n',1)[1]
    h=render(body)
    for s,x in heads: h=h.replace('<h2>%s</h2>'%html.escape(x,quote=False),'<h2 id="%s">%s</h2>'%(s,html.escape(x,quote=False)),1)
    h=echo_fix(h)
    text=re.sub(r'```.*?```','',body,flags=re.S);words=len(text.split())
    if m:
        kt=re.search(r'## Key terms\n(.*?)(?=\n## )',src,flags=re.S)
        if kt:
            for t,d in re.findall(r'^- \*\*([^*]+)\*\*:\s*(.+)$',kt.group(1),flags=re.M):
                k=t.strip().lower();e=gloss.setdefault(k,{'term':t.strip(),'def':d.strip(),'ch':[]})
                if n not in e['ch']: e['ch'].append(n)
        pf=re.search(r'## Pre-flight checklist\n(.*?)(?=\n## )',src,flags=re.S)
        if pf: checks.append({'n':n,'title':title.split(': ',1)[-1],'items':re.findall(r'^- \[ \] (.+)$',pf.group(1),flags=re.M)})
    if m:
        for blk in re.split(r'(?m)^### Failure: ',src)[1:]:
            nm=blk.split('\n',1)[0].strip();g=lambda k:(re.search(r'\*\*'+k+r'\.?\*\*\.?\s*(.*?)(?=\n\s*\n\*\*|\n## |\n### |\Z)',blk,flags=re.S) or [None,''])[1].strip()
            fails.append({'ch':n,'name':nm,'symptom':g('Symptom'),'cause':g('Cause'),'fix':g('Fix'),'detect':g('Detect it with')})
        ec=re.search(r'## Echo questions\n(.*?)(?=\n## |\Z)',src,flags=re.S)
        if ec:
            for q,a in re.findall(r'^\d+\. \*\*(.+?)\*\*\s*(.+)$',ec.group(1),flags=re.M): echos.append({'ch':n,'q':q.strip(),'a':a.strip()})
    plain=re.sub(r'\s+',' ',re.sub(r'[#*`|>_\-\[\]]',' ',text))
    chapters.append({'id':cid,'num':num,'part':part,'title':title,'html':h,'words':words,'heads':heads,'text':plain})
chapters.sort(key=lambda c:c['num'])
# glossary: add course concepts not covered
top=json.load(open(R+'/agentic-course/study/topics.json'))['nodes']
for n in top:
    if n['type']=='concept' and n['label'].lower() not in gloss and n.get('defs'):
        gloss[n['label'].lower()]={'term':n['label'],'def':n['defs'][0]['def'],'ch':[]}
G=sorted(gloss.values(),key=lambda x:x['term'].lower())
out={'chapters':chapters,'glossary':G,'checklists':sorted(checks,key=lambda c:c['n']),'failures':fails,'labs':load_labs(),'echo':echos,'cards':load_cards(),'wizard':load_json('wizard.json'),'assessment':load_json('assessment.json'),'parts':[{'id':p[0],'name':p[1],'from':p[2],'to':p[3]} for p in PARTS]}
os.makedirs(B+'/reader/data',exist_ok=True)
json.dump(out,open(B+'/reader/data/book.json','w'),separators=(',',':'))
print(len(out['labs']),'labs');print(len(fails),'failures',len(echos),'echo',len(out['cards']),'cards');print(len(chapters),'chapters',sum(c['words'] for c in chapters),'words',len(G),'glossary',len(checks),'checklists')
