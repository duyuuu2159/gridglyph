#!/usr/bin/env node
"use strict";
const fs=require("node:fs"),path=require("node:path"),M=require("../src/model.js"),Font=require("../src/font.js");
const usage="gridglyph PROJECT.gridglyph.json OUTPUT.ttf|OUTPUT.svg";
const args=process.argv.slice(2);
try{
  if(args.length===1&&["-h","--help"].includes(args[0]))console.log(usage);
  else{
    if(args.length!==2||!/\.(ttf|svg)$/i.test(args[1]))throw Error(usage);
    const stat=fs.statSync(args[0]);
    if(!stat.isFile()||stat.size>1048576)throw Error("Expected a project file no larger than 1 MiB");
    const text=new TextDecoder("utf-8",{fatal:true}).decode(fs.readFileSync(args[0]));
    const p=M.decode(text);
    const data=/\.ttf$/i.test(args[1])?Font.build(p):Font.sprite(p);
    const out=path.resolve(args[1]);
    fs.mkdirSync(path.dirname(out),{recursive:true});
    fs.writeFileSync(out,data,{flag:"wx"});
    console.log(p.family+" / "+p.glyphs.length+" characters / "+Buffer.byteLength(data)+" bytes");
  }
}catch(e){
  console.error("Gridglyph:",e.code==="EEXIST"?"Destination already exists":e.message);
  process.exitCode=2;
}
