const sb=supabase.createClient('https://idfxmnodrrtqjxitvymz.supabase.co','sb_publishable_pIQIF8CWf4kXYBCGUpKBHA_jpDMDItE');
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const brl=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/Sao_Paulo'});
const shift=(m,n)=>{const [y,mo]=m.split('-').map(Number);return new Date(Date.UTC(y,mo-1+n,1)).toISOString().slice(0,7)};
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS={Alimentação:['M7 3v18M4 3v5a3 3 0 006 0V3M17 3c-2 2-3 5-3 9h3v9','#d9822b'],Moradia:['M3 11l9-8 9 8M5 10v11h14V10','#3b7dd8'],
Transporte:['M5 16V11l2-5h10l2 5v5H5M7 16v3M17 16v3M5 11h14','#7457b8'],Saúde:['M12 20S4 15 4 9a4 4 0 018-1 4 4 0 018 1c0 6-8 11-8 11z','#d0506a'],
Lazer:['M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4z','#c2559d'],Assinaturas:['M4 12a8 8 0 0114-5l2 2M20 4v5h-5M20 12a8 8 0 01-14 5l-2-2M4 20v-5h5','#2a93a5'],
Salário:['M3 6h18v12H3zM12 9a3 3 0 100 6 3 3 0 000-6','#1d8a66'],'Renda extra':['M4 17l6-6 4 4 6-8M15 7h5v5','#1d8a66']};
const icon=n=>ICONS[n]??['M6 12h.01M12 12h.01M18 12h.01','#68716d'];
const badge=n=>`<span class="ic" style="--c:${icon(n)[1]}">${svg(icon(n)[0])}</span>`;
const NAV={'Início':'M3 11l9-8 9 8M5 10v11h14V10','Movimentações':'M7 4v16l-4-4M17 20V4l4 4','Contas':'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5','Metas':'M12 3a9 9 0 100 18 9 9 0 000-18M12 8a4 4 0 100 8 4 4 0 000-8','Perfil':'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c1-4 4-6 8-6s7 2 8 6'};
let uid=null,members=[],cats=[],tx=[],tab='Início',month=today().slice(0,7),q='',peer=false,hide=false,editing=null,code='',channel=null;

function msg(t){$('msg').textContent=t;clearTimeout(msg.t);msg.t=setTimeout(()=>$('msg').textContent='',5000)}
async function run(p){const {data,error}=await p;if(error){msg(error.message);throw error}return data}

async function start(){
  const {data:{session}}=await sb.auth.getSession();
  uid=session?.user.id??null;
  if(!uid)return gate(false);
  members=await run(sb.from('members').select('*').order('slot'));
  if(!members.length)return gate(true);
  cats=await run(sb.from('categories').select('*').eq('archived',false).order('name'));
  channel??=sb.channel('tx').on('postgres_changes',{event:'*',schema:'public'},load).subscribe();
  await load();
}
async function load(){
  await sb.rpc('generate_occurrences');
  [rules,occ,goals,contribs]=await Promise.all(['recurring_rules','occurrences','goals','contributions'].map(t=>run(sb.from(t).select('*').order(t==='occurrences'?'due_date':t==='contributions'?'date':'start_date'))));
  tx=await run(sb.from('transactions').select('*').gte('date',shift(month,-1)+'-01').lt('date',shift(month,1)+'-01')
    .order('date',{ascending:false}).order('created_at',{ascending:false}));
  render();
}

function gate(logged){
  $('nav').hidden=$('fab').hidden=true;$('t').textContent=logged?'Seu casal':'Entrar';
  $('v').innerHTML=logged?`<input class="f" id="nome" placeholder="Seu nome">
   <button class="go" data-a="criar">Criar o casal</button><h2>Recebeu um convite?</h2>
   <input class="f" id="code" placeholder="Código"><button class="go" data-a="juntar">Entrar no casal</button>
   <button class="go alt" data-a="sair">Sair</button>`
  :`<input class="f" id="email" type="email" placeholder="E-mail" autocomplete="email">
   <input class="f" id="senha" type="password" placeholder="Senha (mínimo 6 caracteres)" autocomplete="current-password">
   <button class="go" data-a="entrar">Entrar</button><button class="go alt" data-a="cadastrar">Criar conta</button>`;
}

const who=()=>peer?members.find(m=>m.user_id!==uid).user_id:uid;
const mine=m=>tx.filter(t=>t.owner_id===who()&&t.date.startsWith(m));
const sum=(l,k)=>l.filter(t=>t.kind===k).reduce((s,t)=>s+t.amount_cents,0);
const cat=id=>cats.find(c=>c.id===id)?.name??'Sem categoria';
const list=(l,empty)=>l.length?`<div class="list">${l.map(t=>`<div class="row" ${peer?'':`data-id="${t.id}"`}>${badge(cat(t.category_id))}<div>${esc(t.description)}<small>${t.date.split('-').reverse().join('/')}, ${esc(cat(t.category_id))}</small></div><strong>${t.kind==='receita'?'+ ':''}${brl(t.amount_cents)}</strong></div>`).join('')}</div>`:`<div class="empty">${empty}</div>`;
const filtered=()=>list(mine(month).filter(t=>(t.description+' '+cat(t.category_id)).toLowerCase().includes(q.toLowerCase())),'Nenhum lançamento.');
const picker=()=>`<input class="f" id="mes" type="month" value="${month}">`;

const br=d=>d.split('-').reverse().join('/');
let rules=[],occ=[],goals=[],contribs=[],ours=false,submit,target;
function goalCard(g){
  const c=contribs.filter(x=>x.goal_id===g.id),total=c.reduce((t,x)=>t+x.amount_cents,0),left=Math.max(g.target_cents-total,0),pct=Math.min(100,Math.round(total/g.target_cents*100));
  let pace='';
  if(left&&g.deadline){const [y,m]=g.deadline.split('-'),[y2,m2]=today().split('-'),n=Math.max(1,(y-y2)*12+(m-m2));pace=`Guardar ${brl(Math.ceil(left/n))} por mês até ${br(g.deadline)}`}
  const each=g.shared?members.map(p=>`${esc(p.name)}: ${brl(c.filter(x=>x.user_id===p.user_id).reduce((t,x)=>t+x.amount_cents,0))}`).join(' | '):'';
  return `<div class="list" style="margin-top:16px;padding:16px" ${peer?'':`data-goal="${g.id}"`}><strong>${esc(g.name)}</strong> <span class="mute">${pct}%</span><div class="bar"><i style="width:${pct}%"></i></div>
  <p><span class="val">${brl(total)}</span> <span class="mute">de ${brl(g.target_cents)}. ${left?'Faltam '+brl(left):'Meta concluída'}</span></p><small>${pace}</small><small style="display:block">${each}</small>${peer?'':`<button class="go" data-add="${g.id}">Guardar dinheiro</button>`}</div>`;
}
const input=(id,label,value='',type='text')=>`<label class="mute" style="display:block;margin-top:12px">${label}<input class="f" id="${id}" type="${type}" value="${esc(value)}" ${type==='money'?'inputmode="decimal"':''}></label>`;
const money=c=>c?(c/100).toFixed(2).replace('.',','):'';
function sheet(title,fields,fn,del){
  submit=fn;target=del;
  $('f').innerHTML=`<header><h1>${title}</h1><button id="fx">Fechar</button></header>${fields}<div id="ferr" role="alert" style="color:#c0392b"></div><button class="go" id="fsave">Salvar</button>${del?.[1]?'<button class="go alt" id="fdel">Excluir</button>':''}${del?.[2]?'<button class="go alt" id="fundo">Remover meu último aporte</button>':''}`;
  $('f').showModal();
}
async function finish(p){const {error}=await p;if(error){$('ferr').textContent='Não salvou: '+error.message;return false}$('f').close();await load();return true}
const bad=t=>{$('ferr').textContent=t};
function ruleForm(r){
  sheet(r?'Editar conta fixa':'Nova conta fixa',input('rn','Nome',r?.name)+input('rv','Valor',money(r?.amount_cents),'money')+
  `<label class="mute" style="display:block;margin-top:12px">Repete<select class="f" id="rf">${['mensal','semanal','anual'].map(f=>`<option ${r?.frequency===f?'selected':''}>${f}</option>`).join('')}</select></label>`+
  input('rs','Primeiro vencimento',r?.start_date??today(),'date')+input('re','Termina em (opcional)',r?.end_date??'','date')+
  `<label style="display:block;margin-top:12px"><input type="checkbox" id="rp" ${r?.paused?'checked':''}> Pausada</label>`,
  async()=>{
    const row={name:$('rn').value.trim(),amount_cents:cents($('rv').value),frequency:$('rf').value,start_date:$('rs').value,end_date:$('re').value||null,paused:$('rp').checked,due_day:Number($('rs').value.slice(8))};
    if(!row.name||!(row.amount_cents>0)||!row.start_date)return bad('Informe nome, valor e vencimento.');
    await finish(r?sb.from('recurring_rules').update(row).eq('id',r.id):sb.from('recurring_rules').insert(row));
  },r&&['recurring_rules',r.id]);
}
function goalForm(g){
  const last=g&&contribs.filter(x=>x.goal_id===g.id&&x.user_id===uid).at(-1)?.id;
  sheet(g?'Editar meta':'Nova meta',input('gn','Nome',g?.name)+input('gv','Valor total',money(g?.target_cents),'money')+input('gd','Prazo (opcional)',g?.deadline??'','date')+input('gt','Descrição (opcional)',g?.description??'')+
  (g?'':input('gi','Já tenho guardado (opcional)','','money')+`<label class="mute" style="display:block;margin-top:12px">De quem é<select class="f" id="gs"><option value="">Pessoal</option><option value="1" ${ours?'selected':''}>Do casal</option></select></label>`),
  async()=>{
    const row={name:$('gn').value.trim(),target_cents:cents($('gv').value),deadline:$('gd').value||null,description:$('gt').value||null};
    if(!row.name||!(row.target_cents>0))return bad('Informe nome e valor.');
    if(g)return finish(sb.from('goals').update(row).eq('id',g.id));
    row.shared=!!$('gs').value;const first=cents($('gi').value);
    const {data,error}=await sb.from('goals').insert(row).select().single();
    if(error)return bad('Não salvou: '+error.message);
    ours=row.shared;
    if(first>0)await run(sb.from('contributions').insert({goal_id:data.id,amount_cents:first}));
    $('f').close();await load();
  },g&&['goals',g.id,last]);
}
function addForm(g){
  sheet('Guardar em '+esc(g.name),input('av','Valor','','money'),async()=>{
    const v=cents($('av').value);if(!(v>0))return bad('Informe o valor.');
    await finish(sb.from('contributions').insert({goal_id:g.id,amount_cents:v}));
  });
}
document.body.insertAdjacentHTML?.('beforeend','<dialog id="f" style="max-height:90vh;overflow:auto"></dialog>');

const views={
'Início'(){
  const l=mine(month),inc=sum(l,'receita'),out=sum(l,'despesa'),prev=sum(mine(shift(month,-1)),'despesa');
  const by={};l.filter(t=>t.kind==='despesa').forEach(t=>by[cat(t.category_id)]=(by[cat(t.category_id)]||0)+t.amount_cents);
  return picker()+`<div class="hero"><span class="mute">Saldo do mês</span><b>${brl(inc-out)}</b><small>${prev?`Despesas ${Math.abs(Math.round((out/prev-1)*100))}% ${out>prev?'acima':'abaixo'} do mês anterior`:''}</small>
  <div class="duo"><div><small>Receitas</small><strong>${brl(inc)}</strong></div><div><small>Despesas</small><strong>${brl(out)}</strong></div></div></div><h2>Por categoria</h2>`+
  (out?`<div class="list">${Object.entries(by).sort((a,b)=>b[1]-a[1]).map(([n,v])=>`<div class="row" style="--c:${icon(n)[1]}">${badge(n)}<div>${esc(n)}<div class="bar"><i style="width:${v/out*100}%"></i></div></div><strong>${brl(v)}</strong></div>`).join('')}</div>`:'<div class="empty">Sem despesas neste mês.</div>')+
  `<h2>Últimos lançamentos</h2>`+list(l.slice(0,4),'Toque em + para registrar.');
},
'Movimentações':()=>picker()+`<input class="f" id="q" placeholder="Buscar por nome ou categoria" value="${esc(q)}"><div id="r">${filtered()}</div>`,
'Contas'(){
  const h=today(),week=new Date(Date.parse(h)+7*864e5).toISOString().slice(0,10);
  const all=occ.filter(o=>o.owner_id===who()).sort((a,b)=>a.due_date.localeCompare(b.due_date));
  const name=o=>rules.find(r=>r.id===o.rule_id)?.name??'Conta';
  const sec=(title,l,empty)=>`<h2>${title}</h2>`+(l.length?`<div class="list">${l.map(o=>`<div class="row" ${peer?'':`data-rule="${o.rule_id}"`}>${badge('Assinaturas')}<div>${esc(name(o))}<small>${br(o.due_date)}, ${brl(o.amount_cents)}</small></div>${peer?'':`<button data-pay="${o.id}">${o.status==='pago'?'Desfazer':'Pagar'}</button>`}</div>`).join('')}</div>`:`<div class="empty">${empty}</div>`);
  const open_=all.filter(o=>o.status==='pendente'),due=open_.filter(o=>o.due_date.slice(0,7)<=h.slice(0,7));
  const mineRules=rules.filter(r=>r.owner_id===who());
  return `<div class="hero"><span class="mute">A pagar até o fim do mês</span><b>${brl(due.reduce((t,o)=>t+o.amount_cents,0))}</b></div>`+
  sec('Atrasadas',open_.filter(o=>o.due_date<h),'Nada atrasado.')+sec('Próximos 7 dias',open_.filter(o=>o.due_date>=h&&o.due_date<=week),'Nenhuma conta próxima.')+
  sec('Futuras',open_.filter(o=>o.due_date>week),'Nenhuma conta futura.')+sec('Pagas',all.filter(o=>o.status==='pago'&&o.due_date.startsWith(h.slice(0,7))),'Nenhuma conta paga neste mês.')+
  `<h2>Minhas contas fixas</h2>`.replace('Minhas',peer?'Suas':'Minhas')+(mineRules.length?`<div class="list">${mineRules.map(r=>`<div class="row" ${peer?'':`data-rule="${r.id}"`}><div>${esc(r.name)}<small>${r.frequency}${r.paused?', pausada':''}</small></div><strong>${brl(r.amount_cents)}</strong></div>`).join('')}</div>`:'<div class="empty">Toque em + para criar uma conta fixa.</div>');
},
'Metas'(){
  const l=goals.filter(g=>ours?g.shared:!g.shared&&g.owner_id===who());
  return `<div class="seg"><button data-a="eu" class="${ours?'':'on'}">${peer?'Meu par':'Eu'}</button><button data-a="nos" class="${ours?'on':''}">Nós</button></div>`+(l.length?l.map(goalCard).join(''):`<div class="empty" style="margin-top:16px">Nenhuma meta ${ours?'do casal':'pessoal'}.</div>`);
},
'Perfil'(){
  const other=members.find(m=>m.user_id!==uid);
  return `<h2>${esc(members.find(m=>m.user_id===uid).name)}</h2>`+
  (other?`<button class="go" data-a="par">${peer?'Voltar para o meu financeiro':'Ver financeiro do meu par'}</button>`
    :`<div class="empty">${code?`Código do convite, válido por 2 dias:<br><strong>${code}</strong>`:'Seu par ainda não entrou.'}</div><button class="go" data-a="convite">Gerar novo código</button>`)+
  `<button class="go alt" data-a="ocultar">${hide?'Mostrar':'Ocultar'} valores</button><button class="go alt" data-a="sair">Sair</button>`;
}};

function render(){
  document.body.className=(hide?'hide ':'')+(peer?'peer':'');
  $('nav').hidden=false;$('fab').hidden=peer||tab==='Perfil';
  $('fab').setAttribute?.('aria-label',tab==='Contas'?'Nova conta fixa':tab==='Metas'?'Nova meta':'Novo lançamento');
  $('t').textContent=peer&&tab!=='Perfil'?`${tab} de ${members.find(m=>m.user_id!==uid).name} (leitura)`:tab;
  $('v').innerHTML=views[tab]();
  $('nav').innerHTML=Object.keys(views).map(x=>`<button data-t="${x}" class="${x===tab?'on':''}">${svg(NAV[x])}${x}</button>`).join('');
}

function options(sel){
  $('cat').innerHTML=cats.filter(c=>c.kind===$('kind').value).map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');
  if(sel)$('cat').value=sel;
}
function open(t){
  editing=t;$('h').textContent=t?'Editar':'Novo lançamento';
  $('valor').value=t?(t.amount_cents/100).toFixed(2).replace('.',','):'';
  $('desc').value=t?.description??'';$('kind').value=t?.kind??'despesa';options(t?.category_id);
  $('data').value=t?.date??today();$('obs').value=t?.notes??'';$('del').hidden=!t;
  $('d').showModal();$('valor').focus();
}
const words={Alimentação:/lanche|mercado|almo|jantar|pizza|café|ifood|padaria/i,Transporte:/gasolina|uber|99|ônibus|estacion/i,Saúde:/farm|médic|remédio|consulta/i,Lazer:/cinema|bar|show|viagem/i,Moradia:/aluguel|luz|água|condom|internet/i};
function cents(s){
  s=s.replace(/[^\d.,]/g,'');
  if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');else if(/\.\d{3}$/.test(s))s=s.replace(/\./g,'');
  return Math.round(Number(s)*100);
}
async function save(){
  const row={amount_cents:cents($('valor').value),description:$('desc').value.trim(),kind:$('kind').value,
    category_id:$('cat').value||null,date:$('data').value,notes:$('obs').value||null};
  if(!(row.amount_cents>0)||!row.description||!row.date)return $('err').textContent='Informe valor, descrição e data.';
  $('save').disabled=true;
  const {error}=await (editing?sb.from('transactions').update(row).eq('id',editing.id):sb.from('transactions').insert(row));
  $('save').disabled=false;
  $('err').textContent=error?'Não salvou: '+error.message:'';
  if(!error){$('d').close();month=row.date.slice(0,7);await load()}
}

const actions={
  async eu(){ours=false;render()},async nos(){ours=true;render()},
  async entrar(){await run(sb.auth.signInWithPassword({email:$('email').value,password:$('senha').value}));await start()},
  async cadastrar(){const d=await run(sb.auth.signUp({email:$('email').value,password:$('senha').value}));
    if(!d.session)return msg('Confirme o e-mail ou desative a confirmação no Supabase.');await start()},
  async criar(){if(!$('nome').value.trim())return msg('Informe seu nome.');
    code=await run(sb.rpc('create_household',{p_name:$('nome').value.trim()}));tab='Perfil';await start()},
  async juntar(){if(!$('nome').value.trim())return msg('Informe seu nome.');
    await run(sb.rpc('join_household',{p_code:$('code').value,p_name:$('nome').value.trim()}));await start()},
  async convite(){code=await run(sb.rpc('new_invite'));members=await run(sb.from('members').select('*'));render()},
  par(){peer=!peer;tab='Início';render()},
  ocultar(){hide=!hide;render()},
  async sair(){await sb.auth.signOut();location.reload()}
};
document.addEventListener('click',async e=>{
  const b=e.target.closest('button,[data-id],[data-rule],[data-goal]');if(!b)return;
  if(b.dataset.a)actions[b.dataset.a]()?.catch?.(()=>{});
  else if(b.dataset.t){tab=b.dataset.t;render()}
  else if(b.dataset.id)open(tx.find(t=>t.id===b.dataset.id));
  else if(b.id==='fab')tab==='Contas'?ruleForm():tab==='Metas'?goalForm():open(null);
  else if(b.dataset.pay){const o=occ.find(o=>o.id===b.dataset.pay);b.disabled=true;await run(sb.from('occurrences').update({status:o.status==='pago'?'pendente':'pago'}).eq('id',o.id));await load()}
  else if(b.dataset.rule)ruleForm(rules.find(r=>r.id===b.dataset.rule));
  else if(b.dataset.add)addForm(goals.find(g=>g.id===b.dataset.add));
  else if(b.dataset.goal)goalForm(goals.find(g=>g.id===b.dataset.goal));
  else if(b.id==='fx')$('f').close();
  else if(b.id==='fsave'){b.disabled=true;await submit();b.disabled=false}
  else if(b.id==='fdel'&&confirm('Excluir? Essa ação não pode ser desfeita.'))await finish(sb.from(target[0]).delete().eq('id',target[1]));
  else if(b.id==='fundo'&&confirm('Remover o seu último aporte nesta meta?'))await finish(sb.from('contributions').delete().eq('id',target[2]));
  else if(b.id==='x')$('d').close();
  else if(b.id==='save')save();
  else if(b.id==='del'&&confirm('Excluir este lançamento?')){
    await run(sb.from('transactions').delete().eq('id',editing.id));$('d').close();await load();
  }
});
document.addEventListener('input',e=>{
  if(e.target.id==='q'){q=e.target.value;$('r').innerHTML=filtered()}
  if(e.target.id==='desc'&&!editing){
    const n=Object.keys(words).find(k=>words[k].test(e.target.value)),c=cats.find(c=>c.name===n&&c.kind===$('kind').value);
    if(c)$('cat').value=c.id;
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='kind')options();
  if(e.target.id==='mes'&&e.target.value){month=e.target.value;load()}
});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&members.length)start()});
start();
