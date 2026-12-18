const el=id=>document.getElementById(id), num=x=>x.toLocaleString('ru-RU',{maximumFractionDigits:1}), clock=t=>new Date(t).toLocaleTimeString('ru-RU')
function chart(a,k,color){
 const c=el(k+'c'),w=c.clientWidth,h=c.clientHeight,d=devicePixelRatio,ctx=c.getContext('2d')
 c.width=w*d;c.height=h*d;ctx.scale(d,d)
 const values=a.map(p=>p[k]),lo=Math.min(...values),hi=Math.max(...values),span=Math.max(2,hi-lo),mid=(lo+hi)/2
 const x=t=>40+(w-52)*(t-a[0].time)/Math.max(1,a.at(-1).time-a[0].time), y=v=>76-(v-mid)*116/span
 el(k).textContent=num(values.at(-1))
 el(k+'r').textContent='Мин. '+num(lo)+'   ·   Макс. '+num(hi)+'   ·   Замеров '+a.length
 ctx.font='12px Segoe UI';ctx.fillStyle='#547068'
 for(let i=-1;i<=1;i++){let v=mid+i*span/2; ctx.fillText(num(v),0,y(v)+4);ctx.fillStyle='#e7eee6';ctx.fillRect(40,y(v),w-52,1);ctx.fillStyle='#547068'}
 ctx.fillText(clock(a[0].time),40,h-4);ctx.fillText(clock(a.at(-1).time),w-58,h-4)
 ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.lineJoin='round'
 a.forEach((p,i)=>{if(!i||p.time-a[i-1].time>12000)ctx.moveTo(x(p.time),y(p[k]));else ctx.lineTo(x(p.time),y(p[k]))})
 ctx.stroke();ctx.beginPath();ctx.fillStyle=color;ctx.arc(x(a.at(-1).time),y(values.at(-1)),4,0,Math.PI*2);ctx.fill()
}
