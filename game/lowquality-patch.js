/* NRC 低内存补丁 — 在游戏主脚本之前注入。默认 Low 画质 + 内存上限 */
(function () {
  'use strict';
  // 1) 默认画质设为游戏内置的 Low 档（pr 0.8 / drawDist 550 / lod 0.6）
  //    仅在用户从未主动选过画质时设置，尊重用户后续切换。
  try {
    if (localStorage.getItem('nrc_gfx_quality_userset') !== '1') {
      localStorage.setItem('nrc_gfx_quality', 'low');
    }
  } catch (e) {}

  // 2) 记录用户手动切换（游戏写 nrc_gfx_quality 时我们后面不拦截；此标记供将来扩展）
  window.NRC_GFX_DEFAULT = 'low';

  // 3) 覆盖设备像素比上限——高分屏是内存爆炸主因
  try {
    if (!window.__nrcDprPatched) {
      window.__nrcDprPatched = true;
      var dprDesc = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
      if (dprDesc && dprDesc.configurable) {
        Object.defineProperty(window, 'devicePixelRatio', {
          configurable: true,
          get: function () { return Math.min(dprDesc.get.call(window), 1); }
        });
      }
    }
  } catch (e) {}

  // 4) patch THREE.WebGLRenderer：关抗锯齿 + 强制低 pixelRatio + 关阴影
  //    three.js 在本补丁之后的 script 才加载，所以用定时器/属性拦截等待 THREE 就绪。
  function patchThree() {
    if (!window.THREE || !THREE.WebGLRenderer || window.__nrcRendererPatched) return false;
    window.__nrcRendererPatched = true;
    var Orig = THREE.WebGLRenderer;
    function Patched(params) {
      params = params || {};
      params.antialias = false;              // 关 MSAA，显存大幅下降
      params.powerPreference = 'low-power';
      params.preserveDrawingBuffer = false;
      var r = new Orig(params);
      // 强制渲染分辨率系数：Low 档 0.8，再压到 0.7
      var origSPR = r.setPixelRatio.bind(r);
      r.setPixelRatio = function (v) { return origSPR(Math.min(v || 1, 0.7)); };
      origSPR(0.7);
      // 关阴影贴图（省大块显存）
      try { if (r.shadowMap) r.shadowMap.enabled = false; } catch (e) {}
      try { r.capabilities.maxTextureSize = Math.min(r.capabilities.maxTextureSize, 2048); } catch (e) {}
      return r;
    }
    Patched.prototype = Orig.prototype;
    Object.setPrototypeOf(Patched, Orig);
    THREE.WebGLRenderer = Patched;
    return true;
  }
  // three.js 先于本补丁？standalone 里内联 three 在补丁之前，直接 patch；
  // 分体版 three 用 src 加载，可能在补丁后 —— 轮询直到拿到 THREE。
  var tries = 0;
  var iv = setInterval(function () {
    if (patchThree() || ++tries > 300) clearInterval(iv); // 最多 ~3s
  }, 10);
  patchThree();
})();
