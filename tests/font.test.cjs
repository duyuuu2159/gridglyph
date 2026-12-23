"use strict";
const {test}=require("node:test"),a=require("node:assert/strict");
const fs=require("node:fs"),os=require("node:os"),path=require("node:path"),{spawnSync}=require("node:child_process");
const M=require("../src/model.js"),F=require("../src/font.js"),orchard=require("../src/orchard.js");
const p=orchard(),b=Buffer.from(F.build(p));
function tables(buf){
  const t={};
  for(let i=0;i<buf.readUInt16BE(4);i++){
    const k=12+16*i,tag=buf.toString("ascii",k,k+4),offset=buf.readUInt32BE(k+8),length=buf.readUInt32BE(k+12);
    t[tag]={offset,length,sum:buf.readUInt32BE(k+4),data:buf.subarray(offset,offset+length)};
  }
  return t;
}
const tree=tables(b),table=k=>tree[k].data;
function sum(buf){
  const x=Buffer.alloc(Math.ceil(buf.length/4)*4);buf.copy(x);
  let total=0n;
  for(let i=0;i<x.length;i+=4)total+=BigInt(x.readUInt32BE(i));
  return Number(total%0x100000000n);
}
function area(path){
  let n=0;for(const [i,[x,y]] of path.entries()){const [u,v]=path[(i+1)%path.length];n+=x*v-y*u}
  return n/2;
}
function checkBoundary(rows){
  const paths=F.contours(rows);
  const expected=new Set(),seen=new Set();
  for(let y=0;y<16;y++)for(let x=0;x<16;x++){
    if(!M.at(rows,x,y))continue;
    for(const [dx,dy,ax,ay,bx,by] of [[0,-1,x,y,x+1,y],[1,0,x+1,y,x+1,y+1],[0,1,x+1,y+1,x,y+1],[-1,0,x,y+1,x,y]]){
      if(!M.at(rows,x+dx,y+dy))expected.add([ax,ay,bx,by].join());
    }
  }
  for(const contour of paths){
    a.ok(contour.length>=4);
    for(const [k,[x,y]] of contour.entries()){
      const [u,v]=contour[(k+1)%contour.length],[px,py]=contour[(k+contour.length-1)%contour.length];
      a.notEqual(px===x,x===u);a.notEqual(py===y,y===v);
      const dx=Math.sign(u-x),dy=Math.sign(v-y);a.equal(Math.abs(dx)+Math.abs(dy),1);
      for(let cx=x,cy=y;cx!==u||cy!==v;cx+=dx,cy+=dy){
        const key=[cx,cy,cx+dx,cy+dy].join();a.ok(!seen.has(key));seen.add(key);
      }
    }
  }
  a.deepEqual(seen,expected);a.equal(paths.map(area).reduce((s,v)=>s+v,0),M.bounds(rows)?.pixels||0);
}
test("solid squares collapse to four corners, while empty masks emit nothing",()=>{
  const paths=F.contours(Array(16).fill(65535));
  a.equal(paths.length,1);a.equal(paths[0].length,4);a.equal(area(paths[0]),256);a.deepEqual(F.contours(M.blank()),[]);
});
test("outer boundaries and counters wind in opposite directions",()=>{
  const paths=F.contours(M.stroke(M.blank(),[3,3],[7,7],"rect"));
  a.deepEqual(paths.map(area),[25,-9]);
});
test("touching corners stay separate on a full checkerboard",()=>{
  const r=Array.from({length:16},(_,i)=>i%2?0x5555:0xaaaa);
  const paths=F.contours(r);a.equal(paths.length,128);a.ok(paths.every(c=>c.length===4));checkBoundary(r);
});
test("all 512 possible three-by-three neighborhoods have exact directed exterior edges",()=>{
  for(let i=0;i<512;i++){const r=M.blank();r[0]=i&7;r[1]=(i>>3)&7;r[2]=i>>6;checkBoundary(r)}
});
test("300 seeded dense masks preserve signed area and every unit of boundary",()=>{
  let n=2006;
  for(let i=0;i<300;i++)checkBoundary(Array.from({length:16},()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n>>>16}));
});
test("table directory, four-byte alignment and search fields",()=>{
  a.equal(b.readUInt32BE(0),65536);a.equal(b.readUInt16BE(4),10);
  a.equal(b.readUInt16BE(6),128);a.equal(b.readUInt16BE(8),3);a.equal(b.readUInt16BE(10),32);
  a.deepEqual(Object.keys(tree),["OS/2","cmap","glyf","head","hhea","hmtx","loca","maxp","name","post"]);
  let end=172;
  for(const {offset,length} of Object.values(tree)){
    a.equal(offset,end);a.ok(length>0);end+=Math.ceil(length/4)*4;
  }
  a.equal(end,b.length);
});
test("whole-file checksum and each table agree with a BigInt implementation",()=>{
  a.equal(sum(b),0xb1b0afba);
  for(const [tag,entry] of Object.entries(tree)){
    const buf=Buffer.from(entry.data);if(tag==="head")buf.writeUInt32BE(0,8);
    a.equal(sum(buf),entry.sum,tag);
  }
});
test("checksum pads odd lengths without mutating the input",()=>{
  for(let i=1;i<=17;i++){
    const buf=Buffer.from(Array.from({length:i},(_,j)=>j*37));
    const before=Buffer.from(buf);a.equal(F.checksum(buf),sum(buf));a.deepEqual(before,buf);
  }
});
test("header dimensions, baseline and deterministic build time",()=>{
  const h=table("head"),m=table("hhea");
  a.equal(h.length,54);a.equal(h.readUInt16BE(18),1024);a.equal(h.readUInt32BE(12),0x5f0f3cf5);
  a.equal(h.readBigInt64BE(20),h.readBigInt64BE(28));a.equal(h.readInt16BE(50),1);
  a.equal(m.length,36);a.equal(m.readInt16BE(4),13*64);a.equal(m.readInt16BE(6),-3*64);
  a.equal(m.readUInt16BE(34),p.glyphs.length+2);a.equal(table("OS/2").length,96);a.equal(table("post").length,32);
});
test("loca entries describe exactly one .notdef, one space and all project characters",()=>{
  const loca=table("loca"),maxp=table("maxp");
  a.equal(maxp.length,32);a.equal(maxp.readUInt16BE(4),123);a.equal(loca.length,124*4);a.equal(loca.readUInt32BE(0),0);
  a.equal(loca.readUInt32BE(4),loca.readUInt32BE(8));
  for(let i=2;i<123;i++)a.ok(loca.readUInt32BE((i+1)*4)>loca.readUInt32BE(i*4));
  a.equal(loca.readUInt32BE(123*4),table("glyf").length);
});
test("format 12 maps every character and one added space in ascending order",()=>{
  const c=table("cmap"),off=c.readUInt32BE(32),points=[];
  a.equal(c.readUInt16BE(off),12);
  for(let i=0;i<c.readUInt32BE(off+12);i++){
    const r=off+16+i*12,id=c.readUInt32BE(r+8);
    a.equal(id,points.length+1);
    for(let j=c.readUInt32BE(r);j<=c.readUInt32BE(r+4);j++)points.push(j);
  }
  a.deepEqual(points,[32,...p.glyphs.map(g=>g.cp)]);
});
test("BMP format 4 deltas resolve to the same glyph IDs and terminate at FFFF",()=>{
  const c=table("cmap"),base=c.readUInt32BE(8),n=c.readUInt16BE(base+6)/2,points=[];
  a.equal(c.readUInt16BE(base),4);
  for(let i=0;i<n;i++){
    const end=c.readUInt16BE(base+14+2*i),start=c.readUInt16BE(base+16+2*n+2*i);
    const delta=c.readInt16BE(base+16+4*n+2*i);
    if(i===n-1){a.equal(start,65535);a.equal(end,65535);a.equal(delta,1)}
    else for(let cp=start;cp<=end;cp++){points.push(cp);a.equal((cp+delta)&65535,points.length)}
  }
  a.deepEqual(points,[32,...p.glyphs.filter(g=>g.cp<=0xffff).map(g=>g.cp)]);
});
test("fixed pitch also fixes the width of space and empty glyphs",()=>{
  const q=orchard();q.mono=true;q.glyphs[2].rows=M.blank();q.gap=5;
  const t=tables(Buffer.from(F.build(q)));
  a.equal(t.post.data.readUInt32BE(12),1);
  for(let i=0;i<123;i++)a.equal(t.hmtx.data.readUInt16BE(i*4),21*64);
});
test("name records encode non-Latin families as UTF-16BE and safe ASCII PostScript IDs",()=>{
  const q=orchard();q.family="像素字库";
  const name=tables(Buffer.from(F.build(q))).name.data;
  const strings=name.readUInt16BE(4),records={};
  for(let n=0;n<name.readUInt16BE(2);n++){
    const i=6+n*12,id=name.readUInt16BE(i+6),pos=strings+name.readUInt16BE(i+10);
    records[id]=Buffer.from(name.subarray(pos,pos+name.readUInt16BE(i+8))).swap16().toString("utf16le");
  }
  a.equal(records[1],q.family);a.match(records[6],/^[A-Za-z0-9-]{1,63}$/);
});
test("build is deterministic and independent of input order",()=>{
  const q=orchard();q.glyphs.reverse();a.deepEqual(Buffer.from(F.build(q)),b);
  a.deepEqual(Buffer.from(F.build(M.decode(M.encode(p)))),b);
});
test("all-empty typefaces are rejected, but empty projects remain editable",()=>{
  const q=M.create();a.throws(()=>F.build(q),e=>e.code==="empty");
  a.match(F.sprite(q),/id="u41"/);a.deepEqual(M.decode(M.encode(q)),q);
});
test("sprite dimensions, ordered code point IDs and inert SVG path editor data",()=>{
  const data=F.sprite(p);a.match(data,/viewBox="0 0 192 176"/);
  a.deepEqual([...data.matchAll(/id="u([0-9a-f]+)"/g)].map(m=>parseInt(m[1],16)),p.glyphs.map(g=>g.cp));
  a.doesNotMatch(data,/script|href|onload/i);a.throws(()=>F.sprite(p,0));a.throws(()=>F.sprite(p,1.1));
});
test("directory max glyph lengths fit one 512-character project of dense checkers",()=>{
  const q=M.create();const check=Array.from({length:16},(_,i)=>i%2?0x5555:0xaaaa);
  q.glyphs=Array.from({length:512},(_,i)=>({cp:0xe000+i,rows:check}));
  const file=Buffer.from(F.build(q)),t=tables(file);a.equal(sum(file),0xb1b0afba);
  a.equal(t.maxp.data.readUInt16BE(4),514);a.equal(t.maxp.data.readUInt16BE(6),512);a.equal(t.maxp.data.readUInt16BE(8),128);
  a.ok(t.glyf.length>65536);a.equal(t.loca.data.readUInt32BE(514*4),t.glyf.length);
});
test("CLI writes exact TTF and SVG to nested Unicode paths, refusing replacement",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"Gridglyph 字库 "));
  const cli=path.resolve(__dirname,"../tools/render.cjs"),project=path.resolve(__dirname,"../examples/orchard.gridglyph.json");
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:"utf8"});
  const ttf=path.join(dir,"导出 区","我的 字体.ttf"),svg=path.join(dir,"图集","图集.svg");
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  a.equal(run(project,ttf).status,0);a.deepEqual(fs.readFileSync(ttf),b);
  a.equal(run(project,svg).status,0);a.equal(fs.readFileSync(svg,"utf8"),F.sprite(p));
  fs.writeFileSync(ttf,"keep");const again=run(project,ttf);a.equal(again.status,2);a.equal(fs.readFileSync(ttf,"utf8"),"keep");
  a.equal(run(project,"invalid.gif").status,2);a.equal(run("--help").status,0);
});
test("portable HTML builder has help, rejects extra paths, and supports nested Unicode output",t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"Gridglyph HTML "));
  const cli=path.resolve(__dirname,"../tools/inline.cjs");
  const run=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:dir,encoding:"utf8"});
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const help=run("--help");a.equal(help.status,0,help.stderr);a.match(help.stdout,/Usage: node tools\/inline\.cjs/);
  const extra=run("unused.html","ignored.html");a.equal(extra.status,2);a.doesNotMatch(extra.stderr,/\n\s+at /);
  a.equal(fs.existsSync(path.join(dir,"unused.html")),false);
  const out=path.join("我的 文件夹","gridglyph.html");const built=run(out);a.equal(built.status,0,built.stderr);
  const target=path.join(dir,out);const html=fs.readFileSync(target,"utf8");
  a.match(html,/Gridglyph/);const again=run(out);a.equal(again.status,2);a.equal(fs.readFileSync(target,"utf8"),html);
  a.match(again.stderr,/目标已存在/);a.doesNotMatch(again.stderr,/\n\s+at /);
  const invalid=run(path.join(out,"blocked.html"));a.equal(invalid.status,2);a.doesNotMatch(invalid.stderr,/\n\s+at /);
});
