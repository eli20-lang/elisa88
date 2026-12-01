import asyncio, pathlib
from playwright.async_api import async_playwright
root=pathlib.Path(__file__).resolve().parents[1]
html=(root/'call.html').read_text();css=(root/'call.css').read_text()
html=html.replace('<link rel="stylesheet" href="/call.css"/>','<style>'+css+'</style>')
html=html.replace('<script defer src="/call.js"></script>','')
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
  ctx=await browser.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True)
  page=await ctx.new_page();await page.set_content(html)
  await page.evaluate('''()=>{document.getElementById('call-lobby').hidden=true;document.getElementById('call-room').hidden=false;
  document.getElementById('p2p-host-buttons').hidden=false;document.getElementById('source-box').hidden=false;
  document.getElementById('room-status').textContent='Friend connected';document.getElementById('person-count').textContent='2 / 2';
  document.getElementById('share-code').textContent='B0C4PK';document.getElementById('p2p-status').textContent='WebRTC connected';
  document.getElementById('sync-indicator').textContent='● Synchronized';document.getElementById('sync-lag').textContent='46 ms';
  }''')
  await page.screenshot(path=str(root/'tests/mobile-p2p-preview.png'),full_page=True)
  print('MOBILE_SCREENSHOT',root/'tests/mobile-p2p-preview.png')
  await ctx.close();await browser.close()
if __name__=='__main__': asyncio.run(main())
