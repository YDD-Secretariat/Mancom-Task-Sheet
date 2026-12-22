/* MANCOM one-page picture.
   Turns the weekly tasks, the Strategy sheet and the Programmes sheet into
   (1) one page for the whole team and (2) one page per person, as SVG that index.html saves as PNG. */
(function (global) {
  'use strict';

  var SETTINGS = {
    TASKS_PER_PERSON: 3,
    FRONT_BURNER_DAYS: 100,   // a programme is "front burner" if it is this close and has open tasks
    FRONT_BURNER_MAX: 4,
    NEXT_PROGRAMMES: 5,
    NEXT_IYC: 5
  };

  var DAY = 86400000;
  var FONT = 'Helvetica, Arial, \'Segoe UI\', sans-serif';
  var C = { ink: '#14183A', sub: '#575E78', main: '#1E9BD7', deep: '#2B2F8F', tint: '#E6F4FB',
    mist: '#F1F4F9', line: '#D9E2EE', onDeep: '#D5E6F7', late: '#C4161C', lateBg: '#FDE8E8', soon: '#85560C', soonBg: '#FBF0DB' };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  /* ---------------- small helpers ---------------- */
  function low(s) { return String(s == null ? '' : s).toLowerCase().trim(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }
  function todayTs() { var d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); }
  function dayMon(ts) { var d = new Date(ts); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }
  function fullDate(ts) { var d = new Date(ts); return WD[d.getUTCDay()] + ' ' + dayMon(ts) + ' ' + d.getUTCFullYear(); }
  function dateRange(p) {
    if (!p.start) return p.timing;
    if (!p.end || p.end === p.start) return fullDate(p.start);
    var a = new Date(p.start), b = new Date(p.end);
    return (a.getUTCMonth() === b.getUTCMonth() ? a.getUTCDate() : dayMon(p.start)) + ' to ' + dayMon(p.end) + ' ' + b.getUTCFullYear();
  }
  function daysAway(ts, today) {
    var n = Math.round((ts - today) / DAY);
    return n < 0 ? 'on now' : n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';
  }
  /* Accepts sheet serial numbers, 2027-01-17, ISO timestamps and 17 Jan 2027. */
  function toTs(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return v > 30000 && v < 80000 ? Date.UTC(1899, 11, 30) + Math.floor(v) * DAY : null;
    var s = String(v).trim(), m = /^(\d{4})-(\d{2})-(\d{2})(T.*Z)?$/.exec(s);
    if (m) {
      // Google sends midnight in Lagos as 23:00 UTC of the day before, so round to the nearest day.
      if (m[4]) return Math.round(Date.parse(s) / DAY) * DAY;
      return Date.UTC(+m[1], +m[2] - 1, +m[3]);
    }
    m = /^(\d{1,2})[-\/ ]([A-Za-z]{3})[a-z]*[-\/ ,]+(\d{4})$/.exec(s);
    if (m) {
      var i = MON.map(low).indexOf(low(m[2]));
      if (i >= 0) return Date.UTC(+m[3], i, +m[1]);
    }
    return null;
  }

  /* ---------------- reading the sheets ---------------- */
  function parseProgrammes(rows) {
    if (!rows || !rows.length) return [];
    var h = -1, col = {};
    for (var r = 0; r < Math.min(rows.length, 10) && h < 0; r++) {
      var names = Array.prototype.map.call(rows[r] || [], low);
      if (names.indexOf('programme') >= 0 && names.indexOf('start date') >= 0) {
        h = r; names.forEach(function (n, i) { if (n) col[n] = i; });
      }
    }
    if (h < 0) return [];
    return rows.slice(h + 1).map(function (row) {
      function get(n) { var v = col[n] == null || !row ? '' : row[col[n]]; return v == null ? '' : v; }
      var start = toTs(get('start date'));
      return {
        name: String(get('programme')).trim(), type: low(get('type')) || 'programme',
        start: start, end: toTs(get('end date')) || start,
        timing: String(get('timing note')).trim(), venue: String(get('venue')).trim(),
        closed: /^(closed|done|completed?)/.test(low(get('status'))),
        show: low(get('show')) !== 'no', confirm: low(get('confirm')) === 'yes',
        words: String(get('task words')).split(',').map(low).filter(Boolean)
      };
    }).filter(function (p) { return p.name; });
  }

  /* Strategy sheet: the live agenda, plus closed lines moved to its archive section.
     "Superseded" lines are left out because they were replaced, not completed. */
  function parseStrategy(rows) {
    var items = [], archived = false, cols = null;
    (rows || []).forEach(function (row) {
      row = row || [];
      var first = low(row[0]);
      if (first === 'strategic item') {
        cols = {}; Array.prototype.forEach.call(row, function (c, i) { cols[low(c)] = i; }); return;
      }
      if (first.indexOf('archived') === 0) { archived = true; return; }
      if (!cols || !first) return;
      var dept = low(row[cols.department]), st = low(row[cols.status]);
      if (!dept) return;   // department heading
      var closed = /^(closed|done|complete)/.test(st);
      if (archived && !closed) return;
      items.push({ dept: dept, state: closed ? 'closed' : /progress|wip/.test(st) ? 'progress' : /delay|overdue/.test(st) ? 'late' : 'open' });
    });
    return items;
  }
  function countStrategy(items) {
    var n = { total: items.length, closed: 0, progress: 0, late: 0, open: 0 };
    items.forEach(function (i) { n[i.state]++; });
    return n;
  }
  function inDept(itemDept, memberDept) {
    var m = low(memberDept);
    if (m === 'leadership') return /governance|wyl|leadership/.test(itemDept);
    return itemDept.indexOf('(' + m + ')') >= 0 || itemDept.indexOf(m) === 0;
  }

  /* ---------------- working out what matters ---------------- */
  function hasWord(text, w) {
    return new RegExp('(^|[^a-z0-9])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^a-z0-9]|$)').test(text);
  }
  function isTask(t) { return !/^(info|noted|decided)/.test(low(t.status)); }
  function isClosed(t) { return /^(closed|done|completed?)/.test(low(t.status)); }

  function buildModel(data, today) {
    today = today || todayTs();
    var progs = parseProgrammes(data.programmeRows).filter(function (p) { return p.show; });
    var dated = progs.filter(function (p) { return p.start && !p.closed && p.end >= today; })
      .sort(function (a, b) { return a.start - b.start; });
    var main = dated.filter(function (p) { return p.type === 'programme'; });

    function linkedTo(t) {   // the section heading decides first, then the wording of the task
      var places = [low(t.section), low(t.action)];
      for (var k = 0; k < places.length; k++)
        for (var i = 0; i < main.length; i++)
          if (main[i].words.some(function (w) { return hasWord(places[k], w); })) return main[i];
      return null;
    }
    var week = data.nowTasks.filter(isTask), last = data.lastTasks.filter(isTask);
    var open = week.filter(function (t) { return !isClosed(t); });
    open.forEach(function (t) {
      t.days = t.dueTs == null ? null : Math.round((t.dueTs - today) / DAY);
      t.programme = linkedTo(t);
      var words = /\b(urgent|asap|immediate(ly)?)\b/.test(low(t.action + ' ' + t.remark + ' ' + t.due));
      // 1: late or due within a week. 2: marked urgent. 3: everything else, by its own date or its programme's date.
      t.group = t.days != null && t.days <= 7 ? 1 : words ? 2 : 3;
      t.when = t.dueTs != null ? t.dueTs : t.programme ? t.programme.start : Infinity;
    });
    open.sort(function (a, b) {
      return a.group - b.group || (a.when === b.when ? 0 : a.when < b.when ? -1 : 1) || a.sn - b.sn;
    });
    function late(list) { return list.filter(function (t) { return t.days != null && t.days < 0; }).length; }
    function closed(list) { return list.filter(isClosed).length; }

    var strategy = parseStrategy(data.strategyRows);
    var people = data.people.map(function (p) {
      function mine(t) { return t.people.indexOf(p.name) >= 0; }
      var o = open.filter(mine), w = week.filter(mine), l = last.filter(mine);
      return {
        key: p.name, name: p.name.replace(/^(\s*(bro|sis)\.?\s+)+/i, ''), dept: p.dept, theme: p.theme,
        tasks: o, late: late(o), closed: closed(w), total: w.length, lastClosed: closed(l), lastTotal: l.length,
        strategy: countStrategy(strategy.filter(function (i) { return inDept(i.dept, p.dept); }))
      };
    });
    return {
      today: today, meeting: data.dateLong, meetingTs: data.meetingTs, people: people,
      shared: open.filter(function (t) { return t.sharedAll; }),
      week: { total: week.length, closed: closed(week), late: late(open) },
      last: { total: last.length, closed: closed(last) },
      strategy: countStrategy(strategy),
      next: main[0] || null, programmes: main,
      iyc: dated.filter(function (p) { return p.type !== 'programme' && p.start >= today; }),
      undated: progs.filter(function (p) { return p.type === 'programme' && !p.start && !p.closed; }),
      front: main.filter(function (p) { return p.start - today <= SETTINGS.FRONT_BURNER_DAYS * DAY; }).map(function (p) {
        var ts = open.filter(function (t) { return t.programme === p; });
        return { p: p, tasks: ts, late: late(ts) };
      }).filter(function (f) { return f.tasks.length; }).slice(0, SETTINGS.FRONT_BURNER_MAX)
    };
  }

  /* ---------------- drawing ---------------- */
  var ctx = null;
  function width(s, size, bold) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    ctx.font = (bold ? '700 ' : '400 ') + size + 'px ' + FONT;
    return ctx.measureText(s).width;
  }
  function wrap(s, size, bold, max, lines) {
    var out = [], cur = '';
    String(s).split(/\s+/).forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (!cur || width(t, size, bold) <= max) cur = t; else { out.push(cur); cur = w; }
    });
    if (cur) out.push(cur);
    if (out.length > lines) {
      out = out.slice(0, lines);
      var l = out[lines - 1];
      while (l.length > 3 && width(l + '…', size, bold) > max) l = l.slice(0, -1);
      out[lines - 1] = l.replace(/[\s,;:(.-]+$/, '') + '…';
    }
    return out;
  }
  function text(s, x, y, size, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" font-size="' + size + '" fill="' + (o.fill || C.ink) + '"' +
      (o.bold ? ' font-weight="700"' : '') + (o.end ? ' text-anchor="end"' : o.mid ? ' text-anchor="middle"' : '') + '>' + esc(s) + '</text>';
  }
  function block(lines, x, y, size, lh, o) {
    return lines.map(function (l, i) { return text(l, x, y + i * lh, size, o); }).join('');
  }
  function box(x, y, w, h, fill, r, stroke) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r == null ? 16 : r) + '" fill="' + fill + '"' +
      (stroke ? ' stroke="' + stroke + '" stroke-width="1.5"' : '') + '/>';
  }
  function shorten(s, max) {   // drop bracketed asides, then trailing clauses, before cutting words
    s = String(s).replace(/\s+/g, ' ').trim();
    if (s.length > max) s = s.replace(/\s*\([^()]*\)/g, '').trim();
    if (s.length > max && s.indexOf('; ') > 30) s = s.slice(0, s.indexOf('; '));
    return s;
  }
  function dueChip(t) {
    if (t.days == null) {
      var raw = String(t.due || '').trim();
      return { a: !raw || /^(tbd|—|-)$/i.test(raw) ? 'No date' : raw, fill: C.sub, bg: C.mist };
    }
    if (t.days < 0) return { a: plural(-t.days, 'day'), b: 'late', fill: C.late, bg: C.lateBg };
    if (t.days === 0) return { a: 'Due', b: 'today', fill: C.late, bg: C.lateBg };
    if (t.days <= 7) return { a: 'Due in', b: plural(t.days, 'day'), fill: C.soon, bg: C.soonBg };
    var y = new Date(t.dueTs).getUTCFullYear();
    return { a: dayMon(t.dueTs), b: String(y), fill: C.sub, bg: C.mist };
  }
  function taskRow(t, x, y, w, size, lines) {
    var lh = Math.round(size * 1.24), chipW = Math.round(size * 4.7), tl = wrap(shorten(t.action, lines * 46), size, false, w - chipW - 18, lines);
    var h = Math.max(lh * 2 + 10, tl.length * lh + 10), d = dueChip(t), cs = Math.round(size * 0.86);
    var cl = d.b ? [d.a, d.b] : wrap(d.a, cs, true, chipW - 12, 2), clh = Math.round(cs * 1.2);
    var s = box(x, y, chipW, h, d.bg, 10) +
      block(cl, x + chipW / 2, y + h / 2 - (cl.length - 1) * clh / 2 + cs * 0.36, cs, clh, { bold: true, mid: true, fill: d.fill }) +
      block(tl, x + chipW + 18, y + h / 2 - (tl.length - 1) * lh / 2 + size * 0.36, size, lh);
    return { svg: s, h: h };
  }
  function heading(s, note, x, y, w) {
    return text(s, x, y, 28, { bold: true, fill: C.deep }) + (note ? text(note, x + w, y, 20, { end: true, fill: C.sub }) : '');
  }
  var HEAD = 176;
  function logo(x, y, h, extra) {
    var L = global.YDD_LOGO;
    return L ? '<image x="' + x + '" y="' + y + '" width="' + h * L.w / L.h + '" height="' + h + '" href="' + L.src + '"' + (extra || '') + '/>' : '';
  }
  function header(title, line, W, pad) {
    var px = W - pad - 128, nm = 46;   // white plate behind the logo, so its navy figure stays visible
    while (nm > 30 && width(title, nm, true) > px - 200 - pad) nm--;
    return '<rect width="' + W + '" height="' + HEAD + '" fill="' + C.deep + '"/>' +
      '<rect y="' + HEAD + '" width="' + W + '" height="7" fill="' + C.main + '"/>' +
      text(title, pad, 74, nm, { bold: true, fill: '#fff' }) + block(line, pad, 114, 23, 30, { fill: C.onDeep }) +
      text('YDD', px - 20, 86, 34, { bold: true, end: true, fill: '#fff' }) + text('Secretariat', px - 20, 116, 23, { end: true, fill: C.onDeep }) +
      box(px, 24, 128, 128, '#fff', 18) + logo(px + 14.5, 33, 110);
  }
  function statTile(x, y, w, h, label, n, sub) {
    var total = n.total, pct = total ? n.closed / total : 0, bw = w - 48, big = String(n.closed);
    return box(x, y, w, h, '#fff', 16, C.line) + text(label, x + 24, y + 40, 22, { bold: true, fill: C.sub }) +
      text(big, x + 24, y + 104, 60, { bold: true }) +
      text('of ' + total, x + 36 + width(big, 60, true), y + 104, 28, { fill: C.sub }) +
      text(Math.round(pct * 100) + '%', x + w - 24, y + 104, 28, { bold: true, end: true, fill: C.deep }) +
      box(x + 24, y + 124, bw, 12, C.tint, 6) + (pct ? box(x + 24, y + 124, Math.max(12, bw * pct), 12, C.main, 6) : '') +
      block(wrap(sub, 20, false, bw, 2), x + 24, y + 168, 20, 25, { fill: C.sub });
  }
  function agendaNote(n) {
    return [[n.progress, 'in progress'], [n.open, 'not started'], [n.late, 'behind']].filter(function (a) { return a[0]; })
      .map(function (a) { return a[0] + ' ' + a[1]; }).join(', ');
  }
  function nextTile(m, x, y, w, h) {
    var p = m.next, s = box(x, y, w, h, C.deep, 16) + text('Next programme', x + 24, y + 40, 22, { bold: true, fill: C.onDeep });
    if (!p) return s + text('None on the sheet', x + 24, y + 96, 28, { bold: true, fill: '#fff' });
    var n = Math.round((p.start - m.today) / DAY), big = n < 0 ? 'On now' : n === 0 ? 'Today' : String(n);
    s += text(big, x + 24, y + 104, 60, { bold: true, fill: '#fff' });
    if (n > 0) s += text(n === 1 ? 'day to go' : 'days to go', x + 36 + width(big, 60, true), y + 104, 28, { fill: C.onDeep });
    return s + block(wrap(p.name, 24, true, w - 48, 1), x + 24, y + 148, 24, 28, { bold: true, fill: '#fff' }) +
      block(wrap(dateRange(p) + (width(dateRange(p) + ', ' + p.venue, 20, false) <= w - 48 && p.venue ? ', ' + p.venue : ''), 20, false, w - 48, 1), x + 24, y + 180, 20, 24, { fill: C.onDeep });
  }
  function frontBurner(m, x, y, w, mineKey) {
    var s = heading('On the front burner', 'Programmes close by, with open tasks', x, y + 24, w), n = m.front.length;
    y += 44;
    if (!n) return { svg: s + text('No open task is tied to a programme in the next ' + SETTINGS.FRONT_BURNER_DAYS + ' days.', x, y + 28, 22, { fill: C.sub }), h: 90 };
    var g = 16, tw = (w - g * (n - 1)) / n, h = 172;
    m.front.forEach(function (f, i) {
      var tx = x + i * (tw + g), nm = wrap(f.p.name.replace(/ \/ Easter Retreat$/, ''), 23, true, tw - 40, 2);
      var own = mineKey ? f.tasks.filter(function (t) { return t.people.indexOf(mineKey) >= 0; }).length : 0;
      s += box(tx, y, tw, h, C.tint) + block(nm, tx + 20, y + 38, 23, 28, { bold: true }) +
        text(dayMon(f.p.start) + ', ' + daysAway(f.p.start, m.today), tx + 20, y + 104, 20, { fill: C.sub }) +
        text(mineKey ? own + ' of ' + plural(f.tasks.length, 'task') + ' yours' : plural(f.tasks.length, 'open task') + (f.late ? ', ' + f.late + ' late' : ''),
          tx + 20, y + 140, 22, { bold: true, fill: !mineKey && f.late ? C.late : C.deep });
    });
    return { svg: s, h: 44 + h };
  }
  function agenda(title, list, m, x, y, w) {
    var s = heading(title, '', x, y + 24, w); y += 44;
    var top = y;
    list.forEach(function (p, i) {
      var away = daysAway(p.start, m.today), aw = width(away, 20, true) + 16;
      var nm = wrap((p.confirm ? 'To confirm: ' : '') + p.name.replace(/ \/ Easter Retreat$/, ''), 21, false, w - 92 - aw, 2);
      if (i) s += '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="1.5" fill="' + C.line + '"/>';
      s += text(dayMon(p.start), x, y + 34, 21, { bold: true, fill: C.deep }) + block(nm, x + 92, y + 34, 21, 26) +
        text(away, x + w, y + 34, 20, { bold: true, end: true, fill: C.sub });
      y += 24 + nm.length * 26;
    });
    if (!list.length) { s += text('Nothing dated on the sheet.', x, y + 34, 21, { fill: C.sub }); y += 50; }
    return { svg: s, h: 44 + y - top };
  }
  function comingUp(m, x, y, w) {
    var cw = (w - 40) / 2;
    var a = agenda('Upcoming programmes', m.programmes.slice(0, SETTINGS.NEXT_PROGRAMMES), m, x, y, cw);
    var b = agenda('IYC 2027: next steps', m.iyc.slice(0, SETTINGS.NEXT_IYC), m, x + cw + 40, y, cw);
    return { svg: a.svg + b.svg, h: Math.max(a.h, b.h) };
  }
  function undatedLine(m, x, y, w) {
    if (!m.undated.length) return '';
    var p = m.undated[0], more = m.undated.length - 1;
    return block(wrap('Date still to be fixed: ' + p.name + (p.timing ? ' (' + p.timing.charAt(0).toLowerCase() + p.timing.slice(1) + ')' : '') +
      (more ? ' and ' + plural(more, 'other programme') : '') + '.', 20, false, w, 1), x, y, 20, 24, { fill: C.sub });
  }
  function finish(parts, W, H) {
    H = Math.ceil(H);
    return { width: W, height: H, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H +
      '" font-family="' + FONT + '"><rect width="' + W + '" height="' + H + '" fill="#FFFFFF"/>' + parts.join('') +
      logo(W / 2 - 340, HEAD + (H - HEAD) / 2 - 375, 750, ' opacity="0.055"') + '</svg>' };
  }

  function personCard(p, w) {
    var x = 22, y = 74, s = '', list = p.tasks.slice(0, SETTINGS.TASKS_PER_PERSON);
    var note = p.tasks.length + ' open' + (p.late ? ', ' + p.late + ' late' : '');
    list.forEach(function (t) { var r = taskRow(t, x, y, w - 44, 22, 2); s += r.svg; y += r.h + 10; });
    var nw = width(p.name, 27, true);
    return { h: y + 8, svg: box(0, 0, w, y + 8, '#fff', 16, C.line) + '<rect x="22" y="22" width="8" height="34" rx="4" fill="' + p.theme.main + '"/>' +
      text(p.name, 42, 48, 27, { bold: true }) + text(p.dept, 54 + nw, 48, 20, { fill: C.sub }) +
      text(note, w - 22, 48, 20, { bold: true, end: true, fill: p.late ? C.late : C.sub }) + s };
  }

  function renderTeam(m) {
    var W = 1400, P = 44, IW = W - P * 2, y = HEAD + 38, out = [];
    out.push(header('MANCOM: where we stand', [fullDate(m.today), 'Weekly tasks from the ' + m.meeting + ' meeting'], W, P));
    var g = 20, tw = (IW - g * 2) / 3, th = 206;
    out.push(statTile(P, y, tw, th, 'Weekly tasks closed', m.week, plural(m.week.late, 'open task') + ' now late. Last week: ' + m.last.closed + ' of ' + m.last.total + ' closed.'));
    out.push(statTile(P + tw + g, y, tw, th, 'Strategic agenda closed', m.strategy, agendaNote(m.strategy)));
    out.push(nextTile(m, P + (tw + g) * 2, y, tw, th));
    y += th + 34;

    out.push(heading('Everyone\u2019s ' + SETTINGS.TASKS_PER_PERSON + ' most urgent tasks', 'Late first, then what is due next', P, y + 24, IW));
    y += 46;
    var cw = (IW - g) / 2, cols = [y, y];
    // busiest first, so the people with most to do are at the top
    m.people.filter(function (p) { return p.tasks.length; }).sort(function (a, b) { return b.late - a.late || b.tasks.length - a.tasks.length; }).forEach(function (p) {
      place(personCard(p, cw));
    });
    function place(c) {
      var i = cols[1] < cols[0] ? 1 : 0;
      out.push('<g transform="translate(' + (P + i * (cw + g)) + ' ' + cols[i] + ')">' + c.svg + '</g>');
      cols[i] += c.h + 18;
    }
    if (m.shared.length) place(personCard({ name: 'Everyone', dept: 'All Mancom', theme: { main: C.main }, tasks: m.shared,
      late: m.shared.filter(function (t) { return t.days != null && t.days < 0; }).length }, cw));
    var free = m.people.filter(function (p) { return !p.tasks.length; }).map(function (p) { return p.name; });
    if (free.length) {
      var fl = wrap(free.join(', '), 24, true, cw - 44, 3), fh = 70 + fl.length * 30;
      place({ h: fh, svg: box(0, 0, cw, fh, C.tint) + text('No open task in their name this week', 22, 38, 20, { fill: C.sub }) + block(fl, 22, 72, 24, 30, { bold: true }) });
    }
    y = Math.max(cols[0], cols[1]) + 18;
    var f = frontBurner(m, P, y, IW); out.push(f.svg); y += f.h + 34;
    var u = comingUp(m, P, y, IW); out.push(u.svg); y += u.h + 34;
    out.push(undatedLine(m, P, y, IW));
    return finish(out, W, y + 34);
  }

  function renderPerson(m, key) {
    var p = m.people.filter(function (q) { return q.key === key; })[0];
    var W = 1080, P = 44, IW = W - P * 2, y = HEAD + 38, out = [];
    out.push(header(p.name, [p.dept + ', ' + fullDate(m.today), 'Tasks from the ' + m.meeting + ' meeting'], W, P));
    var list = p.tasks.slice(0, SETTINGS.TASKS_PER_PERSON);
    out.push(heading(list.length > 1 ? 'Your ' + list.length + ' most urgent tasks' : 'Your tasks', p.tasks.length > list.length ? (p.tasks.length - list.length) + ' more on the sheet' : '', P, y + 24, IW));
    y += 46;
    if (!list.length) { out.push(box(P, y, IW, 92, C.tint) + text('No open task in your name this week.', P + 28, y + 56, 28, { bold: true, fill: C.deep })); y += 108; }
    list.forEach(function (t) { var r = taskRow(t, P, y, IW, 29, 3); out.push(r.svg); y += r.h + 16; });
    y += 18;
    var g = 18, tw = (IW - g * 2) / 3, th = 206;
    out.push(statTile(P, y, tw, th, 'Your tasks closed', { closed: p.closed, total: p.total }, 'Last week: ' + p.lastClosed + ' of ' + p.lastTotal + '.'));
    out.push(statTile(P + tw + g, y, tw, th, p.dept + ' agenda closed', p.strategy, agendaNote(p.strategy)));
    out.push(nextTile(m, P + (tw + g) * 2, y, tw, th));
    y += th + 34;
    var f = frontBurner(m, P, y, IW, key); out.push(f.svg); y += f.h + 34;
    var u = comingUp(m, P, y, IW); out.push(u.svg); y += u.h;
    return finish(out, W, y + 34);
  }

  global.TeamPage = { SETTINGS: SETTINGS, todayTs: todayTs, buildModel: buildModel, renderTeam: renderTeam, renderPerson: renderPerson,
    parseProgrammes: parseProgrammes, toTs: toTs };
})(window);
