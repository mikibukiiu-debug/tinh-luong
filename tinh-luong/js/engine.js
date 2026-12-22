/* Bộ tính trừ lương theo chấm công — RULE CỐ ĐỊNH (theo sheet Rule) */
const RULE={days:28,hours:8,lateThreshold:10,missFee:50000};
function parseCell(raw){
  const s=String(raw??'').trim();
  if(!s||s==='-')return{kind:'na'};
  if(/^Break/i.test(s))return{kind:'off'};
  if(/all day long/i.test(s))return{kind:'leave'};
  const toks=[...s.split(';')[0].matchAll(/([A-Za-z][A-Za-z0-9 \-]*?)\(([^)]*)\)/g)].map(m=>m[1].trim());
  if(toks.length<2)return{kind:'check'};
  const cls=t=>{const m=t.match(/^Late in\s*(\d+)\s*min/i);if(m)return{t:'late',min:+m[1]};
    if(/^No record/i.test(t))return{t:'none'};if(/^(Regular|Out-of-office)/i.test(t))return{t:'ok'};return{t:'unk'}};
  const a=cls(toks[0]),b=cls(toks[1]);
  if(a.t==='unk'||b.t==='unk')return{kind:'check'};
  if(a.t==='none'&&b.t==='none')return{kind:'absent'};
  const r={kind:'work',late:0,noIn:a.t==='none',noOut:b.t==='none'};
  if(a.t==='late'&&a.min>RULE.lateThreshold)r.late=a.min;
  return r;
}
function dayCalc(raw,salary){
  const p=parseCell(raw),items=[];let label,cls=p.kind;
  if(p.kind==='na')label='';
  else if(p.kind==='off')label='Nghỉ';
  else if(p.kind==='leave')label='Nghỉ có báo';
  else if(p.kind==='check')label='Cần kiểm tra';
  else if(p.kind==='absent'){label='Nghỉ không báo';items.push({type:'absent',desc:'1 ngày lương (Lương / 28)',amt:Math.round(salary/RULE.days)})}
  else{const parts=[];
    if(p.late){parts.push('Muộn '+p.late+'p');items.push({type:'late',desc:'Muộn '+p.late+' phút',amt:Math.round(salary*p.late/(RULE.days*RULE.hours*60))})}
    if(p.noIn){parts.push('Thiếu clock in');items.push({type:'miss',desc:'Không clock in',amt:RULE.missFee})}
    if(p.noOut){if(!p.late&&!p.noIn)parts.push('Đúng giờ');parts.push('Thiếu clock out');items.push({type:'miss',desc:'Không clock out',amt:RULE.missFee})}
    label=parts.length?parts.join(' + '):'Đúng giờ';
    cls=(p.noIn||p.noOut)?'miss':p.late?'late':'ok'}
  return{kind:p.kind,cls,label,items,total:items.reduce((s,i)=>s+i.amt,0)};
}
function ranges(a){a=[...a].sort((x,y)=>x-y);const o=[];for(let i=0;i<a.length;){let j=i;while(j+1<a.length&&a[j+1]===a[j]+1)j++;o.push(j>i?a[i]+'-'+a[j]:''+a[i]);i=j+1}return o.join(', ')}
function personCalc(salary,days,dates,waived){
  const W=new Set(waived||[]);
  const r={absent:{n:0,amt:0},late:{n:0,amt:0},miss:{n:0,amt:0},days:[],detail:[],dl:{absent:[],late:[],miss:[],leave:[],check:[]}};
  days.forEach((raw,i)=>{const d=dayCalc(raw,salary),dn=+dates[i].slice(8,10);d.waived=W.has(i)&&d.items.length>0;r.days.push(d);
    if(d.kind==='leave')r.dl.leave.push(dn);if(d.kind==='check')r.dl.check.push(dn);
    if(d.waived)return;let hm=false;
    d.items.forEach(it=>{r[it.type].n++;r[it.type].amt+=it.amt;r.detail.push({i,date:dates[i],...it});if(it.type==='miss')hm=true;else r.dl[it.type].push(dn)});
    if(hm)r.dl.miss.push(dn)});
  r.total=r.absent.amt+r.late.amt+r.miss.amt;
  const L=[];if(r.dl.absent.length)L.push('Nghỉ không báo: '+ranges(r.dl.absent));if(r.dl.late.length)L.push('Muộn: '+ranges(r.dl.late));
  if(r.dl.miss.length)L.push('Thiếu clock in/out: '+ranges(r.dl.miss));if(r.dl.leave.length)L.push('Nghỉ có báo: '+ranges(r.dl.leave));if(r.dl.check.length)L.push('Cần kiểm tra: '+ranges(r.dl.check));
  r.dayText=L.join('\n');return r;
}


window.Engine={RULE,parseCell,dayCalc,ranges,personCalc};
