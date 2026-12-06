import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
const dir=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../docs/diagrams');
const deps=path.join(dir,'node_modules');
const source=await fs.readFile(path.join(dir,'goal-loop.mmd'),'utf8');
const annotations=JSON.parse(await fs.readFile(path.join(dir,'goal-loop.annotations.json'),'utf8'));
const server=http.createServer(async(req,res)=>{
 try {
  if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta charset="utf-8"></head><body><div id="render"></div></body></html>');return;}
  const file=path.resolve(deps,'.'+decodeURIComponent(req.url.split('?')[0]));
  if(!file.startsWith(deps+'/')){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',file.endsWith('.js')||file.endsWith('.mjs')?'text/javascript':'application/octet-stream');res.end(await fs.readFile(file));
 }catch {res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const browser=await chromium.launch({headless:true,channel:'chrome'});
try {
 const page=await browser.newPage({viewport:{width:1600,height:1200},deviceScaleFactor:1});
 await page.goto(`http://127.0.0.1:${server.address().port}`);
 const result=await page.evaluate(async({source,annotations})=>{
  const {default:mermaid}=await import('/mermaid/dist/mermaid.esm.min.mjs');
  mermaid.initialize({startOnLoad:false,theme:'base',securityLevel:'strict',themeVariables:{fontFamily:'Arial, sans-serif',fontSize:'16px',background:'#ffffff'},flowchart:{htmlLabels:false,useMaxWidth:false,nodeSpacing:72,rankSpacing:48,curve:'basis',padding:18}});
  const rendered=await mermaid.render('goalLoop',source);
  const host=document.getElementById('render'); host.innerHTML=rendered.svg;
  await document.fonts.ready;
  const native=host.querySelector('svg');
  const serialize=node=>new XMLSerializer().serializeToString(node);
  const original=serialize(native);
  const vb=native.viewBox.baseVal;
  const originalViewBox={x:vb.x,y:vb.y,width:vb.width,height:vb.height};
  const nodeRects=[];
  for(const node of native.querySelectorAll('g.node')){
   const b=node.getBBox(),m=native.getScreenCTM().inverse().multiply(node.getScreenCTM());
   const points=[[b.x,b.y],[b.x+b.width,b.y+b.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
   nodeRects.push({id:node.id,x:points[0].x,y:points[0].y,w:points[1].x-points[0].x,h:points[1].y-points[0].y});
  }
  const ns='http://www.w3.org/2000/svg';
  const el=(tag,attrs={},text)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
  const outer=el('svg',{xmlns:ns,role:'img','aria-labelledby':'diagram-title diagram-description'});
  outer.append(el('title',{id:'diagram-title'},annotations.title),el('desc',{id:'diagram-description'},'Goal Loop control flow with external badges indicating fresh conversations, the continuing main assessor and deterministic code.'));
  const left=30,top=196,right=380,bottom=100;
  const width=vb.width+left+right,height=vb.height+top+bottom;
  outer.setAttribute('viewBox',`0 0 ${width} ${height}`);outer.setAttribute('width',width);outer.setAttribute('height',height);
  outer.append(el('rect',{width,height,fill:'#ffffff'}));
  outer.append(el('text',{x:30,y:37,'font-size':28,'font-family':'Arial, sans-serif','font-weight':700,fill:'#172b42'},annotations.title));
  outer.append(el('text',{x:30,y:65,'font-size':14,'font-family':'Arial, sans-serif',fill:'#526275'},annotations.subtitle));
  const originalHolder=el('g',{'data-layer':'original-mermaid',transform:`translate(${left-vb.x} ${top-vb.y})`});
  // Embed an exact clone: no generated node, edge, style or layout is edited.
  originalHolder.append(native.cloneNode(true));outer.append(originalHolder);
  // Nested SVG coordinates start at its viewBox origin, so the holder translation is left/top.
  originalHolder.setAttribute('transform',`translate(${left} ${top})`);
  const layer=el('g',{'data-layer':'external-annotations','font-family':'Arial, sans-serif'});outer.append(layer);
  const colors={fresh:{fill:'#ffffff',stroke:'#8995a5',text:'#304158',symbol:'✦'},continuing:{fill:'#ffffff',stroke:'#8995a5',text:'#304158',symbol:'↩'},dependent:{fill:'#ffffff',stroke:'#8995a5',text:'#304158',symbol:'?'},code:{fill:'#ffffff',stroke:'#8995a5',text:'#304158',symbol:'⚙'}};
  const obstacles=[...native.querySelectorAll('g.node,g.edgeLabel')].map(e=>{const b=e.getBBox(),m=native.getScreenCTM().inverse().multiply(e.getScreenCTM());const p=new DOMPoint(b.x,b.y).matrixTransform(m);return{x:p.x-vb.x,y:p.y-vb.y,w:b.width,h:b.height};});
  for(const edge of native.querySelectorAll('path.flowchart-link')){const m=native.getScreenCTM().inverse().multiply(edge.getScreenCTM());const length=edge.getTotalLength();for(let at=0;at<=length;at+=8){const p=edge.getPointAtLength(at).matrixTransform(m);obstacles.push({x:p.x-vb.x-2,y:p.y-vb.y-2,w:4,h:4});}}
  const placed=[];const overlaps=(a,b)=>a.x<b.x+b.w+5&&a.x+a.w+5>b.x&&a.y<b.y+b.h+5&&a.y+a.h+5>b.y;
  const placements=[];
  for(const[id,a]of Object.entries(annotations.nodes)){
   const n=nodeRects.find(n=>n.id.includes('-flowchart-'+id+'-'));if(!n)throw Error('Node missing: '+id+'; found '+JSON.stringify(nodeRects));
   const x=n.x-vb.x,y=n.y-vb.y,c=colors[a.kind],bw=26,bh=24;
   const badge={x:x+n.w-bw+12,y:y-bh/2,w:bw,h:bh};
   placed.push(badge);
   const labelWidth=325;
   let label={x:x+n.w+20,y:y+17,w:labelWidth,h:42};
   if([...obstacles,...placed].some(o=>overlaps(label,o)))label={x:vb.width+24,y:y+27,w:labelWidth,h:42};
   while(placed.some(o=>overlaps(label,o)))label.y+=12;
   placed.push(label);
   const group=el('g',{'data-node':id});
   if(label.x>=vb.width){group.append(el('path',{d:`M ${left+x+n.w+5} ${top+y+n.h/2} L ${left+label.x-9} ${top+label.y+8}`,fill:'none',stroke:'#b5c0cd','stroke-width':1,'stroke-dasharray':'3 4'}));}
   group.append(el('rect',{x:left+badge.x,y:top+badge.y,width:bw,height:bh,rx:12,fill:c.fill,stroke:c.stroke}));
   group.append(el('text',{x:left+badge.x+bw/2,y:top+badge.y+17,'text-anchor':'middle','font-size':16,'font-weight':700,fill:c.text},c.symbol));
   a.lines.forEach((line,i)=>group.append(el('text',{x:left+label.x,y:top+label.y+i*18,'font-size':i?11.5:12.5,'font-weight':i?400:600,fill:i?'#617083':'#304158'},line)));
   layer.append(group);placements.push({id,badge,label});
  }
  const footerY=top+vb.height+37;
  layer.append(el('line',{x1:30,y1:footerY-19,x2:width-30,y2:footerY-19,stroke:'#dce2e9'}));
  const roles=[['#b8d1fb','#4674bd','Main assessor'],['#d7bdf4','#8a59bc','Independent checker'],['#a9deca','#3d8b70','Implementation worker'],['#f4f5f7','#8b95a3','Runtime / control flow']];
  layer.append(el('text',{x:30,y:92,'font-size':11,'font-weight':700,fill:'#617083'},'COLOR = WHO DOES THE WORK'));
  roles.forEach(([fill,stroke,label],i)=>{const x=30+i*240;layer.append(el('rect',{x,y:104,width:16,height:16,rx:3,fill,stroke}));layer.append(el('text',{x:x+24,y:117,'font-size':12,fill:'#304158'},label));});
  layer.append(el('text',{x:30,y:145,'font-size':11,'font-weight':700,fill:'#617083'},'SYMBOL = CONVERSATION POLICY'));
  const symbols=[['✦','Fresh conversation'],['↩','Continuing conversation'],['?','Provider-dependent context'],['⚙','Code; no conversation']];
  symbols.forEach(([symbol,label],i)=>{const x=30+i*240;layer.append(el('text',{x,y:169,'font-size':17,fill:'#304158'},symbol));layer.append(el('text',{x:x+27,y:167,'font-size':12,fill:'#304158'},label));});
  layer.append(el('text',{x:30,y:footerY,'font-size':11,fill:'#6c7888'},'Workers start fresh each round. Checker context depends on the provider. Blue steps share the main assessor.'));
  layer.append(el('text',{x:30,y:footerY+20,'font-size':11,fill:'#6c7888'},'Normal path shown. Cancellation, provider waits and recovery branches are omitted.'));
  layer.append(el('text',{x:30,y:footerY+40,'font-size':11,fill:'#6c7888'},'Continuing is the default policy; context reconstruction may replace saved conversation history.'));
  const intact=serialize(originalHolder.firstChild)===original;
  return {original,svg:serialize(outer),placements,originalViewBox,intact,width,height};
 },{source,annotations});
 if(!result.intact)throw Error('Original Mermaid SVG changed');
 await fs.writeFile(path.join(dir,'goal-loop.original.svg'),result.original);
 await fs.writeFile(path.join(dir,'goal-loop.svg'),result.svg);
 console.log(JSON.stringify({output:dir,width:result.width,height:result.height,originalPreserved:result.intact}));
}finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
