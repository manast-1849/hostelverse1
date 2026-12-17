import {menuFor} from './mess-menu.js';
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
export const round=x=>Math.round(Number(x)||0);
/** Conservative, explainable demand model. Not machine learning and not PID.
 * Per-meal historical attendance and menu effects are smoothed by shrinkage.
 * Votes are calibrated with empirical turnout weights. Actual observations
 * update the next forecast through the historical moving average.
 */
export function predictAttendance({date,meal,residents=200,votes=[],history=[],menuOverride={}}){
 const eligible=clamp(round(residents),1,10000);
 const matching=history.filter(h=>h.meal===meal && h.actual!=null && h.eligible>0);
 const sameWeekday=matching.filter(h=>new Date(`${h.date}T12:00:00`).getDay()===new Date(`${date}T12:00:00`).getDay());
 const baseline=0.72;
 const smooth=(arr,prior,w)=> (arr.reduce((a,h)=>a+clamp(h.actual/h.eligible,0,1),0)+prior*w)/(arr.length+w);
 const historic=smooth(matching.slice(-24),baseline,6);
 const weekday=smooth(sameWeekday.slice(-8),historic,4);
 const label=menuFor(date,menuOverride)?.items[meal]||'';
 const tokens=label.toLowerCase().split(/[^a-z]+/).filter(t=>t.length>3);
 const popularity=matching.map(h=>({h,overlap:tokens.filter(t=>(h.menuText||'').toLowerCase().includes(t)).length})).filter(x=>x.overlap>=2).slice(-8);
 const popular=smooth(popularity.map(x=>x.h),historic,5);
 const prior=clamp(.48*historic+.32*weekday+.20*popular,.20,.98);
 const tally={yes:0,no:0,maybe:0};
 votes.forEach(v=>{if(tally[v.choice]!=null)tally[v.choice]++});
 const cast=tally.yes+tally.no+tally.maybe;
 const unvoted=Math.max(0,eligible-cast);
 // A poll is an intent signal, not verified attendance.
 const pollEstimate=tally.yes*.86+tally.maybe*.47+tally.no*.06+unvoted*prior;
 // Shrink polls into the prior when participation is low; do not double-count the prior.
 const participation=clamp(cast/eligible,0,1);
 const blend=clamp(.25+.62*participation,.25,.87);
 const expected=clamp(Math.round(blend*pollEstimate+(1-blend)*eligible*prior),0,eligible);
 const historicalErrors=matching.slice(-16).map(x=>Math.abs((x.predicted??x.actual)-x.actual)/x.eligible);
 const errorRate=historicalErrors.length?historicalErrors.reduce((a,b)=>a+b,0)/historicalErrors.length:.13;
 const margin=Math.max(4,Math.round(eligible*clamp(errorRate*1.35,.06,.27)));
 return {predicted:expected,low:clamp(expected-margin,0,eligible),high:clamp(expected+margin,0,eligible),eligible,participation:round(participation*100),votes:tally,baselineRate:Math.round(prior*100),observations:matching.length,mae:matching.length?round(matching.reduce((a,h)=>a+Math.abs((h.predicted??h.actual)-h.actual),0)/matching.length):null,method:'EMA-style historical shrinkage + weekday/menu similarity + calibrated poll blend',experimental:matching.length<5};
}
export function passportFor(userId,db){
 const completed=db.agreements.filter(a=>a.borrowerId===userId&&a.status==='completed');
 const onTime=completed.filter(a=>a.returnedAt && new Date(a.returnedAt)<=new Date(a.dueDate)).length;
 const reviewed=completed.filter(a=>a.rating?.score && !a.rating?.invalidated);
 const average=reviewed.length?round(10*reviewed.reduce((s,a)=>s+a.rating.score,0)/reviewed.length)/10:null;
 const smoothedRating=(reviewed.reduce((sum,a)=>sum+a.rating.score,0)+4*5)/(reviewed.length+5);
 const trust=completed.length?Math.round(100*((onTime+3)/(completed.length+4))*.68+100*(smoothedRating/5)*.32):null;
 const jobs=db.serviceRequests.filter(r=>r.freelancerId===userId&&r.status==='completed');
 const skillReviews=jobs.filter(r=>r.rating);
 const skillRating=skillReviews.length?round(10*skillReviews.reduce((s,r)=>s+r.rating.score,0)/skillReviews.length)/10:null;
 const karma=db.karma.filter(k=>k.userId===userId).reduce((a,k)=>a+k.points,0);
 return {trust,completedRentals:completed.length,onTime,verifiedReviews:reviewed.length,skillRating,completedGigs:jobs.length,skillReviews:skillReviews.length,karma,achievements:[...(completed.length>=1?['Responsible Borrower']:[]),...(jobs.length>=1?['Skill Contributor']:[]),...(karma>=10?['Community Mentor']:[])]};
}
