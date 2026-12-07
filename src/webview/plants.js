(function(){
const species=[
{name:'向日葵',latin:'HELIANTHUS · SUNFLOWER',type:'sunflower',color:'#e8b943'},
{name:'胡萝卜',latin:'DAUCUS · CARROT',type:'carrot',color:'#e78e42'},
{name:'草莓',latin:'FRAGARIA · STRAWBERRY',type:'berry',color:'#d6695a'},
{name:'玉米',latin:'ZEA MAYS · CORN',type:'corn',color:'#e6c65a'},
{name:'南瓜',latin:'CUCURBITA · PUMPKIN',type:'pumpkin',color:'#d39348'},
{name:'薰衣草',latin:'LAVANDULA · LAVENDER',type:'lavender',color:'#9c8eb7'},
{name:'番茄',latin:'SOLANUM · TOMATO',type:'tomato',color:'#cf6b4e'},
{name:'小麦',latin:'TRITICUM · WHEAT',type:'wheat',color:'#d6b76a'},
{name:'郁金香',latin:'TULIPA · TULIP',type:'tulip',color:'#da9c9b'},
{name:'蓝莓',latin:'VACCINIUM · BLUEBERRY',type:'berry',color:'#768ba6'},
{name:'雏菊',latin:'BELLIS · DAISY',type:'daisy',color:'#faf2d2'},
{name:'西瓜',latin:'CITRULLUS · WATERMELON',type:'melon',color:'#70955c'}];
// Append-only catalogue: the first 12 entries preserve the original preview IDs.
const originalCategories=['花卉','蔬菜','水果','谷物','蔬菜','花卉','蔬菜','谷物','花卉','水果','花卉','水果'];
species.forEach((p,i)=>{p.category=originalCategories[i];p.id=i+1;});
const additions={
  '蔬菜':[
    ['白萝卜','root','#eee8ca'],['甜菜','root','#a7526c'],['土豆','tuber','#ba9761'],['红薯','tuber','#ab6578'],
    ['洋葱','bulb','#d5b074'],['大蒜','bulb','#ece4d1'],['韭葱','leek','#8da765'],['大葱','leek','#5d9564'],
    ['卷心菜','leafy','#94b578'],['生菜','leafy','#afc97c'],['菠菜','leafy','#568759'],['羽衣甘蓝','leafy','#5d8271'],['小白菜','leafy','#80ad72'],
    ['西兰花','broccoli','#56895c'],['花椰菜','broccoli','#ede7c8'],['茄子','hanging','#79608c'],
    ['红椒','pepper','#cc6956'],['青椒','pepper','#749954'],['黄瓜','vine','#69945f'],['西葫芦','vine','#879c58'],
    ['豌豆','pods','#8aaf67'],['秋葵','pods','#719355']
  ],
  '水果':[
    ['苹果','fruitTree','#ca6d58'],['梨','fruitTree','#c9ba68'],['桃子','fruitTree','#e4a085'],['樱桃','fruitTree','#b65361'],
    ['橙子','fruitTree','#e4a247'],['柠檬','fruitTree','#e5cc64'],['青柠','fruitTree','#a4b95d'],['葡萄','grapes','#8c729c'],
    ['黑莓','berries','#675c7d'],['覆盆子','berries','#c66f85'],['菠萝','pineapple','#cdaa58'],['香蕉','palm','#e7cc6b'],
    ['椰子','palm','#ae8c62'],['芒果','fruitTree','#e7b365'],['木瓜','papaya','#deab59'],['石榴','fruitTree','#b76560'],
    ['柿子','fruitTree','#d88c50'],['无花果','fruitTree','#967286'],['猕猴桃','climber','#a68b63'],['火龙果','dragon','#d47a97'],
    ['哈密瓜','roundFruit','#c8b16b'],['杨桃','starfruit','#dcca65']
  ],
  '花卉':[
    ['玫瑰','rosette','#c97583'],['牡丹','rosette','#df9db4'],['荷花','lotus','#e6b1b9'],['睡莲','lotus','#c5add7'],
    ['百合','lily','#f1dfb9'],['鸢尾','iris','#9c8dbd'],['风信子','spike','#b49dc6'],['水仙','trumpet','#f4e6b3'],
    ['绣球','cluster','#98b7cd'],['康乃馨','rosette','#dba5b4'],['大丽花','rosette','#d49a6b'],['山茶','rosette','#d17572'],
    ['栀子','rosette','#f2ecd8'],['茉莉','smallFlowers','#f6efda'],['牵牛花','trumpet','#9d8fc1'],['矮牵牛','trumpet','#c48faf'],
    ['三色堇','pansy','#aa91b9'],['虞美人','poppy','#dc8874'],['金盏花','daisy','#dfa953'],['波斯菊','daisy','#d99fb9'],
    ['勿忘我','smallFlowers','#8db5d5'],['满天星','smallFlowers','#f6efde'],['金鱼草','spike','#e2b2a2'],['鲁冰花','spike','#9d9bc0'],
    ['铃兰','bells','#f2ecd5'],['风铃草','bells','#a7a4cf']
  ],
  '谷物':[
    ['水稻','grain','#c5bd78'],['燕麦','grain','#d4c28e'],['大麦','grain','#d3b570'],['黑麦','grain','#b1a775'],
    ['高粱','grain','#b37e6a'],['谷子','grain','#d6bd68'],['荞麦','grain','#e1cfb7'],['藜麦','grain','#c89390']
  ],
  '草木':[
    ['薄荷','herb','#77a082'],['罗勒','herb','#7c9e68'],['迷迭香','herb','#789786'],['百里香','herb','#89a272'],
    ['鼠尾草','herb','#99aa98'],['柠檬草','grass','#9cb77d'],['竹子','bamboo','#80a773'],['蕨','fern','#73a57d'],
    ['多肉','succulent','#a1b8a1'],['仙人掌','cactus','#81a385']
  ]
};
for(const [category,entries] of Object.entries(additions)) for(const [name,type,color] of entries) species.push({id:species.length+1,name,type,color,category});
const hash=text=>{let h=2166136261;for(const c of text){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;};
// Freeze each released pool size, so adding plants never reshuffles past dates.
function speciesForDate(date){return hash('token-farm-v1:'+date)%(date<'2026-12-07'?12:100);}
function drawNewPlant(p){
  const green='#638b4e',leaf='#8eac6f',hi='#b2cf82',dark='#466c40',c=p.color;
  const v=p.id%3,top=-50-v*5;
  let s='';
  const r=(x,y,w,h,color=c)=>{s+=rect(x,y,w,h,color);};
  const stem=(x,y)=>{r(x-1,y,3,-y,green);r(x-1,-2,3,2,dark);r(x-12,y+20,11,5,leaf);r(x-10,y+20,6,2,hi);r(x+2,y+29,10,5,green);r(x+4,y+29,6,2,leaf);};
  const fruit=(x,y,w=13,h=13)=>{r(x-w/2+3,y,w-6,h);r(x-w/2,y+3,w,h-6);r(x-w/2+3,y+h-3,w-6,3,'#2a332422');r(x-2,y-4,4,5,green);r(x-w/2+3,y+3,3,3,'#ffffff66');};
  const bloom=(x,y,size=16,center='#e0bd64')=>{r(x-size/2,y-size/2-4,size,size+8);r(x-size/2-4,y-size/2,size+8,size);r(x-size/2+2,y-size/2-2,Math.max(3,Math.floor(size/2)),3,'#ffffff4a');r(x-4,y-4,8,8,'#5e462626');r(x-3,y-3,6,6,center);};
  if(p.type==='root'){
    r(-10,-20,20,14);r(-7,-6,14,10);r(-3,4,6,7);r(-9,-16,6,3,'#ffffff55');
    for(const [x,y] of [[-13,-41],[-3,-49],[8,-44]]){r(x,y,5,-y-19,green);r(x-5,y,8,9,leaf);r(x-3,y,4,3,hi);}
  }else if(p.type==='tuber'){
    stem(0,-42);r(-21,-35,16,8,leaf);r(-18,-35,7,3,hi);r(8,-39,14,10,green);
    for(const [x,y] of [[-15,-9],[9,-4]]){fruit(x,y,23-v*2,16);r(x-5,y+6,3,2,'#785e49');r(x+3,y+9,2,2,'#785e49');}
  }else if(p.type==='bulb'){
    r(-20,-18,40,17);r(-14,-26,28,30);r(-5,-33,10,13);r(-2,-51,4,20,green);r(-10,-20,5,6,'#ffffff44');
    for(const x of [-8,0,8])r(x,-20,2,23,'#a798794d');r(-11,5,3,7,'#b4a184');r(3,5,3,6,'#b4a184');
  }else if(p.type==='leek'||p.type==='grass'){
    for(let i=0;i<5;i++){const x=(i-2)*7,y=-45-(i%3)*9,w=p.name==='韭葱'?6:4;r(x,y,w,-y,c);r(x-3,y-9,w,12,leaf);r(x-2,y-9,2,5,hi);if(p.type==='leek')r(x,-19,w+1,21,'#e7e5c7');}
  }else if(p.type==='leafy'){
    for(const [x,y,w,h] of [[-25,-29,17,25],[10,-37,16,30],[-17,-45,21,34],[-2,-42,23,40]]){r(x,y,w,h);r(x+4,y-5,w-8,7);r(x+7,y+6,3,h-3,'#d7e1ac66');}
    r(-6,-14,14,18,p.name==='小白菜'?'#e4e5c6':leaf);
  }else if(p.type==='broccoli'){
    r(-5,-27,10,30,'#a0b982');r(-17,-17,13,7,leaf);r(5,-23,13,7,leaf);
    for(const [x,y] of [[-21,-39],[-7,-48],[8,-39],[-8,-32]]){r(x,y,17,15);r(x+3,y-4,11,5);r(x+3,y+3,5,3,'#ffffff33');}
  }else if(['hanging','pepper','vine','pods'].includes(p.type)){
    stem(0,-62);r(-22,-40,20,7,leaf);r(3,-53,19,7,green);
    for(const [x,y] of [[-15,-38],[15,-50]]){
      const w=p.type==='pepper'?17:p.type==='pods'?7:11,h=p.type==='pepper'?20:29;
      r(x-w/2,y,w,h);r(x-w/2+3,y+h,w-6,4);r(x-4,y-5,8,7,green);r(x-w/2+2,y+5,3,h-8,'#ffffff40');
      if(p.type==='pods')for(let j=5;j<25;j+=7)r(x-1,y+j,3,3,leaf);
    }
  }else if(p.type==='fruitTree'){
    r(-4,-48,8,51,'#947752');r(-2,-46,3,47,'#ad8e64');r(-27,top-8,51,28,green);r(-34,top,65,18,green);r(-17,top-16,33,13,leaf);r(-10,top-14,16,5,hi);
    const size=p.name==='樱桃'?9:14+v;
    for(const [x,y] of [[-22,top+8],[0,top-7],[20,top+8]]){fruit(x,y,size,p.name==='梨'?21:size);if(p.name==='石榴')r(x-4,y-5,8,4,c);}
  }else if(p.type==='berries'||p.type==='grapes'){
    stem(0,-52);r(-24,-44,21,10,leaf);r(5,-49,21,9,green);
    for(const [x,y] of [[-13,-30],[15,-39]])for(let row=0;row<3;row++)for(let col=0;col<3-row;col++){r(x+col*6+row*3-7,y+row*6,5,5);r(x+col*6+row*3-7,y+row*6,2,2,'#ffffff55');}
  }else if(p.type==='pineapple'){
    r(-14,-32,28,32);r(-18,-25,36,20);for(let y=-29;y<0;y+=8)for(let x=-11;x<13;x+=8)r(x,y,4,4,'#9e8447');
    for(const [x,y] of [[-19,-48],[-10,-57],[0,-62],[10,-52]]){r(x,y,7,-y-27,green);r(x-3,y-3,6,6,leaf);r(x-1,y-2,3,3,hi);}
  }else if(p.type==='palm'||p.type==='papaya'){
    r(-4,-62,8,65,'#a18b5d');for(let y=-57;y<0;y+=10)r(-4,y,8,2,'#8b774d');
    for(const [x,y,w] of [[-35,-63,31],[-24,-73,25],[2,-72,29],[8,-61,31]]){r(x,y,w,7,green);r(x+4,y,Math.floor(w/2),2,leaf);r(x<0?x:x+w-6,y+7,6,8,leaf);}
    if(p.name==='香蕉'){for(let i=0;i<3;i++){r(2+i*5,-53+i*3,5,16);r(6+i*5,-42+i*3,7,5);}}
    else{fruit(-10,-56,14,p.type==='papaya'?24:15);fruit(9,-49,15,p.type==='papaya'?25:15);}
  }else if(p.type==='climber'||p.type==='dragon'){
    r(-3,-61,6,63,'#a18d68');for(let i=0;i<3;i++){const x=(i%2?12:-12),y=-55+i*17;r(Math.min(x,0),y,17,5,green);r(x-4,y-3,8,21,green);fruit(x,y+10,16,19);if(p.type==='dragon'){r(x-10,y+14,5,5,leaf);r(x+5,y+20,5,5,leaf);}}
  }else if(p.type==='roundFruit'){
    r(-24,-23,48,23);r(-17,-31,34,37);for(let y=-24;y<3;y+=8)r(-18,y,36,2,'#e8d8a7');for(let x=-14;x<19;x+=9)r(x,-27,2,29,'#e8d8a7');r(-2,-40,5,10,green);r(3,-37,15,5,leaf);r(-13,-27,6,4,'#ffffff44');
  }else if(p.type==='starfruit'){
    stem(0,-55);for(const [x,y] of [[-13,-35],[14,-48]]){r(x-5,y-7,10,25);r(x-13,y+1,26,8);r(x-9,y+13,6,7);r(x+3,y+13,6,7);r(x-2,y+1,4,13,'#eee5a0');}
  }else if(p.type==='rosette'){
    stem(0,top);const size=p.name==='牡丹'?30:p.name==='茉莉'?18:24;
    bloom(0,top,size,c);r(-size/2+3,top-size/2+3,size-6,5,'#ffffff44');r(-7,top-7,15,15,'#945a673d');r(-3,top-3,7,7,c);
    if(p.name==='康乃馨')for(const x of [-13,-5,3,11])r(x,top-17,5,5,c);
  }else if(p.type==='lotus'){
    r(-27,-8,54,10,leaf);r(-19,-13,38,19,leaf);r(-14,-11,18,3,hi);r(-2,-40,4,35,green);
    for(const [x,y,w,h] of [[-22,-40,12,16],[-12,-49,13,27],[0,-54,9,29],[9,-45,13,22]])r(x,y,w,h);
    r(-15,-25,30,7,'#f0ccd1');r(-5,-28,10,5,'#e8c86a');
  }else if(p.type==='lily'||p.type==='iris'||p.type==='pansy'){
    stem(0,top);r(-7,top-22,14,18);r(-25,top-11,20,12);r(5,top-11,20,12);
    r(-18,top+3,12,13,p.type==='iris'?'#7e75ab':c);r(6,top+3,12,13);r(-7,top,14,21,p.type==='pansy'?'#7e6994':c);r(-3,top-1,6,9,'#e4c46d');
  }else if(p.type==='trumpet'||p.type==='poppy'||p.type==='daisy'){
    for(const [x,y] of [[-13,top+5],[12,top-5]]){stem(x,y);bloom(x,y,p.type==='poppy'?20:14,p.type==='trumpet'?'#f1e2b7':p.type==='poppy'?'#766758':'#e5bd65');if(p.type==='trumpet')r(x-4,y-4,8,8,'#d9b464');}
  }else if(p.type==='spike'){
    for(const [x,y] of [[-15,-46],[0,-67],[15,-53]]){stem(x,y);for(let i=0;i<5;i++){const width=6+i*2;r(x-width/2,y+i*7,width,6);r(x-width/2,y+i*7,3,3,'#ffffff44');}}
  }else if(p.type==='cluster'||p.type==='smallFlowers'){
    for(const [x,y] of [[-16,-42],[0,-56],[17,-47]]){stem(x,y);for(const [dx,dy] of [[-7,0],[0,-6],[7,0],[0,7]])bloom(x+dx,y+dy,p.type==='cluster'?7:4,'#e3cb80');}
  }else if(p.type==='bells'){
    for(const x of [-10,12]){stem(x,-64);for(let j=0;j<3;j++){const y=-60+j*14;r(x,y,12,3,green);r(x+7,y+3,9,10);r(x+4,y+10,15,4);r(x+8,y+5,3,4,'#ffffff44');}}
  }else if(p.type==='grain'){
    for(let i=0;i<4;i++){const x=-18+i*12,y=-44-((i+v)%3)*9;stem(x,y);for(let j=0;j<4;j++){const offset=p.name==='水稻'||p.name==='燕麦'?j*2:0;r(x-7+offset,y+j*6,6,5);r(x+2+offset,y+j*6-3,6,5);}if(p.name==='大麦')r(x-1,y-13,2,13,c);}
  }else if(p.type==='herb'){
    for(const x of [-13,3,16]){const y=-38-(x+13)%17;stem(x,y);for(let i=0;i<3;i++){const w=p.name==='迷迭香'?9:p.name==='百里香'?6:12;r(x-w,y+i*12,w,6);r(x+2,y+i*12-5,w,6);}}
  }else if(p.type==='bamboo'){
    for(const [x,y] of [[-15,-56],[1,-77],[17,-63]]){r(x,y,6,-y);r(x+1,y,2,-y,'#ffffff28');for(let j=y+8;j<0;j+=12)r(x,j,6,2,'#d2dcb1');r(x-11,y+20,13,4,green);r(x+5,y+31,15,4,leaf);}
  }else if(p.type==='fern'){
    r(-2,-58,4,60,green);for(let i=0;i<5;i++){const w=8+i*4,y=-55+i*10;r(-w,y,w,4);r(3,y-4,w,4);r(-w-3,y-4,5,4,leaf);r(w,y-8,5,4,leaf);}
  }else if(p.type==='succulent'){
    for(const [x,y,w,h] of [[-25,-18,17,19],[10,-22,17,24],[-16,-34,15,32],[1,-40,14,37]]){r(x,y,w,h);r(x+3,y-4,w-6,4);r(x+3,y+4,3,h-10,'#d3ded155');}r(-9,-20,20,24,'#88a68e');
  }else if(p.type==='cactus'){
    r(-8,-65,16,66);r(-4,-70,8,6);r(-25,-43,9,25);r(-20,-25,16,8);r(17,-54,9,27);r(5,-34,18,8);r(-4,-61,3,57,'#b7c9a2');for(let y=-56;y<0;y+=13)r(3,y,3,2,'#e2e1be');bloom(1,-70,8,'#e1c36b');
  }
  return `<g shape-rendering="crispEdges">${s}</g>`;
}
function rect(x,y,w,h,c){return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;}
function plant(index,tokens=200000){if(!tokens)return '';const p=species[index],g='#638b4e',l='#88a75b',hi='#b2cf82',d='#466c40',c=p.color;let s='';
const r=(x,y,w,h,col)=>{s+=rect(x,y,w,h,col);};
if(tokens<10000){r(-9,-3,18,4,'#9e7a50');r(-6,-5,12,2,'#b79060');r(-2,-20,4,17,g);r(-12,-20,10,5,l);r(-16,-24,10,5,l);r(-14,-24,6,2,hi);r(2,-27,10,5,g);r(8,-31,7,5,g);r(8,-31,4,2,l);return `<g shape-rendering="crispEdges">${s}</g>`;}
if(index>=12)return drawNewPlant(p);
if(p.type==='carrot'){r(-12,-22,24,13,c);r(-8,-9,16,11,c);r(-4,2,8,8,c);r(-10,-19,6,3,'#f5c47b');r(4,-18,4,8,'#be682844');r(-2,-47,4,26,g);r(-12,-42,7,17,l);r(-12,-42,3,8,hi);r(6,-46,6,20,g);r(-19,-35,7,10,l);}
else if(p.type==='pumpkin'||p.type==='melon'){r(-23,-24,46,22,c);r(-17,-30,34,33,c);r(-11,-33,22,36,c);r(-2,-41,5,10,g);const stripe=p.type==='melon'?d:'#ba793b';r(-13,-27,4,26,stripe);r(5,-29,4,29,stripe);r(-18,-23,4,12,p.type==='melon'?'#a9c273':'#f2c574');r(5,-38,12,4,l);r(5,-38,5,2,hi);}
else if(p.type==='wheat'||p.type==='lavender'){[-14,0,14].forEach((x,i)=>{const top=-42-i%2*15;r(x-1,top,3,-top,g);for(let y=top;y<top+24;y+=8){r(x-7,y,6,6,c);r(x-7,y,2,2,'#ffffff44');r(x+2,y-4,6,6,c);}r(x-9,-16,9,4,l);});}
else if(p.type==='corn'){r(-2,-66,5,66,g);r(-9,-49,16,30,c);r(-6,-45,3,20,'#f7e48f');r(-20,-42,8,20,l);r(-18,-40,3,8,hi);r(-14,-28,12,11,l);r(6,-37,8,21,g);r(12,-47,7,15,g);r(-2,-75,3,9,'#ccb56f');r(-10,-71,21,3,'#e0ca82');}
else if(p.type==='berry'||p.type==='tomato'){r(-2,-41,4,41,g);r(-20,-35,17,9,l);r(-18,-35,6,3,hi);r(4,-42,17,9,l);r(-27,-28,12,7,g);r(11,-23,17,8,g);r(-10,-24,16,9,l);[[-15,-22],[12,-35],[2,-10]].forEach(([x,y])=>{r(x-7,y,14,10,c);r(x-4,y+10,8,4,c);r(x-2,y-3,5,4,g);r(x-4,y+3,3,3,p.type==='tomato'?'#f3aa83':'#efe0ab');});}
else if(p.type==='tulip'){[-13,10].forEach((x,i)=>{const y=-47-i*10;r(x-1,y,3,-y,g);r(x-10,y-15,5,10,c);r(x-10,y-15,2,6,'#ffffff44');r(x+5,y-15,5,10,c);r(x-10,y-5,20,12,c);r(x-5,y+7,10,5,c);r(x-14,-20,12,5,l);r(x+2,-30,12,5,g);});}
else{r(-2,-60,5,60,g);r(-18,-31,16,7,l);r(-24,-38,12,7,l);r(-22,-38,5,2,hi);r(3,-22,15,7,g);r(13,-29,10,7,g);r(-12,-73,25,34,c);r(-20,-65,41,18,c);r(-14,-70,29,28,c);r(-9,-65,19,19,p.type==='daisy'?'#d6ad54':'#7f5934');r(-5,-61,11,11,p.type==='daisy'?'#edd072':'#a57b41');r(-14,-70,6,7,p.type==='daisy'?'#fffef5':'#f7dc79');}
return `<g shape-rendering="crispEdges">${s}</g>`;}
function tree(x,y,size=1){return `<g transform="translate(${x} ${y}) scale(${size})" shape-rendering="crispEdges"><ellipse cy="4" rx="28" ry="10" fill="#6d834e" opacity=".28"/>${rect(-5,-35,10,37,'#8b6e42')}${rect(-3,-32,3,32,'#a68757')}${rect(2,-30,3,30,'#755c37')}${rect(-26,-62,52,30,'#537342')}${rect(-25,-64,50,27,'#6e9054')}${rect(-32,-56,64,19,'#6e9054')}${rect(-30,-56,22,9,'#87a967')}${rect(-19,-75,38,18,'#87a967')}${rect(-13,-82,26,13,'#a4c27a')}${rect(-8,-79,11,5,'#b9d48c')}${rect(6,-40,22,7,'#537342')}${rect(-17,-58,3,3,'#f3e5a7')}${rect(14,-62,3,3,'#e58f74')}${rect(2,-47,3,3,'#f3e5a7')}</g>`;}
window.FarmPlants = {species, plant, tree, rect, speciesForDate};})();
