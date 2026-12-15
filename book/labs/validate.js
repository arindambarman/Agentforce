const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const files=process.argv.slice(2);const BAN=/[—–]|https?:\/\/|[\u{1F300}-\u{1FAFF}]/u;const M=['quality','safety','efficiency','trust'];
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.setContent('<html><body></body></html>');await p.addScriptTag({path:path.join(__dirname,'../reader/vendor/mermaid.min.js')});await p.evaluate(()=>mermaid.initialize({startOnLoad:false,securityLevel:'loose'}));
let bad=0,n=0;const bump=(m)=>{bad++;console.log(m)};
for(const f of files){const L=JSON.parse(fs.readFileSync(f,'utf8'));for(const l of L){n++;const id='ch'+l.ch;
 for(const k of['ch','id','industry','title','org','role','setup','stakes','decisions','endings','ledger','flow','carry','chapters'])if(l[k]==null)bump(id+' missing '+k);
 if(BAN.test(JSON.stringify(l)))bump(id+' banned chars (em dash, URL or emoji)');
 const wc=(s)=>String(s||'').split(/\s+/).length;if(wc(l.setup)<90||wc(l.setup)>230)bump(id+' setup length '+wc(l.setup));
 if(!l.decisions||l.decisions.length!==3){bump(id+' needs 3 decisions');continue}
 let best=0,worst=0;
 for(const d of l.decisions){if(!d.options||d.options.length!==3){bump(id+' '+d.id+' needs 3 options');continue}
  const sums=d.options.map(o=>{for(const m of M){const v=(o.effects||{})[m];if(!Number.isInteger(v)||v<-2||v>2)bump(id+' '+d.id+' bad effect '+m)}return M.reduce((a,m)=>a+((o.effects||{})[m]||0),0)});
  const mx=Math.max(...sums),mn=Math.min(...sums);best+=mx;worst+=mn;
  d.options.forEach((o,i)=>{if(!o.label||!o.outcome||!o.why||!o.verdict)bump(id+' '+d.id+' option incomplete');if(o.verdict==='best'&&sums[i]!==mx)bump(id+' '+d.id+' best verdict is not highest sum');if(o.verdict==='poor'&&sums[i]!==mn)bump(id+' '+d.id+' poor verdict is not lowest sum');
   if(o.verdict==='best'&&!M.some(m=>o.effects[m]<0))bump(id+' '+d.id+' best option has no trade-off (needs a negative meter)');if(wc(o.outcome)<35||wc(o.outcome)>110)bump(id+' '+d.id+' outcome length '+wc(o.outcome))});
  if(d.options.filter(o=>o.verdict==='best').length!==1||d.options.filter(o=>o.verdict==='poor').length!==1)bump(id+' '+d.id+' needs exactly one best and one poor');}
 if(best<8)bump(id+' best path total '+best+' < 8');if(worst>-1)bump(id+' worst path total '+worst+' > -1');
 for(const k of['strong','mixed','poor']){const e=(l.endings||{})[k];if(!e||!e.title||!e.story||!e.lesson)bump(id+' ending '+k+' incomplete')}
 if(!l.ledger||l.ledger.length<4||l.ledger.length>6||l.ledger.some(r=>!r.metric||!r.before||!r.after||!r.note))bump(id+' ledger 4-6 complete rows');
 for(const k of['before','after']){try{await p.evaluate(async(s)=>{await mermaid.parse(s);const r=await mermaid.render('x'+Math.random().toString(36).slice(2),s);if(/Syntax error/i.test(r.svg))throw new Error('syntax')},(l.flow||{})[k]||'')}catch(e){bump(id+' flow.'+k+' mermaid fail '+String(e.message||e).slice(0,100))}}
 console.log(id,l.industry,'best',best,'worst',worst)}}
console.log(bad?'FAILURES '+bad:'all ok',n,'labs');await b.close();process.exit(bad?1:0)})();
