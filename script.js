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
  channel??=sb.channel('tx').on('postgres_changes',{event:'*',schema:'public',table:'transactions'},load).subscribe();
  await load();
}
async function load(){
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
'Contas':()=>'<div class="empty">As contas fixas entram na próxima etapa.</div>',
'Metas':()=>'<div class="empty">As metas entram depois das contas.</div>',
'Perfil'(){
  const other=members.find(m=>m.user_id!==uid);
  return `<h2>${esc(members.find(m=>m.user_id===uid).name)}</h2>`+
  (other?`<button class="go" data-a="par">${peer?'Voltar para o meu financeiro':'Ver financeiro do meu par'}</button>`
    :`<div class="empty">${code?`Código do convite, válido por 2 dias:<br><strong>${code}</strong>`:'Seu par ainda não entrou.'}</div><button class="go" data-a="convite">Gerar novo código</button>`)+
  `<button class="go alt" data-a="ocultar">${hide?'Mostrar':'Ocultar'} valores</button><button class="go alt" data-a="sair">Sair</button>`;
}};

function render(){
  document.body.className=(hide?'hide ':'')+(peer?'peer':'');
  $('nav').hidden=false;$('fab').hidden=peer;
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
  const b=e.target.closest('button,[data-id]');if(!b)return;
  if(b.dataset.a)actions[b.dataset.a]()?.catch?.(()=>{});
  else if(b.dataset.t){tab=b.dataset.t;render()}
  else if(b.dataset.id)open(tx.find(t=>t.id===b.dataset.id));
  else if(b.id==='fab')open(null);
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
