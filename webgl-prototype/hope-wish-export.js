import {educationStations} from './hope-education.js?v=17';

const labels={lit:'點亮中',completed:'已還願',archived:'已還願（已封存）'};

function cell(value){
 const text=String(value??'');
 // Excel interprets formula prefixes even in a quoted cell. JSON keeps the original.
 const prefix=/^\s*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text)?"'":'';
 return '"'+prefix+text.replaceAll('"','""')+'"';
}

export function wishCSV(wishes){
 const rows=[['願望','科別島嶼','狀態','許願時間','還願時間','願望識別碼']];
 for(const w of wishes){
  rows.push([w.text,educationStations[w.island]?.name??w.island,labels[w.status]??w.status,w.createdAt,w.completedAt,w.id]);
 }
 return '\ufeff'+rows.map(row=>row.map(cell).join(',')).join('\r\n');
}
