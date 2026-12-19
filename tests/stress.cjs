"use strict";
const {strict:assert}=require("node:assert"),fs=require("node:fs"),path=require("node:path");
const M=require("../src/model.js"),F=require("../src/font.js");
const dir=path.resolve(process.argv[2]||"dist/stress");
fs.mkdirSync(dir,{recursive:true});
let seed=4912;
function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed>>>16}
for(const [id,base,gap,mono] of [["proportional",4,1,false],["mono",16,8,true]]){
  const project=M.create("星格字库 "+id);
  Object.assign(project,{baseline:base,gap,mono,space:19});
  project.glyphs=Array.from({length:M.limit},(_,i)=>{
    const rows=Array.from({length:16},(_,j)=>i===0?(j%2?0x5555:0xaaaa):i===1?65535:i===2?0:i===3?1<<j:rand());
    return {cp:i===M.limit-1?0x10fffd:0xe000+i,rows};
  });
  const font=F.build(project);
  const data=M.encode(project);
  assert.deepEqual(font,F.build(M.decode(data)));
  fs.writeFileSync(path.join(dir,id+".ttf"),font);
  fs.writeFileSync(path.join(dir,id+".json"),data);
  console.log(id,project.glyphs.length,font.length,"bytes");
}
