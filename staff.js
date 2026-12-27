function staffService(db,scope,accountRef,key,owner){
 const names=login=>db.doc('staffLogin/'+scope+'/names/'+login);
 const member=id=>db.doc('members/'+id);
 const email=alias=>alias+'.'+scope+'@oshi-muhammad.invalid';
 const normalize=a=>(a.login||a.username).toLowerCase();
 const reject=msg=>{throw Object.assign(Error(msg),{publicMessage:msg})};
 async function resolve(login){
   const entry=await names(login).get({source:'server'});
   return email(entry.exists?entry.data().alias:login);
 }
 async function change(old,username,password,role,pct,remove=false){
   const login=username.trim().toLowerCase();
   if(!/^[a-z0-9_-]{1,40}$/.test(login))reject('Логин бояд аз ҳарфҳои лотинӣ, рақам, - ё _ иборат бошад');
   if(!remove&&(!old||password)&&password.length<8)reject('Парол бояд камаш 8 аломат дошта бошад');
   if(!remove&&(!Number.isFinite(+pct)||+pct<0||+pct>100))reject('Фоиз бояд аз 0 то 100 бошад');
   if(old&&(!old.authUid||old.authUid===owner))reject('Ҳисоби ҷории админ ҳифз шудааст');
   const conflict=rows=>rows.some(a=>a.id!==old?.id&&(normalize(a)===login||a.username.toLowerCase()===login));
   const read=snap=>JSON.parse(snap.data().value);
   if(!remove&&conflict(read(await accountRef.get({source:'server'}))))reject('Ин логин аллакай истифода мешавад');
   let alias=old?.alias||old?.username.toLowerCase(),authUid=old?.authUid;
   if(password&&!remove){
     alias='u'+crypto.randomUUID().replaceAll('-','');
     // Create an isolated identity without replacing the admin session.
     const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key='+key,{
       method:'POST',headers:{'Content-Type':'application/json'},
       body:JSON.stringify({email:email(alias),password,returnSecureToken:true})
     });
     const user=await r.json();
     if(!r.ok||!user.localId)reject(r.status===429?'Баъдтар такрор кунед':'Firebase парол ё дархостро қабул накард');
     authUid=user.localId;
   }
   const id=old?.id||crypto.randomUUID();
   return db.runTransaction(async tx=>{
     const rows=read(await tx.get(accountRef));
     const current=rows.find(a=>a.id===id);
     if(old&&(!current||current.authUid!==old.authUid||normalize(current)!==normalize(old)||current.role!==old.role))reject('Ҳисоб тағйир ёфт. Саҳифаро нав кунед');
     if(!remove&&conflict(rows))reject('Ин логин аллакай истифода мешавад');
     const before=old&&normalize(old);
     if(old&&(remove||before!==login))tx.delete(names(before));
     if(old&&(remove||old.authUid!==authUid)){
       tx.set(member(old.authUid),{id:old.authUid,username:old.username,cafe:scope,role:old.role,login:before,disabled:true});
     }
     let result=rows.filter(a=>a.id!==id);
     if(!remove){
       const row={...current,id,authUid,alias,username:current?.username||username.trim(),login,role,commissionPct:+pct};
       if(role!=='waiter')delete row.isHeadWaiter;
       if(!current||current.role!==role)row.wageType=['waiter','cashier'].includes(role)?'commission':'daily';
       tx.set(member(authUid),{id:authUid,username:row.username,login,cafe:scope,role});
       tx.set(names(login),{alias});
       result=current?rows.map(a=>a.id===id?row:a):[...rows,row];
     }
     tx.set(accountRef,{value:JSON.stringify(result),updatedAt:Date.now()});
     return result;
   });
 }
 return {resolve,change};
}
if(typeof module!=='undefined')module.exports=staffService;
