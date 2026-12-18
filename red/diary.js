const base='http://diary:8080/'
async function post(path,body,timeout=10000){
  return fetch(base+path,{method:'POST',body,signal:AbortSignal.timeout(timeout)})
}
function save(path,value){
  const body=Buffer.isBuffer(value)?value:JSON.stringify(value)
  post(path,body).then(async res=>{
    await res.text()
    if(!res.ok)throw Error(String(res.status))
  }).catch(e=>console.warn('Diary write:',path,e.message))
}
async function respond(msg){
  const {action,arg}=msg.req.params
  const photo=action==='photo' && /^\d{13}$/.test(arg)
  const period=['10m','today','24h','7d'].includes(arg)
  const allowed=msg.req.method==='GET'?photo || action==='history' && period:
    action==='summary' && period && msg.req.headers['x-diary']==='1'
  msg.headers={'Cache-Control':'no-store','Content-Type':'application/json'}
  msg.payload='{}'
  msg.statusCode=404
  if(allowed){
    try{
      const res=await post(action+'/'+arg,'',115000)
      msg.statusCode=res.status
      if(photo && res.ok)msg.headers['Content-Type']='image/jpeg'
      msg.payload=Buffer.from(await res.arrayBuffer())
    }catch(e){msg.statusCode=503}
  }
  return msg
}
module.exports={save,respond}
