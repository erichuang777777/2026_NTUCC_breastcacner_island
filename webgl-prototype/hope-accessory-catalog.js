// Accessory choices shared by the 3D avatar, the character setup page and the server's profile validation.
// Keep this file free of browser and Three.js imports so the API can import it directly.
export const accessorySlots=[
 {key:'hat',label:'帽子',note:'帽子搭配短髮或耳下短髮',options:[['none','不戴'],['sunhat','遮陽草帽'],['beanie','毛線帽'],['beret','貝雷帽'],['cap','棒球帽'],['bucket','漁夫帽']]},
 {key:'glasses',label:'眼鏡',options:[['none','不戴'],['round','圓框眼鏡'],['square','方框眼鏡'],['sun','太陽眼鏡']]},
 {key:'hairpiece',label:'髮飾',options:[['none','不戴'],['flower','小花髮夾'],['bow','蝴蝶結'],['band','髮箍']]},
 {key:'neck',label:'頸部',options:[['none','不戴'],['scarf','圍巾'],['necklace','項鍊'],['bowtie','領結']]},
 {key:'bag',label:'包包',options:[['none','不背'],['crossbody','斜背包'],['backpack','後背包']]},
 {key:'held',label:'手上',options:[['none','空手'],['bouquet','小花束'],['balloon','氣球'],['parasol','小陽傘'],['flag','粉紅絲帶小旗']]}
];
// Optional colors: accent paints the accessories; the others recolor parts of the character model itself.
export const accessoryColors=[['accent','配件主色','#e78aa5'],['headscarf','頭巾',null],['shoe','鞋子','#fbf8ec'],['ribbon','粉紅絲帶別針','#dd7f9b']];
export const accentPalette=['#e78aa5','#f2c46d','#8fb8d8','#9cc49a','#c9a3d9','#f29b76','#fdfbf4','#5d6f8f'];

export const isAccessory=(key,value)=>!!accessorySlots.find(s=>s.key===key)?.options.some(([id])=>id===value);
export const isColor=value=>typeof value==='string'&&/^#[0-9a-fA-F]{6}$/.test(value);

// A few accessories at random, for island residents who did not design their own look.
export function randomAccessories(random=Math.random){
 const pick=list=>list[Math.floor(random()*list.length)],look={accent:pick(accentPalette)};
 for(const slot of accessorySlots)if(random()<(slot.key==='held'?.25:.4))look[slot.key]=pick(slot.options.slice(1))[0];
 return look;
}
