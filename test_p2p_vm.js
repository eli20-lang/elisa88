const fs=require('fs'),vm=require('vm');const source=fs.readFileSync(require('path').join(__dirname,'..','call.js'),'utf8');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const devices={},world={};let waitEvents=[];
function makeDevice(name,skew,delay){let elements={},listeners={};let ctx; const now=()=>Date.now()+skew;
 class Element{constructor(id){this.id=id;this.hidden=false;this.textContent='';this.dataset={};this.style={};this.value='';this.src='';this._time=0;this._rate=1;this.paused=true;this.last=Date.now();this.readyState=0;this.handlers={};this.controls=false;}
 get currentTime(){this.tick();return this._time}set currentTime(v){this.tick();this._time=Number(v)}get playbackRate(){return this._rate}set playbackRate(v){this.tick();this._rate=Number(v)} addEventListener(k,fn){(this.handlers[k]??=[]).push(fn)} dispatch(k){for(const fn of this.handlers[k]||[])fn({target:this})} setAttribute(k,v){this[k]=v} removeAttribute(k){delete this[k]} getAttribute(k){return this[k]??null}
 pause(){this.tick();const was=this.paused;this.paused=true;if(!was)this.dispatch('pause')}
 play(){this.tick();const was=this.paused;this.paused=false;this.last=Date.now();if(was)this.dispatch('play');return Promise.resolve()}
 tick(){const t=Date.now();if(!this.paused)this._time+=Math.max(0,(t-(this.last||t))/1000)*this._rate;this.last=t}
 captureStream(){if(this.id!=='shared-video'||!this.src)return {getVideoTracks:()=>[],getTracks:()=>[]};const track={kind:'video',stop(){},addEventListener(){}};return {getVideoTracks:()=>[track],getTracks:()=>[track]}}
 load(){this.paused=true;this.currentTime=0;this.readyState=this.src?4:0;this.last=Date.now();if(this.src)setTimeout(()=>this.dispatch('loadedmetadata'),10)}
 }
 const $=id=>elements[id]??(elements[id]=new Element(id));for(const id of ['call-lobby','connecting','call-error','call-room','room-code','shared-video','friend-audio','source-box','guest-note','host-label','share-code','person-count','room-status','friend-icon','friend-name','friend-status','sync-indicator','sync-lag','empty-video','enable-playback','video-link','feedback','mic-text','mic-status','mic-icon','create-room','join-room','toggle-mic','demo-video','apply-video','copy-code','copy-invite','cancel-connect','error-back','leave-room','p2p-remote-video','p2p-status','p2p-share-player','p2p-share-screen','p2p-stop-video','p2p-host-buttons','p2p-enable-remote'])$(id);
 const video=$('shared-video');
 class E{constructor(){this.handlers={}}on(k,f){(this.handlers[k]??=[]).push(f);return this}emit(k,...x){for(const f of this.handlers[k]||[])f(...x)}}
 class Conn extends E{constructor(from,to){super();this.from=from;this.to=to;this.peer=to;this.open=false}send(data){const outgoing=JSON.parse(JSON.stringify(data));setTimeout(()=>{const peer=world[this.to];if(peer){const other=peer.connections[this.from];other?.emit('data',outgoing)}},delay)}close(){this.open=false;this.emit('close')}}
 class MediaCall extends E{constructor(source,to,stream,meta){super();this.peer=source;this.to=to;this.stream=stream;this.metadata=meta;this.other=null;}answer(stream){setTimeout(()=>{this.emit('stream',this.other.stream);if(stream)this.other.emit('stream',stream)},20)}close(){this.emit('close');this.other?.emit('close')}}
 class Peer extends E{constructor(id){super();this.id=id||'guest'+name;this.connections={};world[this.id]=this;setTimeout(()=>this.emit('open'),10)}connect(id){const c=new Conn(this.id,id);this.connections[id]=c;const h=world[id];setTimeout(()=>{if(!h){this.emit('error',{type:'peer-unavailable'});return}const remote=new Conn(id,this.id);h.connections[this.id]=remote;h.emit('connection',remote);remote.open=true;remote.emit('open');c.open=true;c.emit('open')},delay);return c}call(id,stream,opts={}){const remote=world[id];const caller=new MediaCall(this.id,id,stream,opts.metadata||{});if(!remote)return caller;const incoming=new MediaCall(this.id,id,stream,opts.metadata||{});caller.other=incoming;incoming.other=caller;setTimeout(()=>remote.emit('call',incoming),10);return caller}destroy(){delete world[this.id]}}
 const document={getElementById:$,querySelectorAll:()=>[],documentElement:{lang:'en',dir:'ltr',style:{}},head:{append(){}},createElement:()=>new Element('script')};
 const location={origin:'https://test.example',pathname:'/call.html',search:''};
 const sandbox={document,window:{Peer,BocaMatchCore:require('../boca-match-core.js'),addEventListener(){},location},localStorage:{getItem:()=>null},navigator:{mediaDevices:{getUserMedia:async()=>({getAudioTracks:()=>[],getTracks:()=>[]})},clipboard:{writeText:async()=>{}}},MediaStream:class{},URL,URLSearchParams,crypto:require('crypto').webcrypto,history:{replaceState(){}},location,console,setTimeout,clearTimeout,setInterval,clearInterval,Promise,Date:class extends Date{static now(){return now()}},Math,Number,String,JSON,Array,Uint8Array,Error,Infinity,NaN};
 ctx=vm.createContext(sandbox);vm.runInContext(source,ctx,{timeout:3000});devices[name]={elements,video,delay,skew,ctx};return devices[name]}
function trigger(d,id,event='click'){d.elements[id].dispatch(event)}
(async()=>{const h=makeDevice('h',0,Number(process.env.NET_DELAY||45)),g=makeDevice('g',1250,Number(process.env.NET_DELAY||45));
 trigger(h,'create-room');await sleep(180);const token=h.elements['share-code'].textContent;g.elements['room-code'].value=token;trigger(g,'join-room');await sleep(600);
 console.log('ROOM',token,'CONNECTED',h.elements['person-count'].textContent,g.elements['person-count'].textContent);
 trigger(h,'demo-video');await sleep(400);await h.video.play();await sleep(2800);h.video.tick();g.video.tick();console.log('PLAYBACK',JSON.stringify({host:h.video.currentTime,guest:g.video.currentTime,diff:Math.abs(h.video.currentTime-g.video.currentTime),guestStatus:g.elements['sync-indicator'].textContent}));
 h.video.pause();await sleep(900);h.video.tick();g.video.tick();console.log('PAUSE',JSON.stringify({host:h.video.currentTime,guest:g.video.currentTime,diff:Math.abs(h.video.currentTime-g.video.currentTime),guestPaused:g.video.paused}));
 h.video.currentTime=7.5;h.video.dispatch('seeked');await h.video.play();await sleep(1800);h.video.tick();g.video.tick();console.log('SEEK',JSON.stringify({host:h.video.currentTime,guest:g.video.currentTime,diff:Math.abs(h.video.currentTime-g.video.currentTime)}));
 const assert=require('node:assert/strict');
 assert.equal(h.elements['person-count'].textContent,'2 / 2');
 assert.equal(g.elements['person-count'].textContent,'2 / 2');
 g.video.currentTime=0;
 trigger(g,'resync-room');
 await sleep(300);
 assert.ok(Math.abs(h.video.currentTime-g.video.currentTime)<0.30,'manual resync');
 trigger(g,'low-bandwidth');
 assert.equal(g.elements['low-bandwidth']['aria-pressed'],'true');
 assert.equal(g.video.hidden,true);
 assert.equal(g.video.getAttribute('src'),null);
 assert.equal(g.elements['person-count'].textContent,'2 / 2');
 trigger(g,'low-bandwidth');
 await sleep(500);
 assert.ok(g.video.src && !g.video.hidden);
 assert.ok(Math.abs(h.video.currentTime-g.video.currentTime)<0.30,'resume drift');
 trigger(h,'low-bandwidth');
 await sleep(500);
 assert.equal(h.video.getAttribute('src'),null);
 assert.ok(!g.video.getAttribute('src'));
 assert.equal(h.elements['person-count'].textContent,'2 / 2');
 trigger(h,'low-bandwidth');
 await sleep(650);
 assert.ok(h.video.src && g.video.src);
 console.log('ROOM_TOOLS manual resync, guest/host audio-only and URL restore passed');
 trigger(h,'p2p-share-player');await sleep(250);
 const remote=g.elements['p2p-remote-video'];
 if(!remote.srcObject||remote.hidden){console.log('DEBUG_P2P',JSON.stringify({hostFeedback:h.elements.feedback.textContent,guestFeedback:g.elements.feedback.textContent,hostStatus:h.elements['p2p-status'].textContent,guestStatus:g.elements['p2p-status'].textContent,hostSource:h.video.src,hostReady:h.video.readyState,guestRemote:!!remote.srcObject,guestHidden:remote.hidden}));throw new Error('P2P remote video not received')}
 console.log('P2P_MEDIA',JSON.stringify({hostStatus:h.elements['p2p-status'].textContent,guestStatus:g.elements['p2p-status'].textContent,remoteVideoTracks:remote.srcObject.getVideoTracks().length,remoteShown:!remote.hidden}));
 trigger(h,'p2p-stop-video');await sleep(220);
 if(!remote.hidden||g.elements['shared-video'].hidden)throw new Error('Fallback not restored');
 console.log('P2P_STOP_AND_URL_FALLBACK',true);
 trigger(h,'p2p-share-screen');await sleep(120);
 console.log('SCREEN_UNSUPPORTED_MESSAGE',h.elements.feedback.textContent);
 if(!h.elements.feedback.textContent.includes('not supported'))throw new Error('Browser capability fallback not shown');
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1)})
