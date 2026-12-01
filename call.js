(()=>{
'use strict';
const $=id=>document.getElementById(id);
function persisted(k,def){try{return JSON.parse(localStorage.getItem(k))||def}catch{return def}}
const lang=persisted('boca:language','en'), arabic=lang==='ar';
const translations={back:'رجوع',call:'مكالمة',title:'شاهد المباراة ويا صديقك',subtitle:'غرفة خاصة لشخصين، مكالمة صوتية ومزامنة مشاهدة الفيديو.',create:'إنشاء غرفة',createHelp:'أنشئ رمز غرفة وشاركه ويا صديقك.',createButton:'إنشاء غرفة جديدة',join:'انضمام إلى غرفة',code:'رمز الغرفة',joinButton:'انضم إلى الغرفة',cancel:'إلغاء',retry:'الرجوع للغرف',invite:'نسخ رابط الدعوة',sync:'مشاهدة متزامنة',noVideo:'لا يوجد فيديو متصل',noVideoHelp:'كل جهاز يحتاج وصول مسموح لنفس رابط الفيديو.',videoUrl:'رابط الفيديو المشترك (HTTPS)',apply:'تطبيق',videoHelp:'بالوضع العادي كل جهاز يفتح رابط الفيديو بنفسه. استخدم مشاركة الفيديو P2P أدناه لإرساله مباشرة من صاحب الغرفة إذا كان المتصفح يدعم ذلك.',guestNote:'المشاهدة تتبع صاحب الغرفة. اضغط تمكين المشاهدة إذا المتصفح طلب ذلك.',you:'أنت',mute:'كتم',leave:'إنهاء المكالمة',demoVideo:'جرّب فيديو تجريبي',notice:'المكالمة تحتاج إنترنت وخادم PeerJS لربط الجهازين. بعض الشبكات قد تمنع WebRTC. لا يمكن ضمان تطابق إطار الفيديو تماماً. بث المباريات المباشر غير مربوط حالياً.',p2pTitle:'اتصال مباشر P2P',p2pExplain:'الميكروفون وأوامر المشاهدة تنتقل عبر WebRTC مشفّر بين الجهازين. ويمكن نقل الفيديو مباشرة من المضيف إذا كان المتصفح يدعم ذلك.',sharePlayer:'مشاركة فيديو المشغّل P2P',shareScreen:'مشاركة الشاشة P2P',stopShare:'إيقاف مشاركة الفيديو',enableP2p:'▶ تشغيل فيديو الصديق P2P',p2pHint:'مشاركة الشاشة تعتمد على المتصفح وقد لا تتوفر على الآيفون. عند عدم الدعم استخدم رابط فيديو مصرح به على الجهازين.'};
Object.assign(translations,{resync:'زامن ويا الغرفة',audioOnly:'وضع الصوت فقط',matchUpdates:'أحداث المباراة',noMatchData:'ماكو مصدر موثوق مرتبط لأحداث المباراة.',matchList:'شوف جدول المباريات'});
const tr=(en,ar)=>arabic?ar:en;
const core=window.BocaMatchCore;
const qs=new URLSearchParams(location.search);
const fixture=qs.get('match')==='demo-juventus-milan'?'demo-juventus-milan':'';
let lowBandwidth=false, restoringUrl='', restoringTime=0, restoringPlaying=false, pendingResync=false;
let spoilerMode=persisted('boca:spoilers',false)===true;
if(arabic){document.documentElement.lang='ar';document.documentElement.dir='rtl';document.querySelectorAll('[data-i]').forEach(n=>{if(translations[n.dataset.i])n.textContent=translations[n.dataset.i]});}
if(persisted('boca:theme','dark')==='light'){document.body.classList.add('boca-theme-light');document.documentElement.style.colorScheme='light';}
let peer=null,connection=null,call=null,localStream=null,host=false,connected=false,room='',latestUrl='',micOn=true,alive=true;
let generation=0,remoteState=null,clockOffset=0,clockSamples=[],lastHostSequence=-1,hostSequence=0;
let canAutoplay=false,needsGesture=false,clockTimer=null,syncTimer=null,connectTimer=null,sourceRevision=0;
const video=$('shared-video'),audio=$('friend-audio'),remoteVideo=$('p2p-remote-video');
let videoMediaCall=null, incomingVideoCall=null, videoShareStream=null, sharingVideo=false, receivingVideo=false, videoShareMode='';
const state=(kind,message='')=>{['call-lobby','connecting','call-error','call-room'].forEach(id=>$(id).hidden=true);$(kind).hidden=false;if(kind==='connecting')$('connecting-message').textContent=message;if(kind==='call-error')$('error-message').textContent=message;};
function roomTools(){
 const buttons=$('resync-room'),low=$('low-bandwidth');
 if(!buttons||!low||!$('room-match-feed'))return;
 buttons.disabled=!connected||!latestUrl||lowBandwidth||receivingVideo||sharingVideo;
 low.setAttribute('aria-pressed',String(lowBandwidth));
 low.textContent=lowBandwidth?tr('Resume video','رجّع الفيديو'):tr('Audio-only mode','وضع الصوت فقط');
 $('room-match-feed').hidden=!lowBandwidth;
 $('room-match-label').textContent=fixture?tr('Juventus vs Milan · Demo fixture','يوفنتوس × ميلان · مباراة تجريبية'):'';
 if(lowBandwidth)$('room-match-note').textContent=spoilerMode
   ?tr('Scores and goals are hidden by your spoiler preference.','النتائج والأهداف مخفية حسب إعداد بدون حرق.')
   :fixture
     ?tr('Demo at 67′: Juventus 1–2 Milan. 23′ Leão · 51′ Vlahović · 58′ Pulisic. No live feed.','مثال عند الدقيقة ٦٧: يوفنتوس ١–٢ ميلان. ٢٣′ لياو · ٥١′ فلاهوفيتش · ٥٨′ بوليسيتش. مو بيانات مباشرة.')
     :tr('Live scores and text events are not connected in this local build.','النتائج المباشرة والأحداث النصية ما مربوطة بهذي النسخة المحلية.');
}
function feedback(text){$('feedback').textContent=text;$('feedback').hidden=!text;}
function status(text,quality=''){const el=$('sync-indicator');el.textContent=text;el.dataset.status=quality;}
function codeValue(v){return (v||'').trim().toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,8)}
function code(){const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';return [...crypto.getRandomValues(new Uint8Array(6))].map(b=>chars[b%chars.length]).join('')}
function videoURL(value){try{const u=new URL(value.trim(),location.href);return (u.protocol==='https:'||(u.protocol==='http:'&&u.origin===location.origin&&['localhost','127.0.0.1'].includes(u.hostname)))&&!u.username&&!u.password?u.href:''}catch{return ''}}
function detachLocalVideo(){video.pause();video.removeAttribute('src');video.load();video.hidden=true;remoteVideo.hidden=true;$('empty-video').hidden=true;$('enable-playback').hidden=true;}
function lowMode(value){if(value===lowBandwidth)return;lowBandwidth=value;pendingResync=false;
 if(value){
  if(host){restoringUrl=latestUrl;restoringTime=video.currentTime||0;restoringPlaying=!video.paused;publishSource('');}
  else{send({type:'audio-only',enabled:true});stopIncomingVideo();detachLocalVideo();}
  $('empty-video').hidden=true;$('sync-lag').textContent='—';
  status(tr('Audio only · Voice stays connected','صوت فقط · المكالمة تبقى شغالة'));
 }else if(host&&restoringUrl){
  const url=restoringUrl, at=restoringTime, playing=restoringPlaying;restoringUrl='';
  video.addEventListener('loadedmetadata',()=>{try{video.currentTime=Number.isFinite(video.duration)?Math.min(at,video.duration):at}catch{}if(playing)video.play().catch(()=>{});emitVideo();},{once:true});
  $('video-link').value=url;publishSource(url);
 }else if(!host){
  send({type:'audio-only',enabled:false});const last=remoteState;videoSource(latestUrl);remoteState=last;pendingResync=Boolean(latestUrl);
  send({type:'resync-request'});
 }else {$('empty-video').hidden=Boolean(latestUrl);status(tr('Ready to sync','جاهز للمزامنة'));}
 roomTools();}
function requestResync(){
 if(!connected||!latestUrl||lowBandwidth||receivingVideo||sharingVideo)return;
 if(host){send({...hostSnapshot(),resync:true});feedback(tr('Asked your friend’s player to resync.','طلبت من مشغّل صديقك يعيد المزامنة.'));}
 else{pendingResync=true;send({type:'resync-request'});correction(true);}
}
$('resync-room')?.addEventListener('click',requestResync);
$('low-bandwidth')?.addEventListener('click',()=>lowMode(!lowBandwidth));
function send(msg){if(connection?.open){try{connection.send(msg)}catch{}}}
function hostSnapshot(){return {type:'timeline',generation,seq:++hostSequence,position:Number(video.currentTime)||0,paused:video.paused,rate:video.playbackRate||1,hostAt:Date.now(),url:latestUrl}}
function emitVideo(){if(host&&connected)send(hostSnapshot())}
function videoSource(raw){if(host&&sharingVideo)stopP2PVideo(true);const value=raw?videoURL(raw):'';latestUrl=value;remoteState=null;lastHostSequence=-1;video.pause();video.removeAttribute('src');video.load();
 if(lowBandwidth){detachLocalVideo();status(tr('Audio only · Voice stays connected','صوت فقط · المكالمة تبقى شغالة'));roomTools();return;}
 if(value){video.src=value;video.hidden=receivingVideo;$('empty-video').hidden=true;video.controls=host;video.load();}else{video.hidden=true;$('empty-video').hidden=receivingVideo;}
 if(!host){needsGesture=false;canAutoplay=false;$('enable-playback').hidden=!value;status(tr('Waiting for video','بانتظار الفيديو'))}else status(tr('Ready to sync','جاهز للمزامنة'));
 roomTools();
}
function clearTimers(){clearInterval(clockTimer);clearInterval(syncTimer);clearTimeout(connectTimer);clockTimer=syncTimer=connectTimer=null;}
function cleanup(){stopP2PVideo(false);stopIncomingVideo();clearTimers();try{call?.close()}catch{}try{connection?.close()}catch{}try{peer?.destroy()}catch{}localStream?.getTracks().forEach(track=>track.stop());audio.srcObject=null;call=null;connection=null;peer=null;localStream=null;connected=false;clockSamples=[];clockOffset=0;remoteState=null;}
function leave(){cleanup();host=false;room='';lowBandwidth=false;restoringUrl='';pendingResync=false;videoSource('');state('call-lobby');feedback('');history.replaceState({},'',location.pathname+(fixture?'?match='+fixture:''));}
window.addEventListener('pagehide',()=>{alive=false;cleanup()});
function friendConnected(ready){connected=ready;$('p2p-status').textContent=ready?tr('WebRTC connected','WebRTC متصل'):tr('Not connected','غير متصل');$('person-count').textContent=ready?'2 / 2':'1 / 2';$('friend-icon').textContent=ready?'●':'○';$('friend-name').textContent=ready?tr('Your friend','صديقك'):tr('Waiting for friend','بانتظار صديقك');$('friend-status').textContent=ready?tr('Connected','متصل'):tr('Not connected','غير متصل');$('room-status').textContent=ready?tr('Friend connected','الصديق متصل'):tr('Waiting for friend','بانتظار الصديق');if(!ready)status(tr('Waiting for connection','بانتظار الاتصال'));roomTools();}
function setCall(incoming){call=incoming;incoming.on('stream',stream=>{audio.srcObject=stream;audio.play().catch(()=>feedback(tr('Tap audio Play to hear your friend.','اضغط تشغيل الصوت حتى تسمع صديقك.')));});incoming.on('error',()=>feedback(tr('Audio connection failed. Check microphone access.','تعذّر الصوت، تأكد من صلاحية المايكروفون.')));}
// Guest estimates host clock against its own using NTP's 4 timestamps.
// Minimum-RTT sample limits asymmetric queueing bias; fresh samples are retained.
function clockProbe(){if(connected&&!host)send({type:'clock-ping',t0:Date.now()});}
function takeClockSample(msg){const t3=Date.now(),t0=Number(msg.t0),t1=Number(msg.t1),t2=Number(msg.t2);if(![t0,t1,t2].every(Number.isFinite))return;
 const rtt=(t3-t0)-(t2-t1),offset=((t1-t0)+(t2-t3))/2;
 if(rtt<0||rtt>5000||Math.abs(offset)>86400000)return;
 clockSamples.push({rtt,offset,at:t3});clockSamples=clockSamples.filter(s=>t3-s.at<30000).slice(-20);
 const best=clockSamples.reduce((a,b)=>a.rtt<=b.rtt?a:b);
 clockOffset=best.offset;if(!receivingVideo&&!lowBandwidth)$('sync-lag').textContent=`RTT ${Math.round(best.rtt)} ms`;
}
function correction(force=false){if(lowBandwidth||receivingVideo||host||!connected||!remoteState||video.hidden||video.readyState<1)return;
 const s=remoteState, target=core?core.driftTarget(s,Date.now(),clockOffset,video.duration):
   Math.max(0,Number(s.position)+(s.paused?0:Math.max(0,Date.now()+clockOffset-Number(s.hostAt))/1000*Number(s.rate||1)));
 if(target==null)return;
 const actual=video.currentTime||0,drift=target-actual;
 if(force||pendingResync){try{video.currentTime=target;pendingResync=false;feedback(tr('Playback was realigned with the room.','رجّعنا توقيت الفيديو ويا الغرفة.'));}catch{}}
 $('sync-lag').textContent=`${Math.round(drift*1000)} ms ${tr('drift','فرق')}`;
 if(s.paused){if(!video.paused)video.pause();if(Math.abs(drift)>.12)try{video.currentTime=target}catch{}video.playbackRate=s.rate||1;status(tr('Paused · estimated alignment','متوقف · التزامن تقديري'),'ok');return;}
 if(Math.abs(drift)>.20){try{video.currentTime=target}catch{}}
 // For small delays speed up/slow down by up to 8% rather than jumping.
 video.playbackRate=Math.max(.90,Math.min(1.10,(s.rate||1)+(Math.abs(drift)<.075?0:drift*.35)));
 if(video.paused&&!needsGesture){const p=video.play();p?.then(()=>{canAutoplay=true;needsGesture=false;$('enable-playback').hidden=true}).catch(()=>{needsGesture=true;$('enable-playback').hidden=false;status(tr('Tap Enable playback','اضغط تمكين المشاهدة'),'bad')});}
 else status(Math.abs(drift)<.25?tr('● Synchronized','● متزامن'):tr('● Correcting delay','● تصحيح التأخير'),Math.abs(drift)<.25?'ok':'bad');
}
function handleMessage(msg){if(!msg||typeof msg!=='object')return;
 if(msg.type==='resync-request'&&host){send({...hostSnapshot(),resync:true});return;}
 if(msg.type==='audio-only'&&host){if(msg.enabled===true&&sharingVideo)stopP2PVideo(true);return;}
 if(msg.type==='p2p-video-start'&&!host){if(!receivingVideo)$('p2p-status').textContent=tr('Connecting P2P video…','ربط فيديو P2P…');return;}
 if(msg.type==='p2p-video-stop'&&!host){stopIncomingVideo();return;}
 if(msg.type==='hello'&&host){send({type:'source',url:latestUrl,generation});send(hostSnapshot());return;}
 if(msg.type==='clock-ping'&&host){const t1=Date.now();send({type:'clock-pong',t0:msg.t0,t1,t2:Date.now()});return;}
 if(msg.type==='clock-pong'&&!host){takeClockSample(msg);return;}
 if(msg.type==='source'&&!host){const rev=Number(msg.generation)||0;if(rev<sourceRevision)return;sourceRevision=rev;videoSource(msg.url||'');send({type:'source-ready',generation:rev});return;}
 if(msg.type==='source-ready'&&host){emitVideo();return;}
 if(msg.type==='timeline'&&!host){const gen=Number(msg.generation)||0,seq=Number(msg.seq)||0;
 if(gen<sourceRevision||gen===sourceRevision&&seq<=lastHostSequence)return;
 if(gen>sourceRevision){sourceRevision=gen;videoSource(msg.url||'')}
 if(!lowBandwidth&&!video.getAttribute('src')&&msg.url){videoSource(msg.url);sourceRevision=gen;}
 lastHostSequence=seq;remoteState=msg;correction(msg.resync===true);}
}
function setupConnection(conn){if(connection&&connection!==conn&&connection.open){conn.close();return}connection=conn;
 conn.on('open',()=>{if(!alive)return;clearTimeout(connectTimer);friendConnected(true);send({type:'hello'});if(host){send({type:'source',url:latestUrl,generation});emitVideo()}
 clockProbe();clearInterval(clockTimer);clockTimer=setInterval(clockProbe,1500);clearInterval(syncTimer);syncTimer=setInterval(()=>{if(host)emitVideo();else correction()},400);
 });
 conn.on('data',handleMessage);
 conn.on('close',()=>{stopP2PVideo(false);stopIncomingVideo();if(alive){clearTimers();friendConnected(false)}});
 conn.on('error',()=>feedback(tr('Connection interrupted.','انقطع الاتصال.')));
}
// Optional one-way P2P video sharing over WebRTC, separate from the two-way voice call.
// The host initiates a second media connection; the guest only receives it.
function showSharingState(){
 const active=sharingVideo;
 $('p2p-share-player').hidden=active;$('p2p-share-screen').hidden=active;$('p2p-stop-video').hidden=!active;
 $('p2p-status').textContent=active?tr('Sending video P2P','إرسال فيديو P2P'):connected?tr('WebRTC connected','WebRTC متصل'):tr('Not connected','غير متصل');
 roomTools();
}
function stopP2PVideo(notify=true){
 if(!sharingVideo&&!videoMediaCall&&!videoShareStream)return;
 sharingVideo=false;videoShareMode='';
 const c=videoMediaCall;videoMediaCall=null;
 if(c){try{c.close()}catch{}}
 const stream=videoShareStream;videoShareStream=null;
 stream?.getTracks().forEach(track=>{try{track.stop()}catch{}});
 if(notify)send({type:'p2p-video-stop'});
 showSharingState();
}
function stopIncomingVideo(){
 receivingVideo=false;
 try{remoteVideo.pause()}catch{}
 remoteVideo.srcObject=null;remoteVideo.hidden=true;
 $('p2p-enable-remote').hidden=true;
 video.hidden=lowBandwidth||!latestUrl;
 $('empty-video').hidden=lowBandwidth||!!latestUrl;
 $('p2p-status').textContent=connected?tr('WebRTC connected · URL sync','WebRTC متصل · مزامنة الرابط'):tr('Not connected','غير متصل');
 if(remoteState&&latestUrl)correction();roomTools();
}
function acceptP2PVideo(stream){
 if(lowBandwidth){try{incomingVideoCall?.close()}catch{}return;}
 if(!stream?.getVideoTracks?.().length){feedback(tr('Friend video has no video track.','فيديو الصديق لا يحتوي مسار صورة.'));return;}
 receivingVideo=true;roomTools();video.pause();video.hidden=true;$('empty-video').hidden=true;
 remoteVideo.srcObject=stream;remoteVideo.hidden=false;
 $('p2p-status').textContent=tr('P2P video live','فيديو P2P مباشر');
 $('sync-lag').textContent=tr('Live WebRTC stream','بث WebRTC مباشر');
 status(tr('● Direct media stream (latency varies)','● بث مباشر (التأخير متغير)'),'ok');
 remoteVideo.play().then(()=>{$('p2p-enable-remote').hidden=true}).catch(()=>{
   $('p2p-enable-remote').hidden=false;
   feedback(tr('Tap Play P2P video to allow playback.','اضغط تشغيل فيديو P2P للسماح بالتشغيل.'));
 });
}
async function startP2PVideo(mode){
 if(lowBandwidth||!host||!connected||!peer||!connection?.open){feedback(tr('Connect your friend first.','اربط اتصال صديقك أولاً.'));return;}
 if(sharingVideo)stopP2PVideo(true);
 let stream;
 try{
   if(mode==='screen'){
     if(!navigator.mediaDevices?.getDisplayMedia)throw new Error(tr('Screen sharing is not supported by this browser. Try P2P player sharing or synchronized URL.','مشاركة الشاشة غير مدعومة. جرب مشاركة المشغّل أو مزامنة الرابط.'));
     stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
   }else{
     const capture=video.captureStream||video.mozCaptureStream;
     if(!capture)throw new Error(tr('Player capture is not supported on this phone/browser. Try screen sharing on desktop or synced URL.','التقاط فيديو المشغّل غير مدعوم بهذا الهاتف. استخدم مشاركة الشاشة على الكمبيوتر أو مزامنة الرابط.'));
     if(video.readyState<2)throw new Error(tr('Load and start the video first, then share it.','حمّل وشغّل الفيديو أولاً ثم شاركه.'));
     stream=capture.call(video);
   }
   if(!stream?.getVideoTracks?.().length)throw new Error(tr('No shareable video track. DRM-protected or restricted video cannot be shared.','ماكو فيديو قابل للمشاركة. الفيديو المحمي أو المقيّد ما ينشارك.'));
   videoShareStream=stream;
   const outgoing=peer.call(connection.peer,stream,{metadata:{kind:'boca-p2p-video',room}});
   if(!outgoing)throw new Error(tr('Could not start P2P video connection.','تعذّر بدء اتصال فيديو P2P.'));
   videoMediaCall=outgoing;sharingVideo=true;videoShareMode=mode;
   stream.getVideoTracks().forEach(track=>track.addEventListener?.('ended',()=>{if(sharingVideo)stopP2PVideo(true)},{once:true}));
   outgoing.on('error',()=>{if(videoMediaCall===outgoing){stopP2PVideo(true);feedback(tr('P2P video connection failed.','فشل اتصال فيديو P2P.'))}});
   outgoing.on('close',()=>{if(videoMediaCall===outgoing)stopP2PVideo(true)});
   send({type:'p2p-video-start',mode});showSharingState();
   feedback(tr('Sharing video directly over WebRTC.','جاري مشاركة الفيديو مباشرة عبر WebRTC.'));
 }catch(e){stream?.getTracks?.().forEach(t=>{try{t.stop()}catch{}});stopP2PVideo(false);feedback(e?.message||tr('P2P video unavailable.','فيديو P2P غير متاح.'))}
}
$('p2p-share-player').addEventListener('click',()=>startP2PVideo('player'));
$('p2p-share-screen').addEventListener('click',()=>startP2PVideo('screen'));
$('p2p-stop-video').addEventListener('click',()=>stopP2PVideo(true));
$('p2p-enable-remote').addEventListener('click',()=>{
 remoteVideo.play().then(()=>{$('p2p-enable-remote').hidden=true}).catch(()=>feedback(tr('Playback blocked by browser. Tap the video itself.','المتصفح منع التشغيل. اضغط الفيديو نفسه.')));
});

function loadPeer(){if(window.Peer)return Promise.resolve(window.Peer);return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js';s.onload=()=>window.Peer?resolve(window.Peer):reject(new Error('PeerJS is unavailable'));s.onerror=()=>reject(new Error('Unable to load the call library'));document.head.append(s)});}
async function start(create){feedback('');const token=create?code():codeValue($('room-code').value);if(!create&&token.length!==6){feedback(tr('Enter a 6-character room code.','أدخل رمز غرفة من ٦ أحرف.'));return;}
 cleanup();host=create;room=token;generation=0;sourceRevision=0;lastHostSequence=-1;hostSequence=0;state('connecting',tr('Connecting...','جاري الاتصال...'));
 try{
 const Peer=await loadPeer();
 try{localStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false});micOn=true;}
 catch{localStream=new MediaStream();micOn=false;feedback(tr('Allow microphone access to talk. You can still join without audio.','اسمح بالمايكروفون حتى تتكلم. تكدر تدخل بدون صوت.'));}
 const p=new Peer(create?'boca-call-'+token:undefined,{debug:0});peer=p;
 p.on('error',err=>{const msg=err.type==='unavailable-id'?tr('Room code in use. Create another.','رمز الغرفة مستخدم. أنشئ غرفة جديدة.'):err.type==='peer-unavailable'?tr('Room not found. Keep the host room open.','الغرفة غير موجودة. خلي صاحب الغرفة يبقيها مفتوحة.'):tr('Connection failed. Check internet and try again.','فشل الاتصال. تأكد من الإنترنت وجرب ثانية.');if(!connected)state('call-error',msg);else feedback(msg)});
 p.on('connection',conn=>{if(create)setupConnection(conn);else conn.close()});
 p.on('call',incoming=>{
   if(!lowBandwidth&&!create&&incoming.metadata?.kind==='boca-p2p-video'&&incoming.metadata?.room===room&&incoming.peer==='boca-call-'+room){
     if(incomingVideoCall&&incomingVideoCall!==incoming)try{incomingVideoCall.close()}catch{}
     incomingVideoCall=incoming;incoming.answer();
     incoming.on('stream',acceptP2PVideo);
     incoming.on('close',()=>{if(incomingVideoCall===incoming){incomingVideoCall=null;stopIncomingVideo()}});
     incoming.on('error',()=>{if(incomingVideoCall===incoming){incomingVideoCall=null;stopIncomingVideo();feedback(tr('P2P video lost; falling back to synced URL.','انقطع فيديو P2P؛ نرجع لمزامنة الرابط.'))}});
   }else if(create&&incoming.metadata?.kind==='boca-voice'&&incoming.metadata?.room===room&&(!connection||incoming.peer===connection.peer)){
     incoming.answer(localStream?.getAudioTracks()?.length?localStream:undefined);setCall(incoming);
   }else{try{incoming.close()}catch{}}
 });
 p.on('open',()=>{$('share-code').textContent=token;$('source-box').hidden=!create;$('p2p-host-buttons').hidden=!create;$('guest-note').hidden=create;$('host-label').textContent=create?tr('HOST CONTROLS','تحكم صاحب الغرفة'):tr('HOST SYNC','مزامنة الصديق');state('call-room');friendConnected(false);history.replaceState({},'',location.pathname+'?room='+token+(fixture?'&match='+fixture:''));
 if(!create){const c=p.connect('boca-call-'+token,{reliable:true,serialization:'json'});setupConnection(c);if(localStream.getAudioTracks().length)setCall(p.call('boca-call-'+token,localStream,{metadata:{kind:'boca-voice',room:token}}));
 connectTimer=setTimeout(()=>{if(!connected&&alive){feedback(tr('Unable to join room. Check the room code.','تعذر الانضمام. تأكد من رمز الغرفة.'));}},12000);}
 });
 }catch(e){state('call-error',e?.message||tr('Call service unavailable','خدمة الاتصال غير متاحة'))}
}
$('create-room').addEventListener('click',()=>start(true));$('join-room').addEventListener('click',()=>start(false));$('room-code').addEventListener('input',e=>e.target.value=codeValue(e.target.value));$('room-code').addEventListener('keydown',e=>{if(e.key==='Enter')start(false)});
$('cancel-connect').addEventListener('click',leave);$('error-back').addEventListener('click',leave);$('leave-room').addEventListener('click',leave);
async function copy(text){try{await navigator.clipboard.writeText(text);feedback(tr('Copied','تم النسخ'))}catch{feedback(tr('Copy room code manually','انسخ الرمز الظاهر يدوياً'))}}
$('copy-code').addEventListener('click',()=>copy(room));$('copy-invite').addEventListener('click',()=>copy(location.origin+location.pathname+'?room='+room+(fixture?'&match='+fixture:'')));
$('toggle-mic').addEventListener('click',()=>{const tracks=localStream?.getAudioTracks()||[];if(!tracks.length){feedback(tr('Microphone permission needed. Rejoin after allowing access.','فعّل صلاحية المايكروفون وأعد الدخول.'));return}micOn=!micOn;tracks.forEach(t=>t.enabled=micOn);$('mic-text').textContent=micOn?tr('Mute','كتم'):tr('Unmute','إلغاء الكتم');$('mic-status').textContent=micOn?tr('Microphone on','المايكروفون يعمل'):tr('Microphone off','المايكروفون مغلق');$('mic-icon').textContent=micOn?'🎙':'✕'});
function publishSource(url){if(host&&lowBandwidth&&url){lowBandwidth=false;restoringUrl='';}generation++;videoSource(url);send({type:'source',url,generation});emitVideo();}
$('demo-video').addEventListener('click',()=>{if(!host)return;const url=location.origin+'/assets/boca-sync-demo.mp4';$('video-link').value=url;publishSource(url);feedback(tr('Demo clip ready. Press Play.','الفيديو التجريبي جاهز، اضغط تشغيل.'))});
$('apply-video').addEventListener('click',()=>{if(!host)return;const raw=$('video-link').value,url=videoURL(raw);if(raw.trim()&&!url){feedback(tr('Enter a valid HTTPS video link.','أدخل رابط HTTPS صالح.'));return}publishSource(url);feedback(url?tr('Video link shared.','تم إرسال رابط الفيديو.'):tr('Video removed.','تم إزالة الفيديو.'))});
$('enable-playback').textContent=tr('▶ Enable synchronized playback','▶ تمكين المشاهدة المتزامنة');
$('enable-playback').addEventListener('click',()=>{if(host)return;needsGesture=false;canAutoplay=true;const p=video.play();p?.then(()=>{if(remoteState?.paused)video.pause();$('enable-playback').hidden=true;correction()}).catch(()=>{canAutoplay=false;feedback(tr('Video blocked. Tap the video and allow playback.','المتصفح منع التشغيل. اضغط على الفيديو واسمح بالتشغيل.'))})});
['play','pause','seeked','ratechange','loadedmetadata'].forEach(event=>video.addEventListener(event,()=>{if(host)emitVideo();else if(event==='loadedmetadata')correction()}));
video.addEventListener('error',()=>feedback(tr('Video cannot play. Check format, CORS and permissions.','تعذّر تشغيل الفيديو. تأكد من الصيغة والصلاحيات.')));
const initial=qs.get('room');if(initial)$('room-code').value=codeValue(initial);
roomTools();
})();
