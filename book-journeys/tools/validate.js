// usage: NODE_PATH=$(npm root -g) node book-journeys/tools/validate.js [file...]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const root=path.join(__dirname,'..');
const files=process.argv.slice(2).length?process.argv.slice(2):fs.readdirSync(root+'/data').filter(f=>/^j\d+\.json$/.test(f)).map(f=>root+'/data/'+f);
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.setContent('<html><body><div id="x"></div></body></html>');
await p.addScriptTag({path:root+'/vendor/mermaid.min.js'});await p.evaluate(()=>mermaid.initialize({startOnLoad:false,securityLevel:'loose'}));
let bad=0,n=0;const BAN=/[—–]|https?:\/\/|[\u{1F300}-\u{1FAFF}]/u;
for(const f of files){const j=JSON.parse(fs.readFileSync(f,'utf8'));const types={};
 const need=(c,m)=>{if(!c){bad++;console.log(path.basename(f),m)}};
 need(j.id&&j.title&&j.tagline&&j.intro&&j.scenes&&j.scenes.length>=6&&j.scenes.length<=9,'journey fields or scene count 6-9');
 need(j.outro&&j.outro.summary&&j.outro.summary.length>=3,'outro summary');
 for(const s of j.scenes){n++;types[s.type]=1;const id=j.id+'/'+s.id;
  const a=s.analysis||{};need(a.headline&&a.points&&a.points.length>=3&&a.points.length<=5&&a.sowhat&&a.misread&&a.chapters&&a.chapters.length,id+' analysis incomplete');
  need(s.title&&s.caption&&s.type,id+' title/caption/type');
  if(BAN.test(JSON.stringify(s)))need(false,id+' banned characters (em dash, URL, emoji)');
  if(s.type==='table'){need(s.table&&s.table.cols&&s.table.rows&&s.table.rows.every(r=>r.length===s.table.cols.length),id+' table shape');continue}
  need(typeof s.diagram==='string'&&s.diagram.length>20,id+' diagram missing');
  try{await p.evaluate(async(src)=>{await mermaid.parse(src);const r=await mermaid.render('t'+Math.random().toString(36).slice(2),src);if(!/<svg/.test(r.svg)||/Syntax error/i.test(r.svg))throw new Error('bad render')},s.diagram)}catch(e){bad++;console.log(id,'MERMAID FAIL',String(e.message||e).slice(0,160))}}
 need(Object.keys(types).length>=4,'use at least 4 different diagram types per journey; got '+Object.keys(types).join(','));
 console.log(path.basename(f),j.scenes.length,'scenes types:',Object.keys(types).join(','));}
console.log(bad?('FAILURES: '+bad):'all ok',n,'scenes');await b.close();process.exit(bad?1:0)})();
