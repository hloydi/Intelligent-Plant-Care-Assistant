let waiting=0,last=0
async function refresh(){
 try{
 const r=await fetch('/api/data',{cache:'no-store'});const {points:a,result:b,pending,frameTime}=await r.json(),p=a.at(-1),ok=p&&Date.now()-p.time<12000
 const frame=el('frame')
 if(frameTime){
   const sample=a.findLast(point=>point.time<=frameTime && frameTime-point.time<=12000)
   el('frameClimate').textContent=sample
     ? 'При получении кадра · '+num(sample.t)+' °C · влажность '+num(sample.h)+' % · замер в '+clock(sample.time)
     : 'К моменту получения кадра свежих замеров не было'
   el('frameStatus').textContent=(Date.now()-frameTime>90000?'Нет новых кадров · последний ':'Съёмка раз в минуту · ')+new Date(frameTime).toLocaleString('ru-RU')
   if(frame.dataset.time!==String(frameTime)){
     frame.dataset.time=frameTime
     frame.onload=()=>{frame.hidden=false}
     frame.onerror=()=>{frame.hidden=true;delete frame.dataset.time}
     frame.src='/api/camera.jpg?t='+frameTime
   }
 }else{
   frame.hidden=true
   el('frameClimate').textContent=''
   el('frameStatus').textContent='Ожидание кадра · съёмка раз в минуту'
 }
 el('state').className=ok?'':'off';el('state').textContent=ok?'●  В сети':'Нет свежих данных'
 if(p){el('stamp').textContent='Последний замер · '+new Date(p.time).toLocaleString('ru-RU');chart(a,'t','#d36b38');chart(a,'h','#14817d')}
 if(pending){
   waiting ||= Date.now()
   el('choose').disabled=true
   el('message').textContent='ИИ анализирует растение…'
   el('details').textContent='Результат появится здесь автоматически'
   el('preview').hidden=true
   el('art').style.display=''
   return
 }
 if(b && b.time>last){
   last=b.time;waiting=0;el('choose').disabled=false
   if(b.error){el('message').textContent=b.error;el('preview').hidden=true;el('art').style.display='';el('details').textContent='Попробуй другой снимок';return}
   el('art').style.display='none';el('preview').hidden=false;el('preview').src='data:image/jpeg;base64,'+b.image
   renderReport(el('message'),b)
   el('details').textContent='Локальный анализ · '+clock(b.time)+' · Qwen2.5-VL'
 }
 if(waiting && Date.now()-waiting>315000){waiting=0;el('choose').disabled=false;el('message').textContent='Нет ответа. Проверь запуск bridge.py.'}
 }catch{el('state').textContent='Нет связи с Node-RED';el('state').className='off'}
}
el('choose').onclick=()=>el('file').click()
el('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;e.target.value=''
 if(f.size>5000000){el('message').textContent='Выбери файл до 5 МБ';return}
 el('choose').disabled=true;el('message').textContent='Анализирую снимок…'
 try{const r=await fetch('/api/photo',{method:'POST',headers:{'Content-Type':'application/octet-stream'},body:f});if(r.status===409){el('message').textContent='Идёт анализ другого снимка';el('choose').disabled=false;return}if(!r.ok)throw Error();waiting=Date.now()}
 catch{el('message').textContent='Ошибка загрузки снимка';el('choose').disabled=false}
}
refresh();setInterval(refresh,2200);window.onresize=refresh
