(function(M,Font,orchard,words){
  "use strict";
  const $=id=>document.getElementById(id);
  const el=(tag,cls="",text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n};
  const btn=(text,fn,cls="")=>{const b=el("button",cls,text);b.type="button";b.onclick=fn;return b};
  const press=(node,on)=>node.setAttribute("aria-pressed",on);
  const palettes=["#c2fa74","#ffc062","#b9a8ff","#ff906e","#f4f3ea"];
  const dark="#14161b",ink="#eef0ec";
  const grid=$("grid"),ctx=grid.getContext("2d"),proof=$("proof"),paper=proof.getContext("2d");
  const modal=$("modal"),body=$("body");
  const state={project:orchard(),selected:65,group:0,tool:"draw",color:0,reversed:false};
  let history=new M.History(),saved=M.encode(state.project),clipboard=null,loaded=null,lang=navigator.language?.startsWith("zh")?"zh":"en";
  let t=words[lang],drag=null,ghost=null,cursor=[5,6],keyboard=false,toastTimer,version=0,readToken=0;
  let index=new Map(),buttons=new Map(),sliding=null;
  const glyph=()=>index.get(state.selected);
  const dirty=()=>saved!==M.encode(state.project);
  const chars=cp=>String.fromCodePoint(cp);
  const textBox=()=>["INPUT","TEXTAREA"].includes(document.activeElement.tagName);
  function toast(msg){
    $("toast").textContent=msg;$("toast").hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,2600);
  }
  function show(title,...els){
    $("modalTitle").textContent=title;body.replaceChildren(...els);
    if(!modal.open)modal.showModal();modal.scrollTop=0;
  }
  function dismiss(){
    modal.close();body.replaceChildren();
  }
  function ask(msg,yes){
    const row=el("div","dialogActions");
    row.append(btn(t.cancel,dismiss),btn(t.confirm,()=>{dismiss();yes()},"primary"));
    show(msg,row);
  }
  function safeLoad(next){if(dirty())ask(t.discard,next);else next()}
  function promptText(title,hint,value,fn){
    const input=el("input"),err=el("p","err"),row=el("div","dialogActions");
    input.type="text";input.autocomplete="off";input.spellcheck=false;input.value=value;
    input.setAttribute("aria-label",title);err.setAttribute("role","alert");err.hidden=true;
    const apply=()=>{
      try{fn(input.value);dismiss()}
      catch(e){err.textContent=t.errors[e.code]||t.errors.read;err.hidden=false;input.focus()}
    };
    input.onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing){e.preventDefault();apply()}};
    row.append(btn(t.cancel,dismiss),btn(t.go,apply,"primary"));
    show(title,el("p","",hint),input,err,row);input.select();input.focus();
  }
  function choice(text,extra,fn,cls=""){
    const b=btn(text,fn,"choice "+cls);b.append(el("span","",extra));return b;
  }
  function status(){
    const d=dirty();
    $("rename").classList.toggle("dirty",d);
    $("family").textContent=state.project.family;
    $("undo").disabled=!history.past.length;
    $("redo").disabled=!history.future.length;
    $("paste").disabled=!clipboard;
    $("add").disabled=state.project.glyphs.length>=M.limit;
    document.title=(d?"* ":"")+state.project.family+" · Gridglyph";
  }
  function change(fn,rebuild=false){
    cancelDrag();finishSlide();
    const p=state.project,old=M.encode(p),cp=state.selected;
    fn(p);
    if(M.encode(p)===old)return;
    history.push(M.decode(old),cp);version++;
    if(rebuild)refresh(true);
    else{status();paint();single();specimen();metrics()}
  }
  function restore(forward){
    cancelDrag();finishSlide();
    const entry=history.step(state.project,state.selected,forward);
    if(!entry)return;
    state.project=entry.project;state.selected=entry.cp;version++;
    refresh(true);
  }
  function setProject(p){
    readToken++;cancelDrag();sliding=null;history=new M.History();clipboard=null;
    state.project=p;state.selected=p.glyphs.find(g=>g.cp===65)?.cp??p.glyphs[0].cp;
    saved=M.encode(p);version++;
    $("sample").value=p.glyphs.length===1?chars(state.selected):p.family==="Orchard Pixel"?"Aloha,\nType!":p.glyphs.slice(0,8).map(g=>chars(g.cp)).join("");
    refresh(true);
  }
  function refresh(reset=false){
    if(reset){state.group=0;$("query").value=""}
    index=new Map(state.project.glyphs.map(g=>[g.cp,g]));
    if(!index.has(state.selected))state.selected=state.project.glyphs[0].cp;
    status();gallery(true);paint();specimen();metrics();tool(state.tool);
  }
  function changeGlyph(rows){
    change(()=>{glyph().rows=rows.slice()});
  }
  function categories(cp){
    return cp>=65&&cp<=90?1:cp>=97&&cp<=122?2:cp>=48&&cp<=57?3:4;
  }
  function glyphList(){
    const term=$("query").value.trim();
    return state.project.glyphs.filter(g=>{
      if(term)return g.cp===M.code(term)||(/^U\+/i.test(term)&&M.label(g.cp).startsWith(term.toUpperCase()));
      return !state.group||categories(g.cp)===state.group;
    }).sort((a,b)=>categories(a.cp)-categories(b.cp)||a.cp-b.cp);
  }
  function tile(b,g){
    const active=g.cp===state.selected;press(b,active);
    const c=b.firstChild;
    const fill=active?palettes[0]:ink;
    const pen=c.getContext("2d");pen.clearRect(0,0,16,16);
    dots(pen,g.rows,0,0,fill);
    c.hidden=!g.rows.some(Boolean);b.lastChild.hidden=!c.hidden;
  }
  function single(){
    const b=buttons.get(state.selected);
    if(b)tile(b,glyph());
  }
  function gallery(reveal){
    const list=glyphList(),tiles=document.createDocumentFragment(),all=$("alphabet");
    buttons=new Map();
    $("total").textContent=state.project.glyphs.length;
    $("nothing").hidden=!!list.length;
    [...$("groups").children].forEach((b,i)=>press(b,i===state.group));
    for(const g of list){
      const ch=chars(g.cp),b=btn("",()=>choose(g.cp,true)),c=el("canvas");
      b.dataset.cp=g.cp;b.title=ch+" · "+M.label(g.cp);
      b.setAttribute("aria-label",b.title);
      c.width=c.height=16;
      b.append(c,el("small","",ch));tile(b,g);tiles.append(b);buttons.set(g.cp,b);
    }
    all.replaceChildren(tiles);
    if(reveal)revealSelection();
  }
  function revealSelection(){
    const b=buttons.get(state.selected),box=$("alphabet");
    if(!b)return;
    const a=box.getBoundingClientRect(),r=b.getBoundingClientRect();
    if(r.top<a.top)box.scrollTop+=r.top-a.top-3;
    if(r.bottom>a.bottom)box.scrollTop+=r.bottom-a.bottom+3;
  }
  function choose(cp,fromTile=false){
    cancelDrag();
    const before=state.selected;state.selected=cp;
    if(buttons.has(before))tile(buttons.get(before),index.get(before));
    single();paint();revealSelection();
    if(fromTile&&matchMedia("(max-width:760px)").matches)$("station").scrollIntoView({block:"start"});
  }
  function step(dir){
    let list=glyphList(),i=list.findIndex(g=>g.cp===state.selected);
    if(!list.length){state.group=0;$("query").value="";gallery(false);list=glyphList();i=list.findIndex(g=>g.cp===state.selected)}
    choose(list[i<0?0:(i+dir+list.length)%list.length].cp);
  }
  function dots(pen,rows,u,v,color){
    pen.fillStyle=color;
    for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(M.at(rows,x,y))pen.fillRect(x+u,y+v,1,1);
  }
  function paint(){
    const p=state.project,rows=ghost||glyph().rows;
    const {advance,box}=M.metrics(p,rows);
    $("character").textContent=chars(state.selected);$("unicode").textContent=M.label(state.selected);
    $("dim").textContent=box?t.dim(box.pixels,advance):t.emptyGlyph;
    $("baseText").textContent=t.base(p.baseline);
    $("baselineRule").style.top=100*p.baseline/16+"%";
    ctx.fillStyle="#3a404b";ctx.fillRect(0,0,1024,1024);
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      ctx.fillStyle=M.at(rows,x,y)?palettes[0]:dark;
      ctx.fillRect(x*64+1,y*64+1,62,62);
    }
    if(keyboard&&document.activeElement===grid){
      ctx.strokeStyle="#ff814d";ctx.lineWidth=7;
      ctx.strokeRect(cursor[0]*64+5,cursor[1]*64+5,54,54);
    }
  }
  function specimen(){
    const p=state.project,lines=$("sample").value.split("\n");
    const unknown=new Set(),empty=new Set(),marks=[];
    let max=0;
    for(const [row,line] of lines.entries()){
      let x=0;
      for(const ch of line){
        const id=ch.codePointAt(0),g=index.get(id);
        if(!g){
          const width=p.mono?16+p.gap:p.space;
          if(ch!==" "){
            if(!M.validCode(id)||/\p{Variation_Selector}/u.test(ch))continue;
            unknown.add(ch);marks.push({x,y:row*18,missing:true});x+=p.mono?width:12+p.gap;
          }else x+=width;
          continue;
        }
        const rows=id===state.selected&&ghost?ghost:g.rows;
        if(!rows.some(Boolean)){unknown.add(ch);empty.add(id)}
        const m=M.metrics(p,rows);
        marks.push({rows,x:x+m.shift,y:row*18});x+=m.advance;
      }
      max=Math.max(max,x);
    }
    const w=proof.width,h=proof.height,ph=lines.length*18-2;
    const scale=Math.min(16,Math.floor(Math.min((w-128)/Math.max(1,max),(h-104)/ph))||Math.min((w-128)/Math.max(1,max),(h-104)/ph));
    const bg=palettes[state.color],color=state.reversed?bg:dark;
    paper.fillStyle=state.reversed?dark:bg;paper.fillRect(0,0,w,h);
    paper.save();paper.translate(64,Math.floor((h-ph*scale)/2));paper.scale(scale,scale);
    for(const q of marks){
      if(q.missing){
        paper.strokeStyle=color;paper.lineWidth=1;paper.strokeRect(q.x+1.5,q.y+1.5,9,10);
      }else dots(paper,q.rows,q.x,q.y,color);
    }
    paper.restore();
    const count=unknown.size-empty.size,remaining=M.limit-p.glyphs.length;
    $("coverage").hidden=!unknown.size;
    $("missing").textContent=t.missing+[...unknown].slice(0,12).join(" ")+(unknown.size>12?" …":"")+
      (count>remaining?t.capacity(remaining):"");
    $("addMissing").hidden=count===0;
    $("addMissing").disabled=count>remaining;
    $("addMissing").textContent=t.addMissing(count);
    $("drawNext").hidden=!empty.size;
    $("drawNext").textContent=t.drawNext(empty.size);
    [...$("colors").children].forEach((b,i)=>press(b,i===state.color));
    press($("invert"),state.reversed);
  }
  function metrics(){
    const p=state.project;
    press($("mono"),p.mono);press($("auto"),!p.mono);
    for(const prop of ["baseline","gap","space"]){
      const input=$(prop),v=p[prop];
      input.value=v;input.disabled=prop==="space"&&p.mono;
      input.style.setProperty("--progress",((v-Number(input.min))/(Number(input.max)-Number(input.min))*100)+"%");
      $(prop+"Out").textContent=(input.disabled?16+p.gap:v)+" px";
    }
  }
  function finishSlide(){
    if(!sliding)return;
    if(M.encode(state.project)!==sliding.data){history.push(M.decode(sliding.data),sliding.cp);version++}
    sliding=null;status();
  }
  function setupSliders(){
    for(const [prop,min,max] of [["baseline",4,16],["gap",0,8],["space",1,24]]){
      const input=el("input"),label=el("label"),out=el("output"),row=el("div","slider");
      input.type="range";input.id=prop;input.min=min;input.max=max;label.htmlFor=prop;
      out.id=prop+"Out";out.setAttribute("for",prop);
      const caption=el("span");caption.dataset.t=prop;label.append(caption,out);row.append(label,input);$("sliders").append(row);
      input.oninput=()=>{
        cancelDrag();
        if(!sliding)sliding={data:M.encode(state.project),cp:state.selected};
        state.project[prop]=Number(input.value);metrics();paint();specimen();
      };
      input.onchange=input.onblur=finishSlide;
    }
  }
  function tool(name){
    cancelDrag();state.tool=name;
    for(const b of document.querySelectorAll("[data-tool]"))press(b,b.dataset.tool===name);
  }
  function point(e){
    const r=grid.getBoundingClientRect();
    const cell=(value,length)=>Math.min(15,Math.max(0,Math.floor(value*16/length)));
    return [cell(e.clientX-r.left,r.width),cell(e.clientY-r.top,r.height)];
  }
  function cancelDrag(){
    if(!drag)return;
    const id=drag.id;drag=null;ghost=null;
    if(grid.hasPointerCapture(id))grid.releasePointerCapture(id);
    paint();specimen();
  }
  function dragTo(e){
    cursor=point(e);$("coord").textContent="X "+(cursor[0]+1)+"  /  Y "+(cursor[1]+1);
    if(!drag||drag.id!==e.pointerId)return;
    const {mode,origin,last,on}=drag;
    if(mode==="fill")return;
    if(mode==="draw"||mode==="erase")ghost=M.stroke(ghost,last,cursor,mode,on);
    else ghost=M.stroke(glyph().rows,origin,cursor,mode,on);
    drag.last=cursor;paint();specimen();
  }
  grid.oncontextmenu=e=>e.preventDefault();
  grid.onpointerdown=e=>{
    if(drag||![0,2].includes(e.button))return;
    e.preventDefault();grid.focus({preventScroll:true});keyboard=false;
    cursor=point(e);const mode=e.button===2?"erase":state.tool;
    const on=mode==="fill"?!M.at(glyph().rows,...cursor):mode!=="erase";
    drag={mode,last:cursor,origin:cursor,id:e.pointerId,on};
    grid.setPointerCapture(e.pointerId);
    ghost=M.stroke(glyph().rows,cursor,cursor,mode,on);paint();specimen();
  };
  grid.onpointermove=dragTo;
  grid.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    dragTo(e);const rows=ghost;drag=null;ghost=null;changeGlyph(rows);
    paint();specimen();
  };
  grid.onlostpointercapture=grid.onpointercancel=e=>{if(drag?.id===e.pointerId)cancelDrag()};
  grid.onpointerleave=()=>{$("coord").textContent=""};
  grid.onfocus=()=>{keyboard=true;paint()};
  grid.onblur=()=>{keyboard=false;paint()};
  function op(name){changeGlyph(M.transform(glyph().rows,name))}
  function translate(){
    t=words[lang];document.documentElement.lang=lang==="zh"?"zh-CN":"en";
    $("lang").textContent=lang==="zh"?"EN":"中文";$("lang").lang=lang==="zh"?"en":"zh-CN";
    document.querySelectorAll("[data-t]").forEach(n=>n.textContent=t[n.dataset.t]);
    document.querySelectorAll("[data-label]").forEach(n=>{
      const v=t[n.dataset.label];n.setAttribute("aria-label",v);if(n.tagName==="BUTTON")n.title=v;
    });
    $("query").placeholder=t.search;
    $("groups").replaceChildren(...[t.all,"A-Z","a-z","0-9","#+✦"].map((label,i)=>btn(label,()=>{
      state.group=i;$("query").value="";gallery(true);if(!buttons.has(state.selected))$("alphabet").scrollTop=0;
    })));
    $("colors").replaceChildren(...palettes.map((color,i)=>{
      const b=btn("",()=>{state.color=i;specimen()});b.style.background=color;
      b.title=t.colors[i];b.setAttribute("aria-label",t.colors[i]);return b;
    }));
    refresh();
  }
  function download(name,data,type){
    const a=el("a");a.download=name;
    a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  const stem=()=>state.project.family.replaceAll(" ","-")+"-Gridglyph";
  function save(){
    const data=M.encode(state.project);
    download(stem()+".gridglyph.json",data,"application/json");
    saved=data;status();
  }
  function png(){
    const name=stem()+".png";
    proof.toBlob(blob=>{if(blob)download(name,blob,"image/png");else toast(t.errors.write)},"image/png");
  }
  function sprite(){
    download(stem()+".svg",Font.sprite(state.project),"image/svg+xml");
  }
  let faceNumber=0;
  async function exportFont(){
    const p=state.project,id=++faceNumber,info=el("p","",t.pending),preview=el("div");
    preview.id="testFont";preview.hidden=true;
    const count=p.glyphs.filter(g=>!g.rows.some(Boolean)).length;
    const ttf=choice(t.font,".ttf",()=>download(stem()+".ttf",font,"font/ttf"));ttf.disabled=true;ttf.id="ttfBtn";
    const atlas=choice(t.atlas,".svg",sprite);atlas.id="svgBtn";
    show(t.export,el("p","",t.measure(p.glyphs.length,count)),preview,info,ttf,atlas,choice(t.poster,".png",png),choice(t.project,".json",save),el("p","",t.hint));
    let font;
    try{font=Font.build(p)}
    catch(e){info.textContent=t.errors[e.code]||t.errors.write;info.className="err";return}
    ttf.disabled=false;
    try{
      const face=await new FontFace("GlyphProof"+id,font).load();
      if(id!==faceNumber||!preview.isConnected||!modal.open)return;
      if(loaded)document.fonts.delete(loaded);
      loaded=face;document.fonts.add(face);preview.style.fontFamily=face.family;
      const supported=[...$("sample").value].filter(ch=>index.has(ch.codePointAt(0))||ch===" "||ch==="\n").join("").trim();
      preview.textContent=supported||p.glyphs.filter(g=>g.rows.some(Boolean)).slice(0,8).map(g=>chars(g.cp)).join("");
      preview.hidden=false;info.textContent=t.verified;
    }catch{info.textContent=t.browser;info.className="err"}
  }
  $("query").oninput=()=>{state.group=0;gallery(false);$("alphabet").scrollTop=0};
  $("query").onkeydown=e=>{if(e.key==="Enter"&&glyphList().length)choose(glyphList()[0].cp,true)};
  $("sample").oninput=specimen;
  function focusGlyph(cp){
    if(!buttons.has(cp)){state.group=0;$("query").value="";gallery(false)}
    choose(cp,true);
    grid.focus({preventScroll:true});
  }
  $("addMissing").onclick=()=>{
    const newGlyphs=M.blankGlyphs(state.project,$("sample").value);
    if(!newGlyphs.length)return;
    change(p=>{
      p.glyphs.push(...newGlyphs);
      p.glyphs.sort((a,b)=>a.cp-b.cp);
      state.selected=newGlyphs[0].cp;
    },true);
    focusGlyph(state.selected);
    toast(t.added(newGlyphs.length));
  };
  $("drawNext").onclick=()=>{
    const codes=[...new Set(Array.from($("sample").value,ch=>ch.codePointAt(0)))];
    const blanks=codes.filter(cp=>index.has(cp)&&!index.get(cp).rows.some(Boolean));
    if(blanks.length)focusGlyph(blanks[(blanks.indexOf(state.selected)+1)%blanks.length]);
  };
  $("lang").onclick=()=>{lang=lang==="zh"?"en":"zh";translate()};
  $("invert").onclick=()=>{state.reversed=!state.reversed;specimen()};
  $("auto").onclick=()=>change(p=>{p.mono=false});
  $("mono").onclick=()=>change(p=>{p.mono=true});
  $("undo").onclick=()=>restore(false);$("redo").onclick=()=>restore(true);
  $("previous").onclick=()=>step(-1);$("next").onclick=()=>step(1);
  $("copy").onclick=()=>{clipboard=glyph().rows.slice();status();toast(t.done)};
  $("paste").onclick=()=>{if(clipboard)changeGlyph(clipboard)};
  $("rename").onclick=()=>promptText(t.rename,t.nameHint,state.project.family,value=>{
    const checked=M.family(value.trim());change(p=>{p.family=checked});
  });
  $("add").onclick=()=>promptText(t.add,t.sample,"",value=>{
    const cp=M.code(value);
    if(!cp)throw {code:"code"};
    if(index.has(cp))throw {code:"duplicate"};
    if(index.size>=M.limit)throw {code:"count"};
    change(p=>{p.glyphs.push({cp,rows:M.blank()});p.glyphs.sort((a,b)=>a.cp-b.cp);state.selected=cp},true);
  });
  $("more").onclick=()=>{
    const remove=choice(t.remove,M.label(state.selected),()=>{
      if(index.size===1){body.append(el("p","err",t.one));return}
      ask(t.confirmRemove,()=>change(p=>{
        const i=p.glyphs.findIndex(g=>g.cp===state.selected);
        p.glyphs.splice(i,1);state.selected=p.glyphs[Math.min(i,p.glyphs.length-1)].cp;
      },true));
    },"danger");
    show(t.more,choice(t.copy,"",()=>{dismiss();$("copy").click()}),choice(t.clear,"",()=>{dismiss();op("clear")}),remove);
  };
  $("guide").onclick=()=>show(t.guide,...t.help.flatMap(([heading,copy])=>[el("h3","",heading),el("p","",copy)]));
  $("files").onclick=()=>show(t.file,
    choice(t.blank,"16 × 16",()=>{dismiss();safeLoad(()=>setProject(M.create()))}),
    choice(t.open,".json",()=>{dismiss();$("reader").click()}),
    choice(t.reset,t.resetHint,()=>{dismiss();safeLoad(()=>setProject(orchard()))}),
    choice(t.project,".json",()=>{dismiss();save()})
  );
  $("reader").onchange=async e=>{
    const file=e.target.files[0];e.target.value="";
    if(!file)return;
    const token=++readToken,rev=version;
    try{
      if(file.size>1048576)throw {code:"format"};
      const p=M.decode(new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()));
      if(token!==readToken||rev!==version||modal.open)return;
      safeLoad(()=>setProject(p));
    }catch(e){if(token===readToken)toast(t.errors[e.code]||t.errors.read)}
  };
  $("closeBtn").onclick=dismiss;
  modal.addEventListener("close",()=>{if(!modal.open&&loaded){document.fonts.delete(loaded);loaded=null}});
  $("export").onclick=exportFont;$("saveBtn").onclick=save;$("png").onclick=png;
  document.querySelectorAll("[data-op]").forEach(b=>b.onclick=()=>op(b.dataset.op));
  document.querySelectorAll("[data-tool]").forEach(b=>b.onclick=()=>tool(b.dataset.tool));
  document.addEventListener("keydown",e=>{
    if(modal.open||e.altKey||e.isComposing)return;
    if(e.key==="Escape"){cancelDrag();return}
    if(drag)return;
    const cmd=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
    if(cmd&&k==="s"){e.preventDefault();save();return}
    if(textBox())return;
    if(cmd&&(k==="z"||k==="y")){e.preventDefault();restore(e.shiftKey||k==="y");return}
    if(cmd)return;
    if(/^[1-5]$/.test(e.key)){tool(["draw","erase","fill","line","rect"][Number(k)-1]);return}
    if(k==="["||k==="]"){step(k==="["?-1:1);return}
    if(document.activeElement!==grid)return;
    const actions={arrowup:[0,-1,"up"],arrowdown:[0,1,"down"],arrowleft:[-1,0,"left"],arrowright:[1,0,"right"]};
    if(Object.hasOwn(actions,k)){
      e.preventDefault();keyboard=true;
      const [dx,dy,name]=actions[k];
      if(e.shiftKey)op(name);else cursor=[(cursor[0]+dx+16)%16,(cursor[1]+dy+16)%16];
      $("coord").textContent="X "+(cursor[0]+1)+"  /  Y "+(cursor[1]+1);paint();
    }else if(k===" "){
      e.preventDefault();keyboard=true;
      changeGlyph(M.stroke(glyph().rows,cursor,cursor,"draw",!M.at(glyph().rows,...cursor)));
    }
  });
  setupSliders();translate();
})(GlyphModel,GlyphFont,Orchard,GlyphWords);
