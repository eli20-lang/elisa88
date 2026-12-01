BOCA CALL — two-person watch room
=================================

This is an update to the Boca website. Upload the entire ZIP contents to an HTTPS static site (Vercel/Netlify/Cloudflare Pages). Open /call.html or use the Call (telephone) icon replacing the leagues button in the mobile bottom navigation. The desktop header also has a Call link; leagues remain accessible in the website header / league filter.

How to test
1. Person A opens the site, taps Call, and chooses Create new room.
2. Person A permits microphone access, shares the six-character code or invitation URL.
3. Person B opens the link or enters the code and chooses Join room.
4. Both permit microphone access. Audio connects via WebRTC.
5. Person A taps Try demo clip, then Play. The playback state, timing, seeking and pauses are sent to Person B. There is a 3-second correction heartbeat and a 0.7-second correction threshold.
6. For an authorized match video, Person A can enter a direct HTTPS video URL supported by both browsers. This does NOT create a live sports feed, bypass rights/DRM, or rebroadcast video from A to B.

Technical limitations
- This version uses PeerJS client library via unpkg CDN and the free public PeerJS Cloud signaling service. Both require Internet access and availability. A separate dedicated backend is not included.
- Voice media is peer-to-peer WebRTC. Some firewalls/NAT arrangements need a TURN relay. Two-way audio may not work on every network.
- Video synchronization is best-effort, not frame-perfect: buffering and source latency can cause differences despite drift correction. Each device loads its own licensed media URL.
- Room code is a convenience code, not strong private authentication. Don't share sensitive information.
- Browsers require HTTPS (or localhost) and user-granted microphone permissions. Mobile browsers might require a tap to permit video autoplay.
- Existing match data remains illustrative. Existing Boca site URL is NOT automatically updated by this ZIP.

Contents
- index.html, boca-call-entry.js: add Call button to existing Boca interface.
- call.html, call.js, call.css: dedicated bilingual two-person call/room page.
- assets/boca-sync-demo.mp4: original small clip for testing playback synchronization.
- Original Boca assets and bilingual/light-dark update retained.
