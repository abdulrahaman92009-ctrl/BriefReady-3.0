(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const csrf = $('meta[name="csrf-token"]').content;
  let currentProjectId = null, chatHistory = [], authMode = 'login', currentUser = null;
  let recognition = null, activeMic = null;
  const api = async (url, options = {}) => {
    const headers = new Headers(options.headers || {});
    headers.set('X-CSRF-Token', csrf);
    const response = await fetch(url, {...options, headers});
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    return data;
  };
  const toast = (msg) => { const el=$('#toast'); el.textContent=msg; el.classList.add('show'); clearTimeout(toast.timer); toast.timer=setTimeout(()=>el.classList.remove('show'),2600); };
  const track = (event) => api('/api/track',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event})}).catch(()=>{});
  const escapeHtml = (v) => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function showPage(name) {
    $$('.page').forEach(p=>p.classList.toggle('active',p.id===`page-${name}`));
    $$('.nav[data-page]').forEach(b=>b.classList.toggle('active',b.dataset.page===name));
    $('#crumbTitle').textContent = ({analyzer:'Brief analyzer',assistant:'AI workspace',admin:'Admin analytics'})[name] || name;
    $('#sidebar').classList.remove('open');
    if(name==='admin') loadAdmin();
  }
  $$('.nav[data-page]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
  $('#menuButton').addEventListener('click',()=>$('#sidebar').classList.toggle('open'));
  $('#collapseButton').addEventListener('click',()=>$('#sidebar').classList.toggle('compact'));
  $('#themeToggle').addEventListener('click',()=>{document.body.classList.toggle('light');localStorage.setItem('br-theme',document.body.classList.contains('light')?'light':'dark');});
  if(localStorage.getItem('br-theme')==='light') document.body.classList.add('light');
  $('#newProject').addEventListener('click',()=>{currentProjectId=null;$('#projectTitle').value='';$('#sourceText').value='';$('#sourceFile').value='';$('#fileName').textContent='TXT, MD, EML, PDF, DOCX, PNG, JPG, WEBP';$('#results').classList.add('hidden');$('#sourceText').focus();showPage('analyzer');});
  $('#sourceText').addEventListener('input',()=>$('#charCount').textContent=`${$('#sourceText').value.length.toLocaleString()} / 100,000`);
  $('#sourceFile').addEventListener('change',()=>$('#fileName').textContent=$('#sourceFile').files[0]?.name || 'No file selected');
  function renderItems(target, items, type='text') {
    const root=$(target); root.innerHTML='';
    if(!Array.isArray(items)||!items.length){root.innerHTML='<p class="empty">No items identified.</p>';return;}
    items.forEach(item=>{const title=type==='missing'?item.item:item.text; const reason=item.reason||''; const source=item.source||''; const div=document.createElement('div');div.className='finding';
      const b=document.createElement('b');b.textContent=title||'Unspecified item';div.appendChild(b);
      if(source){const q=document.createElement('small');q.textContent=`Evidence: “${source}”`;div.appendChild(q);}
      if(reason){const r=document.createElement('small');r.textContent=reason;div.appendChild(r);}
      root.appendChild(div);
    });
  }
  function renderQuestions(items){const root=$('#questionsList');root.innerHTML='';if(!items?.length){root.innerHTML='<p class="empty">No client questions generated.</p>';return;}items.forEach((q,i)=>{const d=document.createElement('div');d.className='question';const n=document.createElement('b');n.textContent=`${i+1}.`;const t=document.createElement('span');t.textContent=q.question||'';d.append(n,t);root.appendChild(d);});}
  function renderAnalysis(a){
    const confirmed=a.confirmed||[], unclear=a.unclear||[], vague=a.vague||[], missing=a.missing||[], questions=a.questions||[];
    $('#analysisSummary').textContent=a.summary||'Review the evidence and confirm open decisions with the client.';
    $('#confirmedCount').textContent=confirmed.length;$('#unclearCount').textContent=unclear.length;$('#missingCount').textContent=missing.length;
    renderItems('#confirmedList',confirmed);renderItems('#unclearList',unclear);renderItems('#vagueList',vague);renderItems('#missingList',missing,'missing');renderQuestions(questions);
    $('#editableBrief').value=a.user_edited_brief||a.editable_brief||'';$('#results').classList.remove('hidden');$('#results').scrollIntoView({behavior:'smooth',block:'start'});
  }
  $('#analyzeButton').addEventListener('click',async()=>{
    const text=$('#sourceText').value.trim(), file=$('#sourceFile').files[0];
    if(text.length<12&&!file){toast('Paste a client request or attach a file first.');return;}
    const fd=new FormData();fd.append('title',$('#projectTitle').value||'Untitled project');fd.append('text',text);if(file)fd.append('file',file);
    const btn=$('#analyzeButton');btn.disabled=true;btn.textContent='◌ Reviewing request…';
    try{const data=await api('/api/analyze',{method:'POST',body:fd});currentProjectId=data.analysis.project_id;renderAnalysis(data.analysis);toast('Brief analysis completed.');loadProjects();}
    catch(e){toast(e.message);}finally{btn.disabled=false;btn.textContent='✦ Analyze request';}
  });
  async function loadProjects(){try{const items=await fetch('/api/projects').then(r=>r.json());const root=$('#history');root.innerHTML='';if(!items.length){root.textContent='No saved projects yet.';return;}items.forEach(p=>{const b=document.createElement('button');b.textContent=p.title||'Untitled project';b.title=p.title;b.addEventListener('click',()=>openProject(p.id));root.appendChild(b);});}catch(_){}}
  async function openProject(id){try{const p=await fetch(`/api/projects/${id}`).then(r=>r.json());if(!p.analysis)throw new Error(p.error||'Could not open project.');currentProjectId=id;$('#projectTitle').value=p.title||'';$('#sourceText').value=p.source||'';$('#charCount').textContent=`${$('#sourceText').value.length.toLocaleString()} / 100,000`;renderAnalysis(p.analysis);showPage('analyzer');}catch(e){toast(e.message);}}
  $('#refreshProjects').addEventListener('click',loadProjects);
  $('#saveBrief').addEventListener('click',async()=>{if(!currentProjectId){toast('Analyze a request before saving.');return;}try{await api(`/api/projects/${currentProjectId}/update`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:$('#projectTitle').value||'Untitled project',brief:$('#editableBrief').value})});$('#saveState').textContent='Saved';track('project_saved');toast('Project brief saved.');}catch(e){toast(e.message);}});
  function exportFile(kind){if(!currentProjectId){toast('Analyze a request before exporting.');return;}window.location.href=`/api/export/${currentProjectId}/${kind}`;track('export');}
  $('#exportTxt').addEventListener('click',()=>exportFile('txt'));$('#exportPdf').addEventListener('click',()=>exportFile('pdf'));
  function questionsText(){return $$('#questionsList .question span').map(x=>x.textContent).join('\n');}
  $('#copyQuestions').addEventListener('click',async()=>{if(!questionsText()){toast('No questions to copy.');return;}try{await navigator.clipboard.writeText(questionsText());toast('Questions copied.');}catch(_){toast('Clipboard permission unavailable.');}});
  $('#downloadQuestions').addEventListener('click',()=>{const blob=new Blob([questionsText()],{type:'text/plain'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='briefready-client-questions.txt';a.click();URL.revokeObjectURL(a.href);});
  // Chat: keep the complete answer visible; the UI does not clip long responses.
  function addBubble(text,role){const root=$('#messages');const welcome=root.querySelector('.welcome');if(welcome)welcome.remove();const el=document.createElement('div');el.className=`bubble ${role==='user'?'user':'assistant'}`;el.textContent=text;root.appendChild(el);root.scrollTop=root.scrollHeight;}
  $$('.suggest').forEach(b=>b.addEventListener('click',()=>{$('#chatInput').value=b.textContent;sendChat();}));
  async function sendChat(){const message=$('#chatInput').value.trim(), image=$('#chatImage').files[0];if(!message&&!image){toast('Write a message or attach an image.');return;}const fd=new FormData();fd.append('message',message);fd.append('history',JSON.stringify(chatHistory.slice(-12)));if(image)fd.append('image',image);if(message)addBubble(message,'user');$('#chatInput').value='';$('#chatImage').value='';$('#send').disabled=true;$('#chatStatus').textContent='BriefReady AI is preparing a response…';
    try{const data=await api('/api/chat',{method:'POST',body:fd});const reply=data.reply||'No response was returned.';addBubble(reply,'assistant');chatHistory.push({role:'user',text:message},{role:'model',text:reply});chatHistory=chatHistory.slice(-24);track('chat');}
    catch(e){addBubble(`I couldn't complete that request: ${e.message}`,'assistant');}
    finally{$('#send').disabled=false;$('#chatStatus').textContent='Enter to send · Shift + Enter for a new line';}}
  $('#send').addEventListener('click',sendChat);$('#chatInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat();}});
  $('#clearChat').addEventListener('click',()=>{chatHistory=[];$('#messages').innerHTML='<div class="welcome"><h3>What would you like to work on?</h3><p>Start with a question or choose a suggestion.</p></div>';});
  // Speech recognition is browser-native (best supported in Chrome/Edge). User can edit before sending.
  function dictate(target,button){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){toast('Voice input is not supported in this browser. Try a recent Chrome or Edge browser.');return;}if(recognition&&activeMic===button){recognition.stop();return;}if(recognition){recognition.stop();recognition=null;}
    recognition=new SR();activeMic=button;recognition.lang='en-IN';recognition.continuous=true;recognition.interimResults=true;let finalText='';button.classList.add('recording');button.textContent='■ Stop';
    recognition.onresult=e=>{let interim='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)finalText+=t+' ';else interim+=t;}target.value=(target.dataset.base||'')+finalText+interim;target.dispatchEvent(new Event('input'));};
    recognition.onerror=e=>{toast(e.error==='not-allowed'?'Microphone permission was blocked. Allow it in browser site settings.':`Voice input error: ${e.error}`);};
    recognition.onend=()=>{button.classList.remove('recording');button.textContent=button=== $('#analyzeMic')?'🎙 Dictate':'🎙 Dictate';target.dataset.base='';if(finalText.trim())track('dictation');recognition=null;activeMic=null;};
    target.dataset.base=target.value?target.value+' ':'';try{recognition.start();}catch(_){toast('Microphone could not start. Try again.');button.classList.remove('recording');}}
  $('#analyzeMic').addEventListener('click',()=>dictate($('#sourceText'),$('#analyzeMic')));$('#chatMic').addEventListener('click',()=>dictate($('#chatInput'),$('#chatMic')));
  // Account modal and member identity.
  function authModal(open=true){$('#authModal').classList.toggle('hidden',!open);if(open)$('#authEmail').focus();}
  $('#accountButton').addEventListener('click',()=>authModal(true));$('#closeAuth').addEventListener('click',()=>authModal(false));$('#authModal').addEventListener('click',e=>{if(e.target.id==='authModal')authModal(false);});
  function setAuthMode(mode){authMode=mode;$$('[data-auth-mode]').forEach(b=>b.classList.toggle('selected',b.dataset.authMode===mode));$('#nameWrap').classList.toggle('hidden',mode!=='register');$('#adminCodeWrap').classList.toggle('hidden',mode!=='register');$('#authTitle').textContent=mode==='login'?'Welcome back':'Create your account';$('#authDescription').textContent=mode==='login'?'Sign in to sync your projects and access your workspace.':'Create a member account to keep your projects linked to you.';$('#authSubmit').textContent=mode==='login'?'Sign in':'Create account';$('#authPassword').autocomplete=mode==='login'?'current-password':'new-password';$('#authError').textContent='';}
  $$('[data-auth-mode]').forEach(b=>b.addEventListener('click',()=>setAuthMode(b.dataset.authMode)));
  $('#authForm').addEventListener('submit',async e=>{e.preventDefault();const body={email:$('#authEmail').value,password:$('#authPassword').value,name:$('#authName').value,admin_code:$('#adminCode').value};try{const d=await api(`/api/auth/${authMode}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});authModal(false);toast(authMode==='login'?'Signed in successfully.':'Account created.');await loadIdentity();loadProjects();}catch(err){$('#authError').textContent=err.message;}});
  async function loadIdentity(){try{currentUser=await fetch('/api/auth/me').then(r=>r.json());if(currentUser.authenticated){$('#profileName').textContent=currentUser.name;$('#profileStatus').textContent=currentUser.role==='admin'?'Administrator':'Member account';$('#accountButton').textContent='↪  Sign out';$('#adminNav').classList.toggle('hidden',currentUser.role!=='admin');$('#accountButton').onclick=async()=>{try{await api('/api/auth/logout',{method:'POST'});location.reload();}catch(e){toast(e.message);}};}else{$('#profileName').textContent='Guest workspace';$('#profileStatus').textContent='Private browser session';$('#accountButton').textContent='♙  Sign in / Create account';$('#accountButton').onclick=()=>authModal(true);$('#adminNav').classList.add('hidden');}}catch(_){}}
  async function loadAdmin(){
    try {
      const d = await api('/api/admin/overview');
      $('#adminMetrics').innerHTML = [['Members',d.members],['Admins',d.admins],['Projects',d.projects],['AI analyses',d.analyses],['Chat messages',d.chats],['Active users · 7 days',d.active_7d]].map(([k,v])=>'<div class="metric-card"><small>'+escapeHtml(k)+'</small><strong>'+Number(v||0).toLocaleString()+'</strong></div>').join('');
      $('#featureStats').innerHTML = (d.features||[]).map(x=>'<div class="feature-row"><span>'+escapeHtml(x.event.replaceAll('_',' '))+'</span><b>'+Number(x.n).toLocaleString()+'</b></div>').join('') || '<p class="empty">No tracked activity yet.</p>';
      const days = d.daily_activity || [];
      const max = Math.max(1,...days.map(x=>Number(x.total||0)));
      $('#activityChart').innerHTML = days.length ? days.map(x=>{const n=Number(x.total||0);const h=Math.max(3,Math.round(n/max*100));return '<div class="chart-column" title="'+escapeHtml(x.day)+': '+n+' events"><b>'+n+'</b><div class="chart-track"><i style="height:'+h+'%"></i></div><small>'+escapeHtml((x.day||'').slice(5))+'</small></div>';}).join('') : '<p class="empty">No tracked activity yet. Events will appear here as members use BriefReady.</p>';
      $('#memberRows').innerHTML = '<div class="member-grid header-row"><b>Name</b><b>Email</b><b>Role</b><b>Joined</b></div>'+(d.recent_members||[]).map(x=>'<div class="member-grid"><span>'+escapeHtml(x.display_name)+'</span><span>'+escapeHtml(x.email)+'</span><span>'+escapeHtml(x.role)+'</span><span>'+escapeHtml((x.created||'').slice(0,10))+'</span></div>').join('');
    } catch(e) { $('#adminMetrics').textContent=e.message; }
  }
  $('#refreshAdmin').addEventListener('click',loadAdmin);
  function greeting(){const h=new Date().getHours();const part=h<12?'Good morning':h<17?'Good afternoon':h<21?'Good evening':'Good night';$('#greeting').textContent=`${part.toUpperCase()} · WELCOME TO BRIEFREADY 3.0`;}
  async function init(){greeting();await loadIdentity();await loadProjects();track('page_view');try{const s=await fetch('/api/status').then(r=>r.json());$('#modelLabel').textContent=`${s.provider} · ${s.model} · ${s.configured?'Connected':'API key not configured'}`;}catch(_){$('#modelLabel').textContent='AI connection status unavailable';}}
  init();
})();
