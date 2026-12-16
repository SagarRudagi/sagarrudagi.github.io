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
      } else {
        entry.target.classList.remove('visible');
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

// Project card click handlers
function openProjectModal(projectCard) {
  const modal = document.getElementById('projectModal');
  const title = projectCard.getAttribute('data-title');
  const description = projectCard.getAttribute('data-description');
  const tech = projectCard.getAttribute('data-tech');
  const links = JSON.parse(projectCard.getAttribute('data-links') || '[]');
  
  // Populate modal
  document.getElementById('projectModalTitle').textContent = title;
  document.querySelector('.project-modal-content .full-description').innerHTML = '<ul>' + description + '</ul>';
  
  // Populate tech stack
  const techTagsContainer = document.getElementById('modalTechTags');
  techTagsContainer.innerHTML = '';
  tech.split(',').forEach(t => {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = t.trim();
    techTagsContainer.appendChild(tag);
  });
  
  // Populate links
  const linksContainer = document.getElementById('modalLinks');
  linksContainer.innerHTML = '';
  links.forEach(link => {
    const a = document.createElement('a');
    a.href = link.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = link.text;
    linksContainer.appendChild(a);
  });
  
  // Show modal, growing from the clicked card
  setModalOrigin(modal.querySelector('.project-modal-content'), projectCard);
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  currentModal = modal;
  
  // Set up close button focus
  const closeBtn = modal.querySelector('.project-modal-close');
  if(closeBtn) closeBtn.focus();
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
    if(e.target.closest('a')) return;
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
  const title = expCard.getAttribute('data-title');
  const company = expCard.getAttribute('data-company');
  const location = expCard.getAttribute('data-location');
  const period = expCard.getAttribute('data-period');
  const tech = expCard.getAttribute('data-tech');
  const description = expCard.getAttribute('data-description');
  
  const modal = document.getElementById('experienceModal');
  
  // Populate modal
  document.getElementById('experienceModalTitle').textContent = title;
  document.getElementById('modalCompany').textContent = company;
  document.getElementById('modalLocation').textContent = location;
  document.getElementById('modalPeriod').textContent = period;
  document.getElementById('modalDescription').innerHTML = '<ul>' + description + '</ul>';
  
  // Populate tech stack
  const techContainer = document.getElementById('modalExpTech');
  techContainer.innerHTML = '';
  tech.split(',').forEach(t => {
    const tag = document.createElement('span');
    tag.className = 'tech-tag';
    tag.textContent = t.trim();
    techContainer.appendChild(tag);
  });
  
  // Show modal, growing from the clicked card
  setModalOrigin(modal.querySelector('.experience-modal-content'), expCard);
  modal.classList.add('active');
  modal.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  currentModal = modal;
  
  // Set up close button focus
  const closeBtn = modal.querySelector('.experience-modal-close');
  if(closeBtn) closeBtn.focus();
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
    if(e.target.closest('a')) return;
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
    if(e.target.closest('a')) return;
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
    setTimeout(function(){ if(overlay.parentNode) overlay.remove(); }, reduced ? 0 : 410);
  };
}

function closeCertificateOverlay() {
  if(window.certOverlayCloseHandler) {
    window.certOverlayCloseHandler();
  }
}




// Mobile navigation
(function(){
  var toggle=document.querySelector('.nav-toggle');
  var nav=document.getElementById('site-nav');
  if(!toggle||!nav) return;
  function setOpen(open){
    nav.classList.toggle('is-open',open);
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open?'Close navigation':'Open navigation');
  }
  toggle.addEventListener('click',function(){setOpen(!nav.classList.contains('is-open'));});
  nav.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){setOpen(false);});});
  document.addEventListener('keydown',function(e){if(e.key==='Escape') setOpen(false);});
})();

// All Projects filter, with one green pill gliding between chips
(function(){
  var bar=document.querySelector('.filter-bar');
  var chips=document.querySelectorAll('.filter-chip');
  var cards=document.querySelectorAll('#all-projects-grid .card.project');
  var status=document.querySelector('.filter-status');
  if(!bar||!chips.length||!cards.length) return;
  var glide=null;
  // Offset geometry is in local CSS pixels, so html zoom needs no
  // correction and wrapped chips on mobile are handled by offsetTop.
  function moveGlide(instant){
    if(!glide) return;
    var active=bar.querySelector('.filter-chip.is-active');
    if(!active) return;
    if(instant) glide.style.transition='none';
    glide.style.width=active.offsetWidth+'px';
    glide.style.height=active.offsetHeight+'px';
    glide.style.transform='translate('+active.offsetLeft+'px,'+active.offsetTop+'px)';
    if(instant){ void glide.offsetWidth; glide.style.transition=''; }
  }
  function apply(filter){
    var shown=0;
    cards.forEach(function(card){
      var cats=(card.getAttribute('data-category')||'').split(/\s+/).filter(Boolean);
      var show=filter==='all'||cats.indexOf(filter)!==-1;
      card.style.display=show?'':'none';
      if(show) shown++;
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
  apply('all');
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
