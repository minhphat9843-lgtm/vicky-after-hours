'use strict';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const scenes = {
  bar: '吧台',
  drums: '排练室',
  dance: '舞池',
  ride: '摩托夜骑',
  beach: '白天也营业',
  pets: '猫狗值班室',
  reading: '再看一页'
};

const sound = $('#sound');
let audio;

async function enableSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) {
    $('#sound-label').textContent = '音效不可用';
    return false;
  }
  try {
    audio ??= new Audio();
    await audio.resume();
    sound.setAttribute('aria-pressed', 'true');
    $('#sound-label').textContent = '音效开';
    return true;
  } catch {
    $('#sound-label').textContent = '音效不可用';
    return false;
  }
}

sound.addEventListener('click', async () => {
  if (sound.getAttribute('aria-pressed') === 'true') {
    sound.setAttribute('aria-pressed', 'false');
    $('#sound-label').textContent = '音效关';
    if (audio) await audio.suspend();
  } else if (await enableSound()) {
    playCue('bell');
  }
});

function tone(start, from, to, duration, volume, type = 'sine') {
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  envelope.gain.setValueAtTime(.001, start);
  envelope.gain.linearRampToValueAtTime(volume, start + .008);
  envelope.gain.exponentialRampToValueAtTime(.001, start + duration);
  oscillator.connect(envelope).connect(audio.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + .012);
}

function playCue(name) {
  if (!audio || audio.state !== 'running' || sound.getAttribute('aria-pressed') !== 'true') return;
  const t = audio.currentTime + .02;
  switch (name) {
    case 'bar':
      [0, .07, .14].forEach((time, index) => tone(t + time, 1950 + index * 510, 1150, .08, .055, 'triangle'));
      break;
    case 'drums':
      [0, .13, .26, .39].forEach(time => tone(t + time, 980, 320, .06, .073, 'triangle'));
      break;
    case 'dance':
      [0, .24, .48, .72].forEach((time, index) => {
        tone(t + time, 115, 47, .19, .17);
        tone(t + time + .11, 70 + index * 6, 44, .11, .06, 'triangle');
      });
      break;
    case 'bell':
      tone(t, 1040, 970, .35, .092);
      tone(t + .02, 1555, 1480, .23, .044, 'triangle');
      break;
    case 'door':
      tone(t, 170, 63, .13, .11, 'triangle');
      break;
  }
}

function animateClass(element, name) {
  element.classList.remove(name);
  void element.offsetWidth;
  element.classList.add(name);
}

function jumpTo(id) {
  const target = document.getElementById(id);
  target.tabIndex = -1;
  target.focus({ preventScroll: true });
  target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

const intro = $('#intro');
const film = $('#opening-film');
const arrivalControls = $('.arrival-controls');
const arrivalPlay = $('#arrival-play');
const arrivalSound = $('#arrival-sound');
const arrivalSkip = $('#arrival-skip');
// The prop reaches the lens just before the final black frames.
const lensImpact = 11.17;
let arrivalFrame;

function openIntro(arrival = false) {
  intro.classList.toggle('is-arrival', arrival);
  arrivalControls.hidden = !arrival;
  arrivalPlay.hidden = true;
  film.controls = !arrival;
  film.muted = false;
  intro.showModal();
  film.currentTime = 0;
  playCue('door');
  animateClass($('#door'), 'opening');
  if (arrival) {
    arrivalSkip.focus({ preventScroll: true });
    watchArrivalFrame();
    playArrival();
  } else {
    film.play().catch(() => {});
  }
}

async function playArrival() {
  try {
    await film.play();
  } catch (error) {
    if (!intro.open || !intro.classList.contains('is-arrival') || intro.classList.contains('is-handoff')) return;
    if (error.name !== 'NotAllowedError') {
      finishArrival();
      return;
    }
    film.muted = true;
    try {
      await film.play();
    } catch {
      if (intro.open && intro.classList.contains('is-arrival')) arrivalPlay.hidden = false;
    }
  }
}

function finishArrival() {
  if (!intro.open || !intro.classList.contains('is-arrival') || intro.classList.contains('is-handoff')) return;
  window.scrollTo({ top: 0, behavior: 'instant' });
  intro.classList.add('is-handoff');
  arrivalControls.hidden = true;
  animateClass($('#hero-npc'), 'is-speaking');
  const reveal = intro.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: reducedMotion.matches ? 0 : 480,
    easing: 'cubic-bezier(.22,.61,.36,1)',
    fill: 'forwards'
  });
  reveal.finished.then(() => {
    if (intro.classList.contains('is-handoff')) {
      intro.close();
      $('#title').focus({ preventScroll: true });
    }
    reveal.cancel();
  });
}

function watchArrivalFrame() {
  if (!film.requestVideoFrameCallback) return;
  arrivalFrame = film.requestVideoFrameCallback((_, frame) => {
    arrivalFrame = undefined;
    if (!intro.open || !intro.classList.contains('is-arrival') || intro.classList.contains('is-handoff')) return;
    if (frame.mediaTime >= lensImpact) finishArrival();
    else watchArrivalFrame();
  });
}

$('#open-intro').addEventListener('click', () => openIntro());
$('#replay').addEventListener('click', () => openIntro());
arrivalPlay.addEventListener('click', () => {
  arrivalPlay.hidden = true;
  playArrival();
});
arrivalSkip.addEventListener('click', finishArrival);
arrivalSound.addEventListener('click', () => {
  film.muted = !film.muted;
  if (film.paused && !film.ended) playArrival();
});
film.addEventListener('volumechange', () => {
  arrivalSound.textContent = film.muted ? '开启片头声音' : '关闭片头声音';
});
intro.addEventListener('cancel', event => {
  if (!intro.classList.contains('is-arrival')) return;
  event.preventDefault();
  finishArrival();
});
intro.addEventListener('close', () => {
  if (intro.open) return;
  if (arrivalFrame !== undefined) film.cancelVideoFrameCallback(arrivalFrame);
  arrivalFrame = undefined;
  film.pause();
  arrivalControls.hidden = true;
  intro.classList.remove('is-arrival','is-handoff');
});
film.addEventListener('ended', finishArrival);
film.addEventListener('error', finishArrival);
film.addEventListener('timeupdate', () => {
  $('#intro-name').classList.toggle('visible', film.currentTime >= 4.02 && film.currentTime < 4.98);
  if (!film.requestVideoFrameCallback && film.currentTime >= lensImpact) finishArrival();
});
$('#go-lost').addEventListener('click', () => {
  intro.close();
  jumpTo('lost');
});

if (!reducedMotion.matches) {
  // Only the initial document load starts the intro. In-page links still jump directly.
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  window.scrollTo({ top: 0, behavior: 'instant' });
  openIntro(true);
}

const comics = {
  bar: { caption: '吧台 · 手停，眼神先到', impact: 'CLINK!', from: 1.78, to: 2.44 },
  drums: { caption: '排练室 · 四拍之后再说话', impact: 'TACK!', from: 1.48, to: 2.16 },
  dance: { asset: 'comic-crowd-dance', caption: '舞池 · 跟着人群摇摆', impact: '' },
  ride: { asset: 'comic-ride-motion', caption: '摩托夜骑 · 路灯亮了', impact: 'VRRM!', from: 1.62, to: 2.22 },
  beach: { asset: 'comic-beach-swim', caption: '白天也营业 · 海边晒太阳', impact: '呼——', from: 1.92, to: 2.56 },
  pets: { caption: '猫狗值班室 · 自拍和挠下巴', impact: '咔嚓！', from: 0.92, to: 1.44 },
  reading: { caption: '再看一页 · 打烊后的翻页声', impact: '沙——', from: 1.81, to: 2.29 },
  kd: { asset: 'comic-kd-claim-bubbles', caption: '杜兰特走进失物招领处，拿起 35 号球衣', impact: '' }
};

function makeComic(key) {
  const details = comics[key];
  const panel = $('#comic-player').content.firstElementChild.cloneNode(true);
  const video = panel.querySelector('video');
  const hit = panel.querySelector('.comic-hit');
  const asset = 'assets/' + (details.asset ?? 'comic-' + key);
  video.src = asset + '.mp4';
  video.poster = asset + '.jpg';
  video.setAttribute('aria-label', details.caption + '，4 秒动态漫画');
  hit.textContent = details.impact;
  panel.querySelector('figcaption span').textContent = details.caption + ' · 4 秒动态漫画';
  panel.querySelector('.comic-replay').addEventListener('click', () => {
    video.currentTime = 0;
    video.play().catch(() => {});
  });
  video.addEventListener('timeupdate', () => {
    const isImpact = video.currentTime >= details.from && video.currentTime < details.to;
    hit.classList.toggle('is-hitting', isImpact);
  });
  return panel;
}

function playComic(panel) {
  const video = panel.querySelector('video');
  video.muted = sound.getAttribute('aria-pressed') !== 'true';
  if (!reducedMotion.matches) video.play().catch(() => {});
}

const sceneDialog = $('#scene-dialog');
const sceneContent = $('#scene-content');
const visited = new Set();
const items = $$('[data-object]');
const jersey = $('#jersey');
const discovery = $('#discovery');
let pendingProfile;
let rhythmTimers = [];

const counterArrival = new IntersectionObserver(([entry], observer) => {
  if (entry.intersectionRatio < .5) return;
  observer.disconnect();
  if (reducedMotion.matches) return;
  items.forEach((item, index) => {
    item.animate([
      { boxShadow: '0 0 0 #ffb56f00', borderColor: '#8f5d46' },
      { boxShadow: '0 0 16px #ffb56f72', borderColor: '#ffc692', backgroundColor: '#664130' },
      { boxShadow: '0 0 0 #ffb56f00', borderColor: '#8f5d46' }
    ], { duration: 430, delay: index * 94, easing: 'ease-out' });
  });
}, { threshold: .5 });

$('#go-counter').addEventListener('click', () => {
  counterArrival.observe($('#counter'));
});

function showDiscoveryCount() {
  discovery.textContent = '已找到 ' + visited.size + ' / ' + items.length + ' 件失物';
}

showDiscoveryCount();

function showProfile(key) {
  const template = document.getElementById('profile-' + key);
  $('#dialog-title').textContent = scenes[key];
  sceneContent.dataset.profile = key;
  sceneContent.replaceChildren(template.content.cloneNode(true));
  const comic = makeComic(key);
  sceneContent.querySelector('.profile-title').after(comic);
  sceneDialog.showModal();
  sceneDialog.scrollTop = 0;
  playComic(comic);
}

$('#back-to-counter').addEventListener('click', () => sceneDialog.close());
sceneDialog.addEventListener('close', () => {
  sceneContent.querySelector('video')?.pause();
  rhythmTimers.forEach(clearTimeout);
  rhythmTimers = [];
});

items.forEach(button => {
  button.addEventListener('click', () => {
    const key = button.dataset.object;
    items.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    visited.add(key);
    if (visited.size === items.length && jersey.hidden) {
      jersey.hidden = false;
      discovery.textContent = '柜台铃响了。有人来领一件 35 号球衣。';
      playCue('bell');
    } else {
      if (visited.size < items.length) {
        showDiscoveryCount();
      }
      playCue(key);
    }

    clearTimeout(pendingProfile);
    if (reducedMotion.matches) {
      showProfile(key);
      return;
    }
    button.querySelector('.prop').animate([
      { translate: '0 0', scale: 1 },
      { translate: '0 -14px', scale: 1.24 },
      { translate: '0 0', scale: 1 }
    ], { duration: 290, easing: 'ease-out' });
    pendingProfile = setTimeout(() => showProfile(key), 245);
  });
});

const barSteps = [
  '量酒器像一个小沙漏。先量好比例，味道才有落点。',
  '加冰，盖紧摇壶。摇的时候，冰块会把酒降温，也会融进一点水。',
  '最后滤掉碎冰，把酒倒进杯里。这时才轮到把杯子推给你。'
];

sceneContent.addEventListener('click', event => {
  const step = event.target.closest('[data-bar-step]');
  if (step) {
    sceneContent.querySelectorAll('[data-bar-step]').forEach(button => {
      button.setAttribute('aria-pressed', String(button === step));
    });
    $('#bar-step-copy').textContent = barSteps[Number(step.dataset.barStep)];
    return;
  }

  const rhythm = event.target.closest('[data-rhythm]');
  if (rhythm) playRhythm(rhythm);
});

async function playRhythm(button) {
  button.disabled = true;
  const canPlay = await enableSound();
  if (!button.isConnected || !sceneDialog.open) return;

  const panel = button.closest('.rhythm');
  const beats = [...panel.querySelectorAll('.beats span')];
  const status = panel.querySelector('.rhythm-status');
  const isDrums = button.dataset.rhythm === 'drums';
  const interval = isDrums ? 420 : 330;
  status.textContent = canPlay ? '正在播放网页节奏示范。' : '音效不可用，仍可跟着灯光数拍。';

  beats.forEach((beat, index) => {
    const handle = setTimeout(() => {
      beats.forEach(item => item.classList.toggle('is-active', item === beat));
      if (!canPlay || audio.state !== 'running') return;
      const t = audio.currentTime + .01;
      if (isDrums) {
        tone(t, index === 0 ? 1250 : 920, 320, .075, .092, 'triangle');
      } else {
        tone(t, 110, 44, .19, .17);
        tone(t + .14, 84, 43, .10, .07, 'triangle');
      }
    }, index * interval);
    rhythmTimers.push(handle);
  });

  rhythmTimers.push(setTimeout(() => {
    beats.forEach(beat => beat.classList.remove('is-active'));
    status.textContent = '示范结束，可以重听。';
    button.disabled = false;
    rhythmTimers = [];
  }, beats.length * interval));
}

const kdDialog = $('#kd-dialog');
const kdFilm = $('#kd-film');
const kdCard = $('#kd-card');
const ending = $('#site-ending');
const kdNext = $('#kd-next');
const kdFooter = kdNext.closest('.kd-footer');
const tagReadingTime = 3000;
let endingTimer;

function showKdFilm() {
  clearTimeout(endingTimer);
  kdCard.hidden = true;
  kdFooter.hidden = false;
  const comic = makeComic('kd');
  comic.querySelector('video').setAttribute('aria-describedby', 'kd-transcript');
  kdFilm.replaceChildren(comic);
  kdDialog.scrollTop = 0;
  playComic(comic);
}

jersey.addEventListener('click', () => {
  clearTimeout(pendingProfile);
  kdDialog.showModal();
  showKdFilm();
});
kdDialog.addEventListener('close', () => {
  clearTimeout(endingTimer);
  kdFilm.querySelector('video')?.pause();
});
kdNext.addEventListener('click', () => {
  kdCard.hidden = false;
  kdFooter.hidden = true;
  kdCard.querySelector('h3').focus({ preventScroll: true });
  kdCard.scrollIntoView({ block: 'nearest' });
  endingTimer = setTimeout(() => {
    if (kdDialog.open && !kdCard.hidden) openEnding();
  }, tagReadingTime);
});

function openEnding() {
  const stamps = items.map(item => {
    const stamp = document.createElement('span');
    stamp.className = 'ending-stamp';
    stamp.append(item.querySelector('.prop').cloneNode(true));
    return stamp;
  });
  $('#ending-stamps').replaceChildren(...stamps);
  kdDialog.close();
  ending.showModal();
  playCue('bell');
}

ending.addEventListener('close', () => {
  jersey.focus({ preventScroll: true });
});

$$('dialog').forEach(dialog => {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
      dialog.close();
    }
  });
});
