"use strict";
const path=require("node:path"),fs=require("node:fs"),a=require("node:assert/strict");
const {chromium}=require("playwright-core"),{pathToFileURL}=require("node:url");
const M=require("../src/model.js"),F=require("../src/font.js"),orchard=require("../src/orchard.js");
const url=pathToFileURL(path.resolve(process.env.STUDIO_PATH||"index.html")).href;
const folder=path.resolve(process.env.QA_OUT||"dist/qa");
fs.mkdirSync(folder,{recursive:true});
const file=name=>path.join(folder,name);
const widths=[320,344,360,375,385,386,390,412,480,525,560,561,612,690,760,761,800,890,980,1010,1011,1024,1120,1121,1200,1320,1321,1366,1440,1570,1920];
const desktop={width:1440,height:960};
async function run(){
  const browser=await chromium.launch({executablePath:process.env.BROWSER_EXE,headless:true});
  const errors=[],remote=[],problems=[];
  try{
    async function page(touch=false){
      const ctx=await browser.newContext({locale:touch?"en-US":"zh-CN",hasTouch:touch,isMobile:touch,offline:true,
        viewport:touch?{width:390,height:844}:desktop,acceptDownloads:true});
      ctx.on("request",req=>{if(/^https?:/.test(req.url()))remote.push(req.url())});
      const p=await ctx.newPage();p.setDefaultTimeout(5800);
      if(touch)await p.addInitScript(()=>{for(const k of ["localStorage","sessionStorage"])Object.defineProperty(window,k,{get:()=>{throw Error("storage disabled")}})});
      p.on("pageerror",e=>errors.push(e.message));
      p.on("console",m=>{if(["warning","error"].includes(m.type()))errors.push(m.text())});
      await p.goto(url);return p;
    }
    const p=await page();
    const click=s=>p.click(s),type=(s,v)=>p.fill(s,v),shot=(n,fullPage=false)=>p.screenshot({path:file(n+".png"),fullPage});
    async function download(name,fn){
      const [dl]=await Promise.all([p.waitForEvent("download"),fn()]);
      await dl.saveAs(file(name));a.equal(await dl.failure(),null);return fs.readFileSync(file(name));
    }
    a.equal(await p.locator("#alphabet button").count(),121);
    for(const lang of ["zh","en"]){
      if(lang==="en")await click("#lang");
      await p.setViewportSize(desktop);await shot("desktop-"+lang,true);
      for(const width of widths){
        await p.setViewportSize({width,height:width<760?845:800});
        const defects=await p.evaluate(()=>{
          const problems=[];
          if(document.documentElement.scrollWidth>innerWidth)problems.push("viewport");
          for(const item of document.querySelectorAll(".top,.nav,.heading,.panel,#shortcuts,#tools,.tones,.slider label,#groups,button:not([data-cp]),.readout")){
            if(!item.clientWidth)continue;
            if(item.scrollWidth>item.clientWidth+3)problems.push([item.id||item.className||item.tagName,item.scrollWidth-item.clientWidth]);
          }
          const cards=Array.from(document.querySelectorAll("#alphabet button"),n=>n.getBoundingClientRect());
          for(let i=0;i<cards.length;i++){
            const r=cards[i];
            for(let j=i+1;j<cards.length&&cards[j].top<r.bottom-1;j++){
              const q=cards[j];
              if(q.right>r.left+1&&q.left<r.right-1)problems.push("overlapping glyph buttons");
            }
          }
          const board=document.querySelector("#grid").getBoundingClientRect();
          if(Math.abs(board.width-board.height)>1||board.width<263)problems.push("square board");
          return problems;
        });
        if(defects.length)problems.push([lang,width,defects]);
        if(width===390&&lang==="zh")await shot("mobile-zh");
      }
    }
    a.deepEqual(problems,[]);
    await p.setViewportSize(desktop);await click("#lang");
    await type("#sample","龘龘齉🪷 A");a.match(await p.innerText("#addMissing"),/3/);
    await click("#addMissing");a.equal(await p.innerText("#total"),"124");
    a.equal(await p.innerText("#character"),"龘");a.ok(!await p.isVisible("#addMissing"));
    await click("#drawNext");a.equal(await p.innerText("#character"),"齉");
    await click("#undo");a.equal(await p.innerText("#total"),"121");a.equal(await p.innerText("#character"),"A");
    await click("#redo");a.equal(await p.innerText("#total"),"124");await click("#undo");
    await type("#sample","Aloha,\nType!");
    const initial=orchard();
    const original=await download("orchard.gridglyph.json",()=>click("#saveBtn"));
    a.equal(original.toString(),M.encode(initial));
    const png=await download("specimen.png",()=>click("#png"));
    a.equal(png.readUInt32BE(16),1280);a.equal(png.readUInt32BE(20),720);
    await click("#export");await p.waitForSelector("#testFont:visible");
    await shot("font-preview");
    const real=await p.evaluate(()=>[...document.fonts].map(f=>f.status));a.deepEqual(real,["loaded"]);
    const ttf=await download("orchard.ttf",()=>click("#ttfBtn"));
    a.deepEqual(ttf,Buffer.from(F.build(initial)));
    const svg=await download("orchard.svg",()=>click("#svgBtn"));a.equal(svg.toString(),F.sprite(initial));
    await p.keyboard.press("Escape");
    const sprite=await p.context().newPage();await sprite.goto(pathToFileURL(file("orchard.svg")).href);
    a.equal(await sprite.locator("path").count(),121);a.equal(await sprite.locator("script").count(),0);await sprite.close();
    await type("#query","U+1F331");a.equal(await p.locator("#alphabet button").count(),1);
    await p.locator("#alphabet button").first().click();a.equal(await p.innerText("#character"),"🌱");
    await p.locator("#groups button").nth(1).click();a.equal(await p.locator("#alphabet button").count(),26);
    await click('[data-cp="65"]');await click("#copy");await click("#next");
    a.equal(await p.innerText("#character"),"B");
    await click("#paste");a.match(await p.innerText("#dim"),/^92 /);
    await p.keyboard.press("Control+z");a.doesNotMatch(await p.innerText("#dim"),/^92 /);
    await p.keyboard.press("Control+Shift+z");a.match(await p.innerText("#dim"),/^92 /);
    await click("#undo");await click("#add");
    await type("#body input","A");await p.keyboard.press("Enter");a.ok(await p.isVisible("#body .err"));
    await type("#body input","U+03A9");await p.keyboard.press("Enter");
    a.equal(await p.innerText("#character"),"Ω");a.equal(await p.innerText("#total"),"122");
    await click("#rename");await type("#body input","测试 Omega");await p.keyboard.press("Enter");
    a.equal(await p.innerText("#family"),"测试 Omega");
    const region=await p.locator("#grid").boundingBox();
    const pos=(x,y)=>[region.x+(x+.5)*region.width/16,region.y+(y+.5)*region.height/16];
    async function drag(from,to){
      await p.mouse.move(...pos(...from));await p.mouse.down();
      await p.mouse.move(...pos(...to),{steps:11});await p.mouse.up();
    }
    await click('[data-tool="rect"]');await drag([2,2],[10,10]);a.match(await p.innerText("#dim"),/^32 /);
    await click('[data-tool="fill"]');await p.mouse.click(...pos(5,5));a.match(await p.innerText("#dim"),/^81 /);
    await p.mouse.click(...pos(8,8),{button:"right"});a.match(await p.innerText("#dim"),/^80 /);
    await click('[data-tool="line"]');await drag([11,11],[15,15]);a.match(await p.innerText("#dim"),/^85 /);
    await click('[data-op="rotate"]');await click('[data-op="flipX"]');await click('[data-op="flipY"]');
    await p.focus("#grid");await p.keyboard.press("ArrowRight");await p.keyboard.press("Space");
    a.doesNotMatch(await p.innerText("#dim"),/^85 /);
    await p.keyboard.press("Control+z");
    await click("#mono");a.ok(await p.isDisabled("#space"));await p.focus("#baseline");await p.keyboard.press("ArrowLeft");
    a.equal(await p.inputValue("#baseline"),"12");
    await click("#auto");await p.focus("#gap");await p.keyboard.press("ArrowRight");
    a.equal(await p.inputValue("#gap"),"3");
    await type("#sample","Ω Type \n🥑");a.match(await p.innerText("#missing"),/🥑/);
    await p.locator("#colors button").nth(1).click();await click("#invert");
    const changed=await download("changed.gridglyph.json",()=>p.keyboard.press("Control+s"));
    const edit=M.decode(changed.toString());a.equal(edit.glyphs.length,122);a.equal(edit.baseline,12);a.equal(edit.gap,3);
    a.equal(M.bounds(edit.glyphs.find(g=>g.cp===937).rows).pixels,85);
    await click("#export");await p.waitForSelector("#testFont:visible");a.match(await p.innerText("#testFont"),/Ω/);
    a.deepEqual(await download("changed.ttf",()=>click("#ttfBtn")),Buffer.from(F.build(edit)));
    await click("#closeBtn");
    await click("#more");await click("#body .danger");await click("#body .primary");a.equal(await p.innerText("#total"),"121");
    await click("#undo");a.equal(await p.innerText("#total"),"122");
    await click("#files");await p.locator("#body button").first().click();a.equal(await p.innerText("#total"),"1");
    await click("#export");a.ok(await p.isDisabled("#ttfBtn"));await click("#closeBtn");
    await p.setInputFiles("#reader",{name:"bad.json",mimeType:"application/json",buffer:Buffer.from('{"invalid":true}')});
    await p.waitForSelector("#toast:visible");a.equal(await p.innerText("#total"),"1");
    await p.setInputFiles("#reader",file("changed.gridglyph.json"));
    await p.waitForFunction(()=>document.querySelector("#total").textContent==="122");
    a.equal(await p.innerText("#family"),"测试 Omega");
    await click('[data-op="clear"]');await click("#files");await p.locator("#body button").nth(2).click();
    await p.locator("#body .dialogActions button").first().click();a.equal(await p.innerText("#total"),"122");
    await click("#guide");a.match(await p.innerText("#body"),/512/);await p.keyboard.press("Escape");
    const mobile=await page(true);
    await mobile.tap('[data-op="clear"]');await mobile.tap("#grid");a.match(await mobile.innerText("#dim"),/^1 pixel ·/);
    await mobile.tap("#undo");a.equal(await mobile.innerText("#dim"),"Empty");
    await mobile.tap("#redo");await mobile.tap("#export");
    await mobile.waitForSelector("#testFont:visible");a.ok(await mobile.evaluate(()=>document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth));
    await mobile.tap("#closeBtn");await mobile.tap('[data-cp="66"]');a.equal(await mobile.innerText("#character"),"B");
    a.deepEqual(remote,[]);a.deepEqual(errors,[]);
    console.log("PASS: "+widths.length+" widths × 2 languages; no overlapping tiles, touch, keyboard and drag editing, Unicode import, undo/redo, malformed input, live FontFace, exact TTF, SVG, project and PNG downloads. No HTTP or runtime errors.");
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
