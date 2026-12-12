import re,sys,glob,os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','chapters')
REQ=["Before you read","Why this matters","Design decisions and trade-offs","Failure modes","Pre-flight checklist","Worked example","The human mirror","What is settled and what is not","Key terms","Echo questions"]
only=sys.argv[1:]
bad=0
for fn in sorted(glob.glob(D+'/*.md')):
    b=os.path.basename(fn)
    if only and not any(o in b for o in only): continue
    t=open(fn).read();e=[]
    words=len(re.sub(r'```.*?```','',t,flags=re.S).split())
    if '—' in t: e.append('em dash')
    if re.search(r'https?://|www\.',t): e.append('url')
    if re.search(r'[\U0001F300-\U0001FAFF]',t): e.append('emoji')
    m=re.match(r'ch(\d\d)-',b)
    if m:
        n=int(m.group(1))
        if not re.match(r'# Chapter %d: '%n,t): e.append('title line')
        if n==27:
            if not 4500<=words<=9500: e.append('words %d'%words)
            if len(re.findall(r'^## Solution \d+',t,flags=re.M))!=8: e.append('need 8 solutions')
        else:
            lo,hi=(3500,7500) if n in(25,26) else (4000,8000)
            if not lo<=words<=hi: e.append('words %d'%words)
            hs=re.findall(r'^## (.+)$',t,flags=re.M)
            pos=[hs.index(r) if r in hs else -1 for r in REQ]
            for r,p in zip(REQ,pos):
                if p<0: e.append('missing ## '+r)
            if all(p>=0 for p in pos) and pos!=sorted(pos): e.append('heading order')
            if len(hs)-len(REQ)<4: e.append('need 4+ core sections')
            if len(re.findall(r'^- \[ \] ',t,flags=re.M))<8: e.append('checklist <8')
            if len(re.findall(r'^### Failure: ',t,flags=re.M))<5: e.append('failures <5')
            if len(re.findall(r'^\d\. \*\*',t.split('## Echo questions')[-1],flags=re.M))!=4: e.append('echo != 4')
            if len(re.findall(r'^- \*\*[^*]+\*\*:',t.split('## Key terms')[-1].split('## Echo')[0],flags=re.M))<6: e.append('key terms <6')
            if len(re.findall(r'^\*\*Takeaway\.\*\*',t,flags=re.M))<4: e.append('takeaways <4')
        if len(re.findall(r'```mermaid',t))<2: e.append('mermaid <2')
        if len(re.findall(r'^\|.*\|\s*$',t,flags=re.M))<6: e.append('tables')
        if not re.search(r'Where the analogy stops',t) and n!=27: e.append('analogy stops')
    elif b.startswith('00-'):
        if not 1200<=words<=2800: e.append('words %d'%words)
    elif b.startswith('c-'):
        if not 2000<=words<=4500: e.append('words %d'%words)
    elif b.startswith('d-'):
        if len(re.findall(r'^[-*] |^\d+\. ',t,flags=re.M))<25: e.append('entries <25')
    print(b,words,'ok' if not e else e)
    bad+=bool(e)
sys.exit(1 if bad else 0)
