"use strict";
const {test}=require("node:test"),a=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const M=require("../src/model.js"),orchard=require("../src/orchard.js");
const sample=()=>fs.readFileSync(path.join(__dirname,"../examples/orchard.gridglyph.json"),"utf8").replace(/\r\n/g,"\n");
const invalid=(fn,code)=>a.throws(fn,e=>e.code===code);
test("the starter typeface is a reproducible, editable 121 character project",()=>{
  const p=orchard();a.equal(p.glyphs.length,121);
  a.equal(M.encode(p),sample());a.deepEqual(M.decode(sample()),p);
  for(let i=33;i<=126;i++)a.ok(p.glyphs.find(g=>g.cp===i));
  a.ok(p.glyphs.every(g=>M.bounds(g.rows)));a.ok(p.glyphs.find(g=>g.cp>0xffff));
});
test("every template call has independent storage",()=>{
  const p=orchard();p.glyphs[2].rows[0]=54321;p.glyphs.length=3;
  a.equal(M.encode(orchard()),sample());
});
test("code-point entry recognizes BMP, supplementary, private use and hex notation",()=>{
  for(const [s,n] of [["A",65],["水",0x6c34],["🌱",0x1f331],["u+00ae",174],["U+E000",0xe000],["U+10FFFD",0x10fffd]]){
    a.equal(M.code(s),n);a.equal(M.code(M.label(n)),n);
  }
});
test("space, invisible controls, noncharacters and sequences cannot be added",()=>{
  for(const s of [" ","","a b","ab","e\u0301","\u0000","U+007F","U+FDD0","U+FFFF","U+10FFFE","U+00a0","U+110000","U+D800","U+200D","👩‍🎨","U++1234",null])a.equal(M.code(s),null);
});
test("specimen missing codes preserve first-use order without duplicates or controls",()=>{
  const p=M.create();
  a.deepEqual(M.missingCodes(p,"龘A龘 \n齉\t🪷🪷\u200d\ufe0f"),["龘","齉","🪷"].map(ch=>ch.codePointAt(0)));
  a.deepEqual(M.missingCodes(p,"A\u0000\u00a0\ud800\uffff"),[]);
});
test("batch creation leaves existing strokes alone and allocates independent blanks",()=>{
  const p=orchard(),before=M.encode(p),batch=M.blankGlyphs(p,"龘龘齉 A");
  a.equal(batch.length,2);a.equal(M.encode(p),before);
  batch[0].rows[0]=7;a.equal(batch[1].rows[0],0);
  p.glyphs.push(...batch);a.deepEqual(M.blankGlyphs(p,"龘齉"),[]);
  a.equal(M.decode(M.encode(p)).glyphs.length,123);
});
test("batch capacity is all or nothing at the 512 glyph limit",()=>{
  const p=M.create();
  p.glyphs=Array.from({length:511},(_,i)=>({cp:0xe000+i,rows:M.blank()}));
  const before=M.encode(p);
  invalid(()=>M.blankGlyphs(p,"甲乙"),"count");a.equal(M.encode(p),before);
  p.glyphs.push(...M.blankGlyphs(p,"甲甲"));a.equal(p.glyphs.length,512);
  a.deepEqual(M.blankGlyphs(p,"甲"),[]);
});
test("one undo restores the entire specimen batch and the prior selection",()=>{
  const p=M.create(),h=new M.History();h.push(p,65);
  p.glyphs.push(...M.blankGlyphs(p,"甲乙"));const old=h.step(p,"甲".codePointAt(0));
  a.deepEqual(old,{project:M.create(),cp:65});
  a.equal(h.step(old.project,old.cp,true).project.glyphs.length,3);
});
test("family labels allow Chinese and numbers",()=>{
  for(const name of ["Orchard Pixel","字体 16","One-2.3_test","A","星"])a.equal(M.family(name),name);
});
test("family labels reject ambiguous boundaries and separators",()=>{
  for(const bad of [""," X","X  X","X/1","-Test","e\n","Hello.","a".repeat(49),null])invalid(()=>M.family(bad),"family");
});
test("canonical JSON sorts without reordering the user's input",()=>{
  const p=orchard();p.glyphs.reverse();const n=p.glyphs[0].cp;
  a.equal(M.encode(p),sample());a.equal(p.glyphs[0].cp,n);a.equal(M.encode(M.decode("\uFEFF"+sample())),sample());
});
test("on-disk row hex is little-x: the low bit is on the left",()=>{
  const p=M.create();M.plot(p.glyphs[0].rows,0,0,true);M.plot(p.glyphs[0].rows,15,1,true);
  a.ok(JSON.parse(M.encode(p)).glyphs[0].bits.startsWith("00018000"));
  a.deepEqual(M.decode(M.encode(p)),p);
});
test("reject invalid project syntax, version, oversize string and malformed masks",()=>{
  for(const data of ["{","null","{}",'{"format":"Gridglyph/2"}'," ".repeat(524289)])invalid(()=>M.decode(data),"format");
  for(const bits of ["0","z".repeat(64),"a".repeat(65),null,false]){
    const p=JSON.parse(sample());p.glyphs[2].bits=bits;invalid(()=>M.decode(JSON.stringify(p)),"pixels");
  }
});
test("limits on character count, uniqueness and dimensions",()=>{
  const p=M.create();p.glyphs=[];invalid(()=>M.validate(p),"count");
  p.glyphs=Array(513).fill({cp:65,rows:M.blank()});invalid(()=>M.validate(p),"count");
  p.glyphs.length=2;invalid(()=>M.validate(p),"duplicate");p.glyphs.length=1;
  p.glyphs[0].rows[4]=0x10000;invalid(()=>M.validate(p),"pixels");
  p.glyphs[0].rows=new Array(16);invalid(()=>M.validate(p),"pixels");
  p.glyphs[0].rows=M.blank();p.glyphs[0].cp=32;invalid(()=>M.validate(p),"code");
});
test("only integral supported metrics are accepted",()=>{
  for(const [k,v] of [["baseline",3],["baseline",17],["gap",1.5],["gap",-1],["space",0],["space",25],["mono","false"]]){
    const p=M.create();p[k]=v;invalid(()=>M.validate(p),"metrics");
  }
});
test("early project normalization ignores unknown fields",()=>{
  const p=JSON.parse(sample());p.unsupported=true;p.glyphs[0].title="other";
  a.equal(M.encode(M.decode(JSON.stringify(p))),sample());
});
test("a single stroke changes no caller-owned data",()=>{
  const rows=M.blank(),c=M.stroke(rows,[0,0],[15,15],"draw");a.deepEqual(rows,M.blank());
  a.deepEqual(c,Array.from({length:16},(_,i)=>1<<i));a.deepEqual(M.stroke(c,[0,0],[15,15],"erase"),rows);
});
test("line segments are continuous in all octants and include both endpoints",()=>{
  for(let x=0;x<16;x++)for(let y=0;y<16;y++){
    const c=M.stroke(M.blank(),[8,8],[x,y],"line");
    a.ok(M.at(c,x,y)&&M.at(c,8,8));
    a.equal(M.bounds(c).pixels,1+Math.max(Math.abs(x-8),Math.abs(y-8)));
  }
});
test("box tool draws outlines, including one-row and one-point cases",()=>{
  const b=M.stroke(M.blank(),[13,11],[3,4],"rect");
  a.deepEqual(M.bounds(b),{left:3,top:4,right:14,bottom:12,width:11,height:8,pixels:34});
  a.ok(!M.at(b,7,7));a.equal(M.bounds(M.stroke(M.blank(),[4,5],[12,5],"rect")).pixels,9);
  a.equal(M.bounds(M.stroke(M.blank(),[3,4],[3,4],"rect")).pixels,1);
});
test("flood fill stops at a box, can clear it, and does not leak through diagonals",()=>{
  const b=M.stroke(M.blank(),[2,2],[6,6],"rect");
  const filled=M.stroke(b,[4,4],[4,4],"fill");a.equal(M.bounds(filled).pixels,25);
  a.deepEqual(M.stroke(filled,[4,4],[4,4],"fill",false),M.blank());
  const diagonal=M.stroke(M.blank(),[0,0],[15,15],"line");
  const c=M.stroke(diagonal,[14,0],[14,0],"fill");a.equal(M.bounds(c).pixels,136);
  a.equal(M.at(c,0,15),false);
});
test("fill of a borderless grid touches exactly 256 cells",()=>{
  const fill=M.stroke(M.blank(),[0,0],[0,0],"fill");
  a.deepEqual(fill,Array(16).fill(65535));a.deepEqual(M.stroke(fill,[2,1],[4,7],"fill"),fill);
});
test("edge pixels are cropped on a shift, not wrapped",()=>{
  const r=M.stroke(M.blank(),[0,0],[15,0],"line");
  a.equal(M.transform(r,"left")[0],32767);a.equal(M.transform(r,"right")[0],65534);
  a.deepEqual(M.transform(r,"up"),M.blank());a.equal(M.transform(r,"down")[1],65535);
});
test("each mirror is its own inverse; rotating four times returns every starter mask",()=>{
  for(const {rows} of orchard().glyphs){
    for(const op of ["flipX","flipY"])a.deepEqual(M.transform(M.transform(rows,op),op),rows);
    let q=rows;for(let i=0;i<4;i++)q=M.transform(q,"rotate");a.deepEqual(q,rows);
    a.deepEqual(M.transform(rows,"clear"),M.blank());
  }
});
test("reject invalid tool and point commands",()=>{
  invalid(()=>M.stroke(M.blank(),[-1,4],[4,5],"line"),"point");
  invalid(()=>M.stroke(M.blank(),[1,4],[4,5],"spray"),"tool");
  invalid(()=>M.transform(M.blank(),"toString"),"tool");
});
test("proportional bearings split the gap and mono retains the canvas origin",()=>{
  const p=M.create();p.gap=3;const rows=M.stroke(M.blank(),[7,3],[10,13],"rect");
  const m=M.metrics(p,rows);a.equal(m.shift,-6);a.equal(m.advance,7);
  a.equal(M.metrics(p,M.blank()).advance,p.space);
  p.mono=true;a.equal(M.metrics(p,rows).shift,1);a.equal(M.metrics(p,rows).advance,19);
  a.equal(M.metrics(p,M.blank()).advance,19);
});
test("history restores a deep snapshot, selected character and redo branch",()=>{
  const p=orchard(),history=new M.History();history.push(p,65);
  p.glyphs[1].rows[0]=3;p.family="New";
  const undo=history.step(p,66);a.equal(undo.cp,65);a.equal(M.encode(undo.project),sample());
  const redo=history.step(undo.project,undo.cp,true);a.equal(redo.cp,66);a.equal(redo.project.family,"New");
  history.step(redo.project,redo.cp);history.push(p,68);a.equal(history.step(p,68,true),null);
});
test("history capacity drops only the oldest snapshots",()=>{
  const h=new M.History(2),p=M.create();h.push(p,65);h.push(p,66);h.push(p,67);
  a.equal(h.step(p,68).cp,67);a.equal(h.step(p,67).cp,66);a.equal(h.step(p,66),null);
});
test("history capacity is a safe nonnegative integer and zero disables snapshots",()=>{
  for(const max of [-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,"2",null])
    invalid(()=>new M.History(max),"history");
  const h=new M.History(0),p=M.create();h.push(p,65);
  a.equal(h.step(p,65),null);a.equal(h.step(p,65,true),null);
  a.deepEqual(h.past,[]);a.deepEqual(h.future,[]);
});
