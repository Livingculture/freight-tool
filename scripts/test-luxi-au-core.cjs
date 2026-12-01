const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const source=fs.readFileSync('userscripts/luxi-living-au-all-in-one.user.js','utf8');
assert(!/^\/\/ @match.*go\.cin7\.com/m.test(source));
assert(!/@resource|livingculture\.co\.nz|living-culture-workflow|qyapi|supabase|NZSO|0800/.test(source),'AU bundle must have no NZ resources, defaults or integrations');
(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL || undefined});
 try{
  const gmail=await browser.newPage();
  await gmail.route('https://mail.google.com/**',route=>route.request().url().endsWith('/au-test.js')
   ? route.fulfill({contentType:'application/javascript',body:source})
   : route.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':"require-trusted-types-for 'script'; trusted-types 'none'"},
    body:'<script defer src="/au-test.js"></script><script defer src="/au-test.js"></script>'+['draft-a','draft-b'].map(id=>'<div role="dialog" id="'+id+'"><div contenteditable="true" aria-label="Message Body">Draft</div><div class="toolbar"><button aria-label="Attach files">Alternate</button><button command="+Att">Attach files</button><button data-tooltip="Attach files">Alternate</button></div><input type="file" hidden></div>').join('')}));
  await gmail.goto('https://mail.google.com/mail/u/0/');
  await gmail.evaluate(()=>{
   window.attachments=[];window.requests=[];
   document.addEventListener('change',event=>{
    if(event.target.type==='file')window.attachments.push([event.target.parentElement.id,[...event.target.files].map(file=>file.name)]);
   });
   window.GM_xmlhttpRequest=options=>{
    const url=new URL(options.url);
    window.requests.push(options.url);
    if(url.hostname==='drive.usercontent.google.com' && url.searchParams.get('id')==='1es830L100ZtxunHr2M4osQyaO3eceRww'){
     options.onload({status:200,response:new TextEncoder().encode('%PDF-1.4').buffer});
    }else throw new Error('Unexpected URL '+url);
   };
  });
  assert.equal(await gmail.getByRole('button',{name:'Care Guides (AU)'}).count(),2,'One picker per draft despite multiple Gmail attach controls');
  await gmail.evaluate(()=>{
   const toolbar=document.querySelector('#draft-a .toolbar');
   const old=toolbar.querySelector('[command="+Att"]');
   const replacement=old.cloneNode(true);
   old.replaceWith(replacement);
   toolbar.append(replacement.cloneNode(true));
  });
  await gmail.waitForFunction(()=>document.querySelectorAll('#draft-a .luxi-au-care-guides').length===1);
  assert.equal(await gmail.locator('#draft-a').getByRole('button',{name:'Care Guides (AU)'}).evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(9, 203, 190)');
  await gmail.locator('#draft-a').getByRole('button',{name:'Care Guides (AU)'}).click();
  const guides=gmail.getByRole('dialog',{name:'Australian Care Guides'});
  assert.equal(await guides.getByRole('checkbox').count(),7);
  assert.deepEqual(await gmail.evaluate(()=>window.requests),[],'Open the picker without parsing or fetching a Drive page');
  await guides.getByRole('checkbox',{name:'Pergola care and maintenance instruction LL.pdf'}).check();
  await guides.getByRole('button',{name:'Attach selected PDFs'}).click();
  await guides.waitFor({state:'detached'});
  assert.deepEqual(await gmail.evaluate(()=>window.attachments),[['draft-a',['Pergola care and maintenance instruction LL.pdf']]]);
  await gmail.close();
  for(const scenario of ['luxi','other-account','unknown-account','omni','order-tab']){
   const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
   page.on('pageerror',error=>errors.push(error.message));
   await page.route('**/*',route=>route.fulfill({contentType:'text/html',body:`<header><select id="company" style="position:fixed;right:20px;top:20px;width:220px;height:32px">
    <option>${scenario==='other-account'?'Another Company Pty Ltd':scenario==='unknown-account'?'Choose account':'Luxi Living Pty Ltd'}</option><option>Another Company Pty Ltd</option><option>Luxi Living Pty Ltd</option></select></header>
    <div role="listbox" style="position:fixed;right:20px;top:70px"><span role="option"><a>Luxi Living Pty Ltd</a></span></div>
    <main style="margin-top:200px"><section><h2>QUOTE</h2><button id="lc-caribbean-stock-button">Caribbean Stock</button><button id="lc-cin7-new-products-button">New Products</button><button id="lc-omni-clearance-info-button">Clearance Info</button><div><button id="scan">Scan</button></div><label for="sale-comments">Comments</label><textarea id="sale-comments"></textarea><label for="quote-memo">Quote Memo</label><textarea id="quote-memo"></textarea><button id="save">Save</button></section></main>`}));
   await page.goto(scenario==='omni'?'https://go.cin7.com/Cloud/TransactionEntry/TransactionEntry.aspx':'https://inventory.dearsystems.com/Sale#'+(scenario==='order-tab'?'tabOrder':'tabQuote'));
   await page.evaluate(()=>{
    window.settings={'lc-install-fee-data-v4':'ignore NZ data'};window.requests=[];window.saved=0;document.getElementById('save').onclick=()=>window.saved++;
    window.GM_getValue=(key,fallback)=>window.settings[key] ?? fallback;window.GM_setValue=(key,value)=>window.settings[key]=value;
    window.GM_xmlhttpRequest=options=>{
     window.requests.push(options.url);let cancelled=false;
     setTimeout(()=>{if(!cancelled)options.onload({status:200,responseText:options.url.includes('/document/')?
      '<h1>Information on Quotes</h1><p>General aftercare note</p><p>Custom Made Terms and Conditions. (Installation required quotes)</p><p>Fictional Australian terms</p><p>Instock Items (Attach to the bottom of all quotes)</p><p>Fictional stock wording</p>':options.url.includes('au-text-example')?'Title,Text\r\nExample,"First line, quoted\nSecond line"':options.url.includes('au-product-example')?
      'SKU,Product,Price,Unit,Notes\nAU-DEMO,Example product,123.45,each,"<img src=x onerror=alert(1)>"':
      ['ProductCode,Name,PriceTier1','AU-SERVICE,Assembly Call Out Fee,0','AU-BALTIC,Assembly Baltic Pergola,1200',
       ...Array.from({length:30},(_,index)=>'AU-FENCE-'+index+',Assembly Fence Panel,150')].join('\n')});},20);
     return {abort(){cancelled=true;}};
    };
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>window.copied=text}});
   });
   await page.addScriptTag({content:source});
   assert.equal(await page.locator('#lc-caribbean-stock-button').isVisible(), !['luxi','order-tab'].includes(scenario));
   assert.equal(await page.locator('#lc-cin7-new-products-button').isVisible(), !['luxi','order-tab'].includes(scenario));
   assert.equal(await page.locator('#lc-omni-clearance-info-button').isVisible(), !['luxi','order-tab'].includes(scenario));
   const bar=page.locator('#luxi-au-quote-tools');
   if(scenario!=='luxi'){
    assert.equal(await bar.count(),0,scenario);assert.deepEqual(await page.evaluate(()=>window.requests),[]);await page.close();continue;
   }
   await bar.waitFor();
   assert.equal(await page.getByRole('button',{name:'New Products',exact:true}).count(),0);assert.equal(await page.evaluate(()=>window.requests.length),0,'No external calls before a configured module is opened');
   const headerCenters=await bar.locator('.au-header > *').evaluateAll(elements=>elements.map(element=>{
    const rect=element.getBoundingClientRect();
    return Math.round(rect.top+rect.height/2);
   }));
   assert.equal(headerCenters.length,4);
   assert.equal(new Set(headerCenters).size,1,'Show the label and all three shortcuts on one row');
   assert.equal(await page.locator('#scan + #luxi-au-quote-inline').count(),1);
   await page.evaluate(()=>{
    const actions=document.querySelector('#luxi-au-quote-inline .au-products');
    for(const id of ['lc-omni-clearance-info-button','lc-cin7-new-products-button']){
     actions.append(document.getElementById(id));
    }
   });
   assert.equal(await page.getByRole('button',{name:/^(?:Clearance Info|New Products)$/}).count(),0,
    'Legacy shortcuts stay hidden when their scripts move them beside Promo Summary');
   await page.evaluate(()=>{
    const scan=document.getElementById('scan');
    scan.before(document.getElementById('lc-omni-clearance-info-button'),document.getElementById('lc-cin7-new-products-button'));
   });
   assert.equal(await page.locator('label[for="quote-memo"] + #luxi-au-memo-inline').count(),1);
   for(const name of ['Install Fees','Custom Products','Quote Memo']){
    assert.equal(await page.getByRole('button',{name,exact:true}).evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
   }
   await page.getByRole('button',{name:'Install Fees',exact:true}).click();
   await page.getByText('AU-SERVICE',{exact:true}).waitFor();
   const installDialog=page.getByRole('dialog',{name:'Installation Fees'});
   assert.equal(await installDialog.getByRole('button',{name:'Add',exact:true}).first().evaluate(el=>getComputedStyle(el).color),'rgb(255, 255, 255)');
   assert.equal(await installDialog.locator('header').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(9, 203, 190)');
   assert.equal(await installDialog.getByRole('row').nth(1).innerText(),'Common / Call Outs'.toUpperCase());
   assert.equal(await installDialog.getByRole('row').nth(2).getByRole('cell').first().getByRole('button',{name:'Add'}).count(),1);
   assert.equal(await installDialog.getByRole('cell',{name:'$1,200',exact:true}).count(),1);
   await installDialog.locator('.result').evaluate(element=>{element.scrollTop=300;});
   assert(await installDialog.locator('.result').evaluate(element=>element.scrollTop>0));
   assert.equal(await installDialog.locator('thead th').first().evaluate(element=>Math.round(element.getBoundingClientRect().top)),
    await installDialog.locator('.result').evaluate(element=>Math.round(element.getBoundingClientRect().top)));
   await installDialog.getByRole('searchbox').fill('AU-SERVICE');
   await installDialog.getByText('1 result',{exact:true}).waitFor();
   assert.equal(await installDialog.getByText('Pergolas / Baltic',{exact:true}).count(),0);
   assert.equal(new URL((await page.evaluate(()=>window.requests))[0]).searchParams.get('gid'),'186466926','Install Fees uses the supplied Australian assembly tab');
   assert.equal(await page.getByRole('cell',{name:'$0',exact:true}).count(),1,'Preserve zero-priced source entries');
   await page.evaluate(() => {
    document.querySelector('main section').insertAdjacentHTML('beforeend',
      '<table><tr><th>Product</th><th>Price</th></tr><tr><td>Existing product</td><td><input value="55"></td></tr><tr><td id="product"><input id="sku"></td><td><input id="fee" value="9"></td></tr></table>');
    document.getElementById('sku').addEventListener('input', event => {
      const input=event.target, rect=input.getBoundingClientRect();
      const option=document.createElement('div');option.setAttribute('role','option');
      option.textContent='AU-SERVICE Australian assembly';
      option.style.cssText=`position:fixed;top:${rect.bottom}px;left:${rect.left}px;width:180px;height:25px`;
      option.onclick=()=>{document.getElementById('product').textContent='AU-SERVICE Australian assembly';option.remove();};
      document.body.append(option);
    });
   });
   await page.getByRole('button',{name:'Add',exact:true}).click();
   await page.getByText('Added AU-SERVICE at AUD 0. Review the line before saving.').waitFor();
   assert.equal(await page.locator('#fee').inputValue(),'0');
   assert.equal(await page.evaluate(()=>window.saved),0,'Adding a product must never save the quote');
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Quote Memo',exact:true}).click();
   const memoDialog=page.getByRole('dialog',{name:'Quote Memo'});
   const memoPreview=memoDialog.getByRole('textbox',{name:/Custom Made Terms and Conditions/});
   assert.equal(await memoPreview.inputValue(),'Fictional Australian terms');
   assert.equal(await memoDialog.getByRole('button',{name:'Copy',exact:true}).count(),3,'Separate memo sections from source document');
   assert((await memoDialog.boundingBox()).width<=340,'Quote Memo uses the compact side panel');
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Custom Products',exact:true}).click();
   const customDialog=page.getByRole('dialog',{name:'Custom Products'});
   await customDialog.getByText('55 results',{exact:true}).waitFor();
   const customCodes=await customDialog.locator('button.sku').allTextContents();
   assert.equal(new Set(customCodes).size,55,'List each Australian SKU once');
   assert.match(await customDialog.getByRole('link',{name:'Open Australian source'}).getAttribute('href'),/1SUYfrfm3Dw6qbLWbEPTJZQav7xeqqWpV/);
   assert.equal(await customDialog.getByRole('row',{name:/SK-02525/}).getByText('per m',{exact:true}).count(),1);
   assert.equal(await customDialog.getByRole('row',{name:/CS22824/}).getByRole('cell',{name:/\$299\.99.*per post/}).count(),1);
   await customDialog.getByRole('searchbox').fill('SK-00957');
   await customDialog.getByText('1 result',{exact:true}).waitFor();
   assert.equal(await customDialog.getByText('per m²',{exact:true}).count(),1);
   await customDialog.getByRole('button',{name:'Copy SKU SK-00957'}).click();
   assert.equal(await page.evaluate(()=>window.copied),'SK-00957');
   await page.evaluate(()=>{
    const grid=document.getElementById('product').closest('table');
    grid.insertAdjacentHTML('beforeend','<tr><td id="custom-product"><input id="custom-code"></td><td><input id="custom-price" value="10"></td></tr>');
    document.getElementById('custom-code').addEventListener('input',event=>{
     const rect=event.target.getBoundingClientRect(),option=document.createElement('div');
     option.setAttribute('role','option');option.textContent='SK-00957 Baltic Manual Pergola';
     option.style.cssText='position:fixed;left:'+rect.left+'px;top:'+rect.bottom+'px;width:180px;height:25px';
     option.onclick=()=>{document.getElementById('custom-product').textContent=option.textContent;option.remove();};
     document.body.append(option);
    });
   });
   await customDialog.getByRole('button',{name:'Add',exact:true}).click();
   await customDialog.getByText('Added SK-00957 at AUD 799. Review the line before saving.').waitFor();
   assert.equal(await page.locator('#custom-price').inputValue(),'799');
   assert.equal(await page.locator('#fee').inputValue(),'0','Leave earlier quote lines alone');
   assert.equal(await page.evaluate(()=>window.saved),0);
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Custom Comments',exact:true}).click();
   await page.getByLabel('Product',{exact:true}).fill('Fictional custom product');
   await page.getByLabel('Width (mm)',{exact:true}).fill('2500');
   assert.equal(await page.getByLabel('Comment preview',{exact:true}).inputValue(),'Product: Fictional custom product\nWidth (mm): 2500');
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Promo Summary',exact:true}).click();
   await page.getByText('The Australian source has not been configured yet.').waitFor();
   await page.getByRole('button',{name:'Set Australian source'}).click();
   await page.getByLabel('Custom Comments',{exact:true}).fill('https://docs.google.com/spreadsheets/d/au-text-example/edit#gid=12');
   await page.getByLabel('Install Fees',{exact:true}).fill('https://docs.google.com/spreadsheets/d/au-product-example/edit?gid=34');
   await page.getByRole('button',{name:'Save Australian sources'}).click();
   await page.getByText('Australian sources saved.').waitFor();
   const settings=await page.evaluate(()=>window.settings);
   assert.equal(settings['lc-install-fee-data-v4'],'ignore NZ data');assert(settings['luxi-au-core-settings-v1']);
   await page.getByLabel('Promo Summary',{exact:true}).fill('https://example.test/private');
   await page.getByRole('button',{name:'Save Australian sources'}).click();await page.getByText('Use a Google Sheets, Google Docs or Drive source link.').waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Custom Comments',exact:true}).click();
   await page.getByText('Australian source loaded.').waitFor();
   await page.getByRole('button',{name:'Fill field',exact:true}).click();
   assert.equal(await page.locator('#sale-comments').inputValue(),'First line, quoted\nSecond line');
   assert.equal(await page.locator('#quote-memo').inputValue(),'');
   assert.equal(await page.evaluate(()=>window.saved),0,'Filling text does not save or authorise a quote');
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.evaluate(()=>{
    for(const [id,text] of [['sale-comments','Comments'],['quote-memo','Quote Memo']]){
     const label=document.querySelector(`label[for="${id}"]`);
     const editor=document.getElementById(id);
     const group=document.createElement('div');
     group.innerHTML=`<div><strong>${text}</strong></div><div></div>`;
     label.replaceWith(group);
     group.lastElementChild.append(editor);
     editor.value='';
    }
    document.querySelector('main section').insertAdjacentHTML('beforeend',
     '<table><tr><th><span>Comments</span></th></tr><tr><td><textarea id="line-comment"></textarea></td></tr></table>');
   });
   await page.getByRole('button',{name:'Custom Comments',exact:true}).click();
   await page.getByText('Australian source loaded.').waitFor();
   await page.getByRole('button',{name:'Fill field',exact:true}).click();
   assert.equal(await page.locator('#sale-comments').inputValue(),'First line, quoted\nSecond line');
   assert.equal(await page.locator('#line-comment').inputValue(),'','Leave line comments alone');
   assert.equal(await page.locator('#quote-memo').inputValue(),'');
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Quote Memo',exact:true}).click();
   await memoPreview.waitFor();
   await memoDialog.getByRole('button',{name:'Fill Quote Memo',exact:true}).first().click();
   assert.equal(await page.locator('#quote-memo').inputValue(),'General aftercare note');
   assert.equal(await page.locator('#sale-comments').inputValue(),'First line, quoted\nSecond line');
   assert.equal(await page.evaluate(()=>window.saved),0);
   await memoDialog.waitFor({state:'detached'});
   await page.evaluate(()=>{
    const memo=document.getElementById('quote-memo');
    const control=memo.parentElement;
    control.parentElement.firstElementChild.remove();
    control.insertAdjacentHTML('beforeend','<textarea id="memo-mirror" aria-hidden="true"></textarea><fieldset aria-hidden="true"><legend style="visibility:hidden">Quote memo</legend></fieldset>');
    memo.placeholder='Write your note here...';
    memo.value='';
    memo.addEventListener('input',event=>window.memoInput=event.data);
   });
   await page.getByRole('button',{name:'Quote Memo',exact:true}).click();
   await memoPreview.waitFor();
   await memoDialog.getByRole('button',{name:'Fill Quote Memo',exact:true}).first().click();
   await memoDialog.waitFor({state:'detached'});
   assert.equal(await page.locator('#quote-memo').inputValue(),'General aftercare note');
   assert.equal(await page.evaluate(()=>window.memoInput),'General aftercare note');
   assert.equal(await page.locator('#memo-mirror').inputValue(),'');
   assert.equal(await page.locator('#sale-comments').inputValue(),'First line, quoted\nSecond line');
   assert.equal(await page.evaluate(()=>document.activeElement.id),'quote-memo');
   await page.getByRole('button',{name:'Install Fees',exact:true}).click();
   await page.getByText('AU-DEMO',{exact:true}).waitFor();
   assert.equal(await page.locator('#luxi-au-quote-dialog').locator('img').count(),0,'Source text is never rendered as executable HTML');
   await page.getByRole('button',{name:'Copy SKU AU-DEMO',exact:true}).click();assert.equal(await page.evaluate(()=>window.copied),'AU-DEMO');
   assert((await page.evaluate(()=>window.requests)).every(url=>url.startsWith('https://docs.google.com/')));
   await page.locator('#company').selectOption({index:1});await bar.waitFor({state:'detached'});
   assert.equal(await page.locator('#lc-cin7-new-products-button').isVisible(),true);
   assert.equal(await page.locator('#lc-caribbean-stock-button').isVisible(),true,'The stock button returns outside the Luxi account');
   assert.equal(await page.locator('#luxi-au-quote-inline, #luxi-au-memo-inline').count(),0,'Switching company removes inline buttons');
   assert.equal(await page.locator('#luxi-au-quote-dialog').count(),0,'Switching company removes both toolbar and open data');
   assert.deepEqual(errors,[]);await page.close();
  }
  console.log('PASS Luxi AU: separate account/route/settings, no NZ resources or fallback data, configured sources only, CSV quoting, text fill, manual SKU copy, safe rendering and account switching.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
