/* 家族ごとの二匹の得意技。世代が変わっても発見した姿は残る。 */
(function(root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.PetTalents = make();
})(typeof self !== 'undefined' ? self : this, function(){
  'use strict';
  const skills = {
    echo:  ['♫','まねっこ名人',3,'まねっこで こえを かえす','まねっこ、いくよ！','こっそり まねっこの れんしゅう してたよ'],
    piano: ['♬','ちびピアニスト',3,'ドレミを さいごまで ひく','ド・レ・ミ・レ・ド！','ひとりで ドレミを ひいてたよ'],
    hum:   ['♪','はなうた名人',3,'「きく」で きょくを きく','ふん ふん ふ〜ん♪','おきにいりの うたを うたってたよ'],
    cuddle:['♥','すりすり上手',5,'やさしく なでる','ほっぺで すりすり♡','クッションで すりすりしてたよ'],
    bounce:['★','くるりん名人',3,'ぷにを つかまえる','くるっと ぴょん！','ぷにと ジャンプしてたよ'],
    pose:  ['✿','ポーズ名人',2,'しゃしんを かざる','はいっ、ポーズ！','かがみの まえで ポーズを きめてたよ'],
    duet:  ['✦','ひみつの合奏',1,'こえと けんばん、どっちも とくいに…？','まねっこ ピアノ！','ふたつの おとを あわせてみたよ']
  };
  const keys = Object.keys(skills);
  const bases = ['amaenbo','oshaberi','genki'];
  const paths = bases.flatMap(b=>[b,...keys.slice(0,-1).map(k=>b+'-'+k)]);
  const valid = k => keys.includes(k) ? k : '';
  const count = v => Number.isInteger(v) ? Math.min(9999,Math.max(0,v)) : 0;
  const date = v => typeof v==='string' && /^\d{4}-\d\d-\d\d$/.test(v) ? v : '';
  const ready = (book,k) => !!valid(k) && book.counts[k]>=skills[k][2];
  function favorite(book, allowed=()=>true) {
    const order = [book.last,...keys];
    return order.filter(k=>k!=='duet' && ready(book,k) && allowed(k))
      .sort((a,b)=>book.counts[b]-book.counts[a])[0] || '';
  }
  function normalize(raw, id, generation) {
    const old=raw && typeof raw==='object' ? raw : {};
    const s=old.generation===generation ? old : {};
    const counts=Object.fromEntries(keys.map(k=>[k,count(s.counts?.[k])]));
    counts.duet=Number(counts.echo>=skills.echo[2] && counts.piano>=skills.piano[2]);
    const found = keys.filter(k=>(Array.isArray(old.found) && old.found.includes(k)) || counts[k]>=skills[k][2]);
    return {id,generation,counts,found,forms:paths.filter(k=>Array.isArray(old.forms) && old.forms.includes(k)),
      rhythm:typeof s.rhythm==='string' && /^[012]{8}$/.test(s.rhythm) ? s.rhythm : '',
      tune:typeof s.tune==='string' && /^[a-z]{2,16}$/.test(s.tune) ? s.tune : '',
      last:valid(s.last), pending:valid(s.pending), practiced:date(s.practiced),
      performed:date(s.performed),times:count(s.times),
      lastShow:Number.isSafeInteger(s.lastShow)?s.lastShow:0, visit:date(s.visit),
      letter:valid(s.letter),letterDay:date(s.letterDay),
      recalled:date(old.recalled), readAt:date(s.readAt)};
  }
  function restore(data) {
    const gen=data.generation?.generation||1;
    const raw=Array.isArray(data.talentBooks)?data.talentBooks:[];
    data.talentBooks=(data.profiles||[]).map(p=>normalize(raw.find(x=>x?.id===p.id),p.id,gen));
    data.autoTalents=data.autoTalents!==false;
  }
  function current(data) {
    const get=()=>data.talentBooks?.find(b=>b.id===data.activeProfileId);
    if(!get() || get().generation!==(data.generation?.generation||1)) restore(data);
    const book=get();
    if(book && data.generation?.lifeStage==='adult' && bases.includes(data.generation.adultType)) {
      const lead=favorite(book);
      const key=data.generation.adultType+(lead?'-'+lead:'');
      if(!book.forms.includes(key))book.forms.push(key);
    }
    return book;
  }
  function visit(book,day) {
    if(!book || book.visit===day) return;
    if(book.practiced && book.practiced<day) {
      book.letter=favorite(book)||book.last;
      book.letterDay=day;
    }
    book.visit=day;
  }
  function train(book,k,day,detail) {
    if(!valid(k)||k==='duet')return '';
    book.last=k; book.practiced=day;
    if(k==='echo' && typeof detail==='string' && /^[012]{8}$/.test(detail))book.rhythm=detail;
    if(k==='hum' && typeof detail==='string' && /^[a-z]{2,16}$/.test(detail))book.tune=detail;
    book.counts[k]=Math.min(9999,book.counts[k]+1);
    let learned=book.counts[k]===skills[k][2] ? k : '';
    if(learned && !book.found.includes(learned))book.found.push(learned);
    if(ready(book,'echo') && ready(book,'piano') && !ready(book,'duet')){
      book.counts.duet=1; learned='duet';
      if(!book.found.includes('duet'))book.found.push('duet');
    }
    if(learned) book.pending=learned;
    return learned;
  }
  function plan(book,day,allowed) {
    if(book.performed===day && book.times>=3)return null;
    const away=book.letterDay===day && book.readAt!==day;
    const pending=ready(book,book.pending) && allowed(book.pending);
    const k=pending?book.pending:away && ready(book,book.letter) && allowed(book.letter)?book.letter:favorite(book,allowed);
    if(!k)return null;
    return {k,away:!!away,pending};
  }
  function mark(book,day,plan) {
    book.times=(book.performed===day?book.times:0)+1;
    book.performed=day;book.readAt=day;
    if(plan.pending)book.pending='';
  }
  // 正規化した8区間の音量だけ。音声波形・声質・言葉は復元できない。
  function rhythm(samples) {
    if(!samples?.length)return '';
    const bins=Array(8).fill(0);
    for(let i=0;i<samples.length;i+=4)bins[Math.floor(i*8/samples.length)]+=samples[i]*samples[i];
    const peak=Math.max(...bins);
    return peak>0 ? bins.map(v=>v<peak*.06?'0':v<peak*.48?'1':'2').join('') : '';
  }
  return {skills,keys,bases,ready,favorite,restore,current,visit,train,plan,mark,rhythm};
});
