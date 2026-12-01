(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BocaMatchCore = api;
})(globalThis, function() {
  'use strict';
  const live = new Set(['live','in_play','second half','first half','paused','half-time']);
  const kinds = new Set(['starting','substitute','goal']);
  const rank = (fixture, teams) =>
    (teams.includes(fixture.home) || teams.includes(fixture.away) ? 2 : 0) +
    (fixture.featured || live.has(String(fixture.status).toLowerCase()) ? 1 : 0);
  const sortFixtures = (fixtures, teams) => [...fixtures].sort((a,b)=>rank(b,teams)-rank(a,teams));
  const genuineEvent = (event, follows) => Boolean(event && event.verified === true &&
    typeof event.id === 'string' && event.id.length && typeof event.playerId === 'string' &&
    follows.includes(event.playerId) && kinds.has(event.kind));
  function driftTarget(snapshot, now, offset, duration) {
    if (!snapshot || !Number.isFinite(snapshot.position) || !Number.isFinite(snapshot.hostAt) ||
        !Number.isFinite(snapshot.rate) || snapshot.rate <= 0) return null;
    const guess = snapshot.position + (snapshot.paused ? 0 : Math.max(0,now+offset-snapshot.hostAt)/1000*snapshot.rate);
    return Math.max(0, Number.isFinite(duration) ? Math.min(duration,guess) : guess);
  }
  function safeSource(url) {
    try { const u=new URL(url); return u.protocol==='https:' && !u.username && !u.password ? u.href : ''; }
    catch { return ''; }
  }
  return {sortFixtures,genuineEvent,driftTarget,safeSource};
});
