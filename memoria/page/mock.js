// Test double for the claude.ai runtime: db (with the page's access rules emulated), user and assets.
(function () {
  var cfg = window.__MOCK_CFG || {};
  var store = cfg.store || {}, subs = [];
  var parent = function (p) { return p.split('/').slice(0, -1).join('/'); };
  var cp = function (o) { return o == null ? o : JSON.parse(JSON.stringify(o)); };
  var meta = { fromCache: false, hasPendingWrites: false };
  function can(p, write) {
    var s = p.split('/'), lvl = cfg.level || 'owner', adm = lvl === 'owner' || lvl === 'admin';
    if (lvl === 'view' && write) return false;
    if (s[0] === 'envios') return adm || (s[1] === cfg.uid && lvl !== 'view');
    if (s[0] === 'estado') return adm || (!write && s[1] === cfg.uid);
    if (s[0] === 'publicado' || s[0] === 'config') return !write || adm;
    return !write || adm;
  }
  function snapDoc(p) { var d = can(p) ? store[p] : undefined; return { id: p.split('/').pop(), exists: d !== undefined, data: function () { return cp(d); }, metadata: meta }; }
  function snapCol(c) {
    var docs = Object.keys(store).filter(function (p) { return parent(p) === c && can(p); }).sort().map(snapDoc);
    return { docs: docs, size: docs.length, empty: !docs.length, docChanges: function () { return []; }, metadata: meta };
  }
  function notify(p) { subs.slice().forEach(function (s) { if (s.k === 'doc' && s.p === p) s.fn(snapDoc(p)); if (s.k === 'col' && s.p === parent(p)) s.fn(snapCol(s.p)); }); }
  function write(p, d) {
    if (!can(p, true)) return Promise.reject({ code: 'invalid_argument', message: 'denied' });
    if (d === undefined) delete store[p]; else store[p] = cp(d);
    setTimeout(function () { notify(p); }, 15); return Promise.resolve();
  }
  function docRef(p) {
    return { id: p.split('/').pop(), path: p,
      get: function () { return Promise.resolve(snapDoc(p)); },
      set: function (d) { return write(p, d); },
      update: function (d) { return store[p] ? write(p, Object.assign(cp(store[p]), d)) : Promise.reject({ code: 'invalid_argument' }); },
      delete: function () { return write(p, undefined); },
      onSnapshot: function (fn) { var s = { k: 'doc', p: p, fn: fn }; subs.push(s); setTimeout(function () { fn(snapDoc(p)); }, 25); return function () { subs.splice(subs.indexOf(s), 1); }; },
      collection: function (c) { return colRef(p + '/' + c); } };
  }
  function colRef(c) {
    var q = { path: c, doc: function (id) { return docRef(c + '/' + (id || Math.random().toString(36).slice(2))); },
      add: function (d) { var r = q.doc(); return r.set(d).then(function () { return r; }); },
      get: function () { return Promise.resolve(snapCol(c)); },
      onSnapshot: function (fn) { var s = { k: 'col', p: c, fn: fn }; subs.push(s); setTimeout(function () { fn(snapCol(c)); }, 25); return function () { subs.splice(subs.indexOf(s), 1); }; },
      where: function () { return q; }, orderBy: function () { return q; }, limit: function () { return q; } };
    return q;
  }
  var sizes = cfg.blobs || {};
  var assets = {
    upload: function (blob, o) {
      var type = (o && o.type) || blob.type, ok = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'application/pdf'];
      if (ok.indexOf(type) < 0) return Promise.reject({ code: 'unsupported_type' });
      if (blob.size > 20 * 1048576) return Promise.reject({ code: 'too_large' });
      var id = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(16)), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      return blob.arrayBuffer().then(function (buf) {
        var u = new Uint8Array(buf), bin = ''; for (var i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
        return window.__storeBlob(id, btoa(bin), type);
      }).then(function () { sizes[id] = blob.size; return { id: id, url: '/_blob/' + id, sizeBytes: blob.size, contentType: type }; });
    },
    list: function () { var ids = Object.keys(sizes); return Promise.resolve({ assets: [], usage: { files: ids.length, bytes: ids.reduce(function (s, k) { return s + sizes[k]; }, 0), maxFiles: 2000, maxBytes: 1024 * 1048576 } }); },
    delete: function (id) { var had = id in sizes; delete sizes[id]; return window.__delBlob(id).then(function () { return { deleted: had }; }); }
  };
  var lvl = cfg.level || 'owner', adm = lvl === 'owner' || lvl === 'admin';
  var user = { id: function () { return Promise.resolve(cfg.uid || null); }, canEdit: function () { return Promise.resolve(adm); }, isOwner: function () { return Promise.resolve(lvl === 'owner'); },
    can: function (n) { return Promise.resolve(n === 'data.write' ? adm : adm); },
    profiles: function (ids) { var o = {}; [].concat(ids).forEach(function (i) { o[i] = { id: i, name: (cfg.names || {})[i] || '', avatarUrl: '', color: '#888', email: null, isMe: i === cfg.uid, guest: false }; }); return Promise.resolve(o); } };
  var caps = { db: { doc: docRef, collection: colRef }, user: user, assets: cfg.noAssets || lvl === 'view' ? null : assets };
  window.claude = { use: function (n) { return new Promise(function (r) { setTimeout(function () { r(caps[n] || null); }, 60); }); } };
  window.__mockStore = store; window.__mockSizes = sizes;
})();
