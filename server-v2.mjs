import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {menuFor,MEALS,MESS_WEEK,MESS_SOURCE} from './mess-menu.js';
import {predictAttendance,passportFor} from './prediction.js';

const id=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:process.env.CAMPUS_TIMEZONE||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const text=(value,max=280)=>String(value??'').trim().slice(0,max);
const number=(value,min=0,max=999999)=>Math.max(min,Math.min(max,Number(value)||0));
const validDate=x=>/^\d{4}-\d{2}-\d{2}$/.test(x||'')&&!Number.isNaN(new Date(`${x}T12:00:00`).getTime());
const fail=(res,code,msg)=>res.status(code).json({error:msg});
const baseMenu=[
 ['Masala dosa',65,12,'South Indian'],['Veg sandwich',55,8,'Sandwiches'],['Paneer wrap',85,13,'Wraps'],
 ['Veg maggi',40,7,'Quick bites'],['Cold coffee',55,5,'Drinks'],['Aloo patties',30,6,'Quick bites'],
 ['Veg burger',75,11,'Burgers'],['French fries',60,8,'Sides'],['Lemon soda',35,4,'Drinks']
].map(([name,price,prepMinutes,category],i)=>({id:`cm-${i+1}`,name,price,prepMinutes,category,available:true}));
const defaultData=()=>({users:[],sessions:[],messOverrides:{},messVotes:[],messHistory:[],residents:200,canteenMenu:baseMenu,canteenOrders:[],freelancers:[],serviceRequests:[],circles:[],attendance:[],karma:[],agreements:[],appeals:[],notifications:[],audit:[]});
const hashPassword=password=>{const salt=crypto.randomBytes(16).toString('hex');return `${salt}:${crypto.scryptSync(password,salt,64).toString('hex')}`;};
const hashRecovery=code=>crypto.createHash('sha256').update(String(code).toLowerCase()).digest('hex');
const newRecoveryCodes=()=>Array.from({length:6},()=>crypto.randomBytes(8).toString('hex'));
function verifyPassword(password,record){try{const [salt,digest]=record.split(':');return crypto.timingSafeEqual(crypto.scryptSync(password,salt,64),Buffer.from(digest,'hex'));}catch{return false}}
const publicUser=u=>u?{id:u.id,name:u.name,email:u.email,hostel:u.hostel,college:u.college,role:u.role,skills:u.skills||[],bio:u.bio||'',joinedAt:u.joinedAt,emailVerified:false}:null;
const outboundUser=u=>({id:u.id,name:u.name,hostel:u.hostel,college:u.college,skills:u.skills||[],bio:u.bio||''});
const allowedRoles=new Set(['student','mess_admin','canteen_admin','super_admin']);
const allowedStatuses={placed:['accepted','cancelled'],accepted:['preparing','cancelled'],preparing:['ready'],ready:['collected'],collected:[],cancelled:[]};
const notify=(db,userId,message)=>db.notifications.unshift({id:id(),userId,message,read:false,at:now()});

export function attachV2(app,root){
 const router=express.Router();
 const databaseFile=path.join(root,'hostelverse-v2-data.json');
 let db=defaultData();
 try{if(fs.existsSync(databaseFile)){const parsed=JSON.parse(fs.readFileSync(databaseFile,'utf8'));db={...db,...parsed};}}catch(e){console.warn('Could not read V2 data, starting empty:',e.message)}
 function save(){const tmp=databaseFile+'.tmp';fs.writeFileSync(tmp,JSON.stringify(db,null,2),{mode:0o600});fs.renameSync(tmp,databaseFile)}
 const subscribers=new Set();
 function refresh(){save();for(const response of subscribers){try{response.write(`data: ${JSON.stringify({type:'update',at:now()})}\n\n`)}catch{subscribers.delete(response)}}}
 function userFromReq(req){const raw=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('hv_session='))?.slice(11);if(!raw)return null;const hash=crypto.createHash('sha256').update(raw).digest('hex');const session=db.sessions.find(x=>x.hash===hash && x.expires>Date.now());return session?db.users.find(u=>u.id===session.userId):null}
 function auth(req,res,next){req.user=userFromReq(req);if(!req.user)return fail(res,401,'Please sign in to continue.');next()}
 function role(...roles){return (req,res,next)=>roles.includes(req.user?.role)||req.user?.role==='super_admin'?next():fail(res,403,'You do not have permission for this action.')}
 // Same-origin browser requests + same-site cookies; independent authentication for real V2 features.
 router.use((req,res,next)=>{if(['POST','PATCH','PUT','DELETE'].includes(req.method)&&req.headers.origin){try{const incoming=new URL(req.headers.origin);const current=req.headers.host?.split(':')[0];if(incoming.hostname!==current)return fail(res,403,'Cross-origin action refused.')}catch{return fail(res,403,'Origin rejected.')}}next()});
 const ipAttempts=new Map();
 function throttle(req,res,next){const k=req.ip||'local',at=Date.now();const rows=(ipAttempts.get(k)||[]).filter(t=>t>at-15*60*1000);if(rows.length>=30)return fail(res,429,'Too many login attempts.');rows.push(at);ipAttempts.set(k,rows);next()}
 function openSession(res,user){const token=crypto.randomBytes(32).toString('hex');db.sessions=db.sessions.filter(x=>x.expires>Date.now());db.sessions.push({hash:crypto.createHash('sha256').update(token).digest('hex'),userId:user.id,expires:Date.now()+7*86400000});res.cookie('hv_session',token,{httpOnly:true,sameSite:'lax',secure:process.env.NODE_ENV==='production',path:'/api/v2',maxAge:7*86400000});refresh()}
 router.get('/session',(req,res)=>res.json({user:publicUser(userFromReq(req))}));
 router.post('/auth/register',throttle,(req,res)=>{
  const name=text(req.body?.name,70),email=text(req.body?.email,130).toLowerCase(),password=String(req.body?.password||'');
  if(name.length<2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<10||password.length>128)return fail(res,400,'Enter a name, valid email, and password of at least 10 characters.');
  const domain=process.env.ALLOWED_EMAIL_DOMAIN?.toLowerCase();if(domain&&!email.endsWith(`@${domain}`))return fail(res,400,`Use your @${domain} college email.`);
  if(db.users.some(u=>u.email===email))return fail(res,409,'This email is already registered.');
  const user={id:id(),name,email,passwordHash:hashPassword(password),college:text(req.body?.college,90)||'ABES College',hostel:text(req.body?.hostel,90)||'Campus hostel',role:'student',skills:[],bio:'',joinedAt:now()};
  const recoveryCodes=newRecoveryCodes();user.recoveryHashes=recoveryCodes.map(hashRecovery);db.users.push(user);refresh();res.status(201).json({user:publicUser(user),recoveryCodes});
 });
 router.post('/auth/login',throttle,(req,res)=>{const email=text(req.body?.email,130).toLowerCase(),password=String(req.body?.password||'');const user=db.users.find(u=>u.email===email);if(!user||!verifyPassword(password,user.passwordHash))return fail(res,401,'Email or password is incorrect.');openSession(res,user);res.json({user:publicUser(user)})});
 router.post('/auth/recover',throttle,(req,res)=>{const email=text(req.body?.email,130).toLowerCase(),code=text(req.body?.code,40).toLowerCase(),password=String(req.body?.newPassword||'');const user=db.users.find(u=>u.email===email);if(!user||!user.recoveryHashes?.includes(hashRecovery(code))||password.length<10||password.length>128)return fail(res,400,'Recovery information is invalid.');user.recoveryHashes=user.recoveryHashes.filter(x=>x!==hashRecovery(code));user.passwordHash=hashPassword(password);db.sessions=db.sessions.filter(x=>x.userId!==user.id);refresh();res.json({ok:true})});
 router.post('/auth/recovery-codes',auth,(req,res)=>{if(!verifyPassword(String(req.body?.password||''),req.user.passwordHash))return fail(res,403,'Confirm your current password first.');const recoveryCodes=newRecoveryCodes();req.user.recoveryHashes=recoveryCodes.map(hashRecovery);refresh();res.json({recoveryCodes})});
 router.post('/auth/logout',auth,(req,res)=>{const raw=req.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('hv_session='))?.slice(11);const hash=crypto.createHash('sha256').update(raw||'').digest('hex');db.sessions=db.sessions.filter(x=>x.hash!==hash);res.clearCookie('hv_session',{path:'/api/v2'});refresh();res.json({ok:true})});
 router.patch('/profile',auth,(req,res)=>{for(const key of ['name','hostel','college','bio'])if(typeof req.body?.[key]==='string')req.user[key]=text(req.body[key],key==='bio'?280:80);if(Array.isArray(req.body?.skills))req.user.skills=[...new Set(req.body.skills.map(x=>text(x,35)).filter(Boolean))].slice(0,12);refresh();res.json({user:publicUser(req.user)})});
 router.post('/profile/password',auth,(req,res)=>{if(!verifyPassword(req.body?.currentPassword||'',req.user.passwordHash))return fail(res,403,'Current password does not match.');if(String(req.body?.newPassword||'').length<10)return fail(res,400,'New password must contain at least 10 characters.');req.user.passwordHash=hashPassword(req.body.newPassword);db.sessions=db.sessions.filter(s=>s.userId!==req.user.id);res.clearCookie('hv_session',{path:'/api/v2'});refresh();res.json({ok:true})});
 router.get('/events',(req,res)=>{res.setHeader('Content-Type','text/event-stream');res.setHeader('Cache-Control','no-cache, no-transform');res.setHeader('Connection','keep-alive');res.flushHeaders?.();res.write('data: {"type":"connected"}\n\n');subscribers.add(res);const heartbeat=setInterval(()=>res.write(': ping\n\n'),25000);req.on('close',()=>{clearInterval(heartbeat);subscribers.delete(res)})});
 function publicState(u){
  if(!u)return {source:MESS_SOURCE,week:MESS_WEEK,canteenMenu:db.canteenMenu,publicUsers:[],freelancers:[],circles:[],myOrders:[],myVotes:[],myRequests:[],myAgreements:[],messHistory:[],forecasts:{},notifications:[],admin:{isMess:false,isCanteen:false,isSuper:false}};
  const myId=u?.id;
  const votes=db.messVotes.filter(v=>v.userId===myId);
  const summaries={};for(let i=0;i<7;i++){const date=new Date(`${today()}T12:00:00Z`);date.setUTCDate(date.getUTCDate()+i);const key=date.toISOString().slice(0,10);summaries[key]={};for(const meal of MEALS){const vs=db.messVotes.filter(v=>v.date===key&&v.meal===meal);summaries[key][meal]=predictAttendance({date:key,meal,residents:db.residents,votes:vs,history:db.messHistory,menuOverride:db.messOverrides})}}
  return {source:MESS_SOURCE,week:MESS_WEEK,overrides:db.messOverrides,residents:db.residents,forecasts:summaries,messHistory:db.messHistory.slice(-60),myVotes:votes,canteenMenu:db.canteenMenu,publicUsers:db.users.map(outboundUser),freelancers:db.freelancers.map(f=>({...f,owner:outboundUser(db.users.find(u=>u.id===f.userId))})),circles:db.circles.map(c=>({...c,host:outboundUser(db.users.find(u=>u.id===c.hostId))})),myOrders:db.canteenOrders.filter(o=>o.userId===myId||(u&&['canteen_admin','super_admin'].includes(u.role))),myRequests:db.serviceRequests.filter(r=>r.requesterId===myId||r.freelancerId===myId),myAttendance:db.attendance.filter(a=>a.userId===myId),myAgreements:db.agreements.filter(a=>a.ownerId===myId||a.borrowerId===myId).map(a=>({...a,handoverCode:a.ownerId===myId?a.handoverCode:undefined})),myAppeals:db.appeals.filter(a=>a.requesterId===myId),passport:myId?passportFor(myId,db):null,notifications:db.notifications.filter(n=>n.userId===myId).slice(0,70),admin:{isMess:!!u&&['mess_admin','super_admin'].includes(u.role),isCanteen:!!u&&['canteen_admin','super_admin'].includes(u.role),isSuper:u?.role==='super_admin',disputes:u?.role==='super_admin'?db.agreements.filter(x=>x.status==='disputed').map(x=>({...x,handoverCode:undefined})):[],appeals:u?.role==='super_admin'?db.appeals:[]}};
 }
 router.get('/state',(req,res)=>res.json(publicState(userFromReq(req))));
 router.post('/notifications/read',auth,(req,res)=>{db.notifications.filter(x=>x.userId===req.user.id).forEach(x=>x.read=true);refresh();res.json({ok:true})});
 router.post('/mess/vote',auth,(req,res)=>{
  const {date,meal,choice}=req.body||{};if(!validDate(date)||!MEALS.includes(meal)||!['yes','no','maybe'].includes(choice))return fail(res,400,'Invalid meal poll.');
  if(date<today())return fail(res,400,'Past polls are closed.');if(menuFor(date,db.messOverrides)?.items[meal].startsWith('Off'))return fail(res,400,'The mess does not serve this meal.');
  const found=db.messVotes.find(v=>v.userId===req.user.id&&v.date===date&&v.meal===meal);if(found)found.choice=choice;else db.messVotes.push({id:id(),userId:req.user.id,date,meal,choice});refresh();res.json({ok:true});
 });
 router.patch('/mess/menu',auth,role('mess_admin'),(req,res)=>{const {day,meal}=req.body||{};if(!MESS_WEEK[day]||!MEALS.includes(meal))return fail(res,400,'Invalid day or meal.');db.messOverrides[`${day}-${meal}`]=text(req.body?.description,500);refresh();res.json({ok:true})});
 router.post('/mess/attendance',auth,role('mess_admin'),(req,res)=>{
  const {date,meal}=req.body||{};const actual=Number(req.body?.actual),eligible=Number(req.body?.eligible||db.residents);
  if(!validDate(date)||!MEALS.includes(meal)||!Number.isInteger(actual)||!Number.isInteger(eligible)||eligible<1||actual<0||actual>eligible||eligible>10000)return fail(res,400,'Attendance must be between zero and the number of residents.');
  if(date>today())return fail(res,400,'Cannot record future attendance.');
  const prior=db.messHistory.find(h=>h.date===date&&h.meal===meal);if(prior)return fail(res,409,'Attendance for this meal was already recorded.');
  const vs=db.messVotes.filter(v=>v.date===date&&v.meal===meal);
  const forecast=predictAttendance({date,meal,residents:eligible,votes:vs,history:db.messHistory,menuOverride:db.messOverrides});
  const entry={id:id(),date,meal,actual,eligible,predicted:forecast.predicted,votes:forecast.votes,menuText:menuFor(date,db.messOverrides)?.items[meal],recordedAt:now(),recordedBy:req.user.id};db.messHistory.push(entry);db.residents=eligible;refresh();res.status(201).json({entry,forecast});
 });
 router.post('/canteen/orders',auth,(req,res)=>{
  const lines=Array.isArray(req.body?.lines)?req.body.lines:[];if(!lines.length||lines.length>15)return fail(res,400,'Choose at least one item.');
  let total=0,workload=0;const clean=[];
  for(const line of lines){const item=db.canteenMenu.find(m=>m.id===line.menuId);const qty=Number(line.quantity);if(!item||!item.available||!Number.isInteger(qty)||qty<1||qty>15)return fail(res,400,'One or more items are unavailable or have invalid quantities.');clean.push({menuId:item.id,name:item.name,quantity:qty,unitPrice:item.price});total+=qty*item.price;workload=Math.max(workload,item.prepMinutes)+Math.max(0,qty-1)*2;}
  const queue=db.canteenOrders.filter(o=>['placed','accepted','preparing'].includes(o.status)).length;
  const etaMinutes=Math.min(90,Math.ceil(workload+queue*3));
  const order={id:id(),number:`HV-${String(db.canteenOrders.length+101).padStart(4,'0')}`,userId:req.user.id,lines:clean,total,status:'placed',etaMinutes,paymentMethod:'pay-at-counter',createdAt:now(),updatedAt:now(),pickedAt:null};db.canteenOrders.unshift(order);refresh();res.status(201).json({order});
 });
 router.patch('/canteen/orders/:id',auth,(req,res)=>{
  const order=db.canteenOrders.find(o=>o.id===req.params.id);if(!order)return fail(res,404,'Order not found.');
  const status=req.body?.status;
  if(status==='cancelled'&&order.userId===req.user.id&&order.status==='placed'){order.status='cancelled'}
  else if(['canteen_admin','super_admin'].includes(req.user.role)&&allowedStatuses[order.status]?.includes(status)){order.status=status}
  else return fail(res,403,'This order transition is not permitted.');
  order.updatedAt=now();if(status==='collected')order.pickedAt=now();notify(db,order.userId,`Canteen order ${order.number}: ${status.replaceAll('-',' ')}.`);refresh();res.json({order});
 });
 router.patch('/canteen/menu/:id',auth,role('canteen_admin'),(req,res)=>{const item=db.canteenMenu.find(m=>m.id===req.params.id);if(!item)return fail(res,404,'Menu item not found.');if('available' in req.body)item.available=!!req.body.available;if('price' in req.body)item.price=Math.round(number(req.body.price,1,5000));if('prepMinutes' in req.body)item.prepMinutes=Math.round(number(req.body.prepMinutes,1,120));refresh();res.json({item})});
 router.post('/freelancers',auth,(req,res)=>{
  const skills=Array.isArray(req.body?.skills)?[...new Set(req.body.skills.map(x=>text(x,35)).filter(Boolean))].slice(0,12):[];
  if(skills.length===0)return fail(res,400,'Add at least one skill.');
  const row=db.freelancers.find(f=>f.userId===req.user.id);const changed={skills,description:text(req.body?.description,500),availability:['available','busy','limited'].includes(req.body?.availability)?req.body.availability:'available',price:Math.round(number(req.body?.price,0,300000)),experience:text(req.body?.experience,50)||'Beginner',updatedAt:now()};
  if(row)Object.assign(row,changed);else db.freelancers.unshift({id:id(),userId:req.user.id,...changed});req.user.skills=skills;refresh();res.json({freelancer:row||db.freelancers[0]});
 });
 router.post('/freelancers/:id/request',auth,(req,res)=>{const freelancer=db.freelancers.find(f=>f.id===req.params.id);if(!freelancer)return fail(res,404,'Freelancer not found.');if(freelancer.userId===req.user.id)return fail(res,400,'You cannot hire yourself.');const brief=text(req.body?.brief,600);if(brief.length<12)return fail(res,400,'Describe your project in at least 12 characters.');const request={id:id(),freelancerId:freelancer.userId,requesterId:req.user.id,brief,budget:Math.round(number(req.body?.budget,0,300000)),deadline:validDate(req.body?.deadline)?req.body.deadline:null,status:'pending',createdAt:now(),updatedAt:now()};db.serviceRequests.unshift(request);notify(db,freelancer.userId,'A student requested your freelance skills.');refresh();res.status(201).json({request})});
 router.patch('/services/:id',auth,(req,res)=>{const r=db.serviceRequests.find(x=>x.id===req.params.id);if(!r)return fail(res,404,'Service request not found.');const next=req.body?.status;const freelancer=r.freelancerId===req.user.id,client=r.requesterId===req.user.id;let allowed=false;if(freelancer){allowed=(r.status==='pending'&&['accepted','declined'].includes(next))||(r.status==='accepted'&&next==='in_progress')||(r.status==='in_progress'&&next==='delivered');}if(client){allowed=(r.status==='delivered'&&next==='completed')||(r.status==='pending'&&next==='cancelled');}if(!allowed)return fail(res,403,'Invalid status or insufficient permission.');r.status=next;r.updatedAt=now();notify(db,freelancer?r.requesterId:r.freelancerId,`Freelance request updated: ${next}.`);refresh();res.json({request:r})});
 router.post('/services/:id/review',auth,(req,res)=>{const r=db.serviceRequests.find(x=>x.id===req.params.id);const score=Number(req.body?.score);if(!r||r.requesterId!==req.user.id||r.status!=='completed'||r.rating||!Number.isInteger(score)||score<1||score>5)return fail(res,400,'A verified completed service can be rated once by its client.');r.rating={score,text:text(req.body?.text,260),at:now()};refresh();res.json({rating:r.rating})});
 router.post('/circles',auth,(req,res)=>{const title=text(req.body?.title,95),date=text(req.body?.date,35);const capacity=Math.round(number(req.body?.capacity,2,80));if(title.length<5||Number.isNaN(new Date(date).getTime())||new Date(date)<=new Date())return fail(res,400,'Provide a session title and a future date/time.');const circle={id:id(),hostId:req.user.id,title,subject:text(req.body?.subject,60)||'Other',description:text(req.body?.description,450),date,capacity,mode:req.body?.mode==='online'?'online':'in-person',place:text(req.body?.place,120)||'Hostel common room',joined:[req.user.id],attended:[],status:'scheduled',feedback:[],createdAt:now()};db.circles.unshift(circle);refresh();res.status(201).json({circle})});
 router.post('/circles/:id/join',auth,(req,res)=>{const c=db.circles.find(x=>x.id===req.params.id);if(!c||c.status!=='scheduled')return fail(res,404,'Session not available.');if(c.joined.includes(req.user.id))return fail(res,409,'You already joined.');if(c.joined.length>=c.capacity)return fail(res,409,'Session is full.');c.joined.push(req.user.id);notify(db,c.hostId,`New attendee for ${c.title}.`);refresh();res.json({ok:true})});
 router.post('/circles/:id/leave',auth,(req,res)=>{const c=db.circles.find(x=>x.id===req.params.id);if(!c||c.hostId===req.user.id||c.status!=='scheduled')return fail(res,400,'Cannot leave this session.');c.joined=c.joined.filter(x=>x!==req.user.id);refresh();res.json({ok:true})});
 router.post('/circles/:id/complete',auth,(req,res)=>{const c=db.circles.find(x=>x.id===req.params.id);if(!c||c.hostId!==req.user.id||c.status!=='scheduled')return fail(res,403,'Only the session host may complete it.');if(new Date(c.date)>new Date())return fail(res,400,'A future session cannot be marked completed.');const attendeeIds=Array.isArray(req.body?.attendeeIds)?req.body.attendeeIds:[];c.attended=[...new Set(attendeeIds.filter(x=>c.joined.includes(x)&&x!==c.hostId))];c.status='completed';for(const student of c.attended)db.karma.push({id:id(),userId:student,points:3,reason:`Attended ${c.title}`,sourceId:c.id});if(c.attended.length){db.karma.push({id:id(),userId:c.hostId,points:5,reason:`Hosted ${c.title}`,sourceId:c.id});}refresh();res.json({circle:c})});
 router.post('/circles/:id/feedback',auth,(req,res)=>{const c=db.circles.find(x=>x.id===req.params.id);const score=Number(req.body?.score);if(!c||c.status!=='completed'||!c.attended.includes(req.user.id)||c.feedback.some(f=>f.from===req.user.id)||!Number.isInteger(score)||score<1||score>5)return fail(res,400,'Only verified attendees may review a session once.');c.feedback.push({from:req.user.id,score,text:text(req.body?.text,240)});refresh();res.json({ok:true})});
 router.post('/agreements',auth,(req,res)=>{const email=text(req.body?.borrowerEmail,130).toLowerCase();const borrower=db.users.find(u=>u.email===email);if(!borrower||borrower.id===req.user.id)return fail(res,400,'Invite another registered student by their email.');const itemName=text(req.body?.itemName,90),dueDate=text(req.body?.dueDate,40);if(itemName.length<3||Number.isNaN(new Date(dueDate).getTime())||new Date(dueDate)<=new Date())return fail(res,400,'Add an item and future due date.');const a={id:id(),ownerId:req.user.id,borrowerId:borrower.id,itemName,dueDate,description:text(req.body?.description,250),status:'proposed',createdAt:now(),handoverCode:null,rating:null,returnedAt:null};db.agreements.unshift(a);notify(db,borrower.id,`You have a borrowing proposal: ${itemName}`);refresh();res.status(201).json({agreement:a})});
 router.post('/agreements/:id/action',auth,(req,res)=>{const a=db.agreements.find(x=>x.id===req.params.id);if(!a)return fail(res,404,'Agreement not found.');const action=req.body?.action,owner=a.ownerId===req.user.id,borrower=a.borrowerId===req.user.id;const prev=a.status;
  if(action==='accept'&&borrower&&prev==='proposed')a.status='accepted';
  else if(action==='decline'&&borrower&&prev==='proposed')a.status='declined';
  else if(action==='handover'&&owner&&prev==='accepted'){a.status='handover_pending';a.handoverCode=String(crypto.randomInt(10000000,100000000));}
  else if(action==='confirm_pickup'&&borrower&&prev==='handover_pending'&&text(req.body.code,20)===a.handoverCode){a.status='active';a.handoverCode=null;a.startedAt=now();}
  else if(action==='request_return'&&borrower&&prev==='active')a.status='return_pending';
  else if(action==='confirm_return'&&owner&&prev==='return_pending'){a.status='completed';a.returnedAt=now();}
  else if(action==='dispute'&&(owner||borrower)&&['active','return_pending'].includes(prev)){a.status='disputed';a.disputeNote=text(req.body?.note,400);}
  else return fail(res,403,'Invalid agreement transition, code, or permission.');
  notify(db,owner?a.borrowerId:a.ownerId,`Borrowing agreement updated: ${a.itemName} (${a.status}).`);refresh();res.json({status:a.status});
 });
 router.post('/agreements/:id/review',auth,(req,res)=>{const a=db.agreements.find(x=>x.id===req.params.id);const score=Number(req.body?.score);if(!a||a.ownerId!==req.user.id||a.status!=='completed'||a.rating||!Number.isInteger(score)||score<1||score>5)return fail(res,400,'The lender may review a completed agreement once.');a.rating={score,feedback:text(req.body?.feedback,240),at:now()};refresh();res.json({ok:true})});
 router.post('/agreements/:id/resolve',auth,role('super_admin'),(req,res)=>{const a=db.agreements.find(x=>x.id===req.params.id);if(!a||a.status!=='disputed')return fail(res,404,'No open dispute for this agreement.');const resolution=req.body?.resolution;if(!['active','return_pending','cancelled'].includes(resolution))return fail(res,400,'Invalid dispute resolution.');a.status=resolution;a.disputeResolution={by:req.user.id,at:now(),note:text(req.body?.note,500),resolution};notify(db,a.ownerId,`Agreement dispute resolved: ${a.itemName}.`);notify(db,a.borrowerId,`Agreement dispute resolved: ${a.itemName}.`);db.audit.push({id:id(),type:'dispute_resolution',agreementId:a.id,actorId:req.user.id,at:now(),resolution});refresh();res.json({ok:true})});
 router.post('/agreements/:id/appeal',auth,(req,res)=>{const a=db.agreements.find(x=>x.id===req.params.id);if(!a||![a.ownerId,a.borrowerId].includes(req.user.id)||a.status!=='completed'||!a.rating)return fail(res,403,'Only parties to a reviewed completed transaction can appeal.');if(db.appeals.some(x=>x.agreementId===a.id&&x.requesterId===req.user.id))return fail(res,409,'You already filed an appeal for this transaction.');const reason=text(req.body?.reason,500);if(reason.length<15)return fail(res,400,'Describe the concern in at least 15 characters.');const appeal={id:id(),agreementId:a.id,requesterId:req.user.id,reason,status:'open',createdAt:now(),resolvedAt:null};db.appeals.push(appeal);refresh();res.status(201).json({appeal})});
 router.post('/appeals/:id/resolve',auth,role('super_admin'),(req,res)=>{const appeal=db.appeals.find(x=>x.id===req.params.id);if(!appeal||appeal.status!=='open')return fail(res,404,'Open appeal not found.');if(!['upheld','dismissed'].includes(req.body?.decision))return fail(res,400,'Invalid appeal decision.');appeal.status=req.body.decision;appeal.resolutionNote=text(req.body.note,500);appeal.resolvedAt=now();appeal.resolvedBy=req.user.id;const a=db.agreements.find(x=>x.id===appeal.agreementId);if(appeal.status==='upheld'&&a?.rating)a.rating.invalidated=true;notify(db,appeal.requesterId,`Your borrowing review appeal was ${appeal.status}.`);db.audit.push({id:id(),type:'appeal_resolution',appealId:appeal.id,decision:appeal.status,at:now()});refresh();res.json({ok:true})});
 router.get('/health',(req,res)=>res.json({ok:true,mode:'file-backed-demo',emailDelivery:false,payments:false,ai:false}));
 app.use('/api/v2',router);
}
