import json,glob,os
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
C=[]
for f in sorted(glob.glob(B+'/data/c[0-9]*.json')): C+=json.load(open(f))
C.sort(key=lambda c:c['id'])
json.dump({'challenges':C},open(B+'/data/challenges.json','w'),separators=(',',':'))
print(len(C),'challenges')
