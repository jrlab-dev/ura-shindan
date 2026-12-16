/* 「とくいずかん」と紹介カード。カードへ渡すものは既定の種類と数値だけ。 */
(function(){
  'use strict';
  const {keys,skills,bases,favorite,ready}=window.PetTalents;
  const $=id=>document.getElementById(id);
  const labels={amaenbo:'あまえんぼ',oshaberi:'おしゃべり',genki:'げんき'};
  const shades={echo:'#854699',piano:'#4057a3',hum:'#13766a',bounce:'#a04d1b',cuddle:'#ac375f',pose:'#9c406e',duet:'#724497'};
  function draw(canvas,base,key,blue,stage) {
    const c=canvas.getContext('2d');
    const small=canvas.width<300;
    c.setTransform(canvas.width/600,0,0,canvas.width/600,0,0);
    const color=shades[key]||'#694d93';
    function oval(x,y,a,b,fill,r=0){
      c.beginPath(); c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fillStyle=fill;c.fill();
    }
    function line(x,y,x1,y1,x2,y2,w,col){
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x1,y1,x2,y2);
      c.lineWidth=w;c.strokeStyle=col;c.lineCap='round';c.stroke();
    }
    function text(line,y,size,ink,x=300) {
      c.font='bold '+size+'px "Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif';
      c.fillStyle=ink;c.textAlign='center';c.textBaseline='middle';c.fillText(line,x,y,540);
    }
    const g=c.createLinearGradient(0,0,580,520);g.addColorStop(0,'#fff5ce');g.addColorStop(1,'#eddfff');
    c.fillStyle=g;c.fillRect(0,0,600,600);
    if(!small){
      text('ぽこ ・ ふわ',48,25,color);
      text('✦',170,48,'#eaa238',118);text('✦',255,36,'#9970cb',476);
      text('✦',121,26,'#fff',452);text('✦',302,22,'#fff',95);
    }
    c.save();
    if(small){c.translate(-198,-80);c.scale(1.66,1.66);}
    const ink='#422d51',body=blue?'#9ed9f5':'#f6a0bd',paw=blue?'#7ab9df':'#e880a2';
    const tall=base==='oshaberi'?20:0;
    oval(300,352,143,15,'#5b37701b');
    for(const s of [-1,1]){
      if(base==='genki'){
        c.beginPath();c.moveTo(300+s*42,150);c.lineTo(300+s*109,86);c.lineTo(300+s*110,207);c.fillStyle=paw;c.fill();
      }else if(base==='amaenbo')oval(300+s*107,183,40,67,paw,s*-.7);
      else{oval(300+s*74,143-tall,32,base==='oshaberi'?49:32,paw,s*.35);oval(300+s*74,143-tall,17,22,'#ffffff66',s*.35);}
    }
    oval(300,234-tall/2,125,119+tall/2,body);
    oval(300,300,68,46,'#ffffff50');
    for(const s of [-1,1]){
      oval(300+s*49,213-tall,14,21,ink);oval(296+s*49,205-tall,5,6,'white');
      oval(300+s*79,245-tall,20,10,'#ea749588');oval(300+s*75,333,32,21,paw);
      line(300,244-tall,300+s*10,259-tall,300+s*17,243-tall,5,ink);
    }
    if(key){oval(300,301,small?55:33,small?55:33,'#fff');text(skills[key][0],303,small?80:48,color);}
    c.restore();
    if(!small){
      text(skills[key]?.[1]||'れんしゅうちゅう',407,44,color);
      text(labels[base]||({baby:'あかちゃん',child:'こども',big:'おおきい こ'}[stage]||'せいちょうちゅう'),467,25,ink);
      text('ちいさなともだち　✦　とくいカード',552,22,'#695777');
    }
  }
  // 音声波形を使わず、覚えた強弱を2回、少し違う高さのペット声で返す。
  function notes(k,book) {
    const out=[];
    if(k==='echo'||k==='duet'){
      const beats=book.rhythm||'20120020';
      for(let i=0;i<2;i++)Array.from(beats,Number).forEach((v,j)=>{
        if(v)out.push([i*1.04+j*.115, (i&&k==='duet'?[60,62,64,67][j%4]:66+v*4+i*3),.102,v===1?.045:.106]);
      });
    }else if(k==='hum'){
      const data=window.LittleCompanionMusicScoreData.scores;
      const melody=(Object.prototype.hasOwnProperty.call(data,book.tune)?data[book.tune]:data.twinkle).notes.slice(0,7);
      const speed=1.7/Math.max(.1,melody[melody.length-1].start-melody[0].start);
      melody.forEach(n=>out.push([(n.start-melody[0].start)*speed,n.midi,Math.min(.31,n.duration*speed),.085]));
    }else{
      const seq={piano:[60,62,64,62,60],cuddle:[68,65,68,65],pose:[72,79,84],bounce:[60,67,72,79,84]}[k];
      seq.forEach((m,i)=>out.push([i*.21,m,.19,.105]));
    }
    return out;
  }
  function play(k,book,context,track){
    const start=context.currentTime+.035;
    for(const [offset,midi,length,volume] of notes(k,book)){
      const node=context.createOscillator(),gain=context.createGain();
      const at=start+offset,hz=440*2**((midi-69)/12);
      node.type=k==='hum'?'sine':'triangle';
      node.frequency.setValueAtTime(hz,at);
      if(k==='echo'||k==='cuddle')node.frequency.exponentialRampToValueAtTime(hz*1.24,at+length*.7);
      gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(volume,at+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,at+Math.max(.045,length));
      node.connect(gain);gain.connect(context.destination);track.push(node);
      node.start(at);node.stop(at+Math.max(.05,length)+.01);
    }
  }
  function render(book,gen,blue,allowed,replay) {
    const collection=$('talent-list'), forms=$('talent-forms');
    const lead=favorite(book),base=gen.lifeStage==='adult'?gen.adultType:'';
    $('talent-progress').textContent='みつけた わざ　'+book.found.length+' / '+keys.length;
    $('talent-generation').textContent=(gen.generation||1)+'だいめ ・ '+(skills[lead]?.[1]||'なにが とくいに なるかな？');
    collection.replaceChildren();forms.replaceChildren();
    for(const k of keys){
      const [icon,title,goal,hint]=skills[k],unlocked=ready(book,k),seen=book.found.includes(k);
      const button=document.createElement('button');
      button.type='button';button.dataset.skill=k;button.disabled=!unlocked||!allowed(k);
      const emblem=document.createElement('i'), info=document.createElement('span'), caption=document.createElement('small');
      emblem.textContent=k==='duet'&&!seen?'？':icon;
      emblem.style.color=shades[k];
      info.textContent=k==='duet'&&!seen?'ひみつの わざ':title;
      caption.textContent=!allowed(k)?'せっていで おやすみ中':unlocked?'▶ もういちど みる':
        (seen?'前の代で発見 ・ ':'')+hint+(k==='duet'?'':'　'+book.counts[k]+' / '+goal);
      info.append(caption);button.append(emblem,info);
      button.addEventListener('click',()=>replay(k));collection.append(button);
    }
    $('talent-form-count').textContent='おとなの すがた　'+book.forms.length+' / '+bases.length*keys.length;
    for(const path of book.forms){
      const [type,skill]=path.split('-');
      const fig=document.createElement('figure'),pic=document.createElement('canvas'),cap=document.createElement('figcaption');
      pic.width=pic.height=180;draw(pic,type,skill,blue,'adult');
      cap.textContent=labels[type]+(skill?'・'+skills[skill][1]:'');fig.append(pic,cap);forms.append(fig);
    }
    $('talent-clue').textContent=book.forms.length?'いちばん れんしゅうした わざで かざりが かわるよ':'おとなに なると、ここに すがたが のこるよ';
    draw($('talent-card'),base,lead,blue,gen.lifeStage);
    $('talent-card').setAttribute('aria-label',($('talent-generation').textContent)+' '+(labels[base]||''));
  }
  window.PetTalentShow={render,play,notes};
})();
