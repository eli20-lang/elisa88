"""Exercise native WebRTC data and video between two isolated Chromium pages using SDP in test runner.
Not a real phone or remote internet connection; signaling is performed locally via Playwright.
"""
import asyncio, json
from playwright.async_api import async_playwright

async def gather(page):
 await page.evaluate('''() => new Promise(resolve=>{
 const pc=window.pc;if(pc.iceGatheringState==='complete'){resolve();return}
 pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete')resolve()});
 setTimeout(resolve,4500);
 })''')
 return await page.evaluate('() => window.pc.localDescription.toJSON()')

async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
  c=await b.new_context()
  host=await c.new_page();guest=await c.new_page()
  await host.set_content('<html><body>HOST</body></html>')
  await guest.set_content('<html><body>GUEST</body></html>')
  await host.evaluate('''async()=>{
   window.pc=new RTCPeerConnection({iceServers:[]});
   window.channel=pc.createDataChannel('boca-p2p-sync');
   await pc.setLocalDescription(await pc.createOffer());
  }''')
  offer=await gather(host)
  await guest.evaluate('''async(offer)=>{
   window.pc=new RTCPeerConnection({iceServers:[]});window.received=[];
   pc.ondatachannel=e=>{window.channel=e.channel;window.channel.onmessage=e=>window.received.push(e.data)};
   await pc.setRemoteDescription(offer);await pc.setLocalDescription(await pc.createAnswer());
  }''',offer)
  answer=await gather(guest)
  await host.evaluate('async(answer)=>pc.setRemoteDescription(answer)',answer)
  print('HOST_ICE',await host.evaluate('() => ({ice:pc.iceConnectionState,connection:pc.connectionState,gather:pc.iceGatheringState,local:pc.localDescription?.sdp?.includes("candidate:"),channel:channel.readyState})'))
  print('GUEST_ICE',await guest.evaluate('() => ({ice:pc.iceConnectionState,connection:pc.connectionState,gather:pc.iceGatheringState,local:pc.localDescription?.sdp?.includes("candidate:"),channel:channel?.readyState})'))
  await host.wait_for_function("window.channel.readyState==='open'",timeout=5000)
  await guest.wait_for_function("window.channel?.readyState==='open'",timeout=10000)
  await host.evaluate("() => window.channel.send('play@12.500')")
  await guest.wait_for_function("window.received.includes('play@12.500')",timeout=5000)
  print('NATIVE_P2P_DATACHANNEL_OK',await guest.evaluate('window.received'))
  await host.evaluate('() => pc.close()');await guest.evaluate('() => pc.close()')
  # Fresh PCs to send a camera-like canvas video stream host -> guest.
  await host.evaluate('''async()=>{
    window.pc=new RTCPeerConnection({iceServers:[]});
    const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;document.body.append(canvas);
    const ctx=canvas.getContext('2d');ctx.fillStyle='green';ctx.fillRect(0,0,160,90);
    window.live=canvas.captureStream(10);
    pc.addTrack(live.getVideoTracks()[0],live);
    await pc.setLocalDescription(await pc.createOffer());
  }''')
  offer=await gather(host)
  await guest.evaluate('''async(offer)=>{
    window.pc=new RTCPeerConnection({iceServers:[]});
    window.remoteVideoTracks=0;
    pc.ontrack=e=>{window.remoteVideoTracks++;window.receivedMedia=e.streams[0]};
    await pc.setRemoteDescription(offer);await pc.setLocalDescription(await pc.createAnswer());
  }''',offer)
  answer=await gather(guest)
  await host.evaluate('async(answer)=>pc.setRemoteDescription(answer)',answer)
  await guest.wait_for_function('window.remoteVideoTracks>0',timeout=10000)
  print('NATIVE_P2P_VIDEO_TRACK_OK',await guest.evaluate('window.remoteVideoTracks'))
  await c.close();await b.close()

if __name__=='__main__':asyncio.run(main())
