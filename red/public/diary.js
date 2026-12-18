;(()=>{
const host=document.getElementById('diary')
const root=host.attachShadow({mode:'open'})
const mobile=host.hasAttribute('data-phone')
const key=mobile?location.hash.slice(1):''
if(mobile&&!key)return
root.innerHTML=`
<style>
:host{display:block;min-width:0;margin:18px 0;color:#183f34;font:16px/1.45 "Segoe UI",system-ui,sans-serif}
*{box-sizing:border-box}
article{background:#fff;border:1px solid #dce6db;border-radius:20px;padding:clamp(14px,3vw,24px)}
h2,h3,p{margin:0}h2{font-size:21px;letter-spacing:-.5px}h3{font-size:16px;margin:18px 0 8px}
.row,nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.row{justify-content:space-between}
nav{background:#f1f5ef;border-radius:12px;padding:4px;gap:3px}
button{border:none;cursor:pointer;font:inherit;font-size:14px;color:inherit;background:transparent;border-radius:9px;padding:9px 12px}
button[aria-pressed=true],#make{background:#205646;color:#fff}
button:disabled{opacity:.6;cursor:wait}
#meta,small{color:#536c61;font-size:14px}#meta{margin-top:12px}
table{border-collapse:collapse;width:100%;text-align:right;font-variant-numeric:tabular-nums}
th,td{padding:10px 4px;border-bottom:1px solid #e6ede6}th{font-size:13px;color:#577165;font-weight:500}
td:first-child,th:first-child{text-align:left}td:nth-child(3){font-weight:650}
#strip{display:flex;overflow:auto;gap:10px;padding:4px 2px 8px}
#strip button{flex:none;background:#f2f6f0;padding:6px;font-size:13px}#strip img{display:block;width:125px;height:88px;object-fit:cover;border-radius:6px;margin-bottom:4px}
#make{padding:12px 18px;margin-top:15px;font-weight:600}
#output:not(:empty),details{margin-top:14px;padding:14px;background:#f0f5ed;border-radius:12px}
summary{cursor:pointer;font-weight:600}p{margin-top:8px;overflow-wrap:anywhere}#output{white-space:pre-line}
dialog{border:0;border-radius:18px;width:min(680px,94vw);max-height:90vh;color:inherit}
dialog::backdrop{background:#0a231ccd}dialog img{width:100%;max-height:55vh;object-fit:contain;border-radius:10px}
#close{background:#edf3e9}dialog .row{margin-bottom:12px}
svg{width:100%;display:block}#trend{margin-top:14px} #plots{display:grid;grid-template-columns:1fr 1fr;gap:16px}
@media(max-width:680px){nav{width:100%}nav button{flex:1;padding:9px 2px;font-size:13px;white-space:nowrap}#plots{grid-template-columns:1fr}table{font-size:14px}#make{width:100%}}
</style>
<article>
<div class="row"><h2>Дневник растения</h2><nav aria-label="Период"><button data-id="10m">10 мин</button><button data-id="today">Сегодня</button><button data-id="24h">24 часа</button><button data-id="7d">7 дней</button></nav></div>
<div id="meta" role="status"></div>
<div id="info" hidden>
<table><thead><tr><th>За период</th><th>Мин.</th><th>Среднее</th><th>Макс.</th></tr></thead><tbody></tbody></table>
<div id="trend"><div id="plots"></div><small id="scale"></small></div>
<div id="gallery"><h3>Снимки с камеры</h3><small>Архив каждые 10 минут и последний кадр</small><div id="strip"></div></div>
<button id="make">Сформировать итог</button>
<div role="status" id="output"></div>
</div>
<div id="archive"></div>
<dialog><div class="row"><b id="caption"></b><button id="close">Закрыть</button></div><img alt="Снимок растения"><p id="report"></p></dialog>
</article>`
const $=sel=>root.querySelector(sel)
const fmt=t=>new Date(t).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Irkutsk'})
const num=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:1})
let period='24h',version=0,signature='',urls=[]
async function api(action,arg){
  const r=await fetch('/api/diary/'+action+'/'+arg,{method:action==='summary'?'POST':'GET',cache:'no-store',
    headers:{'X-Diary':'1',...(mobile?{'X-PlantCare':key}:{})}})
  if(!r.ok)throw Error(r.status===409?'Другой итог ещё формируется. Повтори через минуту.':'Дневник недоступен. Проверь подключение к PlantCare.')
  return action==='photo'?URL.createObjectURL(await r.blob()):r.json()
}
function chart(a,i,title,color,step){
  const v=a.map(p=>p[i]),lo=Math.min(...v),hi=Math.max(...v)
  const x=t=>6+388*(t-a[0][0])/Math.max(1,a.at(-1)[0]-a[0][0])
  const y=n=>37-56*(n-(hi+lo)/2)/Math.max(1,hi-lo)
  const path=a.map(([t],j)=>(!j||t-a[j-1][0]>1.6*step?'M':'L')+x(t)+' '+y(v[j])).join(' ')
  return `<div><small>${title} · ${num(lo)} – ${num(hi)}</small><svg viewBox="0 0 400 76" role="img" aria-label="${title}">
  <path stroke="#deeadf" d="M0 37H400 M0 72H400"/><path stroke="${color}" stroke-width="2.3" fill="none" d="${path}"/>
  ${a.map(([t],j)=>`<circle cx="${x(t)}" cy="${y(v[j])}" r="2" fill="${color}"><title>${fmt(t)} · ${num(v[j])}</title></circle>`).join('')}</svg></div>`
}
function gallery(photos){
  $('#gallery').hidden=!photos.length
  const strip=$('#strip')
  observer.disconnect()
  strip.replaceChildren()
  urls.forEach(u=>URL.revokeObjectURL(u));urls=[]
  for(const p of photos){
    const b=document.createElement('button'),img=new Image()
    img.alt='Кадр '+fmt(p.time)
    img.dataset.time=p.time
    b.append(img,document.createTextNode(fmt(p.time)))
    strip.append(b);observer.observe(img)
    b.onclick=()=>{
      if(!img.src)return
      $('dialog img').src=img.src
      $('#caption').textContent=fmt(p.time)
      const a=p.analysis,r=a?.report
      $('#report').textContent=r?[r.plant,r.appearance,r.concerns,a.reading].filter(Boolean).join(' '):a?.error||'Для этого кадра пока нет заключения.'
      $('dialog').showModal()
    }
  }
}
const observer=new IntersectionObserver(entries=>{
  for(const {target,isIntersecting} of entries)if(isIntersecting){
    observer.unobserve(target)
    api('photo',target.dataset.time).then(url=>{
      if(!target.isConnected)return URL.revokeObjectURL(url)
      target.src=url;urls.push(url)
    }).catch(()=>target.alt='Кадр недоступен')
  }
},{rootMargin:'160px'})
$('#close').onclick=()=>$('dialog').close()
function render(d){
  const has=d.count||d.photos.length
  $('#info').hidden=!has
  $('#meta').textContent=has?
    (d.count?fmt(d.first)+' — '+fmt(d.final)+' · Замеров: '+d.count:'Нет замеров')+' · Снимков: '+d.photos.length:
    'За этот период наблюдений нет.'+(d.last?' Последняя запись '+fmt(d.last)+'.':' Подключи датчик или камеру.')
  $('table').hidden=!d.count
  $('tbody').innerHTML=d.stats.map((row,i)=>'<tr><td>'+['Воздух, °C','Влажность, %'][i]+'</td>'+row.map(n=>'<td>'+num(n)+'</td>').join('')+'</tr>').join('')
  const a=d.series,mins=period==='10m'?1:10
  $('#trend').hidden=a.length<2
  if(a.length>1){
    $('#plots').innerHTML=chart(a,1,'Температура, °C','#ca6638',mins*60000)+chart(a,2,'Влажность, %','#15837a',mins*60000)
    $('#scale').textContent='Средние за '+mins+' мин · '+fmt(a[0][0])+' — '+fmt(a.at(-1)[0])+' · Иркутск'
  }
  const id=JSON.stringify(d.photos)
  if(id!==signature){gallery(d.photos);signature=id}
  const archive=$('#archive')
  if(archive.dataset.id!==JSON.stringify(d.daily)){
    archive.dataset.id=JSON.stringify(d.daily)
    archive.replaceChildren()
    for(const item of d.daily){
      const box=document.createElement('details'),label=document.createElement('summary'),p=document.createElement('p')
      label.textContent='Итог за '+item.date+(item.ai?' · Qwen':' · по данным')
      p.textContent=item.text
      box.append(label,p);archive.append(box)
    }
  }
}
async function load(next){
  if(next){
    period=next;version++;$('#info').hidden=true;$('#output').textContent='';$('#make').disabled=false
    $('#meta').textContent='Загружаю наблюдения…'
    root.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===period)))
  }
  const v=version
  try{const data=await api('history',period);if(v===version)render(data)}
  catch(e){if(v===version)$('#meta').textContent=e.message}
}
$('nav').onclick=e=>{if(e.target.dataset.id)load(e.target.dataset.id)}
$('#make').onclick=async()=>{
  const v=version
  $('#make').disabled=true
  $('#output').textContent='Собираю итог наблюдений…'
  try{
    const r=await api('summary',period)
    if(v===version)$('#output').textContent=(r.ai?'Итог с помощью Qwen':'Итог по данным')+' · '+fmt(Date.now())+'\n'+r.text
  }catch(e){if(v===version)$('#output').textContent=e.message}
  finally{if(v===version)$('#make').disabled=false}
}
load(period)
setInterval(()=>{if(!document.hidden&&!$('dialog').open)load()},30000)
})()
