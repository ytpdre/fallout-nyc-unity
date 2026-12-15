/* =====================================================================
 * 移动端触控层（外挂式，零修改游戏本体）
 * 原理：直接操作游戏暴露的全局 G.input（keys/pressed/mouse），
 *       以及合成 mousedown/up 触发游戏的鼠标键处理。
 * 摇杆=移动，右半屏拖动=视角，按钮=跳/交互/开火/瞄准/装弹/跑/开发者菜单。
 * ===================================================================== */
(function () {
  'use strict';

  // 仅在触摸设备启用
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (!isTouch) return;

  let G = null;
  // 等 G.input 出现（游戏初始化后）
  const waitForGame = setInterval(() => {
    if (window.G && window.G.input && window.G.input.keys) {
      G = window.G;
      clearInterval(waitForGame);
      init();
    }
  }, 200);
  // 兜底超时
  setTimeout(() => clearInterval(waitForGame), 30000);

  function keyDown(code) {
    const I = G.input;
    if (!I.keys[code]) I.pressed[code] = true;
    I.keys[code] = true;
  }
  function keyUp(code) {
    const I = G.input;
    I.keys[code] = false;
    I.released[code] = true;
  }
  function tapKey(code, ms) {
    keyDown(code);
    setTimeout(() => keyUp(code), ms || 90);
  }

  function inPlay() { return G && G.state === 'play'; }

  function init() {
    // ---- 构建 UI ----
    const layer = document.createElement('div');
    layer.id = 'tc-layer';
    layer.innerHTML = `
      <div id="tc-look"></div>
      <div id="tc-bar">
        <div class="tc-chip" id="tc-state">触控已启用</div>
        <div class="tc-chip" id="tc-gfx">画质: 低</div>
        <div class="tc-chip" id="tc-devbtn">⚙ 开发者</div>
      </div>
      <div id="tc-stick"><div class="base"></div><div class="knob"></div></div>
      <div id="tc-actions">
        <div class="tc-btn lg" id="tc-fire">开火</div>
        <div class="tc-btn sm" id="tc-aim">瞄准</div>
        <div class="tc-btn sm" id="tc-jump">跳</div>
        <div class="tc-btn sm" id="tc-use">交互</div>
        <div class="tc-btn sm" id="tc-reload">装弹</div>
        <div class="tc-btn sm" id="tc-sprint">疾跑</div>
      </div>
      <div id="tc-hint">点击「新游戏」开始 · 左侧摇杆移动 · 右侧滑动视角</div>
    `;
    document.body.appendChild(layer);

    const stick = layer.querySelector('#tc-stick');
    const knob = stick.querySelector('.knob');
    const look = layer.querySelector('#tc-look');
    const hint = layer.querySelector('#tc-hint');
    const stateChip = layer.querySelector('#tc-state');

    // ---- 状态显示控制 ----
    setInterval(() => {
      const play = inPlay();
      layer.classList.toggle('on', play);
      if (play) hint.style.display = 'none';
      else {
        // 标题/加载页给个轻提示
        hint.style.display = 'block';
        stateChip.textContent = G.state ? ('状态: ' + G.state) : '触控已启用';
      }
    }, 400);

    // ---- 虚拟摇杆 ----
    let stickId = null, sx = 0, sy = 0;
    const R = 40;
    function stickMove(dx, dy) {
      const len = Math.hypot(dx, dy) || 1;
      const cl = Math.min(len, R);
      const nx = dx / len * cl, ny = dy / len * cl;
      knob.style.transform = `translate(${nx}px,${ny}px)`;
      // 归一化方向
      const hx = nx / R, hy = ny / R;
      setMove('KeyA', hx < -0.28);
      setMove('KeyD', hx > 0.28);
      setMove('KeyW', hy < -0.28);
      setMove('KeyS', hy > 0.28);
    }
    function setMove(code, on) { if (on) keyDown(code); else keyUp(code); }
    function stickReset() {
      stickId = null; sx = 0; sy = 0;
      knob.style.transform = 'translate(0,0)';
      ['KeyW','KeyA','KeyS','KeyD'].forEach(c => keyUp(c));
    }
    stick.addEventListener('pointerdown', e => {
      if (!inPlay()) return;
      e.preventDefault();
      stickId = e.pointerId;
      const r = stick.getBoundingClientRect();
      sx = r.left + r.width / 2; sy = r.top + r.height / 2;
      stick.setPointerCapture(e.pointerId);
      stickMove(e.clientX - sx, e.clientY - sy);
    });
    stick.addEventListener('pointermove', e => {
      if (e.pointerId !== stickId) return;
      e.preventDefault();
      stickMove(e.clientX - sx, e.clientY - sy);
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(ev =>
      stick.addEventListener(ev, e => { if (e.pointerId === stickId) stickReset(); })
    );

    // ---- 视角拖动（右半屏）----
    let lookId = null, lx = 0, ly = 0;
    look.addEventListener('pointerdown', e => {
      if (!inPlay()) return;
      e.preventDefault();
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
      look.setPointerCapture(e.pointerId);
    });
    look.addEventListener('pointermove', e => {
      if (e.pointerId !== lookId) return;
      e.preventDefault();
      const dx = e.clientX - lx, dy = e.clientY - ly;
      lx = e.clientX; ly = e.clientY;
      const I = G.input;
      I.mouse.dx += dx * 1.6;
      I.mouse.dy += dy * 1.6;
    });
    ['pointerup','pointercancel','lostpointercapture'].forEach(ev =>
      look.addEventListener(ev, e => { if (e.pointerId === lookId) lookId = null; })
    );

    // ---- 动作按钮 ----
    function holdBtn(id, code) {
      const b = layer.querySelector(id);
      const down = e => { e.preventDefault(); if (!inPlay()) return; b.classList.add('press'); keyDown(code); };
      const up = e => { e.preventDefault(); b.classList.remove('press'); keyUp(code); };
      b.addEventListener('pointerdown', down);
      ['pointerup','pointercancel','lostpointercapture'].forEach(ev => b.addEventListener(ev, up));
    }
    holdBtn('#tc-fire', 'Mouse0');   // 开火（鼠标左键）
    holdBtn('#tc-aim', 'Mouse2');    // 瞄准（鼠标右键）
    holdBtn('#tc-sprint', 'ShiftLeft'); // 疾跑

    function tapBtn(id, code) {
      const b = layer.querySelector(id);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); if (!inPlay()) return;
        b.classList.add('press');
        tapKey(code, 100);
        setTimeout(() => b.classList.remove('press'), 120);
      });
    }
    tapBtn('#tc-jump', 'Space');     // 跳
    tapBtn('#tc-use', 'KeyE');       // 交互
    tapBtn('#tc-reload', 'KeyR');    // 装弹

    // ---- 画质切换（低→中→高，默认低）----
    const gfxBtn = layer.querySelector('#tc-gfx');
    const qOrder = ['low', 'medium', 'high'];
    const qLabel = { low: '低', medium: '中', high: '高' };
    let qIdx = 0;
    function applyQuality(q, remember) {
      try {
        if (G.renderPerf && G.renderPerf.setQuality) G.renderPerf.setQuality(q, { instant: true });
      } catch (e) {}
      try { localStorage.setItem('nrc_gfx_quality', q); } catch (e) {}
      if (remember) { try { localStorage.setItem('nrc_gfx_quality_userset', '1'); } catch (e) {} }
      qIdx = qOrder.indexOf(q); if (qIdx < 0) qIdx = 0;
      gfxBtn.textContent = '画质: ' + qLabel[q];
    }
    // 启动时按实际存档画质显示
    try {
      const cur = localStorage.getItem('nrc_gfx_quality');
      if (cur && qOrder.indexOf(cur) >= 0) qIdx = qOrder.indexOf(cur);
    } catch (e) {}
    gfxBtn.textContent = '画质: ' + qLabel[qOrder[qIdx]];
    gfxBtn.addEventListener('pointerdown', e => {
      e.preventDefault();
      qIdx = (qIdx + 1) % qOrder.length;
      applyQuality(qOrder[qIdx], true);
    });

    // ---- 开发者菜单（P 键）----
    layer.querySelector('#tc-devbtn').addEventListener('pointerdown', e => {
      e.preventDefault();
      tapKey('KeyP', 110);
    });

    // 双击摇杆区 = 切换开发者面板可见性提示
    // （实际面板由游戏 G.cheatMenu 管理，P 键已可唤起）

    console.log('[touch] 移动端触控层已加载，G.input 已接管');
  }
})();
