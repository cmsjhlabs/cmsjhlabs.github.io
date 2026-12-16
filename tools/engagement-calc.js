(function (root) {
  // Social media engagement rate (for one post or a period of several posts):
  //   engagements = likes + comments + shares + saves + clicks (blank counts as 0)
  //   rate by reach       = engagements / reach x 100        (share of the people who saw it)
  //   rate by impressions = engagements / impressions x 100  (per view; lower, as one person can see a post twice)
  //   rate by followers   = engagements / followers x 100    (comparable between posts; can pass 100% if non-followers engage)
  //   per post (n posts)  = engagements / n; followers rate per post = engagements / n / followers x 100
  //   follower growth %   = (end followers - start followers) / start followers x 100
  var FIELDS = ['likes', 'comments', 'shares', 'saves', 'clicks'], BASES = ['reach', 'impressions', 'followers'];
  var DEFAULTS = { likes: 1840, comments: 126, shares: 64, saves: 210, clicks: 160, posts: 12,
    reach: 30000, impressions: 48000, followers: 12000, startFollowers: 11500, endFollowers: 12000 };
  function blank(v) { return v === undefined || v === null || String(v).trim() === ''; }
  function num(v) { if (blank(v)) return null; var n = Number(String(v).replace(/[,\s]/g, '')); return isFinite(n) ? n : NaN; }
  function calculate(input) {
    input = input || {};
    var errors = [], parts = {}, entered = 0, eng = 0;
    FIELDS.forEach(function (f) { var v = num(input[f]); if (v === null) { parts[f] = 0; return; } if (!(v >= 0)) { errors.push(f); return; } parts[f] = v; entered++; eng += v; });
    var base = {};
    BASES.forEach(function (f) { var v = num(input[f]); if (v === null) { base[f] = null; return; } if (!(v > 0)) errors.push(f); else base[f] = v; });
    var posts = num(input.posts); if (posts === null) posts = 1; if (!(posts >= 1) || Math.floor(posts) !== posts) errors.push('posts');
    var sf = num(input.startFollowers), ef = num(input.endFollowers);
    if (sf !== null && !(sf > 0)) errors.push('startFollowers');
    if (ef !== null && !(ef >= 0)) errors.push('endFollowers');
    if ((sf === null) !== (ef === null) && errors.indexOf('startFollowers') < 0 && errors.indexOf('endFollowers') < 0) errors.push(sf === null ? 'startFollowers' : 'endFollowers');
    if (!errors.length && !entered) errors.push('engagements');
    var followers = base.followers, followersFrom = 'followers';
    if (followers == null && ef > 0) { followers = ef; followersFrom = 'end'; }
    if (!errors.length && base.reach == null && base.impressions == null && followers == null) errors.push('base');
    if (errors.length) return { valid: false, errors: errors };
    function rate(b) { return b == null ? null : eng / b * 100; }
    var r = { valid: true, errors: [], parts: parts, engagements: eng, posts: posts, perPost: eng / posts,
      reach: base.reach, impressions: base.impressions, followers: followers == null ? null : followers, followersFrom: followers == null ? null : followersFrom,
      byReach: rate(base.reach), byImpressions: rate(base.impressions), byFollowers: rate(followers),
      byFollowersPerPost: followers == null ? null : eng / posts / followers * 100,
      frequency: base.reach && base.impressions ? base.impressions / base.reach : null,
      impressionsBelowReach: !!(base.reach && base.impressions && base.impressions < base.reach) };
    r.mix = {}; FIELDS.forEach(function (f) { r.mix[f] = eng > 0 ? parts[f] / eng * 100 : 0; });
    if (sf !== null) { r.growth = { start: sf, end: ef, net: ef - sf, pct: (ef - sf) / sf * 100 }; } else r.growth = null;
    return r;
  }
  var api = { DEFAULTS: DEFAULTS, FIELDS: FIELDS, BASES: BASES, num: num, calculate: calculate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.EngagementCalc = api;
})(this);
