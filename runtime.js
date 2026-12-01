/* Tiny runtime: renders the Climb Time template ({{holes}}, sc-if, sc-for) with Preact. */
(function () {
  var h = preact.h, Fragment = preact.Fragment;
  var WHOLE = /^\s*\{\{\s*([^}]+?)\s*\}\}\s*$/;
  var ANY = /\{\{\s*([^}]+?)\s*\}\}/g;

  function look(path, scope) {
    path = path.trim();
    if (path === 'true') return true;
    if (path === 'false') return false;
    if (path === 'null') return null;
    if (/^-?\d+(\.\d+)?$/.test(path)) return parseFloat(path);
    if (/^'.*'$|^".*"$/.test(path)) return path.slice(1, -1);
    var parts = path.split('.'), v = scope[parts[0]];
    for (var i = 1; i < parts.length; i++) { if (v == null) return undefined; v = v[parts[i]]; }
    return v;
  }
  function interp(str, scope) {
    return str.replace(ANY, function (m, p) { var v = look(p, scope); return v == null ? '' : String(v); });
  }
  function val(str, scope) {
    var m = str.match(WHOLE);
    return m ? look(m[1], scope) : interp(str, scope);
  }
  function eventName(name, el) {
    var tag = el.localName, type = (el.getAttribute('type') || '').toLowerCase();
    if (name === 'onchange' && (tag === 'textarea' || (tag === 'input' && type !== 'file' && type !== 'checkbox' && type !== 'radio'))) return 'onInput';
    var map = { onclick: 'onClick', onchange: 'onChange', onsubmit: 'onSubmit', oninput: 'onInput', onkeydown: 'onKeyDown', ontouchstart: 'onTouchStart', ontouchend: 'onTouchEnd', ontouchmove: 'onTouchMove', ontouchcancel: 'onTouchCancel', oncontextmenu: 'onContextMenu' };
    return map[name] || null;
  }
  function kids(node, scope) {
    var out = [];
    for (var c = node.firstChild; c; c = c.nextSibling) {
      var r = conv(c, scope);
      if (r == null) continue;
      if (Array.isArray(r)) out.push.apply(out, r); else out.push(r);
    }
    return out;
  }
  function conv(node, scope) {
    if (node.nodeType === 3) {
      var t = node.nodeValue;
      if (!/\S/.test(t)) return /\n/.test(t) ? null : ' ';
      return interp(t, scope);
    }
    if (node.nodeType !== 1) return null;
    var tag = node.localName;
    if (tag === 'helmet') return null;
    if (tag === 'sc-if') return val(node.getAttribute('value') || '', scope) ? kids(node, scope) : null;
    if (tag === 'sc-for') {
      var list = val(node.getAttribute('list') || '', scope) || [], as = node.getAttribute('as') || 'item';
      return list.map(function (item, i) {
        var sc = Object.create(scope); sc[as] = item; sc.$index = i;
        return h(Fragment, { key: i }, kids(node, sc));
      });
    }
    var props = {}, attrs = node.attributes;
    for (var i = 0; i < attrs.length; i++) {
      var a = attrs[i], name = a.name;
      if (name.indexOf('hint-') === 0) continue;
      if (name.indexOf('on') === 0) {
        var ev = eventName(name, node), fn = val(a.value, scope);
        if (ev && typeof fn === 'function') props[ev] = fn;
        continue;
      }
      var v = val(a.value, scope);
      if (name === 'disabled') { props.disabled = !!v; continue; }
      if (v === undefined) continue;
      props[name] = v;
    }
    return h(tag, props, kids(node, scope));
  }

  window.DCLogic = function (props) { this.props = props || {}; this.state = {}; };
  var pending = false, inst, tplRoot, mount;
  function schedule() {
    if (pending) return; pending = true;
    (window.requestAnimationFrame || setTimeout)(function () { pending = false; draw(); });
  }
  window.DCLogic.prototype.setState = function (u) {
    var p = typeof u === 'function' ? u(this.state, this.props) : u;
    if (p == null) return;
    this.state = Object.assign({}, this.state, p);
    schedule();
  };
  window.DCLogic.prototype.forceUpdate = function () { schedule(); };
  function draw() { preact.render(h(Fragment, null, kids(tplRoot, inst.renderVals())), mount); }

  window.startDC = function (Component) {
    var tpl = document.createElement('template');
    tpl.innerHTML = document.getElementById('dc-template').textContent;
    tplRoot = tpl.content;
    mount = document.getElementById('app');
    inst = new Component({});
    draw();
    if (inst.componentDidMount) inst.componentDidMount();
  };
  function setVh() { document.documentElement.style.setProperty('--vh', (window.innerHeight * 0.01) + 'px'); }
  setVh(); window.addEventListener('resize', setVh);
})();
