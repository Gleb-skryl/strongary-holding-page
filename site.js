(() => {
  'use strict';
  const root = document.documentElement;
  const themePicker = document.querySelector('.theme-picker');
  const themeSummary = themePicker?.querySelector('summary');
  // The visible label is already in the page language.
  const themeName = themePicker?.querySelector('.theme-label')?.textContent || 'Theme';
  function applyTheme(theme, save = false) {
    if (!['mixed', 'light', 'dark'].includes(theme)) theme = 'mixed';
    root.dataset.theme = theme;
    document.querySelectorAll('[data-theme-choice]').forEach(button => {
      const selected = button.dataset.themeChoice === theme;
      button.setAttribute('aria-pressed', String(selected));
      if (selected && themeSummary) {
        const label = button.querySelector('span').textContent;
        themeSummary.setAttribute('aria-label', `${themeName}: ${label}`);
        themeSummary.title = label;
      }
    });
    document.querySelector('[data-theme-icon]')?.setAttribute('href', `#theme-${theme}`);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#101b16' : '#f7f9f5');
    if (save) {
      try { localStorage.setItem('strongary-theme', theme); } catch { /* Still switch this page. */ }
    }
  }
  applyTheme(root.dataset.theme || 'mixed');
  document.querySelectorAll('[data-theme-choice]').forEach(button => {
    button.addEventListener('click', () => {
      applyTheme(button.dataset.themeChoice, true);
      if (themePicker) themePicker.open = false;
      themeSummary?.focus({ preventScroll: true });
    });
  });
  // Theme and language menus: one open at a time, closed by an outside click or Escape.
  const pickers = [...document.querySelectorAll('.theme-picker, .language-picker')];
  pickers.forEach(picker => picker.addEventListener('toggle', () => {
    if (picker.open) pickers.forEach(other => { if (other !== picker) other.open = false; });
  }));
  document.addEventListener('click', event => {
    pickers.forEach(picker => { if (picker.open && !picker.contains(event.target)) picker.open = false; });
  });
  document.addEventListener('keydown', event => {
    const open = pickers.find(picker => picker.open);
    if (event.key === 'Escape' && open) {
      open.open = false;
      open.querySelector('summary')?.focus({ preventScroll: true });
    }
  });
  document.querySelectorAll('[data-language]').forEach(link => {
    link.addEventListener('click', () => { link.hash = location.hash; });
  });

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // Without JS every slide stays readable. Tabs and arrows enhance the same scene.
  const progressTabs = document.querySelector('[data-progress-tabs]');
  if (progressTabs) {
    const gallery = progressTabs.closest('.progress-gallery');
    const controls = gallery.querySelector('[data-gallery-controls]');
    const slides = gallery.querySelector('[data-progress-slides]');
    const caption = gallery.querySelector('[data-gallery-caption]');
    const tabs = [...progressTabs.querySelectorAll('button')];
    const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
    if (tabs.length && panels.every(Boolean)) {
      let selectedIndex = -1;
      function settleGallery() {
        panels.forEach(panel => panel.classList.remove('is-leaving'));
        gallery.dataset.motion = 'idle';
      }
      function selectProgressTab(index, focus = false, direction) {
        const nextIndex = (index + tabs.length) % tabs.length;
        if (nextIndex === selectedIndex) {
          if (focus) tabs[nextIndex].focus({ preventScroll: true });
          return;
        }
        const previousPanel = panels[selectedIndex];
        settleGallery();
        gallery.dataset.direction = direction || (index < selectedIndex ? 'previous' : 'next');
        if (previousPanel && !reducedMotion.matches) {
          previousPanel.classList.add('is-leaving');
          gallery.dataset.motion = 'changing';
        }
        selectedIndex = nextIndex;
        gallery.dataset.activeTab = String(selectedIndex);
        tabs.forEach((tab, i) => {
          tab.setAttribute('aria-selected', String(i === selectedIndex));
          tab.tabIndex = i === selectedIndex ? 0 : -1;
          panels[i].hidden = i !== selectedIndex;
          panels[i].inert = i !== selectedIndex;
          panels[i].setAttribute('aria-hidden', String(i !== selectedIndex));
        });
        caption.textContent = tabs[selectedIndex].getAttribute('aria-label');
        if (focus) tabs[selectedIndex].focus({ preventScroll: true });
      }
      progressTabs.setAttribute('role', 'tablist');
      tabs.forEach((tab, i) => {
        tab.setAttribute('role', 'tab');
        panels[i].setAttribute('role', 'tabpanel');
        panels[i].setAttribute('aria-labelledby', tab.id);
        panels[i].tabIndex = 0;
        panels[i].addEventListener('animationend', event => {
          if (event.animationName === 'gallery-device-out') panels[i].classList.remove('is-leaving');
          if (event.animationName === 'gallery-device-in' && i === selectedIndex) settleGallery();
        });
        tab.addEventListener('click', () => selectProgressTab(i));
        tab.addEventListener('keydown', event => {
          const next = event.key === 'ArrowRight' ? (i + 1) % tabs.length
            : event.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length
            : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : null;
          if (next === null) return;
          event.preventDefault();
          selectProgressTab(next, true, event.key === 'ArrowLeft' || event.key === 'Home' ? 'previous' : 'next');
        });
      });
      gallery.querySelector('[data-gallery-prev]').addEventListener('click', () => selectProgressTab(selectedIndex - 1));
      gallery.querySelector('[data-gallery-next]').addEventListener('click', () => selectProgressTab(selectedIndex + 1));
      // Horizontal gestures change slides; vertical gestures keep normal page scrolling.
      let touchStart = null;
      let suppressClickUntil = 0;
      slides.addEventListener('touchstart', event => {
        touchStart = event.touches.length === 1
          ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
      }, { passive: true });
      slides.addEventListener('touchend', event => {
        if (!touchStart || event.touches.length) { touchStart = null; return; }
        const touch = event.changedTouches[0];
        const dx = touch.clientX - touchStart.x;
        const dy = touch.clientY - touchStart.y;
        touchStart = null;
        if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        selectProgressTab(selectedIndex + (dx < 0 ? 1 : -1));
        suppressClickUntil = event.timeStamp + 450;
      }, { passive: true });
      slides.addEventListener('touchcancel', () => { touchStart = null; }, { passive: true });
      slides.addEventListener('click', event => {
        if (event.timeStamp > suppressClickUntil) return;
        event.preventDefault();
        event.stopPropagation();
      }, true);
      selectProgressTab(0);
      reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) settleGallery();
      });
      gallery.classList.add('is-enhanced');
      progressTabs.hidden = false;
      controls.hidden = false;
    }
  }
  const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

  // Native dialog gives keyboard users focus containment, Escape and focus return.
  const dialog = document.getElementById('zoom-dialog');
  const zoomImage = document.getElementById('zoom-image');
  const zoomCaption = document.getElementById('zoom-caption');
  if (dialog && typeof dialog.showModal === 'function') {
    let opener;
    document.querySelectorAll('[data-zoom]').forEach(link => {
      link.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        const caption = link.querySelector('img')?.alt || link.dataset.caption || 'Strongary';
        zoomImage.src = link.href;
        zoomImage.alt = caption;
        zoomCaption.textContent = caption;
        dialog.showModal();
        document.body.classList.add('modal-open');
      });
    });
    dialog.querySelector('.zoom-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', event => {
      const box = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom)) dialog.close();
    });
    dialog.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      zoomImage.removeAttribute('src');
      opener?.focus({ preventScroll: true });
    });
  }

  if ('IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting || reducedMotion.matches) {
          entry.target.classList.add('is-visible');
        } else if (entry.boundingClientRect.top > innerHeight + 40) {
          // Replay only after the scene has fully left below the viewport.
          // Visible content and anything above the reader are never hidden.
          entry.target.classList.add('will-reveal');
          entry.target.classList.remove('is-visible');
        }
      });
    }, { threshold: .08, rootMargin: '0px 0px 160px 0px' });
    document.querySelectorAll('[data-reveal]').forEach(node => {
      // Never hide content already in view; keep all content visible without JS.
      if (!reducedMotion.matches && node.getBoundingClientRect().top > innerHeight) node.classList.add('will-reveal');
      revealObserver.observe(node);
    });
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) document.querySelectorAll('.will-reveal').forEach(node => node.classList.add('is-visible'));
    });
  }

  const heroStage = document.querySelector('.hero-stage');
  const intakeStage = document.querySelector('[data-parallax]');
  const scrollScenes = [...document.querySelectorAll('[data-scroll-scene]')];
  const progressBar = document.querySelector('.reading-progress');
  const nativeScrollMotion = CSS.supports('animation-timeline: view()') && CSS.supports('view-timeline-name: --hero-motion');
  const navSections = [...document.querySelectorAll('main > section[id]')];
  const navLinks = [...document.querySelectorAll('.main-nav a')];
  const siteHeader = document.querySelector('.site-header');
  const mainNav = document.querySelector('.main-nav');
  let scheduled = false;
  let layoutDirty = true;
  let height = 0;
  let pageHeight = 0;
  let sceneBounds = [];
  let sectionBounds = [];
  let currentSection = null;
  let lastScrollY = scrollY;
  let scrollDirection = 0;
  let directionalDistance = 0;
  let headerCompact = false;
  function measureLayout() {
    // Read layout together, only after content or viewport geometry changes.
    const y = scrollY;
    height = innerHeight;
    pageHeight = root.scrollHeight - height;
    sceneBounds = nativeScrollMotion ? [] : [[heroStage, '--hero-shift'], [intakeStage, '--drift'], ...scrollScenes.map(node => [node, '--scene-progress'])]
      .filter(([node]) => node)
      .map(([node, property]) => {
        const rect = node.getBoundingClientRect();
        return { node, property, top: rect.top + y, height: rect.height };
      });
    sectionBounds = navSections.map(section => ({ hash: `#${section.id}`, top: section.getBoundingClientRect().top + y }));
    if (siteHeader && mainNav) {
      const collapse = Math.max(0, mainNav.getBoundingClientRect().top - siteHeader.getBoundingClientRect().top - 8);
      siteHeader.style.setProperty('--header-collapse', `${collapse}px`);
    }
    layoutDirty = false;
  }
  function updateScroll() {
    scheduled = false;
    if (layoutDirty) measureLayout();
    const y = scrollY;
    if (siteHeader) {
      const delta = y - lastScrollY;
      const direction = Math.sign(delta);
      let compact = headerCompact;
      if (y < 140) {
        compact = false;
        directionalDistance = 0;
      } else if (direction) {
        directionalDistance = direction === scrollDirection ? directionalDistance + Math.abs(delta) : Math.abs(delta);
        if (directionalDistance > 20) compact = direction > 0;
      }
      if (direction) scrollDirection = direction;
      lastScrollY = y;
      if (compact !== headerCompact) {
        headerCompact = compact;
        siteHeader.dataset.compact = String(compact);
      }
    }
    if (progressBar && (!nativeScrollMotion || reducedMotion.matches)) {
      progressBar.style.transform = `scaleX(${pageHeight > 0 ? clamp(y / pageHeight) : 0})`;
    }
    if (!nativeScrollMotion && !reducedMotion.matches) {
      sceneBounds.forEach(scene => {
        const top = scene.top - y;
        if (top + scene.height > 0 && top < height) {
          scene.node.style.setProperty(scene.property, clamp((height - top) / (height + scene.height)));
        }
      });
    }
    let current = '';
    sectionBounds.forEach(section => { if (section.top <= y + height * .35) current = section.hash; });
    // Planning belongs to the training chapter and has no separate navigation item.
    if (current === '#plan') current = '#training';
    if (current !== currentSection) {
      navLinks.forEach(link => {
        if (link.hash === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
      currentSection = current;
    }
  }
  function requestUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updateScroll);
  }
  function invalidateLayout() {
    layoutDirty = true;
    requestUpdate();
  }
  addEventListener('scroll', requestUpdate, { passive: true });
  addEventListener('resize', invalidateLayout, { passive: true });
  addEventListener('pageshow', invalidateLayout);
  reducedMotion.addEventListener('change', requestUpdate);
  if ('ResizeObserver' in window) new ResizeObserver(invalidateLayout).observe(document.body);
  document.fonts?.ready.then(invalidateLayout);
  updateScroll();
})();
