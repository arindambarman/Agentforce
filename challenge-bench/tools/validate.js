const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const files=process.argv.slice(2);const BAN=/[—–]|https?:\/\/|[\u{1F300}-\u{1FAFF}]/u;
const DIMS=['Control flow','Context and memory','Tools and permissions','Safety and oversight','Evaluation and operations'];const VIEW=['arch','run','fail','roll'];
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.setContent('<html><body></body></html>');await p.addScriptTag({path:path.join(__dirname,'../vendor/mermaid.min.js')});await p.evaluate(()=>mermaid.initialize({startOnLoad:false,securityLevel:'loose'}));
let bad=0,n=0;const bump=(m)=>{bad++;console.log(m)};const wc=(s)=>String(s||'').split(/\s+/).length;
for(const f of files){const L=JSON.parse(fs.readFileSync(f,'utf8'));for(const c of L){n++;const id=c.id||'?';
 for(const k of['id','title','domain','difficulty','tags','chapters','brief','think','design','solution','carry'])if(c[k]==null)bump(id+' missing '+k);
 if(BAN.test(JSON.stringify(c)))bump(id+' banned chars');
 const br=c.brief||{};for(const k of['situation','goal','systems','constraints','success','traps'])if(!br[k])bump(id+' brief.'+k);
 if(wc(br.situation)<110||wc(br.situation)>280)bump(id+' situation length '+wc(br.situation));
 if((br.constraints||[]).length<5||(br.constraints||[]).length>7)bump(id+' constraints 5-7');if((br.traps||[]).length!==3)bump(id+' traps 3');if((br.success||[]).length<3||(br.success||[]).length>5)bump(id+' success 3-5');
 if(!c.think||c.think.length<4||c.think.length>5)bump(id+' think 4-5');
 const d=c.design||[];if(d.length!==5||d.some((x,i)=>x.dim!==DIMS[i]))bump(id+' design dims must be '+DIMS.join(', '));
 d.forEach(x=>{const o=x.options||[];if(o.length<3||o.length>4)bump(id+' '+x.dim+' options 3-4');if(o.filter(y=>y.fit==='best').length!==1)bump(id+' '+x.dim+' needs exactly one best');if(!o.some(y=>y.fit==='poor'))bump(id+' '+x.dim+' needs a poor option');if(o.some(y=>!y.label||!y.why||!['best','ok','poor'].includes(y.fit)))bump(id+' '+x.dim+' option incomplete')});
 const bestFirst=d.filter(x=>(x.options||[])[0]&&x.options[0].fit==='best').length;if(bestFirst>2)bump(id+' best option first in '+bestFirst+' dims; shuffle');
 const s=c.solution||{};if(!s.summary)bump(id+' summary');const v=s.views||[];if(v.length!==4||v.some((x,i)=>x.id!==VIEW[i]))bump(id+' views must be '+VIEW.join(','));
 const types={};for(const x of v){types[x.type]=1;if(!x.notes||wc(x.notes)<30)bump(id+' '+x.id+' notes short');try{await p.evaluate(async(src)=>{await mermaid.parse(src);const r=await mermaid.render('x'+Math.random().toString(36).slice(2),src);if(/Syntax error/i.test(r.svg))throw new Error('syntax')},x.diagram||'')}catch(e){bump(id+' '+x.id+' mermaid fail '+String(e.message||e).slice(0,100))}}
 if(v[0]&&v[0].type!=='flowchart')bump(id+' arch must be flowchart');if(v[1]&&v[1].type!=='sequence')bump(id+' run must be sequence');if(v[2]&&!['state','flowchart'].includes(v[2].type))bump(id+' fail type');if(v[3]&&!['timeline','journey','quadrant'].includes(v[3].type))bump(id+' roll type');
 if((s.decisions||[]).length<5||(s.decisions||[]).length>6||(s.decisions||[]).some(x=>!x.decision||!x.choice||!x.because||!x.rejected))bump(id+' decisions 5-6 complete');
 const a=s.analysis||{};if((a.why||[]).length<3||(a.why||[]).length>4)bump(id+' why 3-4');if((a.risks||[]).length!==4||a.risks.some(x=>!x.risk||!x.signal||!x.mitigation))bump(id+' risks 4');if((a.metrics||[]).length!==5||a.metrics.some(x=>!x.metric||!x.target||!x.how))bump(id+' metrics 5');if(!a.cost||wc(a.cost)<30)bump(id+' cost');if((a.rollout||[]).length!==4||a.rollout.some(x=>!x.phase||!x.scope||!x.exit))bump(id+' rollout 4');
 if((s.twists||[]).length!==3||s.twists.some(x=>!x.change||!x.adaptation||!Number.isInteger(x.chapter)))bump(id+' twists 3');if((s.rubric||[]).length!==8)bump(id+' rubric 8');
 console.log(id,c.domain,'d'+c.difficulty,Object.keys(types).join(','))}}
console.log(bad?'FAILURES '+bad:'all ok',n,'challenges');await b.close();process.exit(bad?1:0)})();
