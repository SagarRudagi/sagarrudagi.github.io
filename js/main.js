// Focus trap utility for modals
function createFocusTrap(element) {
  const focusableEls = element.querySelectorAll('button, [href], input, [tabindex]');
  const firstEl = focusableEls[0];
  const lastEl = focusableEls[focusableEls.length - 1];
  return { firstEl, lastEl };
}

function focusTrap(e, { firstEl, lastEl }) {
  if (e.key !== 'Tab') return;
  if (e.shiftKey) {
    if (document.activeElement === firstEl) {
      lastEl.focus();
      e.preventDefault();
    }
  } else {
    if (document.activeElement === lastEl) {
      firstEl.focus();
      e.preventDefault();
    }
  }
}

let currentModal = null;
let trapHandler = null;

// smooth scroll for nav
document.querySelectorAll('.site-nav a[href^="#"],.bottom-nav a[href^="#"]').forEach(function(a){
  a.addEventListener('click', function(e){
    e.preventDefault();
    var t = document.querySelector(this.getAttribute('href'));
    if(t) t.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth', block:'start'});
  })
});

// Fade-in-up on scroll
(function() {
  const observerOptions = {
    threshold: 0.1,
    rootMargin: '0px 0px -50px 0px'
  };

  const observer = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        observer.unobserve(entry.target);
      }
    });
  }, observerOptions);

  const animatedElements = document.querySelectorAll('.card, .timeline-item, .skill, .hero-inner, .hero-visual');
  animatedElements.forEach(function(el) {
    el.classList.add('fade-in-up');
    observer.observe(el);
  });
})();


// keyboard close modal
document.addEventListener('keydown', function(e){
  if(e.key === 'Escape' && currentModal){
    closeModal(currentModal);
  }
});

function closeModal(modal) {
  if(!modal) return;
  if(typeof seState !== 'undefined' && seState && seState.root === modal){ seCloseSheet(seState); return; }
  modal.classList.remove('active');
  document.body.style.overflow='';
  currentModal = null;
  if(trapHandler) document.removeEventListener('keydown', trapHandler);
}

// delegated modal click handler
document.addEventListener('click', function(e){
  var closeBtn = e.target.closest('.close-btn');
  if(closeBtn) {
    var modal = closeBtn.closest('.modal');
    if(modal) closeModal(modal);
    return;
  }
  
  // close if click on modal backdrop (not content)
  if(e.target.classList && e.target.classList.contains('modal')) {
    closeModal(e.target);
  }
});

function addTapIndicators(selectors){
  selectors.forEach(function(sel){
    document.querySelectorAll(sel).forEach(function(card){
      if(card.querySelector('.tap-indicator')) return;
      var indicator = document.createElement('span');
      indicator.className = 'tap-indicator';
      indicator.setAttribute('aria-hidden','true');
      card.appendChild(indicator);
    });
  });
}

addTapIndicators(['.card.project','.experience-card','#certificates .card']);

// Origin-aware modals: grow clearly from the card that opened them.
// The origin is the source card's centre, expressed in the modal's own
// coordinates and clamped so the animation can never throw it offscreen.
// Rects are in zoomed viewport pixels, so divide by the zoom factor
// (rect width over layout width) to get local CSS pixels.
function setModalOrigin(content, source) {
  if(!content) return;
  if(!source) { content.style.transformOrigin = ''; return; }
  // Measure the modal untransformed, then restore its closed state
  // before the caller adds .active, so the transition starts cleanly.
  content.style.transition = 'none';
  content.style.transform = 'none';
  var rect = content.getBoundingClientRect();
  var src = source.getBoundingClientRect();
  var w = content.offsetWidth, h = content.offsetHeight;
  if(w && h && rect.width) {
    var zoom = rect.width / w;
    var x = (src.left + src.width / 2 - rect.left) / zoom;
    var y = (src.top + src.height / 2 - rect.top) / zoom;
    x = Math.max(-w / 2, Math.min(w * 1.5, x));
    y = Math.max(-h / 2, Math.min(h * 1.5, y));
    content.style.transformOrigin = x + 'px ' + y + 'px';
  }
  content.style.transform = '';
  void content.offsetWidth;
  content.style.transition = '';
}

// Proof-first structured sheet helpers, shared by project and experience modals.
// Sections are conditional: rich where the data is rich, short where it is thin,
// and never an empty heading.
function sheetEl(tag, cls, text) {
  var n = document.createElement(tag);
  if(cls) n.className = cls;
  if(text != null) n.textContent = text;
  return n;
}
function sheetText(card, sel) {
  var n = card.querySelector(sel);
  return n ? n.textContent.trim().replace(/\s+/g, ' ') : '';
}
function sheetItems(description) {
  var ul = document.createElement('ul');
  ul.innerHTML = description || '';
  return Array.prototype.map.call(ul.querySelectorAll('li'), function(li){ return li.innerHTML; });
}
function sheetSection(body, label) {
  var s = sheetEl('section', 'sheet-section');
  if(label) s.appendChild(sheetEl('h3', 'sheet-label', label));
  body.appendChild(s);
  return s;
}
function sheetBullets(items) {
  var ul = sheetEl('ul', 'sheet-bullets');
  items.forEach(function(html){ var li = document.createElement('li'); li.innerHTML = html; ul.appendChild(li); });
  return ul;
}
// Highlights are "value|label;value|label". Without curated highlights, a
// card metric line still becomes proof cells, so real numbers are not lost.
function sheetProof(body, highlights, metricLine) {
  var cells = [];
  if(highlights) {
    cells = highlights.split(';').map(function(c){
      var p = c.split('|'); return { value: (p[0]||'').trim(), label: (p[1]||'').trim() };
    }).filter(function(c){ return c.value; });
  } else if(metricLine) {
    cells = metricLine.split('·').map(function(c){ return { value: c.trim(), label: '' }; })
      .filter(function(c){ return c.value; });
  }
  if(!cells.length) return;
  var strip = sheetEl('div', 'sheet-proof');
  cells.forEach(function(c){
    var cell = sheetEl('div', 'sheet-proof-cell');
    cell.appendChild(sheetEl('span', 'sheet-proof-value', c.value));
    if(c.label) cell.appendChild(sheetEl('span', 'sheet-proof-label', c.label));
    strip.appendChild(cell);
  });
  body.appendChild(strip);
}
function sheetStack(body, label, tech) {
  var items = (tech || '').split(/[·,]/).map(function(t){ return t.trim(); }).filter(Boolean);
  if(!items.length) return;
  var s = sheetSection(body, label);
  var row = sheetEl('div', 'sheet-chips');
  items.forEach(function(t){ row.appendChild(sheetEl('span', 'sheet-chip', t)); });
  s.appendChild(row);
}
function sheetOpen(modal, contentSel, card, closeSel) {
  var body = modal.querySelector('.sheet-body');
  if(body) body.scrollTop = 0;
  setModalOrigin(modal.querySelector(contentSel), card);
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  currentModal = modal;
  var closeBtn = modal.querySelector(closeSel);
  if(closeBtn) setTimeout(function(){ closeBtn.focus(); }, 150);
}

/* ===== Shared-element expansion, Apple TV style =====
   Homepage Selected Work, certificates and experience only; the
   archive never reaches this code. One anchor travels as a fixed
   clone, so it is the only thing that moves and no text reflows
   mid-flight. The page dims and the panel materialises around the
   anchor, then the rest of the sheet fades in quick during the last
   third. Closing reverses the order: content leaves first, then
   the anchor shrinks back into its card. */
var seState = null;
var SE_EASE = 'cubic-bezier(.4,.1,.2,1)';
function seReduced(){ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
// Rects are in zoomed viewport pixels (html zoom is .9) while fixed
// positioning and transforms take layout pixels, so measure the
// factor instead of assuming it.
function seZoom(){
  var d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:1px;visibility:hidden;pointer-events:none';
  document.body.appendChild(d);
  var w = d.getBoundingClientRect().width;
  d.remove();
  return w ? w / 100 : 1;
}
function seOpener(card){
  var a = document.activeElement;
  return (a && card.contains(a) && (a.tagName === 'BUTTON' || a.tagName === 'A')) ? a : null;
}
function seTransform(src, tgt, zoom){
  var s = tgt.width / src.width;
  var dx = (tgt.left - src.left) / zoom;
  var dy = ((tgt.top + tgt.height / 2) - (src.top + src.height * s / 2)) / zoom;
  return 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')';
}
function seMakeClone(st){
  var clone = st.src.cloneNode(true);
  clone.removeAttribute('id');
  clone.setAttribute('aria-hidden', 'true');
  clone.classList.add('se-clone');
  // The clone lives on body, so anything it inherited from the card
  // (the green of a proof number, say) has to come with it.
  var cs = getComputedStyle(st.src);
  ['color','fontFamily','fontSize','fontWeight','lineHeight','letterSpacing'].forEach(function(k){
    clone.style[k] = cs[k];
  });
  var r = st.srcRect, z = st.zoom;
  clone.style.position = 'fixed';
  clone.style.left = (r.left / z) + 'px';
  clone.style.top = (r.top / z) + 'px';
  clone.style.width = (r.width / z) + 'px';
  clone.style.height = (r.height / z) + 'px';
  clone.style.maxWidth = 'none';
  clone.style.minWidth = '0';
  clone.style.zIndex = '200';
  clone.style.transformOrigin = '0 0';
  clone.style.visibility = 'visible';
  clone.style.display = 'block';
  document.body.appendChild(clone);
  return clone;
}
function seAnim(st, el, frames, opts){
  if(!el) return;
  opts.fill = 'both';
  st.anims.push(el.animate(frames, opts));
}
function seClearAnims(st){
  st.anims.forEach(function(a){ try{ a.cancel(); }catch(e){} });
  st.anims = [];
  if(st.timer){ clearTimeout(st.timer); st.timer = null; }
}
function seAnimateOpen(st){
  st.phase = 'opening';
  st.src.style.visibility = 'hidden';
  st.target.style.opacity = '0';
  st.clone = seMakeClone(st);
  // The card lifts a touch and settles while the anchor leaves it.
  seAnim(st, st.card, [{}, {transform: 'translateY(-4px) scale(1.007)', offset: .3},
    {transform: 'translateY(0) scale(1)'}], {duration: 300, easing: 'ease-out'});
  seAnim(st, st.root, [{backgroundColor: 'rgba(0,0,0,0)'}, {backgroundColor: st.backdrop}],
    {duration: 340, easing: 'ease-out'});
  st.panelLayers.forEach(function(l){
    var from = {backgroundColor: 'rgba(23,23,23,0)'}, to = {backgroundColor: l.bg};
    if(l.border){ from.borderColor = 'rgba(255,255,255,0)'; to.borderColor = l.border; }
    if(l.shadow){ from.boxShadow = '0 20px 60px rgba(0,0,0,0)'; to.boxShadow = l.shadow; }
    seAnim(st, l.el, [from, to], {delay: 185, duration: 175, easing: 'ease-out'});
  });
  if(st.bandBg) seAnim(st, st.bandBg, [{opacity: 0}, {opacity: 1}],
    {delay: 225, duration: 160, easing: 'ease-out'});
  // Everything that did not travel fades in quick as the anchor
  // lands, staggered across about 75ms in the last third.
  var n = st.groups.length;
  st.groups.forEach(function(g, i){
    var from = {opacity: 0}, to = {opacity: 1};
    if(g.rise){ from.transform = 'translateY(7px)'; to.transform = 'translateY(0)'; }
    seAnim(st, g.el, [from, to], {delay: 275 + (n > 1 ? i / (n - 1) * 75 : 0),
      duration: 150, easing: 'ease-out'});
  });
  // The clone crosses into the real header element over the last
  // stretch, which also covers any rewrapping between card and sheet.
  seAnim(st, st.target, [{opacity: 0}, {opacity: 1}], {delay: 382, duration: 78, easing: 'ease-out'});
  seAnim(st, st.clone, [{opacity: 1}, {opacity: 0}], {delay: 382, duration: 78, easing: 'ease-out'});
  seAnim(st, st.clone, [{transform: 'translate(0,0) scale(1)'},
    {transform: seTransform(st.srcRect, st.tgtRect, st.zoom)}],
    {delay: 35, duration: 415, easing: SE_EASE});
  // A scaled thumbnail would carry a six-times-too-round corner,
  // so the radius shrinks as the image grows.
  if(st.clone.tagName === 'IMG')
    seAnim(st, st.clone, [{borderRadius: '6px'},
      {borderRadius: (8 / (st.tgtRect.width / st.srcRect.width)) + 'px'}],
      {delay: 35, duration: 415, easing: SE_EASE});
  st.timer = setTimeout(function(){
    if(seState !== st || st.phase !== 'opening') return;
    seClearAnims(st);
    if(st.clone){ st.clone.remove(); st.clone = null; }
    st.target.style.opacity = '';
    st.phase = 'open';
  }, 515);
}
function seAnimateClose(st, done){
  if(st.phase === 'closing') return;
  var cloneRect = st.clone ? st.clone.getBoundingClientRect() : null;
  var cloneOpacity = st.clone ? getComputedStyle(st.clone).opacity : '0';
  var cloneRadius = st.clone ? getComputedStyle(st.clone).borderRadius : null;
  // Freeze whatever is on screen before cancelling, so Escape
  // mid-opening reverses from the current frame instead of snapping
  // the sheet fully in and then fading it.
  function freeze(el, props){
    if(!el) return {};
    var c = getComputedStyle(el), out = {};
    props.forEach(function(p){ out[p] = c[p]; el.style[p] = c[p]; });
    return out;
  }
  var rootNow = freeze(st.root, ['backgroundColor']);
  var panelNow = st.panelLayers.map(function(l){
    var props = ['backgroundColor']; if(l.border) props.push('borderColor'); if(l.shadow) props.push('boxShadow'); return freeze(l.el, props);
  });
  var bandNow = st.bandBg ? freeze(st.bandBg, ['opacity']) : null;
  var groupNow = st.groups.map(function(g){ return freeze(g.el, ['opacity', 'transform']); });
  var targetNow = freeze(st.target, ['opacity']);
  seClearAnims(st);
  st.phase = 'closing';
  if(!st.clone){
    // Settled sheet: rebuild the clone at the header, remeasured so
    // a resize since opening cannot send it to a stale card.
    st.zoom = seZoom();
    st.srcRect = st.src.getBoundingClientRect();
    st.tgtRect = st.target.getBoundingClientRect();
    st.clone = seMakeClone(st);
    st.clone.style.transform = seTransform(st.srcRect, st.tgtRect, st.zoom);
    st.clone.style.opacity = '0';
    cloneOpacity = '0';
  } else if(cloneRect && cloneRect.width) {
    var s = cloneRect.width / st.srcRect.width;
    st.clone.style.transform = 'translate(' + ((cloneRect.left - st.srcRect.left) / st.zoom) +
      'px,' + ((cloneRect.top - st.srcRect.top) / st.zoom) + 'px) scale(' + s + ')';
    st.clone.style.opacity = cloneOpacity;
  }
  var startTransform = st.clone.style.transform;
  // Content leaves first, in reverse order, then the panel goes.
  var n = st.groups.length;
  st.groups.forEach(function(g, i){
    seAnim(st, g.el, [{opacity: groupNow[i].opacity}, {opacity: 0}],
      {delay: n > 1 ? (n - 1 - i) / (n - 1) * 45 : 0, duration: 115, easing: 'ease-out'});
  });
  if(st.bandBg) seAnim(st, st.bandBg, [{opacity: bandNow.opacity}, {opacity: 0}],
    {delay: 50, duration: 130, easing: 'ease-out'});
  st.panelLayers.forEach(function(l, i){
    var to = {backgroundColor: 'rgba(23,23,23,0)'};
    if(l.border) to.borderColor = 'rgba(255,255,255,0)';
    if(l.shadow) to.boxShadow = '0 20px 60px rgba(0,0,0,0)';
    seAnim(st, l.el, [panelNow[i], to], {delay: 70, duration: 150, easing: 'ease-out'});
  });
  // The panel box itself leaves early and as one piece. Fading only
  // its background left an empty black box (borders, band line,
  // shadow) hanging on screen while the anchor flew home, which
  // then vanished abruptly on landing. Content opacity takes every
  // trace of the box with it well before mid-flight; the clone lives
  // on body, so it is unaffected.
  if(st.content) seAnim(st, st.content,
    [{opacity: 1, transform: 'scale(1)'}, {opacity: 0, transform: 'scale(.985)'}],
    {delay: 25, duration: 135, easing: 'ease-out'});
  seAnim(st, st.target, [{opacity: targetNow.opacity}, {opacity: 0}],
    {duration: 95, easing: 'ease-out'});
  seAnim(st, st.clone, [{opacity: cloneOpacity}, {opacity: 1}],
    {duration: 95, easing: 'ease-out'});
  seAnim(st, st.clone, [{transform: startTransform}, {transform: 'translate(0,0) scale(1)'}],
    {delay: 115, duration: 325, easing: 'cubic-bezier(.4,.1,.25,1)'});
  if(st.clone.tagName === 'IMG')
    seAnim(st, st.clone, [{borderRadius: cloneRadius || (8 / (st.tgtRect.width / st.srcRect.width)) + 'px'},
      {borderRadius: '6px'}],
      {delay: 115, duration: 325, easing: 'cubic-bezier(.4,.1,.25,1)'});
  seAnim(st, st.root, [{backgroundColor: rootNow.backgroundColor}, {backgroundColor: 'rgba(0,0,0,0)'}],
    {delay: 40, duration: 300, easing: 'ease-out'});
  st.timer = setTimeout(function(){
    if(seState !== st) return;
    seClearAnims(st);
    if(st.clone){ st.clone.remove(); st.clone = null; }
    st.src.style.visibility = '';
    st.target.style.opacity = '';
    st.root.style.backgroundColor = '';
    if(st.content){ st.content.style.opacity = ''; st.content.style.transform = ''; }
    if(st.bandBg) st.bandBg.style.opacity = '';
    st.groups.forEach(function(g){ g.el.style.opacity = ''; g.el.style.transform = ''; });
    st.panelLayers.forEach(function(l){
      l.el.style.backgroundColor = ''; l.el.style.borderColor = ''; l.el.style.boxShadow = '';
    });
    seState = null;
    done();
    if(st.opener && document.contains(st.opener)) st.opener.focus({preventScroll: true});
  }, 460);
}
function seBand(){
  var band = sheetEl('div', 'se-band');
  var bg = sheetEl('div', 'se-band-bg');
  bg.setAttribute('aria-hidden', 'true');
  var inner = sheetEl('div', 'se-band-inner');
  band.appendChild(bg); band.appendChild(inner);
  return {band: band, bg: bg, inner: inner, extras: [], skipProof: false};
}
function seProjectBand(card){
  var kind = card.getAttribute('data-anchor');
  var b = seBand();
  if(kind === 'diagram' || kind === 'flow'){
    var label = sheetEl('p', 'se-band-label', 'Architecture');
    b.inner.appendChild(label); b.extras.push(label);
    var svg = card.querySelector('svg.arch-diagram');
    if(kind === 'diagram' && svg && getComputedStyle(svg).display !== 'none'){
      b.src = svg;
      b.target = svg.cloneNode(true);
      b.target.removeAttribute('id');
    } else {
      // Phones show the text flow on the Movie card, so the flow is
      // what travels and what heads the sheet there. Same words,
      // larger, no diagram swapped in under the viewer.
      b.src = card.querySelector(kind === 'flow' ? '.card-flow' : '.arch-flow');
      if(!b.src) return null;
      b.target = sheetEl('p', 'se-flow', card.getAttribute('data-flow') || b.src.textContent.trim());
    }
    b.inner.appendChild(b.target);
    return b;
  }
  return null;
}
function seExperienceBand(card){
  var src = card.querySelector('.exp-anchor');
  if(!src) return null;
  var b = seBand();
  b.src = src;
  b.target = sheetEl('div', 'se-exp-anchor');
  b.target.appendChild(sheetEl('p', 'se-exp-company', card.getAttribute('data-company')));
  var proof = sheetText(card, '.exp-anchor .metric-line');
  if(proof) b.target.appendChild(sheetEl('p', 'se-exp-proof', proof));
  b.inner.appendChild(b.target);
  b.skipProof = true; // company and proof travel together into the header
  return b;
}
function seTryOpenSheet(modal, contentSel, card, closeSel, b){
  if(!b || seReduced() || !b.src || !b.target) return false;
  var content = modal.querySelector(contentSel);
  var body = modal.querySelector('.sheet-body');
  if(body) body.scrollTop = 0;
  modal.classList.add('se-mode', 'active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  var srcRect = b.src.getBoundingClientRect();
  var tgtRect = b.target.getBoundingClientRect();
  if(!srcRect.width || !tgtRect.width){
    modal.classList.remove('se-mode', 'active');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    return false;
  }
  currentModal = modal;
  var groups = b.extras.map(function(el){ return {el: el, rise: false}; });
  groups.push({el: modal.querySelector('.sheet-head'), rise: false});
  modal.querySelectorAll('.sheet-body .sheet-proof, .sheet-body .sheet-section')
    .forEach(function(el){ groups.push({el: el, rise: true}); });
  groups.push({el: modal.querySelector('.sheet-foot'), rise: true});
  seState = {root: modal, content: content, card: card, src: b.src, target: b.target,
    bandBg: b.bg, groups: groups.filter(function(g){ return g.el; }),
    panelLayers: [{el: content, bg: 'rgb(23,23,23)', border: 'rgba(255,255,255,.1)',
      shadow: '0 20px 60px rgba(0,0,0,.5)'}],
    backdrop: 'rgba(0,0,0,.78)', srcRect: srcRect, tgtRect: tgtRect, zoom: seZoom(),
    anims: [], clone: null, timer: null, opener: seOpener(card), phase: 'new'};
  var st = seState;
  seAnimateOpen(st);
  var closeBtn = modal.querySelector(closeSel);
  // A mouse click refocuses the button it landed on after the
  // handler runs, so claim focus again once that has settled.
  if(closeBtn){
    closeBtn.focus({preventScroll: true});
    setTimeout(function(){
      if(seState === st && st.phase !== 'closing') closeBtn.focus({preventScroll: true});
    }, 80);
  }
  return true;
}
function seCloseSheet(st){
  seAnimateClose(st, function(){
    var modal = st.root;
    // By now the shared-element close has already faded the sheet
    // out and landed the anchor back in its card. Removing .se-mode
    // restores the plain modal transitions (root opacity and
    // visibility, content scale to .85), so without this guard the
    // browser replays them from the fully open state: the whole
    // modal pops back at full size and shrinks a second time. Hold
    // transitions off while the classes come off, commit that final
    // state with a reflow, then hand the transitions back for the
    // archive and reduced-motion paths.
    modal.style.transition = 'none';
    if(st.content) st.content.style.transition = 'none';
    modal.classList.remove('active', 'se-mode');
    modal.setAttribute('aria-hidden', 'true');
    var band = modal.querySelector('.se-band');
    if(band) band.remove();
    if(st.content) st.content.classList.remove('se-sheet');
    void modal.offsetWidth;
    modal.style.transition = '';
    if(st.content) st.content.style.transition = '';
    document.body.style.overflow = '';
    if(currentModal === modal) currentModal = null;
  });
}

// Project card click handlers
function openProjectModal(projectCard) {
  if(seState) return;
  const modal = document.getElementById('projectModal');
  // Shared element is homepage Selected Work only. Archive cards
  // have no .selected-grid ancestor, so they keep the sheet as it was.
  var oldBand = modal.querySelector('.se-band'); if(oldBand) oldBand.remove();
  var pContent = modal.querySelector('.project-modal-content');
  var se = projectCard.closest('.selected-grid') ? seProjectBand(projectCard) : null;
  pContent.classList.toggle('se-sheet', !!se);
  if(se) pContent.insertBefore(se.band, pContent.firstChild);
  const links = JSON.parse(projectCard.getAttribute('data-links') || '[]');
  const items = sheetItems(projectCard.getAttribute('data-description'));
  const eyebrow = sheetText(projectCard, '.card-eyebrow');
  const status = sheetText(projectCard, '.status-label');

  document.getElementById('projectModalTitle').textContent = projectCard.getAttribute('data-title');
  document.getElementById('projectModalEyebrow').textContent =
    [eyebrow, status].filter(Boolean).join('  ·  ');
  document.getElementById('projectModalOutcome').textContent = sheetText(projectCard, '.outcome');

  const body = document.getElementById('projectModalBody');
  body.innerHTML = '';
  if(!(se && se.skipProof)) sheetProof(body, projectCard.getAttribute('data-highlights'), sheetText(projectCard, '.metric-line'));

  if(items.length > 1) {
    sheetSection(body, 'How it works').appendChild(sheetBullets(items));
  } else if(items.length === 1) {
    var p = sheetEl('p', 'sheet-overview');
    p.innerHTML = items[0];
    sheetSection(body, 'Overview').appendChild(p);
  }

  const decision = projectCard.getAttribute('data-decision');
  if(decision) {
    sheetSection(body, 'Key decision').appendChild(sheetEl('p', 'sheet-decision', decision));
  }

  const limitations = projectCard.getAttribute('data-limitations');
  if(limitations) {
    sheetSection(body, 'Limitations').appendChild(sheetEl('p', 'sheet-overview', limitations));
  }

  const svg = projectCard.querySelector('svg.arch-diagram');
  const flow = projectCard.getAttribute('data-flow');
  if(se) {
    // The diagram or flow is the header now; no second copy below.
  } else if(svg) {
    var clone = svg.cloneNode(true);
    clone.removeAttribute('id');
    sheetSection(body, 'Architecture').appendChild(clone);
  } else if(flow) {
    sheetSection(body, 'Architecture').appendChild(sheetEl('p', 'sheet-flow', flow));
  }

  sheetStack(body, 'Stack', projectCard.getAttribute('data-tech'));

  const foot = document.getElementById('modalLinks');
  foot.innerHTML = '';
  if(links.length) {
    links.forEach(function(link){
      const a = sheetEl('a', 'sheet-btn');
      a.href = link.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', 'View code for ' + projectCard.getAttribute('data-title') + ' on GitHub');
      a.innerHTML = '<svg class="sheet-gh" viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.09-.01 1.97-.01 2.24 0 .22.15.46.55.38A8.013 8.013 0 0016 8c0-3.58-3.58-8-8-8z"/></svg><span>View code</span><span class="link-arrow link-arrow-diag" aria-hidden="true">↗</span>';
      foot.appendChild(a);
    });
  } else {
    foot.appendChild(sheetEl('span', 'sheet-private', sheetText(projectCard, '.private-label') || 'Private project'));
  }

  if(!seTryOpenSheet(modal, '.project-modal-content', projectCard, '.project-modal-close', se))
    sheetOpen(modal, '.project-modal-content', projectCard, '.project-modal-close');
}

function closeProjectModal() {
  const modal = document.getElementById('projectModal');
  if(seState && seState.root === modal){ seCloseSheet(seState); return; }
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  currentModal = null;
}

// Clicking anywhere on a project card opens its details.
// Links and buttons inside the card keep their own behavior.
document.querySelectorAll('.card.project').forEach(card => {
  card.addEventListener('click', function(e) {
    if(e.target.closest('a,button')) return;
    openProjectModal(card);
  });
  const detailsBtn = card.querySelector('.details-btn');
  if(detailsBtn) detailsBtn.addEventListener('click', function() {
    openProjectModal(card);
  });
});

// Close project modal on backdrop click
const projectModal = document.getElementById('projectModal');
if(projectModal) {
  projectModal.addEventListener('click', function(e) {
    if(e.target === this) closeProjectModal();
  });
  // Close on ESC key
  document.addEventListener('keydown', function(e) {
    if(e.key === 'Escape' && projectModal.classList.contains('active')) {
      closeProjectModal();
    }
  });
}

// ===== EXPERIENCE MODAL FUNCTIONS =====
function openExperienceModal(expCard) {
  if(seState) return;
  const modal = document.getElementById('experienceModal');
  const items = sheetItems(expCard.getAttribute('data-description'));
  var oldBand = modal.querySelector('.se-band'); if(oldBand) oldBand.remove();
  var eContent = modal.querySelector('.experience-modal-content');
  var se = seExperienceBand(expCard);
  eContent.classList.toggle('se-sheet', !!se);
  if(se) eContent.insertBefore(se.band, eContent.firstChild);

  document.getElementById('experienceModalTitle').textContent = expCard.getAttribute('data-title');
  // The company heads the band, so the sheet head keeps role and dates.
  document.getElementById('modalCompany').textContent = se ? '' : expCard.getAttribute('data-company');
  document.getElementById('modalMeta').textContent =
    [expCard.getAttribute('data-period'), expCard.getAttribute('data-location')].filter(Boolean).join('  ·  ');

  const body = document.getElementById('experienceModalBody');
  body.innerHTML = '';
  if(!(se && se.skipProof)) sheetProof(body, expCard.getAttribute('data-highlights'), '');

  // Long roles are grouped ("Heading:0,1,2;Heading:3,4"); short roles stay flat.
  const groups = expCard.getAttribute('data-groups');
  var rendered = false;
  if(groups) {
    groups.split(';').forEach(function(g){
      var p = g.split(':');
      var picked = (p[1] || '').split(',').map(function(i){ return items[parseInt(i, 10)]; }).filter(Boolean);
      if(p[0] && picked.length) { sheetSection(body, p[0].trim()).appendChild(sheetBullets(picked)); rendered = true; }
    });
  }
  if(!rendered && items.length) {
    sheetSection(body, 'What I did').appendChild(sheetBullets(items));
  }

  sheetStack(body, 'Technologies', expCard.getAttribute('data-tech'));

  const foot = document.getElementById('experienceModalFoot');
  foot.innerHTML = '';
  const resume = sheetEl('a', 'sheet-btn sheet-btn-quiet', 'Download Resume');
  resume.href = 'assets/documents/resume/SagarRudagi_Resume.pdf';
  resume.target = '_blank';
  resume.rel = 'noopener noreferrer';
  foot.appendChild(resume);

  if(!seTryOpenSheet(modal, '.experience-modal-content', expCard, '.experience-modal-close', se))
    sheetOpen(modal, '.experience-modal-content', expCard, '.experience-modal-close');
}

function closeExperienceModal() {
  const modal = document.getElementById('experienceModal');
  if(seState && seState.root === modal){ seCloseSheet(seState); return; }
  modal.classList.remove('active');
  modal.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  currentModal = null;
}

document.querySelectorAll('.experience-card').forEach(card => {
  card.addEventListener('click', function(e) {
    if(e.target.closest('a,button')) return;
    openExperienceModal(card);
  });
  const detailsBtn = card.querySelector('.details-btn');
  if(detailsBtn) detailsBtn.addEventListener('click', function() {
    openExperienceModal(card);
  });
});

// Close experience modal on backdrop click
const experienceModal = document.getElementById('experienceModal');
if(experienceModal) {
  experienceModal.addEventListener('click', function(e) {
    if(e.target === this) closeExperienceModal();
  });
  // Close on ESC key
  document.addEventListener('keydown', function(e) {
    if(e.key === 'Escape' && experienceModal.classList.contains('active')) {
      closeExperienceModal();
    }
  });
}

// Clicking anywhere on a certificate card opens the certificate.
document.querySelectorAll('#certificates .cert-card').forEach(card => {
  card.addEventListener('click', function(e) {
    if(e.target.closest('a,button')) return;
    expandCertificate(card, card.getAttribute('data-cert-href'));
  });
  const viewBtn = card.querySelector('.cert-view-btn');
  if(viewBtn) viewBtn.addEventListener('click', function() {
    expandCertificate(card, card.getAttribute('data-cert-href'));
  });
});

// Show-all certifications toggle
(function(){
  var toggle=document.getElementById('cert-toggle');
  var more=document.getElementById('cert-grid-more');
  if(!toggle||!more) return;
  toggle.addEventListener('click',function(){
    var open=more.hidden;
    more.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'Show fewer certifications':'Show all certifications';
  });
})();

function expandCertificate(certCard, pdfUrl) {
  if(seState || document.querySelector('.cert-overlay')) return;
  // Get certificate name for image lookup
  const certName = certCard.querySelector('h3').textContent;
  const imageUrl = 'assets/certificates/' + certName.toLowerCase().replace(/\s+/g, '-') + '.png';
  
  // Create expanded overlay
  const overlay = document.createElement('div');
  overlay.className = 'cert-overlay';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.78);display:flex;align-items:center;justify-content:center;z-index:102;padding:16px;';
  
  const container = document.createElement('div');
  container.className = 'cert-overlay-card';
  container.style.cssText = 'width:100%;height:100%;max-width:1200px;background:#1A1A1A;border-radius:16px;border:1px solid rgba(0,255,136,0.15);overflow:hidden;display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,0.5);position:relative;';
  
  const header = document.createElement('div');
  header.className = 'cert-overlay-head';
  header.style.cssText = 'padding:12px 16px;border-bottom:1px solid rgba(0,255,136,0.1);display:flex;justify-content:space-between;align-items:center;flex-shrink:0;background:#1A1A1A;z-index:10;';
  
  const titleDiv = document.createElement('div');
  titleDiv.style.cssText = 'display:flex;gap:12px;align-items:center;flex:1;';
  titleDiv.innerHTML = '<h2 style="margin:0;color:#fff;font-size:1.2rem;overflow:hidden;text-overflow:ellipsis;"></h2>';
  titleDiv.querySelector('h2').textContent = certName;
  header.appendChild(titleDiv);
  
  const btnContainer = document.createElement('div');
  btnContainer.style.cssText = 'display:flex;gap:8px;flex-shrink:0;';
  
  const downloadBtn = document.createElement('a');
  downloadBtn.href = pdfUrl;
  downloadBtn.target = '_blank';
  downloadBtn.rel = 'noopener noreferrer';
  downloadBtn.innerHTML = '⬇ Download PDF';
  downloadBtn.title = 'Download certificate as PDF';
  downloadBtn.style.cssText = 'background:rgba(0,255,136,0.1);border:1px solid rgba(0,255,136,0.3);color:#00FF88;padding:8px 12px;border-radius:6px;text-decoration:none;font-weight:500;cursor:pointer;transition:all 0.2s ease;font-size:0.9rem;display:flex;align-items:center;gap:4px;';
  downloadBtn.onmouseover = () => { downloadBtn.style.background = 'rgba(0,255,136,0.2)'; downloadBtn.style.borderColor = 'rgba(0,255,136,0.6)'; };
  downloadBtn.onmouseout = () => { downloadBtn.style.background = 'rgba(0,255,136,0.1)'; downloadBtn.style.borderColor = 'rgba(0,255,136,0.3)'; };
  btnContainer.appendChild(downloadBtn);
  
  const closeBtn = document.createElement('button');
  closeBtn.className = 'cert-overlay-close';
  closeBtn.innerHTML = '✕';
  closeBtn.title = 'Close (ESC)';
  closeBtn.style.cssText = 'background:transparent;border:0;color:#999;font-size:1.6rem;cursor:pointer;padding:0;width:32px;height:32px;display:flex;align-items:center;justify-content:center;border-radius:6px;transition:all 0.2s ease;';
  closeBtn.onmouseover = () => { closeBtn.style.background = 'rgba(0,255,136,0.1)'; closeBtn.style.color = '#00FF88'; };
  closeBtn.onmouseout = () => { closeBtn.style.background = 'transparent'; closeBtn.style.color = '#999'; };
  closeBtn.onclick = () => closeCertificateOverlay();
  btnContainer.appendChild(closeBtn);
  header.appendChild(btnContainer);
  
  const contentContainer = document.createElement('div');
  contentContainer.className = 'cert-overlay-body';
  contentContainer.style.cssText = 'flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;background:#111111;padding:20px;';
  
  const img = document.createElement('img');
  img.className = 'cert-overlay-img';
  img.src = imageUrl;
  img.alt = certName;
  img.style.cssText = 'max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.1);';
  img.onerror = () => {
    // Fallback if image not found
    contentContainer.innerHTML = '<div style="text-align:center;color:#999;"><p style="margin:0;font-size:1.1rem;">Certificate image not available</p><p style="margin:8px 0 0 0;font-size:0.9rem;color:#666;">Please download the PDF to view the certificate</p></div>';
  };
  contentContainer.appendChild(img);
  
  container.appendChild(header);
  container.appendChild(contentContainer);
  overlay.appendChild(container);
  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';

  // The real certificate is the anchor: the row thumbnail expands
  // into the full image while the title, download and close fade in
  // as it lands. Reduced motion, or a thumbnail that has not loaded
  // yet, keeps the plain origin-aware overlay.
  var thumb = certCard.querySelector('.cert-thumb');
  if(!seReduced() && thumb && thumb.complete && thumb.naturalWidth) {
    overlay.classList.add('se-mode');
    var aspect = thumb.naturalWidth / thumb.naturalHeight;
    var availW = contentContainer.clientWidth - 40, availH = contentContainer.clientHeight - 40;
    var imgW = Math.min(availW, availH * aspect);
    img.style.width = imgW + 'px';
    img.style.height = (imgW / aspect) + 'px';
    img.style.flex = 'none';
    var srcRect = thumb.getBoundingClientRect(), tgtRect = img.getBoundingClientRect();
    if(srcRect.width && tgtRect.width) {
      seState = {root: overlay, content: container, card: certCard, src: thumb, target: img,
        bandBg: null, groups: [{el: header, rise: false}],
        panelLayers: [
          {el: container, bg: 'rgb(26,26,26)', border: 'rgba(0,255,136,.15)',
           shadow: '0 20px 60px rgba(0,0,0,.5)'},
          {el: contentContainer, bg: 'rgb(17,17,17)'}],
        backdrop: 'rgba(0,0,0,.78)', srcRect: srcRect, tgtRect: tgtRect, zoom: seZoom(),
        anims: [], clone: null, timer: null, opener: seOpener(certCard), phase: 'new'};
      var cst = seState;
      seAnimateOpen(cst);
      closeBtn.focus({preventScroll: true});
      setTimeout(function(){
        if(seState === cst && cst.phase !== 'closing') closeBtn.focus({preventScroll: true});
      }, 80);
    } else {
      overlay.classList.remove('se-mode');
    }
  }
  if(!seState) {
    setModalOrigin(container, certCard);
    requestAnimationFrame(function(){ requestAnimationFrame(function(){ container.classList.add('is-open'); }); });
  }
  
  // Close on backdrop click
  overlay.addEventListener('click', function(e) {
    if(e.target === this) closeCertificateOverlay();
  });
  
  // Close on ESC
  const escHandler = (e) => {
    if(e.key === 'Escape') {
      closeCertificateOverlay();
      document.removeEventListener('keydown', escHandler);
    }
  };
  document.addEventListener('keydown', escHandler);
  
  // Store reference for cleanup
  let certClosing = false;
  window.certOverlayCloseHandler = () => {
    if(!overlay.parentNode || certClosing) return;
    certClosing = true;
    document.removeEventListener('keydown', escHandler);
    if(seState && seState.root === overlay) {
      // Title and panel leave first, then the certificate shrinks
      // back into its row. Scroll stays locked until it lands.
      seAnimateClose(seState, function(){
        document.body.style.overflow = '';
        if(overlay.parentNode) overlay.remove();
      });
      return;
    }
    document.body.style.overflow = '';
    // Shrink back toward the same card, then remove
    container.classList.remove('is-open');
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(function(){ if(overlay.parentNode) overlay.remove(); }, reduced ? 0 : 310);
  };
}

function closeCertificateOverlay() {
  if(window.certOverlayCloseHandler) {
    window.certOverlayCloseHandler();
  }
}




// Mobile navigation: the panel grows out of the hamburger and the
// hamburger morphs into an X. It stays in flow under the sticky bar,
// so nothing drops over the title. Nav-link clicks close it at once,
// because animating the header height during the smooth anchor
// scroll would move the target out from under the scroll.
(function(){
  var toggle=document.querySelector('.nav-toggle');
  var nav=document.getElementById('site-nav');
  if(!toggle||!nav) return;
  var header=toggle.closest('header');
  var anim=null;
  var isOpen=false;
  function reduced(){ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function mobile(){ return window.matchMedia('(max-width: 820px)').matches; }
  function cleanup(){
    anim=null;
    nav.style.height=''; nav.style.overflow=''; nav.style.opacity='';
    nav.style.paddingTop=''; nav.style.paddingBottom=''; nav.style.marginTop='';
  }
  function setOpen(open,instant){
    if(open===isOpen&&!instant) return;
    isOpen=open;
    toggle.classList.toggle('is-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    // Where the panel is right now, so a rapid second tap reverses
    // from mid-animation instead of jumping.
    var current=nav.classList.contains('is-open')?nav.offsetHeight:0;
    if(anim){ anim.cancel(); anim=null; }
    if(instant||reduced()||!mobile()||!nav.animate){
      nav.classList.toggle('is-open',open);
      cleanup();
      return;
    }
    nav.classList.add('is-open');
    nav.style.height=''; nav.style.paddingTop=''; nav.style.paddingBottom=''; nav.style.marginTop='';
    var full=nav.offsetHeight;
    var cs=getComputedStyle(nav);
    var shut={height:'0px',opacity:0,paddingTop:'0px',paddingBottom:'0px',marginTop:'0px'};
    var grown={height:full+'px',opacity:1,paddingTop:cs.paddingTop,paddingBottom:cs.paddingBottom,marginTop:cs.marginTop};
    var from=open?(current>0&&current<full?{height:current+'px',opacity:1}:shut):(current>0&&current<full?{height:current+'px',opacity:1}:grown);
    var to=open?grown:shut;
    nav.style.overflow='hidden';
    anim=nav.animate([from,to],{duration:open?340:270,easing:'cubic-bezier(.25,.46,.45,.94)'});
    if(open){
      nav.querySelectorAll('a').forEach(function(a,i){
        a.animate([{opacity:0,transform:'translateY(-8px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:260,delay:40+i*35,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'});
      });
    }
    anim.onfinish=function(){
      if(!isOpen) nav.classList.remove('is-open');
      cleanup();
    };
  }
  toggle.addEventListener('click',function(){ setOpen(!isOpen); });
  // Capture phase, so the panel closes before the smooth-scroll
  // handler measures the target. Measuring with the panel open
  // scrolled about 175px past the section on a phone.
  nav.querySelectorAll('a').forEach(function(a){ a.addEventListener('click',function(){ setOpen(false,true); },true); });
  document.addEventListener('keydown',function(e){ if(e.key==='Escape') setOpen(false); });
  document.addEventListener('click',function(e){
    if(isOpen&&header&&!header.contains(e.target)) setOpen(false);
  });
  window.addEventListener('resize',function(){ if(!mobile()&&isOpen) setOpen(false,true); });
})();

// All Projects filter, with one green pill gliding between chips
(function(){
  var bar=document.querySelector('.filter-bar');
  var chips=document.querySelectorAll('.filter-chip');
  var cards=document.querySelectorAll('#all-projects-grid .card.project');
  var status=document.querySelector('.filter-status');
  if(!bar||!chips.length||!cards.length) return;
  var glide=null,glidePos=null,stretchAnim=null;
  // Offset geometry is in local CSS pixels, so html zoom needs no
  // correction and wrapped chips on mobile are handled by offsetTop.
  function moveGlide(instant){
    if(!glide) return;
    var active=bar.querySelector('.filter-chip.is-active');
    if(!active) return;
    var target={x:active.offsetLeft,y:active.offsetTop};
    if(instant) glide.style.transition='none';
    glide.style.width=active.offsetWidth+'px';
    glide.style.height=active.offsetHeight+'px';
    glide.style.transform='translate('+target.x+'px,'+target.y+'px)';
    if(instant){ void glide.offsetWidth; glide.style.transition=''; }
    // Squash and stretch while the pill travels, 8 to 12 percent
    // along whichever axis dominates, so a wrapped row on a phone
    // stretches downward instead of sideways. The standalone scale
    // property keeps this clear of the translate transition, and it
    // always settles back to exactly 1 on the target chip.
    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(stretchAnim){ stretchAnim.cancel(); stretchAnim=null; }
    if(!instant&&!reduced&&glidePos&&glide.animate){
      var dx=target.x-glidePos.x,dy=target.y-glidePos.y;
      var dist=Math.hypot(dx,dy);
      if(dist>4){
        var stretch=1.08+Math.min(.04,dist/4000);
        var squash=1-(stretch-1)*.45;
        var peak=Math.abs(dx)>=Math.abs(dy)?stretch+' '+squash:squash+' '+stretch;
        stretchAnim=glide.animate(
          [{scale:'1 1'},{scale:peak,offset:.3},{scale:peak,offset:.55},{scale:'1 1'}],
          {duration:300,easing:'cubic-bezier(.25,.46,.45,.94)'});
      }
    }
    glidePos=target;
  }
  var filterGeneration=0;
  function clearFilterStyles(card){
    card.classList.remove('is-filter-animating');
    card.style.height=''; card.style.opacity='';
    card.style.paddingTop=''; card.style.paddingBottom='';
    card.style.marginBottom=''; card.style.overflow='';
    if('inert' in card) card.inert=false;
    card.removeAttribute('aria-hidden');
  }
  function apply(filter,instant){
    var shown=0;
    var generation=++filterGeneration;
    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var animate=!instant&&!reduced&&typeof Element!=='undefined'&&Element.prototype.animate;
    cards.forEach(function(card){
      var cats=(card.getAttribute('data-category')||'').split(/\s+/).filter(Boolean);
      var show=filter==='all'||cats.indexOf(filter)!==-1;
      if(show) shown++;
      if(!animate){
        if(card._filterAnim){card._filterAnim.cancel();card._filterAnim=null;}
        clearFilterStyles(card);
        card.style.display=show?'':'none';
        return;
      }
      var wasDisplayed=card.style.display!=='none';
      var startHeight=wasDisplayed?card.offsetHeight:0;
      var cs=window.getComputedStyle(card);
      var startOpacity=wasDisplayed?parseFloat(cs.opacity):0;
      var startPadTop=wasDisplayed?parseFloat(cs.paddingTop):0;
      var startPadBottom=wasDisplayed?parseFloat(cs.paddingBottom):0;
      var startMargin=wasDisplayed?parseFloat(cs.marginBottom):-10;
      if(card._filterAnim){card._filterAnim.cancel();card._filterAnim=null;}
      // Measure the natural height with animation styles cleared, in the
      // same frame, so nothing paints at the wrong size.
      card.style.display='';
      clearFilterStyles(card);
      var naturalHeight=card.offsetHeight;
      var naturalPadTop=parseFloat(window.getComputedStyle(card).paddingTop);
      var naturalPadBottom=parseFloat(window.getComputedStyle(card).paddingBottom);
      var endHeight=show?naturalHeight:0;
      if(Math.abs(startHeight-endHeight)<1&&wasDisplayed===show){
        card.style.display=show?'':'none';
        return;
      }
      card.classList.add('is-filter-animating');
      card.style.height=startHeight+'px';
      card.style.opacity=String(startOpacity);
      card.style.paddingTop=startPadTop+'px';
      card.style.paddingBottom=startPadBottom+'px';
      card.style.marginBottom=startMargin+'px';
      if('inert' in card) card.inert=true;
      if(!show) card.setAttribute('aria-hidden','true');
      var anim=card.animate([
        {height:startHeight+'px',opacity:startOpacity,paddingTop:startPadTop+'px',paddingBottom:startPadBottom+'px',marginBottom:startMargin+'px'},
        {height:endHeight+'px',opacity:show?1:0,paddingTop:(show?naturalPadTop:0)+'px',paddingBottom:(show?naturalPadBottom:0)+'px',marginBottom:(show?0:-10)+'px'}
      ],{duration:380,easing:'cubic-bezier(.45,0,.25,1)',fill:'forwards'});
      card._filterAnim=anim;
      anim.onfinish=function(){
        if(generation!==filterGeneration) return;
        card._filterAnim=null;
        anim.cancel();
        clearFilterStyles(card);
        card.style.display=show?'':'none';
      };
    });
    chips.forEach(function(chip){
      var active=chip.getAttribute('data-filter')===filter;
      chip.classList.toggle('is-active',active);
      chip.setAttribute('aria-pressed',String(active));
    });
    if(status) status.textContent='Showing '+shown+' of '+cards.length+' projects';
    moveGlide(false);
  }
  chips.forEach(function(chip){
    var filter=chip.getAttribute('data-filter');
    var count=filter==='all'?cards.length:Array.prototype.filter.call(cards,function(c){return (c.getAttribute('data-category')||'').split(/\s+/).indexOf(filter)!==-1;}).length;
    chip.textContent=chip.textContent+' ('+count+')';
    // Label sits above the pill, so the text is never covered
    var label=document.createElement('span');
    label.className='filter-chip-label';
    label.textContent=chip.textContent;
    chip.textContent='';
    chip.appendChild(label);
    chip.addEventListener('click',function(){apply(filter);});
  });
  apply('all',true);
  // Add the pill only after counts and the initial state are in place,
  // position it instantly, then reveal it so it never flies in on load.
  glide=document.createElement('span');
  glide.className='filter-glide';
  glide.setAttribute('aria-hidden','true');
  bar.appendChild(glide);
  bar.classList.add('has-glide');
  moveGlide(true);
  glide.classList.add('is-ready');
  window.addEventListener('resize',function(){moveGlide(true);});
  window.addEventListener('orientationchange',function(){setTimeout(function(){moveGlide(true);},50);});
  window.addEventListener('load',function(){moveGlide(true);});
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){moveGlide(true);});
})();


// Active nav state: highlight the section in view on the homepage,
// and Work on the archive page. The same state drives the laptop top
// navbar and the mobile bottom pill bar, so both stay in sync.
(function(){
  var links=Array.from(document.querySelectorAll('.site-nav a'));
  if(!links.length) return;
  var nav=document.getElementById('site-nav');
  var bottomNav=document.querySelector('.bottom-nav');
  var bottomLinks=bottomNav?Array.from(bottomNav.querySelectorAll('a')):[];
  // One pill glides behind the active link in each bar. It stretches
  // in the direction of travel, squashes slightly when it lands, then
  // settles exactly behind the selected link. The standalone scale
  // property keeps squash and stretch clear of the translate
  // transition, the same approach as the archive filter pill.
  function makePill(bar,cls){
    var pill=document.createElement('span');
    pill.className=cls;
    pill.setAttribute('aria-hidden','true');
    bar.insertBefore(pill,bar.firstChild);
    return {el:pill,pos:null,anim:null};
  }
  var topPill=makePill(nav,'nav-pill');
  var bnPill=bottomNav?makePill(bottomNav,'bn-pill'):null;
  function movePill(state,link,instant){
    if(!state||!link||!link.offsetWidth) return;
    var target={x:link.offsetLeft,y:link.offsetTop};
    if(!state.pos) instant=true;
    if(instant) state.el.style.transition='none';
    state.el.style.width=link.offsetWidth+'px';
    state.el.style.height=link.offsetHeight+'px';
    state.el.style.transform='translate('+target.x+'px,'+target.y+'px)';
    state.el.classList.add('is-ready');
    if(instant){ void state.el.offsetWidth; state.el.style.transition=''; }
    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(state.anim){ state.anim.cancel(); state.anim=null; }
    if(!instant&&!reduced&&state.pos&&state.el.animate){
      var dx=target.x-state.pos.x,dy=target.y-state.pos.y;
      var dist=Math.hypot(dx,dy);
      if(dist>4){
        var stretch=1.09+Math.min(.03,dist/6000);
        var thin=1-(stretch-1)*.5;
        var horiz=Math.abs(dx)>=Math.abs(dy);
        var peak=horiz?stretch+' '+thin:thin+' '+stretch;
        var landing=horiz?'0.95 1.07':'1.07 0.95';
        state.anim=state.el.animate(
          [{scale:'1 1'},{scale:peak,offset:.28},{scale:peak,offset:.55},
           {scale:landing,offset:.84},{scale:'1 1'}],
          {duration:470,easing:'cubic-bezier(.25,.46,.45,.94)'});
      }
    }
    state.pos=target;
  }
  function mobile(){ return window.matchMedia('(max-width: 820px)').matches; }
  var currentId=null;
  function linkFor(list,id){
    return list.find(function(a){
      return a.getAttribute('data-section')===id||new RegExp('#'+id+'$').test(a.getAttribute('href')||'');
    });
  }
  function placePills(instant){
    if(!currentId) return;
    var list=mobile()?bottomLinks:links;
    var link=linkFor(list,currentId);
    // Only place a pill behind a link that is actually marked active,
    // so the laptop bar looks exactly as before at the top of the page.
    if(link&&link.classList.contains('is-active'))
      movePill(mobile()?bnPill:topPill,link,instant);
  }
  function setActive(id){
    if(!id) return;
    var changed=id!==currentId;
    currentId=id;
    [links,bottomLinks].forEach(function(list){
      list.forEach(function(a){
        var on=a===linkFor(list,id);
        a.classList.toggle('is-active',on);
        if(on) a.setAttribute('aria-current','true'); else a.removeAttribute('aria-current');
      });
    });
    if(changed) placePills(false);
  }
  window.addEventListener('resize',function(){ placePills(true); });
  window.addEventListener('load',function(){ placePills(true); });
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ placePills(true); });
  if(/projects\.html$/.test(location.pathname)){
    setActive('projects');
    placePills(true);
    return;
  }
  var pairs=bottomLinks.map(function(a){
    var id=a.getAttribute('data-section');
    return id?{id:id,section:document.getElementById(id)}:null;
  }).filter(function(x){return x&&x.section;});
  if(!pairs.length||!('IntersectionObserver' in window)) return;
  // Default to Learning so the mobile pill has a home at the top of
  // the page; the observer takes over as soon as a section is in view.
  currentId=pairs[0].id;
  placePills(true);
  // Clicking a nav item locks the highlight on that item until the
  // smooth scroll settles, so it does not travel through the
  // intermediate sections on the way. Manual scrolling cancels the
  // lock and hands control back to the observer.
  var lock=null, lockTimer=null, settleTimer=null;
  function computeActive(){
    if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-4){
      setActive(pairs[pairs.length-1].id); return;
    }
    var band=window.innerHeight*0.35, chosen=pairs[0];
    pairs.forEach(function(x){
      if(x.section.getBoundingClientRect().top<=band) chosen=x;
    });
    setActive(chosen.id);
  }
  function endLock(recompute){
    lock=null;
    clearTimeout(lockTimer); clearInterval(settleTimer);
    if(recompute) computeActive();
  }
  function startLock(pair){
    endLock(false);
    lock=pair;
    setActive(pair.id);
    var lastY=window.scrollY, lastChange=Date.now(), moved=false, started=Date.now();
    settleTimer=setInterval(function(){
      var y=window.scrollY;
      if(Math.abs(y-lastY)>1){ lastY=y; lastChange=Date.now(); moved=true; }
      else if(moved&&Date.now()-lastChange>150) endLock(false);
      else if(!moved&&Date.now()-started>700) endLock(false);
    },50);
    lockTimer=setTimeout(function(){ endLock(true); },3000);
  }
  pairs.forEach(function(x){
    [linkFor(links,x.id),linkFor(bottomLinks,x.id)].forEach(function(a){
      if(a) a.addEventListener('click',function(){ startLock(x); });
    });
  });
  ['wheel','touchmove'].forEach(function(type){
    window.addEventListener(type,function(){ if(lock) endLock(true); },{passive:true});
  });
  window.addEventListener('keydown',function(e){
    if(lock&&['PageDown','PageUp','ArrowDown','ArrowUp','Home','End',' '].indexOf(e.key)>-1) endLock(true);
  });
  var observer=new IntersectionObserver(function(entries){
    if(lock) return;
    entries.forEach(function(entry){
      if(!entry.isIntersecting) return;
      var pair=pairs.find(function(x){return x.section===entry.target;});
      if(pair) setActive(pair.id);
    });
  },{rootMargin:'-30% 0px -60% 0px'});
  pairs.forEach(function(x){observer.observe(x.section);});
  // The short final section may never reach the observer band,
  // so mark it active when the page is scrolled to the bottom.
  window.addEventListener('scroll',function(){
    if(lock) return;
    if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-4){
      setActive(pairs[pairs.length-1].id);
    }
  },{passive:true});
})();

// Fade the mobile bottom bar out while any modal or the certificate
// overlay is open, so it never ghosts through the backdrop.
(function(){
  if(!document.querySelector('.bottom-nav')||!('MutationObserver' in window)) return;
  function sync(){
    var open=document.querySelector('.project-modal.active,.experience-modal.active,.cert-overlay');
    document.body.classList.toggle('modal-open',!!open);
  }
  new MutationObserver(sync).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
  sync();
})();

// Proof-number odometer: existing Selected Work metrics only, once,
// when scrolled into view. Screen readers keep the final value from
// the visually hidden text; the animated digits are aria-hidden.
(function(){
  var els=document.querySelectorAll('.odometer[data-odometer]');
  if(!els.length) return;
  var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function format(value,decimals,suffix){
    return value.toLocaleString('en-US',{minimumFractionDigits:decimals,maximumFractionDigits:decimals})+suffix;
  }
  function run(el){
    if(el.dataset.odometerDone) return;
    el.dataset.odometerDone='true';
    var target=parseFloat(el.getAttribute('data-odometer'));
    var decimals=parseInt(el.getAttribute('data-decimals')||'0',10);
    var suffix=el.getAttribute('data-suffix')||'';
    var out=el.querySelector('.odometer-value');
    if(!out||isNaN(target)) return;
    if(reduced){ out.textContent=format(target,decimals,suffix); return; }
    var duration=900, start=null;
    out.textContent=format(0,decimals,suffix);
    function frame(now){
      if(start===null) start=now;
      var t=Math.min((now-start)/duration,1);
      var eased=1-Math.pow(1-t,3);
      out.textContent=format(target*eased,decimals,suffix);
      if(t<1) requestAnimationFrame(frame);
      else out.textContent=format(target,decimals,suffix);
    }
    requestAnimationFrame(frame);
  }
  if(reduced||!('IntersectionObserver' in window)){
    els.forEach(run);
    return;
  }
  var observer=new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if(entry.isIntersecting){ run(entry.target); observer.unobserve(entry.target); }
    });
  },{threshold:0.4});
  els.forEach(function(el){ observer.observe(el); });
})();

// Arrow hovers: one arrow inside each action link or button, moved
// by transform only on hover and keyboard focus, so nothing shifts.
(function(){
  function addArrow(el,glyph,extra,before){
    if(!el||el.querySelector('.link-arrow')) return;
    var span=document.createElement('span');
    span.className='link-arrow'+(extra?' '+extra:'');
    span.setAttribute('aria-hidden','true');
    span.textContent=glyph;
    if(before) el.insertBefore(span,el.firstChild); else el.appendChild(span);
  }
  // Links that leave the site get a diagonal arrow.
  document.querySelectorAll('.links a').forEach(function(a){ addArrow(a,'↗','link-arrow-diag'); });
  document.querySelectorAll('.details-btn, .archive-link a, .cert-view-btn').forEach(function(el){ addArrow(el,'→'); });
  // The repo and back links already carry an arrow in their text.
  // Lift it into a span so it can move, keeping the wording identical.
  document.querySelectorAll('.section-intro a').forEach(function(a){
    var node=a.lastChild;
    if(node&&node.nodeType===3&&/↗\s*$/.test(node.textContent)){
      node.textContent=node.textContent.replace(/\s*↗\s*$/,'');
      addArrow(a,'↗','link-arrow-diag');
    }
  });
  document.querySelectorAll('.back-link a').forEach(function(a){
    var node=a.firstChild;
    if(node&&node.nodeType===3&&/^\s*←/.test(node.textContent)){
      node.textContent=node.textContent.replace(/^\s*←\s*/,'');
      addArrow(a,'←','link-arrow-left',true);
    }
  });
})();

// Cursor edge glow, fine pointers only. A bright segment of the card
// border follows the cursor, with a faint halo behind the content.
// Both layers ignore the pointer, so links inside the card keep
// every click, and the card itself does not move.
//
// The last pointer position is tracked globally and re-applied on
// scroll, so the glow keeps following a stationary cursor while the
// page moves under it, and a card scrolling under the cursor lights
// up without waiting for the next pointermove. One rAF-throttled
// update serves every card; elementFromPoint means a modal or the
// sticky navbar over a card correctly clears its glow.
(function(){
  if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var SELECTOR='.selected-grid > .card, .experience-card, #all-projects-grid > .card';
  var cards=document.querySelectorAll(SELECTOR);
  if(!cards.length) return;
  cards.forEach(function(card){
    card.classList.add('has-edge-glow');
    ['card-glow-halo','card-glow-edge'].forEach(function(cls){
      var layer=document.createElement('span');
      layer.className=cls;
      layer.setAttribute('aria-hidden','true');
      card.appendChild(layer);
    });
  });
  var frame=null,last=null,active=null;
  function paint(){
    frame=null;
    var hit=last?document.elementFromPoint(last.x,last.y):null;
    var card=hit&&hit.closest?hit.closest(SELECTOR):null;
    if(active&&active!==card) active.classList.remove('is-glowing');
    active=card;
    if(!card) return;
    var r=card.getBoundingClientRect();
    if(!r.width||!r.height) return;
    // Percentages, so html zoom needs no correction.
    card.style.setProperty('--mx',((last.x-r.left)/r.width*100).toFixed(2)+'%');
    card.style.setProperty('--my',((last.y-r.top)/r.height*100).toFixed(2)+'%');
    card.classList.add('is-glowing');
    // A card still fading in moves under a stationary cursor with
    // no scroll or pointer event, so keep painting until its own
    // transition settles.
    if(card.getAnimations&&card.getAnimations().some(function(a){return a.playState==='running';})) schedule();
  }
  function schedule(){
    if(!frame) frame=requestAnimationFrame(paint);
  }
  function clear(){
    last=null;
    schedule();
  }
  window.addEventListener('pointermove',function(e){
    if(e.pointerType&&e.pointerType!=='mouse'&&e.pointerType!=='pen') return;
    last={x:e.clientX,y:e.clientY};
    schedule();
  },{passive:true});
  // Capture, so scrolling inside a modal or the archive also
  // re-applies the stationary cursor position.
  window.addEventListener('scroll',schedule,{passive:true,capture:true});
  window.addEventListener('resize',schedule,{passive:true});
  // A modal closing over a stationary cursor fires no pointermove
  // or scroll, so re-check after clicks and Escape settle.
  function recheck(){ setTimeout(schedule,60); setTimeout(schedule,550); }
  document.addEventListener('click',recheck,true);
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape') recheck();
  });
  document.documentElement.addEventListener('pointerleave',clear);
  window.addEventListener('blur',clear);
  window.addEventListener('pointerdown',function(e){
    if(e.pointerType==='touch') clear();
  },{passive:true});
})();

// Copy email in Contact, with a drawn check. The Clipboard API goes
// first and a hidden textarea covers older or restricted contexts.
// If both fail the button says so, rather than pretending.
(function(){
  var btn=document.querySelector('.copy-email-btn');
  if(!btn) return;
  var label=btn.querySelector('.copy-email-label');
  var status=document.getElementById('copy-email-status');
  var email=btn.getAttribute('data-copy-email');
  var timer=null;
  function fallback(){
    var ta=document.createElement('textarea');
    ta.value=email;
    ta.setAttribute('readonly','');
    ta.style.position='fixed'; ta.style.top='-1000px'; ta.style.opacity='0';
    document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0,email.length);
    var ok=false;
    try{ ok=document.execCommand('copy'); }catch(e){ ok=false; }
    document.body.removeChild(ta);
    btn.focus();
    return ok;
  }
  function show(state){
    clearTimeout(timer);
    btn.classList.toggle('is-copied',state==='copied');
    btn.classList.toggle('is-failed',state==='failed');
    if(state==='copied'){
      label.textContent='Copied';
      if(status) status.textContent='Email address copied: '+email;
    }else if(state==='failed'){
      label.textContent='Copy failed';
      if(status) status.textContent='Copy failed. The email address is '+email;
    }else{
      label.textContent='Copy';
      if(status) status.textContent='';
      return;
    }
    timer=setTimeout(function(){ show('idle'); },state==='copied'?2200:3200);
  }
  btn.addEventListener('click',function(){
    function done(ok){ show(ok?'copied':'failed'); }
    if(navigator.clipboard&&navigator.clipboard.writeText){
      navigator.clipboard.writeText(email).then(function(){ done(true); },function(){ done(fallback()); });
    }else done(fallback());
  });
})();

// Expanding rows arrive in a short cascade, 30ms apart with the
// delay capped, so a long list never keeps the reader waiting.
// Transform and opacity only: the layout lands once, nothing janks.
(function(){
  function reduced(){ return window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function cascade(rows,cap){
    if(reduced()||!rows.length||!rows[0].animate) return;
    rows.forEach(function(row,i){
      row.animate(
        [{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:260,delay:Math.min(i,cap)*30,easing:'cubic-bezier(.25,.46,.45,.94)',fill:'backwards'});
    });
  }
  var toggle=document.getElementById('cert-toggle');
  var more=document.getElementById('cert-grid-more');
  if(toggle&&more){
    // Registered after the show/hide handler, so `hidden` is already
    // settled here. The extra cards also carry the scroll fade-in;
    // that transition is parked during the cascade so the two
    // transforms do not fight, then handed back.
    toggle.addEventListener('click',function(){
      if(more.hidden) return;
      var cards=Array.from(more.querySelectorAll('.cert-card'));
      cards.forEach(function(c){ c.classList.add('visible'); c.style.transition='none'; });
      void more.offsetHeight;
      cascade(cards,7);
      setTimeout(function(){ cards.forEach(function(c){ c.style.transition=''; }); },reduced()?0:520);
    });
  }
})();
