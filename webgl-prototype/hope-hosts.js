// Fictional care-team members and volunteers players can stop and chat with.
// style indexes hope-characters.js characterStyles; colours override the outfit. Each chat shows the next line.
// Lines are general orientation, not individual advice: they point people back to their own care team.
export const STATION_HOSTS=[
 {name:'周醫檢師',role:'病理科',style:3,look:{shirt:'#7a6aa0',pants:'#4f4a66'},lines:[
  '病理報告像治療的地圖：腫瘤大小、分級、淋巴結，還有荷爾蒙受體和 HER2，都會影響後續的治療選擇。',
  '報告上的英文縮寫看不懂很正常，回診時可以請醫師一項一項解釋。',
  '等報告的那幾天最難熬，焦慮是正常的，記得好好吃飯、睡覺。']},
 {name:'許放射師',role:'影像醫學',style:2,look:{shirt:'#4e7fa8',pants:'#3d4b5c'},lines:[
  '乳房攝影會把乳房壓平幾秒鐘，壓得平，影像才看得清楚。',
  '如果有乳房植入物、正在哺乳或可能懷孕，檢查前先告訴我們。',
  '40 到 74 歲的女性，每 2 年可以做一次政府補助的乳房攝影，記得排進行事曆。']},
 {name:'黃個管師',role:'腫瘤內科',style:3,look:{shirt:'#c06f8a',pants:'#5a4a55'},lines:[
  '我是個案管理師，治療排程、檢查或任何疑問都可以先找我，我幫你串起各科。',
  '化療期間如果發燒到 38 度以上，要盡快聯絡醫療團隊或就醫。',
  '把副作用記在小本子上：哪一天、什麼症狀、多嚴重，回診時溝通會更清楚。']},
 {name:'鄭護理師',role:'腫瘤外科',style:4,look:{shirt:'#3f7f9a',pants:'#3f7f9a'},lines:[
  '手術前醫師會說明是部分切除還是全切除，有疑問多問幾次都沒關係。',
  '術後如果有引流管，要記錄引流量和顏色，有異常變化就回報。',
  '術後手臂照治療師教的方式慢慢活動，先不要突然提重物。']},
 {name:'蔡醫師',role:'整形外科',style:2,look:{shirt:'#f0f0ee',pants:'#4a505d'},lines:[
  '乳房重建可以和切除手術同時做，也可以之後再做，時間點要和團隊一起討論。',
  '重建大致分成植入物和自體組織兩類，各有優缺點，沒有標準答案。',
  '選擇重建或不重建都是好的決定，重要的是你自己覺得自在。']},
 {name:'江治療師',role:'放射腫瘤科',style:1,look:{shirt:'#5f8f8a',pants:'#45585a'},lines:[
  '放射治療通常一週五天，每次照射只要幾分鐘，躺好不動就可以。',
  '照射部位的皮膚要溫和清潔，避免用力搓洗和直接曬太陽。',
  '皮膚發紅、脫皮或覺得特別累，都可以在每週評估時告訴醫師。']},
 {name:'何護理師',role:'心臟科',style:3,look:{shirt:'#b5525e',pants:'#5b3a40'},lines:[
  '有些乳癌治療可能影響心臟，所以醫師可能會安排心臟超音波追蹤。',
  '治療期間如果出現喘、腳腫或胸悶，要告訴醫療團隊。',
  '規律散步、控制血壓和血糖，也是在照顧你的心臟。']},
 {name:'蘇營養師',role:'家庭醫學科',style:3,look:{shirt:'#8aa65a',pants:'#56603f'},lines:[
  '治療期間最重要的是吃得夠，蛋白質要充足，魚、蛋、豆製品都是好選擇。',
  '吃不下的時候可以少量多餐，先吃自己吃得下的東西。',
  '保健食品或偏方先別自己加，帶去問醫師或藥師比較安心。']},
 {name:'葉治療師',role:'復健科',style:1,look:{shirt:'#d08a3c',pants:'#4b5563'},lines:[
  '術後手臂運動要循序漸進，抬到微微緊繃就停，不要硬拉。',
  '手臂腫脹、緊繃或沉重，可能是淋巴水腫的早期訊號，早點來評估。',
  '規律運動可以減輕疲倦，從每天散步十分鐘開始就很好。']},
 {name:'曾個管師',role:'生育保存',style:3,look:{shirt:'#e19bb0',pants:'#6a4c58'},lines:[
  '如果還有生育計畫，治療開始前就要提出來，越早討論，選擇越多。',
  '凍卵、凍胚胎都需要時間安排，可以請醫師轉介生殖醫學門診。',
  '治療期間的避孕方式，也要先和醫師確認。']}
];

// Placed near landmarks; anchor names are supplied by the island page.
export const LANDMARK_HOSTS=[
 {anchor:'director',name:'院長',role:'希望島',lines:[
  '歡迎來到希望島！十座小島各有一個科別，逛一圈就能更了解乳癌照護。',
  '看到地上的粉紅箭頭了嗎？跟著走就會到下一站。',
  '醫療團隊的每個人都很樂意回答問題，有疑問就問，這是你的權利。']},
 {anchor:'start',name:'阿珠姨',role:'病友志工',style:0,look:{shirt:'#e08aa0',pants:'#5d6f86',hair:'#5c4a3e'},lines:[
  '我也是乳癌過來人，治療那段日子真的辛苦，但你不是一個人。',
  '病友團體可以聊聊彼此的經驗，不過醫療決定還是要和醫師討論喔。',
  '頭髮會再長回來的，我現在這頭頭髮就是後來長的！']},
 {anchor:'tower',name:'簡心理師',role:'心理支持',style:1,look:{shirt:'#6b7fa8',pants:'#45506a'},lines:[
  '擔心、難過、睡不好，都是很常見的反應，不代表你不夠堅強。',
  '如果低落的心情持續兩週以上，可以請醫療團隊轉介心理諮商。',
  '每天留一點時間做讓自己放鬆的小事，也是照顧自己的一部分。']},
 {anchor:'hospital',name:'羅社工師',role:'社會服務',style:3,look:{shirt:'#a0785a',pants:'#4e4238'},lines:[
  '醫療費用、請假或照顧安排有困難，都可以找醫院社工師討論。',
  '醫院和民間團體有一些補助與資源，我們可以一起看看哪些適合你。',
  '家人也需要被照顧，照顧者累了，也可以來找我聊聊。']},
 {anchor:'south',name:'吳營養師',role:'營養諮詢',style:2,look:{shirt:'#7fae8a',pants:'#4f5d57'},lines:[
  '治療期間胃口不好很常見，少量多餐，先吃得下最重要。',
  '想吃保健食品、中藥或偏方前，先問醫師或藥師，避免影響治療。',
  '體重一直掉或吃東西有困難，可以請醫院營養師一起想辦法。']}
];
