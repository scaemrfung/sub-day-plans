const fs=require("fs");
const SRC=process.argv[2]||"/tmp/src"; // folder holding clones of pe-playbook, grade5health, Grade-1-Music
const PE=require(SRC+"/pe-playbook/data.js");
const SYP=require(SRC+"/pe-playbook/school-year.js");
// health
const hs=fs.readFileSync(SRC+"/grade5health/assets/"+fs.readdirSync(SRC+"/grade5health/assets").find(f=>/^data-.*\.js$/.test(f)),"utf8");
const health={};
const re=/\{week:(\d+),unitId:`([a-z-]+)`,title:`([^`]+)`,focus:`([^`]+)`/g; let m;
while((m=re.exec(hs))) health[m[1]]=[m[3],m[4]];
// music
const cur=fs.readFileSync(fs.readdirSync(SRC+"/Grade-1-Music/assets").filter(f=>f.startsWith("curriculum-")).map(f=>SRC+"/Grade-1-Music/assets/"+f)[0],"utf8");
const music={};
const re2=/\{n:(\d+),unit:`([a-z-]+)`,[^{}]*?title:`([^`]+)`,focus:`([^`]+)`/g;
while((m=re2.exec(cur))) music[m[1]]={t:m[3]};
const re3=/\{"n":(\d+),"unit":"([a-z0-9-]+)","short":"(?:[^"\\]|\\.)*","title":"((?:[^"\\]|\\.)*)"/g;
while((m=re3.exec(cur))) music[m[1]]={t:JSON.parse('"'+m[3]+'"')};
const tc=fs.readFileSync(SRC+"/Grade-1-Music/assets/"+fs.readdirSync(SRC+"/Grade-1-Music/assets").find(f=>f.startsWith("three-classes-")&&f.endsWith(".js")),"utf8");
let i=tc.indexOf("var P=")+6, d=0, j=i;
for(;j<tc.length;j++){ if(tc[j]=="{")d++; else if(tc[j]=="}"){d--; if(!d)break;} }
const P=JSON.parse(tc.slice(i,j+1));
for(const n in P){ if(!music[n]) continue; music[n].c=P[n].map(c=>({b:c.b,i:c.i.map(x=>[x[0],x[1]])})); }
// pe
const pe={};
for(const mo of PE.months){ pe[mo.name]={w:{}}; for(const L of mo.lessons){ (pe[mo.name].w[L.w]=pe[mo.name].w[L.w]||{})[L.c]=[L.title,L.focus,L.wu,L.skill,L.game,L.cd,L.g12||"",L.g34||"",L.g56||""].map(s=>SYP.fill(String(s||"")).replace(/<[^>]+>/g,"")); } }
// kindergarten PE (pe-playbook/kindergarten-data.js): one lesson a week, in order of the PE school weeks
const kpe=[];
if(fs.existsSync(SRC+"/pe-playbook/kindergarten-data.js")){ const w={}; new Function("window",fs.readFileSync(SRC+"/pe-playbook/kindergarten-data.js","utf8"))(w);
  const plain=(s)=>String(s||"").replace(/\[\[([^\]]+)\]\]/g,"$1").replace(/<[^>]+>/g,"");
  for(const l of w.K_PE.lessons) kpe.push([l.t,l.eq,l.wu,l.skill,l.game,l.cd,l.cues,l.safe||"",l.m].map(plain)); }
// weekly PE plans (pe-playbook/weekly-plans-data.js and weekly-plans.html): no-PE weeks
// (concert practice) and day-by-day titles, so auto-fill can follow the weekly plans
// even when the PE school-year calendar has not been updated yet.
function strip(s){
  return String(s||"").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
}
function findLesson(title){
  const want=strip(title).toLowerCase().replace(/[’‘]/g,"'");
  if(!want) return null;
  for(const mo of PE.months){
    for(const L of mo.lessons){
      const t=SYP.fill(String(L.title||"")).replace(/<[^>]+>/g,"").toLowerCase().replace(/[’‘]/g,"'");
      // Prefix match only when the heading continues with a subtitle separator
      // (" — …", " · …"): "Hoop Pass and Chicken Checkers" is its own weekly-plan day,
      // not the month-page lesson "Hoop Pass".
      const rest=t && want.indexOf(t)===0 ? want.slice(t.length) : null;
      if(t && (t===want || (rest && /^\s*(—|–|-|·|:|\()/.test(rest)))) return {month:mo.name,w:L.w,c:L.c,title:L.title};
    }
  }
  return null;
}
function parseDays(html, week){
  const block=(html.match(new RegExp('<details class="wk-plan" id="week-'+week+'"[\\s\\S]*?</details>'))||[])[0];
  if(!block) return {};
  const days={}, MON={Jan:0,Feb:1,Mar:2,Apr:3,May:4,Jun:5,June:5,Jul:6,July:6,Aug:7,Sep:8,Sept:8,Oct:9,Nov:10,Dec:11};
  const year=+week.slice(0,4);
  const parts=block.split(/(?=<h3>Day )/).slice(1);
  for(const part of parts){
    const hm=part.match(/<h3>Day \d+ · ([A-Za-z]{3}) ([A-Za-z]+) (\d+) · (.*?)<\/h3>/);
    if(!hm) continue;
    const mon=MON[hm[2]]; if(mon==null) continue;
    let y=year;
    const wkMon=+week.slice(5,7)-1;
    if(wkMon===11 && mon===0) y=year+1;
    if(wkMon===0 && mon===11) y=year-1;
    const iso=y+"-"+String(mon+1).padStart(2,"0")+"-"+String(+hm[3]).padStart(2,"0");
    const heading=strip(hm[4]);
    const day={title:heading};
    const href=(part.match(/href="(month-[a-z]+\.html#[^"]+)"/)||[])[1];
    if(href) day.href=href;
    const titleKey=(heading.match(/^(.+?)(?:\s*\((?:W\d+|early)[^)]*\))?$/)||[,heading])[1].trim();
    const found=findLesson(titleKey);
    if(found){ day.month=found.month; day.w=found.w; day.c=found.c; }
    else {
      day.special=true;
      // Days with a warm-up card before the game: describe the card named in the day's
      // heading (else the first Game card), not the warm-up that happens to come first.
      const arts=part.match(/<article class="wk-game"[\s\S]*?<\/article>/g)||[];
      let src=part;
      if(arts.length>1){
        const info=arts.map(a=>{const hd=a.match(/<h4>([\s\S]*?)<\/h4>\s*<span class="wk-slot">([^<]*)<\/span>/);return {a,name:hd?strip(hd[1]).toLowerCase():"",slot:hd?hd[2]:""};});
        const hl=heading.toLowerCase();
        const pick=info.find(x=>x.name && hl.indexOf(x.name)===0 && /^Game/.test(x.slot)) || info.find(x=>x.name && hl.indexOf(x.name)>=0 && /^Game/.test(x.slot)) || info.find(x=>/^Game/.test(x.slot));
        if(pick) src=pick.a;
      }
      const purpose=strip((src.match(/<p class="wk-purpose">([\s\S]*?)<\/p>/)||[])[1]||"");
      const equip=strip((src.match(/<p class="wk-line"><strong>Equipment:<\/strong>\s*([\s\S]*?)<\/p>/)||[])[1]||"");
      const bands=strip((src.match(/<ul class="wk-bands">([\s\S]*?)<\/ul>/)||[])[1]||"");
      const game=(src!==part ? (src.match(/href="((?:new-games|games|dodgeball)\.html#[^"]+)"/)||[])[1] : null) || (part.match(/<span class="wk-slot">Game<\/span><\/div>\s*<p[\s\S]*?<\/p>[\s\S]*?href="((?:new-games|games)\.html#[^"]+)"/)||part.match(/href="((?:new-games|games)\.html#[^"]+)"/)||[])[1];
      if(purpose) day.purpose=purpose;
      if(equip) day.equipment=equip;
      if(bands) day.bands=bands;
      if(game) day.gameUrl=game;
      if(/early dismissal|25-minute|25 min/i.test(part) || /early dismissal|25-minute|25 min/i.test(heading)) day.earlyDismissal=true;
    }
    days[iso]=day;
  }
  return days;
}
const weeklyPlans={};
if(fs.existsSync(SRC+"/pe-playbook/weekly-plans-data.js")){
  const w={}; new Function("window",fs.readFileSync(SRC+"/pe-playbook/weekly-plans-data.js","utf8"))(w);
  const html=fs.existsSync(SRC+"/pe-playbook/weekly-plans.html")?fs.readFileSync(SRC+"/pe-playbook/weekly-plans.html","utf8"):"";
  for(const p of (w.WEEKLY_PLANS||[])){
    const rec={title:p.title||"",theme:p.theme||"",note:p.note||"",file:p.file||"",noPe:!p.file && /no PE/i.test(p.note||"")};
    const days=parseDays(html, p.week);
    if(Object.keys(days).length) rec.days=days;
    // Keep only weeks the weekly plans moved away from the PE school-year calendar
    // (a no-PE week, or a week teaching another lesson set), so every other week
    // keeps auto-filling from the calendar exactly as before.
    let differs=rec.noPe, specialDays=0, lessonDays=0;
    for(const iso in (rec.days||{})){
      const dd=rec.days[iso], pw=SYP.peWeek(iso);
      // Weekly-plan game days with no month-page lesson link at all.
      if(dd.special){ if(!dd.href) specialDays++; continue; }
      lessonDays++;
      if(!pw||!pw.month||!pw.days||pw.days.indexOf(iso)<0) continue;
      if(dd.month!==pw.planMonth||dd.w!==pw.planW) differs=true;
    }
    // Every day is its own weekly-plan game day (no month-page lesson at all): the week
    // teaches its own set, e.g. Big-Group Games Week 15 on Dec 14–18.
    if(specialDays && !lessonDays) differs=true;
    if(differs) weeklyPlans[p.week]=rec;
  }
}
// Grade 4 Tech (optional): titles, windows and sub notes from Grade4-Tech/content/lessons.py
const {execFileSync}=require("child_process");
let g4tech={};
const g4dir=SRC+"/Grade4-Tech";
if(fs.existsSync(g4dir+"/content/lessons.py")){
  const py='import json,sys\nsys.path.insert(0,sys.argv[1])\nfrom content.lessons import LESSONS\nout={}\nfor L in LESSONS:\n    mats=L.get("materials") or []\n    if isinstance(mats,list): mats=" ".join(mats)\n    out[str(L["n"])]={"n":L["n"],"slug":L["slug"],"kind":L["kind"],"window":L["window"],"title":L["title"],"question":L.get("question") or "","summary":L.get("summary") or "","sub":L.get("sub") or "","materials":mats,"sourceTitle":L.get("source_title") or "","sourceUrl":L.get("source_url") or ""}\nprint(json.dumps(out))\n';
  g4tech=JSON.parse(execFileSync("python3",["-c",py,g4dir],{encoding:"utf8"}));
}else if(fs.existsSync("lesson-catalog.js")){
  const prev={}; new Function("window",fs.readFileSync("lesson-catalog.js","utf8"))(prev);
  if(prev.LESSON_CATALOG&&prev.LESSON_CATALOG.g4tech) g4tech=prev.LESSON_CATALOG.g4tech;
}
// Kindergarten Social Studies (optional): titles, focus, materials and sub notes
let kss={};
const kssdir=SRC+"/kindergarten-social-studies";
if(fs.existsSync(kssdir+"/index.html")&&fs.existsSync("tools/extract-kss.py")){
  kss=JSON.parse(execFileSync("python3",["tools/extract-kss.py",kssdir],{encoding:"utf8"}));
}else if(fs.existsSync("lesson-catalog.js")){
  const prev2={}; new Function("window",fs.readFileSync("lesson-catalog.js","utf8"))(prev2);
  if(prev2.LESSON_CATALOG&&prev2.LESSON_CATALOG.kss) kss=prev2.LESSON_CATALOG.kss;
}
const out={generated:new Date().toISOString().slice(0,10),health,music,pe,kpe,g4tech,kss,weeklyPlans};
console.log("kpe",kpe.length,Object.keys(health).length,Object.keys(music).length,Object.values(music).filter(x=>x.c).length,"g4tech",Object.keys(g4tech).length,"kss",Object.keys(kss).length,"weeklyPlans",Object.keys(weeklyPlans).length);
const js="/* Lesson titles for auto-fill, copied from the lesson sites (Grade 5 Health, Grade 1 Music, PE Playbook, Grade 4 Tech, Kindergarten Social Studies).\n   Regenerate after big lesson changes (see README). */\nwindow.LESSON_CATALOG = "+JSON.stringify(out)+";\n";
fs.writeFileSync("lesson-catalog.js",js);
console.log(js.length);
