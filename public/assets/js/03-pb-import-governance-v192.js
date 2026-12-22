(function(){
  const VERSION='1.9.9';
  function adminAllowed(){try{return typeof isAdminUser==='function'&&isAdminUser()}catch(e){return false}}
  function imports(){if(!Array.isArray(data.productImportBatches))data.productImportBatches=[];return data.productImportBatches}
  function cloneValue(v){return JSON.parse(JSON.stringify(v))}
  function importStatusClass(status){return status==='Completed'?'good':status==='Pending sync'?'warn':status==='Undone'?'warn':status==='Failed'?'bad':'blue'}
  function fmtDate(v){try{return new Date(v).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})}catch(e){return v||''}}
  function batchById(id){return imports().find(function(b){return b.id===id})}
  function importHistoryHtml(){
    if(!adminAllowed())return '<div class="notice-item"><strong>Admin access required</strong><p class="muted">Import history, rollback and log deletion are restricted to administrators.</p></div>';
    const rows=imports().slice().sort(function(a,b){return String(b.createdAt).localeCompare(String(a.createdAt))}).slice(0,25);
    if(!rows.length)return '<div class="notice-item"><strong>No catalogue uploads yet</strong><p class="muted">Completed imports will appear here with the uploader, source file, result and rollback controls.</p></div>';
    return '<div class="import-history">'+rows.map(function(b){
      const canUndo=b.status==='Completed'&&((Array.isArray(b.changes)&&b.changes.length)||(b.changesArchived===true&&Number(b.changeCount)>0));
      const canRetry=b.status==='Pending sync';
      return '<article class="import-history-card"><div class="import-history-top"><div><strong>'+escapeHtml(b.fileName||'Pasted catalogue')+'</strong><div class="muted">'+escapeHtml(fmtDate(b.createdAt))+' by '+escapeHtml(b.user||'Unknown user')+'</div></div><span class="pill '+importStatusClass(b.status)+'">'+escapeHtml(b.status||'Completed')+'</span></div><div class="import-history-meta"><span class="pill good">'+Number(b.created||0)+' created</span><span class="pill blue">'+Number(b.updated||0)+' updated</span><span class="pill warn">'+Number(b.failed||0)+' failed</span><span class="pill">'+Number(b.total||0)+' rows</span></div>'+(b.reason?'<p class="muted">'+escapeHtml(b.reason)+'</p>':'')+'<div class="import-history-actions"><button class="secondary" data-import-details="'+b.id+'">View details</button>'+(canRetry?'<button data-retry-import-sync="'+b.id+'">Retry shared save</button>':'')+(canUndo?'<button class="warning-button" data-undo-import="'+b.id+'">Undo import</button>':'')+'<button class="secondary" data-export-import-errors="'+b.id+'">Error report</button><button class="danger-button" data-delete-import-log="'+b.id+'">Delete log</button></div></article>'
    }).join('')+'</div>';
  }
  const originalBulkPage=bulkProductCreatePage;
  bulkProductCreatePage=function(){
    const headers=productExportHeaders().join(','),sample=productBulkSampleCsv(),isAdmin=adminAllowed();
    return panel('Import Product Catalogue','Import products from a spreadsheet: checked first, recorded, and an admin can undo it.','<div class="import-admin-banner"><div><strong>Pool Bros import</strong><p>Every committed upload is protected, audited and recoverable.</p></div><span class="admin-lock">'+(isAdmin?'🔐 Admin controls enabled':'🔒 Standard access')+'</span></div><div class="import-governance-hero"><div><span class="eyebrow">Product data</span><h2>Import safely, review clearly, recover confidently.</h2><p class="muted">The import is staged first. Nothing changes until validation has completed and an authorised user confirms the commit.</p><div class="import-stepper"><div class="import-step active" data-import-step="1"><strong>1</strong><span>Select file</span></div><div class="import-step" data-import-step="2"><strong>2</strong><span>Validate</span></div><div class="import-step" data-import-step="3"><strong>3</strong><span>Review</span></div><div class="import-step" data-import-step="4"><strong>4</strong><span>Commit</span></div></div></div><aside class="import-safety-card"><strong>Built-in protection</strong><div class="import-safety-list"><div class="import-safety-item"><span class="import-safety-icon">✓</span><span>Existing records are snapshotted before updates.</span></div><div class="import-safety-item"><span class="import-safety-icon">✓</span><span>Duplicate SKUs, barcodes and supplier SKUs are flagged.</span></div><div class="import-safety-item"><span class="import-safety-icon">✓</span><span>Admin can undo a completed batch with a mandatory reason.</span></div></div></aside></div><div class="import-workspace"><main class="import-main"><div class="import-dropzone"><h3>Upload product catalogue</h3><p class="muted">Use the Pool Shed CSV template. Your file is previewed before any data is changed.</p><div class="action-row" style="justify-content:center"><button class="secondary" data-product-template="true">Download branded template</button><button data-product-bulk-upload="true">Choose CSV file</button></div><div id="selectedImportFile" class="muted">No file selected. You can also paste CSV below.</div></div><label>Required columns<textarea id="bulkProductHeaders" readonly rows="2">'+headers+'</textarea></label><label>Paste catalogue CSV<textarea id="bulkProductCsv" rows="11" placeholder="'+escapeHtml(sample)+'"></textarea></label><div class="action-row"><button class="secondary" data-product-view="list">Back to catalogue</button><button data-product-bulk-preview="true">Validate and preview</button></div><div id="bulkProductPreview" style="margin-top:1rem"><div class="notice-item"><strong>Ready for validation</strong><p class="muted">Choose a file or paste rows, then select Validate and preview.</p></div></div><div class="import-confirm-bar"><div><strong>Final commit</strong><div class="muted" id="importCommitMessage">Preview the file before committing.</div></div><button data-product-bulk-create="true" disabled>Create / update products</button></div></main><aside class="import-side"><section class="import-safety-card"><strong>Before committing</strong><div class="import-safety-list"><div class="import-safety-item"><span class="import-safety-icon">1</span><span>Check the created and updated totals.</span></div><div class="import-safety-item"><span class="import-safety-icon">2</span><span>Resolve duplicate or missing-field errors.</span></div><div class="import-safety-item"><span class="import-safety-icon">3</span><span>Download the error report where required.</span></div></div></section><section class="import-safety-card" style="margin-top:1rem"><strong>Administrator import history</strong><p class="muted">Review, audit and safely undo completed batches.</p>'+importHistoryHtml()+'</section></aside></div>');
  };
  function validateImport(text){
    const parsed=parseBulkProductCsv(text),rows=parsed.rows.filter(function(r){return Object.values(r).some(Boolean)}),seenSku=new Set(),seenBarcode=new Set(),seenSupplier=new Set(),issues=[],prepared=[];
    rows.forEach(function(r,i){
      const row=i+2,sku=String(r.sku||'').trim(),barcode=String(r.barcode||'').trim(),sup=String(r.supplier||'').trim(),ss=String(r.supplierSku||'').trim(),key=(sup+'|'+ss).toLowerCase(),errors=[];
      if(!sku)errors.push('Missing Pool Bros SKU');
      if(!String(r.name||r.parentName||'').trim())errors.push('Missing product name');
      if(sku&&seenSku.has(sku.toLowerCase()))errors.push('Duplicate SKU in file');
      if(barcode&&seenBarcode.has(barcode.toLowerCase()))errors.push('Duplicate barcode in file');
      if(ss&&seenSupplier.has(key))errors.push('Duplicate supplier SKU for supplier in file');
      const barcodeOwner=barcode&&data.products.find(function(p){return !p.deleted&&String(p.barcode||'').toLowerCase()===barcode.toLowerCase()&&String(p.sku||'').toLowerCase()!==sku.toLowerCase()});
      const supplierOwner=ss&&data.products.find(function(p){return !p.deleted&&String(p.supplier||'').toLowerCase()===sup.toLowerCase()&&String(p.supplierSku||'').toLowerCase()===ss.toLowerCase()&&String(p.sku||'').toLowerCase()!==sku.toLowerCase()});
      if(barcodeOwner)errors.push('Barcode already used by '+barcodeOwner.sku);
      if(supplierOwner)errors.push('Supplier SKU already used by '+supplierOwner.sku);
      if(sku)seenSku.add(sku.toLowerCase());if(barcode)seenBarcode.add(barcode.toLowerCase());if(ss)seenSupplier.add(key);
      const existing=sku&&data.products.find(function(p){return String(p.sku||'').toLowerCase()===sku.toLowerCase()});
      if(errors.length)issues.push({row:row,sku:sku,errors:errors.join('; ')});
      prepared.push({row:row,data:r,errors:errors,mode:existing?'Update':'Create'});
    });
    return {rows:prepared,issues:issues,total:rows.length,created:prepared.filter(function(x){return x.mode==='Create'&&!x.errors.length}).length,updated:prepared.filter(function(x){return x.mode==='Update'&&!x.errors.length}).length,failed:issues.length};
  }
  previewBulkProductCsv=function(){
    const box=document.getElementById('bulkProductCsv'),preview=document.getElementById('bulkProductPreview'),button=document.querySelector('[data-product-bulk-create]'),msg=document.getElementById('importCommitMessage');if(!box||!preview)return;
    const v=validateImport(box.value);window.poolShedImportValidation=v;window.poolShedGroupedImportErrors=v.issues;
    document.querySelectorAll('[data-import-step]').forEach(function(el){const n=Number(el.dataset.importStep);el.classList.toggle('done',n<3);el.classList.toggle('active',n===3)});
    if(button)button.disabled=!v.total||v.failed>0;
    if(msg)msg.textContent=!v.total?'No valid rows found.':v.failed?v.failed+' issue(s) must be corrected before commit.':v.created+' new and '+v.updated+' existing products are ready to commit.';
    const rows=v.rows.slice(0,40).map(function(x){const r=x.data;return '<tr><td>'+x.row+'</td><td>'+escapeHtml(r.parentName||r.name||'')+'</td><td>'+escapeHtml(r.variantValue||'Standalone')+'</td><td class="field-code">'+escapeHtml(r.sku||'')+'</td><td><span class="pill '+(x.errors.length?'bad':x.mode==='Update'?'blue':'good')+'">'+(x.errors.length?'Blocked':x.mode)+'</span></td><td>'+escapeHtml(x.errors.join('; ')||'Ready')+'</td></tr>'}).join('');
    preview.innerHTML='<div class="import-summary-grid"><div class="import-summary-card"><span>Total rows</span><strong>'+v.total+'</strong></div><div class="import-summary-card"><span>New products</span><strong>'+v.created+'</strong></div><div class="import-summary-card"><span>Updates</span><strong>'+v.updated+'</strong></div><div class="import-summary-card"><span>Blocked</span><strong>'+v.failed+'</strong></div></div>'+(v.updated?'<div class="import-risk"><strong>Existing data will be updated</strong><div>Review '+v.updated+' matched SKU(s) carefully. A recovery snapshot will be recorded before commit.</div></div>':'')+'<div class="table-scroll"><table class="import-preview-table"><thead><tr><th>Row</th><th>Parent / product</th><th>Variant</th><th>SKU</th><th>Result</th><th>Validation</th></tr></thead><tbody>'+rows+'</tbody></table></div>'+(v.issues.length?'<div class="action-row" style="margin-top:.8rem"><button class="secondary" data-download-import-errors="true">Download error report</button></div>':'');
  };
  const baseApply=applyBulkProductCsv;
  applyBulkProductCsv=function(text){
    const validation=window.poolShedImportValidation||validateImport(text);
    if(!validation.total||validation.failed){return {total:validation.total,created:0,updated:0,skipped:0,failed:validation.failed,blocked:true}}
    const importedFields=new Set(parseBulkProductCsv(text).headers.filter(function(key){return productExportHeaders().includes(key)}));
    const beforeMap={};validation.rows.forEach(function(x){const sku=String(x.data.sku||'').trim().toLowerCase();const found=data.products.find(function(p){return String(p.sku||'').toLowerCase()===sku});if(found){const fields={},present=[];importedFields.forEach(function(key){if(Object.prototype.hasOwnProperty.call(found,key)){fields[key]=cloneValue(found[key]);present.push(key)}});beforeMap[sku]={delta:true,fields:fields,present:present,keys:Array.from(importedFields)}}});
    const result=baseApply(text);const changes=[],commitProducts=[];
    validation.rows.filter(function(x){return !x.errors.length}).forEach(function(x){const sku=String(x.data.sku||'').trim().toLowerCase();const after=data.products.find(function(p){return String(p.sku||'').toLowerCase()===sku});if(after){commitProducts.push(cloneValue(after));changes.push({productId:after.id,sku:after.sku,changeType:beforeMap[sku]?'updated':'created',before:beforeMap[sku]||null})}});
    const now=new Date().toISOString(),batch={id:'IMP-'+Date.now(),createdAt:now,fileName:window.poolShedImportFileName||'Pasted catalogue',source:window.poolShedImportFileName?'CSV upload':'Pasted CSV',user:(typeof currentUser==='function'&&currentUser().name)||'Current user',userId:(typeof currentUser==='function'&&currentUser().id)||'',status:'Saving',total:validation.total,created:result.created||0,updated:result.updated||0,failed:result.failed||0,changes:changes,errors:cloneValue(window.poolShedGroupedImportErrors||[]),version:VERSION};imports().push(batch);window.poolShedLastImportBatch=batch;window.poolShedLastImportProducts=commitProducts;
    return result;
  };
  function waitForWorkspaceSaveIdle(timeoutMs){
    const started=Date.now(),limit=Math.max(1500,Number(timeoutMs||12000));
    return new Promise(function(resolve){
      (function check(){
        if(typeof workspaceSaveInFlight==='undefined'||!workspaceSaveInFlight)return resolve(true);
        if(Date.now()-started>=limit)return resolve(false);
        setTimeout(check,120);
      })();
    });
  }
  function importProductSnapshots(batch){
    const wanted=new Set((batch&&batch.changes||[]).map(function(c){return String(c.sku||'').trim().toLowerCase()}).filter(Boolean));
    return (data.products||[]).filter(function(p){return wanted.has(String(p.sku||'').trim().toLowerCase())}).map(cloneValue);
  }
  function reapplyImportToCurrentWorkspace(batch,snapshots){
    if(!batch||!Array.isArray(snapshots)||!snapshots.length)return false;
    if(!Array.isArray(data.products))data.products=[];
    const changeBySku=new Map((batch.changes||[]).map(function(c){return [String(c.sku||'').trim().toLowerCase(),c]}));
    snapshots.forEach(function(snapshot,index){
      const sku=String(snapshot.sku||'').trim().toLowerCase();if(!sku)return;
      const existing=data.products.find(function(p){return String(p.sku||'').trim().toLowerCase()===sku});
      if(existing){
        const keepId=existing.id;
        Object.keys(existing).forEach(function(key){if(!(key in snapshot))delete existing[key]});
        Object.assign(existing,cloneValue(snapshot));
        existing.id=keepId||snapshot.id;
        const change=changeBySku.get(sku);if(change)change.productId=existing.id;
        return;
      }
      const idCollision=data.products.some(function(p){return String(p.id||'')===String(snapshot.id||'')});
      const copy=cloneValue(snapshot);
      if(idCollision)copy.id='P-IMP-'+Date.now()+'-'+index;
      data.products.push(copy);
      const change=changeBySku.get(sku);if(change)change.productId=copy.id;
    });
    if(!batch.transient){
      const list=imports();
      const existingBatch=list.find(function(item){return item.id===batch.id});
      if(existingBatch&&existingBatch!==batch)Object.assign(existingBatch,cloneValue(batch));
      else if(!existingBatch)list.push(batch);
    }
    return true;
  }
  async function persistImportBatchToSharedWorkspace(batch,snapshots){
    if(!batch)return false;
    snapshots=Array.isArray(snapshots)&&snapshots.length?snapshots:importProductSnapshots(batch);
    if(!snapshots.length){batch.status='Pending sync';batch.reason='Imported products are not available in the current workspace. Restore the browser Recovery copy before retrying.';saveAppData();return false}
    if(typeof navigator!=='undefined'&&!navigator.onLine){batch.status='Pending sync';batch.reason='Shared save is waiting for an internet connection. The import remains protected in this browser.';saveAppData();return false}
    if(typeof supabaseClient==='undefined'||!supabaseClient||typeof supabaseSession==='undefined'||!supabaseSession){
      batch.status='Pending sync';batch.reason='Shared save is waiting for an authenticated Pool Shed session. The import remains protected in this browser.';saveAppData();return false
    }

    batch.status='Completed';batch.reason='';
    for(let attempt=0;attempt<4;attempt+=1){
      reapplyImportToCurrentWorkspace(batch,snapshots);
      saveAppData();
      try{if(typeof remoteSaveTimer!=='undefined'){clearTimeout(remoteSaveTimer);remoteSaveTimer=null}}catch(_){}
      if(typeof writeOfflineSnapshot==='function')await writeOfflineSnapshot(true);
      const idle=await waitForWorkspaceSaveIdle(12000);
      if(!idle)continue;
      const saved=typeof saveRemoteWorkspace==='function'?await saveRemoteWorkspace(true):false;
      if(saved){
        batch.status='Completed';batch.reason='';
        window.poolShedLastImportProducts=null;
        return true;
      }
      // A concurrent user may have won the revision race. The core saver safely
      // reloads their newer master; reapply this import to that master and retry.
      await new Promise(function(resolve){setTimeout(resolve,250*(attempt+1))});
    }
    reapplyImportToCurrentWorkspace(batch,snapshots);
    batch.status='Pending sync';
    batch.reason='Products are protected locally, but the shared workspace did not confirm the save. Use Retry shared save before refreshing or closing Pool Shed.';
    saveAppData();
    return false;
  }
  async function persistProductSnapshotsToSharedWorkspace(snapshots,label){
    const rows=Array.isArray(snapshots)?snapshots.filter(Boolean):[];
    if(!rows.length)return false;
    const batch={
      id:'DIRECT-'+Date.now(),
      transient:true,
      status:'Completed',
      fileName:label||'Product catalogue update',
      changes:rows.map(function(p){return {productId:p.id,sku:p.sku,changeType:'updated',before:null}})
    };
    return persistImportBatchToSharedWorkspace(batch,rows);
  }
  window.PoolShedProductImportPersistence={
    persist:persistImportBatchToSharedWorkspace,
    persistProducts:persistProductSnapshotsToSharedWorkspace
  };

  bindBulkProductCreate=function(){
    const csvBox=document.getElementById('bulkProductCsv');if(!csvBox)return;
    document.querySelectorAll('[data-product-template]').forEach(function(btn){btn.addEventListener('click',function(){downloadCsv('pool-shed-branded-product-import-v1.9.csv',productExportHeaders(),[]);toast('Branded product import template downloaded.')})});
    document.querySelectorAll('[data-product-bulk-upload]').forEach(function(btn){btn.addEventListener('click',function(){const input=document.createElement('input');input.type='file';input.accept='.csv,text/csv';input.addEventListener('change',function(){const f=input.files&&input.files[0];if(!f)return;window.poolShedImportFileName=f.name;const label=document.getElementById('selectedImportFile');if(label)label.textContent=f.name+' selected';const reader=new FileReader();reader.onload=function(){csvBox.value=String(reader.result||'');previewBulkProductCsv()};reader.readAsText(f)});input.click()})});
    document.querySelectorAll('[data-product-bulk-preview]').forEach(function(btn){btn.addEventListener('click',previewBulkProductCsv)});
    document.querySelectorAll('[data-product-bulk-create]').forEach(function(btn){btn.addEventListener('click',async function(){if(btn.disabled)return;if(!adminAllowed())return toast('Only an administrator can commit a bulk product import.');const csvText=csvBox.value;const v=window.poolShedImportValidation||validateImport(csvText);const confirmation=v.updated?'This will create '+v.created+' and update '+v.updated+' existing products, then save them to the shared Pool Shed workspace. Continue?':'This will create '+v.created+' new products and save them to the shared Pool Shed workspace. Continue?';if(!confirm(confirmation))return;btn.disabled=true;const originalText=btn.textContent;btn.textContent='Saving to shared workspace…';const result=applyBulkProductCsv(csvText);if(result.blocked){btn.disabled=false;btn.textContent=originalText;return toast('Import blocked. Correct validation errors first.')}const batch=window.poolShedLastImportBatch,snapshots=window.poolShedLastImportProducts||[];saveAppData();const sharedSaved=await persistImportBatchToSharedWorkspace(batch,snapshots);document.querySelectorAll('[data-import-step]').forEach(function(el){el.classList.toggle('done',sharedSaved&&Number(el.dataset.importStep)<=4);el.classList.toggle('active',!sharedSaved&&Number(el.dataset.importStep)===4)});if(sharedSaved)toast(result.created+' created, '+result.updated+' updated. Shared workspace save confirmed.');else toast('Import is protected locally but is still waiting for the shared workspace. Use Retry shared save before refreshing.');productView='bulk';render()})});
  };
  // v1.180 (database 047): the undo details of a finished import are kept in their own table, not in the shared
  // workspace ("changesArchived"). Undo fetches them first; afterwards they are dropped from the workspace again.
  async function loadArchivedImportChanges(b){
    if(Array.isArray(b.changes)&&b.changes.length)return true;
    if(b.changesArchived!==true)return false;
    if(typeof supabaseClient==='undefined'||!supabaseClient||typeof supabaseClient.rpc!=='function')return false;
    try{const r=await supabaseClient.rpc('ps_import_batch_changes_get',{w:WORKSPACE_ID,batch:b.id});if(r.error||!Array.isArray(r.data)||!r.data.length)return false;b.changes=r.data;return true}catch(e){return false}
  }
  async function undoBatch(id){
    if(!adminAllowed())return toast('Only an administrator can undo an import.');const b=batchById(id);if(!b||b.status!=='Completed')return toast('This import is not available to undo.');
    if(!(await loadArchivedImportChanges(b)))return toast('The undo details for this import could not be loaded. Check the connection and try again.');
    const keepOut=function(){if(b.changesArchived===true)delete b.changes};const reason=prompt('Reason for undoing this import (required)');if(!reason||!reason.trim()){keepOut();return toast('A reason is required.')}if(!confirm('Undo '+(b.fileName||'this import')+'? Updated products will be restored. Newly created products will be archived safely.')){keepOut();return}
    let restored=0,archived=0;b.changes.slice().reverse().forEach(function(c){const idx=data.products.findIndex(function(p){return p.id===c.productId||String(p.sku).toLowerCase()===String(c.sku).toLowerCase()});if(c.changeType==='updated'&&c.before){if(c.before.delta){if(idx>=0){const target=data.products[idx],present=new Set(c.before.present||[]);(c.before.keys||Object.keys(c.before.fields||{})).forEach(function(key){if(present.has(key))target[key]=cloneValue(c.before.fields[key]);else delete target[key]})}restored++}else{if(idx>=0)data.products[idx]=cloneValue(c.before);else data.products.push(cloneValue(c.before));restored++}}else if(c.changeType==='created'&&idx>=0){data.products[idx].deleted=true;data.products[idx].active=false;data.products[idx].archivedAt=new Date().toISOString();data.products[idx].archiveReason='Bulk import rollback: '+reason;archived++}});
    keepOut();b.status='Undone';b.undoneAt=new Date().toISOString();b.undoneBy=(typeof currentUser==='function'&&currentUser().name)||'Current user';b.reason=reason;b.rollbackSummary=restored+' restored; '+archived+' archived';if(!Array.isArray(data.auditLog))data.auditLog=[];data.auditLog.push({id:'AUD-'+Date.now(),date:b.undoneAt,user:b.undoneBy,action:'Product import undone',product:'Catalogue',variant:'',previousValue:b.id,newValue:b.rollbackSummary,reason:reason});saveAppData();toast('Import undone: '+b.rollbackSummary);render();
  }
  document.addEventListener('click',function(e){
    const retry=e.target.closest('[data-retry-import-sync]');if(retry){const b=batchById(retry.dataset.retryImportSync);if(!b)return;retry.disabled=true;retry.textContent='Saving…';persistImportBatchToSharedWorkspace(b,importProductSnapshots(b)).then(function(ok){toast(ok?'Shared workspace save confirmed.':'Shared save is still pending. Keep Pool Shed open and try again.');render()});return}
    const undo=e.target.closest('[data-undo-import]');if(undo){undoBatch(undo.dataset.undoImport);return}
    const del=e.target.closest('[data-delete-import-log]');if(del){if(!adminAllowed())return toast('Admin access required.');const b=batchById(del.dataset.deleteImportLog);if(!b)return;if(b.status==='Completed')return toast('Undo a completed import before deleting its audit log.');const reason=prompt('Reason for deleting this import log (required)');if(!reason||!reason.trim())return;if(!confirm('Delete this import history entry? Product data will not be changed.'))return;data.productImportBatches=imports().filter(function(x){return x.id!==b.id});if(!Array.isArray(data.auditLog))data.auditLog=[];data.auditLog.push({id:'AUD-'+Date.now(),date:new Date().toISOString(),user:(typeof currentUser==='function'&&currentUser().name)||'Current user',action:'Import log deleted',product:'Catalogue',previousValue:b.id,newValue:'Deleted log',reason:reason});saveAppData();render();return}
    const det=e.target.closest('[data-import-details]');if(det){const b=batchById(det.dataset.importDetails);if(!b)return;alert((b.fileName||'Import')+'\nStatus: '+b.status+'\nCreated: '+b.created+'\nUpdated: '+b.updated+'\nFailed: '+b.failed+'\nUploader: '+b.user+'\nDate: '+fmtDate(b.createdAt)+(b.rollbackSummary?'\nRollback: '+b.rollbackSummary:''));return}
    const err=e.target.closest('[data-export-import-errors]');if(err){const b=batchById(err.dataset.exportImportErrors);downloadCsv('pool-shed-import-errors-'+(b?b.id:'report')+'.csv',['row','sku','errors'],(b&&b.errors)||[]);return}
  });
})();