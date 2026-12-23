(function(root,factory){
  const model=factory();
  if(typeof module==="object"&&module.exports)module.exports=model;
  else root.GlyphModel=model;
})(globalThis,function(){
  "use strict";
  const size=16,limit=512,format="Gridglyph/1";
  function requireValid(ok,code){if(!ok)throw Object.assign(Error(code),{code})}
  const integer=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
  const blank=()=>Array(size).fill(0);
  function validCode(cp){
    if(!integer(cp,33,0x10ffff)||(cp&65535)>0xfffd||(cp>=0xfdd0&&cp<=0xfdef))return false;
    return !/[\p{Cc}\p{Cf}\p{Cs}\p{Z}]/u.test(String.fromCodePoint(cp));
  }
  function code(text){
    if(typeof text!=="string")return null;
    const s=text.trim();
    const cp=/^U\+[0-9a-f]{1,6}$/i.test(s)?parseInt(s.slice(2),16):[...s].length===1?s.codePointAt(0):null;
    return validCode(cp)?cp:null;
  }
  const label=cp=>"U+"+cp.toString(16).toUpperCase().padStart(4,"0");
  function family(s){
    requireValid(typeof s==="string"&&/^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,46}[\p{L}\p{N}]$|^[\p{L}\p{N}]$/u.test(s)
      &&s.length<=48&&s===s.trim()&&!/  /.test(s),"family");
    return s;
  }
  function validate(project){
    requireValid(project&&project.format===format,"format");
    const {baseline,gap,space,mono,glyphs}=project;
    family(project.family);
    requireValid(integer(baseline,4,16)&&integer(gap,0,8)&&integer(space,1,24)&&typeof mono==="boolean","metrics");
    requireValid(Array.isArray(glyphs)&&glyphs.length&&glyphs.length<=limit,"count");
    const seen=new Set();
    for(const g of glyphs){
      requireValid(g&&validCode(g.cp),"code");
      requireValid(!seen.has(g.cp),"duplicate");seen.add(g.cp);
      requireValid(Array.isArray(g.rows)&&g.rows.length===size&&Array.from(g.rows).every(r=>integer(r,0,65535)),"pixels");
    }
    return project;
  }
  function create(name="Untitled"){
    return validate({format,family:name,baseline:13,gap:2,space:6,mono:false,glyphs:[{cp:65,rows:blank()}]});
  }
  // Keep the specimen's first-use order. A blank slot still belongs to
  // the user, so never overwrite it or create a duplicate for it.
  function missingCodes(project,text){
    requireValid(typeof text==="string","code");
    const seen=new Set(project.glyphs.map(g=>g.cp)),codes=[];
    for(const ch of text){
      const cp=ch.codePointAt(0);
      if(seen.has(cp)||!validCode(cp)||/\p{Variation_Selector}/u.test(ch))continue;
      seen.add(cp);codes.push(cp);
    }
    return codes;
  }
  function blankGlyphs(project,text){
    const codes=missingCodes(project,text);
    requireValid(project.glyphs.length+codes.length<=limit,"count");
    return codes.map(cp=>({cp,rows:blank()}));
  }
  function encode(p){
    validate(p);
    const {family,baseline,gap,space,mono}=p;
    const glyphs=p.glyphs.map(({cp,rows})=>({cp,bits:rows.map(r=>r.toString(16).padStart(4,"0")).join("")})).sort((a,b)=>a.cp-b.cp);
    return JSON.stringify({format,family,baseline,gap,space,mono,glyphs},null,2)+"\n";
  }
  function decode(text){
    requireValid(typeof text==="string"&&text.length<=524288,"format");
    let doc;
    try{doc=JSON.parse(text.replace(/^\uFEFF/,""))}catch{requireValid(false,"format")}
    requireValid(doc?.format===format&&Array.isArray(doc.glyphs),"format");
    const {family,baseline,gap,space,mono}=doc;
    const glyphs=doc.glyphs.map(g=>{
      requireValid(g&&typeof g.bits==="string"&&/^[a-fA-F0-9]{64}$/.test(g.bits),"pixels");
      return {cp:g.cp,rows:g.bits.match(/.{4}/g).map(s=>parseInt(s,16))};
    }).sort((a,b)=>a.cp-b.cp);
    return validate({format,family,baseline,gap,space,mono,glyphs});
  }
  const at=(rows,x,y)=>x>=0&&x<size&&y>=0&&y<size?!!(rows[y]&(1<<x)):false;
  function plot(rows,x,y,on){
    if(!integer(x,0,15)||!integer(y,0,15))return;
    if(on)rows[y]|=1<<x;else rows[y]&=~(1<<x);
  }
  function stroke(rows,a,b,mode,on=true){
    const copy=rows.slice();
    requireValid([a,b].every(p=>Array.isArray(p)&&p.length===2&&p.every(i=>integer(i,0,15))),"point");
    let [x,y]=a;
    const [u,v]=b;
    if(mode==="fill"){
      const old=at(rows,x,y);
      if(on===old)return copy;
      const stack=[[x,y]];
      while(stack.length){
        const [cx,cy]=stack.pop();
        if(!integer(cx,0,15)||!integer(cy,0,15)||at(copy,cx,cy)!==old)continue;
        plot(copy,cx,cy,on);
        stack.push([cx-1,cy],[cx+1,cy],[cx,cy-1],[cx,cy+1]);
      }
    }else if(mode==="rect"){
      for(let i=Math.min(x,u);i<=Math.max(x,u);i++){plot(copy,i,y,on);plot(copy,i,v,on)}
      for(let j=Math.min(y,v);j<=Math.max(y,v);j++){plot(copy,x,j,on);plot(copy,u,j,on)}
    }else{
      requireValid(["draw","erase","line"].includes(mode),"tool");
      if(mode==="erase")on=false;
      const dx=Math.abs(x-u),dy=-Math.abs(y-v),sx=x<u?1:-1,sy=y<v?1:-1;
      let error=dx+dy;
      for(;;){
        plot(copy,x,y,on);if(x===u&&y===v)break;
        const twice=2*error;
        if(twice>=dy){error+=dy;x+=sx}
        if(twice<=dx){error+=dx;y+=sy}
      }
    }
    return copy;
  }
  function transform(rows,op){
    const next=blank();
    const fn={
      flipX:(x,y)=>[15-x,y],flipY:(x,y)=>[x,15-y],rotate:(x,y)=>[15-y,x],
      left:(x,y)=>[x-1,y],right:(x,y)=>[x+1,y],up:(x,y)=>[x,y-1],down:(x,y)=>[x,y+1]
    };
    if(op==="clear")return next;
    requireValid(Object.hasOwn(fn,op),"tool");
    for(let x=0;x<size;x++)for(let y=0;y<size;y++)if(at(rows,x,y)){
      const [u,v]=fn[op](x,y);plot(next,u,v,true);
    }
    return next;
  }
  function bounds(rows){
    let left=size,right=0,top=size,bottom=0,pixels=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      if(!at(rows,x,y))continue;
      left=Math.min(left,x);right=Math.max(right,x+1);
      top=Math.min(top,y);bottom=Math.max(bottom,y+1);pixels++;
    }
    return pixels?{left,right,top,bottom,pixels,width:right-left,height:bottom-top}:null;
  }
  function metrics(p,rows){
    const box=bounds(rows);
    if(!box)return {box:null,advance:p.mono?16+p.gap:p.space,shift:0};
    return {box,advance:(p.mono?16:box.width)+p.gap,shift:(p.mono?0:-box.left)+Math.floor(p.gap/2)};
  }
  class History{
    constructor(max=100){
      requireValid(Number.isSafeInteger(max)&&max>=0,"history");
      this.max=max;this.past=[];this.future=[];
    }
    push(p,cp){
      if(!this.max){this.future=[];return}
      this.past.push([encode(p),cp]);if(this.past.length>this.max)this.past.shift();this.future=[];
    }
    step(p,cp,forward=false){
      const [from,to]=forward?[this.future,this.past]:[this.past,this.future];
      if(!from.length)return null;
      to.push([encode(p),cp]);
      const [text,selected]=from.pop();
      return {project:decode(text),cp:selected};
    }
  }
  return Object.freeze({size,limit,format,create,validCode,code,label,family,validate,missingCodes,blankGlyphs,encode,decode,at,blank,plot,stroke,transform,bounds,metrics,History});
});
