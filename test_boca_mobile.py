"""Run the packaged static site in Chromium, no deployment or data-provider traffic."""
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
HOST='http://boca.test'

def run():
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--no-sandbox'])
        cx=b.new_context(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
        def route(r):
            url=urlsplit(r.request.url)
            if url.netloc!='boca.test':
                return r.abort()
            path=ROOT/(url.path.strip('/') or 'index.html')
            return r.fulfill(path=str(path)) if path.is_file() else r.fulfill(status=404)
        cx.route('**/*',route)
        page=cx.new_page()
        page.set_default_timeout(6500)
        errors=[]
        page.on('pageerror',lambda exc:errors.append(str(exc)))
        page.goto(HOST)
        page.locator('#boca-home-features summary').click()
        page.get_by_role('button',name='Inter',exact=True).click()
        expect(page.locator('.hm-fixture').first).to_have_attribute('aria-label','Remind me about Inter vs Napoli')
        page.reload()
        expect(page.locator('.hm-fixture').first).to_have_attribute('aria-label','Remind me about Inter vs Napoli')
        page.get_by_role('button',name='Spoiler-free: off').click()
        expect(page.locator('.hm-score')).to_be_hidden()
        page.get_by_role('button',name='Open Juventus vs Milan match').click()
        expect(page.locator('.score-number')).to_be_hidden()
        expect(page.locator('.mp-event-timeline')).to_be_hidden()
        page.get_by_role('tab',name='Stats').click()
        expect(page.locator('#match-panel .mp-stat-groups')).to_be_hidden()
        page.get_by_role('button',name='Reveal this match').click()
        expect(page.locator('.score-number')).to_be_visible()
        page.get_by_text('Before kickoff',exact=True).click()
        expect(page.get_by_text('Last five matches',exact=True)).to_be_visible()
        page.locator('#boca-match-features details').last.locator('summary').click()
        expect(page.get_by_role('link',name='Official Serie A highlights')).to_have_attribute('href','https://www.legaseriea.it/videos/serie-a-2026-2027-juventus-milan')
        page.get_by_role('tab',name='Lineups').click()
        page.locator('.mp-field-player').first.click()
        follow=page.get_by_role('button',name='Follow player',exact=True)
        follow.click()
        expect(page.get_by_role('button',name='Following player',exact=True)).to_be_visible()
        player_id=page.locator('.pp-profile').get_attribute('data-boca-player')
        player_name=page.locator('.pp-identity h2').inner_text()
        command='''([playerId,id,kind,verified])=>BocaFeatures.acceptPlayerEvent({playerId,id,kind,verified})'''
        assert not page.evaluate(command,[player_id,'mock-event','goal',False])
        assert page.evaluate(command,[player_id,'goal-fixture','goal',True])
        assert page.locator('#boca-player-alert-live').count()==0
        assert not page.evaluate(command,[player_id,'goal-fixture','goal',True])
        assert page.evaluate(command,[player_id,'start-fixture','starting',True])
        expect(page.get_by_role('status').filter(has_text=player_name+' · Starts')).to_be_visible()
        page.keyboard.press('Escape')
        page.get_by_role('tab',name='Watch').click()
        expect(page.get_by_role('link',name='Open watch room')).to_have_attribute('href','/call.html?match=demo-juventus-milan')
        page.reload()
        page.get_by_role('button',name='Settings',exact=True).first.click()
        page.get_by_role('button',name='العربية').click()
        page.get_by_role('button',name='Light').click()
        expect(page.locator('html')).to_have_attribute('lang','ar')
        expect(page.locator('body')).to_have_class(__import__('re').compile('boca-light'))
        page.reload()
        expect(page.locator('html')).to_have_attribute('dir','rtl')
        expect(page.get_by_role('button',name='بدون حرق: مفعّل')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth===window.innerWidth')
        expect(page.locator('.bottom-nav button[data-boca-call]')).to_have_attribute('aria-label','مكالمة')
        if os.environ.get('BOCA_SCREENSHOTS'):
            page.screenshot(path=str(Path(os.environ['BOCA_SCREENSHOTS'])/'boca-ar-light.png'),full_page=True)
        assert not errors,errors
        print('Mobile browser: priority order/persistence, score masking/reveal, briefing, archive, player follow, deduped alerts, room link, Arabic/light layout passed.')
        b.close()
if __name__=='__main__':run()
