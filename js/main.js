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
document.querySelectorAll('.site-nav a[href^="#"]').forEach(function(a){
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

// Project card click handlers
function openProjectModal(projectCard) {
  const modal = document.getElementById('projectModal');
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
  sheetProof(body, projectCard.getAttribute('data-highlights'), sheetText(projectCard, '.metric-line'));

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

  const svg = projectCard.querySelector('svg.arch-diagram');
  const flow = projectCard.getAttribute('data-flow');
  if(svg) {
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

  sheetOpen(modal, '.project-modal-content', projectCard, '.project-modal-close');
}

function closeProjectModal() {
  const modal = document.getElementById('projectModal');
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
  const modal = document.getElementById('experienceModal');
  const items = sheetItems(expCard.getAttribute('data-description'));

  document.getElementById('experienceModalTitle').textContent = expCard.getAttribute('data-title');
  document.getElementById('modalCompany').textContent = expCard.getAttribute('data-company');
  document.getElementById('modalMeta').textContent =
    [expCard.getAttribute('data-period'), expCard.getAttribute('data-location')].filter(Boolean).join('  ·  ');

  const body = document.getElementById('experienceModalBody');
  body.innerHTML = '';
  sheetProof(body, expCard.getAttribute('data-highlights'), '');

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
  resume.setAttribute('download', '');
  foot.appendChild(resume);

  sheetOpen(modal, '.experience-modal-content', expCard, '.experience-modal-close');
}

function closeExperienceModal() {
  const modal = document.getElementById('experienceModal');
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
  downloadBtn.download = certName + '.pdf';
  downloadBtn.innerHTML = '⬇ Download PDF';
  downloadBtn.title = 'Download certificate as PDF';
  downloadBtn.style.cssText = 'background:rgba(0,255,136,0.1);border:1px solid rgba(0,255,136,0.3);color:#00FF88;padding:8px 12px;border-radius:6px;text-decoration:none;font-weight:500;cursor:pointer;transition:all 0.2s ease;font-size:0.9rem;display:flex;align-items:center;gap:4px;';
  downloadBtn.onmouseover = () => { downloadBtn.style.background = 'rgba(0,255,136,0.2)'; downloadBtn.style.borderColor = 'rgba(0,255,136,0.6)'; };
  downloadBtn.onmouseout = () => { downloadBtn.style.background = 'rgba(0,255,136,0.1)'; downloadBtn.style.borderColor = 'rgba(0,255,136,0.3)'; };
  btnContainer.appendChild(downloadBtn);
  
  const closeBtn = document.createElement('button');
  closeBtn.innerHTML = '✕';
  closeBtn.title = 'Close (ESC)';
  closeBtn.style.cssText = 'background:transparent;border:0;color:#999;font-size:1.6rem;cursor:pointer;padding:0;width:32px;height:32px;display:flex;align-items:center;justify-content:center;border-radius:6px;transition:all 0.2s ease;';
  closeBtn.onmouseover = () => { closeBtn.style.background = 'rgba(0,255,136,0.1)'; closeBtn.style.color = '#00FF88'; };
  closeBtn.onmouseout = () => { closeBtn.style.background = 'transparent'; closeBtn.style.color = '#999'; };
  closeBtn.onclick = () => closeCertificateOverlay();
  btnContainer.appendChild(closeBtn);
  header.appendChild(btnContainer);
  
  const contentContainer = document.createElement('div');
  contentContainer.style.cssText = 'flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;background:#111111;padding:20px;';
  
  const img = document.createElement('img');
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

  // Grow from the clicked certificate card
  setModalOrigin(container, certCard);
  requestAnimationFrame(function(){ requestAnimationFrame(function(){ container.classList.add('is-open'); }); });
  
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


// Recent learning strip: seamless loop, rotate every 5 seconds, pause on hover or focus
(function(){
  var strip=document.querySelector('.recent-strip'); if(!strip) return;
  var track=strip.querySelector('.recent-track');
  var slides=Array.from(strip.querySelectorAll('.recent-slide')); if(!slides.length) return;
  track.appendChild(slides[0].cloneNode(true));
  var i=0, timer=null;
  var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function go(n){
    i=n;
    track.style.transition='';
    track.style.transform='translateX(-'+(i*100)+'%)';
    if(i===slides.length){
      setTimeout(function(){
        track.style.transition='none';
        i=0;
        track.style.transform='translateX(0)';
      },700);
    }
  }
  function next(){ go(i+1); }
  function prev(){
    if(i===0){
      track.style.transition='none';
      i=slides.length;
      track.style.transform='translateX(-'+(i*100)+'%)';
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ go(i-1); }); });
    } else go(i-1);
  }
  function start(){ if(reduced||timer) return; timer=setInterval(next,5000); }
  function stop(){ clearInterval(timer); timer=null; }
  strip.querySelector('.recent-prev').addEventListener('click',prev);
  strip.querySelector('.recent-next').addEventListener('click',next);
  strip.addEventListener('mouseenter',stop); strip.addEventListener('mouseleave',start);
  strip.addEventListener('focusin',stop); strip.addEventListener('focusout',start);
  start();
})();

// Active nav state: highlight the section in view on the homepage,
// and Work on the archive page.
(function(){
  var links=Array.from(document.querySelectorAll('.site-nav a'));
  if(!links.length) return;
  var nav=document.getElementById('site-nav');
  // One pill glides behind the active link. It stretches in the
  // direction of travel, squashes slightly when it lands, then
  // settles exactly behind the selected link. The standalone scale
  // property keeps squash and stretch clear of the translate
  // transition, the same approach as the archive filter pill.
  var pill=document.createElement('span');
  pill.className='nav-pill';
  pill.setAttribute('aria-hidden','true');
  nav.insertBefore(pill,nav.firstChild);
  var current=null,pillPos=null,pillAnim=null;
  function movePill(instant){
    if(!current||window.matchMedia('(max-width: 820px)').matches) return;
    var target={x:current.offsetLeft,y:current.offsetTop};
    if(!pillPos) instant=true;
    if(instant) pill.style.transition='none';
    pill.style.width=current.offsetWidth+'px';
    pill.style.height=current.offsetHeight+'px';
    pill.style.transform='translate('+target.x+'px,'+target.y+'px)';
    pill.classList.add('is-ready');
    if(instant){ void pill.offsetWidth; pill.style.transition=''; }
    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(pillAnim){ pillAnim.cancel(); pillAnim=null; }
    if(!instant&&!reduced&&pillPos&&pill.animate){
      var dx=target.x-pillPos.x,dy=target.y-pillPos.y;
      var dist=Math.hypot(dx,dy);
      if(dist>4){
        var stretch=1.09+Math.min(.03,dist/6000);
        var thin=1-(stretch-1)*.5;
        var horiz=Math.abs(dx)>=Math.abs(dy);
        var peak=horiz?stretch+' '+thin:thin+' '+stretch;
        var landing=horiz?'0.95 1.07':'1.07 0.95';
        pillAnim=pill.animate(
          [{scale:'1 1'},{scale:peak,offset:.28},{scale:peak,offset:.55},
           {scale:landing,offset:.84},{scale:'1 1'}],
          {duration:470,easing:'cubic-bezier(.25,.46,.45,.94)'});
      }
    }
    pillPos=target;
  }
  window.addEventListener('resize',function(){ movePill(true); });
  window.addEventListener('load',function(){ movePill(true); });
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ movePill(true); });
  function setActive(link){
    if(!link) return;
    var changed=link!==current;
    current=link;
    links.forEach(function(a){
      var on=a===link;
      a.classList.toggle('is-active',on);
      if(on) a.setAttribute('aria-current','true'); else a.removeAttribute('aria-current');
    });
    if(changed) movePill(false);
  }
  if(/projects\.html$/.test(location.pathname)){
    setActive(links.find(function(a){return /#projects$/.test(a.getAttribute('href'));}));
    return;
  }
  var pairs=links.map(function(a){
    var href=a.getAttribute('href')||'';
    var id=href.charAt(0)==='#'?href.slice(1):null;
    return id?{link:a,section:document.getElementById(id)}:null;
  }).filter(function(x){return x&&x.section;});
  if(!pairs.length||!('IntersectionObserver' in window)) return;
  // Clicking a nav item locks the highlight on that item until the
  // smooth scroll settles, so it does not travel through the
  // intermediate sections on the way. Manual scrolling cancels the
  // lock and hands control back to the observer.
  var lock=null, lockTimer=null, settleTimer=null;
  function computeActive(){
    if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-4){
      setActive(pairs[pairs.length-1].link); return;
    }
    var band=window.innerHeight*0.35, chosen=pairs[0];
    pairs.forEach(function(x){
      if(x.section.getBoundingClientRect().top<=band) chosen=x;
    });
    setActive(chosen.link);
  }
  function endLock(recompute){
    lock=null;
    clearTimeout(lockTimer); clearInterval(settleTimer);
    if(recompute) computeActive();
  }
  function startLock(pair){
    endLock(false);
    lock=pair;
    setActive(pair.link);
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
    x.link.addEventListener('click',function(){ startLock(x); });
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
      if(pair) setActive(pair.link);
    });
  },{rootMargin:'-30% 0px -60% 0px'});
  pairs.forEach(function(x){observer.observe(x.section);});
  // The short final section may never reach the observer band,
  // so mark it active when the page is scrolled to the bottom.
  window.addEventListener('scroll',function(){
    if(lock) return;
    if(window.innerHeight+window.scrollY>=document.documentElement.scrollHeight-4){
      setActive(pairs[pairs.length-1].link);
    }
  },{passive:true});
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
  document.querySelectorAll('.links a, .roadmap-link a').forEach(function(a){ addArrow(a,'↗','link-arrow-diag'); });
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
(function(){
  if(!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  var cards=document.querySelectorAll('.selected-grid > .card, .experience-card, #all-projects-grid > .card');
  cards.forEach(function(card){
    card.classList.add('has-edge-glow');
    ['card-glow-halo','card-glow-edge'].forEach(function(cls){
      var layer=document.createElement('span');
      layer.className=cls;
      layer.setAttribute('aria-hidden','true');
      card.appendChild(layer);
    });
    var frame=null,last=null;
    function paint(){
      frame=null;
      if(!last) return;
      var r=card.getBoundingClientRect();
      if(!r.width||!r.height) return;
      // Percentages, so html zoom needs no correction.
      card.style.setProperty('--mx',((last.x-r.left)/r.width*100).toFixed(2)+'%');
      card.style.setProperty('--my',((last.y-r.top)/r.height*100).toFixed(2)+'%');
    }
    card.addEventListener('pointermove',function(e){
      if(e.pointerType&&e.pointerType!=='mouse'&&e.pointerType!=='pen') return;
      last={x:e.clientX,y:e.clientY};
      card.classList.add('is-glowing');
      if(!frame) frame=requestAnimationFrame(paint);
    });
    card.addEventListener('pointerleave',function(){
      last=null;
      card.classList.remove('is-glowing');
    });
  });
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
  document.querySelectorAll('.learn-expand').forEach(function(details){
    details.addEventListener('toggle',function(){
      if(details.open) cascade(Array.from(details.querySelectorAll('li')),6);
    });
  });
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
