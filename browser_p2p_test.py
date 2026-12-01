import asyncio, subprocess, pathlib, contextlib, socket, json, time
from playwright.async_api import async_playwright
root=pathlib.Path(__file__).resolve().parents[1]
async def main():
 s=socket.socket();s.bind(('127.0.0.1',0));port=s.getsockname()[1];s.close()
 server=subprocess.Popen(['python','-m','http.server',str(port),'--bind','127.0.0.1'],cwd=root,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  await asyncio.sleep(.4)
  async with async_playwright() as p:
   browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
   context=await browser.new_context(permissions=['microphone'],ignore_https_errors=True)
   await context.add_init_script(path=str(root/'tests/webrtc-peer-shim.js'))
   h=await context.new_page();g=await context.new_page()
   errors=[]
   h.on('pageerror',lambda e:errors.append('host:'+str(e)))
   g.on('pageerror',lambda e:errors.append('guest:'+str(e)))
   await asyncio.gather(h.goto(f'http://127.0.0.1:{port}/call.html'),g.goto(f'http://127.0.0.1:{port}/call.html'))
   await h.locator('#create-room').click()
   await h.locator('#call-room').wait_for()
   code=await h.locator('#share-code').inner_text()
   await g.locator('#room-code').fill(code)
   await g.locator('#join-room').click()
   await h.locator('#person-count').get_by_text('2 / 2').wait_for(timeout=12000)
   await g.locator('#person-count').get_by_text('2 / 2').wait_for(timeout=12000)
   print('DATA_P2P',code, await h.locator('#p2p-status').inner_text(),await g.locator('#p2p-status').inner_text())
   await h.locator('#demo-video').click()
   await h.locator('#shared-video').evaluate('(v)=>v.play()')
   await asyncio.sleep(1.8)
   times=await asyncio.gather(h.locator('#shared-video').evaluate('(v)=>v.currentTime'),g.locator('#shared-video').evaluate('(v)=>v.currentTime'))
   print('URL_SYNC',json.dumps(dict(host=round(times[0],3),guest=round(times[1],3),drift=round(abs(times[0]-times[1]),3))))
   await h.locator('#p2p-share-player').click()
   await g.locator('#p2p-remote-video:not([hidden])').wait_for(timeout=14000)
   await g.wait_for_function("document.getElementById('p2p-remote-video').srcObject?.getVideoTracks().length > 0",timeout=14000)
   tracks=await g.locator('#p2p-remote-video').evaluate('(v)=>({video:v.srcObject.getVideoTracks().length,ready:v.readyState,paused:v.paused})')
   print('MEDIA_P2P',json.dumps(tracks))
   await h.locator('#p2p-stop-video').click()
   await g.locator('#p2p-remote-video[hidden]').wait_for(timeout=8000)
   restored=await g.locator('#shared-video').is_visible()
   print('FALLBACK_RESTORED',restored)
   await h.locator('#leave-room').click()
   print('ROOM_EXIT',await h.locator('#call-lobby').is_visible())
   print('PAGE_ERRORS',errors)
   await context.close();await browser.close()
   if not restored or errors or tracks['video']<1:
    raise SystemExit(1)
 finally:
  server.terminate();server.wait(timeout=4)
if __name__=='__main__':asyncio.run(main())
