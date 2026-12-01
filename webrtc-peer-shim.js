// Test-only, no external signaling infrastructure. Uses browser WebRTC natively.
// Same-origin tabs pass signaling via BroadcastChannel, while data and media use RTCPeerConnection.
(() => {
class E {
  constructor(){this.listeners={};}
  on(kind, fn){(this.listeners[kind]??=[]).push(fn);return this;}
  emit(kind,...args){for(const fn of this.listeners[kind]||[]){try{fn(...args)}catch(e){console.error('Event handler',kind,e)}}}
}
class DataConn extends E {
  constructor(pc,other){super();this.peer=other;this.pc=pc;this.open=false;this.dc=null;this.peerConnection=pc;}
  attach(dc){this.dc=dc;dc.onopen=()=>{this.open=true;this.emit('open')};dc.onmessage=e=>{try{this.emit('data',JSON.parse(e.data))}catch{}};
    dc.onclose=()=>{this.open=false;this.emit('close')};dc.onerror=e=>this.emit('error',e);}
  send(obj){if(this.open)this.dc.send(JSON.stringify(obj));}
  close(){this.dc?.close();this.pc?.close();this.open=false;this.emit('close');}
}
class MediaConn extends E {
  constructor(owner, pc, session, other, meta, offer=null){super();this.owner=owner;this.pc=pc;this.session=session;this.peer=other;this.metadata=meta;this.open=false;this.offer=offer;this.peerConnection=pc;}
  async answer(stream){if(!this.offer)return;
    if(stream)for(const t of stream.getTracks())this.pc.addTrack(t,stream);
    await this.pc.setRemoteDescription(this.offer);await this.owner.flushIce(this.session);
    const answer=await this.pc.createAnswer();await this.pc.setLocalDescription(answer);
    this.owner.signal({to:this.peer,kind:'answer',session:this.session,description:this.pc.localDescription});this.open=true;
  }
  close(){this.pc?.close();this.open=false;this.emit('close');}
}
class Peer extends E {
  constructor(id){super();this.id=id||('boca-test-guest-'+crypto.randomUUID());this.records=new Map();this.iceWaiting=new Map();this.channel=new BroadcastChannel('boca-web-rtc-p2p-test');
    this.channel.onmessage=e=>this.process(e.data).catch(err=>console.error('signal process',err));
    queueMicrotask(()=>this.emit('open',this.id)); }
  signal(m){this.channel.postMessage({...m,from:this.id})}
  makePc(session,other,kind){const pc=new RTCPeerConnection({iceServers:[]});
    pc.onicecandidate=e=>{if(e.candidate)this.signal({kind:'ice',to:other,session,candidate:e.candidate.toJSON()})};
    this.records.set(session,{pc,kind});return pc;}
  async flushIce(session){const r=this.records.get(session);if(!r||!r.pc.remoteDescription)return;
    const q=this.iceWaiting.get(session)||[];this.iceWaiting.delete(session);
    for(const candidate of q){try{await r.pc.addIceCandidate(candidate)}catch(e){console.warn('ice rejected',e)}}}
  async process(m){if(m.to!==this.id)return;
    if(m.kind==='ice'){
      const r=this.records.get(m.session);
      if(r?.pc.remoteDescription){try{await r.pc.addIceCandidate(m.candidate)}catch(e){console.warn('ice error',e)}}
      else this.iceWaiting.set(m.session,[...(this.iceWaiting.get(m.session)||[]),m.candidate]);return;
    }
    if(m.kind==='offer'){
      const pc=this.makePc(m.session,m.from,m.connectionType);
      if(m.connectionType==='data'){
        const conn=new DataConn(pc,m.from);pc.ondatachannel=e=>conn.attach(e.channel);
        this.records.get(m.session).conn=conn;
        this.emit('connection',conn);
        await pc.setRemoteDescription(m.description);await this.flushIce(m.session);
        const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
        this.signal({kind:'answer',to:m.from,session:m.session,description:pc.localDescription});
      }else{
        const media=new MediaConn(this,pc,m.session,m.from,m.metadata,m.description);
        pc.ontrack=e=>media.emit('stream',e.streams[0]||new MediaStream([e.track]));
        this.records.get(m.session).media=media;
        this.emit('call',media);
      }
      return;
    }
    if(m.kind==='answer'){
      const rec=this.records.get(m.session);if(!rec)return;
      await rec.pc.setRemoteDescription(m.description);await this.flushIce(m.session);
    }
  }
  connect(target){const session=crypto.randomUUID();const pc=this.makePc(session,target,'data');const conn=new DataConn(pc,target);
    const dc=pc.createDataChannel('watch',{ordered:true});conn.attach(dc);this.records.get(session).conn=conn;
    (async()=>{const offer=await pc.createOffer();await pc.setLocalDescription(offer);this.signal({kind:'offer',to:target,session,connectionType:'data',description:pc.localDescription})})().catch(e=>this.emit('error',e));
    return conn;
  }
  call(target,stream,opts={}){const session=crypto.randomUUID(),pc=this.makePc(session,target,'media');
    const media=new MediaConn(this,pc,session,target,opts.metadata||{});
    this.records.get(session).media=media;
    pc.ontrack=e=>media.emit('stream',e.streams[0]||new MediaStream([e.track]));
    for(const t of stream.getTracks())pc.addTrack(t,stream);
    (async()=>{const offer=await pc.createOffer();await pc.setLocalDescription(offer);
      this.signal({kind:'offer',to:target,session,connectionType:'media',metadata:opts.metadata||{},description:pc.localDescription})})().catch(e=>media.emit('error',e));
    return media;
  }
  destroy(){for(const {pc} of this.records.values())pc.close();this.records.clear();this.channel.close();}
}
window.Peer=Peer;
})();
