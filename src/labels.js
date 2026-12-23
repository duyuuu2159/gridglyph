(function(root){
  "use strict";
  root.GlyphWords={
    en:{
      title:"Pixel type foundry",file:"File",guide:"Guide",save:"Save project",rename:"Rename typeface",export:"Export font",
      glyphs:"Characters",add:"Add character",search:"Find glyph or U+…",all:"All",nothing:"No matches. Press + to add a character.",
      previous:"Previous character",next:"Next character",undo:"Undo",redo:"Redo",more:"Character menu",draw:"Draw",erase:"Erase",fill:"Fill",line:"Line",rect:"Box",
      flipX:"Flip horizontally",flipY:"Flip vertically",rotate:"Rotate clockwise",grid:"Draw on the 16 by 16 grid",baseline:"Baseline",gap:"Letter gap",space:"Space width",
      nudge:"Move",left:"Shift left",right:"Shift right",up:"Shift up",down:"Shift down",copy:"Copy",paste:"Paste",clear:"Clear",
      shortcut:"Arrows move the cursor. Space toggles a pixel. Shift + arrows moves the glyph. Ctrl or Command + Z undoes the last action.",
      jump:"Browse characters ↓",proof:"Live specimen",type:"Edit specimen text",invert:"Invert",metrics:"Font settings",auto:"Proportional",mono:"Monospace",
      offline:"Local only. Save a project before closing.",close:"Close",dim:(n,w)=>n+(n===1?" pixel · ":" pixels · ")+w+" px advance",base:n=>"Baseline "+n+" px",
      colors:["Lime","Amber","Lilac","Coral","Chalk"],emptyGlyph:"Empty",blank:"New typeface",open:"Open project",reset:"Load Orchard Pixel",
      resetHint:"121 editable glyphs",cancel:"Cancel",go:"Apply",remove:"Remove character",discard:"Replace the unsaved typeface?",confirm:"Continue",
      confirmRemove:"Remove this character? You can undo this.",one:"Keep at least one character in the project.",done:"Copied into the local character clipboard.",
      sample:"Type a single character or a Unicode value like U+03A9. Space is controlled by its own slider.",
      nameHint:"1–48 units. Use letters, numbers, spaces, dots, hyphens or underscores. Start and end with a letter or number.",
      addMissing:n=>"Add "+n+" blank glyph"+(n===1?"":"s"),drawNext:n=>"Edit blank ("+n+")",
      added:n=>n+" blank glyph"+(n===1?"":"s")+" added. Undo removes the batch.",
      capacity:n=>" · Only "+n+" slots left. Shorten the specimen to add the entire batch.",
      missing:"Not drawn: ",pending:"Checking the generated typeface…",verified:"This preview uses the TrueType file just built in your browser.",
      browser:"The browser could not load the font for preview.",font:"TrueType font",atlas:"SVG sprite sheet",poster:"PNG specimen",project:"Editable project",hint:"Keep the project JSON for future edits. Only the typeface and metrics are saved, not the preview colors or text.",
      measure:(n,empty)=>n+" characters · "+empty+" empty · plus space and a missing character.",
      errors:{family:"Check the family name.",code:"Use one visible character or a valid code point.",duplicate:"This character is already in the typeface.",count:"Choose 1–512 characters.",metrics:"Invalid font metrics.",format:"Expected a Gridglyph/1 JSON project (up to 1 MiB).",pixels:"This character has invalid bitmap data.",empty:"Draw at least one pixel before exporting a font.",read:"Cannot read the project. Current work kept.",write:"The file could not be generated."},
      help:[
        ["Start with a letter","Choose a tile or search by character or U+ value. Draw with a mouse or finger. Right-drag to erase; Fill toggles the contiguous area. Lines and boxes are drawn on release. Arrow buttons shift the shape and discard pixels that cross the edge."],
        ["Build a character set","Paste your text into the live specimen. Add all missing characters as blank slots in one edit. Use Edit blank to visit undrawn slots. Undo removes the batch before you start drawing."],
        ["Work from the keyboard","Focus the canvas, move with arrows and toggle one pixel with Space. Hold Shift with arrows to shift the glyph. Keys 1–5 select tools; [ and ] change letters. Ctrl / ⌘ + Z undoes, Shift + Z with the same modifier redoes. Ctrl / ⌘ + S saves."],
        ["Tune the rhythm","The orange line is the baseline. Proportional spacing trims blank side columns before adding a gap. Monospace preserves the grid position and uses one width for every character including space. A blank glyph in proportional mode uses the space width."],
        ["Export and reuse","Preview colors and specimen text affect PNG only. The TTF is a single-weight outline font, not a color font. SVG cells are 16 × 16 in code-point order, 12 per row. No kerning, shaping or multi-character sequences. For a new design, give it a distinct family name."],
        ["Stay in control","The app never installs fonts, uploads data or saves in the background. Download a project before closing. A project can contain up to 512 characters. Use only work you have rights to publish."]
      ]},
    zh:{
      title:"像素字库工坊",file:"文件",guide:"指南",save:"保存工程",rename:"重命名字体",export:"导出字体",
      glyphs:"字形库",add:"添加字符",search:"查找字符或 U+ 编码",all:"全部",nothing:"没有匹配字符，点 + 可以添加。",
      previous:"上一个字符",next:"下一个字符",undo:"撤销",redo:"重做",more:"字形菜单",draw:"画笔",erase:"橡皮",fill:"填充",line:"直线",rect:"矩形",
      flipX:"水平翻转",flipY:"垂直翻转",rotate:"顺时针旋转",grid:"在 16 × 16 网格绘制字形",baseline:"基线",gap:"字间距",space:"空格宽度",
      nudge:"平移",left:"左移",right:"右移",up:"上移",down:"下移",copy:"复制",paste:"粘贴",clear:"清空",
      shortcut:"方向键移动光标，空格切换像素。Shift 加方向键移动字形。Ctrl 或 Command 加 Z 撤销。",
      jump:"浏览字形库 ↓",proof:"实时字样",type:"编辑预览文字",invert:"反色",metrics:"字体设置",auto:"按字形宽度",mono:"等宽",
      offline:"仅在本机运行，离开前请保存工程。",close:"关闭",dim:(n,w)=>n+" 个像素 · 步进 "+w+" px",base:n=>"基线 "+n+" px",
      colors:["青柠","琥珀","淡紫","珊瑚","白垩"],emptyGlyph:"空字形",blank:"新建字体",open:"打开工程",reset:"载入 Orchard Pixel",
      resetHint:"121 个可编辑字形",cancel:"取消",go:"确认",remove:"删除字符",discard:"要替换未保存的字体吗？",confirm:"继续",
      confirmRemove:"确定删除这个字符？删除后可撤销。",one:"请至少保留一个字符。",done:"已复制到字形剪贴板。",
      sample:"输入一个字符，或 U+03A9 这样的 Unicode 编码。空格宽度可单独调整。",
      nameHint:"1 至 48 个 UTF-16 单元。可用文字、数字、空格、点、连字符或下划线，以文字或数字开头和结尾。",
      addMissing:n=>"补建 "+n+" 个空字形",drawNext:n=>"定位空字形（"+n+"）",
      added:n=>"已补建 "+n+" 个空字形。可一次撤销本批。",
      capacity:n=>" · 仅余 "+n+" 个名额。请缩短字样后再整批添加。",
      missing:"尚未绘制：",pending:"正在检查新字体…",verified:"上面的字样由刚刚生成的 TrueType 字体渲染。",
      browser:"此浏览器无法加载生成的字体进行预览。",font:"TrueType 字体",atlas:"SVG 字形图集",poster:"PNG 字样海报",project:"可编辑工程",
      hint:"后续编辑请保留工程 JSON。工程保存字形及字体参数，不保存预览配色或文字。",measure:(n,empty)=>n+" 个字符，其中空字形 "+empty+" 个。另含空格和缺字标记。",
      errors:{family:"请检查字体名称。",code:"请输入一个可见字符或有效码位。",duplicate:"字库已有此字符。",count:"每个工程支持 1 至 512 个字符。",metrics:"字体参数不正确。",format:"请选择 Gridglyph/1 格式的工程，文件不超过 1 MiB。",pixels:"字形位图数据不正确。",empty:"请至少绘制一个像素后再导出字体。",read:"无法打开该工程，现有内容已保留。",write:"无法生成文件。"},
      help:[
        ["从一个字开始","点选字符，或按字符、U+ 编码查找。鼠标和触摸都能绘制，按住右键擦除。填充可切换连通区的颜色，直线与矩形在抬手时生效。平移时超出网格的像素会被裁掉。"],
        ["从字样建字库","把一段话粘贴到实时字样里，点击「补建」一次添加缺少的空字形，不覆盖已有笔画。点击「定位空字形」继续画下一个字。开始画之前，一次撤销就能移除本批。"],
        ["键盘操作","聚焦画布后用方向键移动光标，空格切换像素。Shift 加方向键平移字形。数字 1 至 5 切换工具，左右方括号切换字符。Ctrl / ⌘ + Z 撤销，加 Shift 重做。Ctrl / ⌘ + S 保存工程。"],
        ["调节字距","橙线为基线。按字形宽度排版时，会先裁去两侧空白，再加上字间距。等宽保留字符在画布中的位置，所有字符与空格等宽。非等宽模式下，空字形使用空格宽度。"],
        ["导出与复用","配色和示例文字只影响 PNG。TTF 是单一字重的轮廓字体，不是彩色字体。SVG 按码位顺序每行排 12 个字，格宽高各 16 单位。不含字偶距、复杂文字整形或多字符序列。改造后建议使用新字体名。"],
        ["自己保管作品","应用不会安装字体、上传或自动保存。关闭前请下载工程。每个工程最多 512 个字符。请只发布您有权使用的内容。"]
      ]}
  };
})(globalThis);
