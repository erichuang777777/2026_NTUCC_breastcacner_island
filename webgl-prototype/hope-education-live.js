export async function loadPublishedEducation(stations){
 const response=await fetch('/api/education',{cache:'no-store'});if(!response.ok)throw Error('衛教服務暫時無法連線，請稍後重新開啟。');
 const data=await response.json();for(const station of stations)station.items=data.articles.filter(a=>a.stations.includes(station.id));return data.articles.length;
}
export const readingKey=(station,item)=>`${station.id}:read:${item.id}:v${item.version}`;
export function appendArticle(detail,item){
 const add=(tag,text,cls)=>{const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;detail.append(el);return el;};
 add('h3',item.title);if(item.summary)add('p',item.summary,'education-copy');add('p',item.body,'education-copy');
 if(item.reviewer)add('p',`審閱：${item.reviewer}${item.author?' · 作者：'+item.author:''}`,'hint');
 // References are one per line, "label URL"; each becomes a link so long addresses stay out of the text.
 const references=(item.references||item.source||'').split('\n').map(line=>line.trim()).filter(Boolean);
 if(references.length){add('p','參考資料','hint');const list=document.createElement('ul');list.className='education-references';for(const line of references){const li=document.createElement('li'),match=line.match(/^(.*?)\s*(https?:\/\/\S+)$/);if(match){const link=document.createElement('a');link.href=match[2];link.textContent=match[1]||match[2];link.target='_blank';link.rel='noopener noreferrer';li.append(link);}else li.textContent=line;list.append(li);}detail.append(list);}
 for(const file of item.files||[]){const link=add('a',`${file.name} · ${Math.ceil(file.size/1024)} KB`);link.href='/api/files/'+file.id;link.target='_blank';link.rel='noopener noreferrer';link.style.display='block';link.style.margin='12px 0';}
}
