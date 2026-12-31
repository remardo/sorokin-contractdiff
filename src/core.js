import {diffArrays} from 'diff';
export const MAX_CHARS=100000, MAX_LINES=5000, MAX_FILE=5*1024*1024;
export function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
export function validateText(text){if(typeof text!=='string')throw new Error('Ожидается текст.');if(text.length>MAX_CHARS)throw new Error('Не больше 100 000 символов в каждой версии.');if(text.split('\n').length>MAX_LINES)throw new Error('Не больше 5 000 строк в каждой версии.');if(text.includes('\0'))throw new Error('Файл содержит двоичные данные. Загрузите TXT в кодировке UTF-8 или DOCX.');return text.replace(/\r\n?/g,'\n').replace(/^\uFEFF/,'');}
export function normalized(value,options={}){let s=value;if(options.ignoreSpace)s=s.replace(/[\t \u00a0]+/g,' ').trim();if(options.ignoreCase)s=s.toLocaleLowerCase('ru');return s;}
function highlighted(oldText,newText,options){
 const tokenize=s=>s.match(/[\p{L}\p{N}_]+|[\t \u00a0]+|\n|[^\p{L}\p{N}_\s]|\s/gu)||[];
 const a=tokenize(oldText),b=tokenize(newText);
 const fine=oldText.length+newText.length<=20000?diffArrays(a,b,{comparator:(x,y)=>normalized(x,options)===normalized(y,options),timeout:80,maxEditLength:1000}):null;
 if(!fine)return {oldHTML:`<del>${escapeHTML(oldText)}</del>`,newHTML:`<ins>${escapeHTML(newText)}</ins>`};
 let oldIndex=0,newIndex=0,oldHTML='',newHTML='';
 for(const change of fine){if(change.removed){oldHTML+=`<del>${escapeHTML(a.slice(oldIndex,oldIndex+change.count).join(''))}</del>`;oldIndex+=change.count;}else if(change.added){newHTML+=`<ins>${escapeHTML(b.slice(newIndex,newIndex+change.count).join(''))}</ins>`;newIndex+=change.count;}else{oldHTML+=escapeHTML(a.slice(oldIndex,oldIndex+change.count).join(''));newHTML+=escapeHTML(b.slice(newIndex,newIndex+change.count).join(''));oldIndex+=change.count;newIndex+=change.count;}}
 return {oldHTML,newHTML};
}
export function compareTexts(oldText,newText,options={}){
 oldText=validateText(oldText);newText=validateText(newText);
 if(!oldText.trim()&&!newText.trim())throw new Error('Добавьте текст хотя бы в одну версию.');
 const a=oldText===''?[]:oldText.split('\n'),b=newText===''?[]:newText.split('\n');
 const changes=diffArrays(a,b,{comparator:(x,y)=>normalized(x,options)===normalized(y,options),timeout:3000,maxEditLength:10000});
 if(!changes)throw new Error('Слишком много различий. Сравните документ частями.');
 const blocks=[];let oldIndex=0,newIndex=0;
 for(let i=0;i<changes.length;i++){
  const c=changes[i];
  if(!c.added&&!c.removed){blocks.push({type:'same',old:a.slice(oldIndex,oldIndex+c.count).join('\n'),new:b.slice(newIndex,newIndex+c.count).join('\n')});oldIndex+=c.count;newIndex+=c.count;continue;}
  const block={type:'change',old:'',new:'',oldLine:oldIndex+1,newLine:newIndex+1};const removed=[],added=[];
  while(i<changes.length&&(changes[i].added||changes[i].removed)){const d=changes[i];if(d.removed){removed.push(...a.slice(oldIndex,oldIndex+d.count));oldIndex+=d.count;}else{added.push(...b.slice(newIndex,newIndex+d.count));newIndex+=d.count;}i++;}i--;
  block.old=removed.join('\n');block.new=added.join('\n');block.kind=!removed.length?'added':!added.length?'removed':'modified';
  Object.assign(block,highlighted(block.old,block.new,options));
  blocks.push(block);
 }
 const changed=blocks.filter(b=>b.type==='change');
 return {blocks,counts:{total:changed.length,added:changed.filter(b=>b.kind==='added').length,removed:changed.filter(b=>b.kind==='removed').length,modified:changed.filter(b=>b.kind==='modified').length},options:{ignoreCase:!!options.ignoreCase,ignoreSpace:!!options.ignoreSpace}};
}
export function reportText(result,names=['Исходная версия','Новая версия']){return `Сравнение договоров\n${names[0]} → ${names[1]}\nИзменённых фрагментов: ${result.counts.total}\n${optionText(result.options)}\n\n`+result.blocks.filter(b=>b.type==='change').map((b,i)=>`Изменение ${i+1}\nБыло (строка ${b.oldLine}):\n${b.old||'[нет текста]'}\nСтало (строка ${b.newLine}):\n${b.new||'[нет текста]'}`).join('\n\n')+'\n\nСравнивается текст, без оформления, изображений и юридической оценки.';}
export function optionText(o){return `Регистр ${o.ignoreCase?'не учитывается':'учитывается'}. Повторные пробелы, табуляция и пробелы по краям строк ${o.ignoreSpace?'не учитываются':'учитываются'}. Переносы строк учитываются.`;}
export function reportHTML(result,names){return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Сравнение договоров</title><style>body{max-width:1000px;margin:32px auto;padding:0 20px;color:#18263b;font:16px/1.6 system-ui}h1{font-size:28px}h2{font-size:20px}section{border-top:1px solid #bbc5d2;margin-top:24px;padding-top:16px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:24px}.text{white-space:pre-wrap;overflow-wrap:anywhere;font-family:Georgia,serif}del{color:#9b2936;background:#fff0f1}ins{color:#156149;background:#edf8f2}small{color:#526176}@media(max-width:600px){.pair{grid-template-columns:1fr}}@media print{body{margin:0}section{break-inside:avoid}h2{break-after:avoid}}</style></head><body><h1>Сравнение договоров</h1><p>${escapeHTML(names[0])} → ${escapeHTML(names[1])}</p><p>Изменённых фрагментов: ${result.counts.total}</p><p>${optionText(result.options)}</p>${result.blocks.filter(b=>b.type==='change').map((b,i)=>`<section><h2>Изменение ${i+1}</h2><div class="pair"><div><strong>Было, строка ${b.oldLine}</strong><div class="text">${b.oldHTML||'[нет текста]'}</div></div><div><strong>Стало, строка ${b.newLine}</strong><div class="text">${b.newHTML||'[нет текста]'}</div></div></div></section>`).join('')}<p><small>Сравнивается текст, без оформления, изображений и юридической оценки.</small></p></body></html>`;}
export function inspectDocx(buffer){
 const view=new DataView(buffer);if(buffer.byteLength>MAX_FILE)throw new Error('Файл больше 5 МБ.');if(buffer.byteLength<22)throw new Error('Повреждённый DOCX.');
 let end=-1;for(let i=buffer.byteLength-22;i>=Math.max(0,buffer.byteLength-65557);i--)if(view.getUint32(i,true)===0x06054b50&&i+22+view.getUint16(i+20,true)===buffer.byteLength){end=i;break;}
 if(end<0)throw new Error('Это не DOCX или архив повреждён.');
 const count=view.getUint16(end+10,true),offset=view.getUint32(end+16,true),size=view.getUint32(end+12,true);
 if(view.getUint16(end+4,true)!==0||view.getUint16(end+6,true)!==0||count>500||offset+size>end)throw new Error('Сложный или повреждённый DOCX. Сохраните копию без вложений.');
 let pos=offset,total=0,hasDocument=false;const decoder=new TextDecoder();
 for(let i=0;i<count;i++){
  if(pos+46>end||view.getUint32(pos,true)!==0x02014b50)throw new Error('Повреждённая структура DOCX.');
  const flags=view.getUint16(pos+8,true),compressed=view.getUint32(pos+20,true),uncompressed=view.getUint32(pos+24,true),n=view.getUint16(pos+28,true),extra=view.getUint16(pos+30,true),comment=view.getUint16(pos+32,true);
  if(pos+46+n+extra+comment>offset+size)throw new Error('Повреждённая структура DOCX.');
  const name=decoder.decode(new Uint8Array(buffer,pos+46,n));total+=uncompressed;
  if(flags&1||uncompressed>10*1024*1024||total>30*1024*1024||uncompressed>Math.max(1,compressed)*250)throw new Error('DOCX защищён паролем или содержит слишком большой объём данных. Сохраните текст как TXT.');
  if(name==='word/document.xml'){hasDocument=true;if(uncompressed>2*1024*1024)throw new Error('Основной текст DOCX слишком большой. Сравните документ частями.');}
  pos+=46+n+extra+comment;
 }
 if(!hasDocument||pos!==offset+size)throw new Error('Архив не содержит документ Word.');
 return true;
}
