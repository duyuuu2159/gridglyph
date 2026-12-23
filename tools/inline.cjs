#!/usr/bin/env node
"use strict";
const fs=require("node:fs"), path=require("node:path");
const read=file=>fs.readFileSync(path.resolve(__dirname,"..",file),"utf8");
const usage="Usage: node tools/inline.cjs [--help | new-output.html]\n用法：指定一个尚不存在的 HTML 文件，将自动创建父目录。";
const args=process.argv.slice(2);
if(args.length===1&&["-h","--help"].includes(args[0])){console.log(usage);process.exit(0)}
if(args.length>1){console.error("gridglyph: 请只指定一个输出路径。 Expected at most one output path.\n"+usage);process.exit(2)}
const js=[];
const html=read("index.html")
  .replace(/<script defer src="(src\/\w+\.js)"><\/script>/g,(_,file)=>{
    const body=read(file).replace(/<\/script/gi,"<\\/script");
    js.push("<script>\n"+body+"\n</script>");
    return "";
  })
  .replace('<link rel="stylesheet" href="src/studio.css">',()=>"<style>\n"+read("src/studio.css")+"\n</style>")
  .replace("</body>",()=>js.join("\n")+"\n<!--\n"+read("LICENSE").replaceAll("--","—")+"\n-->\n</body>");
if(js.length!==5||html.includes('="src/'))throw Error("Expected one stylesheet and five local scripts");
const out=args.length?args[0]:"gridglyph.html";
if(!out||path.extname(out).toLowerCase()!==".html"){console.error("gridglyph: Choose a new .html path.\n"+usage);process.exit(2)}
try{
  fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});
  fs.writeFileSync(out,html,{flag:"wx"});
  console.log("Wrote",out,Buffer.byteLength(html),"bytes");
}catch(error){
  const reason=error.code==="EEXIST"?"目标已存在，请换名。 Destination already exists":"无法写入。 "+error.message;
  console.error("gridglyph:",reason,out);
  process.exitCode=2;
}
