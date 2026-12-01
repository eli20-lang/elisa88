BOCA CALL - LOCAL TEST BUILD (NOT PUBLISHED)

Changes to Call:
- Authoritative host timeline transmitted at 400 ms intervals.
- NTP-style 4-timestamp clock offset estimation using lowest observed round-trip delay.
- Periodic correction of drift; seek when drift > 200 ms, adjust video speed otherwise.
- Source generations and ordered timeline updates prevent stale commands.
- Guest playback enable button covers mobile autoplay restrictions.
- Room connections, audio calling UI, invitation and host playback controls preserved.

Testing performed on 2026-12-01:
- JavaScript syntax check: pass.
- Two isolated JavaScript client contexts with a simulated message transport: room creation, join, play, pause, seek: pass.
- Simulated one-way network delay 45 ms, 120 ms and 250 ms; client clock skew +1250 ms.
- Typical playback divergence measured in these three tests: 0.046 s, 0.071 s and <0.01 s.
- Browser-based test was attempted but the execution environment blocked localhost/file URLs with ERR_BLOCKED_BY_ADMINISTRATOR.
- Real WebRTC audio between two physical phones / internet connections was NOT verified.

Limitations:
- Frame-perfect synchronized video across two devices cannot be guaranteed due to buffering, rendering, network jitter and operating system differences.
- PeerJS cloud signalling and WebRTC STUN/TURN availability are external dependencies.
- Playback may require a one-time tap on each device.
- Both devices must independently access an authorized identical media URL. DRM streams may not work.
- Use secure HTTPS hosting for microphone permissions. No upload or publishing was done.
