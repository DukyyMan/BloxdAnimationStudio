import {SCRIPT_API_INDEX} from './script-api-index.js';
import {SCRIPT_REFERENCE} from './script-reference.js';
// Indentation only: never rewrite tokens, string contents or comment contents.
export function indentScript(source){
  let depth=0,quote=null,block=false,escaped=false;
  return source.split('\n').map(line=>{
    const preserve=!!quote||block,trim=line.trimStart();let delta=0,leadingClose=0,first=true;
    for(let i=0;i<line.length;i++){
      const ch=line[i],next=line[i+1];
      if(quote){if(escaped){escaped=false;continue;}if(ch==='\\'){escaped=true;continue;}if(ch===quote)quote=null;continue;}
      if(block){if(ch==='*'&&next==='/'){block=false;i++;}continue;}
      if(ch==='/'&&next==='/')break;if(ch==='/'&&next==='*'){block=true;i++;continue;}
      if(ch==='"'||ch==="'"||ch==='`'){quote=ch;first=false;continue;}
      if(/\s/.test(ch))continue;
      if('}])'.includes(ch)){delta--;if(first)leadingClose++;}
      else{if('{[('.includes(ch))delta++;first=false;}
    }
    const out=preserve?line:trim?'  '.repeat(Math.max(0,depth-leadingClose))+trim:'';
    depth=Math.max(0,depth+delta);return out;
  }).join('\n');
}
export function scriptCompletions(source,position){
  const prefix=source.slice(0,position),match=prefix.match(/(?:\bapi\.)?\b([a-zA-Z]+)\.([a-zA-Z]*)$/);
  if(!match)return null;const namespace=match[1],typed=match[2];
  const methods=namespace==='api'?Object.keys(SCRIPT_API_INDEX).map(name=>({name,namespace:true})):SCRIPT_API_INDEX[namespace];
  if(!methods)return null;
  return {start:position-typed.length,end:position,namespace,items:methods.filter(m=>m.name.startsWith(typed))};
}
function hint(namespace,name){const key=namespace+'.'+name+'(';return SCRIPT_REFERENCE.split('\n').find(line=>line.includes(key))?.replace(/^[\s*-]+/,'').replace(/`/g,'').slice(0,440)||namespace+'.'+name+' — see Supported API for arguments.';}
export function initScriptEditorTools(source,{insert,changed,report}){
  const wrap=source.closest('.code-editor-wrap'),popup=document.createElement('div'),status=document.createElement('div');
  popup.id='code-completions';popup.className='code-completions';popup.hidden=true;popup.setAttribute('role','listbox');popup.setAttribute('aria-label','Supported API completions');wrap.append(popup);
  status.id='code-method-hint';status.className='code-method-hint';status.textContent='API 5.0 · Ctrl+Space for registered methods · Shift+Tab to unindent';wrap.after(status);
  let completion=null,index=0;
  const close=()=>{popup.hidden=true;completion=null;source.removeAttribute('aria-activedescendant');};
  function draw(){popup.replaceChildren();completion.items.forEach((m,i)=>{const b=document.createElement('button');b.type='button';b.id='code-completion-'+i;b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===index));b.textContent=m.name+(m.namespace?'.':'('+(m.arity?'…':'')+')');b.onmousedown=e=>{e.preventDefault();accept(i);};popup.append(b);});source.setAttribute('aria-controls',popup.id);source.setAttribute('aria-activedescendant','code-completion-'+index);status.textContent=hint(completion.namespace,completion.items[index].name);popup.children[index]?.scrollIntoView({block:'nearest'});}
  function show(explicit=false){const next=scriptCompletions(source.value,source.selectionStart);if(!next?.items.length){close();if(explicit)report('Use api. or a documented namespace such as scene. before Ctrl+Space.');return;}completion=next;index=0;popup.hidden=false;draw();}
  function accept(i=index){if(!completion)return;const c=completion,m=c.items[i];close();source.setSelectionRange(c.start,c.end);insert(m.name+(m.namespace?'.':source.value[c.end]==='('? '':'('));status.textContent=hint(c.namespace,m.name);}
  source.addEventListener('input',()=>{if(source.value.slice(0,source.selectionStart).match(/(?:\bapi\.)?\b[a-zA-Z]+\.[a-zA-Z]*$/))show();else close();});
  source.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();show(true);return;}
    if(!popup.hidden&&['ArrowUp','ArrowDown','Enter','Tab','Escape'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape')close();else if(e.key==='Enter'||e.key==='Tab')accept();else{index=(index+(e.key==='ArrowDown'?1:-1)+completion.items.length)%completion.items.length;draw();}return;}
    if(e.key==='Tab'&&(e.shiftKey||source.selectionStart!==source.selectionEnd)){
      e.preventDefault();e.stopImmediatePropagation();const start=source.value.lastIndexOf('\n',Math.max(0,source.selectionStart-1))+1,at=source.value.indexOf('\n',source.selectionEnd),end=at<0?source.value.length:at;
      const text=source.value.slice(start,end).split('\n').map(line=>e.shiftKey?line.replace(/^(?: {1,2}|\t)/,''):'  '+line).join('\n');source.setSelectionRange(start,end);insert(text);source.setSelectionRange(start,start+text.length);
    }
  },true);
  source.addEventListener('blur',close);
  document.querySelector('#code-format').onclick=()=>{close();const start=source.selectionStart;source.focus();source.select();insert(indentScript(source.value));source.setSelectionRange(start,start);report('Indentation formatted. Tokens and string contents are unchanged.');};
  return {close};
}
