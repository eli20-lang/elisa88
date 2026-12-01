# Boca Call — P2P Watch Together

Local development version. Nothing was deployed or published.

The room uses PeerJS / WebRTC:
- WebRTC DataChannel sends synchronized playback commands and clock probes directly when peer-to-peer connectivity is possible. PeerJS Cloud is used only for signaling; TURN relay may be required on some NATs.
- A WebRTC media connection carries the two-person microphone call (if permissions granted).
- Optional one-way video sharing over a separate WebRTC media connection, from the host to one guest:
  1. Share player video: works on browsers with HTMLVideoElement.captureStream() and unprotected playable video.
  2. Share screen: works on browsers exposing getDisplayMedia(). May be unavailable on mobile Safari.
- If video-sharing is unavailable, each peer loads the same HTTPS video URL and timeline is synchronized using NTP-style clock offset probes. This is still P2P control, but video bytes are downloaded independently.

## Files
- `index.html` Boca main site, `/call.html` call/watch page, `call.js`, `call.css`, static `/assets`.
- Demo video: `assets/boca-sync-demo.mp4`.

## How to run
Serve the directory using HTTPS for remote users, WebRTC microphone and display capture. Localhost works for local development, but different devices require HTTPS. Signaling server and ICE connectivity need the Internet. Press Create room on device A, copy room code, Join room on device B. Select 'Try demo clip' on host, start playing, then choose 'Share player video P2P' if supported; otherwise test synchronized URL playback.

## Important limits
- This P2P connection does not bypass a streaming provider's content protection, DRM, or access restrictions.
- A real live-match feed must be separately and legally supplied.
- Absolute frame-perfect synchronization between two displays cannot be guaranteed because of network jitter, buffering, different render pipelines and autoplay restrictions.
- Without an externally accessible HTTPS deployment and physical devices we cannot assert the microphone call works on all phones/networks; a JavaScript mock test is not a real ICE/NAT end-to-end test.
- A TURN service may be needed to connect networks where direct P2P is blocked. Configure authorized STUN/TURN servers; do not embed long-lived TURN passwords in publicly shipped frontend files.

References:
- https://peerjs.com/client/getting-started
- https://peerjs.com/client/faq
- https://developer.mozilla.org/en-US/docs/Web/API/WebRTC_API/Using_data_channels

## Verification performed in this work session
- JavaScript parser: passed (`node --check call.js`).
- Two simulated independent JS peers (PeerJS API mock): room join / data-channel messages / play, pause, seek / P2P media reception / stop P2P and restore URL fallback / unsupported screen-share feedback: passed at 45, 120 and 250 ms simulated one-way link delays.
- Mobile layout: rendered at 390 CSS pixels and inspected visually; P2P controls appear on the host's call page.
- Actual ICE connection in headless Chromium was attempted, but the container browser produced no ICE candidates and local HTTP navigation was blocked by policy. **Do not treat simulated tests as verification of a real P2P call or video stream between physical phones.**
- The live Boca website was NOT modified, deployed, or published.
