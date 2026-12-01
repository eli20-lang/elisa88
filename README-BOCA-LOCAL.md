# Boca — Matchday & Watch Together (local)

This is a standalone copy of the local Boca P2P bundle, with the suggested features added. It does not change the published site.

## Run locally

1. Extract the ZIP.
2. In a terminal opened in the extracted folder (the folder containing `index.html`), run:
   - Windows: `py -m http.server 8080 --bind 127.0.0.1`
   - macOS or Linux: `python3 -m http.server 8080 --bind 127.0.0.1`
3. Open **http://localhost:8080/** in your browser. Do not open `index.html` directly.

## What changed

- **Spoiler-free** hides scores, goals, match events and results-dependent views. Reveal one match without changing the saved preference. Goal alerts are hidden while spoiler-free mode is on.
- **My matchday** lets you prioritize favorite clubs, with live fixtures ranked first within their priority, and stores choices in the same browser.
- **Follow player** is on the player's profile. The alert inbox accepts confirmed starting, substitute and goal events from a future trusted feed. Browser alerts are optional and only work while the site is open.
- **Before kickoff** displays confirmed lineups, absences and the last five matches when a verified provider supplies them. Missing data stays labeled unavailable.
- **Match recap** supports a verified final score, goals and official highlights. The bundled example links to the official 6 September 2026 Juventus–Milan match, clearly separate from the demo fixture.
- **Watch with a friend** is accessible from Watch and the home Call button. Shared URL playback shows estimated drift on the guest and supports manual resync. Direct media transport cannot show the same drift estimate or be manually realigned by seeking. **Audio-only mode** pauses video downloads on the guest and requests that the host stop any direct video stream. When the host uses it, the room's video is temporarily suspended. Neither action ends the separate voice call.

The existing match list is a demo, not a live data feed. No fabricated live alerts, lineups, injuries, recent form or official recap are shown. No live provider or licensed video stream was connected as part of this update. The English/Arabic and dark/light preferences remain available.

## Phone-to-phone testing

For a second physical device, use a private HTTPS origin you control and trust on both devices; do not expose a public site just to test. The original call implementation uses Internet access and PeerJS Cloud for room signaling. The local changes do not add a new external service. Use the bundled test clip, create and join a room, allow microphones, then test voice, resync and audio-only. An exact frame match cannot be guaranteed. The repeatable two-peer test in this archive uses a simulated transport, not real phones.

## Verification commands

- `node tests/test_boca_features.js`
- `node tests/test_p2p_vm.js`
- `python tests/test_boca_mobile.py` (requires Python Playwright and Chromium; optionally set `CHROMIUM` to a browser executable)

## Trusted data integration

If you connect a data provider later, make authenticated requests server-side. Only an app-controlled trusted adapter should mark provider records `verified: true`. These extension points are not network endpoints, and no provider key is part of this archive:

- `BocaFeatures.acceptPlayerEvent({id, playerId, kind, verified:true})`: `kind` is `starting`, `substitute` or `goal`. Followed player IDs come from the profile's `data-boca-player`. Use stable event IDs to deduplicate.
- `BocaFeatures.acceptFixtureDetails(fixtureId,{verified:true,sourceUrl,officialLineups,confirmedAbsences,recentForm,finalScore,goals,highlightsUrl})`: text fields are plain strings and goals is an array of strings. Use the actual match ID, date and competition before linking highlights. Do not attach a live provider record to the demo fixture.

Official archive: https://www.juventus.com/it/news/articoli/serie-a-juventus-milan-il-tabellino-x8726 and https://www.legaseriea.it/videos/serie-a-2026-2027-juventus-milan
