/**
 * 梦幻冰雪银河 · 3D 粒子圣诞树贺卡
 * 零构建纯前端实现 (Three.js + 自定义 GLSL 粒子着色器 + 阻尼轨道控制 + URL 定制分享)
 */
(function () {
  'use strict';

  if (!window.THREE) {
    return;
  }

  // ==================== 默认祝福配置与预设 ====================
  var DEFAULTS = {
    to: '亲爱的朋友',
    msg: '愿这棵由星尘与雪光织就的圣诞树，为你照亮岁末的温柔与惊喜。\n愿新的一年，所念皆如愿，万事胜意，圣诞快乐！',
    from: '你的朋友'
  };

  var PRESET_MESSAGES = [
    '愿这棵由星尘与雪光织就的圣诞树，为你照亮岁末的温柔与惊喜。\n愿新的一年，所念皆如愿，万事胜意，圣诞快乐！',
    '感谢这一年里的陪伴与温暖，把这片漫天星河和冬日初雪送给你。\n愿你平安喜乐，眼里永远有光，圣诞快乐！',
    '雪落成诗，星河为礼。\n愿此刻的温柔与浪漫常伴你左右，Merry Christmas!'
  ];

  // ==================== 状态管理 ====================
  var state = {
    to: DEFAULTS.to,
    msg: DEFAULTS.msg,
    from: DEFAULTS.from,
    opened: false,
    isTreeMode: false, // 初始为星尘银河，点击开启后汇聚成树
    morphCurrent: 0.0,
    morphTarget: 0.0,
    isCardCollapsed: false
  };

  var musicBox = window.CrystalMusicBox ? new window.CrystalMusicBox() : null;

  // ==================== DOM 引用 ====================
  var els = {
    container: document.getElementById('canvas-container'),
    introOverlay: document.getElementById('intro-overlay'),
    introRecipient: document.getElementById('intro-recipient'),
    introFromHint: document.getElementById('intro-from-hint'),
    btnOpenCard: document.getElementById('btn-open-card'),
    topControls: document.getElementById('top-controls'),
    btnMorph: document.getElementById('btn-morph'),
    morphIcon: document.getElementById('morph-icon'),
    morphLabel: document.getElementById('morph-label'),
    btnMusic: document.getElementById('btn-music'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),
    btnCustomize: document.getElementById('btn-customize'),
    greetingWrapper: document.getElementById('greeting-wrapper'),
    greetingCard: document.getElementById('greeting-card'),
    btnCollapseGreeting: document.getElementById('btn-collapse-greeting'),
    btnExpandGreeting: document.getElementById('btn-expand-greeting'),
    cardRecipient: document.getElementById('card-recipient'),
    cardMessage: document.getElementById('card-message'),
    cardSender: document.getElementById('card-sender'),
    customizeModal: document.getElementById('customize-modal'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    customizeForm: document.getElementById('customize-form'),
    inputTo: document.getElementById('input-to'),
    inputMsg: document.getElementById('input-msg'),
    inputFrom: document.getElementById('input-from'),
    btnPreviewCard: document.getElementById('btn-preview-card'),
    toast: document.getElementById('toast')
  };

  // ==================== URL 参数解析与渲染 ====================
  function loadParamsFromUrl() {
    var params = new URLSearchParams(window.location.search);
    var to = (params.get('to') || '').trim();
    var msg = (params.get('msg') || '').trim();
    var from = (params.get('from') || '').trim();

    if (to) state.to = to;
    if (msg) state.msg = msg;
    if (from) state.from = from;

    applyGreetingToDOM(Boolean(from));
  }

  function applyGreetingToDOM(hasCustomFrom) {
    els.introRecipient.textContent = state.to;
    els.cardRecipient.textContent = state.to;
    els.cardMessage.textContent = state.msg;
    els.cardSender.textContent = state.from;

    if (hasCustomFrom && state.from !== DEFAULTS.from) {
      els.introFromHint.textContent = '来自「' + state.from + '」的冬日祝福，轻触开启专属圣诞树';
    } else {
      els.introFromHint.textContent = '轻触下方星芒，汇聚专属你的 3D 冰雪圣诞树';
    }

    document.title = '送给 ' + state.to + ' 的冬日星光 · 3D 粒子圣诞树贺卡';
  }

  function buildShareUrl(to, msg, from) {
    var url = new URL(window.location.href);
    url.search = '';
    if (to) url.searchParams.set('to', to);
    if (msg) url.searchParams.set('msg', msg);
    if (from) url.searchParams.set('from', from);
    return url.toString();
  }

  var toastTimer = null;
  function showToast(text) {
    els.toast.textContent = text;
    els.toast.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.classList.add('hidden');
    }, 2800);
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
    } catch (e) {
      // ignore
    }
    document.body.removeChild(ta);
  }

  // ==================== Three.js 3D 冰雪银河场景 ====================
  var isMobile = window.innerWidth < 768;
  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x040b1c, 0.015);

  var camera = new THREE.PerspectiveCamera(
    isMobile ? 54 : 46,
    window.innerWidth / window.innerHeight,
    0.1,
    220
  );

  var renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 0);
  els.container.appendChild(renderer.domElement);

  // 场景总容器（支持轻微呼吸与整体自转）
  var treeGroup = new THREE.Group();
  scene.add(treeGroup);

  // ---------- 1. 生成柔和星芒光晕纹理 ----------
  function createStarFlareTexture() {
    var size = 256;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    var cx = size / 2;
    var cy = size / 2;

    // 柔和外光晕
    var rad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
    rad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    rad.addColorStop(0.16, 'rgba(224, 242, 254, 0.92)');
    rad.addColorStop(0.42, 'rgba(125, 211, 252, 0.35)');
    rad.addColorStop(0.72, 'rgba(196, 181, 253, 0.1)');
    rad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, size, size);

    // 十字八芒冰晶射线
    function drawRay(angle, length, width, alpha) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      var grad = ctx.createLinearGradient(-length, 0, length, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.42, 'rgba(224,242,254,' + (alpha * 0.55) + ')');
      grad.addColorStop(0.5, 'rgba(255,255,255,' + alpha + ')');
      grad.addColorStop(0.58, 'rgba(224,242,254,' + (alpha * 0.55) + ')');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, length, width, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawRay(0, 118, 3.8, 0.95);
    drawRay(Math.PI / 2, 118, 3.8, 0.95);
    drawRay(Math.PI / 4, 72, 2.2, 0.6);
    drawRay(-Math.PI / 4, 72, 2.2, 0.6);

    var tex = new THREE.CanvasTexture(canvas);
    tex.needsUpdate = true;
    return tex;
  }

  // ---------- 2. 梦幻冰雪银河调色板（高饱和冷色调，避免叠加泛白刺眼） ----------
  var PALETTE = [
    new THREE.Color('#1d4ed8'), // 0: 深邃冰川蓝（树心纵深）
    new THREE.Color('#2563eb'), // 1: 宝石星蓝
    new THREE.Color('#0284c7'), // 2: 冰海深青蓝
    new THREE.Color('#38bdf8'), // 3: 清透冰蓝
    new THREE.Color('#06b6d4'), // 4: 极光青
    new THREE.Color('#7c3aed'), // 5: 深邃星云紫
    new THREE.Color('#a78bfa'), // 6: 梦幻淡紫
    new THREE.Color('#bae6fd')  // 7: 极少量冷银点缀
  ];

  // ---------- 3. 主粒子圣诞树 + 星河变形系统 ----------
  var TREE_COUNT = isMobile ? 5800 : 8800;
  var TREE_HEIGHT = 12.2;
  var TREE_BASE_Y = -5.6;

  var treeGeo = new THREE.BufferGeometry();
  var treePositions = new Float32Array(TREE_COUNT * 3);
  var galaxyPositions = new Float32Array(TREE_COUNT * 3);
  var colors = new Float32Array(TREE_COUNT * 3);
  var sizes = new Float32Array(TREE_COUNT);
  var phases = new Float32Array(TREE_COUNT);
  var delays = new Float32Array(TREE_COUNT);

  for (var i = 0; i < TREE_COUNT; i++) {
    var i3 = i * 3;

    // --- 圣诞树坐标：分层松枝轮廓 + 内部深蓝星核 ---
    var hNorm = Math.pow(Math.random(), 0.88); // 0 = 底部, 1 = 树顶
    var y = TREE_BASE_Y + hNorm * TREE_HEIGHT;

    // 7 层自然波浪松枝裙摆
    var baseRadius = (1.0 - hNorm) * 4.55;
    var tierWave = 0.84 + 0.24 * Math.pow(Math.abs(Math.sin(hNorm * 7.2 * Math.PI)), 0.7);
    var maxR = baseRadius * tierWave;

    // 84% 分布在树表层和枝叶边缘，16% 填充在树内核心提供冷蓝纵深
    var isShell = Math.random() < 0.84;
    var r = isShell
      ? maxR * (0.72 + 0.32 * Math.pow(Math.random(), 0.55))
      : maxR * Math.sqrt(Math.random()) * 0.68;

    var angle = Math.random() * Math.PI * 2;
    var droop = isShell ? -0.18 * (r / Math.max(maxR, 0.01)) * (1.0 - hNorm * 0.6) : 0;

    treePositions[i3] = Math.cos(angle) * r;
    treePositions[i3 + 1] = y + droop + (Math.random() - 0.5) * 0.2;
    treePositions[i3 + 2] = Math.sin(angle) * r;

    // --- 星河坐标：倾斜的四旋臂银河 + 外围星尘光晕 ---
    var isHalo = Math.random() < 0.22;
    var gx, gy, gz;
    if (isHalo) {
      var u = Math.random();
      var v = Math.random();
      var theta = u * 2.0 * Math.PI;
      var phi = Math.acos(2.0 * v - 1.0);
      var hr = 7.5 + Math.random() * 11.5;
      gx = hr * Math.sin(phi) * Math.cos(theta);
      gy = hr * Math.cos(phi) * 0.68;
      gz = hr * Math.sin(phi) * Math.sin(theta);
    } else {
      var arm = i % 4;
      var gr = Math.pow(Math.random(), 0.68) * 14.5 + 0.5;
      var spinAngle = gr * 0.52 + (arm / 4) * Math.PI * 2;
      var scatter = (Math.random() - 0.5) * (0.85 + gr * 0.14);
      var diskThickness = (Math.random() - 0.5) * (2.4 * Math.exp(-gr * 0.15) + 0.55);

      var rawX = Math.cos(spinAngle + scatter * 0.22) * gr + (Math.random() - 0.5) * 0.8;
      var rawY = diskThickness;
      var rawZ = Math.sin(spinAngle + scatter * 0.22) * gr + (Math.random() - 0.5) * 0.8;

      var tilt = 0.42;
      gx = rawX;
      gy = rawY * Math.cos(tilt) - rawZ * Math.sin(tilt);
      gz = rawY * Math.sin(tilt) + rawZ * Math.cos(tilt);
    }

    galaxyPositions[i3] = gx;
    galaxyPositions[i3 + 1] = gy + 0.4;
    galaxyPositions[i3 + 2] = gz;

    // --- 层次感冰蓝 / 极光青 / 星云紫配色（内深外亮，克制高光） ---
    var col;
    var brightness = 1.0;
    var rnd = Math.random();

    if (!isShell) {
      // 内部核心：深冰蓝与暗紫，衬托立体层次，不发白
      col = rnd < 0.7 ? PALETTE[0] : PALETTE[5];
      brightness = 0.62;
      sizes[i] = 0.85 + Math.random() * 1.1;
    } else if (rnd < 0.06) {
      // 仅 6% 细碎冷银/淡紫星芒装饰点
      col = Math.random() < 0.55 ? PALETTE[7] : PALETTE[6];
      brightness = 0.95;
      sizes[i] = 1.85 + Math.random() * 1.25;
    } else if (rnd < 0.56) {
      // 主体：清透冰蓝、冰海深青、宝石蓝
      col = PALETTE[1 + Math.floor(Math.random() * 3)];
      brightness = 0.82 + hNorm * 0.15;
      sizes[i] = 0.85 + Math.random() * 1.3;
    } else if (rnd < 0.78) {
      // 极光青点缀
      col = PALETTE[4];
      brightness = 0.82;
      sizes[i] = 0.85 + Math.random() * 1.25;
    } else {
      // 梦幻星云紫与淡紫
      col = Math.random() < 0.45 ? PALETTE[5] : PALETTE[6];
      brightness = 0.85;
      sizes[i] = 0.9 + Math.random() * 1.35;
    }

    colors[i3] = col.r * brightness;
    colors[i3 + 1] = col.g * brightness;
    colors[i3 + 2] = col.b * brightness;

    phases[i] = Math.random() * Math.PI * 2;
    delays[i] = Math.min(1.0, Math.max(0.0, hNorm * 0.65 + Math.random() * 0.35));
  }

  treeGeo.setAttribute('position', new THREE.BufferAttribute(treePositions, 3));
  treeGeo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxyPositions, 3));
  treeGeo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  treeGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  treeGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  treeGeo.setAttribute('aDelay', new THREE.BufferAttribute(delays, 1));

  var particleUniforms = {
    uTime: { value: 0 },
    uMorph: { value: 0 },
    uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
  };

  var treeMat = new THREE.ShaderMaterial({
    uniforms: particleUniforms,
    vertexShader: [
      'attribute vec3 aGalaxyPos;',
      'attribute vec3 aColor;',
      'attribute float aSize;',
      'attribute float aPhase;',
      'attribute float aDelay;',
      'uniform float uTime;',
      'uniform float uMorph;',
      'uniform float uPixelRatio;',
      'varying vec3 vColor;',
      'varying float vAlpha;',
      'void main() {',
      '  float p = smoothstep(aDelay * 0.30, 1.0 - (1.0 - aDelay) * 0.18, uMorph);',
      '  vec3 pos = mix(aGalaxyPos, position, p);',
      '  float swirl = sin(p * 3.14159265) * (1.85 + aDelay * 1.2);',
      '  float cs = cos(swirl);',
      '  float sn = sin(swirl);',
      '  pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;',
      '  float driftAmp = mix(0.18, 0.04, p);',
      '  pos.x += sin(uTime * 0.9 + aPhase) * driftAmp;',
      '  pos.y += cos(uTime * 0.75 + aPhase * 1.3) * driftAmp;',
      '  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);',
      '  gl_Position = projectionMatrix * mvPosition;',
      '  float twinkle = 0.62 + 0.38 * sin(uTime * 2.2 + aPhase * 3.0);',
      '  // 细腻精致的颗粒尺寸，避免糊成一团白雾',
      '  float pointSize = aSize * (90.0 / max(-mvPosition.z, 1.0)) * uPixelRatio * (0.85 + 0.22 * twinkle);',
      '  gl_PointSize = clamp(pointSize, 1.0, 18.0);',
      '  vColor = aColor * (0.82 + 0.22 * twinkle);',
      '  vAlpha = 0.36 + 0.26 * twinkle;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vColor;',
      'varying float vAlpha;',
      'void main() {',
      '  vec2 uv = gl_PointCoord - vec2(0.5);',
      '  float d = length(uv);',
      '  if (d > 0.5) discard;',
      '  // 利落星点核心 + 克制通透的光晕，保留纯正蓝紫色相',
      '  float core = 1.0 - smoothstep(0.0, 0.20, d);',
      '  float halo = pow(1.0 - d * 2.0, 2.8);',
      '  vec3 col = mix(vColor, vColor * 1.18 + vec3(0.04, 0.06, 0.09), core * 0.32);',
      '  float alpha = (halo * 0.38 + core * 0.28) * vAlpha;',
      '  gl_FragColor = vec4(col, alpha);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  var treePoints = new THREE.Points(treeGeo, treeMat);
  treeGroup.add(treePoints);

  // ---------- 4. 极光螺旋流动光带 ----------
  var RIBBON_COUNT = isMobile ? 1200 : 1800;
  var ribbonGeo = new THREE.BufferGeometry();
  var ribbonTreePos = new Float32Array(RIBBON_COUNT * 3);
  var ribbonGalaxyPos = new Float32Array(RIBBON_COUNT * 3);
  var ribbonColors = new Float32Array(RIBBON_COUNT * 3);
  var ribbonSizes = new Float32Array(RIBBON_COUNT);
  var ribbonProg = new Float32Array(RIBBON_COUNT);

  var auroraStart = new THREE.Color('#06b6d4'); // 极光青
  var auroraMid = new THREE.Color('#38bdf8');   // 冰川蓝
  var auroraEnd = new THREE.Color('#8b5cf6');   // 星云紫

  for (var rIdx = 0; rIdx < RIBBON_COUNT; rIdx++) {
    var r3 = rIdx * 3;
    var strand = rIdx % 2; // 双螺旋极光丝带
    var t = (rIdx / RIBBON_COUNT);
    var turns = 4.6;
    var rAngle = t * turns * Math.PI * 2 + strand * Math.PI;
    var radius = (1.0 - t) * 4.88 + 0.16;
    var spread = (Math.random() - 0.5) * 0.22;

    ribbonTreePos[r3] = Math.cos(rAngle) * (radius + spread);
    ribbonTreePos[r3 + 1] = TREE_BASE_Y + t * (TREE_HEIGHT - 0.2) + (Math.random() - 0.5) * 0.2;
    ribbonTreePos[r3 + 2] = Math.sin(rAngle) * (radius + spread);

    // 银河模式下化作星系外环流光
    var gAngle = t * Math.PI * 4 + strand * Math.PI;
    var gRad = 5.5 + t * 8.2 + (Math.random() - 0.5) * 0.7;
    var tiltR = 0.42;
    var rx = Math.cos(gAngle) * gRad;
    var ry = (Math.random() - 0.5) * 0.7;
    var rz = Math.sin(gAngle) * gRad;
    ribbonGalaxyPos[r3] = rx;
    ribbonGalaxyPos[r3 + 1] = ry * Math.cos(tiltR) - rz * Math.sin(tiltR) + 0.4;
    ribbonGalaxyPos[r3 + 2] = ry * Math.sin(tiltR) + rz * Math.cos(tiltR);

    var rc = new THREE.Color();
    if (t < 0.5) {
      rc.copy(auroraStart).lerp(auroraMid, t * 2);
    } else {
      rc.copy(auroraMid).lerp(auroraEnd, (t - 0.5) * 2);
    }
    ribbonColors[r3] = rc.r;
    ribbonColors[r3 + 1] = rc.g;
    ribbonColors[r3 + 2] = rc.b;

    ribbonSizes[rIdx] = 1.15 + Math.random() * 1.1;
    ribbonProg[rIdx] = t;
  }

  ribbonGeo.setAttribute('position', new THREE.BufferAttribute(ribbonTreePos, 3));
  ribbonGeo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(ribbonGalaxyPos, 3));
  ribbonGeo.setAttribute('aColor', new THREE.BufferAttribute(ribbonColors, 3));
  ribbonGeo.setAttribute('aSize', new THREE.BufferAttribute(ribbonSizes, 1));
  ribbonGeo.setAttribute('aProg', new THREE.BufferAttribute(ribbonProg, 1));

  var ribbonMat = new THREE.ShaderMaterial({
    uniforms: particleUniforms,
    vertexShader: [
      'attribute vec3 aGalaxyPos;',
      'attribute vec3 aColor;',
      'attribute float aSize;',
      'attribute float aProg;',
      'uniform float uTime;',
      'uniform float uMorph;',
      'uniform float uPixelRatio;',
      'varying vec3 vColor;',
      'varying float vWave;',
      'void main() {',
      '  float p = smoothstep(aProg * 0.25, 1.0 - (1.0 - aProg) * 0.15, uMorph);',
      '  vec3 pos = mix(aGalaxyPos, position, p);',
      '  float swirl = sin(p * 3.14159265) * 2.4;',
      '  float cs = cos(swirl);',
      '  float sn = sin(swirl);',
      '  pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;',
      '  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);',
      '  gl_Position = projectionMatrix * mvPosition;',
      '  float wave = 0.45 + 0.55 * sin(aProg * 18.0 - uTime * 3.0);',
      '  float pointSize = aSize * (84.0 / max(-mvPosition.z, 1.0)) * uPixelRatio * (0.78 + 0.36 * wave);',
      '  gl_PointSize = clamp(pointSize, 1.0, 15.0);',
      '  vColor = aColor;',
      '  vWave = wave;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying vec3 vColor;',
      'varying float vWave;',
      'void main() {',
      '  vec2 uv = gl_PointCoord - vec2(0.5);',
      '  float d = length(uv);',
      '  if (d > 0.5) discard;',
      '  float glow = pow(1.0 - d * 2.0, 2.6);',
      '  gl_FragColor = vec4(vColor, glow * (0.16 + 0.24 * vWave));',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  var ribbonPoints = new THREE.Points(ribbonGeo, ribbonMat);
  treeGroup.add(ribbonPoints);

  // ---------- 5. 树顶冰晶八芒星 + 光环 ----------
  var starTexture = createStarFlareTexture();
  var topStarGroup = new THREE.Group();
  topStarGroup.position.set(0, TREE_BASE_Y + TREE_HEIGHT + 0.45, 0);

  var starMainMat = new THREE.SpriteMaterial({
    map: starTexture,
    color: 0x7dd3fc,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  var starMain = new THREE.Sprite(starMainMat);
  starMain.scale.set(2.3, 2.3, 1);
  topStarGroup.add(starMain);

  var starAuraMat = new THREE.SpriteMaterial({
    map: starTexture,
    color: 0xa78bfa,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  var starAura = new THREE.Sprite(starAuraMat);
  starAura.scale.set(3.6, 3.6, 1);
  topStarGroup.add(starAura);

  // 冰晶八面体内核
  var crystalCoreGeo = new THREE.OctahedronGeometry(0.34, 0);
  var crystalCoreMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    wireframe: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending
  });
  var crystalCore = new THREE.Mesh(crystalCoreGeo, crystalCoreMat);
  topStarGroup.add(crystalCore);

  treeGroup.add(topStarGroup);

  // ---------- 6. 树底星光涟漪光环 ----------
  var RING_COUNT = 1200;
  var ringGeo = new THREE.BufferGeometry();
  var ringPos = new Float32Array(RING_COUNT * 3);
  var ringCol = new Float32Array(RING_COUNT * 3);

  for (var k = 0; k < RING_COUNT; k++) {
    var k3 = k * 3;
    var ringLayer = (k % 3);
    var baseR = 3.2 + ringLayer * 1.45 + (Math.random() - 0.5) * 0.55;
    var ang = Math.random() * Math.PI * 2;
    ringPos[k3] = Math.cos(ang) * baseR;
    ringPos[k3 + 1] = TREE_BASE_Y - 0.25 + (Math.random() - 0.5) * 0.12;
    ringPos[k3 + 2] = Math.sin(ang) * baseR;

    var cRing = ringLayer === 2 ? PALETTE[5] : PALETTE[2];
    ringCol[k3] = cRing.r;
    ringCol[k3 + 1] = cRing.g;
    ringCol[k3 + 2] = cRing.b;
  }

  ringGeo.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
  ringGeo.setAttribute('color', new THREE.BufferAttribute(ringCol, 3));

  var ringMat = new THREE.PointsMaterial({
    size: 0.11,
    vertexColors: true,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  var groundRing = new THREE.Points(ringGeo, ringMat);
  treeGroup.add(groundRing);

  // ---------- 7. 漫天细腻飘雪 ----------
  var SNOW_COUNT = isMobile ? 900 : 1600;
  var snowGeo = new THREE.BufferGeometry();
  var snowPos = new Float32Array(SNOW_COUNT * 3);
  var snowSpeed = new Float32Array(SNOW_COUNT);
  var snowSize = new Float32Array(SNOW_COUNT);
  var snowPhase = new Float32Array(SNOW_COUNT);

  for (var s = 0; s < SNOW_COUNT; s++) {
    var s3 = s * 3;
    snowPos[s3] = (Math.random() - 0.5) * 44;
    snowPos[s3 + 1] = (Math.random() - 0.5) * 32;
    snowPos[s3 + 2] = (Math.random() - 0.5) * 44;
    snowSpeed[s] = 0.55 + Math.random() * 1.15;
    snowSize[s] = 1.2 + Math.random() * 2.4;
    snowPhase[s] = Math.random() * Math.PI * 2;
  }

  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  snowGeo.setAttribute('aSpeed', new THREE.BufferAttribute(snowSpeed, 1));
  snowGeo.setAttribute('aSize', new THREE.BufferAttribute(snowSize, 1));
  snowGeo.setAttribute('aPhase', new THREE.BufferAttribute(snowPhase, 1));

  var snowMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: particleUniforms.uTime,
      uPixelRatio: particleUniforms.uPixelRatio
    },
    vertexShader: [
      'attribute float aSpeed;',
      'attribute float aSize;',
      'attribute float aPhase;',
      'uniform float uTime;',
      'uniform float uPixelRatio;',
      'varying float vAlpha;',
      'void main() {',
      '  vec3 pos = position;',
      '  // 持续循环飘落 + 微风轻摆',
      '  pos.y = mod(pos.y - uTime * aSpeed + 16.0, 32.0) - 16.0;',
      '  pos.x += sin(uTime * 0.45 + aPhase) * 0.85;',
      '  pos.z += cos(uTime * 0.35 + aPhase) * 0.65;',
      '  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);',
      '  gl_Position = projectionMatrix * mvPosition;',
      '  gl_PointSize = clamp(aSize * (120.0 / max(-mvPosition.z, 1.0)) * uPixelRatio, 1.0, 22.0);',
      '  // 上下边界渐隐，消除循环跳变',
      '  float edgeFade = smoothstep(-16.0, -11.0, pos.y) * (1.0 - smoothstep(11.0, 16.0, pos.y));',
      '  vAlpha = 0.52 * edgeFade;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'varying float vAlpha;',
      'void main() {',
      '  vec2 uv = gl_PointCoord - vec2(0.5);',
      '  float d = length(uv);',
      '  if (d > 0.5) discard;',
      '  float soft = pow(1.0 - d * 2.0, 1.8);',
      '  gl_FragColor = vec4(0.88, 0.95, 1.0, soft * vAlpha);',
      '}'
    ].join('\n'),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  var snowPoints = new THREE.Points(snowGeo, snowMat);
  scene.add(snowPoints);

  // ---------- 8. 深空背景微光星幕 ----------
  var BG_STAR_COUNT = 900;
  var bgStarGeo = new THREE.BufferGeometry();
  var bgStarPos = new Float32Array(BG_STAR_COUNT * 3);
  var bgStarCol = new Float32Array(BG_STAR_COUNT * 3);

  for (var b = 0; b < BG_STAR_COUNT; b++) {
    var b3 = b * 3;
    var bu = Math.random();
    var bv = Math.random();
    var bTheta = bu * Math.PI * 2;
    var bPhi = Math.acos(2 * bv - 1);
    var bR = 48 + Math.random() * 45;
    bgStarPos[b3] = bR * Math.sin(bPhi) * Math.cos(bTheta);
    bgStarPos[b3 + 1] = bR * Math.cos(bPhi);
    bgStarPos[b3 + 2] = bR * Math.sin(bPhi) * Math.sin(bTheta);

    var bc = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    bgStarCol[b3] = bc.r;
    bgStarCol[b3 + 1] = bc.g;
    bgStarCol[b3 + 2] = bc.b;
  }

  bgStarGeo.setAttribute('position', new THREE.BufferAttribute(bgStarPos, 3));
  bgStarGeo.setAttribute('color', new THREE.BufferAttribute(bgStarCol, 3));

  var bgStarMat = new THREE.PointsMaterial({
    size: 0.24,
    vertexColors: true,
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  var bgStars = new THREE.Points(bgStarGeo, bgStarMat);
  scene.add(bgStars);

  // ==================== 丝滑阻尼轨道相机控制 ====================
  var orbit = {
    theta: 0.2,
    phi: 1.38,
    radius: isMobile ? 24.5 : 20.5,
    targetTheta: 0.2,
    targetPhi: 1.38,
    targetRadius: isMobile ? 24.5 : 20.5,
    lookAtY: -0.4,
    targetLookAtY: -0.4,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    pinchDist: 0,
    autoRotateSpeed: 0.14
  };

  function getTouchDist(touches) {
    var dx = touches[0].clientX - touches[1].clientX;
    var dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  var domEl = renderer.domElement;

  domEl.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'touch') return; // 触屏交由 touch 事件统一处理单指/双指
    orbit.isDragging = true;
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;
  });

  window.addEventListener('pointermove', function (e) {
    if (!orbit.isDragging || e.pointerType === 'touch') return;
    var dx = e.clientX - orbit.lastX;
    var dy = e.clientY - orbit.lastY;
    orbit.lastX = e.clientX;
    orbit.lastY = e.clientY;

    orbit.targetTheta -= dx * 0.0065;
    orbit.targetPhi = Math.max(0.42, Math.min(2.22, orbit.targetPhi - dy * 0.0055));
  });

  window.addEventListener('pointerup', function () {
    orbit.isDragging = false;
  });

  domEl.addEventListener('wheel', function (e) {
    e.preventDefault();
    orbit.targetRadius = Math.max(10.5, Math.min(34, orbit.targetRadius + e.deltaY * 0.014));
  }, { passive: false });

  // 移动端单指旋转 + 双指捏合缩放
  domEl.addEventListener('touchstart', function (e) {
    if (e.touches.length === 1) {
      orbit.isDragging = true;
      orbit.lastX = e.touches[0].clientX;
      orbit.lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2) {
      orbit.isDragging = false;
      orbit.pinchDist = getTouchDist(e.touches);
    }
  }, { passive: true });

  domEl.addEventListener('touchmove', function (e) {
    if (e.touches.length === 1 && orbit.isDragging) {
      var dx = e.touches[0].clientX - orbit.lastX;
      var dy = e.touches[0].clientY - orbit.lastY;
      orbit.lastX = e.touches[0].clientX;
      orbit.lastY = e.touches[0].clientY;
      orbit.targetTheta -= dx * 0.0075;
      orbit.targetPhi = Math.max(0.42, Math.min(2.22, orbit.targetPhi - dy * 0.006));
    } else if (e.touches.length === 2) {
      var dist = getTouchDist(e.touches);
      if (orbit.pinchDist > 0) {
        var delta = orbit.pinchDist - dist;
        orbit.targetRadius = Math.max(11, Math.min(35, orbit.targetRadius + delta * 0.045));
      }
      orbit.pinchDist = dist;
    }
  }, { passive: true });

  domEl.addEventListener('touchend', function (e) {
    if (e.touches.length === 0) {
      orbit.isDragging = false;
      orbit.pinchDist = 0;
    } else if (e.touches.length === 1) {
      orbit.isDragging = true;
      orbit.lastX = e.touches[0].clientX;
      orbit.lastY = e.touches[0].clientY;
      orbit.pinchDist = 0;
    }
  });

  // 窗口尺寸变化自适应
  window.addEventListener('resize', function () {
    var w = window.innerWidth;
    var h = window.innerHeight;
    isMobile = w < 768;
    camera.fov = isMobile ? 54 : 46;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    particleUniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
  });

  // ==================== 交互逻辑 ====================
  function setMorphMode(toTree, playChime) {
    state.isTreeMode = toTree;
    state.morphTarget = toTree ? 1.0 : 0.0;

    if (toTree) {
      els.morphIcon.textContent = '✦';
      els.morphLabel.textContent = '星河散开';
      els.btnMorph.classList.remove('active-galaxy');
      orbit.targetRadius = isMobile ? 23.0 : 19.2;
      orbit.targetPhi = 1.44;
      orbit.targetLookAtY = isMobile ? -0.8 : -0.6;
    } else {
      els.morphIcon.textContent = '❄';
      els.morphLabel.textContent = '汇聚成树';
      els.btnMorph.classList.add('active-galaxy');
      orbit.targetRadius = isMobile ? 27.5 : 23.5;
      orbit.targetPhi = 1.18;
      orbit.targetLookAtY = 0.2;
    }

    if (playChime && musicBox) {
      musicBox.playMorphChime(toTree);
    }
  }

  // 1. 点击开启封签 -> 星尘汇聚成树 + 音乐响起 + 展示祝福卡片
  els.btnOpenCard.addEventListener('click', function () {
    if (state.opened) return;
    state.opened = true;

    els.introOverlay.classList.add('fade-out');
    setTimeout(function () {
      els.introOverlay.classList.add('hidden');
    }, 950);

    // 播放晶莹开场音效并启动八音盒
    if (musicBox) {
      musicBox.playOpenChime();
      setTimeout(function () {
        if (!musicBox.isMuted) musicBox.start();
      }, 650);
    }

    // 汇聚成 3D 圣诞树
    setMorphMode(true, false);

    // 依次浮现顶部控制栏与底部毛玻璃祝福卡片
    els.topControls.classList.remove('hidden');
    els.greetingWrapper.classList.remove('hidden');
    requestAnimationFrame(function () {
      els.topControls.classList.add('visible');
      setTimeout(function () {
        els.greetingWrapper.classList.add('visible');
      }, 750);
    });
  });

  // 2. 一键星河散开 / 汇聚成树
  els.btnMorph.addEventListener('click', function () {
    setMorphMode(!state.isTreeMode, true);
  });

  // 3. 八音盒静音开关
  els.btnMusic.addEventListener('click', function () {
    if (!musicBox) return;
    var muted = musicBox.toggleMute();
    els.iconSoundOn.classList.toggle('hidden', muted);
    els.iconSoundOff.classList.toggle('hidden', !muted);
    showToast(muted ? '已静音八音盒' : '已开启冰晶八音盒旋律 ♫');
  });

  // 4. 底部祝福卡片收起 / 展开
  els.btnCollapseGreeting.addEventListener('click', function () {
    state.isCardCollapsed = true;
    els.greetingCard.classList.add('hidden');
    els.btnExpandGreeting.classList.remove('hidden');
    orbit.targetLookAtY = 0.1;
  });

  els.btnExpandGreeting.addEventListener('click', function () {
    state.isCardCollapsed = false;
    els.btnExpandGreeting.classList.add('hidden');
    els.greetingCard.classList.remove('hidden');
    if (state.isTreeMode) {
      orbit.targetLookAtY = isMobile ? -0.8 : -0.6;
    }
  });

  // 5. 定制贺卡弹窗
  function openCustomizeModal() {
    els.inputTo.value = state.to === DEFAULTS.to ? '' : state.to;
    els.inputMsg.value = state.msg;
    els.inputFrom.value = state.from === DEFAULTS.from ? '' : state.from;
    els.customizeModal.classList.remove('hidden');
  }

  function closeCustomizeModal() {
    els.customizeModal.classList.add('hidden');
  }

  els.btnCustomize.addEventListener('click', openCustomizeModal);
  els.btnCloseModal.addEventListener('click', closeCustomizeModal);
  els.customizeModal.addEventListener('click', function (e) {
    if (e.target === els.customizeModal) closeCustomizeModal();
  });

  // 快捷祝福语预设按钮
  var presetChips = document.querySelectorAll('.chip[data-preset]');
  for (var c = 0; c < presetChips.length; c++) {
    presetChips[c].addEventListener('click', function () {
      var idx = parseInt(this.getAttribute('data-preset'), 10);
      if (!isNaN(idx) && PRESET_MESSAGES[idx]) {
        els.inputMsg.value = PRESET_MESSAGES[idx];
      }
    });
  }

  function applyFormValues() {
    var nextTo = els.inputTo.value.trim() || DEFAULTS.to;
    var nextMsg = els.inputMsg.value.trim() || DEFAULTS.msg;
    var nextFrom = els.inputFrom.value.trim() || DEFAULTS.from;

    state.to = nextTo;
    state.msg = nextMsg;
    state.from = nextFrom;
    applyGreetingToDOM(Boolean(els.inputFrom.value.trim()));

    var shareUrl = buildShareUrl(nextTo, nextMsg, nextFrom);
    // 在 http/https 环境下同步更新地址栏，便于直接转发
    if (window.location.protocol !== 'file:' && window.history && window.history.replaceState) {
      try {
        window.history.replaceState(null, '', shareUrl);
      } catch (e) {
        // ignore
      }
    }
    return shareUrl;
  }

  els.btnPreviewCard.addEventListener('click', function () {
    applyFormValues();
    closeCustomizeModal();
    if (state.isCardCollapsed) {
      els.btnExpandGreeting.click();
    }
    showToast('已更新当前贺卡内容 ✨');
  });

  els.customizeForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var shareUrl = applyFormValues();
    copyToClipboard(shareUrl).then(function () {
      closeCustomizeModal();
      if (state.isCardCollapsed) {
        els.btnExpandGreeting.click();
      }
      showToast('专属贺卡链接已复制，快发给朋友吧 ✦');
    });
  });

  // ==================== 主渲染循环 ====================
  var clock = new THREE.Clock();

  function animate() {
    requestAnimationFrame(animate);

    var dt = Math.min(clock.getDelta(), 0.05);
    var elapsed = clock.getElapsedTime();

    particleUniforms.uTime.value = elapsed;

    // 丝滑插值变形进度 (星河 0 <-> 圣诞树 1)
    var morphLerp = 1.0 - Math.exp(-dt * 2.15);
    state.morphCurrent += (state.morphTarget - state.morphCurrent) * morphLerp;
    particleUniforms.uMorph.value = state.morphCurrent;

    // 树顶冰晶八芒星随汇聚渐显并轻盈呼吸
    var starVis = Math.max(0, (state.morphCurrent - 0.55) / 0.45);
    var starPulse = 1.0 + 0.1 * Math.sin(elapsed * 2.4);
    topStarGroup.visible = starVis > 0.01;
    topStarGroup.scale.setScalar(Math.max(0.001, starVis * starPulse));
    crystalCore.rotation.y = elapsed * 0.85;
    crystalCore.rotation.x = Math.sin(elapsed * 0.6) * 0.35;

    // 地面星光涟漪光环渐显与旋转
    ringMat.opacity = starVis * 0.46;
    groundRing.rotation.y = -elapsed * 0.12;

    // 未拖拽时缓慢自动旋转，营造高级展示感
    if (!orbit.isDragging) {
      orbit.targetTheta += orbit.autoRotateSpeed * dt;
    }

    // 轨道相机阻尼平滑
    var camLerp = 1.0 - Math.exp(-dt * 5.2);
    orbit.theta += (orbit.targetTheta - orbit.theta) * camLerp;
    orbit.phi += (orbit.targetPhi - orbit.phi) * camLerp;
    orbit.radius += (orbit.targetRadius - orbit.radius) * camLerp;
    orbit.lookAtY += (orbit.targetLookAtY - orbit.lookAtY) * camLerp;

    var sinPhi = Math.sin(orbit.phi);
    camera.position.x = orbit.radius * sinPhi * Math.sin(orbit.theta);
    camera.position.y = orbit.radius * Math.cos(orbit.phi) + 0.6;
    camera.position.z = orbit.radius * sinPhi * Math.cos(orbit.theta);
    camera.lookAt(0, orbit.lookAtY, 0);

    // 远景星空缓慢漂移
    bgStars.rotation.y = elapsed * 0.015;

    renderer.render(scene, camera);
  }

  // 初始化并启动
  loadParamsFromUrl();
  animate();
})();
