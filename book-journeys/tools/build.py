import json,glob,os
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
J=[json.load(open(f)) for f in sorted(glob.glob(B+'/data/j[0-9]*.json'),key=lambda f:int(os.path.basename(f)[1:-5]))]
json.dump({'journeys':J},open(B+'/data/journeys.json','w'),separators=(',',':'))
print(len(J),'journeys',sum(len(j['scenes']) for j in J),'scenes')
