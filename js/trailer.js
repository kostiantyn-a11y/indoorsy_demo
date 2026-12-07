/* Indoorsy: the trailer.
   One master GSAP timeline, built from one function per scene, looping forever.
   Query params: ?scene=<name|index>  ?t=<seconds>  ?paused=1  ?motion=full|reduced */
(() => {
  'use strict';

  const W = 1366, H = 1024;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const params = new URLSearchParams(location.search);
  const motion = params.get('motion');
  const RM = motion === 'full' ? false
    : motion === 'reduced' ? true
    : window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const stage = $('#stage'), cam = $('#cam'), loader = $('#loader');

  /* ── stage fit ─────────────────────────────────────────── */

  function fitStage() {
    const vv = window.visualViewport;
    const w = vv ? vv.width : window.innerWidth;
    const h = vv ? vv.height : window.innerHeight;
    gsap.set(stage, { scale: Math.min(w / W, h / H) });
  }

  /* ── text prep ─────────────────────────────────────────── */

  // Poster-style fit: every .ln in a [data-fit] heading is sized to the same width.
  function fitText() {
    $$('[data-fit]').forEach(h => {
      const w = +h.dataset.w, max = +h.dataset.max || 400;
      $$('.ln', h).forEach(ln => {
        ln.style.fontSize = '100px';
        const lw = ln.offsetWidth || 1;
        ln.style.fontSize = Math.min(max, 100 * w / lw).toFixed(1) + 'px';
      });
    });
  }

  // Parody ad cards: shrink any line that is wider than its card, then the whole card if it is too tall.
  function fitAds() {
    const px = el => parseFloat(getComputedStyle(el).fontSize);
    $$('#ads .ad').forEach(ad => {
      const cs = getComputedStyle(ad);
      const availW = ad.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const availH = ad.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      const kids = Array.from(ad.children);
      const row = cs.flexDirection === 'row';
      if (row) {
        const gap = parseFloat(cs.columnGap) || 0;
        kids.forEach(k => { k.style.whiteSpace = 'nowrap'; });
        const total = kids.reduce((w, k) => w + k.scrollWidth, 0) + gap * (kids.length - 1);
        if (total > availW) kids.forEach(k => { k.style.fontSize = (px(k) * availW / total * .98).toFixed(1) + 'px'; });
      } else {
        kids.forEach(k => {
          k.style.maxWidth = availW + 'px';
          for (let i = 0; i < 4 && k.scrollWidth > availW + .5; i++) {
            k.style.fontSize = (px(k) * availW / k.scrollWidth * .98).toFixed(1) + 'px';
          }
        });
      }
      const rowGap = parseFloat(cs.rowGap) || 0;
      for (let i = 0; i < 4; i++) {
        const h = row ? Math.max(...kids.map(k => k.offsetHeight))
          : kids.reduce((t, k) => t + k.offsetHeight, 0) + rowGap * (kids.length - 1);
        if (h <= availH + .5) break;
        kids.forEach(k => { k.style.fontSize = (px(k) * availH / h * .97).toFixed(1) + 'px'; });
      }
    });
  }

  function wrapLines() {
    $$('.slam .ln').forEach(ln => {
      const inner = document.createElement('span');
      inner.className = 'in';
      while (ln.firstChild) inner.appendChild(ln.firstChild);
      ln.appendChild(inner);
    });
  }

  const splits = new WeakMap();
  function split(el, type) {
    if (!el) return { words: [], chars: [] };   // markup and script out of step: skip, don't stall the loader
    let s = splits.get(el);
    if (!s) { s = new SplitText(el, { type }); splits.set(el, s); }
    return s;
  }

  function makeFlies() {
    const box = $('#flies');
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 18; i++) {
      const f = document.createElement('i');
      f.className = 'fly';
      const size = 4 + rnd() * 6;
      f.style.cssText =
        `left:${(4 + rnd() * 92).toFixed(1)}%;top:${(10 + rnd() * 76).toFixed(1)}%;` +
        `width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;` +
        `--dx:${(rnd() * 160 - 80).toFixed(0)}px;--dy:${(-30 - rnd() * 110).toFixed(0)}px;` +
        `animation-duration:${(9 + rnd() * 8).toFixed(1)}s,${(5 + rnd() * 6).toFixed(1)}s;` +
        `animation-delay:${(-rnd() * 12).toFixed(1)}s,${(-rnd() * 8).toFixed(1)}s`;
      box.appendChild(f);
    }
  }

  /* ── animation helpers ─────────────────────────────────── */

  const T = () => gsap.timeline();
  const NR = { immediateRender: false };
  const on = (tl, el, at) => tl.set(el, { autoAlpha: 1, ...NR }, at);
  const off = (tl, el, at) => tl.set(el, { autoAlpha: 0, ...NR }, at);

  // fromTo that is safe to seek, rewind and loop: the start state is applied once at build,
  // and the tween itself never renders early.
  const inited = new WeakSet();
  function ft(tl, target, from, to, at, vis = true) {
    const els = gsap.utils.toArray(target);
    if (vis) { from = { autoAlpha: 1, ...from }; to = { autoAlpha: 1, ...to }; }
    to = { ...to, ...NR };
    if (RM) {
      // Reduced motion: no travel, spin or zoom. Things fade in where they end up.
      const moved = ['x', 'y', 'xPercent', 'yPercent', 'rotation', 'scale'].some(k => k in from);
      if (moved && vis) {
        from = { autoAlpha: 0 };
        to = { autoAlpha: 1, duration: Math.min(to.duration || .5, .5), ease: 'power1.out', stagger: to.stagger, ...NR };
      }
    }
    const fresh = els.filter(e => !inited.has(e));
    if (fresh.length) gsap.set(fresh, from);
    els.forEach(e => inited.add(e));
    return tl.fromTo(els, from, to, at);
  }

  function shake(tl, at, amt = 10) {
    if (RM) return;
    tl.to(cam, {
      keyframes: [
        { x: -amt, y: amt * .6, duration: .05 }, { x: amt * .8, y: -amt * .5, duration: .06 },
        { x: -amt * .5, y: amt * .3, duration: .07 }, { x: amt * .25, y: -amt * .15, duration: .08 },
        { x: 0, y: 0, duration: .1 }
      ], ease: 'none'
    }, at);
  }

  // Lines of a .slam heading rise out of their masks.
  function linesUp(tl, h, at, o = {}) {
    on(tl, h, at);
    ft(tl, $$('.ln > .in', h), { yPercent: 118 }, { yPercent: 0, duration: o.d || .7, ease: 'expo.out', stagger: o.s ?? .11 }, at);
  }
  function linesOut(tl, h, at) {
    tl.to($$('.ln > .in', h), { yPercent: RM ? 0 : -118, autoAlpha: RM ? 0 : 1, duration: .32, ease: 'power3.in', stagger: .04 }, at);
  }

  // Serif subtitle: words settle in.
  function subIn(tl, el, at, o = {}) {
    const words = split(el, 'words').words;
    on(tl, el, at);
    ft(tl, words, { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, duration: o.d || .6, ease: 'power3.out', stagger: o.s ?? .05 }, at);
  }
  const subOut = (tl, el, at, d = .35) => tl.to(el, { autoAlpha: 0, duration: d, ease: 'power2.in' }, at);

  function fadeUp(tl, el, at, o = {}) {
    ft(tl, el, { autoAlpha: 0, y: o.y ?? 22 }, { autoAlpha: 1, y: 0, duration: o.d || .6, ease: 'power3.out', stagger: o.s }, at);
  }
  function typeOn(tl, el, at, per = .04) {
    const chars = split(el, 'chars').chars;
    on(tl, el, at);
    ft(tl, chars, { autoAlpha: 0 }, { autoAlpha: 1, duration: .01, stagger: per }, at);
  }
  function pop(tl, el, at, o = {}) {
    ft(tl, el, { scale: 0, rotation: o.r ?? -20 }, { scale: 1, rotation: o.to ?? 0, duration: o.d || .55, ease: 'back.out(1.9)', stagger: o.s }, at);
  }
  function kenburns(tl, el, from, to, dur, at = 0) {
    if (RM) { gsap.set(el, to); return; }
    ft(tl, el, from, { ...to, duration: dur, ease: 'none' }, at, false);
  }
  // Decode a shot's images off the main thread shortly before it appears, so a cut never waits on a decode.
  const imgsIn = sel => $$(sel).flatMap(e => e.tagName === 'IMG' ? [e] : $$('img', e));
  const warmNow = imgs => imgs.forEach(im => { if (im.decode) im.decode().catch(() => {}); });
  function warm(tl, sel, at, lead = 1.2) {
    const imgs = imgsIn(sel);
    if (imgs.length) tl.call(warmNow, [imgs], Math.max(0, at - lead));
  }
  // Wordmark reveal, left to right, with transforms only: the clip box slides in while the image slides back.
  function wipeIn(tl, mark, at, dur) {
    if (RM) return ft(tl, mark, { autoAlpha: 0 }, { autoAlpha: 1, duration: .6 }, at);
    on(tl, mark, at);
    ft(tl, $('.wm-clip', mark), { xPercent: -100 }, { xPercent: 0, duration: dur, ease: 'power3.inOut' }, at, false);
    ft(tl, $('.wm-clip img', mark), { xPercent: 100 }, { xPercent: 0, duration: dur, ease: 'power3.inOut' }, at, false);
  }
  // Every scene: visible at 0, hidden at its end, with an exact duration.
  function scene(sel, dur, build) {
    const el = $(sel), tl = T();
    on(tl, el, 0);
    build(tl, el);
    tl.to({}, { duration: dur }, 0);
    off(tl, el, dur);
    return tl;
  }

  /* ── scenes ────────────────────────────────────────────── */

  // Reading time for a slide with a headline, a paragraph and an a.k.a. line.
  // 20 characters a second is the usual ceiling for subtitles; the headline starts landing at .6s,
  // then a second to look at the phone and .45s for the wipe that covers the cut.
  const CPS = 20;
  const chars = el => el ? el.textContent.replace(/\s+/g, ' ').trim().length : 0;
  function readTime(sel) {
    const total = ['.slam', '.body', '.aka'].reduce((n, s) => n + chars($(sel + ' ' + s)), 0);
    return Math.round((.6 + total / CPS + 1 + .45) * 10) / 10;
  }

  // Closing sequence: card A from 0, card B from `b`, the logo on the tree from `logo`.
  const TITLE = { b: 3.0, logo: 6.1, len: 16.6 };

  const scenes = {

    rating: () => scene('#s-rating', 4.6, tl => {
      kenburns(tl, '.rating', { scale: 1 }, { scale: 1.04 }, 4.6);
      ft(tl, '.rm-b', { autoAlpha: 0, scale: 2.4, rotation: -9 }, { autoAlpha: 1, scale: 1, rotation: -2.5, duration: .28, ease: 'expo.out' }, 1.25);
      shake(tl, 1.28, 9);
      fadeUp(tl, '.rating-box', 1.9, { d: .5 });
    }),

    open: () => scene('#s-open', 9.4, tl => {
      kenburns(tl, '#open-a', { scale: 1 }, { scale: 1.07 }, 6.2);
      if (RM) gsap.set('#open-a .bg', { y: -700 });
      else ft(tl, '#open-a .bg', { y: -40 }, { y: -770, duration: 6.2, ease: 'sine.inOut' }, 0);
      typeOn(tl, $('#stamp-1'), .9);
      typeOn(tl, $('#stamp-2'), 1.6, .07);
      subIn(tl, $('#open-l1'), 2.5);
      subOut(tl, '#open-l1', 5.75);
      // cut: inside the blanket fort
      warm(tl, '#open-b', 6.2);
      on(tl, '#open-a', 0);
      on(tl, '#open-b', 6.2); off(tl, '#open-a', 6.2);   // a covered shot is switched off, not just hidden behind the next
      off(tl, '#open-stamp', 6.2);
      kenburns(tl, '#open-b', { scale: 1 }, { scale: 1.08 }, 3.2, 6.2);
      kenburns(tl, '#open-b .bg', { y: -300 }, { y: -370 }, 3.2, 6.2);
      subIn(tl, $('#open-l2'), 6.55);
    }),

    problem: () => scene('#s-problem', 11.4, tl => {
      on(tl, '#prob-a', 0);
      linesUp(tl, $('#prob-a .slam'), .05, { s: .14 });
      shake(tl, .3, 12);
      kenburns(tl, '#prob-a .slam', { scale: 1 }, { scale: 1.05 }, 2.5);

      // cut: red, and the ads pile in
      off(tl, '#prob-a', 2.5); on(tl, '#prob-b', 2.5);
      on(tl, '#prob-b .slam', 2.5);
      ft(tl, '#prob-b .slam', { scale: 1.5 }, { scale: 1, duration: .4, ease: 'expo.out' }, 2.5);
      shake(tl, 2.53, 16);
      const ads = $$('#ads .ad');
      const rot = [-6, 4, -3, 7, 5, -5, -7, -4, 3, 2, -6, 5, -9, 8];
      const order = [0, 3, 8, 1, 9, 5, 6, 11, 2, 4, 7, 10, 12, 13];
      order.forEach((k, i) => {
        const at = 3.05 + 2.2 * Math.pow(i / (order.length - 1), .85);
        ft(tl, ads[k], { scale: 0, rotation: rot[k] * 3 }, { scale: 1, rotation: rot[k], duration: .32, ease: 'back.out(2.2)' }, at);
        if (i % 3 === 2) shake(tl, at + .05, 5);
      });
      const skip = $$('#skip span');
      ft(tl, '#skip', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: .3, ease: 'power3.out' }, 3.2);
      on(tl, skip[0], 3.2);
      off(tl, skip[0], 3.95); on(tl, skip[1], 3.95);
      off(tl, skip[1], 4.7); on(tl, skip[2], 4.7);
      off(tl, skip[2], 5.45); on(tl, skip[3], 5.45);
      ft(tl, skip[3], { scale: 1.25 }, { scale: 1, duration: .3, ease: 'back.out(3)' }, 5.45, false);
      // tap
      tl.fromTo('#tap', { autoAlpha: 1, scale: .2 }, { autoAlpha: 0, scale: 1.7, duration: .45, ease: 'power2.out', ...NR }, 5.95);
      tl.to('#skip', { scale: .9, duration: .08, yoyo: true, repeat: 1 }, 5.95);
      // everything gets skipped
      order.forEach((k, i) => {
        const dir = i % 2 ? 1 : -1;
        tl.to(ads[k], { x: dir * (1300 + i * 30), y: (i % 5 - 2) * 160, rotation: rot[k] + dir * 50, duration: .5, ease: 'power3.in' }, 6.1 + i * .012);
      });
      tl.to('#prob-b .slam, #skip', { autoAlpha: 0, duration: .25 }, 6.2);

      // cut: the bill
      off(tl, '#prob-b', 6.7); on(tl, '#prob-c', 6.7);
      fadeUp(tl, '#cpi-eyebrow', 6.8, { d: .4 });
      ft(tl, '#cpi-num', { autoAlpha: 0, scale: .7 }, { autoAlpha: 1, scale: 1, duration: .9, ease: 'expo.out' }, 6.9);
      tl.fromTo('#cpi-val', { textContent: 0 }, { textContent: 30, duration: 1, ease: 'power3.out', snap: { textContent: 1 }, ...NR }, 6.9);
      shake(tl, 7.75, 8);
      fadeUp(tl, '#cpi-after', 7.7, { d: .4 });
      fadeUp(tl, '#cpi-src', 7.9, { d: .4, y: 0 });
      subIn(tl, $('#cpi-joke'), 8.8);
    }),

    turn: () => scene('#s-turn', 14.3, tl => {
      kenburns(tl, '#turn-shot .bg', { scale: 1.14, x: 200 }, { scale: 1.06, x: -50 }, 6.9);
      subIn(tl, $('#turn-l1'), .45);
      subOut(tl, '#turn-l1', 2.35);
      subIn(tl, $('#turn-l2'), 2.6);
      subOut(tl, '#turn-l2', 4.6);
      subIn(tl, $('#turn-l3'), 4.85, { s: .08 });
      // knock, knock: a pair of doors, one rap on each
      const K = 6.9;
      warm(tl, '#turn-logo', K);
      on(tl, '#turn-shot', 0); off(tl, '#turn-shot', K);
      on(tl, '#turn-logo', K); on(tl, '#knock', K);
      off(tl, '#turn-l3', K);
      [['.dl', K + .2, 1], ['.dr', K + .9, -1]].forEach(([d, at, dir]) => {
        const door = $('#knock ' + d);
        on(tl, $('.slam', door), at);
        ft(tl, $('.in', door), { scale: 2.1 }, { scale: 1, duration: .26, ease: 'expo.out' }, at);
        shake(tl, at + .03, 20);
        if (!RM) {
          // the door gives a little under the knuckles
          tl.to(door, { keyframes: [{ rotationY: dir * 3.5, duration: .07 }, { rotationY: 0, duration: .3, ease: 'elastic.out(1.2,.4)' }] }, at + .02);
          $$('.rap', door).forEach((ring, i) => {
            tl.fromTo(ring, { autoAlpha: .9, scale: .25 }, { autoAlpha: 0, scale: 1.9 + i * .5, duration: .6 + i * .15, ease: 'power2.out', ...NR }, at + .03 + i * .09);
          });
        }
      });
      // light under the door, then it opens on the logo
      const O = K + 2.0;
      ft(tl, '#knock .seam', { autoAlpha: 0, scaleY: 0 }, { autoAlpha: 1, scaleY: 1, duration: .4, ease: 'power2.out' }, O - .5);
      if (RM) tl.to('#knock', { autoAlpha: 0, duration: .5 }, O);
      else {
        tl.to('#knock .dl', { rotationY: 96, duration: 1.05, ease: 'power3.inOut' }, O);
        tl.to('#knock .dr', { rotationY: -96, duration: 1.05, ease: 'power3.inOut' }, O);
        tl.to('#knock .seam', { autoAlpha: 0, scaleX: 40, duration: .5, ease: 'power2.in' }, O);
      }
      off(tl, '#knock', O + 1.1);
      // logo sting
      ft(tl, '#turn-logo .glow', { autoAlpha: 0, scale: .5 }, { autoAlpha: 1, scale: 1, duration: 2.4, ease: 'power2.out' }, O);
      ft(tl, '#turn-logo .corner', { autoAlpha: 0 }, { autoAlpha: .9, duration: .8, stagger: .08 }, O + .45);
      wipeIn(tl, $('#logo-mark'), O + .45, 1.2);
      if (!RM) ft(tl, '#logo-mark', { scale: .94 }, { scale: 1, duration: 1.2, ease: 'power3.inOut' }, O + .45, false);
      kenburns(tl, '#logo-mark', { scale: 1 }, { scale: 1.05 }, 3.7, O + 1.65);
      typeOn(tl, $('#logo-tag'), O + 1.6, .028);
      subIn(tl, $('#logo-sub'), O + 2.45);
    }),

    // App-screen slides carry the most copy, so their length comes from the copy itself:
    // every character on screen at a comfortable subtitle pace, plus a moment for the phone.
    vignette: sel => scene(sel, readTime(sel), (tl, el) => {
      const dur = readTime(sel);
      const flip = el.classList.contains('flip');
      const q = s => $$(s, el);
      const h = q('.slam')[0], n = q('.slam .ln').length;
      // the a.k.a. is the punchline: it lands as a quick reader finishes the paragraph
      const akaAt = 1.45 + chars(q('.body')[0]) / 26;
      kenburns(tl, q('.bg'), { scale: 1.2 }, { scale: 1.08 }, dur);
      ft(tl, q('.phone.p1'), { y: 1000, rotation: flip ? -16 : 16 }, { y: 0, rotation: flip ? 4 : -4, duration: 1.05, ease: 'expo.out' }, .12);
      if (q('.phone.p2').length) ft(tl, q('.phone.p2'), { y: 1000, rotation: -2 }, { y: 0, rotation: -12, duration: 1.15, ease: 'expo.out' }, .22);
      if (!RM) tl.to(q('.phone'), { y: -20, duration: dur - 1.2, ease: 'sine.inOut' }, 1.2);
      if (q('.card-float').length) pop(tl, q('.card-float'), 1.0, { r: flip ? 30 : -30, to: flip ? 7 : -7 });
      pop(tl, q('.prop'), .8, { r: -50, d: .8 });
      if (!RM) tl.to(q('.prop'), { y: -24, rotation: 8, duration: dur - 1.7, ease: 'sine.inOut' }, 1.6);
      q('.react').forEach((r, i) => pop(tl, r, 1.7 + i * 1.1, { r: i % 2 ? 12 : -12, to: i % 2 ? 3 : -4, d: .45 }));
      ft(tl, q('.chip'), { autoAlpha: 0, x: -30 }, { autoAlpha: 1, x: 0, duration: .4, ease: 'power3.out' }, .45);
      linesUp(tl, h, .55, { s: .12 });
      shake(tl, .55 + .12 * (n - 1) + .2, 7);
      fadeUp(tl, q('.body'), 1.45);
      fadeUp(tl, q('.aka'), akaAt, { d: .5 });
      ft(tl, q('.aka b'), { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(2.5)' }, akaAt + .05);
    }),

    heist: () => scene('#s-heist', 8.6, tl => {
      kenburns(tl, '#heist-bg', { scale: 1.06 }, { scale: 1.18 }, 8.6);
      on(tl, '#heist-title', .1);
      ft(tl, '#heist-title .in', { scale: 1.7 }, { scale: 1, duration: .45, ease: 'expo.out' }, .1);
      shake(tl, .14, 18);
      linesOut(tl, $('#heist-title'), 1.75);
      off(tl, '#heist-title', 2.15);
      // the plan
      const stack = $('#heist-stack .slam');
      on(tl, stack, 2.2);
      $$('.in', stack).forEach((line, i) => {
        ft(tl, line, { yPercent: 118 }, { yPercent: 0, duration: .5, ease: 'expo.out' }, 2.2 + i * .5);
        shake(tl, 2.3 + i * .5, 8);
      });
      ft(tl, '#vault .ring', { autoAlpha: 0, scale: .6 }, { autoAlpha: 1, scale: 1, duration: .8, ease: 'power3.out', stagger: .1 }, 2.2);
      if (!RM) {
        tl.to('#vault .r-a', { rotation: 150, duration: 6.4, ease: 'none' }, 2.2);
        tl.to('#vault .r-b', { rotation: -110, duration: 6.4, ease: 'none' }, 2.2);
      }
      ft(tl, '#vault .av-l', { autoAlpha: 0, x: -260 }, { autoAlpha: 1, x: 0, duration: .5, ease: 'back.out(1.6)' }, 2.25);
      ft(tl, '#vault .av-r', { autoAlpha: 0, x: 260 }, { autoAlpha: 1, x: 0, duration: .5, ease: 'back.out(1.6)' }, 2.75);
      ft(tl, '#vault .key', { autoAlpha: 0, y: -240, rotation: -30 }, { autoAlpha: 1, y: 0, rotation: 0, duration: .6, ease: 'bounce.out' }, 3.25);
      if (!RM) tl.to('#vault .key', { rotation: 90, duration: .5, ease: 'back.inOut(2.4)' }, 4.1);
      ft(tl, '#vault .burst', { autoAlpha: 0, scale: 0, rotation: 0 }, { autoAlpha: 1, scale: 1, rotation: 90, duration: .5, ease: 'back.out(3)', stagger: .08 }, 4.5);
      tl.to('#vault .burst', { autoAlpha: 0, scale: 1.6, duration: .6, stagger: .08 }, 5.1);
      if (!RM) tl.to('#vault .avatar', { scale: 1.12, duration: .16, yoyo: true, repeat: 1, ease: 'power2.out' }, 4.5);
      fadeUp(tl, '#heist-body', 4.3);
      fadeUp(tl, '#heist-aka', 5.2, { d: .5 });
      ft(tl, '#heist-aka b', { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(2.5)' }, 5.25);
    }),

    // The bridge: what the heist means for acquisition, said before the pitch names it.
    brought: () => scene('#s-brought', 6.6, tl => {
      on(tl, '#brought-p', 0); on(tl, '#brought-p .slam', 0);
      $$('#brought-p .in').forEach((line, i) => {
        const at = .1 + i * .6 + (i === 2 ? .3 : 0);   // a held beat before the turn
        ft(tl, line, { yPercent: 118 }, { yPercent: 0, duration: .5, ease: 'expo.out' }, at);
        shake(tl, at + .1, i === 2 ? 18 : 9);
      });
      kenburns(tl, '#brought-p .slam', { scale: 1 }, { scale: 1.05 }, 6.6);
      subIn(tl, $('#brought-sub'), 2.6, { s: .07 });
    }),

    pitch: () => scene('#s-pitch', 18.1, tl => {
      on(tl, '#pitch-a', 0);
      linesUp(tl, $('#pitch-a .slam'), .05, { s: .2 });
      shake(tl, .5, 12);
      kenburns(tl, '#pitch-a .slam', { scale: 1 }, { scale: 1.05 }, 2.3);

      off(tl, '#pitch-a', 2.3); on(tl, '#pitch-b', 2.3);
      on(tl, '#pitch-b .slam', 2.3);
      $$('#pitch-b .in').forEach((line, i) => {
        ft(tl, line, { yPercent: 118 }, { yPercent: 0, duration: .45, ease: 'expo.out' }, 2.3 + i * .45);
        shake(tl, 2.36 + i * .45, 14 + i * 6);
      });
      kenburns(tl, '#pitch-b .slam', { scale: 1 }, { scale: 1.06 }, 2.7, 2.3);

      off(tl, '#pitch-b', 5.0); on(tl, '#pitch-c', 5.0);
      fadeUp(tl, '#half-eyebrow', 5.05, { d: .4 });
      linesUp(tl, $('#half-h'), 5.1, { s: .13 });
      shake(tl, 5.5, 8);
      fadeUp(tl, '#half-src', 5.6, { d: .4, y: 0 });
      // the stat rolls out of frame and the punchline takes its place
      const SW = 8.3;
      linesOut(tl, $('#half-h'), SW);
      tl.to('#half-eyebrow, #half-src', { autoAlpha: 0, duration: .3, ease: 'power2.in' }, SW);
      off(tl, '#half-h', SW + .5);
      linesUp(tl, $('#half-club .slam'), SW + .42, { s: .2, d: .55 });
      shake(tl, SW + .6, 10); shake(tl, SW + .8, 16);
      kenburns(tl, '#half-club .slam', { scale: 1 }, { scale: 1.06 }, 2.6, SW + .42);

      const D = 11.2;   // the triptych
      warm(tl, '#pitch-d', D);
      off(tl, '#pitch-c', D); on(tl, '#pitch-d', D);
      [['.t1', -3], ['.t2', 1.5], ['.t3', 3]].forEach(([s, r], i) => {
        ft(tl, '#pitch-d ' + s, { y: 1000, rotation: r * 5 }, { y: 0, rotation: r, duration: .8, ease: 'expo.out' }, D + .05 + i * .42);
        kenburns(tl, `#pitch-d ${s} img`, { scale: 1.12 }, { scale: 1 }, 3.4, D + .05 + i * .42);
      });
      subIn(tl, $('#trip-line'), D + 1.65);

      const E = D + 3.6;   // the closer
      off(tl, '#pitch-d', E); on(tl, '#pitch-e', E);
      on(tl, '#pitch-e .slam', E);
      $$('#pitch-e .in').forEach((line, i) => {
        ft(tl, line, { yPercent: 118 }, { yPercent: 0, duration: .5, ease: 'expo.out' }, E + .05 + i * .7);
        shake(tl, E + .15 + i * .7, 10);
      });
      kenburns(tl, '#pitch-e .slam', { scale: 1 }, { scale: 1.05 }, 3.3, E);
    }),

    club: () => scene('#s-club', 13.8, tl => {
      const tiles = $$('#mosaic .tile');
      [0, 4, 2, 3, 1, 5].forEach((k, i) => {
        ft(tl, tiles[k], { autoAlpha: 0 }, { autoAlpha: 1, duration: .35, ease: 'power1.out' }, .02 + i * .1);
        kenburns(tl, $('img', tiles[k]), { scale: 1.3 }, { scale: 1.02 }, 6, .02 + i * .1);
      });
      kenburns(tl, '#mosaic', { scale: 1 }, { scale: 1.05 }, 6.1);
      linesUp(tl, $('#club-h1'), .7, { s: .22 });
      shake(tl, 1.05, 10);
      linesOut(tl, $('#club-h1'), 3.05);
      off(tl, '#club-h1', 3.45);
      linesUp(tl, $('#club-h2'), 3.5, { s: .22 });
      shake(tl, 3.85, 10);
      // cut: overhead
      warm(tl, '#club-b', 6.1); warm(tl, '#club-c', 9.2);
      on(tl, '#mosaic, #club-shade', 0); off(tl, '#mosaic, #club-shade', 6.1);
      on(tl, '#club-b', 6.1); on(tl, '#club-shade2', 6.1); off(tl, '#club-h2', 6.1);
      kenburns(tl, '#club-b .bg', { scale: 1.3, rotation: 5 }, { scale: 1.12, rotation: 0 }, 3.1, 6.1);
      subIn(tl, $('#club-l1'), 6.4);
      subOut(tl, '#club-l1', 8.85);
      // cut: the table
      on(tl, '#club-c', 9.2); off(tl, '#club-b', 9.2);
      kenburns(tl, '#club-c .bg', { scale: 1.04, x: 30 }, { scale: 1.13, x: -20 }, 4.6, 9.2);
      subIn(tl, $('#club-l2'), 9.45);
      subOut(tl, '#club-l2', 11.05);
      subIn(tl, $('#club-l3'), 11.3, { s: .09 });
    }),

    title: () => scene('#s-title', TITLE.len, tl => {
      // Two full-frame cards, each line landing on its own beat.
      const card = (sel, at, len) => {
        on(tl, sel, at); on(tl, sel + ' .slam', at);
        $$(sel + ' .in').forEach((line, i) => {
          ft(tl, line, { yPercent: 118 }, { yPercent: 0, duration: .5, ease: 'expo.out' }, at + .15 + i * .55);
          shake(tl, at + .24 + i * .55, 10 + i * 5);
        });
        kenburns(tl, sel + ' .slam', { scale: 1 }, { scale: 1.06 }, len, at);
        off(tl, sel, at + len);
      };
      card('#title-a', 0, TITLE.b);
      card('#title-b', TITLE.b, TITLE.logo - TITLE.b);

      // The tree, and the name on its own.
      const L = TITLE.logo, Q = L + 3.5, up = { y: -262, scale: .74 };
      warm(tl, '#s-title', L, 1.5);
      kenburns(tl, '#title-bg', { scale: 1.24, y: 30 }, { scale: 1.03, y: 0 }, TITLE.len - L, L);
      wipeIn(tl, $('#title-mark'), L + .3, 1.5);
      if (RM) {
        tl.set('#title-lock', { y: 0, scale: 1, ...NR }, L);
        tl.set('#title-lock', { ...up, ...NR }, Q);
      } else {
        ft(tl, '#title-lock', { y: 0, scale: .94 }, { y: 0, scale: 1.02, duration: Q - L, ease: 'none' }, L, false);
        tl.to('#title-lock', { ...up, duration: .9, ease: 'power3.inOut' }, Q);
      }

      // The ask.
      ft(tl, '#cta', { y: 560 }, { y: 0, duration: .9, ease: 'expo.out' }, Q + .2);
      on(tl, '#cta .slam', Q + .2);
      ft(tl, '#cta .in', { yPercent: 118 }, { yPercent: 0, duration: .6, ease: 'expo.out', stagger: .12 }, Q + .5);
      ft(tl, '#cta .qr', { scale: 0, rotation: -12 }, { scale: 1, rotation: 0, duration: .6, ease: 'back.out(1.8)' }, Q + .75);
      fadeUp(tl, '#cta .cta-url, #cta .cta-foot', Q + 1.0, { d: .5, s: .15, y: 14 });
    }),

    stinger: () => scene('#s-stinger', 4.2, tl => {
      subIn(tl, $('#stinger-l'), .4, { s: .06 });
      fadeUp(tl, '#stinger-s', 1.7, { d: .5, y: 0 });
      tl.to('#stinger-l, #stinger-s', { autoAlpha: 0, duration: .5, ease: 'power2.in' }, 3.5);
    })
  };

  /* ── master ────────────────────────────────────────────── */

  let master, marks = [];
  const warmers = {};

  function build() {
    master = gsap.timeline({ repeat: -1, paused: true });

    const order = [
      ['rating', scenes.rating], ['open', scenes.open], ['problem', scenes.problem], ['turn', scenes.turn],
      ['events', () => scenes.vignette('#s-events')], ['forum', () => scenes.vignette('#s-forum')],
      ['moments', () => scenes.vignette('#s-moments')], ['rewards', () => scenes.vignette('#s-rewards')],
      ['heist', scenes.heist], ['brought', scenes.brought], ['pitch', scenes.pitch], ['club', scenes.club], ['title', scenes.title], ['stinger', scenes.stinger]
    ];
    let t = 0;
    const at = {};
    order.forEach(([name, make]) => {
      at[name] = t;
      let tl;
      // A scene that fails to build is left out; the rest of the trailer still plays.
      try { tl = make(); } catch (err) { console.error('scene "' + name + '" skipped:', err); return; }
      master.add(tl, t);
      marks.push({ name, t });
      t += tl.duration();
    });
    // Each scene's images are decoded just before its cut.
    marks.forEach(m => {
      const imgs = imgsIn('#s-' + m.name);
      warmers[m.name] = imgs;
      if (imgs.length) master.call(warmNow, [imgs], Math.max(0, m.t - 1.5));
    });
    // Progress line: a transform on its own layer, so it costs no painting.
    master.fromTo('#progress i', { scaleX: 0 }, { scaleX: 1, duration: t, ease: 'none', ...NR }, 0);

    const fade = $('#fade'), flies = $('#flies'), bars = $$('.bar');
    const wipeBars = $$('#wipe i');
    const WX = 3060;   // off-stage on either side, in stage px
    gsap.set(wipeBars, { x: -WX, skewX: -12, scale: 10 });
    gsap.set(bars[0], { yPercent: -100 });
    gsap.set(bars[1], { yPercent: 100 });

    // Dip the whole frame through a colour around a cut at time `cut`.
    const dip = (cut, out, inn, color = '#000') => {
      master.set(fade, { backgroundColor: color, ...NR }, cut - out);
      master.fromTo(fade, { autoAlpha: 0 }, { autoAlpha: 1, duration: out, ease: 'power1.in', ...NR }, cut - out);
      master.to(fade, { autoAlpha: 0, duration: inn, ease: 'power1.out' }, cut);
    };
    // Three skewed colour bars sweep across; the cut hides under the first one.
    const wipe = (cut, c1, c2, c3) => {
      if (RM) return dip(cut, .2, .3);
      [[2, c1], [1, c2], [0, c3]].forEach(([k, c], i) => {
        master.set(wipeBars[k], { backgroundColor: c, ...NR }, cut - .46);
        master.fromTo(wipeBars[k], { x: -WX }, { x: WX, duration: .9, ease: 'power3.inOut', ...NR }, cut - .45 + i * .09);
      });
    };
    const fliesTo = (time, v) => master.to(flies, { autoAlpha: v, duration: .5 }, time);

    const C = { forest: '#072921', pink: '#f88086', butter: '#fdf3ae', red: '#db3d20', sky: '#b5d5fe', lilac: '#ccb1fa', lime: '#c1d664' };

    master.to(fade, { autoAlpha: 0, duration: .6, ease: 'power1.out' }, 0);        // loop start: up from black
    dip(at.open, .3, 1.4);
    master.to(bars, { yPercent: 0, duration: 1, ease: 'power2.out' }, at.open + .1);
    fliesTo(at.open + .6, 1);
    fliesTo(at.problem - .01, 0);
    dip(at.turn, .18, .5);
    fliesTo(at.turn + .2, 1);
    wipe(at.events, C.lilac, C.butter, C.forest);
    fliesTo(at.events - .3, 0);
    wipe(at.forum, C.lime, C.pink, C.forest);
    wipe(at.moments, C.pink, C.butter, C.forest);
    wipe(at.rewards, C.sky, C.lilac, C.forest);
    dip(at.heist, .2, .25);
    shake(master, at.pitch + .02, 14);
    dip(at.title, .35, .3);
    dip(at.title + TITLE.logo, .14, 1.2, C.butter);
    fliesTo(at.club + 6.1, 1);
    fliesTo(at.title - .35, 0);
    fliesTo(at.title + TITLE.logo + .3, 1);
    dip(at.stinger, .7, .01);
    fliesTo(at.stinger - .7, 0);
  }

  /* ── controls ──────────────────────────────────────────── */

  const toast = $('#toast');
  function flash(txt) {
    toast.textContent = txt;
    gsap.fromTo(toast, { opacity: 1, scale: .85 }, { opacity: 0, scale: 1.15, duration: .7, ease: 'power2.out', overwrite: true });
  }
  function current() {
    const now = master.time();
    let i = 0;
    marks.forEach((m, k) => { if (now >= m.t - .001) i = k; });
    return i;
  }
  function jump(dir) {
    const i = current(), now = master.time();
    let k = dir > 0 ? (i + 1) % marks.length : (now - marks[i].t > 1.5 ? i : (i - 1 + marks.length) % marks.length);
    warmNow(warmers[marks[k].name] || []);
    master.seek(marks[k].t + .001, false);
    flash(dir > 0 ? '»' : '«');
  }
  function toggle() {
    if (master.paused()) { master.play(); flash('▶'); } else { master.pause(); flash('❚❚'); }
  }

  function bindControls() {
    $('#viewport').addEventListener('pointerup', e => {
      const x = e.clientX / window.innerWidth;
      if (x < .22) jump(-1); else if (x > .78) jump(1); else toggle();
      wake();
    });
    window.addEventListener('keydown', e => {
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); }
      else if (e.key === 'ArrowRight') jump(1);
      else if (e.key === 'ArrowLeft') jump(-1);
      else if (e.key === 'f' && document.documentElement.requestFullscreen) {
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
      }
    });
    ['gesturestart', 'contextmenu', 'dragstart', 'selectstart'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
    document.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  }

  /* ── kiosk: keep the screen awake, pause when hidden ───── */

  let lock = null;
  async function wake() {
    if (!('wakeLock' in navigator) || lock || document.visibilityState !== 'visible') return;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } catch (_) { lock = null; }
  }
  let wasPlaying = true;
  document.addEventListener('visibilitychange', () => {
    if (!master) return;
    if (document.hidden) { wasPlaying = !master.paused(); master.pause(); }
    else { if (wasPlaying) master.play(); wake(); }
  });

  /* ── boot ──────────────────────────────────────────────── */

  function preload() {
    const fonts = document.fonts
      ? Promise.all([
          document.fonts.load('400 100px "Anton"'), document.fonts.load('400 40px "Marcellus"'),
          document.fonts.load('500 20px "Red Hat Display"'), document.fonts.load('900 20px "Red Hat Display"')
        ]).then(() => document.fonts.ready)
      : Promise.resolve();
    const urls = $$('#stage img').map(i => i.currentSrc || i.src).concat(['assets/brand/grain.png']);
    const images = Promise.all([...new Set(urls)].map(src => new Promise(res => {
      const im = new Image();
      im.onload = im.onerror = res;   // fetch only: each shot is decoded just before it is shown
      im.src = src;
    })));
    const timeout = new Promise(res => setTimeout(res, 15000));
    return Promise.race([Promise.all([fonts, images]).then(() => true), timeout]);
  }

  function start(complete) {
    fitStage();
    fitText();
    fitAds();
    wrapLines();
    makeFlies();
    build();
    bindControls();

    let t0 = 0;
    const sc = params.get('scene');
    if (sc !== null) {
      const m = marks.find(m => m.name === sc) || marks[+sc];
      if (m) t0 = m.t;
    }
    if (params.get('t') !== null) t0 = +params.get('t') || 0;

    stage.classList.add('ready');
    loader.classList.add('done');
    setTimeout(() => loader.remove(), 700);
    master.time(t0);
    if (params.get('paused') !== '1') master.play();
    wake();
    window.__trailer = { master, marks, duration: master.duration() };
    // Started on the timeout with fonts still on their way: measure the headlines again once they land.
    if (!complete && document.fonts) document.fonts.ready.then(fitText);
    offline();
  }

  // If the page cannot start (say, a stale script against a newer page), reload once instead of
  // sitting on the loader.
  function failed(err) {
    console.error('trailer failed to start:', err);
    let again = false;
    try { again = !sessionStorage.getItem('trailer-retry'); sessionStorage.setItem('trailer-retry', '1'); } catch (_) {}
    if (again) location.reload();
  }

  // Keep a copy of everything this page loaded, so a reload with no network still plays.
  function offline() {
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
    navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(reg => {
      const urls = [location.href.split(/[?#]/)[0]].concat(performance.getEntriesByType('resource').map(e => e.name));
      reg.active.postMessage({ keep: [...new Set(urls)].filter(u => u.startsWith(location.origin)) });
    }).catch(() => {});
  }

  window.addEventListener('resize', fitStage);
  window.addEventListener('orientationchange', fitStage);
  window.addEventListener('pageshow', fitStage);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fitStage);

  preload().then(start).then(() => { try { sessionStorage.removeItem('trailer-retry'); } catch (_) {} }, failed);
})();
