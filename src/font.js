(function(root,factory){
  "use strict";
  if(typeof module==="object"&&module.exports)module.exports=factory(require("./model.js"));
  else root.GlyphFont=factory(root.GlyphModel);
})(globalThis,function(M){
  "use strict";
  const U=64,em=16*U;
  class Writer{
    constructor(){this.buf=[]}
    u8(n){this.buf.push(n&255);return this}
    u16(n){this.buf.push(n>>>8&255,n&255);return this}
    u32(n){return this.u16(n>>>16).u16(n)}
    str(s){for(const ch of s)this.u8(ch.charCodeAt(0));return this}
    raw(data){for(const n of data)this.buf.push(n);return this}
    pad(){while(this.buf.length%4)this.u8(0);return this}
    get size(){return this.buf.length}
    finish(){return Uint8Array.from(this.buf)}
  }
  function checksum(bytes){
    let n=0;
    for(let i=0;i<bytes.length;i+=4)n=(n+((bytes[i]<<24)|(bytes[i+1]<<16)|(bytes[i+2]<<8)|bytes[i+3]))>>>0;
    return n;
  }
  // Cancel interior edges of adjacent pixels. Walk the remaining directed
  // edges clockwise in font coordinates, keeping the filled side to the right.
  // At a corner shared diagonally, turn right to avoid joining the islands.
  function contours(rows){
    const edges=new Map(),step=[1,17,-1,-17];
    const edge=(p,d)=>{
      if(!edges.has(p))edges.set(p,new Set());
      edges.get(p).add(d);
    };
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      if(!M.at(rows,x,y))continue;
      const q=17*y+x;
      if(!M.at(rows,x,y-1))edge(q,0);
      if(!M.at(rows,x+1,y))edge(q+1,1);
      if(!M.at(rows,x,y+1))edge(q+18,2);
      if(!M.at(rows,x-1,y))edge(q+17,3);
    }
    const paths=[];
    while(edges.size){
      const start=edges.keys().next().value;
      let p=start,d=edges.get(p).values().next().value;
      const chain=[];
      do{
        const set=edges.get(p);
        set.delete(d);if(!set.size)edges.delete(p);
        chain.push([p%17,Math.floor(p/17),d]);p+=step[d];
        if(p===start)break;
        const next=edges.get(p);
        d=[(d+1)%4,d,(d+3)%4].find(k=>next?.has(k));
        if(d===undefined)throw Error("Open outline");
      }while(true);
      paths.push(chain.filter((v,i)=>v[2]!==chain[(i+chain.length-1)%chain.length][2]).map(([x,y])=>[x,y]));
    }
    return paths;
  }
  function glyph(p,rows,space=false){
    const {box,advance,shift}=M.metrics(p,rows);
    const width=U*(space?(p.mono?16+p.gap:p.space):advance);
    if(!box)return {width,xMin:0,xMax:0,yMin:0,yMax:0,points:0,n:0,data:new Uint8Array()};
    const xMin=(box.left+shift)*U,xMax=(box.right+shift)*U;
    const yMin=(p.baseline-box.bottom)*U,yMax=(p.baseline-box.top)*U;
    const paths=contours(rows);
    const pts=paths.flat(),w=new Writer();
    w.u16(paths.length).u16(xMin).u16(yMin).u16(xMax).u16(yMax);
    let count=-1;
    for(const path of paths){count+=path.length;w.u16(count)}
    w.u16(0);
    for(const _ of pts)w.u8(1);
    let last=0;
    for(const [x] of pts){const v=(x+shift)*U;w.u16(v-last);last=v}
    last=0;
    for(const [,y] of pts){const v=(p.baseline-y)*U;w.u16(v-last);last=v}
    return {width,xMin,xMax,yMin,yMax,points:pts.length,n:paths.length,data:w.pad().finish()};
  }
  function search(w,count,unit){
    const exp=Math.floor(Math.log2(count)),range=unit*2**exp;
    w.u16(range).u16(exp).u16(unit*count-range);
  }
  function cmap(chars){
    const ranges=[];
    for(const [i,cp] of chars.entries()){
      const prev=ranges.at(-1);
      if(prev&&prev.last+1===cp)prev.last=cp;
      else ranges.push({first:cp,last:cp,gid:i+1});
    }
    const bmp=ranges.filter(g=>g.last<65535);
    bmp.push({first:65535,last:65535,gid:0});
    const m=bmp.length,w4=new Writer().u16(4).u16(16+m*8).u16(0).u16(2*m);
    search(w4,m,2);
    for(const g of bmp)w4.u16(g.last);
    w4.u16(0);
    for(const g of bmp)w4.u16(g.first);
    for(const g of bmp)w4.u16(g.gid-g.first);
    for(const _ of bmp)w4.u16(0);
    const w12=new Writer().u16(12).u16(0).u32(16+12*ranges.length).u32(0).u32(ranges.length);
    for(const g of ranges)w12.u32(g.first).u32(g.last).u32(g.gid);
    const header=36;
    const t=new Writer().u16(0).u16(4);
    for(const [platform,encoding,extended] of [[0,3,false],[0,4,true],[3,1,false],[3,10,true]])
      t.u16(platform).u16(encoding).u32(header+(extended?w4.size:0));
    return t.raw(w4.buf).raw(w12.buf).finish();
  }
  function names(p){
    const tag=checksumText(M.encode(p));
    const ps=p.family.replace(/[^a-zA-Z0-9-]/g,"").slice(0,42)||"Gridglyph";
    const values=[[1,p.family],[2,"Regular"],[3,"Gridglyph-"+tag+"-"+ps],[4,p.family+" Regular"],
      [5,"Version 1.000"],[6,ps+"-"+tag+"-Regular"],[10,"A pixel typeface made in Gridglyph"]];
    const strings=new Writer(),out=new Writer().u16(0).u16(values.length).u16(6+values.length*12);
    for(const [id,text] of values){
      out.u16(3).u16(1).u16(0x0409).u16(id).u16(text.length*2).u16(strings.size);
      for(let i=0;i<text.length;i++)strings.u16(text.charCodeAt(i));
    }
    return out.raw(strings.buf).finish();
  }
  // Reproducible naming salt so separate edits don't all share one unique ID.
  function checksumText(text){
    let n=0;
    for(let i=0;i<text.length;i++)n=(Math.imul(n,31)+text.charCodeAt(i))>>>0;
    return n.toString(16).padStart(8,"0");
  }
  function os2(p,chars,glyphs,asc,desc){
    const avg=Math.round(glyphs.slice(1).reduce((sum,g)=>sum+g.width,0)/(glyphs.length-1));
    const present=cp=>chars.includes(cp);
    const height=char=>glyphs[chars.indexOf(char.codePointAt(0))+1]?.yMax||0;
    const ranges=new Uint32Array(4);
    function mark(bit){ranges[bit>>5]|=1<<(bit%32)}
    for(const cp of chars){
      if(cp<128)mark(0);
      else if(cp<256)mark(1);
      else if(cp>=0x2190&&cp<0x2200)mark(37);
      else if(cp>=0x2500&&cp<0x2580)mark(43);
      else if(cp>=0x2600&&cp<0x2700)mark(46);
      else if(cp>=0x2700&&cp<0x27c0)mark(47);
      else if(cp>=0x4e00&&cp<=0x9fff)mark(59);
      else if(cp>=0xe000&&cp<=0xf8ff)mark(60);
      if(cp>65535)mark(57);
    }
    const w=new Writer().u16(4).u16(avg).u16(400).u16(5).u16(0);
    w.u16(640).u16(650).u16(0).u16(128).u16(640).u16(650).u16(0).u16(480);
    w.u16(64).u16(Math.max(64,Math.floor(asc/3))).u16(0);
    for(let i=0;i<10;i++)w.u8(0);
    for(const v of ranges)w.u32(v);
    w.str("NONE").u16(0xc0).u16(32).u16(Math.min(chars.at(-1),65535));
    w.u16(asc).u16(desc).u16(2*U).u16(asc).u16(-desc);
    w.u32(0).u32(0);
    w.u16(present(120)?Math.max(0,height("x")):0).u16(present(72)?Math.max(0,height("H")):0);
    return w.u16(0).u16(32).u16(1).finish();
  }
  function sfnt(tables){
    const tags=Object.keys(tables).sort(),dir=new Writer().u32(0x10000).u16(tags.length),data=new Writer();
    search(dir,tags.length,16);
    const base=12+16*tags.length;
    let head;
    for(const tag of tags){
      const bytes=tables[tag];
      if(tag==="head")head=base+data.size;
      dir.str(tag).u32(checksum(bytes)).u32(base+data.size).u32(bytes.length);
      data.raw(bytes).pad();
    }
    const file=dir.raw(data.buf).finish();
    new DataView(file.buffer).setUint32(head+8,(0xb1b0afba-checksum(file))>>>0);
    return file;
  }
  function build(p){
    M.validate(p);
    const sorted=p.glyphs.slice().sort((a,b)=>a.cp-b.cp);
    if(!sorted.some(g=>g.rows.some(Boolean)))throw Object.assign(Error("empty"),{code:"empty"});
    const chars=[32,...sorted.map(g=>g.cp)],missing=M.blank();
    for(let i=1;i<13;i++)missing[i]=i===1||i===12?0xffc:0x804;
    const glyphs=[glyph(p,missing),glyph(p,M.blank(),true),...sorted.map(g=>glyph(p,g.rows))];
    const glyf=new Writer(),loca=new Writer(),hmtx=new Writer();
    for(const g of glyphs){
      loca.u32(glyf.size);glyf.raw(g.data);hmtx.u16(g.width).u16(g.xMin);
    }
    loca.u32(glyf.size);
    const ink=glyphs.filter(g=>g.points>0);
    const max=k=>Math.max(...ink.map(g=>g[k])),min=k=>Math.min(...ink.map(g=>g[k]));
    const asc=p.baseline*U,desc=asc-em;
    const stamp=3850070400;
    const head=new Writer().u32(65536).u32(65536).u32(0).u32(0x5f0f3cf5).u16(3).u16(em)
      .u32(0).u32(stamp).u32(0).u32(stamp).u16(min("xMin")).u16(min("yMin")).u16(max("xMax")).u16(max("yMax"))
      .u16(0).u16(8).u16(2).u16(1).u16(0);
    const hhea=new Writer().u32(65536).u16(asc).u16(desc).u16(2*U).u16(Math.max(...glyphs.map(g=>g.width)))
      .u16(min("xMin")).u16(Math.min(...ink.map(g=>g.width-g.xMax))).u16(max("xMax"))
      .u16(1).u16(0).u16(0).u32(0).u32(0).u16(0).u16(glyphs.length);
    const maxp=new Writer().u32(65536).u16(glyphs.length).u16(max("points")).u16(max("n")).u16(0).u16(0).u16(1);
    for(let i=0;i<8;i++)maxp.u16(0);
    const post=new Writer().u32(0x30000).u32(0).u16(-U).u16(U).u32(p.mono?1:0).u32(0).u32(0).u32(0).u32(0);
    return sfnt({"OS/2":os2(p,chars,glyphs,asc,desc),cmap:cmap(chars),glyf:glyf.finish(),head:head.finish(),
      hhea:hhea.finish(),hmtx:hmtx.finish(),loca:loca.finish(),maxp:maxp.finish(),name:names(p),post:post.finish()});
  }
  function sprite(p,columns=12){
    M.validate(p);
    if(!Number.isInteger(columns)||columns<1||columns>32)throw Error("columns");
    const sorted=p.glyphs.slice().sort((a,b)=>a.cp-b.cp);
    const width=columns*16,height=Math.ceil(sorted.length/columns)*16;
    const body=sorted.map(({cp,rows},i)=>{
      const paths=contours(rows).map(a=>"M"+a.map(([x,y])=>x+","+y).join("L")+"Z").join("");
      return '<path id="u'+cp.toString(16)+'" transform="translate('+(i%columns*16)+' '+(Math.floor(i/columns)*16)+')" d="'+paths+'"/>';
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width*5+'" height="'+height*5+'" viewBox="0 0 '+width+' '+height+'" shape-rendering="crispEdges">\n'+body.join("\n")+'\n</svg>\n';
  }
  return Object.freeze({build,sprite,contours,checksum});
});
