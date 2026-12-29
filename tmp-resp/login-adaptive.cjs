const {chromium}=require('playwright');
const {baseURL,openPage,sweepWidths}=require('./lib/target.cjs');
if(new URL(baseURL).hostname!=='localhost') throw Error(baseURL);
setTimeout(()=>process.exit(2),150000).unref();
function measure(){
 const q=s=>[...document.querySelectorAll(s)].filter(e=>e.offsetWidth);
 const problems=[];
 const frame=q('.dg-login__frame')[0];
 if(frame && innerWidth<640){
  const {left,right}=frame.getBoundingClientRect();
  const arch=q('.dg-login__arch')[0].getBoundingClientRect();
  if(Math.abs(left-20)>0.5 || Math.abs(innerWidth-right-20)>0.5 || (innerWidth===320 && Math.abs(arch.width-230)>0.5)) problems.push(`frame:${left}/${right}, arch:${arch.width}`);
 }
 const lines=e=>{const range=document.createRange();range.selectNodeContents(e);return range.getClientRects().length};
 const names=['showcase-top','eyebrow','member-badge','step-label','steps','title','eyebrow-row','head','submit','alt-access-header','alt-access-text','social-buttons','register-prompt','footnote','trust-badge','trust-badges'];
 for(const e of q(names.map(n=>'.dg-login__'+n).join(',')+',.dg-login__panel-col .dg-account-field__row-label')){
  const name=e.classList[0].replace('dg-login__','');
  // Measure the actual link boxes, not their enlarged touch pseudo-elements.
  const rect=e.getBoundingClientRect();
  const tooWide=e.querySelector('.dg-account-form__link,.dg-login__register-link')?[...e.children].some(c=>c.getBoundingClientRect().right>rect.right+1||c.getBoundingClientRect().left<rect.left-1):e.scrollWidth>e.clientWidth+1;
  if(tooWide||(name==='submit'&&e.scrollHeight>e.clientHeight+1))problems.push(name+':'+(e.scrollWidth-e.clientWidth)+'x'+(e.scrollHeight-e.clientHeight));
  if(['step-label','title','eyebrow'].includes(name)&&lines(e)>1)problems.push(name+' wrap');
  if(name==='dg-account-field__row-label'&&[...e.children].some(c=>lines(c)>1))problems.push('label wrap');
  if(['member-badge','alt-access-text','register-prompt','trust-badge'].includes(name)&&e.offsetHeight>parseFloat(getComputedStyle(e).fontSize)*2.55)problems.push(name+' wrap');
  if(name==='submit'&&e.name==='login'&&(getComputedStyle(e).flexDirection!=='row'||lines(e.lastElementChild)>1))problems.push('login wrap');
 }
 const label=q('.dg-account-field__row-label label')[0];
 return {issues:problems.join(','),font:label&&getComputedStyle(label).fontSize,doc:document.documentElement.scrollWidth-innerWidth,button:q('button.dg-login__submit')[0]?.offsetHeight};
}
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
 for(const path of process.argv.includes('--quick')?['/login/']:['/login/','/login/?auth=forgot-password','/register/'])for(const lang of ['de','en']){
 const {page,done}=await openPage(browser,{path,lang,width:320});
 page.on('pageerror',e=>{console.error(e);process.exitCode=1});
 await page.evaluate(()=>document.fonts.ready);
 console.log(path,lang,await page.evaluate(()=>document.querySelector('link[href*="login.css"]')?.href));
 if(path!=='/register/' && !await page.locator('.dg-login__panel-col button.dg-login__submit').count()) throw Error('Missing login action');
 const widths=[320,340,360,375,390,410,425,427,430,445,446,447,480,506,507,639,640,767,768,1023,1024,1100,1279,1280,1440];
 const rows=await sweepWidths(page,widths,measure,{settle:120});
 const failed=rows.filter(r=>r.issues||r.doc);
 console.log('fails',failed.map(r=>r.width+':'+r.issues+' doc'+r.doc).join('; '),'320',rows[0]);
 if(!path.includes('register')&&failed.length)process.exitCode=1;
 if(path==='/login/'){
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.evaluate(()=>{const l=document.querySelector('.dg-account-field__row-label label');l.append(' '+l.innerText);document.querySelector('button[name=login] span:last-child').textContent='Sign in to your Dragon Glow membership account'});
 const stress=await sweepWidths(page,[320,390,1024],measure,{settle:350});
 console.log('stress',stress.map(r=>r.issues+' doc'+r.doc));
 if(stress.some(r=>r.doc||r.issues.includes(':')))process.exitCode=1;
 }
 await done();
 }
}finally{await browser.close()}})();
