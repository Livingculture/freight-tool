// ==UserScript==
// @name         Luxi Living AU All-in-One - Cin7 Core
// @namespace    luxi-living-au-core
// @version      0.1.20
// @description  Luxi Living Australia quote tools for Cin7 Core, Copy SKU on Luxi product pages, and Gmail Care Guides.
// @match        https://inventory.dearsystems.com/*
// @match        https://*.cin7core.com/*
// @match        https://luxiliving.com.au/products/*
// @match        https://www.luxiliving.com.au/products/*
// @match        https://luxiliving.com.au/collections/*/products/*
// @match        https://www.luxiliving.com.au/collections/*/products/*
// @require      https://raw.githubusercontent.com/Livingculture/freight-tool/840f27e983b43292f692bdee9f5d553b4213ebc7/userscripts/luxiliving-copy-sku.user.js
// @match        https://mail.google.com/*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      drive.google.com
// @connect      drive.usercontent.google.com
// @connect      docs.google.com
// @connect      googleusercontent.com
// @connect      *.googleusercontent.com
// @downloadURL  https://raw.githubusercontent.com/Livingculture/freight-tool/main/userscripts/luxi-living-au-all-in-one.user.js
// @updateURL    https://raw.githubusercontent.com/Livingculture/freight-tool/main/userscripts/luxi-living-au-all-in-one.user.js
// ==/UserScript==

(function () {
  'use strict';
  if (location.hostname === 'go.cin7.com' || window.top !== window.self) return;
  if (location.hostname !== 'inventory.dearsystems.com' && !location.hostname.endsWith('.cin7core.com')) return;
  const KEY = 'luxi-au-core-settings-v1';
  const BAR = 'luxi-au-quote-tools';
  const MODAL = 'luxi-au-quote-dialog';
  const modules = [
    {key:'comments',label:'Custom Comments',kind:'text'},
    {key:'memo',label:'Quote Memo',kind:'text'},
    {key:'install',label:'Install Fees',kind:'products'},
    {key:'custom',label:'Custom Products',kind:'products'},
    {key:'promo',label:'Promo Summary',kind:'products'}
  ];
  const previousInstallSource = 'https://docs.google.com/spreadsheets/d/1NiLU545Ho054OMNqmfc_9QImAAeniFlH/edit';
  const defaults = {
    memo:'https://docs.google.com/document/d/1kloptIzIxnszJzdyIA0OAfRZjUqpRC9a4CIpPd7O19E/edit',
    install:previousInstallSource + '?gid=186466926#gid=186466926',
    custom:'https://drive.google.com/file/d/1SUYfrfm3Dw6qbLWbEPTJZQav7xeqqWpV/view'
  };
  let settings = readSettings(), scheduled = false, activeRequest = null, dialogEpoch = 0;
  const clean = value => String(value || '').replace(/\s+/g,' ').trim();
  const make = (tag,text) => { const element=document.createElement(tag); if(text!==undefined)element.textContent=text; return element; };
  function readSettings() {
    try {
      const value=GM_getValue(KEY,{});
      const sources = {...defaults,...(value && typeof value==='object' && !Array.isArray(value) ? value : {})};
      if(sources.install === previousInstallSource) sources.install = defaults.install;
      return sources;
    } catch { return {...defaults}; }
  }
  function visible(element) {
    const rect=element.getBoundingClientRect();
    return rect.width>0 && rect.height>0 && getComputedStyle(element).visibility!=='hidden';
  }
  function luxiAccount() {
    // Only the current account selector in Core's upper-right header is evidence.
    return Array.from(document.querySelectorAll('select,button,a,[role="combobox"],[role="button"],header span,nav span,[role="banner"] span,.navbar span,.topbar span'))
      .filter(element=>!element.closest(`#${BAR},#${MODAL},[role="option"],[role="menu"],[role="listbox"],.dropdown-menu`) && visible(element))
      .some(element=>{
        const rect=element.getBoundingClientRect();
        if(rect.top<0 || rect.bottom>160 || rect.left<innerWidth*0.55)return false;
        const text=element.tagName==='SELECT' ? element.selectedOptions[0]?.textContent
          : element.textContent;
        return /^luxi living(?: pty ltd)?$/i.test(clean(text));
      });
  }
  function enabled(isLuxi = luxiAccount()) {
    return /^\/Sale\/?$/i.test(location.pathname) && !/tab(?:Order|Invoice|Pick|Pack|Ship|Credit|Restock|Financial)/i.test(location.hash) && isLuxi;
  }
  function stopRequest() { activeRequest?.abort?.(); activeRequest=null; dialogEpoch++; }
  function closeDialog() {
    stopRequest();
    const host=document.getElementById(MODAL),opener=host?.opener;
    host?.remove(); if(opener?.isConnected)opener.focus({preventScroll:true});
  }
  function dialog(title, compactMemo = false) {
    closeDialog();
    const opener=document.activeElement,host=make('div');host.id=MODAL;host.opener=opener;
    host.style.cssText='position:fixed;inset:0;z-index:2147483647';
    const root=host.attachShadow({mode:'open'});
    root.innerHTML=`<style>
      :host{font:14px/1.4 Arial,sans-serif;color:#102f32;--green:#09cbbe;--ink:#102f32;--line:#cee5e2;--light:#ebfaf8}*{box-sizing:border-box}
      .backdrop{position:absolute;inset:0;background:#193c3d59;display:flex;align-items:center;justify-content:center;padding:12px}
      section{display:flex;flex-direction:column;width:min(920px,100%);max-height:95vh;overflow:hidden;background:white;border:1px solid #a0cec7;border-radius:10px;box-shadow:0 18px 64px #102f3238}
      .backdrop.memo{justify-content:flex-end;align-items:flex-start;background:transparent;padding:14px}
      .memo section{width:min(340px,100%);max-height:min(78vh,690px);background:var(--light)}
      .memo header{padding:9px 11px}.memo h2{font-size:18px}
      .memo article{margin:8px;padding:10px;border:1px solid var(--line);border-radius:8px;background:white}
      .memo article textarea{display:block;margin-top:6px;height:92px;min-height:65px;font-size:12px}
      .memo article .row{margin-bottom:0}.memo .search-row,.memo .source-info{padding:7px 10px}
      header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px 16px;background:var(--green);color:var(--ink)}h2{font-size:21px;margin:0}
      main{overflow:auto;padding:0 16px 14px}main.catalog{display:flex;flex-direction:column;overflow:hidden;padding:0}
      button,a{font:inherit}button{border:1px solid #a0cec7;border-radius:5px;background:white;color:var(--ink);padding:6px 10px;cursor:pointer}
      button.primary{background:var(--green);border-color:var(--green);color:#fff;font-weight:700}button:disabled{opacity:.5;cursor:default}
      button.close{font-size:21px;line-height:1;width:34px;height:34px;padding:0;background:var(--light);color:#102f32}
      :focus-visible{outline:2px solid #006d66;outline-offset:2px}.close:focus-visible{outline-color:var(--ink)}
      input,textarea{font:inherit;border:1px solid #a0cec7;border-radius:5px;padding:8px;width:100%;color:inherit;background:white}
      textarea{min-height:85px;resize:vertical}label{display:block;margin:8px 0 4px;font-weight:700}
      p{margin:8px 0}.muted{color:#406460}.error{color:#a92c22}.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}
      .source-info,.search-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 14px;flex-shrink:0;border-bottom:1px solid var(--line)}
      .source-info{flex-wrap:wrap;font-size:13px}.source-info p{margin:0}.search-row input{min-width:0}.count{white-space:nowrap;font-weight:700;color:#406460}
      .result{overflow:auto;overscroll-behavior:contain}.feedback{margin:0;padding:7px 14px;border-bottom:1px solid var(--line)}.feedback:empty{display:none}
      table{width:100%;border-collapse:separate;border-spacing:0}th,td{border-bottom:1px solid var(--line);padding:6px 9px;text-align:left;vertical-align:middle}
      thead th{position:sticky;top:0;background:var(--light);z-index:1}.group th{background:#def4f0;color:var(--ink);text-transform:uppercase;letter-spacing:.025em}
      td:first-child,td:nth-child(2),.price{width:1%;white-space:nowrap}.price{text-align:right;font-weight:700}
      .sku{border:0;padding:3px 0;background:none;color:inherit;font-weight:700}.sku:hover{text-decoration:underline}
      .details{display:block;white-space:pre-wrap;overflow-wrap:anywhere;color:#406460;font-size:12px}
      a{color:var(--ink)}article{padding:10px 14px;border-bottom:1px solid var(--line)}pre{margin:5px 0;white-space:pre-wrap;font:inherit}
      .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 14px}@media(max-width:650px){.grid{grid-template-columns:1fr}.backdrop{padding:6px}th,td{padding:5px}}
    </style><div class="backdrop"><section role="dialog" aria-modal="true" aria-labelledby="title"><header><h2 id="title"></h2><button type="button" class="close" aria-label="Close">×</button></header><main></main></section></div>`;
    const backdrop=root.querySelector('.backdrop');
    if(compactMemo)backdrop.classList.add('memo');
    root.querySelector('h2').textContent=title;
    root.querySelector('.close').onclick=closeDialog;
    root.querySelector('.backdrop').onclick=event=>{if(event.target===event.currentTarget)closeDialog();};
    root.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();closeDialog();}
      if(event.key==='Tab'){
        const focusables=Array.from(root.querySelectorAll('button,input,textarea,a[href]')).filter(element=>!element.disabled && element.getClientRects().length);
        const index=focusables.indexOf(root.activeElement);
        if(event.shiftKey && index<=0){event.preventDefault();focusables.at(-1)?.focus();}
        else if(!event.shiftKey && index===focusables.length-1){event.preventDefault();focusables[0]?.focus();}
      }
    });
    document.body.append(host);root.querySelector('.close').focus();
    return root.querySelector('main');
  }
  function button(text,action,primary=false) {
    const element=make('button',text);element.type='button';element.onclick=action;
    if(primary)element.className='primary';return element;
  }
  function sheetUrl(raw) {
    const url=new URL(raw);
    if(url.protocol!=='https:' || url.hostname!=='docs.google.com')throw new Error('Use an Australian Google Sheets link.');
    const id=url.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/)?.[1];
    if(!id || url.username || url.password)throw new Error('Use a Google Sheets link with its sheet tab selected.');
    const gid=url.searchParams.get('gid') || new URLSearchParams(url.hash.slice(1)).get('gid') || '';
    if(gid && !/^\d+$/.test(gid))throw new Error('The spreadsheet tab ID is invalid.');
    return `https://docs.google.com/spreadsheets/d/${id}/export?format=csv${gid?'&gid='+gid:''}`;
  }
  function sourceInfo(raw) {
    let url;try{url=new URL(raw);}catch{throw new Error('Use a Google Sheets, Google Docs or Drive source link.');}
    if(url.protocol!=='https:' || url.username || url.password)throw new Error('Use an HTTPS Google source link.');
    if(url.hostname==='docs.google.com'){
      if(url.pathname.startsWith('/spreadsheets/'))return {kind:'csv',url:sheetUrl(raw)};
      const doc=url.pathname.match(/^\/document\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/)?.[1];
      if(doc)return {kind:'textdoc',url:`https://docs.google.com/document/d/${doc}/export?format=html`};
    }
    if(url.hostname==='drive.google.com'){
      const file=url.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/)?.[1];
      if(file)return {kind:'file',url:`https://drive.google.com/file/d/${file}/preview`};
      if(/^\/drive\/folders\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname))return {kind:'folder',url:url.href};
    }
    throw new Error('Use a Google Sheets, Google Docs or Drive source link.');
  }
  function setup() {
    if(!enabled())return;
    const main=dialog('Australian Sources');
    main.append(make('p','Australian source links for each button. Sources are stored in this Australia installer only. Sheets provide searchable data; Docs provide text; Drive files and folders open their originals.'));
    const form=make('form'),fields={};
    for(const module of modules){
      const id=`source-${module.key}`,label=make('label',module.label);label.htmlFor=id;
      const input=make('input');input.id=id;input.type='url';input.value=settings[module.key] || '';input.placeholder='Australian Google Sheets, Docs or Drive link';
      fields[module.key]=input;form.append(label,input);
    }
    const status=make('p');status.setAttribute('role','status');
    const save=make('button','Save Australian sources');save.type='submit';save.className='primary';
    form.append(make('p','Text sheets: Title, Text. Product sheets: SKU, Product, Price, Unit, Notes. Product prices are shown as supplied in AUD; tax treatment is not changed.'),save,status);
    form.onsubmit=event=>{
      event.preventDefault();if(!enabled())return;
      try{
        const next={};for(const module of modules){const raw=fields[module.key].value.trim();if(raw)sourceInfo(raw);next[module.key]=raw;}
        GM_setValue(KEY,next);settings=next;status.className='';status.textContent='Australian sources saved.';
      }catch(error){status.className='error';status.textContent=error.message;}
    };
    main.append(form);
  }
  function parseCsv(text) {
    const rows=[];let row=[],cell='',quoted=false;
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(ch==='"'){if(quoted && text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
      else if(ch===',' && !quoted){row.push(cell);cell='';}
      else if((ch==='\n' || ch==='\r') && !quoted){if(ch==='\r' && text[i+1]==='\n')i++;row.push(cell);if(row.some(value=>value.trim()))rows.push(row);row=[];cell='';}
      else cell+=ch;
    }
    if(quoted)throw new Error('The spreadsheet returned incomplete CSV data.');
    row.push(cell);if(row.some(value=>value.trim()))rows.push(row);
    const headers=(rows.shift() || []).map(value=>value.replace(/^\uFEFF/,'').trim().toLowerCase());
    return rows.map(values=>Object.fromEntries(headers.map((header,index)=>[header,values[index] || ''])));
  }
  async function copy(text,status) {
    try{await navigator.clipboard.writeText(text);status.textContent='Copied.';}
    catch{status.textContent='Copy was blocked. Select the text and copy it manually.';}
  }
  function commentBuilder() {
    const main=dialog('Custom Comments');
    main.append(make('p','Enter the specifications for this quote. Review the wording before filling Comments.'));
    const grid=make('div');grid.className='grid';const fields=[];
    for(const title of ['Product','Quantity','Width (mm)','Projection (mm)','Height (mm)','Frame colour','Roof / fabric colour','Installation details']){
      const box=make('div'),label=make('label',title),input=make('input');input.id=`luxi-spec-${fields.length}`;label.htmlFor=input.id;box.append(label,input);grid.append(box);fields.push([title,input]);
    }
    const notesLabel=make('label','Additional notes'),notes=make('textarea');notes.id='luxi-au-spec-notes';notesLabel.htmlFor=notes.id;
    const outputLabel=make('label','Comment preview'),output=make('textarea');output.id='luxi-au-spec-output';outputLabel.htmlFor=output.id;
    const status=make('p');status.setAttribute('role','status');
    const build=()=>{output.value=[...fields.filter(([,input])=>input.value.trim()).map(([title,input])=>`${title}: ${input.value.trim()}`),notes.value.trim()].filter(Boolean).join('\n');};
    for(const [,input] of fields)input.oninput=build;notes.oninput=build;
    const actions=make('div');actions.className='row';actions.append(button('Copy',()=>copy(output.value,status)),button('Fill Comments',()=>fillText('comments',output.value,status),true));
    main.append(grid,notesLabel,notes,outputLabel,output,actions,status);
  }
  function documentRows(html) {
    const doc=new DOMParser().parseFromString(html,'text/html'),rows=[];
    let current={title:'Information for Quotes',text:''};
    for(const element of doc.querySelectorAll('p,h1,h2,h3,h4,h5,h6')){
      const text=element.textContent.trim();if(!text)continue;
      const heading=/^(?:Custom Made Terms and Conditions\.?\s*(?:\(|$)|Installation required Pre.order items\s*(?:\(|$)|Pre.sale items\s*(?:\(|$)|In\s?stock Items\s*(?:\(|$)|Selling Showroom Model Products\s*(?:\(|$)|Post to wall blinds for Wall mounted pergolas\s*$)/i.test(text);
      if(heading){if(current.text.trim())rows.push(current);current={title:text,text:''};}
      else if(!/^Information on Quotes$/i.test(text))current.text+=(current.text?'\n\n':'')+text;
    }
    if(current.text.trim())rows.push(current);
    return rows;
  }
  function textTarget(kind) {
    const wanted=kind==='memo' ? /^quote memo(?: info)?\s*:?$/i : /^comments\s*:?$/i;
    const editorSelector='textarea,[contenteditable="true"]';
    const editors=[...document.querySelectorAll(editorSelector)].filter(target =>
      visible(target) && !target.matches(':disabled,[readonly],[aria-disabled="true"],[aria-readonly="true"]') &&
      !target.closest(`#${MODAL},[data-luxi-au-tools],[aria-hidden="true"]`) &&
      getComputedStyle(target).opacity!=='0');
    const captionMatches=label => wanted.test(clean(label.textContent));
    const linked=editors.filter(target =>
      wanted.test(clean(target.getAttribute('aria-label'))) ||
      [...(target.labels || [])].some(captionMatches) ||
      (target.getAttribute('aria-labelledby') || '').split(/\s+/).some(id => {
        const label=document.getElementById(id);
        return label && captionMatches(label);
      }));
    if(linked.length)return linked;

    // Core's outlined controls can keep the memo caption in a decorative fieldset.
    if(kind==='memo'){
      const outlined=new Set();
      for(const legend of document.querySelectorAll('fieldset > legend')){
        if(!captionMatches(legend) || !visible(legend.parentElement))continue;
        const fieldset=legend.parentElement;
        const inside=editors.filter(editor=>fieldset.contains(editor));
        const candidates=inside.length?inside:editors.filter(editor=>
          fieldset.parentElement.contains(editor) && !editor.closest('table,[role="grid"]'));
        if(candidates.length===1)outlined.add(candidates[0]);
      }
      if(outlined.size)return [...outlined];
    }

    // Core also renders plain captions above the editor in a separate wrapper.
    const captions=[...document.querySelectorAll('label,legend,div,span,p,strong,b,h3,h4,h5,h6')].filter(label =>
      captionMatches(label) && visible(label) && !label.closest(`#${MODAL},[data-luxi-au-tools],${editorSelector},table,[role="grid"]`) &&
      ![...label.children].some(captionMatches));
    const targets=new Set();
    for(const caption of captions){
      let group=caption;
      for(let level=0; group && level<4 && !group.matches('main,form,body'); level++,group=group.parentElement){
        const candidates=editors.filter(target => group.contains(target) && !target.closest('table,[role="grid"]'));
        if(!candidates.length)continue;
        if(candidates.length===1 && (caption.contains(candidates[0]) ||
          caption.compareDocumentPosition(candidates[0]) & Node.DOCUMENT_POSITION_FOLLOWING))targets.add(candidates[0]);
        break;
      }
    }
    if(targets.size || kind!=='memo')return [...targets];

    // Match the visible caption to the unique aligned multiline field, as in the NZ picker.
    return editors.filter(editor=>{
      if(editor.closest('table,[role="grid"]'))return false;
      const bounds=editor.getBoundingClientRect();
      return bounds.height>=45 && captions.some(caption=>{
        const label=caption.getBoundingClientRect();
        return Math.abs(bounds.left-label.left)<=40 && bounds.top>=label.top-20 && bounds.top<=label.bottom+36;
      });
    });
  }
  function fillText(kind,text,status) {
    if(!enabled()){closeDialog();return;}
    const targets=textTarget(kind);
    if(targets.length!==1){status.textContent=`Could not uniquely find ${kind==='memo'?'Quote Memo':'Comments'}. Use Copy and paste into the correct Core field.`;return;}
    const target=targets[0],current=target.isContentEditable?target.textContent:target.value;
    if(current?.trim() && !window.confirm('Replace the existing text in this field?'))return;
    if(target instanceof HTMLTextAreaElement)Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(target,text);
    else if(target.isContentEditable)target.textContent=text;
    else{status.textContent='Use Copy and paste into the correct Core field.';return;}
    target.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText',data:text}));
    target.dispatchEvent(new Event('change',{bubbles:true}));
    if(kind==='memo'){
      closeDialog();
      target.scrollIntoView({block:'nearest'});
      target.focus({preventScroll:true});
      return;
    }
    status.textContent='Text entered. Review it in Core before saving.';
  }
  function quoteProductCells() {
    const result = [];
    for (const grid of document.querySelectorAll('table,[role="grid"]')) {
      if (!visible(grid)) continue;
      const rows = [...grid.querySelectorAll('tr,[role="row"]')].filter(row => row.closest('table,[role="grid"]') === grid);
      const heading = rows.find(row => [...row.children].some(cell =>
        cell.matches('th,[role="columnheader"]') && /^product(?: code)?$/i.test(clean(cell.textContent))));
      if (!heading) continue;
      const headers = [...heading.children].map(cell => clean(cell.textContent).toLowerCase());
      const product = headers.findIndex(text => /^product(?: code)?$/.test(text));
      const price = headers.findIndex(text => /^(?:unit )?price$/.test(text));
      for (const row of rows.slice(rows.indexOf(heading) + 1)) {
        const cell = row.children[product];
        if (cell && visible(cell)) result.push({cell, row, price});
      }
    }
    return result;
  }

  const productEditor = cell => [...(cell?.querySelectorAll('input:not([type="hidden"]),[contenteditable="true"]') || [])]
    .find(field => visible(field) && !field.disabled && !field.readOnly);
  const editorValue = field => clean(field?.isContentEditable ? field.textContent : field?.value);
  function writeEditor(field, value) {
    if (field.isContentEditable) field.textContent = value;
    else Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(field, value);
    field.dispatchEvent(new Event('input', {bubbles:true}));
    field.dispatchEvent(new Event('change', {bubbles:true}));
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function addProduct(sku, sourcePrice, applyPrice, status) {
    if (!enabled()) return;
    const candidates = quoteProductCells().filter(({cell}) => {
      const field = productEditor(cell);
      const label = clean(cell.textContent);
      return (!label || /^type to search(?:\.\.\.|…)?$/i.test(label)) &&
        (field ? !editorValue(field) : /^type to search/i.test(label));
    });
    const target = candidates[0] || legacyProductSlot();
    if (!target) {status.textContent='No empty Product field found. Add a blank quote line or click the code to copy it.';return;}
    const {cell,row,price} = target;
    const bounds = cell.getBoundingClientRect();
    if (!productEditor(cell)) {
      const placeholder = [...cell.querySelectorAll('span,a,button,div')].find(element =>
        /^type to search(?:\.\.\.|…)?$/i.test(clean(element.textContent)) && visible(element));
      (placeholder || cell).click();
      await wait(100);
    }
    const active = document.activeElement;
    const activeRect = active?.getBoundingClientRect();
    const field = productEditor(cell) || (active?.matches('input:not([type="hidden"]),[contenteditable="true"]')
      && !active.disabled && !active.readOnly && activeRect.width > 0
      && activeRect.left < bounds.right && activeRect.right > bounds.left
      && activeRect.top < bounds.bottom && activeRect.bottom > bounds.top ? active : null);
    if (!field || editorValue(field) || !enabled()) {
      status.textContent='Could not open the empty Product field. Click the code to copy it, then paste it into Core.';return;
    }
    field.focus({preventScroll:true});
    writeEditor(field,sku);
    const exact = new RegExp(`(?:^|[^a-z0-9-])${sku.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?:$|[^a-z0-9-])`,'i');
    for (let attempt=0;attempt<15 && field.isConnected && enabled() && status.isConnected;attempt++){
      await wait(100);
      const rect = field.getBoundingClientRect();
      const matches = [...document.querySelectorAll('[role="option"], .k-list-item, .k-list li, .ui-menu-item')]
        .filter(option => {
          if (!visible(option) || !exact.test(clean(option.textContent))) return false;
          const optionRect = option.getBoundingClientRect();
          return optionRect.top >= rect.top && optionRect.top <= rect.bottom + 350
            && optionRect.right > rect.left && optionRect.left < rect.right;
        });
      if (matches.length !== 1) continue;
      matches[0].click();
      if (applyPrice && /^\d+(?:\.\d{1,2})?$/.test(sourcePrice) && row && price >= 0) {
        await wait(250);
        if (!enabled() || !status.isConnected) return;
        const priceField = row.isConnected && exact.test(clean(cell.textContent)) && productEditor(row.children[price]);
        if (priceField) {
          writeEditor(priceField,sourcePrice);
          status.textContent=`Added ${sku} at AUD ${sourcePrice}. Review the line before saving.`;
          return;
        }
      }
      status.textContent=applyPrice && sourcePrice
        ? `Selected ${sku}. Check the line and enter AUD ${sourcePrice} if needed.`
        : `Selected ${sku}. Review the line before saving.`;
      return;
    }
    if(status.isConnected)status.textContent=`Entered ${sku}. Select the matching product in Core before saving.`;
  }

  function legacyProductSlot() {
    const section = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .find(heading => /^quote$/i.test(clean(heading.textContent)) && visible(heading))?.parentElement;
    if (!section) return null;
    const labels = [...section.querySelectorAll('th,span,div,[role="columnheader"]')].filter(visible);
    const header = labels.find(node => /^product$/i.test(clean(node.textContent)));
    if (!header) return null;
    const bounds = header.getBoundingClientRect();
    const cell = labels.find(node => {
      if (!/^type to search(?:\.\.\.|…)?$/i.test(clean(node.textContent))
        || [...node.children].some(child => clean(child.textContent) === clean(node.textContent))) return false;
      const rect = node.getBoundingClientRect();
      return rect.top >= bounds.bottom && rect.right > bounds.left && rect.left < bounds.right;
    });
    return cell ? {cell, row:null, price:-1} : null;
  }

  // Rates and product codes checked against the four-page AU Customised Products Oct26 PDF.
  const customProductCatalog = [
    ['Pergolas','per m²',[
      ['SK-00957','Baltic Manual Pergola','799','Minimum 9 m². Standard black, charcoal, white or charcoal frame with white louvres. Custom colours +15%.'],
      ['SK-00958','Baltic Motorised Pergola','880','Minimum 9 m². Standard black, charcoal, white or charcoal frame with white louvres. Custom colours +15%.'],
      ['SK-02315','Atlantic Pergola (LC150)','779','Minimum 6 m². Length ≤ 5858.2 mm and width ≤ 3000 mm. Black, white or charcoal.'],
      ['SK-02326','Caspian Motorised Pergola (LC150)','880','Minimum 6 m². Length ≤ 7800 mm and width ≤ 3600 mm. Black, white or charcoal.'],
      ['SK-00953','Tasman Pergola','1075','Minimum 12 m². Length ≤ 8000 mm and width ≤ 4000 mm. Custom colours +20%. See post conditions in the PDF.'],
      ['SK-00960','Pacific Pergola','1459','Minimum 9 m². No middle post at lengths ≤ 6000 mm. Custom colours +20%. See post conditions in the PDF.'],
      ['SK-00959','Mediterranean PRO-MAX Pergola','3165','Minimum 9 m². Custom colours +20%.'],
      ['SK-01955','Mediterranean-SKY Motorised','1840','Minimum 12 m². White or charcoal. Custom colours +15%.'],
      ['SK-02107','Dover Motorised PVC Pergola','690','Minimum 12 m². Dark grey frame. White, beige or grey fabric. Custom fabric colours +15%. See post and size limits in the PDF.']
    ]],
    ['Doors, shutters and screens','per m²',[
      ['SK-01956','Aluminium Shutter Sliding Door','590','Width 1500–3800 mm. Height ≤ 2700 mm.'],
      ['SK-01957','Aluminium Shutter Wall','550','Minimum 2 m². Width ≤ 1280 mm and height ≤ 2700 mm.'],
      ['SK-01958','Patterned Privacy Panel','350','Minimum 2 m². Width ≤ 900 mm and height ≤ 2700 mm.'],
      ['SK-01959','Slatted Privacy Wall','230','Minimum 2 m². Width ≤ 2400 mm and height ≤ 2700 mm.'],
      ['SK-01960','Tongue and Groove Privacy Screen','270','Minimum 2 m². Width ≤ 2400 mm and height ≤ 2700 mm.'],
      ['SK-00962','Glass Sliding Door','590','Height ≤ 2700 mm. Lock in place of handle +$80 each.'],
      ['SK-00963','Bifold Shutter Wall','829','Width ≤ 5600 mm and height ≤ 2700 mm. Check folding options in the PDF.'],
      ['SK-00964','Bifold Glass Door','700','Width ≤ 5600 mm and height ≤ 2700 mm. Check folding options in the PDF.']
    ]],
    ['Blinds','per m²',[
      ['SK-00965','Manual Blind','259','Minimum 3 m². 0% or 30% openness +20%. Check size limits in the PDF.'],
      ['SK-01073','Motorised Blind','389','Minimum 3 m². 0% or 30% openness +20%. Check size limits in the PDF.'],
      ['SK-02154','PVC Manual Blind','679','Minimum 3 m². Width over 950 mm and up to 4000 mm. Height ≤ 2700 mm. Clear fabric.'],
      ['SK-02155','PVC Motor Blind','689','Minimum 3 m². Width over 950 mm and up to 6000 mm. Height ≤ 3000 mm. Clear fabric.']
    ]],
    ['Patio covers, carports and roof shades','per m²',[
      ['SK-02457','Coastal Patio Cover Quarter Window','330','Width ≤ 4 m.'],
      ['SK-00961','Coastal Patio Cover','439','Minimum 9 m². Width ≤ 4 m.'],
      ['SK-02459','Custom Urban Patio Cover Quarter Window','330','Width ≤ 4 m.'],
      ['SK-02471','Custom Urban Premier Patio Cover','300','Minimum 9 m².'],
      ['SK-02454','Urban Patio Cover','269','Minimum 9 m².'],
      ['SK-02470','Custom Country Premier Patio Cover','300','Minimum 9 m².'],
      ['SK-02455','Country Patio Cover','269','Minimum 9 m².'],
      ['SK-02429','Carport','275','Minimum 12 m². Single carport width ≤ 3 m. Custom black frame +15%. See post conditions in the PDF.'],
      ['SK-02156','Olympus Motorised Roof Shade','460','Minimum 8 m². Length and width 1200–6000 mm. Custom colours +15%.']
    ]],
    ['Window and door awnings','per m²',[
      ['SK-02452','City Window Door Awning','330','Minimum 3 m² and 1 m projection. Width ≤ 2 m. Custom black frame +15%.'],
      ['SK-02453','Country Window Door Awning','330','Minimum 3 m² and 1 m projection. Width ≤ 2 m. Custom black frame +15%.'],
      ['SK-02113','Solar Window Awning','245','Maximum width 4 m and projection 2.5 m. Confirm minimum order measurement in the PDF. Custom colours +15%.']
    ]],
    ['Cassette awnings','per m',[
      ['SK-02525','Fuji Manual','350','Widths 3–5 m. Maximum projection 3 m. Width must exceed or equal projection plus 0.5 m.'],
      ['SK-02524','Etna Half Cassette','600','Widths 3–6 m. Maximum projection 3 m. Width must exceed or equal projection plus 0.5 m.'],
      ['SK-02526','Rainier Full Cassette','800','Widths 3–5 m. Maximum projection 3 m. Width must exceed or equal projection plus 0.5 m.'],
      ['SK-02527','Rainier Pro Full Cassette','850','Widths 5–7 m. Maximum projection 3.5 m. Width must exceed or equal projection plus 0.8 m.']
    ]]
  ].flatMap(([category,unit,items])=>items.map(([sku,product,price,notes])=>({category,unit,sku,product,price,notes})));

  for (const [product, price, codes] of [
    ['Tasman side post','349.99',['CS20954','CS20955','CS20956']],
    ['Tasman middle post','349.99',['CS23434','CS23435','CS23436']],
    ['Baltic side post','299.99',['CS22824','CS22825','CS22826']],
    ['Baltic middle post','299.99',['CS22827','CS22828','CS22829']],
    ['Atlantic side post','349.99',['CS22253','CS22254','CS22255']],
    ['Caspian middle post','349.99',['CS22250','CS22251','CS22252']]
  ]) {
    const colours = ['Black','White','Charcoal'];
    codes.forEach((sku,index)=>customProductCatalog.push({
      sku,product:product+' – '+colours[index],price,unit:'per post',category:'3 m leg posts',
      notes:'Longer steel posts are quoted individually.'
    }));
  }

  const installationGroups = [
    [/call[ -]?out|assessment|warranty|electrician/i, 'Common / Call Outs'],
    [/atlantic/i, 'Pergolas / Atlantic'],
    [/baltic/i, 'Pergolas / Baltic'],
    [/caspian/i, 'Pergolas / Caspian'],
    [/tasman/i, 'Pergolas / Tasman'],
    [/pacific/i, 'Pergolas / Pacific'],
    [/caribbean/i, 'Pergolas / Caribbean'],
    [/mediterranean/i, 'Pergolas / Mediterranean'],
    [/pergola/i, 'Pergolas / Other'],
    [/fenc|pool gate/i, 'Fencing / Gates'],
    [/blind|shutter|privacy/i, 'Blinds / Screens'],
    [/flashing|bracket|cutting|gutter|joist/i, 'Site Prep / Brackets / Flashing'],
  ];

  function renderRows(main,module,rows) {
    const install=module.key==='install',custom=module.key==='custom',isText=module.kind==='text';
    const search=make('input');search.type='search';
    search.placeholder=install?'Search code, service or price':isText?'Search title or text':'Search code, product or price';
    search.setAttribute('aria-label','Search Australian source');
    const toolbar=make('div'),count=make('span'),result=make('div'),status=make('p');
    toolbar.className='search-row';count.className='count';count.setAttribute('role','status');
    result.className='result';status.className='feedback';status.setAttribute('role','status');
    toolbar.append(search,count);main.classList.add('catalog');main.prepend(toolbar);main.append(status,result);

    const groups=new Map(install?installationGroups.map(([,group])=>[group,[]]):[]);
    if(!isText)for(const row of rows){
      const name=row.product || row.name || '';
      const group=clean(row.category || row.group) || (install
        ? installationGroups.find(([pattern])=>pattern.test(name))?.[1] || 'Other Installation Services' : '');
      if(!groups.has(group))groups.set(group,[]);
      groups.get(group).push(row);
    }
    const currency=new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD',minimumFractionDigits:0,maximumFractionDigits:2});
    const draw=()=>{
      const query=search.value.trim().toLowerCase();
      const matches=row=>Object.values(row).some(value=>value.toLowerCase().includes(query));
      result.replaceChildren();result.scrollTop=0;status.textContent='';
      const filtered=rows.filter(matches);
      count.textContent=filtered.length===1?'1 result':filtered.length+' results';
      if(!filtered.length){
        const empty=make('div','No matching results.');empty.className='source-info';result.append(empty);
        return;
      }
      if(isText){
        for(const row of filtered){
          const article=make('article'),text=row.text || row.comment || row.memo || '';
          const title=make('strong',row.title || row.name || '');
          const preview=make(module.key==='memo'?'textarea':'pre',text);
          if(module.key==='memo'){
            preview.readOnly=true;
            preview.setAttribute('aria-label',title.textContent || 'Quote memo preview');
          }
          article.append(title,preview);
          const actions=make('div');actions.className='row';
          actions.append(button(module.key==='memo'?'Fill Quote Memo':'Fill field',()=>fillText(module.key,text,status),true),button('Copy',()=>copy(text,status)));
          article.append(actions);result.append(article);
        }
        return;
      }

      const table=make('table'),head=table.createTHead().insertRow();
      for(const title of ['', 'Code', install?'Installation service':'Product','Price (AUD)']){
        const cell=make('th',title);cell.scope='col';head.append(cell);
      }
      head.firstElementChild.setAttribute('aria-label','Actions');
      head.lastElementChild.className='price';
      for(const [group,items] of groups){
        const found=items.filter(matches);
        if(!found.length)continue;
        const body=table.createTBody();
        if(group){
          const heading=body.insertRow();heading.className='group';
          const cell=make('th',group);cell.colSpan=4;cell.scope='rowgroup';heading.append(cell);
        }
        for(const row of found){
          const tr=body.insertRow(),sku=row.sku || row.code || row['product code'] || row.productcode || '';
          const price=row.price || row.pricetier1 || '';
          const action=tr.insertCell(),code=tr.insertCell(),product=tr.insertCell(),amount=tr.insertCell();
          product.textContent=row.product || row.name || '';
          const details=[custom?'':row.unit,row.notes || row.memo].filter(Boolean).join(' · ');
          if(details){const note=make('span',details);note.className='details';product.append(note);}
          amount.className='price';
          amount.textContent=price && /^\d+(?:\.\d{1,2})?$/.test(price)?currency.format(Number(price)):price;
          if(custom && row.unit){const unit=make('span',row.unit);unit.className='details';amount.append(unit);}
          if(!sku)continue;
          const add=button('Add',async ()=>{
            if(main.dataset.adding)return;
            main.dataset.adding='true';add.disabled=true;
            try{await addProduct(sku,price,install || custom,status);}
            catch{status.textContent='Could not add the product. Review the quote line or click the code to copy it.';}
            finally{delete main.dataset.adding;add.disabled=false;}
          },true);
          const copyCode=button(sku,()=>copy(sku,status));
          copyCode.className='sku';copyCode.title='Copy SKU';copyCode.setAttribute('aria-label','Copy SKU '+sku);
          action.append(add);code.append(copyCode);
        }
      }
      result.append(table);
    };
    search.oninput=draw;draw();
    if(main.getRootNode().activeElement?.classList.contains('close'))search.focus();
  }
  function openModule(module) {
    if(!enabled())return;
    if(module.key==='comments' && !settings.comments){commentBuilder();return;}
    const main=dialog(module.key==='install'?'Installation Fees':module.label,module.key==='memo'),raw=settings[module.key];
    if(!raw){main.append(make('p','The Australian source has not been configured yet.'),button('Set Australian source',setup));return;}
    let info;try{info=sourceInfo(raw);}catch(error){main.append(make('p',error.message),button('Edit source',setup));return;}
    const original=make('a','Open Australian source');original.href=raw;original.target='_blank';original.rel='noopener noreferrer';main.append(original);
    if(info.kind==='folder'){main.append(make('p','Open this Australian source folder to choose the current document.'));return;}
    if(module.key==='custom' && info.kind==='file' && info.url===sourceInfo(defaults.custom).url){
      const sourceBar=make('div');sourceBar.className='source-info';
      sourceBar.append(make('p','October 2026 base rates. Review quantity, minimum sizes and surcharges before saving.'),original);
      main.append(sourceBar);renderRows(main,module,customProductCatalog);return;
    }
    if(info.kind==='file'){
      main.append(make('p','Original Australian document. Prices, units and conditions are shown as published in the source.'));
      const frame=make('iframe');frame.src=info.url;frame.title=module.label+' — Australian source';frame.style.cssText='width:100%;height:65vh;border:1px solid #cee5e2;margin-top:12px';main.append(frame);return;
    }
    const url=info.url;
    const message=make('p',info.kind==='textdoc'?'Loading Australian document…':'Loading Australian spreadsheet…');
    const sourceBar=make('div');sourceBar.className='source-info';sourceBar.append(message,original);main.append(sourceBar);
    const epoch=dialogEpoch;
    activeRequest=GM_xmlhttpRequest({method:'GET',url,anonymous:true,timeout:30000,
      onload:response=>{
        if(epoch!==dialogEpoch || !enabled())return;
        try{
          if(response.status<200 || response.status>=300 || (info.kind==='csv' && /^\s*</.test(response.responseText || '')))throw new Error('Could not read the Australian source. Check its sharing or publishing settings.');
          const rows=info.kind==='textdoc'?documentRows(response.responseText || ''):parseCsv(response.responseText || '');
          if(!rows.length)throw new Error('No data rows found in this Australian sheet.');
          if(module.kind==='text' && !Object.keys(rows[0]).some(key=>['text','comment','memo'].includes(key)))throw new Error('Text sheets need a Text, Comment or Memo column.');
          if(module.kind==='products' && !Object.keys(rows[0]).some(key=>['sku','code','product code','productcode'].includes(key)))throw new Error('Product sheets need an SKU, Code or Product Code column.');
          message.textContent='Australian source loaded.';renderRows(main,info.kind==='textdoc'?{...module,kind:'text'}:module,rows);
        }catch(error){message.className='error';message.textContent=error.message;}
      },
      onerror:()=>{if(epoch===dialogEpoch)message.textContent='Could not connect to the Australian source.';},
      ontimeout:()=>{if(epoch===dialogEpoch)message.textContent='The Australian source timed out. Close and try again.';}
    });
  }
  function positionQuoteTools(bar) {
    const heading = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .find(element => /^quote$/i.test(clean(element.textContent)) && visible(element));
    const scan = [...document.querySelectorAll('button,a,[role="button"]')]
      .find(element => !element.closest('[data-luxi-au-tools]') && /^(?:scan|family)$/i.test(clean(element.textContent)) && visible(element));
    const memo = [...document.querySelectorAll('label,legend')]
      .find(element => /^quote memo(?: info)?\s*:?$/i.test(clean(element.textContent)) && visible(element));
    const memoButton = bar.querySelector('[data-au-memo]') || document.getElementById('luxi-au-memo-inline');
    const inline = bar.querySelector('.au-groups') || document.getElementById('luxi-au-quote-inline');
    if (memo && memoButton && memo.nextElementSibling !== memoButton) memo.after(memoButton);
    else if (!memo && memoButton && !inline?.contains(memoButton)) inline?.querySelector('.au-buttons').prepend(memoButton);

    if (scan && inline && scan.nextElementSibling !== inline) scan.after(inline);
    else if (!scan && inline && !bar.contains(inline)) bar.querySelector('.au-header').after(inline);
    const anchor = heading || (scan && scan.parentElement) ||
      [...document.querySelectorAll('label')].find(element => /^comments$/i.test(clean(element.textContent)));
    if (anchor && anchor.nextElementSibling !== bar) anchor.after(bar);
    else if (!anchor && !bar.isConnected) document.body.prepend(bar);
  }

  function mount() {
    scheduled=false;
    const isLuxi = luxiAccount();
    const hiddenToolsStyleId = 'luxi-au-hide-unused-tools';
    const hiddenToolsStyle = document.getElementById(hiddenToolsStyleId);
    if (isLuxi && !hiddenToolsStyle) {
      const style = make('style', `
        /* Layered important rules take priority over the toolbar's unlayered display rules. */
        @layer luxi-au-hidden-tools {
          #lc-caribbean-stock-button, #lc-caribbean-stock-preview-button,
          #lc-cin7-new-products-button, #lc-cin7-new-products-overlay,
          #lc-omni-clearance-info-button, #lc-omni-clearance-info-overlay { display:none !important }
        }
      `);
      style.id = hiddenToolsStyleId;
      document.head.append(style);
    } else if (!isLuxi) hiddenToolsStyle?.remove();
    if(!enabled(isLuxi)){document.querySelectorAll('[data-luxi-au-tools]').forEach(node=>node.remove());if(document.getElementById(MODAL))closeDialog();return;}
    const existing = document.getElementById(BAR);
    if(existing && document.getElementById('luxi-au-quote-inline') && document.getElementById('luxi-au-memo-inline')){
      positionQuoteTools(existing);return;
    }
    existing?.remove();
    document.getElementById('luxi-au-quote-inline')?.remove();
    document.getElementById('luxi-au-memo-inline')?.remove();
    const bar=make('div');bar.id=BAR;bar.dataset.luxiAuTools='';bar.setAttribute('aria-label','Luxi Living Australia quote tools');
    const style=make('style');style.textContent=`
      #${BAR}{display:block!important;box-sizing:border-box;width:max-content;max-width:100%;min-width:0;padding:8px 12px;margin:8px 0;background:#fff;border:1px solid #c7dfe1;border-radius:8px;font:13px/1.4 Arial,sans-serif;color:#23484d}
      #${BAR} *{box-sizing:border-box}
      #${BAR} .au-header{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
      #${BAR} strong{font:700 15px/1.3 Arial,sans-serif;color:#164f56}
      #${BAR} .au-groups{display:grid;grid-template-columns:1fr 2fr;gap:20px;margin-top:10px}
      #${BAR} .au-label{font:600 11px/1.4 Arial,sans-serif;color:#597379;margin-bottom:6px}
      #${BAR} .au-buttons{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      #${BAR} .au-products{grid-template-columns:repeat(3,minmax(0,1fr))}
      #${BAR} button,#${BAR} a{float:none!important;position:static!important;margin:0!important;min-width:0;box-shadow:none;letter-spacing:normal;text-transform:none;font:600 13px/1.3 Arial,sans-serif;cursor:pointer;border-radius:5px;display:inline-flex!important;align-items:center;justify-content:center;text-decoration:none}
      #${BAR} .au-buttons button{width:100%;min-height:40px;height:auto!important;padding:9px 12px!important;background:#09cbbe!important;color:#fff!important;border:1px solid #09cbbe!important;white-space:normal}
      #${BAR} .au-buttons button:hover{background:#08b9ad!important;border-color:#08b9ad!important}
      #${BAR} button.au-settings,#${BAR} a{width:auto;min-height:32px;height:auto!important;padding:6px 10px!important;background:#ebfaf8!important;color:#102f32!important;border:1px solid #a0cec7!important;white-space:nowrap}
      #${BAR} button:focus-visible,#${BAR} a:focus-visible{outline:3px solid #006d66!important;outline-offset:2px}
      #luxi-au-quote-inline:not(#${BAR} *){display:inline-flex;flex-wrap:wrap;align-items:center;gap:8px;margin-left:8px;vertical-align:middle}
      #luxi-au-quote-inline:not(#${BAR} *) .au-label{display:none}
      #luxi-au-quote-inline:not(#${BAR} *) .au-buttons{display:inline-flex;flex-wrap:wrap;gap:8px}
      #luxi-au-quote-inline:not(#${BAR} *) button,#luxi-au-memo-inline:not(#${BAR} *){display:inline-flex!important;position:static!important;float:none!important;align-items:center;min-height:34px;padding:0 14px!important;background:#09cbbe!important;color:#fff!important;border:1px solid #09cbbe!important;border-radius:4px;font:700 13px Arial,sans-serif;white-space:nowrap;cursor:pointer}
      #luxi-au-memo-inline:not(#${BAR} *){margin:0 0 4px 8px;vertical-align:middle}
      #${BAR} .au-buttons:empty,#${BAR} .au-groups>div:has(.au-buttons:empty){display:none}
      @media(max-width:1050px){#${BAR} .au-groups{grid-template-columns:1fr;gap:12px}}
      @media(max-width:600px){#${BAR}{padding:12px}#${BAR} .au-products{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;
    const header=make('div');header.className='au-header';
    const sources=button('AU Sources',setup);sources.className='au-settings';header.append(make('strong','Luxi Living AU'),sources);
    const groups=make('div');groups.className='au-groups';groups.id='luxi-au-quote-inline';groups.dataset.luxiAuTools='';
    for(const [title,kinds] of [['Quote text',['comments','memo']],['Products & pricing',['install','custom','promo']]]){
      const group=make('div');group.setAttribute('role','group');group.setAttribute('aria-label',title);group.append(make('div',title));group.firstElementChild.className='au-label';
      const actions=make('div');actions.className=kinds.includes('install')?'au-buttons au-products':'au-buttons';
      for(const module of modules.filter(item=>kinds.includes(item.key))){
        const control = button(module.label,()=>openModule(module));
        if(module.key==='memo'){control.id='luxi-au-memo-inline';control.dataset.auMemo='';control.dataset.luxiAuTools='';}
        actions.append(control);
      }
      group.append(actions);groups.append(group);
    }
    const website=make('a','Luxi website');website.href='https://luxiliving.com.au/';website.target='_blank';website.rel='noopener noreferrer';
    const shared=make('a','AU shared files');shared.href='https://drive.google.com/drive/folders/1lzVHJsc4ebnJwJlZmQ06X_9w7Sj2Fd56';shared.target='_blank';shared.rel='noopener noreferrer';
    header.append(website,shared);
    bar.append(style,header,groups);
    positionQuoteTools(bar);
  }
  function schedule() { if(!scheduled){scheduled=true;setTimeout(mount,100);} }
  new MutationObserver(schedule).observe(document.documentElement,{childList:true,subtree:true,characterData:true});
  window.addEventListener('hashchange',schedule);window.addEventListener('popstate',schedule);document.addEventListener('change',schedule);
  mount();
})();

(function () {
  'use strict';
  if (location.origin !== 'https://mail.google.com' || window.top !== window.self) return;
  const activeFlag = 'data-luxi-au-care-guides-active';
  if (document.documentElement.hasAttribute(activeFlag)) return;
  document.documentElement.setAttribute(activeFlag,'');

  const folder = 'https://drive.google.com/drive/folders/1Vw34x70bKRMYUY2n2KstHsKKTaYddPMP';
  const guides = [
    {id:'1owQnLz9uE6m0c8G_f5jYmi0jxgSSrQ0S',name:'Carport care and maintenance instruction LL.pdf'},
    {id:'1vIOhO21Ey7eODJeCLl-efyMIlDngz5Py',name:'Fibre Cement Furniture maintenance instruction LL.pdf'},
    {id:'1ToX2Dlgy05_rqyHzY9_sBTIxzs1ufcdd',name:'Maintenance Guide For Aluminium Furniture-LL.pdf'},
    {id:'1iouLh9xfBu6xn9D0BYH7QLf4vvNXSb8i',name:'Patio cover care and maintenance instruction LL.pdf'},
    {id:'1es830L100ZtxunHr2M4osQyaO3eceRww',name:'Pergola care and maintenance instruction LL.pdf'},
    {id:'1UFqfGlISX8ar7o1dS0mmokwOLoPWonmX',name:'Sunbrella® Fabric care and maintenance instruction LL.pdf'},
    {id:'1tVgibQgqGwfpS1Ilk6oFV33VqbqascZN',name:'Teak care and maintenance instruction LL.pdf'}
  ];
  const attachSelector = '[command="+Att"],[aria-label="Attach files"],[data-tooltip="Attach files"]';
  const bodySelector = '[contenteditable="true"][aria-label="Message Body"],[contenteditable="true"][role="textbox"]';
  const buttonClass = 'luxi-au-care-guides';
  const composeButtons = new WeakMap();
  const visible = element => Boolean(element.getClientRects().length && getComputedStyle(element).visibility === 'visible');

  function make(tag, text) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (tag === 'button') element.type = 'button';
    return element;
  }

  function requestPdf(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET', url, responseType: 'arraybuffer', anonymous: true, timeout: 20000,
        onload(response) {
          if (response.status >= 200 && response.status < 300) {
            resolve(response.response);
          } else reject(new Error('Google Drive returned HTTP ' + response.status + '.'));
        },
        onerror: () => reject(new Error('Could not reach Google Drive.')),
        ontimeout: () => reject(new Error('Google Drive took too long to respond.'))
      });
    });
  }

  async function downloadGuide({id, name}) {
    const data = await requestPdf('https://drive.usercontent.google.com/download?export=download&id=' + encodeURIComponent(id));
    if (new TextDecoder().decode(data?.slice(0, 5)) !== '%PDF-') {
      throw new Error('Google Drive did not return a PDF for ' + name + '.');
    }
    return new File([data], name, {type: 'application/pdf'});
  }

  function composeEditor(control) {
    for (let root = control.parentElement; root && root !== document.body; root = root.parentElement) {
      const editors = [...root.querySelectorAll(bodySelector)].filter(visible);
      if (editors.length === 1) return editors[0];
      if (editors.length > 1 || root.matches('[role="dialog"],[role="listitem"]')) break;
    }
    return null;
  }

  function composeControls() {
    const controls = new Map();
    for (const control of document.querySelectorAll(attachSelector)) {
      if (!visible(control) || control.parentElement?.closest(attachSelector)) continue;
      const editor = composeEditor(control);
      if (!editor) continue;
      const current = controls.get(editor);
      if (!current || (!current.matches('[command="+Att"]') && control.matches('[command="+Att"]'))) {
        controls.set(editor, control);
      }
    }
    return controls;
  }

  function attachmentInput(editor) {
    const control = composeControls().get(editor);
    if (!control) return null;
    for (let root = control.parentElement; root && root !== document.body; root = root.parentElement) {
      if ([...root.querySelectorAll(bodySelector)].filter(visible).some(body => body !== editor)) break;
      const inputs = [...root.querySelectorAll('input[type="file"]:not([disabled])')];
      if (inputs.length === 1) return inputs[0];
      if (inputs.length > 1 || root.matches('[role="dialog"],[role="listitem"]')) break;
    }
    return null;
  }

  function openGuides(editor) {
    if (!composeControls().has(editor)) return;
    const panel = make('dialog');
    panel.setAttribute('aria-label', 'Australian Care Guides');
    panel.style.cssText = 'width:min(490px,calc(100% - 32px));max-height:85vh;overflow:auto;padding:18px;border:1px solid #a0cec7;border-radius:12px;color:#102f32;background:#fff;box-shadow:0 12px 44px #102f3244;font:14px/1.5 Arial,sans-serif';
    const header = make('header'), title = make('strong', 'Australian Care Guides'), close = make('button', 'Close');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;font-size:18px;margin:-18px -18px 8px;padding:12px 18px;background:#09cbbe;color:#102f32';
    header.append(title, close);
    const list = make('div'), actions = make('div'), attach = make('button', 'Attach selected PDFs');
    const status = make('p'), link = make('a', 'Open folder in Drive');
    status.setAttribute('role', 'status');
    link.href = folder;link.target = '_blank';link.rel = 'noopener noreferrer';
    actions.style.cssText = 'display:flex;align-items:center;gap:14px;margin-top:14px;flex-wrap:wrap';
    const actionStyle = 'padding:6px 10px;border:1px solid #a0cec7;border-radius:5px;color:#102f32;cursor:pointer;font:inherit';
    close.style.cssText = actionStyle + ';background:#ebfaf8';
    attach.style.cssText = actionStyle + ';background:#09cbbe;font-weight:700';
    actions.append(attach, link);
    close.onclick = () => panel.close();attach.disabled = true;
    panel.append(header, list, actions, status);
    document.body.append(panel);panel.showModal();
    panel.addEventListener('close', () => panel.remove(), {once: true});
    const choices = guides.map(guide => {
      const label = make('label'), checkbox = make('input');
      label.style.cssText = 'display:flex;align-items:flex-start;gap:8px;padding:7px 0;border-bottom:1px solid #cee5e2';
      checkbox.type = 'checkbox';label.append(checkbox, document.createTextNode(guide.name));list.append(label);
      return {guide, checkbox};
    });
    list.onchange = () => { attach.disabled = !choices.some(({checkbox}) => checkbox.checked); };
    attach.onclick = async () => {
      attach.disabled = true;
      for (const {checkbox} of choices) checkbox.disabled = true;
      status.textContent = 'Downloading selected PDFs…';
      try {
        const selected = choices.filter(({checkbox}) => checkbox.checked);
        const transfer = new DataTransfer();
        for (const {guide} of selected) {
          if (!panel.open) return;
          transfer.items.add(await downloadGuide(guide));
        }
        if (!panel.open) return;
        const input = attachmentInput(editor);
        if (!input) throw new Error('Gmail’s attachment field is unavailable. Use the paperclip and attach the PDFs from Drive.');
        input.files = transfer.files;
        input.dispatchEvent(new Event('input', {bubbles: true}));
        input.dispatchEvent(new Event('change', {bubbles: true}));
        panel.close();
      } catch (error) {
        status.textContent = error.message;
        for (const {checkbox} of choices) checkbox.disabled = false;
        attach.disabled = false;
      }
    };
  }

  let scheduled = false;
  function mount() {
    scheduled = false;
    const mounted = new Set();
    for (const [editor,control] of composeControls()) {
      let button = composeButtons.get(editor);
      if (!button) {
        button = make('button', 'Care Guides (AU)');
        button.className = buttonClass;
        button.style.cssText = 'margin:0 4px;padding:5px 9px;border:0;border-radius:14px;background:#09cbbe;color:#102f32;font:700 12px Arial,sans-serif;white-space:nowrap;cursor:pointer';
        button.onclick = () => openGuides(editor);
        composeButtons.set(editor,button);
      }
      if (button.parentElement !== control.parentElement) control.before(button);
      mounted.add(button);
    }
    for (const button of document.querySelectorAll('.'+buttonClass)) {
      if (!mounted.has(button)) button.remove();
    }
  }

  new MutationObserver(() => {
    if (!scheduled) {
      scheduled = true;
      requestAnimationFrame(mount);
    }
  }).observe(document.body, {childList: true, subtree: true});
  mount();
})();
