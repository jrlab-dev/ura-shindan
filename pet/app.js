(() => {
  'use strict';

  const TRANSFER_PENDING = 'little-companion-transfer-pending';
  try { if (localStorage.getItem(TRANSFER_PENDING)) { window.location.replace('./transfer.html'); return; } } catch (_) {}
  window.addEventListener('storage', event => { if (event.key === TRANSFER_PENDING && event.newValue) window.location.replace('./transfer.html'); });
  window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
  const oldAddress = document.getElementById('old-address');
  if (oldAddress) oldAddress.hidden = window.location.hostname !== 'ura.jr-genius.jp';

  const STORAGE_KEY = 'little-companion-v1';
  const Brain = window.LittleCompanionBrain;
  const Life = window.LittleCompanionLife;
  const Story = window.LittleCompanionStory;
  const Week = window.LittleCompanionWeek;
  const VoiceMemory = window.LittleCompanionVoiceMemory;
  const CompanionScenes = window.LittleCompanionScenes;
  const CompanionDirector = window.LittleCompanionDirector;
  const ActivityLock = window.LittleCompanionActivityLock;
  const TwoPetScenes = window.LittleCompanionTwoPetScenes;
  const TwoPetDirector = window.LittleCompanionTwoPetDirector;
  const SpeechArbiter = window.LittleCompanionSpeechArbiter;
  const Trouble = window.LittleCompanionTrouble;
  const Ritual = window.LittleCompanionRitual;
  const Teeth = window.LittleCompanionTeeth;
  const Sulk = window.LittleCompanionSulk;
  const Growth = window.LittleCompanionGrowth;
  const Generation = window.LittleCompanionGeneration;

  const LIFE_STAGE_LABELS = { baby:'あかちゃん', child:'こども', big:'おおきいこども', adult:'おとな' };
  const Relay = window.LittleCompanionEchoRelay;

  const PhotoFrame = window.LittleCompanionPhotoFrame;
  const PHOTO_MAX = PhotoFrame && PhotoFrame.MAX_PHOTOS || 6;
  const PHOTO_LIMIT_HINT = PhotoFrame && PhotoFrame.LIMIT_HINT || 'はがしてから、もう1まい とれるよ';
  const PHOTO_CAMERA_HINT = PhotoFrame && PhotoFrame.CAMERA_HINT || 'カメラは使えないよ';


  const RadioBox = window.LittleCompanionRadioRecorder;
  const RADIO_MIC_HINT = RadioBox && RadioBox.MIC_HINT || 'マイクが つかえないみたい';

  const MusicBox = window.LittleCompanionMusicPlayer;
  const MusicLearning = window.LittleCompanionMusicLearning;
  const MusicRhythm = window.LittleCompanionMusicRhythm;
  const MusicBus = window.LittleCompanionMusicAudioBus;
  const MusicRecording = window.LittleCompanionMusicRecording;
  const MusicVideo = window.LittleCompanionMusicVideo;


  const MIC_PERMISSION_PROMPT_MS = VoiceMemory && VoiceMemory.MIC_PERMISSION_PROMPT_TIMEOUT_MS || 60000;
  const MIC_PERMISSION_GRANTED_MS = VoiceMemory && VoiceMemory.MIC_PERMISSION_TIMEOUT_MS || 15000;
  const micPermissionTimeout = gate => gate === 'granted' ? MIC_PERMISSION_GRANTED_MS : MIC_PERMISSION_PROMPT_MS;
  /* 儀式エンジンがあるときだけ、舞台判定（主役・起きている子・全員ねんね）に「寝かしつけで早く眠った子」を反映する */
  if (Ritual && Life && typeof Life.getStageState === 'function') {
    const rawGetStageState = Life.getStageState.bind(Life);
    Life.getStageState = function (data, profileId, value) {
      const stage = rawGetStageState(data, profileId, value);
      const at = value instanceof Date ? value : new Date(value || Date.now());
      const candidates = [...new Set([...(stage.awakePetIds || []), ...(Ritual.isEarlyAwake(data, 'pet-2', at) ? ['pet-2'] : [])])];
      const awakePetIds = candidates.filter(id => !petAsleep(id, at));
      if (awakePetIds.length === (stage.awakePetIds || []).length) return stage;
      return { activePetId: awakePetIds.includes(stage.activePetId) ? stage.activePetId : awakePetIds[0] || stage.activePetId, awakePetIds, allAsleep: awakePetIds.length === 0, pairAvailable: stage.pairAvailable || awakePetIds.includes('pet-2') };
    };
  }
  const PetPresentations = window.LittleCompanionPetPresentations;
  const PetSpeech = window.LittleCompanionPetSpeech;
  const PET_PRESENTATIONS = PetPresentations && PetPresentations.PET_PRESENTATIONS || {};
  const DEFAULTS = Life.createDefaultState(new Date());
  const $ = id => document.getElementById(id);
  const pet = $('pet');
  const state = { data: null, recognition: null, recognizing: false, recognitionHadResult:false, cameraStream: null, replyTimer: null, spontaneousTimer: null, monologueTimer: null, initialPromptTimer: null, directorTimer: null, director: null, storyRecallTimer: null, weekTimer:null, storyDraft:null, seedGlowId:'', voice:null, voiceCount:0, voiceTarget:null, tuningBlob:null, tuningToken:0, echoBlob:null, echoToken:0, echoRecording:false, echoSession:null, echoInviteTimer:null, echoEndTimer:null, echoIdleTimer:null, echoResumeTimer:null, echoNoInviteUntil:0, manualInterruptToken:0, companionSession:null, companionTimer:null, companionToken:0, twoPetSession:null, twoPetProfileId:'', twoPetInviteTimer:null, twoPetSceneTimer:null, twoPetStepTimers:[], twoPetToken:0, activityLock:ActivityLock && ActivityLock.ActivityLock ? new ActivityLock.ActivityLock() : null, speechArbiter:SpeechArbiter && SpeechArbiter.SpeechArbiter ? new SpeechArbiter.SpeechArbiter() : null, lastSpontaneousAt: 0, spontaneousDate:'', spontaneousSeen:[], lastInteractionAt: Date.now(), game: null, audioContext: null, audioNodes: [], audioTimer: null, speechWatchdog: null, lookDirectionTimer: null, yawnTimers:{'pet-1':null,'pet-2':null}, rollTimers:{'pet-1':null,'pet-2':null}, puniWanderTimer: null, troubleTimer: null, troubleToken: 0, troubleNextAt: 0, troubleRemindTimer: null, troubleRemindToken: 0, troubleHiccupTaps: 0, ritualYawnTimer: null, ritualMealBusy: false, ritualMealToken: 0, teethSession: null, teethNudgeAt: 0, teethBedtimeKey: '', sulkHalfTimer: null, sulkResumeTimer: null, sulkResumeAt: 0, sulkPlayingSeen: false, echoRelayStop:false, photoEngine:null, photoList:[], photoCapture:null, photoViewId:'', newbornIndex:0, radioEngine:null, radioClip:null, radioRecording:false, radioCountdownTimer:null, radioPlaying:false, radioPlayToken:0, musicAudioBus:null, musicRecorder:null, musicVideo:null, musicPlayer:null, musicLearning:null, musicRhythm:null, musicMuteHintTimer:null };
  const session = { lastIntent:'', lastTopic:'', userMood:'okay', turnCount:0 };
  const speechAvailable = 'speechSynthesis' in window;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let speechVoices = [];
  const clean = value => String(value || '').replace(/[<>]/g, '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 50);
  const clamp = value => Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  const safeForStorage = value => /(?:\d{2,4}[-\s]?\d{2,4}[-\s]?\d{3,4}|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:東京都|北海道|(?:大阪|京都)府|.{2,3}県).{1,20}(?:市|区|町|村)|住所|電話番号|電話|学校名|学校)/i.test(value);
  const nameForStorage = (value, fallback) => { const normalized = clean(value).slice(0, 12); return safeForStorage(normalized) || (Brain && Brain.detectSafety && Brain.detectSafety(normalized)) ? { value: fallback, personal: true } : { value: normalized || fallback, personal: false }; };

  function readData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return null;
      const data = JSON.parse(raw);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid-record');
      return Life.migrateState(data, new Date());
    } catch (_) { state.storageUnreadable = true; return null; }
  }
  function save() {
    // 「はじめる」を押す前は初期表示のための仮データ。引き継ぎ元として扱わない。
    if (state.setupPending || !state.data) return false;
    try {
      if (localStorage.getItem(TRANSFER_PENDING)) return false;
      if (state.storageUnreadable && localStorage.getItem(STORAGE_KEY) !== null) {
        document.querySelectorAll('.save-alert span').forEach(node => node.textContent =
          '前の記録があるため保存を止めました。この画面を読み直して記録を確認してください。');
        state.unsaved = true;
        document.querySelectorAll('.save-alert').forEach(node => node.hidden = false);
        return false;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
      state.storageUnreadable = false;
      if (state.unsaved) {
        state.unsaved = false;
        document.querySelectorAll('.save-alert button').forEach(node => node.textContent = 'もう一度保存');
        document.querySelectorAll('.save-alert').forEach(node => node.hidden = true);
        showToast('保存できたよ');
      }
      return true;
    } catch (_) {
      state.unsaved = true;
      document.querySelectorAll('.save-alert').forEach(node => node.hidden = false);
      return false;
    }
  }

  function nameFirstPet(value) {
    state.data.petName = value;
    petInfo('pet-1').name = value;
    if (state.data.generation) state.data.generation.petName = value;
  }

  async function switchFamily(id) {
    if (state.switchingFamily || id === activeProfileId()) { updateScreen(); return; }
    state.switchingFamily = true; endPerformance(); talentTurnUntil=0; lastTalentAt=0;
    document.querySelectorAll('[data-memory-move]').forEach(node=>delete node.dataset.memoryMove);
    // cancelEcho の再描画で選択欄が初期化される前に、引数にIDを確保する。
    try {
      state.manualInterruptToken += 1;
      cancelTwoPetMoment('profile-change');
      cancelCompanionMoment();
      cancelEcho();
      stopRecognition();
      hideQuestion();
      clearTimeout(state.growthTimer);
      clearTimeout(state.storyRecallTimer);
      state.replyUntil = 0;
      state.storyDraft = state.voiceTarget = null;
      $('message-input').value = '';
      $('recognized-text').hidden = true;
      $('recognized-text').textContent = '';
      toggleTextEntry(false);
      $('input-hint').textContent = '「おはなし」を押して話しかけてね';
      Object.assign(session,{lastIntent:'',lastTopic:'',userMood:'okay',turnCount:0});
      if (!Life.selectProfile(state.data, id)) return;
      Story.restore(state.data);
      state.data.weekProgress.lastCallbackAt = '';
      ensureTwoPetSession();
      const saved = save();
      updateScreen();
      const profile = state.data.profiles.find(p => p.id === id);
      const callName = profile.childName || (id === 'p-default' ? '' : profile.name);
      if (saved && !stageAsleep()) bubble((callName ? callName + '、' : '') + 'おかえり！');
      if (state.voice) await state.voice.invalidate();
      await refreshVoiceCount();
      noteInteraction();
      scheduleStoryRecall();
      scheduleYesterday();
    } finally { state.switchingFamily = false; }
  }

  function conversationBusy() {
    return $('talent-dialog').open || Date.now() < (state.replyUntil || 0) || Boolean($('message-input')?.value.trim());
  }
  function revealReply() {
    if ($('text-entry').hidden) return;
    if (document.activeElement === $('message-input')) $('message-input').blur();
    requestAnimationFrame(() => {
      const reply = $('bubble');
      if (!reply.hidden && reply.getBoundingClientRect().top < 0) reply.scrollIntoView({block:'start'});
    });
  }
  function holdConversation() {
    state.replyUntil = Date.now() + 4200;
    cancelCompanionMoment();
    clearPetBubbles();
  }
  function announceGrowth(result) {
    if (!conversationBusy()) { showGenerationEvent(result); return; }
    if (!result.advanced && !result.bornChild && !result.departed && !result.newGeneration &&
        !result.soonAdult && !result.wantsChild && !result.parentsVisiting) return;
    const owner = activeProfileId();
    clearTimeout(state.growthTimer);
    function later() {
      if (owner !== activeProfileId() || Life.isSafetyPaused(state.data) || stageAsleep()) return;
      if (conversationBusy() || state.echoSession || state.game || state.recognizing || state.teethSession ||
          document.hidden || document.querySelector('dialog[open]') || !$('question-candidates').hidden ||
          (speechAvailable && window.speechSynthesis.speaking) || companionActive() || twoPetActive() ||
          ['ask-word','correct-word','recall-use'].includes(state.data.bondStory?.beat)) {
        state.growthTimer = setTimeout(later, 1000);
        return;
      }
      showGenerationEvent(result);
      save();
    }
    state.growthTimer = setTimeout(later, 4400);
  }

  // 得意技は家族別。自動の会話より先に、練習した技を見せる時間をとる。
  const talents = window.PetTalents;
  const talentShow = window.PetTalentShow;
  let talentTurnUntil = 0, performanceEnd, performingPet, playingTalent = false, talentIdleSince = Date.now(), lastTalentAt = 0;
  function talentAllowed(key) {
    if (key === 'echo' || key === 'duet') return state.data.echoModeEnabled === true;
    if (key === 'pose') return state.data.photoFrameEnabled === true;
    return true;
  }
  function refreshTalents() {
    if (!talents || !talentShow || !state.data) return;
    const book = talents.current(state.data);
    if (!book) return;
    const day=Life.today(new Date());
    if (!state.setupPending && book.visit!==day) {
      talents.visit(book,day);
      // おかえり、思い出したことば、得意技の順。自動の質問だけ少し後へ回す。
      if (state.data.autoTalents!==false && talents.plan(book,day,talentAllowed)) talentTurnUntil=Date.now()+19000;
    }
    $('talent-auto').checked = state.data.autoTalents !== false;
    const button = $('talent-open');
    button.hidden = false;
    button.dataset.new = String(!!((book.pending && talentAllowed(book.pending)) || (book.letterDay===book.visit && book.readAt!==book.visit && talentAllowed(book.letter))));
    const lead = talents.favorite(book);
    for (const id of ['pet-1','pet-2']) {
      const body = petNode(id).querySelector('.pet-body');
      let badge = body.querySelector('.talent-badge');
      if (!lead || state.data.generation?.lifeStage !== 'adult') { badge?.remove(); continue; }
      if (!badge) {
        badge = document.createElement('i'); badge.className='talent-badge';
        badge.setAttribute('aria-hidden','true');body.append(badge);
      }
      badge.dataset.badge=lead;badge.textContent=talents.skills[lead][0];
    }
  }
  function practice(key,detail) {
    if (!talents || !talentShow || !state.data || state.setupPending || Life.isSafetyPaused(state.data) || !talentAllowed(key)) return;
    const book = talents.current(state.data);
    const learned = talents.train(book,key,Life.today(new Date()),detail);
    talentIdleSince = Date.now();
    if (learned && state.data.autoTalents!==false) talentTurnUntil=Date.now()+9000;
    refreshTalents(); save();
    if (learned && !state.echoSession) showToast(talents.skills[learned][1]+' に なったよ！');
  }
  function endPerformance() {
    if (!performingPet) return;
    if(performingPet.dataset.state==='happy') setPetState(performingPet.id==='pet'?'pet-1':'pet-2','normal');
    performingPet=null;
    clearTimeout(performanceEnd);
    document.querySelectorAll('[data-trick]').forEach(node=>delete node.dataset.trick);
    document.querySelectorAll('.trick-prop').forEach(node=>node.remove());
    if (playingTalent && state.audioNodes===playingTalent) stopPetAudio();
    playingTalent=false;
  }
  function performTalent(k,book,away=false) {
    const id=activePetId(), pet=petNode(id);
    if (!pet || petSleepingNow(id) || stageAsleep() || document.hidden || !talentAllowed(k) ||
        Life.isSafetyPaused(state.data) || state.echoSession || state.recognizing || state.game || state.teethSession) return false;
    endPerformance();
    performingPet=pet;
    const body=pet.querySelector('.pet-body');
    const prop=document.createElement('span');
    prop.dataset.act=k;prop.className='trick-prop';prop.setAttribute('aria-hidden','true');
    if (k==='echo' || k==='duet') {
      for (const v of book.rhythm||'20120020') {
        const beat=document.createElement('i');beat.dataset.level=v;beat.style.setProperty('--delay',(prop.children.length*115+35)+'ms');prop.append(beat);
      }
    } else if(k==='piano') {
      for(const note of ['ド','レ','ミ','レ','ド']){
        const key=document.createElement('b');key.textContent=note;
        key.style.setProperty('--delay',(prop.children.length*210+35)+'ms');prop.append(key);
      }
    } else prop.textContent=({hum:'♪ ♫ ♩',cuddle:'♡ ♥ ♡',pose:'✧ ✿ ✧',bounce:'★'})[k];
    document.querySelector('.pet-stage').append(prop);body.dataset.trick=k;
    const caption=talents.skills[k][away?5:4];
    bubble(caption);
    setPetState(id,'happy');
    state.replyUntil=Date.now()+3100;
    if (state.data.soundMode!=='text' && !Life.isQuietTime(new Date())) {
      const ctx=unlockAudio();
      if (ctx) {
        stopPetAudio();
        playingTalent=state.audioNodes;
        try { talentShow.play(k,book,ctx,playingTalent); } catch (_) { stopPetAudio(); }
      }
    }
    performanceEnd=setTimeout(()=>{
      endPerformance();
      if ($('bubble').textContent===caption && !document.hidden && !stageAsleep()) {
        bubble('ずかんで もういちど みられるよ');
      }
    },2800);
    return true;
  }
  function talentBusy() {
    return conversationBusy() || state.switchingFamily || state.echoSession || state.recognizing ||
      state.game || state.teethSession || state.director || state.ritualMealBusy || state.cameraStream ||
      state.voice?.pendingRecording || state.voice?.permissionInFlight || state.voice?.recording ||
      state.tuningBlob || state.audioNodes.length || (speechAvailable && window.speechSynthesis.speaking) ||
      state.activityLock?.snapshot().owner || musicLearningActive() || musicPlayingId() || radioBusy() ||
      companionActive() || twoPetActive() || sulkingNow() || state.data.trouble?.active ||
      document.querySelector('dialog[open],.pet[data-ritual="drowsy"],.pet-stage[data-tuck]') ||
      !$('question-candidates').hidden || !$('text-entry').hidden ||
      ['ask-word','confirm-word','classify','correct-word','stumble','recall-use'].includes(state.data.bondStory?.beat);
  }
  function tryTalent() {
    if (!state.data || state.setupPending || state.data.autoTalents===false || document.hidden ||
        stageAsleep() || Life.isQuietTime(new Date()) || Life.isSafetyPaused(state.data)) return;
    const book=talents.current(state.data), day=Life.today(new Date());
    if (!book) return;
    if (book.visit!==day) {refreshTalents();save();}
    if (!book.found.length) return;
    const plan=talents.plan(book,day,talentAllowed);
    if (!plan) return;
    const now=Date.now();
    if (talentBusy()) { talentIdleSince=now; return; }
    if (now-talentIdleSince < (plan.pending?5000:plan.away?8000:45000)) return;
    const elapsed=now-Math.max(lastTalentAt,book.lastShow||0);
    if (!plan.pending && !plan.away && elapsed>=0 && elapsed<180000) return;
    if (performTalent(plan.k,book,plan.away)) {
      book.lastShow=lastTalentAt=now;
      talents.mark(book,day,plan);refreshTalents();save();
    }
  }
  function bindTalentBook() {
    if (!talents || !talentShow) return;
    const dialog=$('talent-dialog');
    $('talent-open').addEventListener('click',()=>{
      if (state.echoSession || state.game || state.recognizing || stageAsleep() || Life.isSafetyPaused(state.data)) return;
      cancelTwoPetMoment('modal');cancelCompanionMoment();musicStop();stopPetAudio();
      const owner=activeProfileId(), book=talents.current(state.data);
      if(book.letterDay===book.visit && book.letter && talentAllowed(book.letter)) {
        $('talent-letter').textContent='おるすばん中の おはなし　'+talents.skills[book.letter][5];
        $('talent-letter').hidden=false;book.readAt=book.visit;
      } else $('talent-letter').hidden=true;
      refreshTalents();save();
      talentShow.render(book,state.data.generation,activePetId()==='pet-2',talentAllowed,k=>{
        if (owner!==activeProfileId() || !talents.ready(book,k)) return;
        dialog.close();
        if (performTalent(k,book) && k===book.pending) {book.pending='';refreshTalents();save();}
      });
      dialog.showModal();dialog.scrollTop=0;
    });
    $('talent-save').addEventListener('click',()=>{
      const link=document.createElement('a');
      link.download='poko-fuwa.png';link.href=$('talent-card').toDataURL('image/png');link.click();
    });
    $('talent-auto').addEventListener('change',event=>{
      state.data.autoTalents=event.target.checked;save();
    });
    $('music-rhythm-root').addEventListener('talent-practice',()=>practice('piano'));
    const interrupt=()=>{talentIdleSince=Date.now();endPerformance();};
    document.addEventListener('pointerdown',interrupt,true);
    document.addEventListener('keydown',interrupt,true);
    document.addEventListener('visibilitychange',interrupt);
    window.addEventListener('pagehide',interrupt);
    window.setInterval(tryTalent,1250);
  }

  function wordTrick(category) {
    const move = category === 'animal' ? 'hop' : category === 'food' ? 'chew' : 'sway';
    document.querySelectorAll('.pet-slot:not([hidden]):not([data-asleep]) .pet-body').forEach(body => {
      body.dataset.memoryMove = move;
      clearTimeout(body.memoryEnd);
      body.memoryEnd = setTimeout(() => { delete body.dataset.memoryMove; }, 2400);
    });
    return {hop:'ぴょん！',chew:'もぐもぐ',sway:'ゆらゆら'}[move];
  }
  // 前回教えてもらった言葉を、日が空いても一度だけ思い出す。
  function scheduleYesterday() {
    clearTimeout(state.yesterdayTimer);
    if (state.setupPending || stageAsleep()) return;
    const owner = activeProfileId();
    state.rememberDay = Life.today(new Date());
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const word = state.data.learnedWords?.slice().reverse().find(item =>
      item.profileId === owner && item.taughtAt && Life.today(item.taughtAt) < state.rememberDay);
    if (!word) return;
    const date=Life.today(word.taughtAt);
    const mark = 'yesterday:' + owner + ':' + date;
    if (date <= (talents?.current(state.data)?.recalled||'') || state.data.daily.seenReplyIds.includes(mark)) return;
    function remember() {
      if (state.rememberDay !== Life.today(new Date()) || owner !== activeProfileId() || stageAsleep() || !state.data.learnedWords.includes(word) ||
          Life.isSafetyPaused(state.data) || state.data.daily.seenReplyIds.includes(mark)) return;
      if (conversationBusy() || document.hidden || state.recognizing || state.echoSession || state.game ||
          state.teethSession || state.director || twoPetActive() || companionActive() || sulkingNow() ||
          document.querySelector('dialog[open]') || !$('question-candidates').hidden ||
          ['ask-word','correct-word','recall-use'].includes(state.data.bondStory?.beat)) {
        state.yesterdayTimer = setTimeout(remember, 4000);
        return;
      }
      state.data.daily.seenReplyIds.push(mark);
      state.data.daily.seenReplyIds = state.data.daily.seenReplyIds.slice(-50);
      if (talents) talents.current(state.data).recalled=date;
      const sound=wordTrick(word.category);
      bubble((date===Life.today(yesterday)?'きのうの「':'おぼえてるよ「')+word.word+'」！ '+sound);
      state.replyUntil=Date.now()+3000;
      save();
    }
    state.yesterdayTimer = setTimeout(remember, 3200);
  }

  function renderNight(asleep) {
    /* あかちゃんも、おやが みんな ねたら いっしょに ねる */
    const nursery = $('nursery');
    if (nursery) nursery.dataset.asleep = String(Boolean(asleep));
    const panel = $('night-play');
    if (!panel) return;
    const changed = panel.hidden === asleep;
    panel.hidden = !asleep;
    $('main-controls').hidden = asleep || Boolean(state.echoSession);
    $('keyboard-toggle').hidden = asleep;
    $('input-hint').hidden = asleep;
    if (!asleep) {
      if (changed) resetStars();
      if (changed || state.rememberDay !== Life.today(new Date())) scheduleYesterday();
      return;
    }
    if (!$('text-entry').hidden) toggleTextEntry(false);
    const wake = Math.min(...Object.values(Life.PET_SLEEP_HOURS).map(value => value.wake));
    $('wake-time').textContent = 'おはようは あさ ' + Math.floor(wake/60) + 'じ' + (wake%60 ? wake%60 + 'ふん' : '') + 'だよ';
    $('puni-bed').hidden = Boolean(state.data.puniAsleep || $('puni').dataset.puniYawn);
  }
  function resetStars() {
    $('sky-stars').querySelectorAll('button').forEach(node => {
      node.textContent = '☆';
      node.setAttribute('aria-pressed', 'false');
    });
    $('stars-again').hidden = true;
    $('star-message').textContent = 'おほしさまを ひからせよう';
  }
  function bindRoomActions() {
    document.querySelectorAll('.save-alert button').forEach(button => button.addEventListener('click', () => {
      if (!save()) button.textContent = '再試行';
    }));
    window.addEventListener('beforeunload', event => {
      if (state.unsaved && !save()) { event.preventDefault(); event.returnValue = ''; }
    });
    resetStars();
    $('sky-stars').addEventListener('click', event => {
      const star = event.target.closest('button');
      if (!star || !stageAsleep()) return;
      star.setAttribute('aria-pressed','true');
      star.textContent = '★';
      const left = $('sky-stars').querySelectorAll('[aria-pressed="false"]').length;
      $('star-message').textContent = left ? 'あと ' + left + 'こ！' : 'おそらが きらきら。いいゆめを';
      $('stars-again').hidden = left !== 0;
    });
    $('stars-again').addEventListener('click', resetStars);
    $('puni-bed').addEventListener('click', () => { care('sleep'); renderNight(stageAsleep()); });
    $('mic-back').addEventListener('click', () => { micGateResult = 'cancel'; hideMicGate(); });
    function useText() {
      micGateResult = 'cancel';
      hideMicGate();
      if ($('radio-dialog').open) closeRadioPlay();
      if (state.echoSession) finishEcho('stop', true);
      if (!stageAsleep()) {
        cancelCompanionMoment();
        showTextEntry('ことばを入れて「送る」を押してね');
        $('message-input').scrollIntoView({block:'nearest'});
      }
    }
    $('mic-text').addEventListener('click', useText);
    $('mic-denied-text').addEventListener('click', useText);
  }

  function applyElapsed() {
    if (!state.data) return;
    const last = Date.parse(state.data.lastSeenAt || '');
    if (!Number.isFinite(last)) return;
    const days = Math.min(1, Math.max(0, (Date.now() - last) / 86400000));
    if (days > 0) { state.data.energy = clamp(state.data.energy - 5 * days); state.data.mood = clamp(state.data.mood - 2 * days); Life.decayAttention(state.data, Date.now() - last); }
  }
  function setSeen() { state.data.lastSeenAt = new Date().toISOString(); save(); }
  function visualPetId() { return state.echoSession && (state.echoSession.relayPetId || state.echoSession.imitatorPetId) || activePetId(); }
  function setState(next, duration = 1800) {
    if (state.echoSession && !String(next).startsWith('copy-')) return;
    clearTimeout(state.replyTimer);
    const visualPet = petNode(visualPetId()) || pet;
    visualPet.dataset.state = next;
    refreshSulkVisual();
    if (next === 'sleepy') $('status-pill').textContent = 'すやすや';
    else if (next === 'listening') $('status-pill').textContent = 'きいてるよ';
    else if (next === 'thinking') $('status-pill').textContent = 'んーっと';
    else if (next === 'talking') $('status-pill').textContent = 'おはなし中';
    else if (next === 'copy-invite') $('status-pill').textContent = 'まねっこしたい';
    else if (next === 'copy-ready') $('status-pill').textContent = 'はなしてね';
    else if (next === 'copy-calibrating') $('status-pill').textContent = 'じゅんび中';
    else if (next === 'copy-live') $('status-pill').textContent = 'きいてるよ';
    else if (next === 'copy-satisfied') $('status-pill').textContent = 'まんぞく';
    else if (next === 'copy-listening') $('status-pill').textContent = 'きいてるよ';
    else if (next === 'copy-thinking') $('status-pill').textContent = 'んーっと';
    else if (next === 'copy-speaking') $('status-pill').textContent = 'まねっこ中';
    else if (next === 'copy-happy') $('status-pill').textContent = 'できた';
    else { const sleepingNow = petAsleep(visualPetId(), new Date()); $('status-pill').textContent = sleepingNow || state.data.energy < 30 ? 'すやすや' : 'げんきだよ'; }
    if (duration && !['listening', 'talking'].includes(next)) state.replyTimer = setTimeout(() => setState(state.data.energy < 30 ? 'sleepy' : 'normal', 0), duration);
  }
  function bubbleSay(text) { bubble(text); }
  function bubble(text) { const echoSpeaker = state.echoSession && (state.echoSession.relayPetId || state.echoSession.imitatorPetId); if (echoSpeaker) { $('bubble').hidden = true; showPetBubble(echoSpeaker, text); return; } $('bubble').hidden = false; $('bubble').textContent = text; }
  function activeProfileId() { return state.data && state.data.activeProfileId || 'p-default'; }
  /* 寝ている判定：時計で寝ている＋寝かしつけで早く眠ったぶん（儀式エンジン）を合わせる。
     getStageState の呼び出しは app.js の中でこっち向きにする（pet-life.js 自体は変えない） */
  function petAsleep(petId, now = new Date()) { if (Ritual && state.data && Ritual.isEarlyAwake(state.data, petId, now)) return false; return Boolean(Life && Life.isPetSleeping && Life.isPetSleeping(petId, now)) || Boolean(Ritual && state.data && Ritual.isTuckedAsleep && Ritual.isTuckedAsleep(state.data, petId, now)); }
  function ritualAwakePetIds(now = new Date()) { return ['pet-1','pet-2'].filter(id => !petAsleep(id, now)); }
  function stageAwakePetIds(now = new Date()) { if (!state.data || !Life || !Life.getStageState) return []; return Life.getStageState(state.data, activeProfileId(), now).awakePetIds || []; }
  function activePetId() { if (Life && Life.getStageState) return Life.getStageState(state.data, activeProfileId(), new Date()).activePetId; return Life && Life.getActivePetId ? Life.getActivePetId(state.data, activeProfileId()) : 'pet-1'; } function stageAsleep() { if (!state.data || !Life || !Life.getStageState) return false; return Life.getStageState(state.data, activeProfileId(), new Date()).allAsleep === true; } function petSleepingNow(id) { return petAsleep(id); }
  function pairRelation() { return Life && Life.getPairRelation ? Life.getPairRelation(state.data, activeProfileId()) : null; }
  function petInfo(id) { return (state.data && state.data.pets || []).find(item => item.id === id) || { id, name:id === 'pet-2' ? 'ふわ' : 'ぽこ' }; }
  function petNode(id) { return id === 'pet-2' ? $('pet-2') : $('pet'); }
  function setPetState(id, next) { const node = petNode(id); const forced = petSleepingNow(id) ? 'sleepy' : (next || 'normal'); if (node) node.dataset.state = forced; refreshSulkVisual(); const value = Life && Life.getProfilePetState ? Life.getProfilePetState(state.data, activeProfileId(), id) : null; if (value) value.lastExpression = forced; }
  function clearPetBubbles() { ['pet-1','pet-2'].forEach(id => { const node = $(`${id}-bubble`); if (node) { node.hidden = true; node.textContent = ''; } }); }
  function showPetBubble(id, text) { clearPetBubbles(); if (petSleepingNow(id)) return; const node = $(`${id}-bubble`); if (node && text) { node.textContent = text; node.hidden = false; } }
  function twoPetCandidate() { const relation = pairRelation(); if (!relation || relation.phase === 'cohabiting' || relation.phase === 'visiting') return Boolean(relation && relation.phase !== 'solo'); const words = (state.data && state.data.learnedWords || []).filter(item => (item.profileId || 'p-default') === activeProfileId()); return words.length > 0 || (Number(relation.soloCareCount) >= 6 && Array.isArray(relation.soloCareKinds) && relation.soloCareKinds.length >= 2); }
  function twoPetIntroductionPending() { const relation = pairRelation(); return Boolean(relation && relation.phase !== 'cohabiting' && twoPetCandidate()); }
  function twoPetActive() { return Boolean(state.twoPetSession && state.twoPetSession.activeScene); }
  function twoPetReplacesCompanion() { const relation = pairRelation(); return twoPetActive() || Boolean(relation && (relation.phase === 'visiting' || relation.phase === 'cohabiting' || twoPetCandidate())); }
  function twoPetLearnedWord() { return (state.data && state.data.learnedWords || []).slice().reverse().find(item => (item.profileId || 'p-default') === activeProfileId())?.word || ''; }
  function twoPetToy() { const relation = pairRelation(); const toys = relation && relation.sharedToys || []; return toys.length ? toys[toys.length - 1].toyId : ''; }
  function twoPetHardBlocked() { const modal = Boolean(($('setup-dialog') && $('setup-dialog').open) || ($('parent-dialog') && $('parent-dialog').open) || !$('forget-confirm-box').hidden || !$('voice-clear-confirm-box').hidden); return !state.data || document.hidden || Life.isQuietTime(new Date()) || Life.isSafetyPaused(state.data) || musicLearningActive() || modal; }
  function twoPetBlocked() { return Date.now()<talentTurnUntil || conversationBusy() || twoPetHardBlocked() || state.game || state.recognizing || state.director || Boolean(state.echoSession) || Boolean(state.tuningBlob) || Boolean(state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording)) || Boolean(speechAvailable && window.speechSynthesis.speaking) || Boolean(state.audioNodes.length) || companionActive() || Boolean(Story && Story.isActive(state.data) && state.data.bondStory && state.data.bondStory.beat !== 'idle') || Boolean(state.activityLock && state.activityLock.isBlocked('two-pet-event')) || radioBusy(); }
  function recentTwoPetEvents(relation, now = Date.now()) { return (relation && relation.sharedEvents || []).filter(item => { const at = Date.parse(item && item.at || ''); return Number.isFinite(at) && now - at >= 0 && now - at < 15 * 60 * 1000; }); }
  function ensureTwoPetSession() {
    if (!TwoPetDirector || !TwoPetDirector.createSession || !state.data) return null;
    const profileId = activeProfileId(); const relation = pairRelation(); const recent = recentTwoPetEvents(relation);
    const rollingWindowExpired = state.twoPetSession && state.twoPetProfileId === profileId && state.twoPetSession.inviteCount >= 5 && recent.length < 5 && !state.twoPetSession.activeScene;
    if (state.twoPetSession && state.twoPetProfileId === profileId && !rollingWindowExpired) return state.twoPetSession;
    const session = TwoPetDirector.createSession({ now:Date.now(), scenes:TwoPetScenes && TwoPetScenes.SCENES });
    session.usedSceneIds = [...new Set(relation && relation.recentSceneIds || [])];
    session.inviteCount = Math.min(5, recent.length);
    const lastAt = recent.reduce((latest, item) => Math.max(latest, Date.parse(item.at) || 0), 0);
    if (lastAt) session.nextInviteAt = Math.max(session.nextInviteAt, lastAt + 90 * 1000);
    state.twoPetSession = session; state.twoPetProfileId = profileId;
    return session;
  }
  function renderTwoPets() { if (!state.data) return; const relation = pairRelation(); const pets = state.data.pets || []; const active = visualPetId(); const guestSleeping = petAsleep('pet-2', new Date()) && active !== 'pet-2'; const stageNow = Life && Life.getStageState ? Life.getStageState(state.data, activeProfileId(), new Date()) : null; const showSecond = Boolean(relation && relation.phase === 'cohabiting') || Boolean(state.twoPetGuestVisible) || active === 'pet-2' || guestSleeping || (stageNow && stageNow.pairAvailable); ['pet-1','pet-2'].forEach(id => { const info = pets.find(item => item.id === id) || petInfo(id); const value = Life && Life.getProfilePetState ? Life.getProfilePetState(state.data, activeProfileId(), id) : null; const label = $(`${id}-name`); if (label) label.textContent = info.name; const node = petNode(id); const slot = node && node.closest('.pet-slot'); const isActive = id === active; const isSleeping = petAsleep(id, new Date()); if (slot) { slot.classList.toggle('is-active-pet', isActive);  slot.dataset.depth = isSleeping ? 'far' : isActive ? 'near' : 'mid'; /* 奥の子ほど中央へ寄せる（far 22px・mid 10px・near 0px）。主役は order:-1 で必ず左＝＋、右席は−。pet-2-slot が隠れている（1体だけ）ときは寄せない */ const depthShift = isSleeping ? 44 : isActive ? 0 : 24; slot.style.setProperty('--depth-shift', !showSecond || depthShift === 0 ? '0px' : `${isActive ? '' : '-'}${depthShift}px`); if (isSleeping) slot.dataset.asleep = 'true'; else delete slot.dataset.asleep; } if (node) { const presentation=twoPetPresentation(id); node.dataset.presentation=presentation.visual||''; node.dataset.active = String(isActive); node.setAttribute('aria-label', value ? `${info.name}。気分${value.mood}、体力${value.energy}、表情${value.lastExpression}${isActive ? '、いま遊ぶ主役' : '、見守り中'}` : `${info.name}がこちらを見ている`); const isActiveInSession = state.echoSession && (state.echoSession.imitatorPetId === id || id === active); const isCopyState = String(node.dataset.state || '').indexOf('copy-') === 0; if (isSleeping) { node.dataset.state = 'sleepy'; const sleepBubble = $(`${id}-bubble`); if (sleepBubble) { sleepBubble.hidden = true; sleepBubble.textContent = ''; } } else if (!isActiveInSession && !isCopyState && node.dataset.state === 'sleepy') node.dataset.state = 'normal'; } }); $('pet-2-slot').hidden = !showSecond; const allAsleep = stageNow && stageNow.allAsleep; renderNight(Boolean(allAsleep)); const status = $('two-pet-status'); if (status) { status.hidden = !showSecond; const friendshipStage = relation && relation.friendshipStage || 'together'; const friendshipLabel = friendshipStage === 'not-met' ? 'まだ あってない' : friendshipStage === 'visiting' ? 'あそびにきた' : friendshipStage === 'familiar' ? 'なかよし' : 'ずっといっしょ'; status.textContent = allAsleep ? 'ふたりとも ねんねしているよ' : guestSleeping ? `${petInfo('pet-2').name} は うしろで ねんねしているよ` : relation && relation.phase === 'cohabiting' ? `いまは ${petInfo(active).name} が主役・${friendshipLabel}` : active === 'pet-2' ? `${petInfo(active).name} が主役だよ` : 'ふわが あそびにきたよ'; } const note = $('welcome-note'); if (note) { if (typeof state.welcomeNoteDefault !== 'string') state.welcomeNoteDefault = note.textContent; note.hidden = Boolean(stageNow && stageNow.allAsleep); note.textContent = stageNow && stageNow.allAsleep ? (stageNow.pairAvailable ? 'ふたりとも ねてるよ' : `${petInfo('pet-1').name}は ねてるよ`) : (stageNow && stageNow.pairAvailable && stageNow.activePetId === 'pet-2') ? state.welcomeNoteDefault : state.welcomeNoteDefault; } if (stageNow && stageNow.allAsleep) { const mainBubble = $('bubble'); if (mainBubble) { mainBubble.hidden = true; mainBubble.textContent = ''; } } if ( $('puni')) $('puni').dataset.front = stageAsleep() ? 'true' : 'false'; refreshSulkVisual(); } function echoTuning(petId) { const presentation = twoPetPresentation(petId); const override = state.data && state.data.echoVoiceOverrides && state.data.echoVoiceOverrides[petId]; return override || { pitchRate:Number(presentation.pitchRate) || (petId === 'pet-2' ? .55 : 2.3), speedRate:Number(presentation.speedRate) || (petId === 'pet-2' ? .85 : 1.11), doubleMix:Number(presentation.doubleMix) || 0, brightness:Number(presentation.brightness) || (petId === 'pet-2' ? 35 : 70), timingMode:'preserve' }; }
  function canSwitchActivePet() { const relation = pairRelation(); return Boolean(state.data && relation && ['visiting','cohabiting'].includes(relation.phase) && !document.hidden && !Life.isSafetyPaused(state.data) && !state.echoRecording && !state.tuningBlob && !(state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording || state.voice.playback)) && !state.audioNodes.length && !(speechAvailable && window.speechSynthesis.speaking)); }
  function switchActivePet(nextPetId, message = '') { const previous = activePetId(); if (!canSwitchActivePet() || !Life || !Life.setActivePetId || !Life.setActivePetId(state.data, nextPetId, activeProfileId())) return false; setPetState(previous, 'normal'); state.twoPetGuestVisible = pairRelation() && pairRelation().phase === 'visiting'; renderTwoPets(); const next = activePetId(); showPetBubble(next, message || `${petInfo(next).name} が こんどは主役だよ`); setPetState(next, 'listening'); window.setTimeout(() => { if (!state.echoSession) setPetState(next, 'normal'); }, 850); save(); return true; }
  function noteTwoPetCare(action) { const relation = pairRelation(); if (!relation || relation.phase !== 'solo') return; relation.soloCareCount = Math.max(0, Number(relation.soloCareCount) || 0) + 1; relation.soloCareKinds = [...new Set([...(relation.soloCareKinds || []), action])].filter(kind => ['tap','stroke','hold','play','sleep'].includes(kind)).slice(-5); if (action === 'play') relation.sharedToys = [{ toyId:'ball', petIds:['pet-1','pet-2'], firstAt:new Date().toISOString(), lastAt:new Date().toISOString(), playCount:1 }]; }
  function noteTwoPetAction(action) { const relation = pairRelation(); if (!relation) return; const session = ensureTwoPetSession(); if (session && TwoPetDirector && TwoPetDirector.noteAction && !twoPetActive()) TwoPetDirector.noteAction(session, action, { now:Date.now(), blocked:false }); scheduleTwoPetMoment(); }
  function cancelTwoPetMoment(reason = 'cancelled') { window.clearTimeout(state.twoPetInviteTimer); window.clearTimeout(state.twoPetSceneTimer); state.twoPetInviteTimer = null; state.twoPetSceneTimer = null; state.twoPetStepTimers.forEach(timer => window.clearTimeout(timer)); state.twoPetStepTimers = []; state.twoPetToken += 1; if (state.speechArbiter) state.speechArbiter.cancel(); clearPetBubbles(); ['pet-1','pet-2'].forEach(id => setPetState(id, 'normal')); if (speechAvailable) window.speechSynthesis.cancel(); stopPetAudio(); const deleting = state.activityLock && state.activityLock.snapshot().owner === 'deleting'; if (state.activityLock && !deleting) state.activityLock.cancelAll(reason); if (state.twoPetSession) state.twoPetSession.activeScene = null; state.twoPetGuestVisible = false; renderTwoPets(); }
  function twoPetPresentation(petId) { return PET_PRESENTATIONS[petId] || {}; }
  function randomInRange(range, fallback = 0) { const values=Array.isArray(range)?range:[]; const min=Number(values[0]), max=Number(values[1]); return Number.isFinite(min)&&Number.isFinite(max) ? Math.round(min + Math.random() * Math.max(0,max-min)) : fallback; }
  function playTwoPetNonverbal(petId, emotion = 'satisfied') {
    if (!state.data || state.data.soundMode === 'text') return 20;
    const sounds=TwoPetScenes&&TwoPetScenes.NONVERBAL_SOUNDS, profile=sounds&&sounds[petId]&&sounds[petId][emotion];
    if (!profile) { playPetSound('normal'); return 650; }
    const context=unlockAudio(); if(!context)return profile.durationMs;
    try {
      stopPetAudio(); const now=context.currentTime, frequencies=profile.frequencies, duration=Math.max(1,profile.durationMs), slice=duration/frequencies.length/1000;
      frequencies.forEach((frequency,index)=>{ const oscillator=context.createOscillator(), gain=context.createGain(), start=now+index*slice, stop=now+(index+1)*slice; oscillator.type=petId==='pet-1'?'triangle':'sine'; oscillator.frequency.value=frequency; gain.gain.setValueAtTime(.001,start); gain.gain.exponentialRampToValueAtTime(petId==='pet-1'?.11:.13,start+.012); gain.gain.exponentialRampToValueAtTime(.001,Math.max(start+.02,stop-.006)); oscillator.connect(gain); gain.connect(context.destination); oscillator.start(start); oscillator.stop(stop); state.audioNodes.push(oscillator); });
      state.audioTimer=window.setTimeout(stopPetAudio,duration+20); return duration;
    } catch(_){ stopPetAudio(); return profile.durationMs; }
  }
  function speakTwoPetStep(step, token) {
    if (!step || (!step.text && !step.sound) || !state.speechArbiter) return Promise.resolve(false);
    const presentation=twoPetPresentation(step.actorPetId), emotions=TwoPetScenes&&TwoPetScenes.NONVERBAL_EMOTIONS||[], emotion=emotions.includes(step.sound)?step.sound:'satisfied';
    const request={petId:step.actorPetId,text:step.text,sound:emotion,assetKey:step.assetKey||'',activityToken:token};
    const scheduleSpeech=typeof state.speechArbiter.speak==='function' ? state.speechArbiter.speak.bind(state.speechArbiter) : (item,run)=>state.speechArbiter.enqueue(item.petId,valid=>run(valid,item));
    return scheduleSpeech(request,(valid,item)=>new Promise(resolve=>{
      if(!valid()||token!==state.twoPetToken){resolve();return;}
      let finished=false, fallbackStarted=false; const done=()=>{if(finished)return;finished=true;if(valid()&&token===state.twoPetToken)setPetState(item.petId,'normal');resolve();};
      const fallback=()=>{if(fallbackStarted||!valid()||token!==state.twoPetToken){done();return;}fallbackStarted=true;const duration=playTwoPetNonverbal(item.petId,item.sound);window.setTimeout(done,duration+30);};
      if(state.data.soundMode==='text'){window.setTimeout(done,20);return;}
      if(!item.text||!speechAvailable||state.data.soundMode==='pet'){const duration=playTwoPetNonverbal(item.petId,item.sound);window.setTimeout(done,duration+30);return;}
      try {
        const timeout=window.setTimeout(()=>{window.speechSynthesis.cancel();fallback();},5000);
        if(!PetSpeech || !PetSpeech.speakPetText || !PetSpeech.speakPetText({petId:item.petId,text:item.text,synth:window.speechSynthesis,getVoice:preferredVoice,onend:()=>{window.clearTimeout(timeout);done();},onerror:()=>{window.clearTimeout(timeout);fallback();}})){window.clearTimeout(timeout);fallback();}
      } catch(_){fallback();}
    }));
  }
  function finishTwoPetScene(token, scene) { if (token !== state.twoPetToken || !state.twoPetSession || !scene) return; window.clearTimeout(state.twoPetSceneTimer); state.twoPetSceneTimer = null; const relation = pairRelation(); if (relation) { relation.recentSceneIds = [...new Set([...(relation.recentSceneIds || []), scene.id])].slice(-12); relation.lastEventAt = new Date().toISOString(); const word = scene.requiresWord ? (state.data.learnedWords || []).slice().reverse().find(item => (item.profileId || 'p-default') === activeProfileId()) : null; if (word && !(relation.sharedWords || []).some(item => item.wordId === word.id)) relation.sharedWords = [...(relation.sharedWords || []), { profileId:activeProfileId(), wordId:word.id, taughtByPetId:'pet-1', sharedWithPetId:'pet-2', sharedAt:new Date().toISOString(), lastUsedAt:new Date().toISOString() }].slice(-20); if (scene.requiresToy) { const toy = scene.toy || 'ball'; const old = (relation.sharedToys || []).find(item => item.toyId === toy); if (old) { old.lastAt = new Date().toISOString(); old.playCount = (Number(old.playCount) || 0) + 1; } else relation.sharedToys = [...(relation.sharedToys || []), {toyId:toy,petIds:['pet-1','pet-2'],firstAt:new Date().toISOString(),lastAt:new Date().toISOString(),playCount:1}].slice(-20); } relation.sharedEvents = [...(relation.sharedEvents || []), {id:`pair-${Date.now()}-${scene.id}`,sceneId:scene.id,petIds:['pet-1','pet-2'],wordId:word && word.id || '',toyId:scene.toy || '',at:new Date().toISOString()}].slice(-60); if (relation.phase === 'solo' || relation.phase === 'visiting') { relation.visitCount = Math.min(3, (Number(relation.visitCount) || 0) + 1); relation.phase = relation.visitCount >= 3 ? 'cohabiting' : 'visiting'; relation.friendshipStage = relation.visitCount >= 3 ? 'together' : relation.visitCount >= 2 ? 'familiar' : 'visiting'; if (relation.phase === 'cohabiting') relation.cohabitedAt = new Date().toISOString(); } }
    TwoPetDirector.expire(state.twoPetSession, {now:Date.now(),blocked:false}); if (state.activityLock) state.activityLock.cancelAll('two-pet-complete'); state.twoPetGuestVisible = Boolean(relation && relation.phase === 'visiting'); const nextPetId = Life && Life.advanceActivePetTurn ? Life.advanceActivePetTurn(state.data, activeProfileId()) : ''; clearPetBubbles(); ['pet-1','pet-2'].forEach(id => setPetState(id, 'normal')); if (nextPetId) switchActivePet(nextPetId); else bubble('…'); save(); updateScreen(); scheduleTwoPetMoment(); }
  function runTwoPetScene(scene, token) {
    if(!scene||token!==state.twoPetToken)return; $('bubble').textContent='…'; $('bubble').hidden=true; const startedAt=Date.now(), steps=(scene.steps||[]).slice().sort((a,b)=>Number(a.atMs)-Number(b.atMs)), spoken=steps.some(step=>step.text);
    const present=step=>{if(token!==state.twoPetToken||document.hidden)return false;const other=step.actorPetId==='pet-1'?'pet-2':'pet-1';setPetState(step.actorPetId,step.actorState||'watching');setPetState(other,step.observerState||'ear-react');if(step.text)showPetBubble(step.actorPetId,step.text);else clearPetBubbles();return true;};
    if(!spoken){
      steps.forEach(step=>{const timer=window.setTimeout(()=>{present(step);},Math.max(0,Number(step.atMs)||0));state.twoPetStepTimers.push(timer);});
      state.twoPetSceneTimer=window.setTimeout(()=>finishTwoPetScene(token,scene),Math.max(5000,Number(scene.durationMs)||7000)); return;
    }
    (async()=>{
      for(let index=0;index<steps.length;index++){
        const step=steps[index], pause=index===0?randomInRange(step.startDelayMs,0):randomInRange(step.replyGapMs,0);
        if(index>0&&pause){const other=step.actorPetId==='pet-1'?'pet-2':'pet-1';setPetState(step.actorPetId,step.actorPetId==='pet-2'?'reply-wait-slow':'reply-wait-quick');setPetState(other,'watching');}
        if(pause)await new Promise(resolve=>window.setTimeout(resolve,pause));
        if(!present(step))return; await speakTwoPetStep(step,token); if(token!==state.twoPetToken)return;
      }
      const target=Math.max(5000,Math.min(15000,Number(scene.durationMs)||7000)),remaining=Math.max(0,target-(Date.now()-startedAt)); state.twoPetStepTimers=[];
      state.twoPetSceneTimer=window.setTimeout(()=>finishTwoPetScene(token,scene),remaining);
    })();
  }
  function retryTwoPetMoment(token, profileId, sessionToken) { if (twoPetHardBlocked()) return; state.twoPetInviteTimer = window.setTimeout(() => { if (token !== state.twoPetToken || activeProfileId() !== profileId || !state.twoPetSession || state.twoPetSession.token !== sessionToken) return; scheduleTwoPetMoment(); }, 3000); }
  function scheduleTwoPetMoment() { window.clearTimeout(state.twoPetInviteTimer); state.twoPetInviteTimer = null; if (stageAsleep()) return; if (state.activityLock && !Life.isSafetyPaused(state.data)) state.activityLock.clearHardBlock('safety'); const relation = pairRelation(); if (!relation || recentTwoPetEvents(relation).length >= 9 || !twoPetCandidate() || twoPetActive() || twoPetHardBlocked()) return; const session = ensureTwoPetSession(); if (!session) return; const profileId = activeProfileId(); const sessionToken = session.token; const delay = Math.max(1000, Number(session.nextInviteAt) - Date.now()); const token = ++state.twoPetToken; state.twoPetInviteTimer = window.setTimeout(() => { if (stageAsleep() || token !== state.twoPetToken || activeProfileId() !== profileId || !state.twoPetSession || state.twoPetSession.token !== sessionToken || recentTwoPetEvents(relation).length >= 9 || twoPetHardBlocked()) return; if (twoPetBlocked()) { retryTwoPetMoment(token, profileId, sessionToken); return; } const lockToken = state.activityLock ? state.activityLock.tryAcquire('two-pet-event') : {owner:'two-pet-event'}; if (!lockToken) { retryTwoPetMoment(token, profileId, sessionToken); return; } const event = TwoPetDirector.invite(session, {now:Date.now(),blocked:false,learnedWord:twoPetLearnedWord(),toy:twoPetToy()}); if (!event || !event.events || !event.events[0]) { if (state.activityLock) state.activityLock.release(lockToken); return; } const scene=event.events[0].scene; state.twoPetGuestVisible = relation.phase !== 'cohabiting'; cancelCompanionMoment(); renderTwoPets(); runTwoPetScene(scene, token); }, delay); }
  function companionLearnedWord() {
    if (!state.data || !Array.isArray(state.data.learnedWords)) return '';
    const profileId = state.data.activeProfileId || 'p-default';
    const word = state.data.learnedWords.slice().reverse().find(item => item && (item.profileId || 'p-default') === profileId && typeof item.word === 'string' && item.word && !safeForStorage(item.word) && !(Brain && Brain.detectSafety && Brain.detectSafety(item.word)));
    return word ? clean(word.word).slice(0, 20) : '';
  }
  function companionActive() { return Boolean(state.companionSession && state.companionSession.activeScene); }
  function companionExpects(action) { return Boolean(state.companionSession && state.companionSession.activeScene && state.companionSession.activeScene.expectedAction === action); }
  function companionBlocked(action = '') {
    if (!action && Date.now()<talentTurnUntil) return true;
    const modalOpen = Boolean(($('setup-dialog') && $('setup-dialog').open) || ($('parent-dialog') && $('parent-dialog').open) || !$('forget-confirm-box').hidden || !$('voice-clear-confirm-box').hidden);
    const voiceBusy = Boolean(state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording));
    const storyBusy = Boolean(Story && Story.isActive(state.data) && state.data.bondStory && state.data.bondStory.beat !== 'idle');
    const blocked = conversationBusy() || !state.data || document.hidden || state.data.soundMode === 'text' || Life.isQuietTime(new Date()) || Life.isSafetyPaused(state.data) || musicLearningActive() || modalOpen || state.game || state.recognizing || state.director || storyBusy || voiceBusy || Boolean(state.tuningBlob) || Boolean(state.audioNodes.length) || Boolean(speechAvailable && window.speechSynthesis.speaking) || twoPetReplacesCompanion() || (action !== 'echo' && Boolean(state.echoSession)) || radioBusy();
    return CompanionDirector && typeof CompanionDirector.isBlocked === 'function' ? CompanionDirector.isBlocked({ blocked }) : blocked;
  }
  function companionContext(action = '') { return { now:Date.now(), blocked:companionBlocked(action), echoEnabled:Boolean(state.data && state.data.echoModeEnabled), learnedWord:companionLearnedWord() }; }
  function ensureCompanionSession() {
    if (!CompanionDirector || typeof CompanionDirector.createSession !== 'function' || state.companionSession) return state.companionSession;
    state.companionSession = CompanionDirector.createSession({ now:Date.now(), scenes:CompanionScenes && CompanionScenes.SCENES });
    return state.companionSession;
  }
  function companionSound(sound) { return ({ soft:'quiet', sparkle:'happy', echo:'curious' }[sound] || sound || 'normal'); }
  function companionVisual(stateName) { return ({ sleepy:'sleepy', calm:'normal', close:'happy', playful:'happy', proud:'happy', happy:'happy', thinking:'thinking', talking:'talking' }[stateName] || 'normal'); }
  function showCompanionEvent(event, options = {}) {
    if (conversationBusy() || !event) return;
    const moment = $('companion-moment');
    if (event.type === 'expired') { const oldPrompt = moment.textContent; moment.hidden = true; moment.textContent = ''; moment.dataset.sceneId = ''; if ($('bubble').textContent === oldPrompt) bubble('…'); return; }
    if (!event.text) return;
    moment.textContent = event.text; moment.hidden = false; moment.dataset.sceneId = event.sceneId || '';
    if (options.passive) return;
    bubble(event.text); setState(companionVisual(event.state), 0); playPetSound(companionSound(event.sound)); speak(event.text, companionSound(event.sound));
  }
  function showCompanionResult(result, options = {}) {
    if (!result || !Array.isArray(result.events)) return false;
    result.events.forEach(event => showCompanionEvent(event, options));
    return result.handled === true;
  }
  function cancelCompanionMoment(reset = true) {
    window.clearTimeout(state.companionTimer); state.companionTimer = null; state.companionToken += 1;
    const moment = $('companion-moment'); moment.hidden = true; moment.textContent = ''; moment.dataset.sceneId = '';
    if (reset && state.companionSession && CompanionDirector && typeof CompanionDirector.reset === 'function') state.companionSession = CompanionDirector.reset(state.companionSession, { now:Date.now(), scenes:CompanionScenes && CompanionScenes.SCENES });
  }
  function companionRetryAllowed() {
    const modalOpen = Boolean(($('setup-dialog') && $('setup-dialog').open) || ($('parent-dialog') && $('parent-dialog').open) || !$('forget-confirm-box').hidden || !$('voice-clear-confirm-box').hidden);
    return Boolean(state.data && !document.hidden && state.data.soundMode !== 'text' && !Life.isQuietTime(new Date()) && !Life.isSafetyPaused(state.data) && !modalOpen);
  }
  function retryCompanionMoment(token, sessionToken) {
    if (!companionRetryAllowed()) return;
    state.companionTimer = window.setTimeout(() => {
      if (token !== state.companionToken || !state.companionSession || sessionToken !== state.companionSession.token) return;
      scheduleCompanionMoment();
    }, 3000);
  }
  function scheduleCompanionMoment() {
    window.clearTimeout(state.companionTimer); state.companionTimer = null;
    if (stageAsleep()) return; const companion = ensureCompanionSession(); if (!companion) return;
    const token = ++state.companionToken; const sessionToken = companion.token;
    const nextInviteAt = Number(companion.nextInviteAt);
    const expiresAt = Number(companion.activeScene && companion.activeScene.expiresAt);
    if (companionActive()) {
      const delay = Number.isFinite(expiresAt) ? Math.max(1000, expiresAt - Date.now()) : 25000;
      state.companionTimer = window.setTimeout(() => {
        if (stageAsleep() || token !== state.companionToken || !state.companionSession || sessionToken !== state.companionSession.token) return;
        const expired = CompanionDirector.expire(state.companionSession, companionContext()); showCompanionResult(expired);
        scheduleCompanionMoment();
      }, delay);
      return;
    }
    if (companionBlocked()) { retryCompanionMoment(token, sessionToken); return; }
    const canInviteNow = !companionActive() && CompanionDirector.canInvite(companion, companionContext());
    const delay = canInviteNow ? 0 : (Number.isFinite(nextInviteAt) ? Math.max(1000, nextInviteAt - Date.now()) : 5000);
    state.companionTimer = window.setTimeout(() => {
      if (stageAsleep() || token !== state.companionToken || !state.companionSession || sessionToken !== state.companionSession.token) return;
      if (companionBlocked()) { retryCompanionMoment(token, sessionToken); return; }
      const context = companionContext();
      const expired = CompanionDirector.expire(state.companionSession, context); showCompanionResult(expired);
      if (!companionActive() && CompanionDirector.canInvite(state.companionSession, companionContext())) showCompanionResult(CompanionDirector.invite(state.companionSession, companionContext()));
      scheduleCompanionMoment();
    }, delay);
  }
  function companionAction(action) {
    const companion = ensureCompanionSession(); if (!companion || !CompanionDirector || typeof CompanionDirector.noteAction !== 'function') return false;
    const result = CompanionDirector.noteAction(companion, action, companionContext(action));
    const expressive = Boolean(result && Array.isArray(result.events) && result.events.some(event => event && (event.type === 'success' || event.type === 'callback')));
    const handled = showCompanionResult(result, { passive:!expressive || action === 'echo' });
    scheduleCompanionMoment();
    return action === 'echo' ? handled : (handled || expressive);
  }
  function updateScreen() {
    if (!state.data) return;
    if (Week) Week.ensure(state.data);
    $('pet-name-label').textContent = petInfo('pet-1').name || state.data.petName || 'ぽこ';
    $('pet').setAttribute('aria-label', `${state.data.petName || 'ぽこ'}がこちらを見ている`);
    const soundOn = state.data.soundMode !== 'text';
    $('sound-toggle').setAttribute('aria-pressed', String(soundOn));
    $('sound-toggle').setAttribute('aria-label', soundOn ? '音をオフにする' : '音をオンにする');
    $('sound-toggle').textContent = soundOn ? '🔊' : '🔇';
    $('speech-input-toggle').checked = state.data.speechInputEnabled;
    $('speech-output-toggle').checked = soundOn;
    $('sound-mode-select').value = state.data.soundMode;
    $('voice-memory-toggle').checked = state.data.voiceMemoryEnabled === true;
    refreshTalents();
    $('echo-mode-toggle').checked = state.data.echoModeEnabled === true;
    $('radio-toggle').checked = state.data.radioPlayEnabled === true;
    $('play-radio-button').hidden = !radioEnabled();  /* 保護者がオフの間は、ろくおんの遊びカードも出さない（写真立てと同じ仕組み） */
    const echoSession = state.echoSession;
    $('echo-button').hidden = state.data.echoModeEnabled !== true || Boolean(echoSession);
    $('echo-button').disabled = state.echoRecording === 'pending' || !soundOn;
    if (!state.echoRecording) $('echo-button').innerHTML = '<span aria-hidden="true">○</span>まねっこ';
    $('echo-session-panel').hidden = !echoSession;
    $('echo-controls').hidden = !echoSession;
    $('main-controls').hidden = Boolean(echoSession) || stageAsleep();
    if (echoSession) {
      const pressMode = echoSession.inputMode === 'press';

      const micWaiting = Boolean(state.micAsking && state.voice && state.voice.permissionInFlight);
      $('echo-press-button').hidden = !pressMode;
      $('echo-live-status').hidden = pressMode;
      $('echo-stop-button').disabled = micWaiting;
      $('echo-session-panel').dataset.mode = pressMode ? 'press' : 'live';
      if (pressMode) {
        $('echo-press-button').disabled = state.echoRecording === 'pending' || state.echoRecording === 'speaking' || micWaiting;
        $('echo-press-button').textContent = state.echoRecording === true ? 'ここで止める' : state.echoRecording === 'pending' ? 'マイクを待っています' : state.echoRecording === 'speaking' ? 'まねしてるよ' : '🎤 はなす';
      }
      else { $('echo-live-status').dataset.phase = echoSession.phase; $('echo-live-status').textContent = state.echoRecording === 'speaking' ? '● まねしてる' : echoSession.phase === 'calibrating' ? 'マイク準備中・しずかに1秒まってね' : '● いま きいてるよ'; }
      const imitatorName = petInfo(echoSession.imitatorPetId).name;
      $('echo-session-message').textContent = echoSession.inputMode === 'press' ? (state.echoRecording === 'pending' ? `${imitatorName} がマイクを待ってるよ` : state.echoRecording === 'speaking' ? `${imitatorName} がまねしてるよ` : echoSession.liveFallback ? 'うまく聞こえないから「はなす」をおしてね' : echoSession.source === 'spontaneous' ? `${imitatorName} がおしたときだけ きくよ` : 'この端末では「はなす」をおしてね') : (echoSession.phase === 'calibrating' ? 'マイク準備中・しずかに1秒まってね' : state.echoRecording === 'speaking' ? `${imitatorName} がまねしてるよ` : `${imitatorName} がいま きいてるよ。はなしてね`);
    }
    const echoWaiting = Boolean(echoSession && (['thinking', 'calibrating'].includes(echoSession.phase) || state.echoRecording === 'pending'));
    audioWaitDisplay('echo-session-message', echoWaiting, echoSession && echoSession.phase === 'thinking' ? 'こえを じゅんびちゅう' : 'マイクを じゅんびちゅう');
    if (echoWaiting) { $('echo-live-status').textContent = 'もうすこし まってね'; if (echoSession.inputMode === 'press') $('echo-press-button').textContent = 'じゅんびちゅう'; }
    $('voice-memory-status').textContent = `声の記憶 ${state.voiceCount}/20件`;
    const tuning = echoTuning(selectedTuningPetId()); const fastTuning = tuning.timingMode === 'fast'; $('tuning-pitch').value = String(Math.round(tuning.pitchRate * 100)); $('tuning-speed').value = String(Math.round((tuning.speedRate || 1) * 100)); $('tuning-double').value = String(Math.round(tuning.doubleMix * 100)); $('tuning-brightness').value = String(tuning.brightness); $('tuning-timing-mode').value = fastTuning ? 'fast' : 'preserve'; $('tuning-pitch-value').textContent = `${Math.round(tuning.pitchRate * 100)}%`; $('tuning-speed-value').textContent = `${Math.round((tuning.speedRate || 1) * 100)}%`; $('tuning-double-value').textContent = `${Math.round(tuning.doubleMix * 100)}%`; $('tuning-brightness-value').textContent = String(tuning.brightness); $('tuning-speed').disabled = fastTuning; $('tuning-timing-note').textContent = fastTuning ? '高さと速さが連動します。速さの調整はおすすめ方式で使えます' : '高さと速さを別々に変えます。ゆっくりでも高い声のままです'; $('tuning-controls').hidden = !state.tuningBlob; const tuningBusy = Boolean(state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording)); $('tuning-record-button').disabled = state.data.voiceMemoryEnabled !== true || tuningBusy; if (!state.tuningBlob && !tuningBusy) { if (state.data.voiceMemoryEnabled !== true) $('tuning-status').textContent = '上の「教えた声をこのブラウザに覚える」をオンにしてください'; else if ($('tuning-status').textContent.startsWith('上の「教えた声')) $('tuning-status').textContent = '試験録音はこのページを離れると消えます'; }
    $('camera-toggle').checked = state.data.cameraEnabled;
    $('bond-value').textContent = state.data.bond;
    $('energy-value').textContent = state.data.energy;
    $('mood-value').textContent = state.data.mood;
    const memories = []; if (state.data.likes.length) memories.push(`好き：${state.data.likes.join('、')}`); if (state.data.dislikes.length) memories.push(`苦手：${state.data.dislikes.join('、')}`); $('memory-summary').textContent = memories.length ? memories.join('　') : 'まだないよ';
    const learned = Array.isArray(state.data.learnedWords) ? state.data.learnedWords.filter(item => (item.profileId || 'p-default') === (state.data.activeProfileId || 'p-default')) : []; $('learned-words').replaceChildren(); if (!learned.length) { const empty = document.createElement('p'); empty.className = 'memory-summary'; empty.textContent = 'まだないよ（0/20語）'; $('learned-words').appendChild(empty); } else learned.forEach(item => { const row = document.createElement('div'); row.className = 'learned-word-row'; const label = document.createElement('span'); label.textContent = `${item.word}（${Story.CATEGORY_LABELS[item.category] || 'そのほか'}・${item.confidence || 1}）`; const forget = document.createElement('button'); forget.type = 'button'; forget.dataset.forgetWord = item.id; forget.textContent = '忘れる'; forget.setAttribute('aria-label', `${item.word}を忘れる`); row.append(label, forget); $('learned-words').appendChild(row); });
    const seeds = learned.slice(-3).reverse(); $('word-seeds').replaceChildren(); seeds.forEach(item => { const seed = document.createElement('span'); seed.className = `word-seed${item.id === state.seedGlowId ? ' is-new' : ''}`; seed.textContent = `✦ ${item.word}`; $('word-seeds').appendChild(seed); });
    const profileMoments = Array.isArray(state.data.moments) ? state.data.moments.filter(item => (item.profileId || 'p-default') === (state.data.activeProfileId || 'p-default')) : []; const lastMoment = profileMoments.length ? profileMoments[profileMoments.length - 1] : null; const showMoment = lastMoment && lastMoment.at && Life.today(lastMoment.at) === Life.today(new Date()); $('today-memory').hidden = !showMoment; if (showMoment) $('today-memory').textContent = `今日の思い出：${lastMoment.text}`;
    $('bond-stage-label').textContent = Life.bondStageLabel(state.data.bondStage);
    $('daily-summary').textContent = `会話 ${state.data.daily.talk}・タッチ ${state.data.daily.touch}・遊び ${state.data.daily.play}`;
    $('trait-summary').textContent = Life.traitLabel(state.data.traits, state.data.careCount);
    const profiles = Array.isArray(state.data.profiles) ? state.data.profiles : []; const active = profiles.find(item => item.id === state.data.activeProfileId) || profiles[0];
    const profileSelect = $('profile-select'); profileSelect.replaceChildren(); profiles.forEach(profile => { const option = document.createElement('option'); option.value = profile.id; option.textContent = profile.name; option.selected = profile.id === state.data.activeProfileId; profileSelect.appendChild(option); });
    const profileList = $('profile-list'); profileList.replaceChildren(); profiles.forEach(profile => { const row = document.createElement('div'); row.className = 'profile-row'; const label = document.createElement('span'); label.textContent = `${profile.name}${profile.id === state.data.activeProfileId ? '（いまここ）' : ''}`; const actions = document.createElement('span'); const select = document.createElement('button'); select.type = 'button'; select.className = 'small-button'; select.textContent = '選ぶ'; select.dataset.profileSelect = profile.id; actions.appendChild(select); if (profile.id !== 'p-default') { const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'small-button'; remove.textContent = '消す'; remove.dataset.profileDelete = profile.id; actions.appendChild(remove); } row.append(label, actions); profileList.appendChild(row); });
    const target = state.voiceTarget; const targetStillExists = target && target.profileId === state.data.activeProfileId && learned.some(item => item.id === target.wordId); const showVoiceRecord = Boolean(state.data.voiceMemoryEnabled && targetStillExists && state.data.bondStory && state.data.bondStory.beat === 'seed' && !Life.isSafetyPaused(state.data)); $('voice-record-panel').hidden = !showVoiceRecord;
    if (Week && state.data.weekProgress) { const day = Week.DAY_THEMES[(state.data.weekProgress.dayIndex || 1) - 1] || Week.DAY_THEMES[0]; $('week-today').hidden = false; $('week-today').textContent = `きょうのテーマ：${day.title}（${state.data.weekProgress.dayIndex}/7）`; }
    pet.dataset.urge = state.data.urge || 'curious'; $('status-pill').dataset.urge = state.data.urge || 'curious'; { const sleepingNode = petNode(visualPetId()); if (sleepingNode && sleepingNode.dataset.state === 'sleepy') $('status-pill').textContent = 'すやすや'; } $('inner-state').textContent = ({ curious:'きょうみしんしん', playful:'あそびたい', quiet:'しずかにふわふわ', sleepy:'ねむねむ', proud:'えっへん' }[state.data.urge] || 'きょうみしんしん'); if (state.data.energy < 30 && !['listening', 'thinking', 'talking', 'copy-calibrating', 'copy-ready', 'copy-live', 'copy-listening', 'copy-thinking', 'copy-speaking', 'copy-happy'].includes(pet.dataset.state)) setState('sleepy', 0); renderTwoPets(); updateTroublePanel(); updateRitualPanel(); updateSulkPanel(); updateGrowthPanel(); refreshGenerationVisual(); updateGenerationPanel(); if (state.photoEngine) refreshPhotoWall();
  }
  function refreshVoices() { if (speechAvailable) speechVoices = window.speechSynthesis.getVoices(); }
  function preferredVoice() {
    const japanese = speechVoices.filter(voice => /^ja/i.test(voice.lang));
    return japanese.find(voice => voice.localService) || japanese[0] || speechVoices.find(voice => voice.localService) || speechVoices[0] || null;
  }
  function setVoiceStatus(message) { $('voice-test-status').textContent = message; }
  function unlockAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    try { if (!state.audioContext) state.audioContext = new AudioContextClass(); if (state.audioContext.state === 'suspended') state.audioContext.resume().catch(() => {}); return state.audioContext; } catch (_) { return null; }
  }
  function playTestChime() {
    const context = unlockAudio(); if (!context) return false;
    try { stopPetAudio(); const now = context.currentTime; [{ frequency:660, start:0, length:.12 }, { frequency:880, start:.14, length:.16 }].forEach(tone => { const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.type='sine'; oscillator.frequency.value=tone.frequency; gain.gain.setValueAtTime(0, now + tone.start); gain.gain.linearRampToValueAtTime(.16, now + tone.start + .015); gain.gain.exponentialRampToValueAtTime(.001, now + tone.start + tone.length); oscillator.connect(gain); gain.connect(context.destination); oscillator.start(now + tone.start); oscillator.stop(now + tone.start + tone.length); state.audioNodes.push(oscillator); }); state.audioTimer = window.setTimeout(stopPetAudio, 700); return true; } catch (_) { return false; }
  }
  function stopPetAudio() { window.clearTimeout(state.audioTimer); state.audioTimer = null; state.audioNodes.forEach(node => { try { node.stop(); } catch (_) {} try { node.disconnect(); } catch (_) {} }); state.audioNodes = []; }
  async function refreshVoiceCount() { state.voiceCount = state.voice ? Math.min(20, await state.voice.count(activeProfileId())) : 0; if (state.data) updateScreen(); }
  function acquireDeletionLock() {
    if (!state.activityLock) return { owner:'deleting' };
    let token = state.activityLock.tryAcquire('deleting');
    if (!token && !state.activityLock.snapshot().hardBlocks.length) { state.activityLock.cancelAll('delete-request'); token = state.activityLock.tryAcquire('deleting'); }
    return token;
  }
  async function stopDeletionActivities() {
    cancelTwoPetMoment('deleting'); cancelCompanionMoment(); cancelEcho(); discardTuningBlob();
    clearSpontaneous(); clearSpeechWatchdog(); window.clearTimeout(state.storyRecallTimer); state.storyRecallTimer = null; window.clearTimeout(state.weekTimer); state.weekTimer = null;
    if (state.recognizing) stopRecognition();
    if (state.director) { state.director = null; hideQuestion(); }
    if (speechAvailable) window.speechSynthesis.cancel(); stopPetAudio();
    if (state.voice) { state.voice.stopRecording(); state.voice.stopPlayback(); await state.voice.invalidate(); }
  }
  function wordReferenceCount(data, profileId, wordId, wordValue = '') {
    if (!data) return 1;
    const owns = item => item && (item.profileId || 'p-default') === profileId;
    let count = (data.learnedWords || []).filter(item => owns(item) && item.id === wordId).length;
    count += (data.factMemories || []).filter(item => owns(item) && (item.wordId === wordId || item.id === `word-${wordId}` || (wordValue && item.value === wordValue))).length;
    count += (data.callbackQueue || []).filter(item => owns(item) && (item.wordId === wordId || item.id === `word-${wordId}` || (wordValue && item.value === wordValue))).length;
    count += (data.moments || []).filter(item => owns(item) && (item.wordId === wordId || (wordValue && item.word === wordValue))).length;
    count += (data.wordMemoryV2 && data.wordMemoryV2.stories || []).filter(item => item && item.profileId === profileId && item.pendingWordId === wordId).length;
    if (data.activeProfileId === profileId && data.bondStory && data.bondStory.pendingWordId === wordId) count += 1;
    (data.pairRelations || []).filter(item => item.profileId === profileId).forEach(relation => { count += (relation.sharedWords || []).filter(item => item.wordId === wordId).length; count += (relation.sharedEvents || []).filter(item => item.wordId === wordId).length; });
    return count;
  }
  function profileReferenceCount(data, profileId) {
    if (!data) return 1;
    let count = (data.profiles || []).filter(item => item.id === profileId).length;
    ['factMemories','playMemories','callbackQueue','learnedWords','moments','profilePetStates','pairRelations'].forEach(key => { count += (data[key] || []).filter(item => item && (item.profileId || 'p-default') === profileId).length; });
    count += (data.wordMemoryV2 && data.wordMemoryV2.stories || []).filter(item => item && item.profileId === profileId).length;
    return count;
  }
  async function finalizeDeletion(item, wordValue = '') {
    const removed = state.voice ? (item.kind === 'profile' ? await state.voice.deleteProfile(item.profileId) : await state.voice.deleteWord(item.profileId, item.wordId)) : { ok:true };
    if (!removed || !removed.ok) return { ok:false, reason:'voice-delete-failed' };
    Life.applyDeletionLedger(state.data);
    if (!save()) return { ok:false, reason:'save-failed' };
    const reloaded = readData();
    const references = item.kind === 'profile' ? profileReferenceCount(reloaded, item.profileId) : wordReferenceCount(reloaded, item.profileId, item.wordId, wordValue);
    if (!reloaded || references !== 0) return { ok:false, reason:'verify-failed' };
    state.data = reloaded;
    Life.completeDeletion(state.data, item.id);
    if (!save()) return { ok:false, reason:'complete-save-failed' };
    state.voiceTarget = state.voiceTarget && (item.kind === 'profile' ? state.voiceTarget.profileId === item.profileId : state.voiceTarget.profileId === item.profileId && state.voiceTarget.wordId === item.wordId) ? null : state.voiceTarget;
    ensureTwoPetSession(); updateScreen(); await refreshVoiceCount();
    return { ok:true };
  }
  async function deleteWordWithLedger(profileId, wordId) {
    const word = (state.data.learnedWords || []).find(item => item.id === wordId && (item.profileId || 'p-default') === profileId); if (!word) return false;
    const lockToken = acquireDeletionLock(); if (!lockToken) { showToast('いまは削除できません。少し待ってね'); return false; }
    try {
      const item = Life.beginDeletion(state.data, { kind:'word', profileId, wordId, now:new Date() });
      if (!item || !save()) { showToast('削除の準備を保存できません'); return false; }
      await stopDeletionActivities();
      const result = await finalizeDeletion(item, word.word);
      if (!result.ok) { updateScreen(); showToast(result.reason === 'voice-delete-failed' ? '声の記憶を消せません。ことばは残しました' : '削除の確認ができません。もう一度ためしてね'); return false; }
      showToast('そのことばを忘れたよ'); return true;
    } finally { if (state.activityLock) state.activityLock.release(lockToken); }
  }
  async function deleteProfileWithLedger(profileId) {
    if (profileId === 'p-default' || !(state.data.profiles || []).some(item => item.id === profileId) || (state.data.profiles || []).length <= 1) return false;
    const lockToken = acquireDeletionLock(); if (!lockToken) { showToast('いまは削除できません。少し待ってね'); return false; }
    try {
      const item = Life.beginDeletion(state.data, { kind:'profile', profileId, now:new Date() });
      if (!item || !save()) { showToast('削除の準備を保存できません'); return false; }
      await stopDeletionActivities();
      const result = await finalizeDeletion(item);
      if (!result.ok) { updateScreen(); showToast(result.reason === 'voice-delete-failed' ? '声の記憶を消せません。プロフィールは残しました' : '削除の確認ができません。もう一度ためしてね'); return false; }
      showToast('プロフィールと記憶を消したよ'); return true;
    } finally { if (state.activityLock) state.activityLock.release(lockToken); }
  }
  async function retryPendingDeletions() {
    const pending = state.data && state.data.wordMemoryV2 && Array.isArray(state.data.wordMemoryV2.deletionLedger) ? state.data.wordMemoryV2.deletionLedger.slice() : [];
    for (const item of pending) {
      if (!item || !item.profileId || (item.kind === 'profile' && item.profileId === 'p-default')) continue;
      const lockToken = acquireDeletionLock(); if (!lockToken) break;
      try { await stopDeletionActivities(); await finalizeDeletion(item); } finally { if (state.activityLock) state.activityLock.release(lockToken); }
    }
  }
  function setVoiceRecordStatus(message, recording = false) { $('voice-record-status').textContent = message; $('voice-record-panel').classList.toggle('is-recording', recording); $('voice-record-button').disabled = recording; }
  async function playStoredWord(event) {
    if (!state.voice || !state.data || state.echoSession || !state.data.voiceMemoryEnabled || state.data.soundMode === 'text' || Life.isSafetyPaused(state.data) || Life.isQuietTime(new Date()) || !event || event.profileId !== state.data.activeProfileId) return false;
    stopPetAudio(); const result = await state.voice.playProcessed({ profileId:event.profileId, wordId:event.wordId, tuning:state.data.voiceTuning });
    if (!result.ok) return false;
    return true;
  }
  async function recordWordVoice() {
    const target = state.voiceTarget;
    if (!state.voice || !target || !state.data || !state.data.voiceMemoryEnabled || Life.isSafetyPaused(state.data)) return;
    musicStop();  /* 声を覚える録音を始めたら音楽を止める（マイクが音楽を拾うため） */
    cancelTwoPetMoment('voice-recording'); cancelCompanionMoment();
    const lockToken = state.activityLock ? state.activityLock.tryAcquire('voice-recording') : { owner:'voice-recording' };
    if (!lockToken) { showToast('いまは録音できません。少し待ってね'); return; }
    try {
      const result = await state.voice.record({ profileId:target.profileId, wordId:target.wordId, onPending:() => setVoiceRecordStatus('マイクの許可を待っています', false), onStart:() => setVoiceRecordStatus(`● 録音中　「${target.word}」って言ってね`, true), onStop:() => setVoiceRecordStatus('録音を止めたよ') });
      if (result.ok) { setVoiceRecordStatus(`${target.word}の声も覚えたよ`); bubble(`${target.word}の声も覚えたよ`); showToast('声も覚えたよ'); await refreshVoiceCount(); return; }
      const message = result.reason === 'limit' ? '声の記憶が20件いっぱいだよ。保護者設定から消してね' : 'この端末では声を覚えられないよ。ことばは覚えているよ'; setVoiceRecordStatus(message); bubble(message); showToast(message); await refreshVoiceCount();
    } finally { if (state.activityLock) state.activityLock.release(lockToken); }
  }
  function discardTuningBlob(message = '') { state.tuningToken += 1; state.tuningBlob = null; if (state.voice) { state.voice.stopRecording(); state.voice.stopPlayback(); } $('tuning-stop-button').hidden = true; $('tuning-stop-button').disabled = false; $('tuning-record-button').disabled = false; if (message) $('tuning-status').textContent = message; updateScreen(); }
  function selectedTuningPetId() { return $('tuning-pet-select').value === 'pet-2' ? 'pet-2' : 'pet-1'; }
  function loadTuning(petId = selectedTuningPetId()) { const tuning=echoTuning(petId); $('tuning-pitch').value=String(Math.round(tuning.pitchRate*100)); $('tuning-speed').value=String(Math.round(tuning.speedRate*100)); $('tuning-double').value=String(Math.round(tuning.doubleMix*100)); $('tuning-brightness').value=String(Math.round(tuning.brightness)); $('tuning-timing-mode').value=tuning.timingMode==='fast'?'fast':'preserve'; updateScreen(); }
  function saveTuning() { const petId=selectedTuningPetId(); const raw={ pitchRate:Number($('tuning-pitch').value) / 100, speedRate:Number($('tuning-speed').value) / 100, doubleMix:Number($('tuning-double').value) / 100, brightness:Number($('tuning-brightness').value), timingMode:$('tuning-timing-mode').value }; const normalized=VoiceMemory.normalizeTuning(raw); normalized.pitchRate=Math.max(.55,Math.min(3.5,normalized.pitchRate)); normalized.doubleMix=Math.max(0,Math.min(.36,Number(raw.doubleMix)||0)); if(normalized.pitchRate===1) normalized.pitchRate=1.2; state.data.echoVoiceOverrides=state.data.echoVoiceOverrides||{}; state.data.echoVoiceOverrides[petId]=normalized; save(); updateScreen(); }
  function clearEchoTimers() { ['echoInviteTimer','echoEndTimer','echoIdleTimer','echoResumeTimer'].forEach(key => { window.clearTimeout(state[key]); state[key] = null; }); }
  function liveEchoApi(name) { return (state.voice && typeof state.voice[name] === 'function' && state.voice[name].bind(state.voice)) || (VoiceMemory && typeof VoiceMemory[name] === 'function' && VoiceMemory[name]); }
  function echoHardBlocked() { return $('talent-dialog').open || !state.data || document.hidden || state.game || Life.isSafetyPaused(state.data) || $('setup-dialog').open || $('parent-dialog').open || !$('forget-confirm-box').hidden || !$('voice-clear-confirm-box').hidden || Boolean(state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording)) || radioBusy(); }
  function echoBlocked() { return echoHardBlocked() || twoPetActive() || twoPetIntroductionPending() || state.recognizing || state.director || (Story && Story.isActive(state.data) && state.data.bondStory && state.data.bondStory.beat !== 'idle') || Boolean(state.tuningBlob) || Boolean(state.audioNodes.length) || Boolean(speechAvailable && window.speechSynthesis.speaking); }
  function canStartEcho(source = 'spontaneous') { return state.data && state.data.echoModeEnabled === true && state.data.soundMode !== 'text' && !(['manual','companion'].includes(source) ? echoHardBlocked() : echoBlocked()); }
  function interruptForManualEcho() { state.manualInterruptToken += 1; if (state.recognizing) stopRecognition(); clearSpeechWatchdog(); if (speechAvailable) window.speechSynthesis.cancel(); stopPetAudio(); if (state.voice) state.voice.stopPlayback(); hideQuestion(); renderStoryCandidates(null); toggleTextEntry(false); }
  function finishEcho(reason = 'stop', silent = false) {
    const active = state.echoSession;
    state.echoToken += 1; state.echoBlob = null; state.echoRecording = false; clearEchoTimers();
    const stopLive = liveEchoApi('stopLiveEchoSession'); if (stopLive) { try { stopLive(); } catch (_) {} }
    if (state.voice) { state.voice.stopRecording(); state.voice.stopPlayback(); }
    state.echoSession = null;
    if (active && active.temporaryGuest) state.twoPetGuestVisible = Boolean(pairRelation() && pairRelation().phase === 'visiting');
    clearPetBubbles();
    if (active && !silent && active.rounds && talents?.current(state.data)?.pending==='echo') {
      if (state.data.autoTalents!==false) talentTurnUntil=Date.now()+9000;
      showToast('まねっこ名人に なったよ！');
    }
    if (reason === 'stop' && active && Date.now() - active.startedAt < 10000) state.echoNoInviteUntil = Date.now() + 60 * 60 * 1000;
    if (!silent && state.data) { const text = reason === 'stop' ? 'おしまい。たのしかった' : reason === 'satisfied' ? 'いっぱい まねした。まんぞく' : reason === 'failed' ? 'きょうは ここまでにしよ' : 'また まねっこしよ'; bubble(text); setState(reason === 'satisfied' ? 'copy-satisfied' : (state.data.energy < 30 ? 'sleepy' : 'normal'), reason === 'satisfied' ? 1200 : 0); }
    updateScreen(); scheduleEchoInvite();
  }
  function cancelEcho() { hideMicGate(); finishEcho('stop', true); }  /* 前置きの画面が出ていたら、それも取りやめる */
  function echoReaction() {
    const choices = ['まねっこ、できた', 'ぼくの声になった', 'たかい声、でた', 'ふふっ。もういっかい？', 'いまの、似てた？', 'きゅるんってなった', 'おもしろい声になったね'];
    const recent = Array.isArray(state.data.lastReplies) ? state.data.lastReplies : [];
    const previous = recent.filter(item => String(item).startsWith('echo:')).slice(-1)[0];
    const usable = choices.filter(text => `echo:${text}` !== previous);
    const text = usable[Math.floor(Math.random() * usable.length)] || choices[0];
    state.data.lastReplies = recent.concat(`echo:${text}`).slice(-12);
    return text;
  }
  const wait = ms => new Promise(resolve => window.setTimeout(resolve, ms));
  function prepareEchoAudio() {
    if (state.recognizing) stopRecognition();
    clearSpeechWatchdog();
    if (speechAvailable) window.speechSynthesis.cancel();
    stopPetAudio();
    if (state.voice) state.voice.stopPlayback();
  }
  function armEchoEndChecks() {
    window.clearTimeout(state.echoEndTimer); window.clearTimeout(state.echoIdleTimer);
    if (!state.echoSession) return;
    const token = state.echoSession.token;
    state.echoEndTimer = window.setTimeout(() => { if (state.echoSession && state.echoSession.token === token) finishEcho('timeout'); }, 120000);
    const checkIdle = () => { if (!state.echoSession || state.echoSession.token !== token) return; if (!echoImitatorSleepCheck()) return; const reason = Life.echoShouldEnd(state.echoSession, Date.now()); if (reason) finishEcho(reason); else state.echoIdleTimer = window.setTimeout(checkIdle, 1000); };
    state.echoIdleTimer = window.setTimeout(checkIdle, 1000);
  }
  function echoFailure(token) { if (!state.echoSession || state.echoSession.token !== token) return; const resume = liveEchoApi('resumeLiveEchoDetection'); if (state.echoSession.inputMode === 'live' && resume) resume(); state.echoRecording = false; state.echoSession.phase = state.echoSession.inputMode === 'live' ? 'live' : 'ready'; state.echoSession.consecutiveFailures += 1; if (Life.echoShouldEnd(state.echoSession, Date.now()) === 'failed') finishEcho('failed'); else { bubble('まねっこできなかった。もういっこ？'); setState(state.echoSession.inputMode === 'live' ? 'copy-live' : 'copy-ready', 0); updateScreen(); } }
  function recoverLiveEchoToPress(token) {
    const echoSession = state.echoSession;
    if (!echoSession || echoSession.token !== token || echoSession.inputMode !== 'live' || echoSession.liveFallback) return;
    echoSession.liveFallback = true;
    const stopLive = liveEchoApi('stopLiveEchoSession'); if (stopLive) { try { stopLive(); } catch (_) {} }
    echoSession.inputMode = 'press'; echoSession.phase = 'ready'; state.echoRecording = false;
    bubble('うまく聞こえないから「はなす」をおしてね'); setState('copy-ready', 0); updateScreen();
  }
  function switchEchoImitator(echoSession) { if (!echoSession || echoSession.manualSelection || echoSession.rounds < echoSession.switchAtRound || !canSwitchActivePet()) return false; const next = echoSession.imitatorPetId === 'pet-1' ? 'pet-2' : 'pet-1'; if (petSleepingNow(next)) return false; if (!switchActivePet(next, `${petInfo(next).name} が こんどは まねするよ`)) return false; echoSession.imitatorPetId = next; echoSession.switchAtRound = echoSession.rounds + 2 + Math.floor(Math.random() * 3); return true; }
  /* まねっこの相手が寝る時刻へ入ったら、起きている子へ交代する。ふたりとも寝たら既存の理由コードで終える */
  function echoImitatorSleepCheck() {
    const echoSession = state.echoSession;
    if (!echoSession || !petSleepingNow(echoSession.imitatorPetId)) return true;
    const next = echoSession.imitatorPetId === 'pet-1' ? 'pet-2' : 'pet-1';
    if (petSleepingNow(next)) { finishEcho('timeout'); return false; }
    const message = `${petInfo(next).name} が こんどは まねするよ`;
    const midRound = state.echoRecording || state.tuningBlob || state.audioNodes.length || (state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording || state.voice.playback)) || (speechAvailable && window.speechSynthesis.speaking);
    if (activePetId() === next) { echoSession.imitatorPetId = next; echoSession.switchAtRound = echoSession.rounds + 2 + Math.floor(Math.random() * 3); showPetBubble(next, message); setState(echoSession.inputMode === 'press' ? 'copy-ready' : 'copy-live', 0); updateScreen(); return true; }
    if (!switchActivePet(next, message)) { if (midRound) return true; finishEcho('timeout'); return false; }
    echoSession.imitatorPetId = next; echoSession.switchAtRound = echoSession.rounds + 2 + Math.floor(Math.random() * 3); setState(echoSession.inputMode === 'press' ? 'copy-ready' : 'copy-live', 0); updateScreen(); return true;
  }
  function echoSucceeded(token) { if (!state.echoSession || state.echoSession.token !== token) return; state.echoRecording = false; state.echoSession.phase = state.echoSession.inputMode === 'live' ? 'live' : 'ready'; state.echoSession.rounds += 1; state.echoSession.consecutiveFailures = 0; state.echoSession.lastActionAt = Date.now(); Life.recordEchoRound(state.data, new Date()); practice('echo',state.echoSession.beats); const changed = switchEchoImitator(state.echoSession); const companionHandled = companionAction('echo'); const reaction = companionHandled ? '' : echoReaction(); if (companionHandled && $('companion-moment').textContent) bubble($('companion-moment').textContent); save(); const reason = Life.echoShouldEnd(state.echoSession, Date.now()); if (reason === 'satisfied') finishEcho('satisfied'); else { if (!companionHandled && !changed) bubble(state.echoSession.inputMode === 'press' ? `${reaction}　もういっこ？ 「はなす」をおしてね` : `${reaction}　もういっこ、きくよ`); setState(state.echoSession.inputMode === 'press' ? 'copy-ready' : 'copy-live', 0); updateScreen(); } }



  const ECHO_RELAY_HOPS = 5;
  /* 全体の安全網。ふつうは5回ぶん鳴り切るので当たらない（1回が最長でも約4.8秒・5回で約29秒） */
  const ECHO_RELAY_MAX_MS = 33000;
  /* 1回ぶんの間。今までの1回だけのまねっこは「鳴った長さ＋600〜1100ミリ秒」待っていたので、それ以上にする */
  const ECHO_RELAY_GAP_MS = 900;
  async function playEchoRelay(token, source) {
    const echoSession = state.echoSession;
    const play = liveEchoApi('playProcessed');
    if (!echoSession || echoSession.token !== token || !source || !play) return { ok:false, hops:0, durationMs:0 };
    const partnerPetId = echoSession.imitatorPetId === 'pet-1' ? 'pet-2' : 'pet-1';
    const partnerSlot = petNode(partnerPetId) && petNode(partnerPetId).closest('.pet-slot');

    let plan = null;
    if (echoSession.relayMode === true && state.data && state.data.soundMode !== 'text' && !petSleepingNow(partnerPetId) && partnerSlot && !partnerSlot.hidden && Relay && typeof Relay.relayPlan === 'function') {
      try { plan = Relay.relayPlan({ startPetId:echoSession.imitatorPetId, tunings:{ 'pet-1':echoTuning('pet-1'), 'pet-2':echoTuning('pet-2') }, hops:ECHO_RELAY_HOPS }); } catch (_) { plan = null; }
    }
    const relaying = Boolean(plan && plan.length > 1);
    const otherPetId = petId => petId === 'pet-1' ? 'pet-2' : 'pet-1';
    const listenerPetId = relaying ? otherPetId(echoSession.imitatorPetId) : '';
    const listenerStateBefore = listenerPetId && petNode(listenerPetId) ? petNode(listenerPetId).dataset.state : '';
    const stopRelay = () => { state.echoRelayStop = true; };
    /* 続ける条件。まねっこが続いている・触られていない・相手（次に鳴る子）が寝ていない */
    const relayAlive = () => Boolean(state.echoSession && state.echoSession.token === token && !state.echoRelayStop && !petSleepingNow(partnerPetId));
    const relayStartedAt = Date.now();
    /* 6秒の上限のために次の1回の長さを見積もる。音のもとの長さが分かればそれを、分からなければ直前の鳴った長さから逆算する */
    let playedMs = 0;
    let hops = 0; let ok = false; let durationMs = 0;
    if (relaying) { state.echoRelayStop = false; echoSession.relayPetId = echoSession.imitatorPetId; document.addEventListener('pointerdown', stopRelay, true); }
    try {
      for (let index = 0, total = relaying ? plan.length : 1; index < total; index += 1) {
        if (index > 0) {
          if (!relayAlive()) break;
          /* ★前の子の音が鳴り終わるまで待つ。playProcessed は「鳴らし始めた時点」で戻り、
             次の playProcessed は先頭で stopPlayback() を呼ぶ。ここで待たないと前の子の声が
             間（ECHO_RELAY_GAP_MS）だけで打ち切られる（2026-09-06の実機報告「1人の持ち時間が短すぎる」の原因） */
          await wait(playedMs + ECHO_RELAY_GAP_MS);
          if (!relayAlive()) break;
          if (Date.now() - relayStartedAt > ECHO_RELAY_MAX_MS) break;  /* 安全網。ふつうは当たらない */
        }
        const step = relaying ? plan[index] : { petId:echoSession.imitatorPetId, tuning:null };
        if (!state.echoSession || state.echoSession.token !== token) break;
        state.echoSession.phase = 'thinking';
        if (relaying) {
          /* 鳴っている子を画面に出す。imitatorPetId は書き換えない（次に子どもがしゃべるときの担当が変わるため） */
          state.echoSession.relayPetId = step.petId;
          setState('copy-thinking', 0);
          /* 鳴っていない側の子を笑わせる（既存の data-state="happy" を使い回す。CSSは足さない） */
          const listener = otherPetId(step.petId);
          if (petNode(listener)) setPetState(listener, 'happy');
        }
        /* 1回目は今までどおり、まねる子自身の声。2回目以降は掛け合わせた声。音のもと（blob・pcm16）は毎回同じものを使い回す */
        const tuning = index === 0 ? echoTuning(state.echoSession.imitatorPetId) : step.tuning;
        updateScreen();
        let result = { ok:false };
        try { result = await play(Object.assign({}, source, { tuning })) || { ok:false }; } catch (_) {}
        if (!state.echoSession || state.echoSession.token !== token) break;
        state.echoSession.phase = 'speaking';
        setState('copy-speaking', 0); updateScreen();
        if (index === 0) { ok = Boolean(result && result.ok); echoSession.beats=result?.beats||''; }
        if (!result || !result.ok) break;  /* 1回目の失敗は今までどおりの失敗。途中からの失敗は、鳴ったぶんで正常終了 */
        hops += 1; durationMs = Number(result.durationMs) || 0; playedMs = durationMs;
        /* リレーが鳴っている間は「活動あり」。放置判定（pet-life.js の idle・25秒）に引っかかってリレーが途中で切れないようにする */
        state.echoSession.lastActionAt = Date.now();
        /* 次もあるときは、再生後に自動で再開される聞き取りをここで止め直す（リレーの間はマイクを開け直さない） */
        if (relaying && index + 1 < total) { const pause = liveEchoApi('pauseLiveEchoDetection'); if (pause) pause(); }
      }
    } catch (_) {
      /* 途中で変わったときも、1回でも鳴ったぶんは正常終了として呼び側に返す */
    } finally {
      if (relaying) {
        document.removeEventListener('pointerdown', stopRelay, true);
        /* リレーが終わったら笑い顔を元に戻す（鳴らす側の表情は呼び側の今までの流れで変わる） */
        if (listenerPetId && petNode(listenerPetId)) setPetState(listenerPetId, listenerStateBefore || 'normal');
        if (state.echoSession && state.echoSession.token === token) delete state.echoSession.relayPetId;
        state.echoRelayStop = false;
        updateScreen();
      }
    }
    return { ok, hops, durationMs };
  }
  async function playLiveEcho(utterance, token) {
    if (!state.echoSession || state.echoSession.token !== token || state.echoSession.inputMode !== 'live' || state.echoSession.phase !== 'live' || !utterance) return;
    const pause = liveEchoApi('pauseLiveEchoDetection'); if (pause) pause(); state.echoRecording = 'speaking'; state.echoSession.phase = 'thinking'; setState('copy-thinking', 0); bubble('んーっと…'); updateScreen();
    await wait(350 + Math.floor(Math.random() * 301));
    if (!state.echoSession || state.echoSession.token !== token) return;
    state.echoSession.phase = 'speaking'; setState('copy-speaking', 0); updateScreen();
    const played = await playEchoRelay(token, { pcm16:utterance.pcm16, sampleRate:utterance.sampleRate });
    if (!state.echoSession || state.echoSession.token !== token) return;
    if (!played || !played.ok) { echoFailure(token); return; }
    await wait(Math.max(0, Number(played.durationMs) || 0) + 350);
    if (!state.echoSession || state.echoSession.token !== token) return;
    const resume = liveEchoApi('resumeLiveEchoDetection'); if (resume) resume(); state.echoRecording = false; echoSucceeded(token);
  }
  async function startEchoSession(source, selectedPetId = '') {
    if (stageAsleep()) return; if (!canStartEcho(source)) { if (state.data && state.data.soundMode === 'text') bubble('右上の音をオンにしてね'); return; }

    const gate = await micGateCheck('echo');
    if (gate !== 'granted' && gate !== 'approved') return;
    if (stageAsleep() || !canStartEcho(source)) return;  /* 前置きの画面を出している間に状況が変わったら始めない */
    if (source === 'manual') { cancelCompanionMoment(); cancelTwoPetMoment('echo'); }
    if (source === 'manual') interruptForManualEcho();
    const petInvited = source === 'spontaneous' || source === 'companion';
    musicStop();
    prepareEchoAudio(); const token = ++state.echoToken; const liveStart = source === 'manual' && liveEchoApi('startLiveEchoSession');
    /* 'both'＝2ひきで交互（リレー）。'pet-1'/'pet-2'＝その子だけ（今までどおり・リレーしない）。
       指定なし（画面の「まねっこ」ボタン・ペットからの誘い）＝リレー */
    const pickedOne = selectedPetId === 'pet-1' || selectedPetId === 'pet-2';
    let imitatorPetId = selectedPetId === 'pet-2' ? 'pet-2' : selectedPetId === 'pet-1' ? 'pet-1' : activePetId();
    if (petSleepingNow(imitatorPetId)) imitatorPetId = imitatorPetId === 'pet-1' ? 'pet-2' : 'pet-1';
    if (petSleepingNow(imitatorPetId)) return;
    const relation = pairRelation(); const temporaryGuest = imitatorPetId === 'pet-2' && Boolean(relation && relation.phase === 'solo');
    state.echoSession = { token, source, imitatorPetId, manualSelection:pickedOne, relayMode:!pickedOne, temporaryGuest, inputMode:liveStart ? 'live' : 'press', startedAt:Date.now(), lastActionAt:Date.now(), lastVoiceAt:0, rounds:0, targetRounds:3 + Math.floor(Math.random() * 8), switchAtRound:2 + Math.floor(Math.random() * 3), consecutiveFailures:0, liveFallback:false, phase:liveStart ? 'calibrating' : 'ready' };
    if (temporaryGuest) state.twoPetGuestVisible = true;
    renderTwoPets();
    Life.recordEchoSession(state.data, new Date()); save(); const sulkTalkWord = noteSulkTalk(); if (sulkTalkWord) showPetBubble(imitatorPetId, sulkTalkWord); setState(liveStart ? 'copy-calibrating' : (petInvited ? 'copy-invite' : 'copy-ready'), 0); bubble(liveStart ? 'マイク準備中・しずかに1秒まってね' : (petInvited ? '「はなす」をおして、なにか はなして' : 'この端末では「はなす」をおしてね')); if (petInvited) playPetSound('curious'); updateScreen(); armEchoEndChecks();
    if (!liveStart) return;
    const liveResultPromise = liveStart({ permissionTimeoutMs:micPermissionTimeout(gate), onReady:() => { if (state.echoSession && state.echoSession.token === token && state.echoSession.inputMode === 'live' && state.echoSession.phase === 'calibrating') { state.echoSession.phase = 'live'; state.echoRecording = false; bubble('いま きいてるよ。はなしてね'); setState('copy-live', 0); updateScreen(); } }, onSpeechStart:() => { if (state.echoSession && state.echoSession.token === token && state.echoSession.inputMode === 'live' && state.echoSession.phase === 'live') { state.echoSession.lastVoiceAt = Date.now(); state.echoRecording = true; setState('copy-listening', 0); updateScreen(); } }, onUtterance:utterance => playLiveEcho(utterance, token), onSilence:() => { if (state.echoSession && state.echoSession.token === token && state.echoSession.inputMode === 'live' && !['thinking','speaking'].includes(state.echoSession.phase)) { state.echoRecording = false; updateScreen(); } }, onError:() => recoverLiveEchoToPress(token) });
    updateScreen();
    try {
      const liveResult = await liveResultPromise;
      if (!liveResult || !liveResult.ok) throw new Error('live-echo-unavailable');
    } catch (_) { recoverLiveEchoToPress(token); }
  }
  async function runEcho() {
    if (stageAsleep()) return; if (!state.echoSession) { startEchoSession(companionExpects('echo') ? 'companion' : 'manual'); return; }
    if (!state.voice || state.echoSession.inputMode !== 'press' || !canStartEcho(state.echoSession.source)) return;
    if (state.echoRecording === true) {
      if (state.voice.finishTemporaryRecording()) { $('echo-press-button').disabled = true; $('echo-press-button').textContent = '録音を止めています'; }
      return;
    }
    if (state.echoRecording || state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording) return;

    const pressGate = await micGateCheck('echo');
    if (pressGate !== 'granted' && pressGate !== 'approved') { if (pressGate === 'denied') finishEcho('stop', true); return; }
    if (!state.echoSession || !canStartEcho(state.echoSession.source)) return;  /* 前置きの間にまねっこが終わっていたら何もしない */
    const token = state.echoSession.token;
    state.echoSession.lastActionAt = Date.now(); state.echoSession.phase = 'recording';
    state.echoBlob = null;
    state.echoRecording = 'pending';
    prepareEchoAudio();
    updateScreen();
    const result = await state.voice.recordTemporary({
      stopMs:4800, maxDurationMs:5000, maxBytes:920 * 1024, permissionTimeoutMs:micPermissionTimeout(pressGate),
      onPending:() => { if (token === state.echoToken) { bubble('マイクを待ってるよ'); updateScreen(); } },
      onStart:() => { if (token === state.echoToken) { state.echoRecording = true; state.echoSession.phase = 'recording'; bubble('きいてるよ'); setState('copy-listening', 0); updateScreen(); } },
      onStop:() => { if (token === state.echoToken) { state.echoRecording = false; updateScreen(); } }
    });
    if (!state.echoSession || token !== state.echoSession.token || !canStartEcho(state.echoSession.source)) { state.echoBlob = null; return; }
    if (!result.ok || !result.blob) { state.echoBlob = null; echoFailure(token); return; }
    state.echoBlob = result.blob;
    state.echoRecording = 'speaking'; state.echoSession.phase = 'thinking'; setState('copy-thinking', 0); bubble('んーっと…'); updateScreen();
    await wait(350 + Math.floor(Math.random() * 301));
    if (!state.echoSession || token !== state.echoSession.token || !canStartEcho(state.echoSession.source)) { state.echoBlob = null; return; }
    let blob = state.echoBlob;
    state.echoBlob = null;
    state.echoSession.phase = 'speaking'; setState('copy-speaking', 0); updateScreen();
    const played = await playEchoRelay(token, { blob });
    blob = null;
    if (!state.echoSession || token !== state.echoSession.token || !played.ok || !canStartEcho(state.echoSession.source)) { if (state.echoSession && token === state.echoSession.token) echoFailure(token); return; }
    await wait(Math.max(600, played.durationMs + 600 + Math.floor(Math.random() * 501)));
    if (!state.echoSession || token !== state.echoSession.token || !canStartEcho(state.echoSession.source)) return;
    echoSucceeded(token);
  }
  async function recordTuning() { if (!state.voice || !state.data || !state.data.voiceMemoryEnabled || document.hidden || Life.isSafetyPaused(state.data) || state.voice.pendingRecording || state.voice.permissionInFlight) return; musicStop(); cancelCompanionMoment(); cancelEcho(); const token = ++state.tuningToken; state.tuningBlob = null; state.voice.stopPlayback(); updateScreen(); const result = await state.voice.recordTemporary({ stopMs:6000, maxDurationMs:6200, maxBytes:1024 * 1024, onPending:() => { $('tuning-record-button').disabled = true; $('tuning-status').textContent = 'マイクの許可を待っています'; }, onStart:() => { $('tuning-stop-button').disabled = false; $('tuning-stop-button').hidden = false; $('tuning-status').textContent = '● 録音中　固定文を言ってください'; }, onStop:() => { $('tuning-stop-button').hidden = true; $('tuning-stop-button').disabled = false; $('tuning-record-button').disabled = false; } }); if (token !== state.tuningToken || document.hidden || !state.data.voiceMemoryEnabled || Life.isSafetyPaused(state.data)) { state.tuningBlob = null; return; } if (result.ok) { state.tuningBlob = result.blob; $('tuning-status').textContent = '録音完了。調整して聞いてみてね'; updateScreen(); } else { discardTuningBlob('試験録音を使えません。もう一度ためしてね'); } }
  async function playTuning() { if (!state.voice || !state.data || !state.data.voiceMemoryEnabled || !state.tuningBlob || document.hidden || Life.isSafetyPaused(state.data)) return; const token = state.tuningToken; const blob = state.tuningBlob; stopPetAudio(); if (speechAvailable) window.speechSynthesis.cancel(); saveTuning(); $('tuning-status').textContent = '加工した声を再生します'; const result = await state.voice.playProcessed({ blob, tuning:echoTuning(selectedTuningPetId()) }); if (!result.ok && token === state.tuningToken && blob === state.tuningBlob && !Life.isSafetyPaused(state.data)) $('tuning-status').textContent = '加工した声を再生できませんでした'; }
  function playPetSound(kind = 'normal') {
    if (!state.data || state.data.soundMode === 'text') return false;
    const context = unlockAudio(); if (!context) return false;
    const proud = kind === 'happy' && Growth && Growth.getStage(state.data) >= 2 && Math.random() < 1 / 3;
    const patterns = { happy:[660,880,1040], normal:[520,620], call:[760,520,760], thinking:[440,540], sleepy:[360,280], sad:[420,330], play:[700,820,700,920], danger:[300], curious:[580,760,680], proud:[520,780,980], quiet:[300,360], shy:[410,460], puni:[380,260,330] };
    try { stopPetAudio(); const frequencies = patterns[proud ? 'proud' : kind] || patterns.normal; const now = context.currentTime; frequencies.forEach((frequency, index) => { const oscillator=context.createOscillator(); const gain=context.createGain(); const start=now + index*.12; oscillator.type='triangle'; oscillator.frequency.value=frequency; gain.gain.setValueAtTime(.001,start); gain.gain.exponentialRampToValueAtTime(.13,start+.015); gain.gain.exponentialRampToValueAtTime(.001,start+.1); oscillator.connect(gain); gain.connect(context.destination); oscillator.start(start); oscillator.stop(start+.12); state.audioNodes.push(oscillator); }); state.audioTimer=window.setTimeout(stopPetAudio, frequencies.length*120+300); return true; } catch (_) { return false; }
  }
  function clearSpeechWatchdog() { window.clearTimeout(state.speechWatchdog); state.speechWatchdog = null; }
  function armSpeechWatchdog(kind = 'normal', status = '音声が返ってこないため、ペット声に切り替えます') { clearSpeechWatchdog(); state.speechWatchdog = window.setTimeout(() => { playPetSound(kind); setVoiceStatus(status); setState(state.data.energy < 30 ? 'sleepy' : 'normal', 0); }, 8000); }
  function speakTestPhrase() {
    if (!speechAvailable) return false;
    try {
      const petId=activePetId(), label=petId === 'pet-2' ? '青の低い声' : 'ピンクの高い声';
      stopPetAudio(); window.speechSynthesis.cancel(); const started=PetSpeech && PetSpeech.speakPetText && PetSpeech.speakPetText({petId,text:'こえ、きこえる？',synth:window.speechSynthesis,getVoice:preferredVoice,onstart:()=>{setVoiceStatus(`3/3 ${label}を再生中です`); bubble('こえ、きこえる？'); setState('talking',0);},onend:()=>{clearSpeechWatchdog();setVoiceStatus('再生処理は完了しました。実際に聞こえたか確認してね');setState(state.data.energy<30?'sleepy':'normal',350);},onerror:()=>{clearSpeechWatchdog();const message='声の再生に失敗しました。ペット声と文字を使えます';playPetSound('normal');setVoiceStatus(message);bubble(message);showToast(message);setState('sad');}}); if(started)armSpeechWatchdog('normal'); return Boolean(started);
    } catch (_) { const message = '音声合成を開始できません。文字でも使えるよ'; setVoiceStatus(message); bubble(message); showToast(message); return false; }
  }
  function testVoice() {
    if (state.data.soundMode === 'text') { const message = '音モードが文字だけです。保護者設定から変更できます'; setVoiceStatus(message); bubble(message); showToast(message); return; }
    const chimePlayed = playTestChime(); setVoiceStatus(chimePlayed ? '1/3 ポン音を再生しました' : '1/3 ポン音は使えません');
    window.setTimeout(() => { const petPlayed = playPetSound('normal'); setVoiceStatus(petPlayed ? '2/3 ペット声を再生しました' : '2/3 ペット声は使えません'); if (state.data.soundMode === 'pet') { setVoiceStatus('ペット声テストが完了しました'); return; } if (!speechAvailable) { const message = '3/3 日本語音声に未対応です。文字とペット声を使えます'; setVoiceStatus(message); bubble(message); showToast(message); return; } window.setTimeout(speakTestPhrase, 360); }, 320);
  }
  function speak(text, kind = 'normal') {
    if (!state.data || state.data.soundMode === 'text') return;
    if (!speechAvailable || state.data.soundMode === 'pet') { playPetSound(kind); return; }
    window.speechSynthesis.cancel(); const interruptToken=state.manualInterruptToken, speakingPetId=activePetId(); const started=PetSpeech&&PetSpeech.speakPetText&&PetSpeech.speakPetText({petId:speakingPetId,text,synth:window.speechSynthesis,getVoice:preferredVoice,onstart:()=>{if(interruptToken===state.manualInterruptToken&&!state.echoSession)setPetState(speakingPetId,'talking');},onend:()=>{clearSpeechWatchdog();if(interruptToken===state.manualInterruptToken&&!state.echoSession)setPetState(speakingPetId,state.data.energy<30?'sleepy':'normal');},onerror:()=>{clearSpeechWatchdog();if(interruptToken!==state.manualInterruptToken||state.echoSession)return;playPetSound(kind);setVoiceStatus('声の再生に失敗しました。ペット声を使います');showToast('声を出せなかったよ。ペット声にするね');setState('sad');}}); if(started)armSpeechWatchdog(kind); else playPetSound(kind);
  }



  function playNameCry(petId = activePetId()) {
    if (!state.data || state.data.soundMode !== 'pet' || !speechAvailable) return;
    const name = petInfo(petId).name;
    PetSpeech && PetSpeech.speakPetText({ petId, text: `${name}〜`, synth: window.speechSynthesis, getVoice: preferredVoice });
  }
  function answer(text, options = {}) {
    holdConversation();
    if (options.forcePetSound) playPetSound(options.soundKind || 'normal');
    bubble(text); revealReply(); setState('talking', 0); speak(text, options.soundKind || 'normal');
    if (!speechAvailable || state.data.soundMode !== 'auto') setTimeout(() => setState(state.data.energy < 30 ? 'sleepy' : 'normal', 350), 500);
    const replyId = options.id || text; if (state.data.lastReplies[state.data.lastReplies.length - 1] !== replyId) state.data.lastReplies = [...state.data.lastReplies, replyId].slice(-12); state.data.daily.seenReplyIds = [...(state.data.daily.seenReplyIds || []), replyId].slice(-50); setSeen(); updateScreen();
  }
  function getReply(text) {
    return Brain.respond(text, state.data, session);
  }
  function hideQuestion() { state.director = null; window.clearTimeout(state.directorTimer); state.directorTimer = null; $('question-candidates').hidden = true; $('question-candidates').replaceChildren(); }
  function renderQuestion(question) {
    const box = $('question-candidates'); box.replaceChildren(); if (!question || !Array.isArray(question.candidates)) { box.hidden = true; return; }
    question.candidates.slice(0, 4).forEach(candidate => { const button = document.createElement('button'); button.type = 'button'; button.textContent = candidate; button.setAttribute('aria-label', `${candidate}と答える`); button.addEventListener('click', () => handleMessage(candidate, { fromCandidate:true, alternatives:[candidate] })); box.appendChild(button); }); box.hidden = false;
  }
  function renderStoryCandidates(event) {
    const box = $('question-candidates'); box.replaceChildren(); const candidates = event && Array.isArray(event.candidates) ? event.candidates : []; if (!candidates.length) { box.hidden = true; return; }
    candidates.slice(0, 5).forEach((candidate, index) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = candidate; button.setAttribute('aria-label', `${candidate}を選ぶ`); button.addEventListener('click', () => handleStoryInput(candidate, { fromCandidate:true, category:event.categories ? event.categories[index] : '', alternatives:[candidate] })); box.appendChild(button); }); box.hidden = false;
  }
  function storyPresent(event) { if (!event || !event.text) return; cancelTwoPetMoment('story'); cancelEcho(); const cleanHistory = ['ask-word','confirm-word','classify','stumble','correct-word','preference','recall-use','memory','small-event','resume'].includes(event.kind); if (cleanHistory) { $('recognized-text').textContent = ''; $('recognized-text').hidden = true; } if (event.kind === 'memory') { hideQuestion(); toggleTextEntry(false); $('input-hint').textContent = 'また、さわってみてね'; } bubble(event.text); renderStoryCandidates(event); revealReply(); if (event.kind === 'ask-word' || event.kind === 'correct-word') showTextEntry('ことばを入力するか、声で教えてね'); if (event.kind === 'recall-use') showTextEntry('「おぼえてた」など、返してね'); if (event.kind === 'seed' && event.wordId) { state.seedGlowId = event.wordId; state.voiceTarget = { profileId:event.profileId, wordId:event.wordId, word:event.word }; noteTwoPetAction('talk'); setVoiceRecordStatus('このことばの声も覚えられるよ'); window.setTimeout(() => { state.seedGlowId = ''; updateScreen(); }, 1000); } const listening = ['ask-word','classify','correct-word'].includes(event.kind); const visualState = listening ? 'listening' : event.sound === 'quiet' || event.sound === 'sleepy' ? 'sleepy' : event.sound === 'proud' ? 'happy' : event.sound === 'curious' || event.sound === 'thinking' ? 'thinking' : 'talking'; setState(visualState, 0); playPetSound(event.sound || 'normal'); if (event.kind === 'recall-use') window.setTimeout(() => { playStoredWord(event); }, 260); else speak(event.text, event.sound || 'normal'); setSeen(); updateScreen(); if (event.kind === 'memory') { noteTwoPetAction('talk'); scheduleTwoPetMoment(); } }
  function startStoryFlow() { if (Date.now()<talentTurnUntil || conversationBusy() || !Story || !state.data || state.echoSession || companionActive() || twoPetActive() || Life.isSafetyPaused(state.data) || ($('setup-dialog') && $('setup-dialog').open) || state.director || state.game || sulkingNow()) return false; if (Ritual && Ritual.isDrowsy && Ritual.isDrowsy(state.data, activePetId(), new Date())) return false; const event = Story.startTeaching(state.data, {source:'spontaneous',now:new Date()}); if (!event) return false; storyPresent(event); save(); return true; }
  function scheduleStoryRecall() { window.clearTimeout(state.storyRecallTimer); state.storyRecallTimer = null; if (!state.data || Life.isSafetyPaused(state.data) || ($('setup-dialog') && $('setup-dialog').open)) return; if (!Story.canRecall(state.data, new Date()) && state.data.bondStory && state.data.bondStory.recallReadyAt) { const at = Date.parse(state.data.bondStory.recallReadyAt); if (Number.isFinite(at)) state.storyRecallTimer = window.setTimeout(() => { if (!document.hidden && !state.echoSession && !Life.isSafetyPaused(state.data) && !($('setup-dialog') && $('setup-dialog').open)) maybeStoryRecall(); }, Math.max(0, at - Date.now())); } }
  function maybeStoryRecall() { if (conversationBusy() || !state.data || state.echoSession || companionActive() || Life.isSafetyPaused(state.data) || state.director || state.game || !Story.canRecall(state.data, new Date())) return false; const event = Story.recall(state.data, new Date()); if (!event) return false; storyPresent(event); return true; }
  function storyNoteUnrelated() { if (!Story || !state.data || !Story.isActive(state.data)) return null; if (state.data.bondStory.beat === 'recall-use') { const reacted = Story.react(state.data, new Date()); if (reacted) storyPresent(reacted); save(); updateScreen(); return reacted; } const event = Story.noteUnrelated(state.data, new Date()); const recalled = event ? null : maybeStoryRecall(); if (event) storyPresent(event); scheduleStoryRecall(); save(); updateScreen(); return event || recalled; }
  function storyYes(value) { const normalized = Brain.normalizeAnswer(value); return normalized === 'yes' ? true : normalized === 'no' ? false : null; }
  function handleStoryInput(value, options = {}) {
    const text = clean(value); if (!Story || !state.data || !Story.isActive(state.data)) return false; const story = state.data.bondStory; const now = new Date();
    if (text && !options.fromCandidate) { $('recognized-text').textContent = `「${text}」って、きこえたよ`; $('recognized-text').hidden = false; }
    const safetyHit = Brain.detectSafety(text); if (safetyHit) { pauseForSafety(); hideQuestion(); answer(safetyHit.text, { id:`safety-${safetyHit.id}`, soundKind:'danger', forcePetSound:true }); save(); return true; }
    let event = null;
    if (story.beat === 'ask-word' || story.beat === 'correct-word') { const result = Story.receiveWord(state.data, text, now, state.storyDraft); if (result.ok) { if (result.draft) state.storyDraft = result.draft; event = result; } else { storyPresent({ kind:'story-unknown', text:'ことばを、もう一回きかせて？', sound:'thinking' }); return true; } }
    else if (story.beat === 'confirm-word') { const yes = storyYes(text); if (yes === null) { storyPresent({ kind:'story-unknown', text:'そう？ それとも、ちがう？', candidates:['そう','ちがう'], sound:'thinking' }); return true; } event = Story.confirmWord(state.data, yes, now, state.storyDraft); }
    else if (story.beat === 'classify') { const index = (Story.CATEGORIES.map(item => Story.CATEGORY_LABELS[item]).indexOf(text)); const category = options.category || (index >= 0 ? Story.CATEGORIES[index] : Story.CATEGORIES.find(item => text.includes(Story.CATEGORY_LABELS[item]))); if (!category) { storyPresent({ kind:'story-unknown', text:'食べもの、どうぶつ、あそび、もの、そのほかからえらんでね', candidates:Story.CATEGORIES.map(item => Story.CATEGORY_LABELS[item]), categories:Story.CATEGORIES, sound:'thinking' }); return true; } event = Story.classify(state.data, category, now, state.storyDraft); }
    else if (story.beat === 'stumble') { const yes = storyYes(text); if (yes === null) { storyPresent({ kind:'story-unknown', text:'そう？ それとも、ちがう？', candidates:['そう','ちがう'], sound:'thinking' }); return true; } event = Story.correct(state.data, yes, now, state.storyDraft); }
    else if (story.beat === 'recall-use') { event = Story.react(state.data, now); }
    else return false;
    if (event) { if (event.kind === 'seed') { wordTrick(state.storyDraft?.category); state.storyDraft = null; } storyPresent(event); save(); updateScreen(); if (event.kind === 'memory') state.storyDraft = null; }
    return true;
  }
  function startConversationTheme(themeId = '') {
    if (!state.data || state.echoSession || companionActive() || twoPetActive() || twoPetIntroductionPending() || state.game || state.director || document.hidden || Life.isSafetyPaused(state.data)) return false;
    if (Ritual && Ritual.isDrowsy && Ritual.isDrowsy(state.data, activePetId(), new Date())) return false;  /* 寝ぼけている子は「ん…」だけ。質問を始めると儀式が止まる */
    cancelEcho();
    const director = Brain.startTheme(state.data, new Date(), themeId); if (!director || !director.question) return false;
    state.director = director; window.clearTimeout(state.directorTimer); state.directorTimer = window.setTimeout(() => { if (state.director === director) { hideQuestion(); bubble('また、おはなししようね'); setState(state.data.energy < 30 ? 'sleepy' : 'normal', 0); } }, 30000);
    noteInteraction(); bubble(director.question.question); renderQuestion(director.question); setState('listening', 0); playPetSound('thinking'); return true;
  }
  function applyQuestionReply(reply) {
    if (reply.safety) { pauseForSafety(); state.director = null; hideQuestion(); answer(reply.text, { id:reply.id, soundKind:'danger', forcePetSound:true }); return; }
    if (reply.value && (reply.intent === 'questionNext' || reply.intent === 'questionDone')) Life.recordQuestion(state.data, state.director && state.director.themeId, reply.value, new Date(), { type:reply.answeredQuestionType, id:reply.answeredQuestionId, rawValue:reply.recognizedText });
    if (Week && reply.answeredQuestionType === 'word' && reply.recognizedText) Week.captureFact(state.data, reply.recognizedText, 'word', 'question', new Date());
    if (Week && reply.done && state.data.weekProgress && state.data.weekProgress.dailyBeat === 'question') { Week.advanceBeat(state.data, 'activity'); const activity = Week.DAILY_ACTIVITIES[(state.data.weekProgress.dayIndex || 1) - 1] || Week.DAILY_ACTIVITIES[0]; if (activity) { window.setTimeout(() => { if (!document.hidden && !state.echoSession && !state.game) { bubble(activity.intro || `${activity.title}、しよう`); playPetSound(activity.sound || 'play'); speak(activity.intro || `${activity.title}、しよう`, activity.sound || 'play'); updateScreen(); } }, 700); } }
    if (reply.done || reply.safety) hideQuestion(); else if (reply.nextQuestion) { renderQuestion(reply.nextQuestion); window.clearTimeout(state.directorTimer); state.directorTimer = window.setTimeout(() => { hideQuestion(); bubble('また、おはなししようね'); }, 30000); }
    Life.applyAction(state.data, 'talk'); if (!companionAction('talk')) answer(reply.text, { id:reply.id, soundKind:reply.soundKind || (reply.safety ? 'danger' : 'normal'), forcePetSound:true }); generationOnOpen();
  }
  function handleMessage(value, options = {}) {
    if (stageAsleep()) return; if (Ritual && Ritual.isDrowsy && Ritual.isDrowsy(state.data, activePetId(), new Date())) { $('message-input').value = ''; bubble(Ritual.phrases.drowsy); setState('sleepy', 1200); return; } if (twoPetActive()) cancelTwoPetMoment('conversation');
    holdConversation();
    const text = clean(value); const alternatives = Array.isArray(options.alternatives) ? options.alternatives : text ? [text] : [];
    noteInteraction(); sulkTalkSoon(); if (state.recognizing) stopRecognition();
    if (text && !options.fromCandidate) { $('recognized-text').textContent = `「${text}」って、きこえたよ`; $('recognized-text').hidden = false; }
    if (Story && state.data && Story.isActive(state.data) && state.data.bondStory.beat !== 'paused') { const storyHandled = handleStoryInput(text, options); if (storyHandled || ['ask-word','confirm-word','classify','stumble','correct-word','recall-use'].includes(state.data.bondStory.beat)) { $('message-input').value = ''; return; } if (storyNoteUnrelated()) { $('message-input').value = ''; return; } }
    if (state.director) {
      setState('thinking', 500); const director = state.director; const reply = Brain.answerQuestion(director, alternatives, state.data, new Date());
      const interruptToken = state.manualInterruptToken; window.setTimeout(() => { if (interruptToken === state.manualInterruptToken && !state.echoSession) applyQuestionReply(reply); }, 220); $('message-input').value = ''; return;
    }
    if (!text) { bubble('きこえなかった。文字でもいいよ'); playPetSound('sad'); setState('sad'); return; }
    setState('thinking', 700); bubble('んーっと…');
    const interruptToken = ++state.manualInterruptToken; setTimeout(() => { if (interruptToken !== state.manualInterruptToken || state.echoSession) return; const reply = getReply(text); if (reply.safety) pauseForSafety(); if (Week && reply.memoryHit && reply.memoryHit.value && !reply.safety) Week.captureFact(state.data, reply.memoryHit.value, reply.memoryHit.type || 'word', 'conversation', new Date()); Life.applyAction(state.data, 'talk'); if (!(reply.intent === 'goodnight' && !reply.safety && tryRitualTuckIn()) && !companionAction('talk')) answer(reply.text, { id: reply.id, soundKind: reply.safety ? 'danger' : 'normal' }); generationOnOpen(); }, 500);
    $('message-input').value = '';
  }
  function performTouch(kind) {
    if (stageAsleep()) return; performTouchCore(kind); if (kind === 'stroke' || kind === 'tap') tryRitualWake(); if (kind === 'stroke' || kind === 'tap') noteSulkCare(); generationOnOpen();
  }
  function performTouchCore(kind) {
    if (stageAsleep()) return; if (twoPetActive()) { noteTwoPetAction(kind); return; }
    if (kind==='stroke'||kind==='hold') practice('cuddle');
    const reply = Brain.touchReply(kind, state.data.lastReplies); Life.applyAction(state.data, kind); noteTwoPetCare(kind); noteTwoPetAction(kind); state.data.lastReplies = [...state.data.lastReplies, reply.id].slice(-12); noteInteraction(); if (companionAction(kind)) { setSeen(); updateScreen(); return; } const storyEvent = storyNoteUnrelated(); if (!storyEvent) { bubble(reply.text); setState(kind === 'hold' || kind === 'stroke' ? 'happy' : 'happy'); playPetSound(kind === 'hold' ? 'normal' : 'happy'); speak(reply.text, kind === 'hold' ? 'normal' : 'happy'); } setSeen(); updateScreen();
  }
  /* --- ぷにの居場所（data-spot 0〜8。0,1,2＝奥／3,4,5＝中／6,7,8＝手前）。見た目は styles.css 担当 --- */

  function puniSpotRow(spot) { return Math.floor(Math.max(0, Math.min(8, Math.round(Number(spot)) || 0)) / 3); }
  function nextPuniSpot(current) { const spot = Math.max(0, Math.min(8, Math.round(Number(current)) || 0)); const rows = [0,1,2].filter(row => row !== puniSpotRow(spot)); const row = rows[Math.floor(Math.random() * rows.length)]; return row * 3 + Math.floor(Math.random() * 3); }
  function puniWanderBlocked() { const puni = $('puni'); return Boolean(!state.data || document.hidden || stageAsleep() || (Life && Life.isQuietTime && Life.isQuietTime(new Date())) || (puni && (puni.dataset.hide || puni.dataset.front === 'true' || puni.dataset.puniSleep === 'true'))); }
  function schedulePuniWander() { window.clearTimeout(state.puniWanderTimer); const delay = 12000 + Math.floor(Math.random() * 8000); state.puniWanderTimer = window.setTimeout(() => { state.puniWanderTimer = null; const puni = $('puni'); if (puni && !puniWanderBlocked()) puni.dataset.spot = String(nextPuniSpot(puni.dataset.spot)); schedulePuniWander(); }, delay); }
  function handlePuniPoke() { if ($('puni') && $('puni').dataset.puniSleep === 'true') return; const puni = $('puni'); if (!puni) return; window.clearTimeout(handlePuniPoke.timer); puni.dataset.poke = 'true'; playPetSound('puni'); handlePuniPoke.timer = window.setTimeout(() => { const p = $('puni'); if (p) delete p.dataset.poke; }, 600); puni.dataset.spot = String(nextPuniSpot(puni.dataset.spot)); schedulePuniWander(); }
  function handleSleepyPetTouch(petNode) { if (!petNode || petNode.dataset.state !== 'sleepy') return; petNode.dataset.doze = 'true'; window.clearTimeout(handleSleepyPetTouch.timer); handleSleepyPetTouch.timer = window.setTimeout(() => { if (petNode && petNode.dataset.state === 'sleepy') delete petNode.dataset.doze; }, 2000); }
  function bindEarlyWakeTap(node, petId) {
    let down = null;
    node.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.isPrimary === false) return;
      if (!Ritual || !petAsleep(petId) || !Ritual.canWakeEarly(state.data, petId, new Date())) { bindEarlyWakeTap.last = null; return; }
      down = {id:event.pointerId, at:Date.now(), x:event.clientX, y:event.clientY};
    });
    node.addEventListener('pointercancel', () => { down = null; bindEarlyWakeTap.last = null; });
    node.addEventListener('pointerup', event => {
      if (!down || down.id !== event.pointerId) return;
      const press = down; down = null;
      const now = Date.now();
      if (now - press.at > 400 || Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 20 || ritualAcceptBlocked({allowTextMode:true, allowStoryWaiting:true})) { bindEarlyWakeTap.last = null; return; }
      const last = bindEarlyWakeTap.last;
      bindEarlyWakeTap.last = {petId, at:now};
      if (!last || last.petId !== petId || now - last.at > 800 || now < last.at) return;
      bindEarlyWakeTap.last = null;
      if (!Ritual.wakeEarly(state.data, petId, new Date(now))) return;
      delete node.dataset.doze;
      save(); puniWakeCheck(); updateScreen();
      setPetState(petId, 'happy');
      showPetBubble(petId, 'おはよう'); playPetSound('happy');
    });
  }
  function openPlayMenu() { if (stageAsleep()) return; if (!state.data || state.echoSession || state.game || Life.isSafetyPaused(state.data)) return; cancelTwoPetMoment('play-menu'); cancelCompanionMoment(); $('play-menu-dialog').showModal(); }
  function openEchoPetMenu() { $('play-menu-dialog').close(); ['pet-1','pet-2'].forEach((id, index) => { const sleeping = petSleepingNow(id); const button = $(`echo-pet-${index + 1}-button`); const label = $(`echo-pet-${index + 1}-name`); if (button) button.disabled = sleeping; if (label) label.textContent = `${petInfo(id).name}${sleeping ? '（ねてるよ）' : ''}`; }); const bothButton = $('echo-pet-both-button'); if (bothButton) bothButton.disabled = petSleepingNow('pet-1') || petSleepingNow('pet-2'); $('echo-pet-note').textContent=state.data.echoModeEnabled===true?'まねする子をえらんでね':'おとなと設定してね'; $('echo-pet-dialog').showModal(); }
  function startManualEcho(petId) { $('echo-pet-dialog').close(); if (state.data.echoModeEnabled!==true) { showToast('おとなと設定してね'); return; } startEchoSession('manual',petId); }
  function care(action) {
    if (action === 'sleep' && stageAsleep() && state.data && !state.data.puniAsleep) { puniYawnThenSleep(); return; }
    if (stageAsleep()) return;
    if (action === 'sleep' && teethBeforeSleep()) return;
    if (action === 'sleep') musicStop();   if (action === 'pet' || action === 'stroke') { performTouch('stroke'); return; }
    if (action === 'play') { if (twoPetActive()) { noteTwoPetAction('play'); return; } openPlayMenu(); return; }
    if (action === 'sleep') { if (tryRitualTuckIn()) return; if (twoPetActive()) { noteTwoPetAction('sleep'); return; } Life.applyAction(state.data, 'sleep'); noteTwoPetCare('sleep'); noteTwoPetAction('sleep'); noteInteraction(); if (companionAction('sleep')) { setSeen(); updateScreen(); return; } const storyEvent = storyNoteUnrelated(); if (!storyEvent) { bubble('おやすみ。すやすや'); setState('sleepy', 2500); playPetSound('sleepy'); speak('おやすみ。すやすや', 'sleepy'); } setSeen(); updateScreen(); generationOnOpen(); }
  }

  function puniYawnThenSleep() { const puni = $('puni'); if (!puni) return; puni.dataset.puniYawn = 'true'; window.clearTimeout(state.puniWanderTimer); window.setTimeout(() => { const p = $('puni'); if (p) delete p.dataset.puniYawn; if (!state.data) return; state.data.puniAsleep = true; save(); if (p) p.dataset.puniSleep = 'true'; }, 1200); }
  function puniWakeCheck() { if (!state.data || !state.data.puniAsleep) return; if (petAsleep('pet-2', new Date())) { const p = $('puni'); if (p && p.dataset.puniSleep !== 'true') { p.dataset.puniSleep = 'true'; window.clearTimeout(state.puniWanderTimer); } return; } state.data.puniAsleep = false; save(); const puni = $('puni'); if (puni) delete puni.dataset.puniSleep; schedulePuniWander(); }
  function moveGameTarget() { const board = $('game-board'); const target = $('game-target'); const maxX = Math.max(10, board.clientWidth - 78); const maxY = Math.max(10, board.clientHeight - 78); target.style.left = `${10 + Math.floor(Math.random() * maxX)}px`; target.style.top = `${10 + Math.floor(Math.random() * maxY)}px`; }
  /* 2026-09-05 利用者の実機報告：8回目でとろけたぷにが次の遊びでもとろけたままだった。始めるときと終わるときに元の姿へ戻す */
  function resetGameTarget() { const target = $('game-target'); if (!target) return; delete target.dataset.melt; target.disabled = false; }
  function finishMiniGame(reason = 'done') { if (!state.game) return; resetGameTarget(); const score = state.game.score; const gameName = state.game.name || 'ぷにをつかまえる'; const endText = state.game.end || 'いっしょにできたね'; const soundKind = state.game.sound || (score >= 8 ? 'happy' : 'play'); window.clearInterval(state.game.timer); state.game = null; $('game-panel').hidden = true; Life.applyGameResult(state.data, score, new Date()); if (Week) { Week.capturePlay(state.data, gameName, score, new Date()); if (state.data.weekProgress && state.data.weekProgress.dailyBeat === 'activity') Week.advanceBeat(state.data, 'callback'); } const text = endText; stopPetAudio(); if (!companionAction('play')) { bubble(reason === 'time' ? `${text}。またあそぼう` : text); setState(score >= 8 ? 'happy' : 'normal'); playPetSound(soundKind); speak(text, soundKind); } noteSulkCare(); generationOnOpen(); setSeen(); updateScreen(); }
  function startMiniGame() { if (stageAsleep()) return; if (state.game) return; cancelTwoPetMoment('mini-game'); cancelEcho(); noteInteraction(); storyNoteUnrelated(); const activity = Week && (!Story || !Story.isActive(state.data)) ? Week.nextActivity(state.data, new Date()) : null; state.game = { score:0, left:15, timer:null, token:Date.now(), name:activity ? activity.name : 'ぷにをつかまえる', end:activity ? activity.end : 'いっしょにできたね', sound:activity ? activity.sound : 'play' }; $('game-title').textContent = 'ぷにをつかまえる'; $('game-score').textContent = '0'; $('game-time').textContent = '15'; $('game-status').textContent = activity ? (activity.intro || 'ぷにをおしてね') : 'ぷにをおしてね'; $('game-panel').hidden = false; resetGameTarget(); moveGameTarget(); state.game.timer = window.setInterval(() => { if (!state.game) return; state.game.left -= 1; $('game-time').textContent = String(state.game.left); if (state.game.left <= 0) finishMiniGame('time'); }, 1000); $('game-target').focus(); setState('happy', 0); }
  function scoreGameTarget() { if (!state.game || state.game.score >= 8) return; state.game.score += 1; practice('bounce'); $('game-score').textContent = String(state.game.score); if (state.game.score >= 8) { $('game-status').textContent = 'とろ〜ん……'; const token = state.game.token; const target = $('game-target'); target.dataset.melt = 'true'; target.disabled = true; playPetSound('quiet'); window.clearInterval(state.game.timer); window.setTimeout(() => { if (state.game && state.game.token === token) finishMiniGame('done'); }, 3000); return; } $('game-status').textContent = 'つかまえた！'; playPetSound('play'); moveGameTarget(); }
  function startRecognition() {
    if (stageAsleep()) return; if (!state.data.speechInputEnabled) { showTextEntry('音声入力はオフだよ。文字でどうぞ'); return; }
    if (!Recognition) { showTextEntry('音声がきこえないときは、文字でどうぞ'); return; }
    try {
      if (!state.recognition) { state.recognition = new Recognition(); state.recognition.lang = 'ja-JP'; state.recognition.interimResults = false; state.recognition.maxAlternatives = 5; state.recognition.onresult = event => { if (!state.recognizing || state.echoSession) return; state.recognitionHadResult = true; const alternatives = Array.from(event.results[0] || []).slice(0, 5).map(item => item.transcript); const selected = alternatives[0] || ''; handleMessage(selected, { alternatives }); }; state.recognition.onerror = () => { state.recognitionHadResult = true; stopRecognition(); if (state.director) handleMessage('', { empty:true }); else { bubble('きこえなかった。文字でもいいよ'); showTextEntry('きこえなかった。文字でもいいよ'); playPetSound('sad'); setState('sad'); } }; state.recognition.onend = () => { state.recognizing = false; $('talk-button').classList.remove('is-listening'); $('talk-button').innerHTML = '<span aria-hidden="true">●</span>おはなし'; if (!state.recognitionHadResult && state.director) handleMessage('', { empty:true }); state.recognitionHadResult = true; if (pet.dataset.state === 'listening') setState('normal', 0); }; }
      state.recognitionHadResult = false; state.recognizing = true; $('talk-button').classList.add('is-listening'); $('talk-button').innerHTML = '<span aria-hidden="true">●</span>きいてるよ'; setState('listening', 0); bubble('おはなし、きくよ'); state.recognition.start();
    } catch (_) { stopRecognition(); showTextEntry('文字でおはなししよう'); }
  }
  function stopRecognition() { if (!state.recognizing) return; try { state.recognition.stop(); } catch (_) {} state.recognizing = false; $('talk-button').classList.remove('is-listening'); $('talk-button').innerHTML = '<span aria-hidden="true">●</span>おはなし'; }
  function toggleTextEntry(open) { $('text-entry').hidden = !open; $('keyboard-toggle').setAttribute('aria-pressed', String(open)); $('keyboard-toggle').setAttribute('aria-label', open ? '文字入力を閉じる' : '文字入力を開く'); if (open) $('message-input').focus(); }
  function showTextEntry(message) { toggleTextEntry(true); $('input-hint').textContent = message || 'ことばを入力してね'; }
  async function setCamera(enabled) {
    state.data.cameraEnabled = enabled;
    if (!enabled) { stopCamera(); save(); updateScreen(); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { $('camera-toggle').checked = false; state.data.cameraEnabled = false; $('camera-message').textContent = 'この端末ではカメラを使えません。'; $('camera-box').hidden = false; save(); return; }
    try { state.cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode:'user' }, audio:false }); $('camera-video').srcObject = state.cameraStream; $('camera-message').textContent = 'カメラの映像は保存されません。'; $('camera-box').hidden = false; save(); }
    catch (_) { state.data.cameraEnabled = false; $('camera-toggle').checked = false; $('camera-message').textContent = 'カメラは使わなくても、ぜんぶ遊べるよ。'; $('camera-box').hidden = false; save(); }
  }
  function stopCamera() { if (state.cameraStream) state.cameraStream.getTracks().forEach(track => track.stop()); state.cameraStream = null; $('camera-video').srcObject = null; $('camera-box').hidden = true; }

  function photoEnabled() { return Boolean(state.data && state.data.photoFrameEnabled === true); }
  function refreshPhotoWall() {
    const enabled = photoEnabled();
    $('photo-frame-toggle').checked = enabled;
    $('play-photo-button').hidden = !enabled;  /* 保護者がオフの間は、遊びカードも壁の額も出さない */
    const wall = $('photo-frame-wall');
    wall.hidden = !enabled;
    const engine = state.photoEngine;
    if (!enabled || !engine) { $('photo-count').textContent = `写真 0/${PHOTO_MAX}枚`; return Promise.resolve(); }
    return engine.list().then(photos => {
      if (!state.data) return;
      state.photoList = photos;
      $('photo-count').textContent = `写真 ${photos.length}/${PHOTO_MAX}枚`;
      const signature = photos.map(photo => photo.id).join(',');
      if (wall.dataset.signature === signature) return;
      wall.dataset.signature = signature;
      wall.replaceChildren();
      photos.forEach(photo => {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'wall-photo';
        button.setAttribute('aria-label', 'かべのしゃしん'); button.dataset.photoId = photo.id;
        const image = document.createElement('img');
        image.src = photo.dataUrl; image.alt = '';
        button.appendChild(image); wall.appendChild(button);
      });
    }).catch(() => {});
  }
  /* 撮った写真を見せるとき video を枠から外すので、getElementById では二度と見つからない。最初に掴んだ要素を使い回す（2026-10-03：2枚目から撮れなかった不具合） */
  function photoVideo() { if (!state.photoVideoNode) state.photoVideoNode = $('photo-video'); return state.photoVideoNode; }
  function renderPhotoPreview(dataUrl) {
    const slot = $('photo-view-slot');
    const video = photoVideo();  /* 枠を空にする前に掴む（空にしたあとでは見つからない） */
    slot.replaceChildren();
    if (!dataUrl) { if (video) slot.appendChild(video); return; }
    const image = document.createElement('img');
    image.src = dataUrl; image.alt = 'とったしゃしん';
    slot.appendChild(image);
  }
  function closePhotoSession() {
    if (state.photoEngine) state.photoEngine.stopCamera();  /* 撮り終えたら・やめたらすぐカメラを止める */
    state.photoCapture = null;
    $('photo-session').hidden = true;
    $('photo-capture').hidden = false;
    $('photo-retry').hidden = true;
    $('photo-keep').hidden = true;
    $('photo-message').textContent = 'うつしたいものを うつしてね';
    renderPhotoPreview(null);
  }
  function startPhotoSession() {
    if (stageAsleep() || !state.data || Life.isSafetyPaused(state.data) || state.echoSession || state.game || !state.photoEngine) return;
    state.photoEngine.count().then(count => {
      if (!state.data) return;
      if (count >= PHOTO_MAX) { bubble(PHOTO_LIMIT_HINT); setState('thinking', 1800); openLatestPhotoViewer(); return; }  /* 7枚目は「はがしてから」で、はがす画面へ */
      openPhotoSession();
    }).catch(() => openPhotoSession());
  }
  function openPhotoSession() {
    cancelTwoPetMoment('photo'); cancelCompanionMoment(); cancelEcho(); noteInteraction();
    $('photo-session').hidden = false;
    $('photo-message').textContent = 'カメラをじゅんびしています';
    state.photoEngine.startCamera(photoVideo()).then(result => {
      if (!state.data) { closePhotoSession(); return; }
      if (!result.ok) { closePhotoSession(); bubble(PHOTO_CAMERA_HINT); playPetSound('sad'); setState('sad'); return; }  /* 拒否・非対応でもふつうに戻る */
      $('photo-message').textContent = '「うつす」をおしてね';
    }).catch(() => { closePhotoSession(); bubble(PHOTO_CAMERA_HINT); });
  }
  function takePhoto() {
    const engine = state.photoEngine;
    if (!engine || state.photoCapture || $('photo-session').hidden) return;
    const result = engine.capture(photoVideo());
    if (!result.ok) { $('photo-message').textContent = 'うつせなかった。もういちど おしてね'; return; }
    engine.stopCamera();  /* 撮ったらすぐカメラを止める（映像を溜めない） */
    state.photoCapture = result.dataUrl;
    renderPhotoPreview(result.dataUrl);
    $('photo-capture').hidden = true;
    $('photo-retry').hidden = false;
    $('photo-keep').hidden = false;
    $('photo-message').textContent = 'この1まいを かざる？';
  }
  function retakePhoto() {
    const engine = state.photoEngine;
    if (!engine) return;
    state.photoCapture = null;
    renderPhotoPreview(null);
    $('photo-capture').hidden = true;
    $('photo-retry').hidden = true;
    $('photo-keep').hidden = true;
    $('photo-message').textContent = 'カメラをじゅんびしています';
    engine.startCamera(photoVideo()).then(result => {
      if (!result.ok) { closePhotoSession(); bubble(PHOTO_CAMERA_HINT); playPetSound('sad'); return; }
      $('photo-capture').hidden = false;
      $('photo-message').textContent = '「うつす」をおしてね';
    }).catch(() => { closePhotoSession(); bubble(PHOTO_CAMERA_HINT); });
  }
  function keepPhoto() {
    const engine = state.photoEngine;
    const dataUrl = state.photoCapture;
    if (!engine || !dataUrl) return;
    const owner=activeProfileId();
    engine.save(dataUrl).then(result => {
      if (!state.data) return;
      if (!result.ok) {
        closePhotoSession();
        if (result.reason === 'limit') { bubble(PHOTO_LIMIT_HINT); setState('thinking', 1800); }
        else { bubble('かざれなかった。また ためしてね'); playPetSound('sad'); setState('sad'); }
        return;
      }
      closePhotoSession();
      if(owner===activeProfileId()) practice('pose');
      refreshPhotoWall();
      /* 貼った直後：主役の子を happy にして、名前の入った定型の一声だけ（写真の中身には触れない。静音時間は音を出さない） */
      const phrase = `${petInfo(activePetId()).name}の しゃしん！ かざっておくね`;
      bubble(phrase);
      setState('happy', 1800);
      playPetSound('happy');
      if (!Life.isQuietTime(new Date())) speak(phrase, 'happy');
      setSeen(); updateScreen();
    });
  }
  function openPhotoViewer(photo) {
    if (!photo) return;
    state.photoViewId = photo.id;
    const body = $('photo-view-body');
    body.replaceChildren();
    const image = document.createElement('img');
    image.src = photo.dataUrl; image.alt = 'かべのしゃしん';
    body.appendChild(image);
    const dialog = $('photo-view-dialog');
    if (!dialog.open) dialog.showModal();
  }
  function openLatestPhotoViewer() {
    const list = Array.isArray(state.photoList) ? state.photoList : [];
    openPhotoViewer(list[list.length - 1]);
  }
  function peelPhoto() {
    const engine = state.photoEngine;
    const id = state.photoViewId;
    const dialog = $('photo-view-dialog');
    if (!engine || !id) { if (dialog.open) dialog.close(); return; }
    engine.remove(id).then(result => {
      state.photoViewId = '';
      if (dialog.open) dialog.close();
      if (!result.ok) { showToast('はがせなかった。もういちど ためしてね'); return; }
      refreshPhotoWall();
      showToast('しゃしんを はがしたよ');
    });
  }




  function micPermissionState() {
    if (!state.voice || typeof state.voice.micPermissionState !== 'function') return Promise.resolve('prompt');
    return Promise.resolve(state.voice.micPermissionState()).catch(() => 'prompt');
  }
  /* ミニペット（ろくおんの再生ボタンと前置きの画面）。本物の .pet から data-life・data-white・--pet-hue を写して、
     世代交代・色替えに同じ見た目でついていく */
  function syncMiniPet(node, petId) {
    if (!node) return;
    const source = petNode(petId);
    ['life', 'adult', 'white'].forEach(key => {
      const value = source && source.dataset[key];
      if (value) node.dataset[key] = value; else delete node.dataset[key];
    });
    const hue = source ? source.style.getPropertyValue('--pet-hue') : '';
    if (hue) node.style.setProperty('--pet-hue', hue); else node.style.removeProperty('--pet-hue');
  }
  let micGateSettle = null;
  let micGateResult = 'cancel';
  function micGateOnClose() { const settle = micGateSettle; micGateSettle = null; if (settle) settle(micGateResult); micGateResult = 'cancel'; }
  function hideMicGate() { const gate = $('mic-gate'); if (gate && gate.open) gate.close(); else micGateOnClose(); }
  /* 前置き（mode='ask'）は👍で「approved」・ブロック中の絵（mode='denied'）はとじるで「denied」。
     どちらも閉じるまで待って、その結果を返す（画面が裏に回ったら「cancel」） */
  function micGate(kind, mode) {
    const gate = $('mic-gate');
    if (!gate || typeof gate.showModal !== 'function') return Promise.resolve(mode === 'denied' ? 'denied' : 'granted');
    gate.dataset.kind = kind; gate.dataset.mode = mode;
    syncMiniPet($('mic-gate-pet'), visualPetId());
    micGateResult = 'cancel';
    gate.showModal();
    const autoCancel = window.setTimeout(() => { micGateResult = 'cancel'; hideMicGate(); }, 120000);  /* 誰も来なければ、呼ばないまま静かに引っ込める */
    return new Promise(resolve => { micGateSettle = value => { window.clearTimeout(autoCancel); resolve(value); }; });
  }
  async function micGateCheck(kind) {
    state.micAsking = false;
    const permission = await micPermissionState();
    if (permission === 'granted') return 'granted';
    if (permission === 'denied') { speak('おうちのひとに みせてね', 'sad'); return micGate(kind, 'denied'); }  /* speak は音モード「文字だけ」では何も言わない */
    speak('おうちのひとと いっしょに おしてね', 'call');
    const answer = await micGate(kind, 'ask');
    state.micAsking = answer === 'approved';  /* このあと Chrome の許可の画面が出る */
    return answer;
  }


  function radioEnabled() { return Boolean(state.data && state.data.radioPlayEnabled === true); }
  /* ほかの仕組み（まねっこ・なかよし場面・2匹場面・困りごと）がラジカセくんと重ならないための印 */
  function radioBusy() { const dialog = $('radio-dialog'); return Boolean(state.radioRecording || state.radioPlaying || (dialog && dialog.open)); }
  const audioWaitDisplays = new Map();
  function audioWaitDisplay(id, waiting, label = '') {
    const node = $(id); if (!node) return;
    const previous = audioWaitDisplays.get(id);
    if (previous && (!waiting || previous.label !== label)) { window.clearInterval(previous.timer); audioWaitDisplays.delete(id); }
    node.dataset.waiting = String(waiting);
    node.setAttribute('aria-busy', String(waiting));
    if (!waiting) return;
    let entry = audioWaitDisplays.get(id);
    if (!entry) {
      entry = { label, startedAt:Date.now(), timer:null };
      entry.timer = window.setInterval(() => { node.textContent = `${label}（${Math.floor((Date.now() - entry.startedAt) / 1000)}びょう）`; }, 1000);
      audioWaitDisplays.set(id, entry);
    }
    node.textContent = `${label}（${Math.floor((Date.now() - entry.startedAt) / 1000)}びょう）`;
  }
  function radioFace(name) {
    const dialog = $('radio-dialog'); if (dialog) dialog.dataset.radio = name;
    if (name === 'preparing' || name === 'playing' || name === 'normal') $('radio-record-button').disabled = name !== 'normal';
    audioWaitDisplay('radio-message', name === 'waiting' || name === 'preparing', name === 'waiting' ? 'マイクを じゅんびちゅう' : 'こえを じゅんびちゅう');
  }
  async function refreshRadioPanel() {
    const clip = state.radioEngine ? await state.radioEngine.load() : null;
    state.radioClip = clip;
    const has = Boolean(clip);
    ['radio-play-normal','radio-play-poko','radio-play-fuwa'].forEach(id => { const button = $(id); if (button) button.disabled = !has || state.radioRecording; });
    syncMiniPet($('radio-poko-face'), 'pet-1'); syncMiniPet($('radio-fuwa-face'), 'pet-2');  /* 再生ボタンのぽこ・ふわは「いまの姿」の絵 */
    return clip;
  }

  function radioRecordButtonVisual(recording) {
    const button = $('radio-record-button');
    if (!button) return;
    button.textContent = recording ? '■' : '●';
    button.setAttribute('aria-label', recording ? 'とめる' : 'ろくおん');
  }
  function stopRadioActivities() {
    audioWaitDisplay('radio-message', false);
    hideMicGate();  /* 前置きの画面が出ているときに閉じられたら、待ちごと取りやめる */
    window.clearInterval(state.radioCountdownTimer); state.radioCountdownTimer = null;
    if (state.radioRecording || state.radioPlaying) { if (state.voice) { state.voice.stopRecording(); state.voice.stopPlayback(); } }
    state.radioRecording = false; state.radioPlaying = false; state.radioPlayToken += 1;
    const dialog = $('radio-dialog');
    if (dialog && dialog.open) { radioFace('normal'); $('radio-timer').hidden = true; radioRecordButtonVisual(false); $('radio-record-button').disabled = false; $('radio-close').disabled = false; refreshRadioPanel(); }
  }
  function openRadioPlay() {
    if (stageAsleep() || !state.data || Life.isSafetyPaused(state.data) || state.echoSession || state.game || !radioEnabled()) return;
    cancelTwoPetMoment('radio'); cancelCompanionMoment(); cancelEcho(); noteInteraction();
    if (state.voice) state.voice.stopPlayback();
    state.radioRecording = false; state.radioPlaying = false; state.radioPlayToken += 1;
    window.clearInterval(state.radioCountdownTimer); state.radioCountdownTimer = null;
    radioFace('normal');
    $('radio-timer').hidden = true;
    radioRecordButtonVisual(false);
    $('radio-record-button').disabled = false;
    $('radio-close').disabled = false;
    $('radio-message').textContent = 'ろくおんしてあそんでね';
    const dialog = $('radio-dialog');
    if (!dialog.open) dialog.showModal();
    refreshRadioPanel();
  }
  function closeRadioPlay() {
    stopRadioActivities();  /* 録音中に閉じたらその録音は捨てる（前の録音を残す）。再生中なら止める */
    const dialog = $('radio-dialog');
    if (dialog.open) dialog.close();
  }
  async function runRadioRecord() {
    if (!state.voice || state.radioRecording || state.radioPlaying) return;

    const gate = await micGateCheck('radio');
    if (gate !== 'granted' && gate !== 'approved') return;
    musicStop();  /* ろくおんの録音を始めたら音楽を止める（マイクが音楽を拾うため） */
    state.radioRecording = true;

    radioFace('waiting');
    $('radio-record-button').disabled = true;
    $('radio-close').disabled = true;
    radioRecordButtonVisual(false);
    $('radio-timer').hidden = true;
    $('radio-message').textContent = 'マイクの きょかをまってね';
    ['radio-play-normal','radio-play-poko','radio-play-fuwa'].forEach(id => { $(id).disabled = true; });
    let recordStartedAt = 0;
    const updateRemaining = () => {
      const timerNode = $('radio-timer');
      if (!timerNode || !recordStartedAt) return;
      const totalSeconds = RadioBox ? RadioBox.MAX_DURATION_MS / 1000 : 30;
      const remain = RadioBox && RadioBox.remainingSeconds ? RadioBox.remainingSeconds(Date.now() - recordStartedAt) : 30;
      timerNode.hidden = false;
      const arc = $('radio-timer-arc');
      if (arc) arc.style.strokeDashoffset = String(2 * Math.PI * 26 * (1 - Math.max(0, Math.min(totalSeconds, remain)) / totalSeconds));
      const label = $('radio-remaining');
      if (label) label.textContent = String(remain);
    };
    window.clearInterval(state.radioCountdownTimer);
    state.radioCountdownTimer = null;
    const result = await state.voice.recordRadio({
      permissionTimeoutMs: micPermissionTimeout(gate),
      onStart:() => {
        recordStartedAt = Date.now();
        radioFace('recording');
        $('radio-record-button').disabled = false;
        $('radio-close').disabled = false;
        radioRecordButtonVisual(true);
        $('radio-message').textContent = 'ろくおんちゅう… はなしてね';
        updateRemaining();
        window.clearInterval(state.radioCountdownTimer);
        state.radioCountdownTimer = window.setInterval(updateRemaining, 200);
      },
      onStop:() => { window.clearInterval(state.radioCountdownTimer); state.radioCountdownTimer = null; $('radio-timer').hidden = true; radioFace('normal'); radioRecordButtonVisual(false); $('radio-record-button').disabled = false; $('radio-close').disabled = false; }
    });
    window.clearInterval(state.radioCountdownTimer); state.radioCountdownTimer = null;
    state.radioRecording = false;
    $('radio-timer').hidden = true;
    radioFace('normal');
    radioRecordButtonVisual(false);
    $('radio-record-button').disabled = false;
    $('radio-close').disabled = false;
    if (!result.ok) {
      /* マイクが使えない・許されなかった → 「マイクが つかえないみたい」と出て、何も壊れない */
      $('radio-message').textContent = result.reason === 'denied' || result.reason === 'unsupported' ? RADIO_MIC_HINT : result.reason === 'busy' ? 'いまは ろくおん できないよ' : 'もういちど おしてね';
      await refreshRadioPanel();
      return;
    }
    const verdict = RadioBox ? RadioBox.radioVerdict({ durationMs:result.durationMs, bytes:result.blob.size, mimeType:result.blob.type }) : { ok:false, reason:'unsupported' };
    if (!verdict.ok) {
      /* 1秒未満で止めた録音は残さない。前の録音はそのまま残る */
      $('radio-message').textContent = verdict.reason === 'too-short' ? 'ちょっと みじかかった。もういちど！' : 'その ろくおんは のこせないよ';
      await refreshRadioPanel();
      return;
    }
    const saved = state.radioEngine ? await state.radioEngine.save({ blob:result.blob, mimeType:result.blob.type, durationMs:result.durationMs, bytes:result.blob.size }) : { ok:false, reason:'save-failed' };
    if (!saved.ok) { $('radio-message').textContent = 'のこせなかった。もういちど ためしてね'; await refreshRadioPanel(); return; }
    $('radio-message').textContent = 'うつったよ！ きいてみてね';
    await refreshRadioPanel();
  }
  /* もう一度押すと止まる。許可待ちの間（まだ録音が始まっていない）に押されたら、要求ごと取り消す */
  function stopRadioRecord() { if (!state.voice) return; if (!state.voice.finishRadioRecording()) state.voice.stopRecording(); }
  async function playRadio(kind) {
    if (!state.voice || state.radioRecording || !$('radio-dialog').open) return;
    const token = ++state.radioPlayToken;
    state.voice.stopPlayback();
    state.radioPlaying = true;
    radioFace('preparing');
    const clip = state.radioClip || await refreshRadioPanel();
    if (token !== state.radioPlayToken || !$('radio-dialog').open) return;
    if (!clip) { state.radioPlaying = false; radioFace('normal'); $('radio-message').textContent = 'まず ろくおんしてね'; return; }
    stopPetAudio();
    if (speechAvailable) window.speechSynthesis.cancel();
    state.voice.stopPlayback();  /* 再生中に別のボタン → 前のを止めて新しい方を流す */
    /* ぽこ・ふわはまねっこと同じ echoTuning の設定で加工。静かな時間は半分の音量（playRadioClip の中） */
    const result = await state.voice.playRadioClip({ blob:clip.blob, clock:clip.source === 'clock', tuning:kind === 'normal' ? null : echoTuning(kind), quiet:Life.isQuietTime(new Date()) });
    if (token !== state.radioPlayToken || state.radioRecording || !$('radio-dialog').open) return;
    if (!result || !result.ok) {
      if (token !== state.radioPlayToken || state.radioRecording) return;
      state.radioPlaying = false; radioFace('normal'); $('radio-message').textContent = result && result.reason === 'prepare-timeout' ? 'じゅんびに じかんが かかったよ。もういちど おしてね' : 'ならせなかった。もういちど おしてね'; return;
    }
    radioFace('playing');
    $('radio-message').textContent = kind === 'normal' ? 'ふつうの こえ' : kind === 'pet-1' ? `${petInfo('pet-1').name}の こえ` : `${petInfo('pet-2').name}の こえ`;
    window.setTimeout(() => { if (token !== state.radioPlayToken || state.radioRecording) return; state.radioPlaying = false; radioFace('normal'); if ($('radio-dialog').open) $('radio-message').textContent = 'もういちど きく？'; }, Math.max(0, Number(result.durationMs) || 0) + 500);
  }

  function musicPlayingId() { return state.musicPlayer ? state.musicPlayer.trackId : ''; }
  /* ♪の揺れ（aria-pressed）・body.music-playing（ぽこ・ふわの揺れ）・カードの光と▶は、全部この1つで描き直す */
  function musicRefresh() {
    const playingId = musicPlayingId();
    const button = $('music-open');
    if (button) button.setAttribute('aria-pressed', playingId ? 'true' : 'false');
    document.body.classList.toggle('music-playing', Boolean(playingId));
    document.querySelectorAll('#music-cards .music-card').forEach(card => {
      const playing = card.dataset.trackId === playingId;
      card.classList.toggle('is-playing', playing);
      card.setAttribute('aria-pressed', String(playing));
    });
  }
  function musicRecordingUi(value = {}) {
    const button = $('music-record-button');
    const remaining = $('music-record-remaining');
    const message = $('music-record-message');
    const recording = Boolean(value.recording || (state.musicRecorder && state.musicRecorder.recording));
    if (button) {
      button.disabled = !recording && (!radioEnabled() || (state.data && state.data.soundMode === 'text'));
      button.textContent = recording ? '■ とめて保存' : '● ラジカセに ろくおん';
      button.setAttribute('aria-label', recording ? 'おんがくの ろくおんを とめて保存' : 'ラジカセに おんがくを ろくおん');
      button.dataset.recording = String(recording);
    }
    const clockButton = $('music-clock-record');
    if (clockButton) clockButton.disabled = recording;
    if (remaining) { remaining.hidden = !recording; remaining.textContent = recording ? `のこり ${Number(value.remainingSeconds) || 0}` : ''; }
    if (message) {
      if (!recording && !radioEnabled()) message.textContent = '保護者設定で「ろくおんあそび」をオンにしてね';
      else if (!recording && state.data && state.data.soundMode === 'text') message.textContent = '音をオンにすると ろくおんできるよ';
      else if (recording && state.musicRecorder?.clockRequested) message.textContent = '時報をろくおんちゅう。最後の鐘で保存するよ';
      else message.textContent = value.message != null && value.message !== '' ? value.message : '30秒まで。前のろくおんと入れかわるよ';
    }
  }
  function cancelMusicRecording(reason = 'cancelled') {
    if (!state.musicRecorder) return Promise.resolve({ ok:false, reason });
    return state.musicRecorder.cancel(reason);
  }
  async function toggleMusicRecording() {
    if (!state.musicRecorder) return;
    if (state.musicRecorder.recording) { await state.musicRecorder.stop(); return; }
    if (!radioEnabled()) { musicRecordingUi({ message:'保護者設定で「ろくおんあそび」をオンにしてね' }); return; }
    if (state.data && state.data.soundMode === 'text') { musicRecordingUi({ message:'音をオンにすると ろくおんできるよ' }); return; }
    if (state.voice) state.voice.stopPlayback();
    const result = await state.musicRecorder.start();
    if (result && !result.ok && result.reason === 'unsupported') musicRecordingUi({ message:'この端末では おんがくを録れないよ' });
  }
  async function recordClockChime(score) {
    if (!state.musicRecorder || state.musicRecorder.recording || state.musicRecorder.clockRequested) return;
    if (!radioEnabled() || state.data.soundMode === 'text') { musicRecordingUi(); return; }
    state.musicRhythm.stop();
    state.voice?.stopPlayback();
    await state.musicRecorder.start(score);
  }
  function musicLearningStop() { if (state.musicLearning) state.musicLearning.stop(); document.body.classList.remove('music-learning-playing'); }
  function musicRhythmActive() { return Boolean(state.musicRhythm && state.musicRhythm.getState && state.musicRhythm.getState().active); }
  function musicLearningActive() { return Boolean(state.musicLearning && (typeof state.musicLearning.isActive === 'function' ? state.musicLearning.isActive() : state.musicLearning.playing)) || musicRhythmActive(); }
  function musicStop() { if (state.musicPlayer) state.musicPlayer.stop(); musicLearningStop(); if (state.musicRhythm) state.musicRhythm.stop(); musicRefresh(); }
  /* 音モードが「文字だけ」のとき：カードは押せるが音は出さず、🔇の絵をふわっと見せる */
  function showMusicMuteHint() {
    const dialog = $('music-dialog');
    if (!dialog) return;
    dialog.dataset.muteHint = 'on';
    window.clearTimeout(state.musicMuteHintTimer);
    state.musicMuteHintTimer = window.setTimeout(() => { delete dialog.dataset.muteHint; }, 1600);
  }
  function pressMusicCard(trackId) {
    if (!state.musicPlayer || !state.data) return;
    const soundOn = state.data.soundMode !== 'text';
    const owner=activeProfileId();
    const pressing=state.musicPlayer.press(trackId, soundOn);
    const token=state.musicPlayer.token;
    pressing.then(result => {
      if (result.playing && result.trackId===trackId) setTimeout(()=>{
        if(owner===activeProfileId() && !document.hidden && musicPlayingId()===trackId &&
           state.musicPlayer.token===token && state.musicPlayer.audio?.currentTime>=2) practice('hum',trackId);
      },3000);
      if (result.muteHint) showMusicMuteHint();
      musicRefresh();
    });
  }
  function buildMusicCards() {
    const box = $('music-cards');
    if (!box || !MusicBox) return;
    box.replaceChildren();
    MusicBox.TRACKS.forEach(track => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'music-card';
      card.dataset.trackId = track.id;
      card.setAttribute('aria-label', track.name);
      const art = document.createElement('span');
      art.className = 'music-card-art';
      art.setAttribute('aria-hidden', 'true');
      art.textContent = track.art;
      const play = document.createElement('span');
      play.className = 'music-card-play';
      play.setAttribute('aria-hidden', 'true');
      play.textContent = '▶';
      const name = document.createElement('span');
      name.className = 'music-card-name';
      name.textContent = track.name;
      card.append(art, play, name);
      card.addEventListener('click', () => pressMusicCard(track.id));
      box.appendChild(card);
    });
  }
  function setMusicMode(mode) {
    const learn = mode === 'learn';
    const rhythm = mode === 'rhythm';
    const wasRhythm = $('music-rhythm-mode')?.getAttribute('aria-selected') === 'true';
    const wasLearn = $('music-learn-mode')?.getAttribute('aria-selected') === 'true';
    const previousPractice = state.musicPracticeMode || (wasRhythm ? 'rhythm' : wasLearn ? 'learn' : '');
    if (state.musicLearning && state.musicRhythm) {
      if (learn && previousPractice === 'rhythm' && state.musicRhythm.trackId !== 'bigben') { state.musicLearning.setEdition(state.musicRhythm.edition); state.musicLearning.select(state.musicRhythm.trackId); }
      if (rhythm && previousPractice === 'learn') { state.musicRhythm.setEdition(state.musicLearning.edition); state.musicRhythm.select(state.musicLearning.trackId); }
    }
    if (learn || rhythm) state.musicPracticeMode = mode;
    const listenPanel = $('music-listen-panel'); const learnPanel = $('music-learn-panel'); const rhythmPanel = $('music-rhythm-panel');
    if (listenPanel) listenPanel.hidden = learn || rhythm;
    if (learnPanel) learnPanel.hidden = !learn;
    if (rhythmPanel) rhythmPanel.hidden = !rhythm;
    const listenButton = $('music-listen-mode'); const learnButton = $('music-learn-mode'); const rhythmButton = $('music-rhythm-mode');
    if (listenButton) listenButton.setAttribute('aria-selected', String(!learn && !rhythm));
    if (learnButton) learnButton.setAttribute('aria-selected', String(learn));
    if (rhythmButton) rhythmButton.setAttribute('aria-selected', String(rhythm));
    if (learn) { if (state.musicPlayer && state.musicPlayer.trackId) state.musicPlayer.stop(); if (state.musicRhythm) state.musicRhythm.stop(); musicRefresh(); }
    else if (rhythm) { if (state.musicPlayer && state.musicPlayer.trackId) state.musicPlayer.stop(); musicLearningStop(); musicRefresh(); }
    else { musicLearningStop(); if (state.musicRhythm) state.musicRhythm.stop(); }
    if (state.musicLearning) state.musicLearning.render();
    if (state.musicRhythm) { state.musicRhythm.render(); if (rhythm) state.musicRhythm.scrollToFirstNote(); }
  }
  function toggleMusicLearning() {
    if (!state.musicLearning) return;
    if (state.data && state.data.soundMode === 'text') { showMusicMuteHint(); return; }
    if (state.musicPlayer && state.musicPlayer.trackId) state.musicPlayer.stop();
    state.musicLearning.toggle();
    document.body.classList.toggle('music-learning-playing', Boolean(state.musicLearning.playing));
  }
  function openMusicDialog() { const dialog = $('music-dialog'); if (dialog && !dialog.open) dialog.showModal(); setMusicMode('rhythm'); musicRecordingUi(); musicRefresh(); }
  function clearSpontaneous() { window.clearTimeout(state.spontaneousTimer); window.clearTimeout(state.monologueTimer); window.clearTimeout(state.initialPromptTimer); window.clearTimeout(state.echoInviteTimer); state.spontaneousTimer = null; state.monologueTimer = null; state.initialPromptTimer = null; state.echoInviteTimer = null; }
  function scheduleEchoInvite() {
    window.clearTimeout(state.echoInviteTimer); state.echoInviteTimer = null;
    if (stageAsleep() || !state.data || musicLearningActive() || state.data.echoModeEnabled !== true || state.data.soundMode === 'text' || state.echoSession || companionActive() || document.hidden) return;
    const daily = Life.echoDaily(state.data, new Date());
    if (!daily || daily.echoInviteCount >= 5) return;
    const now = Date.now(); const lastInvite = Date.parse(daily.lastEchoInviteAt || '');
    const firstDelay = 120000 + Math.floor(Math.random() * 120001);
    const intervalDelay = Number.isFinite(lastInvite) ? Math.max(0, lastInvite + 20 * 60 * 1000 - now) : firstDelay;
    const idleDelay = Math.max(0, state.lastInteractionAt + 45000 - now);
    const noInviteDelay = Math.max(0, state.echoNoInviteUntil - now);
    const delay = Math.max(1000, intervalDelay, idleDelay, noInviteDelay);
    state.echoInviteTimer = window.setTimeout(() => {
      state.echoInviteTimer = null;
      if (!stageAsleep() && !musicLearningActive() && !sulkingNow() && !conversationBusy() && Life.canInviteEcho(state.data, { now:new Date(), visible:!document.hidden, lastInteractionAt:state.lastInteractionAt, blocked:echoBlocked(), quickExitUntil:state.echoNoInviteUntil })) {
        if (Life.recordEchoInvite(state.data, new Date())) { save(); startEchoSession('spontaneous'); return; }
      }
      scheduleEchoInvite();
    }, delay);
  }
  function scheduleSpontaneous() {
    clearSpontaneous(); if (stageAsleep() || document.hidden || musicLearningActive() || ($('setup-dialog') && $('setup-dialog').open) || (state.data && Life.isSafetyPaused(state.data))) return;
    const scheduleMovement = () => { state.spontaneousTimer = window.setTimeout(() => { if (!stageAsleep() && !document.hidden && !performingPet && !musicLearningActive() && !state.echoSession && !companionActive() && !state.game) setState('thinking', 800); if (!document.hidden) scheduleMovement(); }, 12000 + Math.floor(Math.random() * 16000)); };
    const scheduleMonologue = () => { state.monologueTimer = window.setTimeout(() => { if (!stageAsleep() && !document.hidden && Date.now()>=talentTurnUntil && !conversationBusy() && !musicLearningActive() && !state.echoSession && !companionActive() && !twoPetIntroductionPending() && !state.game && !state.director && !Life.isSafetyPaused(state.data) && !sulkingNow() && Date.now() - state.lastInteractionAt >= 60000) { if (Story && Story.isActive(state.data)) { if (!maybeStoryRecall() && !startStoryFlow()) { const event = Story.nextSmallEvent(state.data, new Date()); if (event) { storyPresent(event); save(); } } } else if (!weekStartDay() && !weekSpontaneous() && !weekCallback()) { const event = Story && Story.nextSmallEvent(state.data, new Date()); if (event) { storyPresent(event); save(); } else if (!startConversationTheme()) { const candidate = nextSpontaneousLine(); if (candidate) { bubble(candidate.text); state.lastSpontaneousAt = Date.now(); setState('talking', 0); window.setTimeout(() => setState(state.data.energy < 30 ? 'sleepy' : 'normal', 2000), 2000); if (Life.canSpontaneousSpeak({ now:new Date(), lastInteractionAt:state.lastInteractionAt })) speak(candidate.text, 'normal'); } } } } if (!document.hidden) scheduleMonologue(); }, 60000 + Math.floor(Math.random() * 90000)); };
    scheduleMovement(); scheduleMonologue();
    scheduleEchoInvite();
    if ((!state.data.daily.talk || (Story && Story.isActive(state.data) && state.data.bondStory.beat === 'idle')) && !musicLearningActive() && !companionActive() && !twoPetIntroductionPending() && !state.director && !Life.isSafetyPaused(state.data)) state.initialPromptTimer = window.setTimeout(() => { if (!stageAsleep() && !document.hidden && Date.now()>=talentTurnUntil && !conversationBusy() && !musicLearningActive() && !state.echoSession && !companionActive() && !twoPetIntroductionPending() && !state.game && !state.director && !Life.isSafetyPaused(state.data) && !sulkingNow()) { if (Story && Story.isActive(state.data)) startStoryFlow(); else if (!weekStartDay()) startConversationTheme(); } }, 8000 + Math.floor(Math.random() * 7000));
  }
  function noteInteraction() { unlockAudio(); state.lastInteractionAt = Date.now(); scheduleSpontaneous(); scheduleCompanionMoment(); scheduleTwoPetMoment(); scheduleTrouble(); }
  function pauseForSafety() { endPerformance(); if (!state.data) return; cancelTwoPetMoment('safety'); if (state.activityLock) state.activityLock.activateHardBlock('safety'); cancelCompanionMoment(); cancelEcho(); discardTuningBlob(); Life.pauseSafety(state.data, new Date()); if (state.voice) state.voice.invalidate(); clearSpontaneous(); window.clearTimeout(state.storyRecallTimer); state.storyRecallTimer = null; window.clearTimeout(state.weekTimer); state.weekTimer = null; if (state.recognizing) stopRecognition(); if (state.director) { state.director = null; hideQuestion(); } save(); }
  function weekStartDay() { if (!Week || !state.data || state.echoSession || companionActive() || twoPetIntroductionPending() || Life.isSafetyPaused(state.data) || state.game || state.director || (Story && Story.isActive(state.data) && state.data.weekProgress && state.data.weekProgress.dayIndex === 1)) return false; const event = Week.visit(state.data, new Date()); if (!event) return false; Week.advanceBeat(state.data, 'question'); bubble(event.text); setState('thinking', 0); playPetSound(event.sound || 'call'); speak(event.text, event.sound || 'call'); save(); updateScreen(); const themeByDay = [null,'favorite-food','mood','treasure','copycat','together','thank-you']; const themeId = themeByDay[event.dayIndex]; if (themeId) window.setTimeout(() => { if (!document.hidden && !state.echoSession && !companionActive() && !twoPetIntroductionPending() && !Life.isSafetyPaused(state.data) && !state.game && !state.director && !(Story && Story.isActive(state.data))) startConversationTheme(themeId); }, 900); return true; }
  function weekSpontaneous() { if (!Week || !state.data || state.echoSession || companionActive() || twoPetIntroductionPending() || Life.isSafetyPaused(state.data) || document.hidden || state.game || state.director || (Story && Story.isActive(state.data))) return false; const event = Week.dailyEvent(state.data, new Date()); if (!event) return false; bubble(event.text); setState('talking', 0); playPetSound(event.sound || 'curious'); speak(event.text, event.sound || 'curious'); save(); updateScreen(); return true; }
  function weekCallback() { if (!Week || !state.data || state.echoSession || companionActive() || twoPetIntroductionPending() || Life.isSafetyPaused(state.data) || document.hidden || state.game || state.director || (Story && Story.isActive(state.data))) return false; const event = Week.callback(state.data, new Date()); if (!event) return false; bubble(event.text); setState('talking', 0); playPetSound(event.sound || 'happy'); speak(event.text, event.sound || 'happy'); save(); updateScreen(); return true; }
  function nextSpontaneousLine() { const recent = (state.data.daily.seenReplyIds || []).filter(id => String(id).startsWith('mono:')).map(id => String(id).slice(5)); const candidate = Brain.spontaneousPick(state.data, new Date(), recent); if (!candidate) return null; state.data.daily.seenReplyIds = [...(state.data.daily.seenReplyIds || []), `mono:${candidate.id}`].slice(-50); save(); return candidate; }
  /* --- 困りごとと助け（trouble-engine.js が無くても落ちない。部品が無くても落ちない） --- */
  function troubleData() { return state.data && state.data.trouble ? state.data.trouble : null; }
  function troubleOccurrences() { const trouble = troubleData(); if (!trouble) return 0; const daily = trouble.daily && typeof trouble.daily === 'object' ? trouble.daily : {}; const kinds = Array.isArray(daily.kinds) ? daily.kinds : []; return Math.max(Math.max(0, Number(daily.count) || 0), kinds.length); }
  function troubleFastMode() { try { return localStorage.getItem('little-companion-trouble-fast') === '1'; } catch (_) { return false; } }
  function troubleBlocked() {
    if (Date.now()<talentTurnUntil || conversationBusy() || !Trouble) return true;
    const modalOpen = Boolean(($('setup-dialog') && $('setup-dialog').open) || ($('parent-dialog') && $('parent-dialog').open) || !$('forget-confirm-box').hidden || !$('voice-clear-confirm-box').hidden);
    const voiceBusy = Boolean(state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording));
    const storyBusy = Boolean(Story && Story.isActive(state.data) && state.data.bondStory && state.data.bondStory.beat !== 'idle');
    return Boolean(!state.data || document.hidden || state.data.soundMode === 'text' || Life.isQuietTime(new Date()) || Life.isSafetyPaused(state.data) || modalOpen || state.game || state.recognizing || state.director || storyBusy || voiceBusy || Boolean(state.tuningBlob) || Boolean(state.audioNodes.length) || Boolean(speechAvailable && window.speechSynthesis.speaking) || Boolean(state.echoSession) || companionActive() || twoPetActive() || Boolean(state.activityLock && state.activityLock.snapshot().owner) || radioBusy());
  }
  function troubleMissingPartKinds(activePetId) {
    const missing = [];
    if (!$('trouble-book')) missing.push('book');
    if (!$('trouble-ball')) missing.push('ball');
    if (!$('trouble-window')) missing.push('window');
    if (!$(`trouble-leaf-${activePetId === 'pet-2' ? '2' : '1'}`)) missing.push('leaf');
    if (!$('puni')) missing.push('puni');
    return missing;
  }
  function scheduleTrouble() {
    if (!Trouble || !state.data) return;
    window.clearTimeout(state.troubleTimer); state.troubleTimer = null;
    const hadActive = Boolean(troubleData() && troubleData().active);
    Trouble.troubleDailyReset(state.data, new Date());
    if (hadActive && !(troubleData() && troubleData().active)) { state.troubleHiccupTaps = 0; stopTroubleReminder(); applyTroubleAttributes(); save(); }
    if (!state.data.trouble.enabled || (troubleData() && troubleData().active) || troubleOccurrences() >= 2) { state.troubleNextAt = 0; return; }
    const now = Date.now();
    if (!state.troubleNextAt || state.troubleNextAt <= now) {
      const delay = troubleOccurrences() === 0 ? (troubleFastMode() ? 5000 : 120000 + Math.floor(Math.random() * 180001)) : (troubleFastMode() ? 20000 : 900000 + Math.floor(Math.random() * 60001));
      state.troubleNextAt = now + delay;
    }
    const token = ++state.troubleToken;
    state.troubleTimer = window.setTimeout(() => { if (token === state.troubleToken) fireTrouble(); }, Math.max(500, state.troubleNextAt - now));
  }
  function fireTrouble() {
    state.troubleTimer = null;
    if (!Trouble || !state.data) return;
    const trouble = troubleData();
    if (!trouble || !trouble.enabled || trouble.active || troubleOccurrences() >= 2) { state.troubleNextAt = 0; return; }
    if (troubleBlocked()) {
      const hardWait = document.hidden || Life.isQuietTime(new Date()) || stageAsleep() || Life.isSafetyPaused(state.data) || Boolean($('setup-dialog') && $('setup-dialog').open);
      const token = ++state.troubleToken;
      state.troubleTimer = window.setTimeout(() => { if (token === state.troubleToken) fireTrouble(); }, hardWait ? 60000 : 3000);
      return;
    }
    state.troubleNextAt = 0;
    const now = new Date();
    const ritualAwake = stageAwakePetIds(now).filter(id => !(Ritual && Ritual.isDrowsy(state.data, id, now)));
    const stageActive = ritualAwake.includes(activePetId()) ? activePetId() : ritualAwake[0] || '';
    const kind = Trouble.pickTrouble(state.data, { activePetId: stageActive, awakePetIds: ritualAwake, quiet: Life.isQuietTime(now), allAsleep: ritualAwake.length === 0, enabled: trouble.enabled !== false, exclude: troubleMissingPartKinds(stageActive) }, now);
    if (!kind) return;
    const petId = kind === 'book' && ritualAwake.includes('pet-2') ? 'pet-2' : stageActive;
    beginTrouble(kind, petId);
  }
  function applyTroubleAttributes() {
    const stage = document.querySelector('.pet-stage');
    const active = troubleData() && troubleData().active;
    ['pet-1','pet-2'].forEach(id => { const node = petNode(id); if (node) delete node.dataset.trouble; });
    const puni = $('puni'); if (puni) delete puni.dataset.hide;
    if (stage) { delete stage.dataset.trouble; delete stage.dataset.troublePet; }
    if (!active) return;
    if (stage) { stage.dataset.trouble = active.kind; stage.dataset.troublePet = active.petId; }
    const node = petNode(active.petId); if (node) node.dataset.trouble = active.kind;
    if (active.kind === 'puni' && puni && puni.dataset.front !== 'true') puni.dataset.hide = active.hide || 'right';
  }
  function beginTrouble(kind, petId) {
    if (!Trouble) return;
    const active = Trouble.startTrouble(state.data, kind, petId, new Date());
    if (!active) return;
    if (kind === 'puni' && !active.hide) active.hide = ['left','right','bottom'][Math.floor(Math.random() * 3)];
    state.troubleHiccupTaps = 0;
    save(); applyTroubleAttributes(); startTroubleReminder();
    showPetBubble(petId, Trouble.phrases[kind].troubled);
    playPetSound('curious');
    speak(Trouble.phrases[kind].troubled, 'curious');
  }
  function startTroubleReminder() {
    window.clearTimeout(state.troubleRemindTimer); state.troubleRemindTimer = null;
    if (!Trouble) return;
    const token = ++state.troubleRemindToken;
    const remind = () => {
      if (token !== state.troubleRemindToken) return;
      const active = troubleData() && troubleData().active;
      if (!active) return;
      if (!document.hidden && !troubleBlocked() && !petSleepingNow(active.petId)) { showPetBubble(active.petId, Trouble.phrases[active.kind].troubled); playPetSound('curious'); }
      state.troubleRemindTimer = window.setTimeout(remind, 30000);
    };
    state.troubleRemindTimer = window.setTimeout(remind, 30000);
  }
  function stopTroubleReminder() { window.clearTimeout(state.troubleRemindTimer); state.troubleRemindTimer = null; state.troubleRemindToken += 1; }
  function resolveActiveTrouble() {
    const trouble = troubleData();
    if (!Trouble || !trouble || !trouble.active) return false;
    const kind = trouble.active.kind; const petId = trouble.active.petId;
    Trouble.resolveTrouble(state.data, new Date());
    stopTroubleReminder(); state.troubleHiccupTaps = 0;
    applyTroubleAttributes();
    const node = petNode(petId); if (node) node.style.setProperty('--look-x', '0px');
    setPetState(petId, 'happy');
    const text = Trouble.resolvedPhrase(kind, state.data.childName);
    showPetBubble(petId, text);
    playPetSound('happy');
    speak(text, 'happy');
    noteSulkCare();
    save(); updateScreen();
    scheduleTrouble();
    return true;
  }
  function tryResolveTroubleTarget(kind, petId = '') {
    const trouble = troubleData();
    if (!trouble || !trouble.active || trouble.active.kind !== kind) return false;
    if (petId && trouble.active.petId !== petId) return false;
    return resolveActiveTrouble();
  }
  function handleTroublePuniPoke(event) {
    const puni = $('puni');
    if (!puni || !puni.dataset.hide) return;
    if (tryResolveTroubleTarget('puni')) { event.preventDefault(); event.stopImmediatePropagation(); }
  }
  function noteTroubleHiccupTap(petId) {
    const trouble = troubleData();
    if (!trouble || !trouble.active || trouble.active.kind !== 'hiccup' || trouble.active.petId !== petId) return false;
    state.troubleHiccupTaps += 1;
    if (state.troubleHiccupTaps >= 3) return resolveActiveTrouble();
    return false;
  }
  function updateTroublePanel() {
    if (!Trouble || !state.data || !state.data.trouble) return;
    const toggle = $('trouble-toggle'); if (toggle) toggle.checked = state.data.trouble.enabled !== false;
    const todayCount = $('trouble-count-today'); if (todayCount) todayCount.textContent = String(Math.max(0, Number(state.data.trouble.daily && state.data.trouble.daily.count) || 0));
    const totalCount = $('trouble-count-total'); if (totalCount) totalCount.textContent = String(Math.max(0, Number(state.data.trouble.helpTotal) || 0));
  }
  function restoreTroubleOnLoad() {
    if (!Trouble || !state.data) return;
    Trouble.troubleDailyReset(state.data, new Date());
    if (troubleData() && troubleData().active) { state.troubleHiccupTaps = 0; applyTroubleAttributes(); startTroubleReminder(); }
  }
  /* --- 朝と夜の儀式（ritual-engine.js が無くても落ちない。部品が無くても落ちない） --- */
  /* 受け口の阻止条件＝troubleBlocked() から isQuietTime を除いたもの。
     さらに「直前の既存の反応の効果音・読み上げ」は除く（なでるの反応が必ず音を鳴らすため、それで儀式が止まらないように） */
  function ritualAcceptBlocked(options = {}) {
    if (!Ritual) return true;
    const allowTextMode = options.allowTextMode === true;
    const modalOpen = Boolean(($('setup-dialog') && $('setup-dialog').open) || ($('parent-dialog') && $('parent-dialog').open) || !$('forget-confirm-box').hidden || !$('voice-clear-confirm-box').hidden);
    const voiceBusy = Boolean(state.voice && (state.voice.pendingRecording || state.voice.permissionInFlight || state.voice.recording));
    const storyBusy = !options.allowStoryWaiting && Boolean(Story && Story.isActive(state.data) && state.data.bondStory && state.data.bondStory.beat !== 'idle');
    return Boolean(!state.data || document.hidden || (!allowTextMode && state.data.soundMode === 'text') || Life.isSafetyPaused(state.data) || modalOpen || state.game || state.recognizing || state.director || storyBusy || voiceBusy || Boolean(state.tuningBlob) || Boolean(state.echoSession) || companionActive() || twoPetActive() || Boolean(state.activityLock && state.activityLock.snapshot().owner));
  }
  function ritualTick(now = new Date()) {
    if (!Ritual || !state.data) return;
    const changed = Ritual.ritualDailyReset(state.data, now);
    const autoWoken = Ritual.autoWake(state.data, now);
    if (changed || autoWoken.length) save();
    teethTick(now);
    applyRitualAttributes();
    scheduleRitualYawns();
    if (autoWoken.length && !document.hidden) { const active = activePetId(); if (autoWoken.includes(active) && !petAsleep(active)) { showPetBubble(active, Ritual.phrases.autoWake); playNameCry(active); setPetState(active, 'sleepy'); } }
  }
  function applyRitualAttributes() {
    if (!Ritual || !state.data) return;
    const now = new Date();
    const stage = document.querySelector('.pet-stage');
    ['pet-1','pet-2'].forEach(id => {
      const node = petNode(id);
      if (!node) return;
      if (node.dataset.ritual !== 'yawn') { if (Ritual.isDrowsy(state.data, id, now)) node.dataset.ritual = 'drowsy'; else delete node.dataset.ritual; }
      const mood = Ritual.morningMood(state.data, id, now);
      if (mood) node.dataset.ritualMood = mood; else delete node.dataset.ritualMood;
    });
    if (stage && !state.ritualMealBusy) {
      if (Ritual.mealReady(state.data, { awakePetIds: ritualAwakePetIds(now) }, now)) stage.dataset.meal = 'ready'; else delete stage.dataset.meal;
    }
    applyTeethAttributes();
  }
  function addRitualBond(points) { state.data.bond = Life.clamp((Number(state.data.bond) || 0) + points); state.data.bondStage = Math.max(Number(state.data.bondStage) || 0, Life.bondStage(state.data.bond)); Life.syncLegacyToActivePet(state.data); }
  /* なでる／体タップの既存の反応のあとに呼ぶ。1回（前夜に③無しは2回）で起きる */
  function tryRitualWake(petId = activePetId()) {
    if (!Ritual || !state.data) return false;
    if (!Ritual.isDrowsy(state.data, petId, new Date())) return false;
    if (ritualAcceptBlocked()) return false;
    const result = Ritual.wake(state.data, petId, new Date());
    if (!result.done) { showPetBubble(petId, sulkNameless(result.phrase)); save(); return false; }
    setPetState(petId, 'happy');
    const wakePhrase = sulkNameless(result.phrase);
    bubble(wakePhrase); showPetBubble(petId, wakePhrase);
    playPetSound('happy'); speak(wakePhrase, 'happy');
    addRitualBond(1);
    const mood = Ritual.morningMood(state.data, petId, new Date());
    if (mood === 'tired') state.data.energy = Life.clamp(state.data.energy - 10);
    if (mood === 'hungry') state.data.mood = Life.clamp(state.data.mood - 10);
    applyRitualAttributes();
    /* 起こした直後の一言を2秒後、きのう助けてくれたねを4秒後に回す */
    const opening = Ritual.openingPhrase(state.data, petId, new Date());
    const helpedKind = Trouble ? Trouble.helpedYesterday(state.data, new Date()) : null;
    if (opening) window.setTimeout(() => { if (activePetId() === petId && !petAsleep(petId)) { bubble(opening); showPetBubble(petId, opening); } }, 2000);
    if (helpedKind && Trouble.phrases[helpedKind]) window.setTimeout(() => { if (activePetId() === petId && !petAsleep(petId)) { const text = Trouble.phrases[helpedKind].nextDay; bubble(text); showPetBubble(petId, text); } }, 4000);
    save(); updateScreen();
    return true;
  }
  /* .ritual-food クリック → 当たり：eating 2秒（+2／匹）・外れ：「んー……」→0.8秒「もぐもぐ」eating 2.6秒（+1／匹）→ eaten 1.5秒 → 消える */
  function tryRitualFeed(food) {
    if (!Ritual || !state.data) return false;
    if (!Array.isArray(Ritual.FOODS) || !Ritual.FOODS.includes(food)) return false;
    const now = new Date();
    const awake = ritualAwakePetIds(now);
    if (!Ritual.mealReady(state.data, { awakePetIds: awake }, now)) return false;
    /* 手で選ぶごはんは音オフでも受け付ける。playPetSound/speak 側が無音を守る */
    if (ritualAcceptBlocked({ allowTextMode:true, allowStoryWaiting:true })) return false;
    const petIds = Ritual.feed(state.data, awake, now, food);
    if (Teeth) Teeth.markDirty(state.data, petIds.filter(petPresent), now);
    save();
    noteSulkCare();
    const stage = document.querySelector('.pet-stage');
    const bowl = $('ritual-bowl');
    const hit = Boolean(petIds.length) && state.data.ritual.meal && state.data.ritual.meal.hit === true;
    const token = ++state.ritualMealToken;
    state.ritualMealBusy = true;
    if (stage) { stage.dataset.meal = 'eating'; if (hit) stage.dataset.mealHit = 'true'; }
    if (bowl) bowl.dataset.food = food;
    const eatMs = hit ? 2000 : 2600;
    const speaker = petIds.includes(activePetId()) ? activePetId() : petIds[0];
    if (speaker) {
      const first = Teeth && Teeth.hasCavity(state.data, speaker) ? Teeth.phrases.eatAche : hit ? 'これ だいすき！' : 'んー……';
      showPetBubble(speaker, first); setPetState(speaker, 'happy'); bubble(first);
      if (!hit) window.setTimeout(() => { if (token !== state.ritualMealToken) return; showPetBubble(speaker, Ritual.phrases.meal); setPetState(speaker, 'happy'); bubble(Ritual.phrases.meal); }, 800);
    }
    window.setTimeout(() => { if (token !== state.ritualMealToken) return; if (stage) stage.dataset.meal = 'eaten'; playPetSound('happy'); petIds.forEach(id => setPetState(id, 'happy')); }, eatMs);
    window.setTimeout(() => { if (token !== state.ritualMealToken) return; state.ritualMealBusy = false; if (stage) { delete stage.dataset.meal; delete stage.dataset.mealHit; } if (bowl) delete bowl.dataset.food; if (petIds.length) addRitualBond(petIds.length * (hit ? 2 : 1)); clearPetBubbles(); save(); updateScreen(); }, eatMs + 1500);
    return true;
  }
  /* action==='sleep' の先頭で呼ぶ。窓の中の子（寝かしつけv2＝ぽこ→ふわの順に調べる）なら儀式（幕1.5秒→一言→その場で眠る） */
  function tryRitualTuckIn() {
    if (!Ritual || !state.data) return false;
    const petId = ['pet-1', 'pet-2'].find(id => Ritual.canTuckIn(state.data, id, new Date()));
    if (!petId) return false;
    /* 寝かしつけも音オフで受け付ける。playPetSound/speak 側が無音を守る */
    if (ritualAcceptBlocked({ allowTextMode:true, allowStoryWaiting:true })) return false;
    const entry = Ritual.tuckIn(state.data, petId, new Date());
    if (!entry) return false;
    save();
    noteSulkCare();
    const dim = $('ritual-dim');
    if (dim) { dim.dataset.dim = 'on'; window.setTimeout(() => { delete dim.dataset.dim; }, 1500); }
    window.setTimeout(() => {
      const text = sulkNameless(Ritual.withName(Ritual.phrases.tuckIn, state.data.childName));
      /* 全員寝たあとの renderTwoPets（updateScreen の中でも呼ばれる）は主吹き出しを消す。
         描画を全部済ませてから最後に一言を出すことで、音オフでも「また あした」が見える */
      save(); renderTwoPets(); applyRitualAttributes();
      speak(text, 'sleepy'); playPetSound('sleepy');
      setPetState(petId, 'sleepy');
      addRitualBond(1);
      updateScreen();
      bubble(text); showPetBubble(petId, text);
    }, 1500);
    return true;
  }
  /* あくび：③の窓の中で3分に1回、音なし・言葉なし */
  function scheduleRitualYawns() {
    window.clearInterval(state.ritualYawnTimer); state.ritualYawnTimer = null;
    if (!Ritual || !state.data || !state.data.ritual || state.data.ritual.enabled === false) return;
    state.ritualYawnTimer = window.setInterval(() => {
      if (!state.data || document.hidden || state.echoSession || state.game) return;
      const now = new Date();
      ['pet-1','pet-2'].forEach(id => {
        if (petAsleep(id, now) || !Ritual.yawnDue(state.data, id, now)) return;
        const node = petNode(id);
        if (!node || node.dataset.ritual === 'yawn') return;
        Ritual.noteYawn(state.data, id, now); save();
        node.dataset.ritual = 'yawn';
        window.setTimeout(() => { const n = petNode(id); if (n && n.dataset.ritual === 'yawn') { delete n.dataset.ritual; applyRitualAttributes(); } }, 1500);
      });
    }, 15000);
  }
  function updateRitualPanel() {
    if (!Ritual || !state.data || !state.data.ritual) return;
    applyRitualAttributes();
    const toggle = $('ritual-toggle'); if (toggle) toggle.checked = state.data.ritual.enabled !== false;
    const todayRow = $('ritual-today');
    if (todayRow) { const summary = Ritual.todaySummary(state.data); todayRow.textContent = `起こした ${summary.woke}／ごはん ${summary.meal ? '○' : '－'}／寝かしつけ ${summary.tucked}`; }
    const streakRow = $('ritual-streak');
    if (streakRow) streakRow.textContent = `ぜんぶできた日 ${Math.max(0, Number(state.data.ritual.streak) || 0)}`;
    const prefFavorite = $('meal-pref-favorite');
    if (prefFavorite && Ritual.foodLabel) prefFavorite.textContent = Ritual.foodLabel(state.data.mealPref && state.data.mealPref.favorite);
    const teethRow = $('teeth-today');
    if (teethRow && Teeth) { const label = { clean:'ピカピカ', dirty:'まだ', cavity:'むしば' }; teethRow.textContent = Teeth.summary(state.data, ['pet-1','pet-2'].filter(petPresent)).map(item => `${petInfo(item.id).name} ${label[item.state]}`).join('／'); }
    const teethCured = $('teeth-cured'); if (teethCured && Teeth) teethCured.textContent = String(Math.max(0, Math.floor(Number(state.data.teeth && state.data.teeth.curedCount) || 0)));
    const prefHits = $('meal-pref-hits');
    if (prefHits) prefHits.textContent = String(Math.max(0, Math.floor(Number(state.data.mealPref && state.data.mealPref.hits) || 0)));
  }
  /* --- 歯みがき・はいしゃさん（teeth-engine.js が無くても落ちない。部品が無くても落ちない） ---
     ごはんを食べた子は よごれ。日付が変わるまでに みがかないと むしば。
     はぶらし🪥を押す → その子の顔がアップになり、口の中の よごれを 1つずつ指でこすって落とす。
     むしばは歯みがきでは治らない。はいしゃさん🏥を押す → むしばきんを つついて やっつけ、穴をふさぐ（v2・2026-12-08） */
  function petPresent(id) { if (id === 'pet-1') return true; const slot = $('pet-2-slot'); return Boolean(slot && !slot.hidden); }
  function teethPetsNow(test, now = new Date()) {
    if (!Teeth || !state.data) return [];
    return ['pet-1','pet-2'].filter(id => petPresent(id) && !petAsleep(id, now) && test(state.data, id) && !(Ritual && Ritual.isDrowsy(state.data, id, now)));
  }
  function teethNeedingNow(now = new Date()) { return teethPetsNow(Teeth ? Teeth.needsBrush : () => false, now); }
  function doctorNeedingNow(now = new Date()) { return teethPetsNow(Teeth ? Teeth.needsDoctor : () => false, now); }
  function applyTeethAttributes() {
    if (!Teeth || !state.data) return;
    ['pet-1','pet-2'].forEach(id => { const node = petNode(id); if (!node) return; if (Teeth.hasCavity(state.data, id) && !petAsleep(id)) node.dataset.cavity = 'true'; else delete node.dataset.cavity; });
    const idle = !state.teethSession && !state.ritualMealBusy;
    const brushButton = $('teeth-brush'); if (brushButton) brushButton.hidden = !(idle && teethNeedingNow().length);
    const doctorButton = $('teeth-doctor'); if (doctorButton) doctorButton.hidden = !(idle && doctorNeedingNow().length);
  }
  /* 1分ごと・開いたとき。むしばになった子がいれば少し元気が減り、「は が いたい…」 */
  function teethTick(now = new Date()) {
    if (!Teeth || !state.data) return;
    const decayed = Teeth.teethTick(state.data, now);
    if (decayed.length) {
      state.data.mood = Life.clamp((Number(state.data.mood) || 0) - 10);
      save();
      /* 開いた直後は あいさつ・寝起きの一言と重なるので、少し待ってから言う */
      state.teethNudgeAt = Date.now();
      window.setTimeout(() => { const active = activePetId(); if (document.hidden || state.teethSession || !decayed.includes(active) || petAsleep(active) || !Teeth.hasCavity(state.data, active)) return; showPetBubble(active, Teeth.phrases.ache); setPetState(active, 'sad'); }, 5000);
    } else teethNudge(now);
    applyTeethAttributes();
  }
  /* ときどき（4分に1回まで）思い出させる。むしば＝「は が いたい…」、夕方以降のよごれ＝「はみがき まだ…」。音なし・言葉だけ */
  function teethNudge(now = new Date()) {
    if (!Teeth || !state.data || document.hidden || state.teethSession) return;
    if (Date.now() - (Number(state.teethNudgeAt) || 0) < 4 * 60 * 1000) return;
    if (ritualAcceptBlocked({ allowTextMode:true })) return;
    const active = activePetId();
    const text = doctorNeedingNow(now).includes(active) ? Teeth.phrases.ache : (teethNeedingNow(now).includes(active) && now.getHours() >= 17) ? Teeth.phrases.remind : '';
    if (!text) return;
    state.teethNudgeAt = Date.now();
    showPetBubble(active, text);
  }

  /* ---- アップの口（はみがき・はいしゃさん 共通） ---- */
  const TEETH_PER_ROW = 6;
  const CAVITY_TOOTH = 4; /* 上の歯の左から5本目 */
  function el(tag, className, attrs = {}) { const node = document.createElement(tag); if (className) node.className = className; Object.keys(attrs).forEach(key => node.setAttribute(key, attrs[key])); return node; }
  function buildTeethZoom(petId, mode) {
    const stage = document.querySelector('.pet-stage'); const pet = petNode(petId);
    if (!stage || !pet) return null;
    const old = $('teeth-zoom'); if (old) old.remove();
    const zoom = el('div', 'teeth-zoom', { id:'teeth-zoom', role:'dialog', 'aria-label': mode === 'doctor' ? 'はいしゃさん' : 'はみがき', 'data-mode': mode, 'data-pet': petId });
    /* ペットのいる所からアップになる */
    const stageBox = stage.getBoundingClientRect(); const petBox = pet.getBoundingClientRect();
    zoom.style.setProperty('--ox', `${Math.round(petBox.left + petBox.width / 2 - stageBox.left)}px`);
    zoom.style.setProperty('--oy', `${Math.round(petBox.top + petBox.height / 2 - stageBox.top)}px`);
    const face = el('div', 'tz-face');
    syncMiniPet(face, petId);
    const cheek = pet.querySelector('.cheek');
    if (cheek) face.style.setProperty('--blush', getComputedStyle(cheek).backgroundColor);
    const body = pet.querySelector('.pet-body');
    if (body) { const look = getComputedStyle(body); face.style.backgroundImage = look.backgroundImage; face.style.backgroundColor = look.backgroundColor; }
    const petFilter = getComputedStyle(pet).filter; if (petFilter && petFilter !== 'none') face.style.filter = petFilter;
    const mouthColor = getComputedStyle(pet.querySelector('.mouth') || pet).getPropertyValue('--mouth-color').trim(); if (mouthColor) face.style.setProperty('--lip', mouthColor);
    if (!face.dataset.white) ['tz-ear tz-ear-left','tz-ear tz-ear-right'].forEach(name => { const ear = el('i', name, { 'aria-hidden':'true' }); ear.style.backgroundImage = face.style.backgroundImage; ear.style.backgroundColor = face.style.backgroundColor; face.appendChild(ear); });
    face.appendChild(el('i', 'tz-eye tz-eye-left', { 'aria-hidden':'true' })); face.appendChild(el('i', 'tz-eye tz-eye-right', { 'aria-hidden':'true' }));
    face.appendChild(el('i', 'tz-cheek tz-cheek-left', { 'aria-hidden':'true' })); face.appendChild(el('i', 'tz-cheek tz-cheek-right', { 'aria-hidden':'true' }));
    if (face.dataset.adult === 'genki') face.appendChild(el('i', 'tz-nose', { 'aria-hidden':'true' }));
    const mouth = el('div', 'tz-mouth');
    const upper = el('div', 'tz-row tz-upper'); const lower = el('div', 'tz-row tz-lower');
    for (let i = 0; i < TEETH_PER_ROW; i++) { upper.appendChild(el('div', 'tz-tooth', { 'data-row':'upper', 'data-index':String(i) })); lower.appendChild(el('div', 'tz-tooth', { 'data-row':'lower', 'data-index':String(i) })); }
    mouth.appendChild(upper); mouth.appendChild(el('i', 'tz-tongue', { 'aria-hidden':'true' })); mouth.appendChild(lower);
    face.appendChild(mouth);
    zoom.appendChild(face);
    if (Teeth.hasCavity(state.data, petId)) { const tooth = upper.children[CAVITY_TOOTH]; tooth.dataset.cavity = 'true'; tooth.appendChild(el('i', 'tz-hole', { 'aria-hidden':'true' })); }
    const say = el('p', 'tz-say', { 'aria-live':'polite' }); zoom.appendChild(say);
    const close = el('button', 'tz-close', { type:'button', 'aria-label':'おわる' }); close.textContent = '×'; zoom.appendChild(close);
    stage.appendChild(zoom);
    window.requestAnimationFrame(() => { zoom.dataset.open = 'true'; });
    return zoom;
  }
  function teethSay(text) { const say = document.querySelector('#teeth-zoom .tz-say'); if (say) { say.textContent = text; say.hidden = !text; } }
  /* よごれを 歯に置く。むしばの歯には置かない */
  function placeTeethSpots(zoom, count) {
    const teeth = [...zoom.querySelectorAll('.tz-tooth')].filter(tooth => tooth.dataset.cavity !== 'true');
    for (let i = teeth.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [teeth[i], teeth[j]] = [teeth[j], teeth[i]]; }
    return teeth.slice(0, count).map((tooth, index) => {
      const spot = el('i', 'tz-spot', { 'aria-hidden':'true', 'data-kind': index % 3 === 2 ? 'food' : 'plaque' });
      spot.style.setProperty('--sx', `${20 + Math.round(Math.random() * 40)}%`);
      spot.style.setProperty('--sy', tooth.dataset.row === 'upper' ? `${48 + Math.round(Math.random() * 22)}%` : `${18 + Math.round(Math.random() * 22)}%`);
      spot.dataset.wear = '0';
      tooth.appendChild(spot);
      return spot;
    });
  }
  function closeTeethZoom() {
    const zoom = $('teeth-zoom'); if (!zoom) return;
    delete zoom.dataset.open; zoom.dataset.closing = 'true';
    window.setTimeout(() => zoom.remove(), 380);
  }
  function startTeethSession(mode, options = {}) {
    if (!Teeth || !state.data || state.teethSession || state.ritualMealBusy) return false;
    const needsCare = mode === 'doctor' ? doctorNeedingNow() : teethNeedingNow();
    const practice = mode === 'brush' && options.fromPlay === true && !needsCare.length;
    const candidates = practice ? teethPetsNow(() => true) : needsCare;
    if (!candidates.length) return false;
    /* 手で選ぶものなので、ごはん・寝かしつけと同じく音オフでも受け付ける */
    if (ritualAcceptBlocked({ allowTextMode:true, allowStoryWaiting:true })) return false;
    const lockToken = state.activityLock ? state.activityLock.tryAcquire('mini-game') : { owner:'mini-game' };
    if (!lockToken) return false;
    const active = activePetId();
    const petId = candidates.includes(active) ? active : candidates[0];
    const zoom = buildTeethZoom(petId, mode);
    if (!zoom) { if (state.activityLock) state.activityLock.release(lockToken); return false; }
    clearSpontaneous(); clearPetBubbles();
    state.teethSession = { mode, petId, practice, lockToken, idleTimer:null, timers:[], pressed:false, lastX:0, lastY:0, lastFoamAt:0, spots:[], germs:0, step:'', bedtime:options.bedtime === true };
    applyTeethAttributes();
    bindTeethZoomInput(zoom);
    armTeethIdle();
    if (mode === 'doctor') runDoctorIntro(); else runBrushIntro();
    return true;
  }
  function teethLater(fn, ms) { const session = state.teethSession; if (!session) return; const timer = window.setTimeout(() => { if (state.teethSession === session) fn(); }, ms); session.timers.push(timer); }
  function armTeethIdle() {
    const session = state.teethSession; if (!session) return;
    window.clearTimeout(session.idleTimer);
    session.idleTimer = window.setTimeout(() => { if (state.teethSession === session) endTeethSession('idle'); }, 20000);
  }
  function endTeethSession(reason = 'cancel') {
    const session = state.teethSession; if (!session) return;
    window.clearTimeout(session.idleTimer); session.timers.forEach(timer => window.clearTimeout(timer));
    state.teethSession = null;
    if (state.activityLock && session.lockToken && session.lockToken.serial) state.activityLock.release(session.lockToken);
    closeTeethZoom();
    if (reason === 'idle' || reason === 'cancel') { if (!document.hidden && !petAsleep(session.petId)) showPetBubble(session.petId, Teeth.phrases.giveUp); }
    applyTeethAttributes();
  }
  function teethCursor(zoom) {
    let cursor = zoom.querySelector('.tz-brush');
    if (!cursor) { cursor = el('i', 'tz-brush', { 'aria-hidden':'true' }); cursor.textContent = '🪥'; zoom.appendChild(cursor); }
    return cursor;
  }
  function bindTeethZoomInput(zoom) {
    const local = event => { const box = zoom.getBoundingClientRect(); return { x:event.clientX - box.left, y:event.clientY - box.top }; };
    const stop = event => { event.stopPropagation(); if (event.cancelable && event.type !== 'click') event.preventDefault(); };
    zoom.addEventListener('pointerdown', event => {
      stop(event);
      const session = state.teethSession; if (!session) return;
      if (event.target.closest('.tz-close')) { endTeethSession(session.finishing ? 'done' : 'cancel'); return; }
      if (session.finishing) return;
      armTeethIdle();
      if (session.mode === 'doctor') { doctorTap(event); return; }
      session.pressed = true; session.lastX = event.clientX; session.lastY = event.clientY;
      try { zoom.setPointerCapture(event.pointerId); } catch (_) {}
      const at = local(event); const cursor = teethCursor(zoom); cursor.style.left = `${at.x}px`; cursor.style.top = `${at.y}px`; cursor.dataset.on = 'true';
      scrubAt(event, 22);
    });
    zoom.addEventListener('pointermove', event => {
      stop(event);
      const session = state.teethSession; if (!session || session.finishing || session.mode !== 'brush') return;
      const at = local(event); const cursor = teethCursor(zoom); cursor.style.left = `${at.x}px`; cursor.style.top = `${at.y}px`;
      if (!session.pressed) return;
      const moved = Math.min(30, Math.hypot(event.clientX - session.lastX, event.clientY - session.lastY));
      session.lastX = event.clientX; session.lastY = event.clientY;
      if (moved >= 1) { armTeethIdle(); scrubAt(event, moved); }
    });
    ['pointerup','pointercancel'].forEach(type => zoom.addEventListener(type, event => { stop(event); const session = state.teethSession; if (session) session.pressed = false; }));
    zoom.addEventListener('click', stop);
  }
  /* ---- はみがき ---- */
  function runBrushIntro() {
    const session = state.teethSession; const zoom = $('teeth-zoom'); if (!session || !zoom) return;
    session.spots = placeTeethSpots(zoom, Teeth.SPOTS);
    teethSay(session.practice ? 'はみがきの れんしゅう！' : session.bedtime ? Teeth.phrases.bedtime : Teeth.phrases.start);
    playPetSound('curious');
    teethLater(() => { if (!session.finishing) teethSay('よごれを ごしごし してね'); }, session.bedtime ? 1800 : 1400);
  }
  /* 指の下の よごれを こする。こすった長さ（タップ＝22）が 70 になると落ちる */
  function scrubAt(event, amount) {
    const session = state.teethSession; const zoom = $('teeth-zoom'); if (!session || !zoom) return;
    const now = Date.now();
    if (now - session.lastFoamAt > 110) {
      session.lastFoamAt = now;
      const box = zoom.getBoundingClientRect(); const foam = el('i', 'tz-foam', { 'aria-hidden':'true' });
      foam.style.left = `${event.clientX - box.left + (Math.random() * 30 - 15)}px`; foam.style.top = `${event.clientY - box.top + (Math.random() * 20 - 10)}px`; foam.style.setProperty('--foam-size', `${10 + Math.round(Math.random() * 12)}px`);
      zoom.appendChild(foam); window.setTimeout(() => foam.remove(), 900);
    }
    const reach = 16;
    session.spots.forEach(spot => {
      if (spot.dataset.clean === 'true') return;
      const r = spot.getBoundingClientRect();
      if (event.clientX < r.left - reach || event.clientX > r.right + reach || event.clientY < r.top - reach || event.clientY > r.bottom + reach) return;
      const wear = Math.min(70, Number(spot.dataset.wear || 0) + amount);
      spot.dataset.wear = String(wear); spot.style.opacity = String(Math.max(0, 1 - wear / 70));
      if (wear >= 70) { spot.dataset.clean = 'true'; const sparkle = el('i', 'tz-sparkle', { 'aria-hidden':'true' }); sparkle.textContent = '✨'; spot.parentElement.appendChild(sparkle); window.setTimeout(() => sparkle.remove(), 900); }
    });
    const hole = zoom.querySelector('.tz-hole');
    if (hole && !session.ouch) { const r = hole.getBoundingClientRect(); if (event.clientX >= r.left - 6 && event.clientX <= r.right + 6 && event.clientY >= r.top - 6 && event.clientY <= r.bottom + 6) { session.ouch = true; teethSay('いたっ！ そこは むしば…'); } }
    const left = session.spots.filter(spot => spot.dataset.clean !== 'true').length;
    zoom.dataset.left = String(left);
    if (!left && !session.finishing) { session.finishing = true; session.pressed = false; finishBrushing(); }
  }
  function finishBrushing() {
    const session = state.teethSession; if (!session) return;
    const petId = session.petId; const bedtime = session.bedtime;
    // 練習中のよごれは画面の中だけ。実際のむしばは歯医者さんで治す。
    const result = session.practice ? { done:false, cavity:Teeth.hasCavity(state.data, petId) } : Teeth.brush(state.data, petId, new Date());
    const zoom = $('teeth-zoom');
    if (zoom) {
      zoom.dataset.result = result.cavity ? 'cavity' : 'clean';
      if (!result.cavity) {
        zoom.dataset.shine = 'true';
        const face = zoom.querySelector('.tz-face');
        // 口の両側からほっぺへ。歯と目には重ねない。
        [[16,56,11],[84,69,12],[8,44,6],[92,51,7],[23,82,6],[77,38,6]].forEach(([x,y,size],i) => {
          const star = el('i','tz-star',{'aria-hidden':'true'});
          star.style.cssText = `left:${x}%;top:${y}%;width:${size}%;animation-delay:${.42+i*.13}s`;
          face.appendChild(star);
        });
      }
    }
    teethSay(result.cavity ? 'ピカピカ！ …でも ここ いたい' : Teeth.phrases.shine);
    playPetSound(result.cavity ? 'sad' : 'happy');
    if (result.done) { addRitualBond(1); noteSulkCare(); save(); }
    teethLater(() => {
      endTeethSession('done');
      const node = petNode(petId);
      if (node && !result.cavity) { node.dataset.teeth = 'shine'; window.setTimeout(() => { const n = petNode(petId); if (n && n.dataset.teeth === 'shine') delete n.dataset.teeth; }, 1800); }
      /* おやすみから来たときは、みんな みがき終わったら「これで ねられるね」（もう一度 おやすみ を押すと眠る） */
      const text = result.cavity ? Teeth.phrases.cavityLeft : (bedtime && !teethNeedingNow().length ? Teeth.phrases.bedtimeDone : Teeth.phrases.shine);
      setPetState(petId, result.cavity ? 'sad' : 'happy');
      showPetBubble(petId, text); bubble(text); speak(text, result.cavity ? 'sad' : 'happy');
      updateScreen();
      /* 2匹ともよごれていたら、もう1匹ぶん はぶらしが残る（applyTeethAttributes が出す） */
    }, 2250);
  }
  /* ---- はいしゃさん ---- */
  function runDoctorIntro() {
    const session = state.teethSession; const zoom = $('teeth-zoom'); if (!session || !zoom) return;
    /* はいしゃさん（この作品のための新しい人物。白い丸い体・水色のぼうし・おでこの鏡・丸めがね） */
    const doctor = el('div', 'tz-doctor', { 'aria-hidden':'true' });
    ['tz-doc-cap','tz-doc-mirror','tz-doc-glass tz-doc-glass-left','tz-doc-glass tz-doc-glass-right','tz-doc-smile','tz-doc-coat'].forEach(name => doctor.appendChild(el('i', name)));
    zoom.appendChild(doctor);
    session.step = 'intro';
    teethSay('こんにちは。おくちを みせてね');
    playPetSound('curious');
    teethLater(() => { teethSay('あーん'); }, 1700);
    teethLater(() => {
      const mouth = zoom.querySelector('.tz-mouth');
      if (!mouth || !mouth.querySelector('.tz-hole')) { endTeethSession('cancel'); return; }
      session.step = 'germs';
      /* 小さな口でも3匹を隠さず、別々に押せるよう口全体を基準に置く。 */
      const positions = [[21, 49], [50, 62], [79, 49]];
      positions.forEach(([x, y], index) => {
        const germ = el('button', 'tz-germ', { type:'button', 'aria-label':'むしばきん' });
        germ.style.left = `${x}%`; germ.style.top = `${y}%`; germ.style.animationDelay = `${index * -0.4}s`;
        germ.appendChild(el('i', 'tz-germ-eye')); germ.appendChild(el('i', 'tz-germ-eye'));
        mouth.appendChild(germ);
      });
      session.germs = positions.length;
      zoom.dataset.step = 'germs';
      teethSay('むしばきんを ゆびで つついて やっつけよう！');
    }, 3400);
  }
  function doctorTap(event) {
    const session = state.teethSession; const zoom = $('teeth-zoom'); if (!session || !zoom) return;
    if (session.step === 'germs') {
      const germ = event.target.closest('.tz-germ');
      if (!germ || germ.dataset.popped === 'true') return;
      germ.dataset.popped = 'true';
      playPetSound('curious');
      window.setTimeout(() => germ.remove(), 420);
      session.germs -= 1;
      if (session.germs > 0) { teethSay(`ポン！ あと ${session.germs}ひき`); return; }
      session.step = 'fill';
      zoom.dataset.step = 'fill';
      teethSay('やったね！ あなを タッチして ふさごう');
      return;
    }
    if (session.step === 'fill') {
      const hole = zoom.querySelector('.tz-hole'); if (!hole) return;
      const r = hole.parentElement.getBoundingClientRect();
      if (event.clientX < r.left - 18 || event.clientX > r.right + 18 || event.clientY < r.top - 18 || event.clientY > r.bottom + 18) return;
      session.step = 'done';
      hole.dataset.filled = 'true';
      delete zoom.dataset.step;
      zoom.dataset.shine = 'true';
      playPetSound('happy');
      teethSay('よく がんばったね！ はみがき わすれないでね');
      const sticker = el('i', 'tz-sticker', { 'aria-hidden':'true' }); sticker.textContent = '🌟'; zoom.appendChild(sticker);
      finishDoctor();
    }
  }
  function finishDoctor() {
    const session = state.teethSession; if (!session) return;
    const petId = session.petId;
    const result = Teeth.treat(state.data, petId, new Date());
    if (result.done) { state.data.mood = Life.clamp((Number(state.data.mood) || 0) + 10); addRitualBond(1); noteSulkCare(); }
    save();
    teethLater(() => {
      endTeethSession('done');
      const node = petNode(petId);
      if (node) { node.dataset.teeth = 'shine'; window.setTimeout(() => { const n = petNode(petId); if (n && n.dataset.teeth === 'shine') delete n.dataset.teeth; }, 1800); }
      setPetState(petId, 'happy');
      showPetBubble(petId, Teeth.phrases.cured); bubble(Teeth.phrases.cured); speak(Teeth.phrases.cured, 'happy');
      updateScreen();
    }, 2600);
  }
  /* おやすみを押したとき：起きている子の歯が よごれていたら、眠る前に歯みがきへ誘う。
     同じよごれでは1回だけ（×で閉じたあと もう一度 おやすみ を押せば、そのまま眠れる。むしばになる流れは今までどおり） */
  function teethBeforeSleep() {
    if (!Teeth || !state.data || state.teethSession || state.ritualMealBusy) return false;
    const pets = teethNeedingNow(); if (!pets.length) return false;
    const key = pets.map(id => id + ':' + state.data.teeth[id].dirtyAt).join('|');
    if (state.teethBedtimeKey === key) return false;
    cancelTwoPetMoment('teeth'); cancelCompanionMoment();
    if (!startTeethSession('brush', { bedtime:true })) return false;
    state.teethBedtimeKey = key;
    return true;
  }
  function bindTeethBrushing() {
    if (!Teeth) return;
    /* 子どもが自分で押したものなので、自動で始まった2匹のやりとり・相棒の場面より優先する（ほかのボタンと同じ） */
    const press = mode => { if (!state.teethSession) { cancelTwoPetMoment('teeth'); cancelCompanionMoment(); } if (startTeethSession(mode)) return; /* 一瞬ほかの場面と重なったときは、少し待って2回までやり直す */ [600, 1500].forEach(ms => window.setTimeout(() => { if (!state.teethSession && !document.hidden) startTeethSession(mode); }, ms)); };
    $('play-brush-button').addEventListener('click', () => {
      $('play-menu-dialog').close();
      if (state.teethSession) return;
      if (state.ritualMealBusy) { showToast('たべおわったら みがこうね'); return; }
      if (!teethPetsNow(() => true).length) { showToast('なでて おこしてね'); return; }
      cancelTwoPetMoment('teeth');
      cancelCompanionMoment();
      if (!startTeethSession('brush', { fromPlay:true })) showToast('すこし まってから みがこうね');
    });
    const brushButton = $('teeth-brush'); if (brushButton) brushButton.addEventListener('click', event => { event.stopPropagation(); press('brush'); });
    const doctorButton = $('teeth-doctor'); if (doctorButton) doctorButton.addEventListener('click', event => { event.stopPropagation(); press('doctor'); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) endTeethSession('hidden'); });
  }
  /* --- 拗ねる・戻る（sulk-engine.js が無くても落ちない。部品が無くても落ちない） --- */
  function sulkingNow() { return Boolean(Sulk && state.data && Sulk.isSulking(state.data, new Date())); }
  /* 遊びの状態（この間は data-sulk の見た目を止める） */
  function sulkStatePlaying(value) { return ['happy', 'talking', 'listening', 'thinking'].includes(value) || String(value || '').indexOf('copy-') === 0; }

  function refreshSulkVisual() {
    if (!Sulk || !state.data) return;
    const sulking = Sulk.isSulking(state.data, new Date());
    if (!sulking) {
      ['pet-1', 'pet-2'].forEach(id => { const node = petNode(id); if (node && node.dataset.sulk !== 'half') delete node.dataset.sulk; });
      clearSulkResume();
      return;
    }
    const playing = ['pet-1', 'pet-2'].some(id => { const node = petNode(id); return node && sulkStatePlaying(node.dataset.state); });
    if (playing) {
      state.sulkPlayingSeen = true;
      ['pet-1', 'pet-2'].forEach(id => { const node = petNode(id); if (node && node.dataset.sulk !== 'half') delete node.dataset.sulk; });
      /* 遊び中は5秒タイマーだけ止める（「遊んでいた」印は消さない。消すと終わった直後に背中へ戻ってしまう） */
      window.clearTimeout(state.sulkResumeTimer); state.sulkResumeTimer = null; state.sulkResumeAt = 0;
      return;
    }
    /* 遊びが終わったら5秒だけ待って戻す（タイマーは1本） */
    if (state.sulkPlayingSeen) { state.sulkPlayingSeen = false; state.sulkResumeAt = Date.now() + 5000; }
    if (state.sulkResumeAt && state.sulkResumeAt > Date.now()) { armSulkResume(); return; }
    ['pet-1', 'pet-2'].forEach(id => { const node = petNode(id); if (node && node.dataset.sulk !== 'half') node.dataset.sulk = 'away'; });
  }
  function armSulkResume() { window.clearTimeout(state.sulkResumeTimer); state.sulkResumeTimer = window.setTimeout(() => { state.sulkResumeTimer = null; refreshSulkVisual(); }, Math.max(200, (Number(state.sulkResumeAt) || 0) - Date.now())); }
  function clearSulkResume() { window.clearTimeout(state.sulkResumeTimer); state.sulkResumeTimer = null; state.sulkResumeAt = 0; state.sulkPlayingSeen = false; }
  function sulkTick(now = new Date()) { if (!Sulk || !state.data) return; refreshSulkVisual(); updateSulkPanel(); }
  /* 起動時・再表示時に呼ぶ。前回から3日以上あいていればその場で拗ねる */
  function sulkOnOpen() {
    if (!Sulk || !state.data) return false;
    const entered = Sulk.onOpen(state.data, new Date());
    save();
    refreshSulkVisual();
    updateSulkPanel();
    return entered;
  }
  /* --- 週ごとの成長（growth-engine.js が無くても落ちない。部品が無くても落ちない） --- */
  /* 起動時に1回だけ判定。段階4に届いたその瞬間だけ「せいちょうしたみたい」＋既存のうれしい反応（hopの重ね方はCSS側[data-growth="4"]が担う） */
  function growthOnOpen() {
    if (!Growth || !state.data) return;
    const result = Growth.onOpen(state.data, new Date());
    save();
    refreshGrowthVisual();
    if (result.justReachedMax) {
      bubble(Growth.phrases.levelUp);
      setState('happy');
      playPetSound('happy');
      playNameCry();
    }
  }

  function refreshGrowthVisual() {
    if (!Growth || !state.data) return;
    const stage = Growth.getStage(state.data);
    ['pet-1', 'pet-2'].forEach(id => { const node = petNode(id); if (!node) return; if (stage > 0) node.dataset.growth = String(stage); else delete node.dataset.growth; });
  }
  function updateGrowthPanel() {
    if (!Growth || !state.data || !state.data.growth) return;
    const toggle = $('growth-toggle'); if (toggle) toggle.checked = state.data.growth.enabled !== false;
    const label = $('growth-stage-label'); if (!label) return;
    label.textContent = `段階 ${Growth.getStage(state.data)}/4`;
  }
  /* --- 世代交代（generation-engine.js が無くても落ちない。部品が無くても落ちない） --- */



  function generationOnOpen() {
    if (!Generation || !state.data) return;
    const result = Generation.onOpen(state.data, new Date());
    refreshTalents();
    announceGrowth(result);
    save();
    refreshGenerationVisual();
    updateGenerationPanel();
  }





  function showGenerationEvent(result) {
    if (!Generation || !result || !state.data) return;
    const phrases = Generation.phrases || {};
    const quiet = !result.advanced && !result.bornChild && !result.departed && !result.newGeneration;
    /* みんな ねている時は、ふきだし・鳴き声を出さず、画面下の知らせだけにする */
    const asleep = stageAsleep();
    const bubble = text => asleep ? showToast(text) : bubbleSay(text);
    if (result.advanced && !result.bornChild && !result.departed && !result.newGeneration) {
      bubble(`${LIFE_STAGE_LABELS[result.lifeStage] || 'こども'}に なったよ`);
      if (asleep) return;
      setState('happy');
      playPetSound('happy');
      playNameCry();
      return;
    }
    if (quiet && result.soonAdult && generationNoticeOnce('soonAdult')) { bubble(phrases.soonAdult); return; }
    if (quiet && result.wantsChild && generationNoticeOnce('wantsChild')) { bubble(phrases.wantsChild); return; }
    if (quiet && result.needCare > 0 && result.wantsChild && generationNoticeOnce('needMore')) { bubble(phrases.needMore); return; }
    if (result.bornChild > 0) { bubble(phrases.born); openNewbornBox(result.bornChild); return; }
    if (result.newGeneration) {
      renderTwoPets();
      bubble('おやは たびへ。' + state.data.generation.generation + 'だいめだよ！');
      return;
    }
    if (result.departed) { bubble(phrases.depart); ['pet-1', 'pet-2'].forEach(id => { const node = petNode(id); if (node) node.dataset.away = 'true'; }); return; }
    if (result.parentsVisiting) { bubble(result.returned ? phrases.returned : phrases.visitStay); }
  }
  /* 1日1回までの知らせ（mono: と同じやり方。daily.seenReplyIds に gen: つきで残し、daily は日付でリセットされる） */
  function generationNoticeOnce(key) {
    const mark = `gen:${key}`;
    const seen = state.data.daily.seenReplyIds || [];
    if (seen.includes(mark)) return false;
    state.data.daily.seenReplyIds = [...seen, mark].slice(-50);
    return true;
  }

  function openNewbornBox(bornChild, edit = false) {
    const gen = state.data.generation;
    const box = $('newborn-box');
    if (!box || bornChild < 1 || bornChild > gen.childrenBorn) return;
    state.newbornIndex = bornChild - 1;
    box.hidden = false;
    box.querySelector('label').textContent = bornChild + 'にんめの なまえを ' + (edit ? 'きめよう' : 'つけてね');
    const input = $('newborn-input');
    input.value = gen.childNames[state.newbornIndex] || '';
    renderNursery();
    if (edit) { input.focus(); input.select(); }
  }
  function renderNursery() {
    const row = $('nursery'), box = $('newborn-box'), gen = state.data.generation;
    if (!row || !gen) return;
    const count = gen.lifeStage === 'adult' ? gen.childrenBorn : 0;
    if (!count || state.newbornIndex >= count) box.hidden = true;
    row.hidden = !count;
    const asleep = stageAsleep();
    row.dataset.asleep = String(asleep);
    while (row.childElementCount > count) row.lastElementChild.remove();
    for (let i = 0; i < count; i++) {
      let baby = row.children[i];
      if (!baby) {
        baby = el('button','newborn',{type:'button'});
        const body = el('span','newborn-body',{'aria-hidden':'true'});
        for (const part of ['ear','eye','cheek','foot']) {
          for (const side of ['left','right']) body.appendChild(el('i','nb-' + part + ' nb-' + side));
        }
        body.appendChild(el('i','nb-smile'));
        baby.append(body,el('span','newborn-name'));
        baby.addEventListener('click', () => openNewbornBox(i + 1, true));
        row.appendChild(baby);
      }
      const name = gen.childNames[i] || '';
      baby.dataset.color = i ? 'blue' : gen.firstChildColor || 'pink';
      baby.setAttribute('aria-expanded',String(!box.hidden && state.newbornIndex === i));
      baby.setAttribute('aria-controls','newborn-box');
      baby.setAttribute('aria-label',(i + 1) + 'にんめの あかちゃん ' + name + (asleep ? '（ねんね中）' : '') + '、なまえを つける');
      const label = baby.lastElementChild;
      const text = name || 'なまえをつける';
      if (label.textContent !== text) label.textContent = text;
    }
  }
  /* data-life / data-adult / data-away / data-white の付け外し。高い声の子だけ2代目以降にピンクか白、低い声の子は青のまま */
  function refreshGenerationVisual() {
    if (!Generation || !state.data) return;
    const gen = state.data.generation;
    if (!gen || typeof gen !== 'object') return;
    const stage = Generation.STAGES.includes(gen.lifeStage) ? gen.lifeStage : 'baby';
    const away = gen.away === true;
    ['pet-1', 'pet-2'].forEach(id => {
      const node = petNode(id); if (!node) return;
      node.dataset.life = stage;
      if (stage === 'adult' && Generation.ADULT_TYPES.includes(gen.adultType)) node.dataset.adult = gen.adultType; else delete node.dataset.adult;
      if (away) node.dataset.away = 'true'; else delete node.dataset.away;
      if (id === 'pet-1' && Number(gen.generation) >= 2 && gen.highVoiceColor === 'white') node.dataset.white = 'true'; else delete node.dataset.white;
      node.style.setProperty('--pet-hue', id === 'pet-2' ? '205' : '340');
    });
  }
  function updateGenerationPanel() {
    if (!Generation || !state.data || !state.data.generation) return;
    renderNursery();
    const label = $('generation-label'); if (!label) return;
    const gen = state.data.generation;
    const stage = Generation.STAGES.includes(gen.lifeStage) ? gen.lifeStage : 'baby';
    label.textContent = `${Math.max(1, Math.floor(Number(gen.generation) || 1))}代目・${LIFE_STAGE_LABELS[stage]}`;
  }
  /* 世話の各受け口の「あと」に呼ぶ。戻った瞬間の進行（half3秒→おかえり）はここで行う */
  function noteSulkCare() {
    if (!Sulk || !state.data) return false;
    const returned = Sulk.care(state.data, new Date());
    if (!returned) return false;
    clearSulkResume();
    save();
    ['pet-1', 'pet-2'].forEach(id => { const node = petNode(id); if (node) node.dataset.sulk = 'half'; });
    const petId = activePetId();
    bubble(Sulk.phrases.half); showPetBubble(petId, Sulk.phrases.half);
    speak(Sulk.phrases.half, 'curious');
    window.clearTimeout(state.sulkHalfTimer);
    state.sulkHalfTimer = window.setTimeout(() => {
      state.sulkHalfTimer = null;
      ['pet-1', 'pet-2'].forEach(id => { const node = petNode(id); if (node) delete node.dataset.sulk; });
      refreshSulkVisual();
      const text = Sulk.withName(Sulk.phrases.back, state.data.childName);
      bubble(text); showPetBubble(petId, text);
      setPetState(petId, 'happy');
      playPetSound('happy');
      speak(text, 'happy');
      save(); updateScreen();
    }, 3000);
    return true;
  }
  /* 世話に数えないこと（おはなし・まねっこ）。返った言葉があれば出す。戻さない */
  function noteSulkTalk() {
    if (!Sulk || !state.data) return '';
    const word = Sulk.noteTalk(state.data, new Date());
    if (word) save();
    return word;
  }
  /* 拗ねている間は名前を呼ばない（既存の挨拶の「○○ちゃん」を外す） */
  function sulkNameless(text) {
    const name = String(state.data && state.data.childName || '').trim();
    return sulkingNow() && name ? String(text).split(`、${name}ちゃん`).join('') : text;
  }
  function updateSulkPanel() {
    if (!Sulk || !state.data || !state.data.sulk) return;
    const toggle = $('sulk-toggle'); if (toggle) toggle.checked = state.data.sulk.enabled !== false;
    const status = $('sulk-status'); if (!status) return;
    status.textContent = sulkingNow() ? `すねている（${Math.max(1, Sulk.daysAway(state.data, new Date()))}日ぶり）` : 'ふつう';
  }
  /* おはなしの返事が終わってから、小さく一言出す（世話に数えないので戻さない） */
  function sulkTalkSoon(petId = activePetId()) {
    const word = noteSulkTalk();
    if (!word) return;
    window.setTimeout(() => { if (!state.echoSession && !stageAsleep() && !petSleepingNow(petId)) { showPetBubble(petId, word); playPetSound('quiet'); playNameCry(petId); } }, 3200);
  }
  function welcomeOnOpen(previousSeen, firstToday) { if (stageAsleep()) { setState('sleepy', 0); return; } if (Ritual && Ritual.isDrowsy && Ritual.isDrowsy(state.data, activePetId(), new Date())) { bubble(Ritual.phrases.drowsy); setState('sleepy', 1500); return; } if (sulkingNow()) { bubble(Sulk.phrases.first); playNameCry(); return; } const now = new Date(); const gap = Date.parse(previousSeen || '') && now.getTime() - Date.parse(previousSeen) >= 86400000; const activePetIsSleeping = petSleepingNow(activePetId()); const helpedKind = firstToday && Trouble ? Trouble.helpedYesterday(state.data, now) : null; const message = helpedKind && Trouble.phrases[helpedKind] ? Trouble.phrases[helpedKind].nextDay : activePetIsSleeping ? 'ねむねむ。おかえり' : gap ? 'あえた。うれしい' : firstToday ? (now.getHours() < 12 ? 'おはよ。きょうもあえた' : 'こんにちは。あえたね') : 'おかえり。ここだよ'; bubble(message); if (activePetIsSleeping) setState('sleepy', 0); else { setState('happy'); speak(message, 'happy'); } }
  function updateLookDirection() {
    if (!state.data || document.hidden) return;
    ['pet-1', 'pet-2'].forEach(petId => {
      const node = petNode(petId);
      if (!node) return;
      const sleepingNow = petSleepingNow(petId);
      if (sleepingNow) { node.style.setProperty('--look-x', '0px'); return; }
      const slot = document.querySelector(`.pet-slot[data-pet-id="${petId}"]`);
      if (slot && slot.dataset.attention === 'true') { node.style.setProperty('--look-x', '0px'); return; }
      const petRect = node.getBoundingClientRect();
      const petCenterX = petRect.left + petRect.width / 2;
      let lookX = 0;
      const puni = $('puni');
      if (puni) {
        const puniRect = puni.getBoundingClientRect();
        const puniCenterX = puniRect.left + puniRect.width / 2;
        const distPuni = Math.abs(puniCenterX - petCenterX);
        if (distPuni <= 200) {
          lookX = (puniCenterX > petCenterX ? 1 : -1) * (3 + 5 * (1 - distPuni / 200));
        }
      }
      if (lookX === 0) {
        const otherPetId = petId === 'pet-1' ? 'pet-2' : 'pet-1';
        const otherNode = petNode(otherPetId);
        if (otherNode) {
          const otherRect = otherNode.getBoundingClientRect();
          const otherCenterX = otherRect.left + otherRect.width / 2;
          const distOther = Math.abs(otherCenterX - petCenterX);
          if (distOther <= 150) {
            lookX = (otherCenterX > petCenterX ? 1 : -1) * (3 + 5 * (1 - distOther / 150));
          }
        }
      }
      node.style.setProperty('--look-x', `${lookX}px`);
    });
    state.lookDirectionTimer = setTimeout(updateLookDirection, 150 + Math.floor(Math.random() * 50));
  }
  function scheduleYawn(petId) {
    if (!state.data || !Life) return;
    const timer = state.yawnTimers[petId];
    if (timer) { clearTimeout(timer); state.yawnTimers[petId] = null; }
    if (petSleepingNow(petId)) return;
    const node = petNode(petId);
    if (!node) return;
    const slot = document.querySelector(`.pet-slot[data-pet-id="${petId}"]`);
    if (slot && slot.dataset.attention === 'true') return;
    if (state.echoSession || state.game) return;
    const now = new Date();
    const sleepHours = Life.PET_SLEEP_HOURS && Life.PET_SLEEP_HOURS[petId] || { start:22, end:8 };
    const [startH, startM] = (sleepHours.start || '22:00').split(':').map(Number);
    const [endH, endM] = (sleepHours.end || '8:00').split(':').map(Number);
    const sleepStart = new Date(now);
    sleepStart.setHours(startH, startM || 0, 0, 0);
    const sleepEnd = new Date(now);
    sleepEnd.setHours(endH, endM || 0, 0, 0);
    if (sleepEnd < sleepStart) sleepEnd.setDate(sleepEnd.getDate() + 1);
    const thirtyBefore = new Date(sleepStart.getTime() - 30 * 60 * 1000);
    if (now < thirtyBefore || now >= sleepStart) return;
    const delay = 60000 + Math.floor(Math.random() * 90000);
    state.yawnTimers[petId] = setTimeout(() => {
      if (!state.data || petSleepingNow(petId)) return;
      const n = petNode(petId);
      const s = document.querySelector(`.pet-slot[data-pet-id="${petId}"]`);
      if (n && s && s.dataset.attention !== 'true' && !state.echoSession && !state.game) {
        n.dataset.yawn = 'true';
        setTimeout(() => { if (n) delete n.dataset.yawn; }, 1200);
      }
      scheduleYawn(petId);
    }, delay);
  }
  function scheduleRoll(petId) {
    if (!state.data) return;
    const timer = state.rollTimers[petId];
    if (timer) { clearTimeout(timer); state.rollTimers[petId] = null; }
    if (!petSleepingNow(petId)) return;
    const slot = document.querySelector(`.pet-slot[data-pet-id="${petId}"]`);
    if (!slot) return;
    const delay = 40000 + Math.floor(Math.random() * 60000);
    state.rollTimers[petId] = setTimeout(() => {
      if (!state.data || !petSleepingNow(petId)) return;
      const s = document.querySelector(`.pet-slot[data-pet-id="${petId}"]`);
      if (s) {
        s.dataset.roll = 'true';
        setTimeout(() => { if (s) delete s.dataset.roll; }, 3000);
      }
      scheduleRoll(petId);
    }, delay);
  }
  function initialize() {
    if (speechAvailable) { refreshVoices(); window.speechSynthesis.onvoiceschanged = refreshVoices; }
    const savedData = readData(); const previousSeen = savedData && savedData.lastSeenAt; const firstToday = !!savedData && (!previousSeen || Life.today(previousSeen) !== Life.today(new Date())); state.data = savedData;
    if (savedData && savedData.petName && savedData.petName !== 'ぽこ' && petInfo('pet-1').name === 'ぽこ' &&
        savedData.generation?.generation === 1 && (!savedData.generation.petName || savedData.generation.petName === 'ぽこ')) nameFirstPet(savedData.petName);
    applyElapsed();
    if (!state.data) { state.setupPending = true; state.data = Life.createDefaultState(new Date()); state.data.lastSeenAt = new Date().toISOString(); $('setup-dialog').showModal(); }
    state.voice = VoiceMemory ? new VoiceMemory.VoiceMemory() : null; state.photoEngine = PhotoFrame ? new PhotoFrame.PhotoFrame() : null; state.radioEngine = RadioBox ? new RadioBox.RadioRecorder() : null;
    state.musicAudioBus = MusicBus && MusicBus.MusicAudioBus ? new MusicBus.MusicAudioBus() : null;
    const musicRoute = state.musicAudioBus && state.musicAudioBus.ensure ? state.musicAudioBus.ensure() : null;
    if (MusicRecording && MusicRecording.MusicRecordingController) {
      state.musicRecorder = new MusicRecording.MusicRecordingController({ audioBus:state.musicAudioBus, radioEngine:state.radioEngine, onChange:value => musicRecordingUi(value) });
    }
    if (MusicLearning && MusicLearning.MusicLearningController) {
      state.musicLearning = new MusicLearning.MusicLearningController({ onInstrumentChange: value => state.musicRhythm?.setInstrument(value), scoreData: window.LittleCompanionMusicScoreData || null, trackIds: MusicBox ? MusicBox.TRACKS.map(track => track.id) : [], audioContext:musicRoute && musicRoute.context, outputNode:musicRoute && musicRoute.output, beforePlay: () => {
        if (state.data && state.data.soundMode === 'text') { showMusicMuteHint(); return false; }
        if (state.musicPlayer && state.musicPlayer.trackId) { state.musicPlayer.stop(); musicRefresh(); }
        return true;
      }, onChange: value => {
        document.body.classList.toggle('music-learning-playing', Boolean(value.active || value.playing));
      } });
      state.musicLearning.select('ofuro');
      state.musicLearning.mount($('music-learning-root'));
    }
    if (MusicVideo) state.musicVideo = MusicVideo.mount({ audioBus:state.musicAudioBus, beforeView:() => { musicStop(); cancelMusicRecording('video-view'); } });
    if (MusicRhythm && MusicRhythm.MusicRhythmController) {
      state.musicRhythm = new MusicRhythm.MusicRhythmController({ fitKeys:true, recordClock:recordClockChime, onRunStart:controller => state.musicVideo?.start(controller), onRunFinish:value => state.musicVideo?.finish(value), onRunCancel:() => { state.musicVideo?.cancel(); if (state.musicRecorder?.clockRequested) cancelMusicRecording(); }, onInstrumentChange: value => state.musicLearning?.setInstrument(value), scoreData:window.LittleCompanionMusicScoreData || null, trackIds:MusicBox ? MusicBox.TRACKS.map(track => track.id) : [], audioContext:musicRoute && musicRoute.context, outputNode:musicRoute && musicRoute.output, beforePlay:() => {
        if (state.data && state.data.soundMode === 'text') { showMusicMuteHint(); return false; }
        if (state.musicPlayer && state.musicPlayer.trackId) { state.musicPlayer.stop(); musicRefresh(); }
        if (state.musicLearning) state.musicLearning.stop();
        return true;
      }, onChange:value => { document.body.classList.toggle('music-rhythm-playing', Boolean(value.active)); } });
      const effects = window.LittleCompanionMusicEffects;
      let storage; try { storage = window.localStorage; } catch (_) {}
      const effectsMode = effects.load(storage);
      state.musicRhythm.setEffectsMode(effectsMode);
      const effectsSelect = $('music-effects-mode');
      effectsSelect.value = effectsMode;
      effectsSelect.addEventListener('change', () => { effects.save(storage,effectsSelect.value); state.musicRhythm.setEffectsMode(effectsSelect.value); });
      state.musicRhythm.motionQuery?.addEventListener?.('change', () => state.musicRhythm.paint());
      state.musicRhythm.select('twinkle');
      state.musicRhythm.mount($('music-rhythm-root'));
    }
    const pendingDeletionRetry = retryPendingDeletions(); refreshVoiceCount();
    Story.restore(state.data); ensureCompanionSession(); ensureTwoPetSession(); restoreTroubleOnLoad(); ritualTick(); sulkOnOpen(); generationOnOpen(); growthOnOpen(); puniWakeCheck(); { if (Ritual && state.data && Ritual.mealPrefOnOpen) { const pref = Ritual.mealPrefOnOpen(state.data, new Date()); if (pref.changed) save(); } }
    updateScreen(); if (savedData) { welcomeOnOpen(previousSeen, firstToday); const resumedStory = Story.resume(state.data); if (resumedStory) storyPresent(resumedStory); else if (!Story.isActive(state.data) && !sulkingNow()) weekStartDay(); scheduleYesterday(); } setSeen();
    bindRoomActions();
    bindTalentBook();
    $('setup-dialog').addEventListener('cancel', event => event.preventDefault());
    $('setup-form').addEventListener('submit', event => { event.preventDefault(); const petName = nameForStorage($('setup-pet-name').value, 'ぽこ'); const childName = nameForStorage($('setup-child-name').value, ''); state.setupPending = false; nameFirstPet(petName.value); state.data.childName = childName.value; const initialProfile = (state.data.profiles || []).find(item => item.id === state.data.activeProfileId); if (initialProfile) initialProfile.childName = childName.value; state.data.soundMode = document.querySelector('input[name="setup-sound"]:checked').value === 'on' ? 'pet' : 'text'; $('setup-dialog').close(); bubble(state.data.childName ? `こんにちは、${state.data.childName}。あえたね` : 'こんにちは。あえたね'); updateScreen(); if (!Life.isQuietTime(new Date())) speak('こんにちは。あえたね'); save(); if (petName.personal || childName.personal) showToast('個人情報らしい名前は覚えないよ'); noteInteraction(); });
    document.querySelectorAll('.care-button').forEach(button => button.addEventListener('click', () => care(button.dataset.action)));
    let pointerStart = null; let holdTimer = null; let holdTriggered = false;
    ['pet-1','pet-2'].forEach(petId => { const node = petNode(petId); bindEarlyWakeTap(node, petId); node.addEventListener('pointerdown', event => { noteTroubleHiccupTap(petId); if (node.dataset.state === 'sleepy') { handleSleepyPetTouch(node); return; } if (petId !== activePetId()) { if (state.game || state.echoSession || state.director || companionActive() || twoPetActive() || state.recognizing || stageAsleep()) return; if (node.dataset.attention === 'true') { const slot = node.closest('.pet-slot'); if (slot) delete slot.dataset.attention; node.dataset.attention = 'false'; window.clearTimeout(state.attentionTimer); if (Life && Life.setActivePetId) { Life.setActivePetId(state.data, petId, activeProfileId()); save(); updateScreen(); playPetSound('happy'); } } else { const slot = node.closest('.pet-slot'); if (slot) slot.dataset.attention = 'true'; node.dataset.attention = 'true'; playPetSound('curious'); state.attentionTimer = window.setTimeout(() => { const n = petNode(petId); const s = n && n.closest('.pet-slot'); if (n) n.dataset.attention = 'false'; if (s) delete s.dataset.attention; }, 3000); } tryRitualWake(petId); return; } pointerStart = { x:event.clientX, y:event.clientY, time:Date.now() }; holdTriggered = false; try { node.setPointerCapture(event.pointerId); } catch (_) {} holdTimer = window.setTimeout(() => { if (pointerStart) { holdTriggered = true; performTouch('hold'); } }, 650); }); node.addEventListener('pointermove', event => { if (!pointerStart) return; const movedX = event.clientX - pointerStart.x; const movedY = event.clientY - pointerStart.y; if (Math.hypot(movedX, movedY) >= 20 && !holdTriggered) { window.clearTimeout(holdTimer); holdTimer = null; } }); node.addEventListener('pointerup', event => { if (!pointerStart) return; window.clearTimeout(holdTimer); const touch = { durationMs:Date.now() - pointerStart.time, deltaX:event.clientX - pointerStart.x, deltaY:event.clientY - pointerStart.y }; if (!holdTriggered) performTouch(Life.classifyTouch(touch)); pointerStart = null; }); node.addEventListener('pointercancel', () => { window.clearTimeout(holdTimer); pointerStart = null; }); }); { const puni = $('puni'); if (puni) { puni.addEventListener('pointerdown', handleTroublePuniPoke); puni.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') handleTroublePuniPoke(event); }); puni.addEventListener('pointerdown', handlePuniPoke); puni.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handlePuniPoke(); } }); } }
    [['trouble-book','book',''],['trouble-ball','ball',''],['trouble-window','window',''],['trouble-leaf-1','leaf','pet-1'],['trouble-leaf-2','leaf','pet-2']].forEach(([id, kind, petId]) => { const part = $(id); if (!part) return; part.addEventListener('click', () => tryResolveTroubleTarget(kind, petId)); if (part.tagName !== 'BUTTON') part.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); tryResolveTroubleTarget(kind, petId); } }); });
    { const troubleToggle = $('trouble-toggle'); if (troubleToggle) troubleToggle.addEventListener('change', () => { if (!state.data || !state.data.trouble) return; state.data.trouble.enabled = troubleToggle.checked; save(); updateTroublePanel(); scheduleTrouble(); }); }
    bindTeethBrushing();
    { const ritualMenu = $('ritual-menu'); if (ritualMenu) ritualMenu.querySelectorAll('.ritual-food').forEach(button => button.addEventListener('click', () => { tryRitualFeed(button.dataset.food); })); }
    { const ritualToggle = $('ritual-toggle'); if (ritualToggle) ritualToggle.addEventListener('change', () => { if (!state.data || !state.data.ritual) return; state.data.ritual.enabled = ritualToggle.checked; save(); ritualTick(); renderTwoPets(); updateScreen(); }); }
    { const sulkToggle = $('sulk-toggle'); if (sulkToggle) sulkToggle.addEventListener('change', () => { if (!state.data || !state.data.sulk || !Sulk) return; Sulk.setEnabled(state.data, sulkToggle.checked, new Date()); save(); refreshSulkVisual(); updateSulkPanel(); renderTwoPets(); updateScreen(); }); }
    { const growthToggle = $('growth-toggle'); if (growthToggle) growthToggle.addEventListener('change', () => { if (!state.data || !state.data.growth || !Growth) return; Growth.setEnabled(state.data, growthToggle.checked); save(); updateGrowthPanel(); updateScreen(); }); }
    $('talk-button').addEventListener('click', () => { cancelTwoPetMoment('conversation'); cancelEcho(); state.recognizing ? stopRecognition() : startRecognition(); });
    $('teach-word-button').addEventListener('click', () => { if (!state.data || !Story || Life.isSafetyPaused(state.data)) return; cancelTwoPetMoment('teaching'); cancelCompanionMoment(); cancelEcho(); hideQuestion(); const event = Story.startTeaching(state.data, {source:'manual',now:new Date()}); if (event) { state.storyDraft = null; storyPresent(event); save(); updateScreen(); } else showToast('いまのことばを教え終わってから、つぎを教えてね'); });
    $('echo-button').addEventListener('click', runEcho); $('echo-press-button').addEventListener('click', runEcho); $('echo-stop-button').addEventListener('click', () => finishEcho('stop'));
    $('voice-test-button').addEventListener('click', testVoice);
    $('play-light-button').addEventListener('click', () => { $('play-menu-dialog').close(); startMiniGame(); }); $('play-echo-button').addEventListener('click', openEchoPetMenu); $('play-menu-close').addEventListener('click', () => $('play-menu-dialog').close()); $('echo-pet-back').addEventListener('click', () => { $('echo-pet-dialog').close(); $('play-menu-dialog').showModal(); }); $('echo-pet-1-button').addEventListener('click', () => startManualEcho('pet-1')); $('echo-pet-2-button').addEventListener('click', () => startManualEcho('pet-2')); { const both = $('echo-pet-both-button'); if (both) both.addEventListener('click', () => startManualEcho('both')); }
    $('tuning-record-button').addEventListener('click', recordTuning); $('tuning-stop-button').addEventListener('click', () => { if (state.voice && state.voice.finishTemporaryRecording()) { $('tuning-stop-button').disabled = true; $('tuning-status').textContent = '録音を止めています'; } }); $('tuning-play-button').addEventListener('click', playTuning); $('tuning-reset-button').addEventListener('click', () => { const petId=selectedTuningPetId(); if(state.data.echoVoiceOverrides)delete state.data.echoVoiceOverrides[petId]; save(); loadTuning(petId); }); $('tuning-pet-select').addEventListener('change', () => loadTuning()); ['tuning-pitch','tuning-speed','tuning-double','tuning-brightness','tuning-timing-mode'].forEach(id => $(id).addEventListener(id === 'tuning-timing-mode' ? 'change' : 'input', saveTuning));
    $('game-target').addEventListener('click', scoreGameTarget); $('game-end').addEventListener('click', () => finishMiniGame('end'));
    $('keyboard-toggle').addEventListener('click', () => toggleTextEntry($('text-entry').hidden));
    $('send-button').addEventListener('click', () => handleMessage($('message-input').value)); $('message-input').addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) handleMessage(event.target.value); });
    $('sound-toggle').addEventListener('click', () => { const wasOff = state.data.soundMode === 'text'; state.data.soundMode = wasOff ? 'pet' : 'text'; if (!wasOff) { cancelMusicRecording('mute'); musicStop(); cancelTwoPetMoment('sound-off'); cancelCompanionMoment(); cancelEcho(); if (speechAvailable) window.speechSynthesis.cancel(); } save(); updateScreen(); if (wasOff) testVoice(); });
    $('parent-open').addEventListener('click', () => { cancelTwoPetMoment('modal'); cancelCompanionMoment(); cancelEcho(); updateScreen(); $('parent-dialog').showModal(); });
    $('profile-select').addEventListener('change', event => switchFamily(event.target.value));
    $('profile-add').addEventListener('click', () => { const profile = Life.addProfile(state.data, $('profile-add-input').value, new Date()); if (!profile) { showToast('呼び名を確認してね'); return; } $('profile-add-input').value = ''; const added = save(); updateScreen(); if (added) showToast('呼び名を追加したよ'); });
    $('profile-list').addEventListener('click', async event => { const selectId = event.target && event.target.dataset.profileSelect; const deleteId = event.target && event.target.dataset.profileDelete; if (selectId) await switchFamily(selectId); if (deleteId) await deleteProfileWithLedger(deleteId); });
    $('speech-input-toggle').addEventListener('change', event => { state.data.speechInputEnabled = event.target.checked; save(); }); $('speech-output-toggle').addEventListener('change', event => { state.data.soundMode = event.target.checked ? (state.data.soundMode === 'text' ? 'pet' : state.data.soundMode) : 'text'; if (!event.target.checked) { cancelMusicRecording('mute'); musicStop(); cancelTwoPetMoment('sound-off'); cancelCompanionMoment(); cancelEcho(); } save(); updateScreen(); }); $('sound-mode-select').addEventListener('change', event => { state.data.soundMode = event.target.value; if (event.target.value === 'text') { cancelMusicRecording('mute'); musicStop(); cancelTwoPetMoment('sound-off'); cancelCompanionMoment(); cancelEcho(); } save(); updateScreen(); }); $('voice-memory-toggle').addEventListener('change', event => { state.data.voiceMemoryEnabled = event.target.checked; if (!event.target.checked && state.voice) { discardTuningBlob(); state.voice.invalidate(); } save(); updateScreen(); }); $('echo-mode-toggle').addEventListener('change', event => { state.data.echoModeEnabled = event.target.checked; if (!event.target.checked) cancelEcho(); save(); updateScreen(); });
    $('camera-toggle').addEventListener('change', event => setCamera(event.target.checked)); $('camera-stop').addEventListener('click', () => { $('camera-toggle').checked = false; setCamera(false); });
    { const photoToggle = $('photo-frame-toggle'); if (photoToggle) photoToggle.addEventListener('change', event => { if (!state.data) return; state.data.photoFrameEnabled = event.target.checked; if (!event.target.checked) closePhotoSession(); save(); updateScreen(); }); }
    $('play-photo-button').addEventListener('click', () => { $('play-menu-dialog').close(); startPhotoSession(); });
    /* ラジカセくん（ろくおんあそび）。保護者トグルをオフにしたら、開いていたら閉じてマイクも止める */
    { const radioToggle = $('radio-toggle'); if (radioToggle) radioToggle.addEventListener('change', event => { if (!state.data) return; state.data.radioPlayEnabled = event.target.checked; if (!event.target.checked) { cancelMusicRecording('settings-off'); closeRadioPlay(); } musicRecordingUi(); save(); updateScreen(); }); }
    $('play-radio-button').addEventListener('click', () => { $('play-menu-dialog').close(); openRadioPlay(); });
    $('radio-record-button').addEventListener('click', () => { if (state.radioRecording) stopRadioRecord(); else runRadioRecord(); });
    $('radio-play-normal').addEventListener('click', () => playRadio('normal'));
    $('radio-play-poko').addEventListener('click', () => playRadio('pet-1'));
    $('radio-play-fuwa').addEventListener('click', () => playRadio('pet-2'));
    $('radio-dialog').addEventListener('close', stopRadioActivities);
    /* おんがく（♪）。曲が終わったら（・読み込みに失敗したら）止まった状態へ戻す。次の曲へは進まない・くり返しもしない */
    {
      if (MusicBox) {
        state.musicPlayer = new MusicBox.MusicPlayer({ audioBus:state.musicAudioBus, onCreate:audio => {
          audio.addEventListener('ended', () => musicStop());
          audio.addEventListener('error', () => { if (audio.getAttribute('src')) musicStop(); });  /* 止めるとき src を外した分の知らせは無視する */
        } });
        buildMusicCards();
      }
      musicRefresh();
      $('music-open').addEventListener('click', openMusicDialog);
      $('music-stop').addEventListener('click', musicStop);
      $('music-record-button').addEventListener('click', toggleMusicRecording);
      $('music-listen-mode').addEventListener('click', () => setMusicMode('listen'));
      $('music-learn-mode').addEventListener('click', () => setMusicMode('learn'));
      $('music-rhythm-mode').addEventListener('click', () => setMusicMode('rhythm'));
      $('music-dialog').addEventListener('close', () => { cancelMusicRecording('closed'); musicLearningStop(); if (state.musicRhythm) state.musicRhythm.stop(); });
      setMusicMode('rhythm');
      musicRecordingUi();
    }
    /* マイクの前置きの画面（👍）とブロック中の絵（🎤🚫）。👍で進む・とじるで戻る・Escや画面の裏で取りやめ */
    { const gate = $('mic-gate'); if (gate) { gate.addEventListener('close', micGateOnClose); gate.addEventListener('cancel', () => { micGateResult = 'cancel'; }); } }
    { const gateOk = $('mic-gate-ok'); if (gateOk) gateOk.addEventListener('click', () => { micGateResult = 'approved'; hideMicGate(); }); }
    { const gateClose = $('mic-gate-close'); if (gateClose) gateClose.addEventListener('click', () => { micGateResult = 'denied'; hideMicGate(); }); }
    $('photo-capture').addEventListener('click', takePhoto); $('photo-retry').addEventListener('click', retakePhoto); $('photo-keep').addEventListener('click', keepPhoto); $('photo-cancel').addEventListener('click', closePhotoSession);
    { const wall = $('photo-frame-wall'); if (wall) wall.addEventListener('click', event => { const button = event.target && event.target.closest ? event.target.closest('.wall-photo') : null; if (!button) return; const photo = (state.photoList || []).find(item => item.id === button.dataset.photoId); if (photo) openPhotoViewer(photo); }); }
    $('photo-peel').addEventListener('click', peelPhoto);
    $('photo-clear-button').addEventListener('click', () => { $('photo-clear-confirm-box').hidden = false; $('forget-confirm-box').hidden = true; $('voice-clear-confirm-box').hidden = true; }); $('photo-clear-cancel').addEventListener('click', () => { $('photo-clear-confirm-box').hidden = true; }); $('photo-clear-confirm').addEventListener('click', async () => { const engine = state.photoEngine; const removed = engine ? await engine.clearAll() : { ok:true }; if (!removed.ok) { $('photo-count').textContent = '消せません。もう一度ためしてね'; return; } $('photo-clear-confirm-box').hidden = true; await refreshPhotoWall(); showToast('写真をぜんぶ消しました'); });
    $('edit-name').addEventListener('click', () => { cancelTwoPetMoment('modal'); cancelEcho(); $('name-edit-input').value = state.data.petName; $('name-edit-box').hidden = false; $('forget-confirm-box').hidden = true; $('name-edit-input').focus(); });
    $('name-save').addEventListener('click', () => { const petName = nameForStorage($('name-edit-input').value, 'ぽこ'); nameFirstPet(petName.value); $('name-edit-box').hidden = true; const saved = save(); updateScreen(); if (saved) showToast(petName.personal ? '個人情報らしい名前は覚えないよ' : '名前を変えたよ'); });
    $('name-cancel').addEventListener('click', () => { $('name-edit-box').hidden = true; });
    $('newborn-later').addEventListener('click', () => { $('newborn-box').hidden = true; renderNursery(); });
    $('newborn-box').addEventListener('submit', event => {
      event.preventDefault();
      const index = state.newbornIndex;
      if (!Generation || $('newborn-box').hidden || !(index < state.data.generation.childrenBorn)) return;
      const stored = nameForStorage($('newborn-input').value, '');
      if (stored.personal) { showToast('個人情報らしい名前は覚えないよ'); return; }
      if (!stored.value) return;
      const previous = state.data.generation.childNames;
      Generation.setChildName(state.data, index, stored.value);
      if (!save()) {
        state.data.generation.childNames = previous;
        showToast('なまえを ほぞんできなかったよ');
        return;
      }
      $('newborn-box').hidden = true;
      renderNursery();
      /* みんな ねている時は ふきだしで しゃべらせない（名前が決まったことだけ 静かに知らせる） */
      if (stageAsleep()) showToast(stored.value + 'に きめたよ');
      else bubble(stored.value + '、よろしくね！');
    });
    $('forget-button').addEventListener('click', () => { cancelTwoPetMoment('deleting'); cancelCompanionMoment(); cancelEcho(); $('forget-confirm-box').hidden = false; $('name-edit-box').hidden = true; });
    $('forget-cancel').addEventListener('click', () => { $('forget-confirm-box').hidden = true; });
    $('learned-words').addEventListener('click', async event => { const id = event.target && event.target.dataset.forgetWord; if (!id) return; await deleteWordWithLedger(activeProfileId(), id); });
    $('voice-record-button').addEventListener('click', () => { cancelEcho(); recordWordVoice(); }); $('voice-clear-button').addEventListener('click', () => { cancelEcho(); $('voice-clear-confirm-box').hidden = false; $('forget-confirm-box').hidden = true; }); $('voice-clear-cancel').addEventListener('click', () => { $('voice-clear-confirm-box').hidden = true; }); $('voice-clear-confirm').addEventListener('click', async () => { cancelEcho(); const removed = state.voice ? await state.voice.clearAll() : { ok:true }; if (!removed.ok) { $('voice-memory-status').textContent = '消せません。もう一度ためしてね'; return; } $('voice-clear-confirm-box').hidden = true; await refreshVoiceCount(); showToast('声の記憶を消しました'); });
    $('forget-confirm').addEventListener('click', async () => { musicStop(); try { if (state.musicVideo) await state.musicVideo.clear(); } catch (_) { showToast('演奏動画を消せません。もう一度ためしてね'); return; } cancelMusicRecording('forget'); cancelTwoPetMoment('deleting'); cancelCompanionMoment(); cancelEcho(); const removed = state.voice ? await state.voice.clearAll() : { ok:true }; if (!removed.ok) { $('forget-confirm-box').hidden = false; showToast('声の記憶を消せません。もう一度ためしてね'); return; } const photosRemoved = state.photoEngine ? await state.photoEngine.clearAll() : { ok:true }; if (!photosRemoved.ok) { $('forget-confirm-box').hidden = false; showToast('写真を消せません。もう一度ためしてね'); return; } const radioRemoved = state.radioEngine ? await state.radioEngine.clear() : { ok:true }; if (!radioRemoved.ok) { $('forget-confirm-box').hidden = false; showToast('ろくおんを消せません。もう一度ためしてね'); return; } state.radioClip = null; discardTuningBlob(); localStorage.removeItem(STORAGE_KEY); stopCamera(); clearTimeout(state.growthTimer); clearTimeout(state.yesterdayTimer); state.data = Life.createDefaultState(new Date()); state.data.lastSeenAt = new Date().toISOString(); state.storyDraft = null; state.voiceTarget = null; ensureCompanionSession(); ensureTwoPetSession(); restoreTroubleOnLoad(); ritualTick(); sulkOnOpen(); scheduleTrouble(); const resetSaved = save(); updateScreen(); $('forget-confirm-box').hidden = true; $('parent-dialog').close(); await refreshVoiceCount(); if (resetSaved) { bubble('また、はじめまして'); showToast('記憶を消しました'); } });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelMusicRecording('hidden'); musicStop(); cancelTwoPetMoment('hidden'); if (state.activityLock) state.activityLock.activateHardBlock('hidden'); cancelCompanionMoment(); cancelEcho(); discardTuningBlob(); closePhotoSession(); stopRadioActivities(); if (state.voice) state.voice.invalidate(); clearSpontaneous(); clearSpeechWatchdog(); window.clearTimeout(state.storyRecallTimer); state.storyRecallTimer = null; stopPetAudio(); if (speechAvailable) window.speechSynthesis.cancel(); window.clearTimeout(state.lookDirectionTimer); state.lookDirectionTimer = null; ['pet-1','pet-2'].forEach(id => { if (state.yawnTimers[id]) { clearTimeout(state.yawnTimers[id]); state.yawnTimers[id] = null; } if (state.rollTimers[id]) { clearTimeout(state.rollTimers[id]); state.rollTimers[id] = null; } }); } else if (!($('setup-dialog') && $('setup-dialog').open)) { if (state.activityLock) state.activityLock.clearHardBlock('hidden'); noteInteraction(); ritualTick(); sulkTick(); scheduleStoryRecall(); updateScreen(); updateLookDirection(); scheduleYawn('pet-1'); scheduleYawn('pet-2'); scheduleRoll('pet-1'); scheduleRoll('pet-2'); } else { clearSpontaneous(); window.clearTimeout(state.storyRecallTimer); state.storyRecallTimer = null; updateScreen(); } }); window.addEventListener('pagehide', () => { cancelMusicRecording('pagehide'); musicStop(); cancelTwoPetMoment('pagehide'); cancelCompanionMoment(); cancelEcho(); discardTuningBlob(); if (state.voice) state.voice.invalidate(); });
    if (savedData) pendingDeletionRetry.finally(() => { scheduleSpontaneous(); scheduleTrouble(); scheduleStoryRecall(); scheduleCompanionMoment(); scheduleTwoPetMoment(); updateLookDirection(); scheduleYawn('pet-1'); scheduleYawn('pet-2'); scheduleRoll('pet-1'); scheduleRoll('pet-2'); });
    window.setInterval(() => { if (state.data && !document.hidden) renderTwoPets(); }, 60000);
    schedulePuniWander();
    window.setInterval(() => { if (state.data && !document.hidden) { ritualTick(); sulkTick(); puniWakeCheck(); } }, 60000);
    if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js?v=nursery-sleep-125').catch(() => {}));
  }
  function showToast(message) { const node = $('toast'); node.textContent = message; node.classList.add('show'); setTimeout(() => node.classList.remove('show'), 2200); }
  initialize();
})();
