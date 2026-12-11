import './style.css';
import { createIcons, MessageCircle, Settings, AudioLines, ArrowUpRight, Maximize2, Minimize2, Mic, Square, Trash2, Copy, Check, Sun, Moon, ChevronRight, ShieldCheck, Download, CircleHelp, Volume2, SlidersHorizontal, X, ExternalLink, Upload, LoaderCircle, Smartphone, PanelLeftClose } from 'lucide';
import * as Vosk from 'vosk-browser';
import { microphoneError } from './microphone.js';

const icons={MessageCircle,Settings,AudioLines,ArrowUpRight,Maximize2,Minimize2,Mic,Square,Trash2,Copy,Check,Sun,Moon,ChevronRight,ShieldCheck,Download,CircleHelp,Volume2,SlidersHorizontal,X,ExternalLink,Upload,LoaderCircle,Smartphone,PanelLeftClose};
const icon=(name,cls='')=>`<i data-lucide="${name}" class="${cls}"></i>`;
const refreshIcons=()=>createIcons({icons});
const $=s=>document.querySelector(s);
const modelURL='https://ccoreilly.github.io/vosk-browser/models/vosk-model-small-ru-0.4.tar.gz';
const state={theme:localStorage.getItem('yasno-theme')||'light',font:localStorage.getItem('yasno-font')||'large',tab:'conversation',listening:false,starting:false,model:null,recognizer:null,stream:null,context:null,processor:null,source:null,modelFile:null,final:'',partial:'',calibrating:false};
document.documentElement.dataset.theme=state.theme;
document.documentElement.dataset.font=state.font;

$('#app').innerHTML=`
<div class="shell">
  <aside class="sidebar">
    <div class="brand"><div class="brand-icon">${icon('audio-lines')}</div><div><strong>ясно<span>.</span></strong><small>ПОНИМАТЬ ДРУГ ДРУГА</small></div></div>
    <div class="nav-label">ПРОСТРАНСТВО</div>
    <nav aria-label="Главное меню"><button class="nav-item active" data-tab="conversation">${icon('message-circle')}<span>Разговор</span><span class="nav-dot"></span></button><button class="nav-item" data-tab="settings">${icon('settings')}<span>Настройки</span></button></nav>
    <div class="sidebar-bottom"><div class="side-card"><div class="side-card-icon">✳</div><p>Слова сближают.<br><strong>Мы помогаем услышать.</strong></p><div class="side-card-line"></div><span>СОЗДАНО ДЛЯ ОБЩЕНИЯ</span></div><div class="version"><span class="status-dot"></span> Сделано с заботой <span>v 1.0</span></div></div>
  </aside>
  <main class="main">
    <header class="topbar"><div class="breadcrumb">ВАШЕ ПРОСТРАНСТВО <span>/</span> <strong id="crumb">РАЗГОВОР</strong></div><div class="top-right"><span class="privacy-pill">${icon('shield-check')} <span>Приватно на устройстве</span></span><button class="icon-button theme-quick" id="quickTheme" aria-label="Переключить тему">${icon('moon')}</button><div class="avatar">я</div></div></header>
    <section id="conversation" class="page">
      <div class="heading"><div><div class="eyebrow"><span class="tiny-spark">✳</span> ПРОСТО БЫТЬ НА СВЯЗИ</div><h1>Каждое слово <em>имеет значение.</em></h1><p>Говорите как обычно — Ясно переведёт речь в текст.</p></div><div class="heading-mark">${icon('audio-lines')}</div></div>
      <div class="conversation-grid">
        <div class="transcript-card" id="transcriptCard">
          <div class="card-top"><div><div class="section-kicker"><span class="live-dot"></span> ЖИВОЙ РАЗГОВОР</div><h2>Здесь появятся слова<span class="heading-period">.</span></h2></div><div class="card-tools"><button class="icon-button" id="clearBtn" aria-label="Очистить текст" title="Очистить текст">${icon('trash-2')}</button><button class="icon-button" id="copyBtn" aria-label="Скопировать текст" title="Скопировать текст">${icon('copy')}</button><span class="tool-divider"></span><button class="icon-button expand-button" id="fullscreenBtn" aria-label="На весь экран" title="На весь экран">${icon('maximize-2')}</button></div></div>
          <div class="transcript-body" id="transcriptBody" tabindex="0" aria-live="polite"><div class="empty-state" id="emptyState"><div class="empty-art"><div class="bubble-one">${icon('message-circle')}</div><div class="bubble-two">✳</div><div class="art-dot dot1"></div><div class="art-dot dot2"></div></div><h3>Место для вашего разговора</h3><p>Нажмите на микрофон и начните говорить.<br>Всё сказанное появится здесь.</p></div><div id="transcriptText" class="transcript-text" hidden><span id="finalText"></span><span id="partialText" class="partial"></span></div></div>
          <div class="transcript-footer"><span><span class="footer-dot"></span><span id="listenLabel">Микрофон выключен</span></span><span class="footer-hint">ТЕКСТ ПРОКРУЧИВАЕТСЯ АВТОМАТИЧЕСКИ ↓</span></div>
        </div>
        <aside class="right-column"><div class="listen-card"><div class="listen-card-top"><span>ВАШ МИКРОФОН</span>${icon('audio-lines')}</div><div class="mic-visual"><div class="mic-halo"><div class="mic-core">${icon('mic')}</div></div><span class="orbit o1"></span><span class="orbit o2"></span><span class="orbit o3"></span></div><h2 id="micTitle">Готовы к разговору?</h2><p id="micDescription">Включите микрофон, чтобы начать переводить речь в текст.</p><button class="primary-btn" id="listenBtn">${icon('mic')} <span>Начать разговор</span></button><div class="listen-note">${icon('shield-check')} Аудио не покидает устройство</div></div>
        <div class="tip-card"><div class="tip-icon">✳</div><div><strong>Небольшая подсказка</strong><p>Положите устройство между собеседниками и говорите по очереди.</p></div></div>
        </aside>
      </div>
      <div class="bottom-caption"><span>СОЗДАНО ДЛЯ ЖИВЫХ РАЗГОВОРОВ</span><span>СЛУШАТЬ. ПОНИМАТЬ. БЫТЬ РЯДОМ. <span class="caption-star">✳</span></span></div>
    </section>
    <section id="settings" class="page" hidden><div class="heading settings-heading"><div><div class="eyebrow"><span class="tiny-spark">✳</span> ВСЁ ПОД ВАШ КОМФОРТ</div><h1>Настройте <em>под себя.</em></h1><p>Немного настроек, чтобы общаться было ещё удобнее.</p></div></div>
      <div class="settings-layout"><div class="settings-main">
        <div class="settings-card"><div class="setting-title"><div class="setting-icon lime">${icon('sliders-horizontal')}</div><div><h2>Внешний вид</h2><p>Выберите комфортное оформление</p></div></div><div class="setting-row"><div><strong>Тема приложения</strong><p>Светлая или тёмная — как вам удобнее</p></div><div class="segmented"><button data-theme="light">${icon('sun')} Светлая</button><button data-theme="dark">${icon('moon')} Тёмная</button></div></div><div class="setting-row"><div><strong>Размер текста</strong><p>Размер текста в окне разговора</p></div><div class="segmented"><button data-font="large">Аа</button><button data-font="xlarge">Аа <span class="big-a">+</span></button></div></div></div>
        <div class="settings-card"><div class="setting-title"><div class="setting-icon peach">${icon('audio-lines')}</div><div><h2>Микрофон и голос</h2><p>Подготовьтесь к комфортному разговору</p></div></div><div class="setting-row calibrate-row"><div><strong>Калибровка микрофона</strong><p>Измерьте уровень звука в помещении за 5 секунд.</p><div class="meter" aria-label="Уровень микрофона"><span id="meterFill"></span></div><small id="calibrationStatus">Калибровка ещё не проводилась</small></div><button class="outline-btn" id="calibrateBtn">${icon('audio-lines')} Калибровать</button></div><div class="notice">${icon('circle-help')} <span><strong>Важно:</strong> калибровка показывает уровень шума, но не распознаёт личность говорящего. Отделение других голосов пока не поддерживается. Для лучшего результата говорите по очереди в тихом месте.</span></div></div>
        <div class="settings-card"><div class="setting-title"><div class="setting-icon blue">${icon('download')}</div><div><h2>Офлайн-распознавание</h2><p>Модель сохраняется на этом устройстве</p></div></div><div class="setting-row model-row"><div><strong>Русская языковая модель</strong><p id="modelStatus">Проверяем наличие модели…</p></div><div class="model-actions"><button class="outline-btn" id="downloadModel">${icon('download')} Скачать модель</button><label class="file-btn" for="modelUpload">${icon('upload')} Выбрать файл</label><input id="modelUpload" type="file" accept=".gz,.tgz,application/gzip" hidden></div></div><p class="setting-footnote">Для первого запуска нужен интернет и свободное место. После загрузки распознавание работает без интернета. Можно выбрать совместимую модель Vosk в формате .tar.gz.</p></div>
        <div class="settings-card"><div class="setting-title"><div class="setting-icon lavender">${icon('smartphone')}</div><div><h2>Приложение для Android</h2><p>Ясно всегда под рукой</p></div></div><div class="setting-row"><div><strong>Установочный файл APK</strong><p>Скачайте установочный файл для Android 8.0 и новее.</p></div><a class="outline-btn" id="apkDownload" href="/yasno.apk" download>${icon('download')} Скачать APK</a></div></div>
      </div><aside class="settings-aside"><div class="help-card"><div class="help-icon">✳</div><h3>Общаться — это просто.</h3><p>Ясно помогает быть ближе, даже когда слова не слышны.</p><div class="help-line"></div><span>С ЗАБОТОЙ О КАЖДОМ</span></div><div class="privacy-box">${icon('shield-check')}<div><strong>Ваш разговор — только ваш</strong><p>Распознавание происходит на устройстве. Текст не отправляется на сервер.</p></div></div></aside></div></section>
  </main>
</div><div class="toast" id="toast" role="status"></div>`;
refreshIcons();

function toast(message){const el=$('#toast');el.textContent=message;el.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove('show'),4000)}
function syncSettings(){document.querySelectorAll('[data-theme]').forEach(x=>x.classList.toggle('selected',x.dataset.theme===state.theme));document.querySelectorAll('[data-font]').forEach(x=>x.classList.toggle('selected',x.dataset.font===state.font));document.documentElement.dataset.theme=state.theme;document.documentElement.dataset.font=state.font;$('#quickTheme').innerHTML=icon(state.theme==='light'?'moon':'sun');refreshIcons()}
function setTab(tab){state.tab=tab;document.querySelectorAll('.page').forEach(x=>x.hidden=x.id!==tab);document.querySelectorAll('[data-tab]').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));$('#crumb').textContent=tab==='settings'?'НАСТРОЙКИ':'РАЗГОВОР';window.scrollTo(0,0)}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
document.querySelectorAll('[data-theme]').forEach(b=>b.onclick=()=>{state.theme=b.dataset.theme;localStorage.setItem('yasno-theme',state.theme);syncSettings()});
document.querySelectorAll('[data-font]').forEach(b=>b.onclick=()=>{state.font=b.dataset.font;localStorage.setItem('yasno-font',state.font);syncSettings()});
$('#quickTheme').onclick=()=>{state.theme=state.theme==='light'?'dark':'light';localStorage.setItem('yasno-theme',state.theme);syncSettings()};syncSettings();

function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open('yasno-models',1);r.onupgradeneeded=()=>r.result.createObjectStore('models');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
async function getModel(){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('models','readonly');const r=tx.objectStore('models').get('ru');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);tx.oncomplete=()=>db.close()})}
async function saveModel(file){const db=await openDB();return new Promise((resolve,reject)=>{const tx=db.transaction('models','readwrite');tx.objectStore('models').put(file,'ru');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}})}
function modelStatus(){ $('#modelStatus').textContent=state.modelFile?`Модель сохранена на устройстве · ${(state.modelFile.size/1024/1024).toFixed(0)} МБ`:'Модель не установлена · необходима для распознавания'; }
const isAndroidApp=navigator.userAgent.includes('YasnoAndroid/');
let builtinModel=isAndroidApp && localStorage.getItem('yasno-custom-model')!=='yes';
let modelPreparing = !builtinModel;
if(isAndroidApp){const link=$('#apkDownload');link.removeAttribute('href');link.removeAttribute('download');link.setAttribute('aria-disabled','true');link.textContent='Приложение установлено'}
if(builtinModel){$('#modelStatus').textContent='Русская модель встроена в приложение и доступна офлайн.'}
else getModel().then(file=>{state.modelFile=file;modelStatus()}).catch(()=>{$('#modelStatus').textContent='Не удалось открыть хранилище модели.'}).finally(()=>{modelPreparing=false});
async function installModel(file){if(state.listening||state.starting){toast('Сначала остановите разговор');return}if(!file || file.size<100000){toast('Файл модели слишком мал или пуст');return}await saveModel(file);state.modelFile=file;builtinModel=false;if(isAndroidApp)localStorage.setItem('yasno-custom-model','yes');if(state.model){state.model.terminate();state.model=null}modelStatus();toast('Модель сохранена. Теперь можно общаться офлайн.')}
$('#modelUpload').onchange=async e=>{try{await installModel(e.target.files[0])}catch{toast('Не удалось сохранить модель. Проверьте свободное место.')}e.target.value=''};
$('#downloadModel').onclick=async()=>{const b=$('#downloadModel');b.disabled=true;b.textContent='Загрузка модели…';try{const r=await fetch(modelURL);if(!r.ok)throw Error();const file=await r.blob();await installModel(file)}catch{toast('Не удалось скачать модель. Проверьте интернет или выберите файл вручную.')}finally{b.disabled=false;b.innerHTML=icon('download')+' Скачать модель';refreshIcons()}};

function renderTranscript(){const has=!!(state.final||state.partial);$('#emptyState').hidden=has;$('#transcriptText').hidden=!has;$('#finalText').textContent=state.final;$('#partialText').textContent=state.partial?(state.final?' ':'')+state.partial:'';const body=$('#transcriptBody');body.scrollTop=body.scrollHeight}
function renderListening(){const active=state.listening;$('#listenLabel').textContent=state.starting?'Подготовка модели…':active?'Микрофон включён':'Микрофон выключен';$('#micTitle').textContent=state.starting?'Подготавливаемся…':active?'Я вас слушаю':'Готовы к разговору?';$('#micDescription').textContent=state.starting?'Загружаем модель распознавания в память устройства.':active?'Говорите спокойно и чётко. Слова появятся слева.':'Включите микрофон, чтобы начать переводить речь в текст.';$('#listenBtn').disabled=state.starting;$('#listenBtn').innerHTML=icon(active?'square':'mic')+` <span>${active?'Остановить':'Начать разговор'}</span>`;$('.listen-card').classList.toggle('is-listening',active);refreshIcons()}
async function stopListening(){state.listening=false;state.starting=false;if(state.processor){state.processor.disconnect();state.processor.onaudioprocess=null;state.processor=null}if(state.source){state.source.disconnect();state.source=null}if(state.stream){state.stream.getTracks().forEach(t=>t.stop());state.stream=null}if(state.context){await state.context.close().catch(()=>{});state.context=null}if(state.recognizer){const recognizer=state.recognizer;state.recognizer=null;recognizer.retrieveFinalResult();setTimeout(()=>recognizer.remove(),500)}renderListening()}
function showListeningError(error){
  const message=microphoneError(error,{mediaAvailable:!!navigator.mediaDevices?.getUserMedia,isAndroidApp}); $('#listenLabel').textContent='Не удалось начать разговор'; $('#micTitle').textContent='Не удалось начать'; $('#micDescription').textContent=message; toast(message);
}
async function startListening(){
  if(state.calibrating){toast('Дождитесь окончания калибровки');return}
  if(modelPreparing){toast('Модель ещё подготавливается. Подождите и попробуйте снова.');return}
  if(!state.modelFile&&!builtinModel){toast('Сначала установите языковую модель в настройках');setTab('settings');return}
  state.starting=true;renderListening();
  try{
    if(!navigator.mediaDevices?.getUserMedia) throw new Error('MediaDevices unavailable');
    // Create and resume the context during the button gesture, before permission and model loading.
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass) throw Object.assign(new Error('AudioContext unavailable'),{name:'AudioContextError'});
    state.context=new AudioContextClass();
    const resumePromise=state.context.resume().catch(error=>{throw Object.assign(new Error(error.message),{name:'AudioContextError'})});
    // Attach a rejection handler immediately while the system permission dialog is open.
    resumePromise.catch(()=>{});
    state.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,channelCount:1},video:false});
    if(!state.model){
      const url=builtinModel?new URL('/bundled-model.bin',location.href).href:URL.createObjectURL(state.modelFile);const model=new Vosk.Model(url);
      try{
        await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error('Model loading timed out')),180000);model.on('load',message=>{clearTimeout(timer);message.result?resolve():reject(new Error('Model could not be loaded'))});model.on('error',message=>{clearTimeout(timer);reject(new Error(message.error))})});state.model=model;
      }catch(error){model.terminate();throw Object.assign(new Error(error.message),{name:'ModelError'})}finally{if(!builtinModel)URL.revokeObjectURL(url)}
    }
    await Promise.race([resumePromise,new Promise((_,reject)=>setTimeout(()=>reject(Object.assign(new Error('AudioContext resume timed out'),{name:'AudioContextError'})),8000))]);
    if(state.context.state!=='running')throw Object.assign(new Error('AudioContext is not running'),{name:'AudioContextError'});
    const recognizer=new state.model.KaldiRecognizer(state.context.sampleRate);state.recognizer=recognizer;
    recognizer.on('result',msg=>{const text=msg.result?.text?.trim();if(text){state.final+=(state.final?' ':'')+text;state.partial='';renderTranscript()}});
    recognizer.on('partialresult',msg=>{state.partial=msg.result?.partial||'';renderTranscript()});
    recognizer.on('error',msg=>{if(state.recognizer!==recognizer)return;console.error('Speech recognition error',msg.error);stopListening().then(()=>showListeningError(Object.assign(new Error(msg.error),{name:'ModelError'})))});
    state.source=state.context.createMediaStreamSource(state.stream);state.processor=state.context.createScriptProcessor(4096,1,1);
    state.processor.onaudioprocess=e=>{if(state.listening){try{recognizer.acceptWaveform(e.inputBuffer)}catch(error){console.error(error);stopListening().then(()=>showListeningError(error))}}};
    state.source.connect(state.processor);state.processor.connect(state.context.destination);state.listening=true;state.starting=false;renderListening();
    state.stream.getAudioTracks().forEach(track=>track.addEventListener('ended',()=>{if(state.listening)stopListening().then(()=>showListeningError(Object.assign(new Error('Microphone stopped'),{name:'NotReadableError'})))}));
  }catch(error){console.error(error);await stopListening();showListeningError(error)}
}
$('#listenBtn').onclick=()=>state.listening?stopListening():startListening();
$('#clearBtn').onclick=()=>{state.final='';state.partial='';renderTranscript();toast('Текст очищен')};
$('#copyBtn').onclick=async()=>{const text=[state.final,state.partial].filter(Boolean).join(' ');if(!text){toast('Пока нечего копировать');return}try{await navigator.clipboard.writeText(text);toast('Текст скопирован')}catch{toast('Не удалось скопировать текст')}};
$('#fullscreenBtn').onclick=async()=>{const card=$('#transcriptCard');if(card.classList.contains('in-app-fullscreen')){card.classList.remove('in-app-fullscreen');$('#fullscreenBtn').innerHTML=icon('maximize-2');refreshIcons();return}try{if(document.fullscreenElement)await document.exitFullscreen();else {if(!card.requestFullscreen)throw Error();await card.requestFullscreen()}}catch{card.classList.add('in-app-fullscreen');$('#fullscreenBtn').innerHTML=icon('minimize-2');refreshIcons()}};
document.addEventListener('fullscreenchange',()=>{$('#fullscreenBtn').innerHTML=icon(document.fullscreenElement?'minimize-2':'maximize-2');$('#fullscreenBtn').setAttribute('aria-label',document.fullscreenElement?'Выйти из полного экрана':'На весь экран');refreshIcons()});
$('#calibrateBtn').onclick=async()=>{if(state.listening||state.starting){toast('Сначала остановите разговор');return}state.calibrating=true;const b=$('#calibrateBtn');b.disabled=true;$('#calibrationStatus').textContent='Измеряем уровень звука…';let stream,ctx;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});ctx=new AudioContext();const analyser=ctx.createAnalyser();analyser.fftSize=2048;const source=ctx.createMediaStreamSource(stream);source.connect(analyser);const data=new Uint8Array(analyser.fftSize);const levels=[];const start=Date.now();await new Promise(resolve=>{function tick(){analyser.getByteTimeDomainData(data);let sum=0;for(const x of data)sum+=(x-128)**2;const rms=Math.sqrt(sum/data.length)/128;levels.push(rms);$('#meterFill').style.width=Math.min(100,rms*500)+'%';if(Date.now()-start<5000)requestAnimationFrame(tick);else resolve()}tick()});const avg=levels.reduce((a,b)=>a+b,0)/levels.length;$('#calibrationStatus').textContent=avg>.07?'Шумно — попробуйте найти более тихое место':'Готово · уровень фонового шума измерен';}catch{$('#calibrationStatus').textContent='Не удалось получить доступ к микрофону'}finally{stream?.getTracks().forEach(t=>t.stop());await ctx?.close();state.calibrating=false;b.disabled=false;setTimeout(()=>$('#meterFill').style.width='0%',1000)}};
if(!isAndroidApp && 'serviceWorker' in navigator && import.meta.env.PROD)navigator.serviceWorker.register('/sw.js').catch(console.error);
