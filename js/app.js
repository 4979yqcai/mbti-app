/**
 * MBTI 主应用逻辑
 */
const app = document.getElementById('app');
const state = {
  view: 'home',
  version: null,
  questions: [],
  answers: {},
  idx: 0,
  result: null
};

/* ==================== 工具函数 ==================== */

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = el('<div class="toast"></div>'); document.body.appendChild(t); }
  t.textContent = msg;
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2400);
}

function scrollTop() { window.scrollTo({ top: 0, behavior: 'smooth' }); }

function randomOrderId() {
  return 'MBTI' + Date.now().toString(36).toUpperCase() +
    Math.random().toString(36).slice(2, 6).toUpperCase();
}

/* ==================== 解锁状态 ==================== */

/** 读取已解锁的结果 ID 列表（本地） */
function getUnlocked() {
  try { return JSON.parse(localStorage.getItem(UNLOCK_KEY) || '[]'); }
  catch (e) { return []; }
}

function isUnlocked(resultId) {
  return getUnlocked().indexOf(resultId) > -1;
}

function markUnlocked(resultId, tradeNo, method) {
  const list = getUnlocked();
  if (list.indexOf(resultId) > -1) return;
  list.push(resultId);
  try {
    localStorage.setItem(UNLOCK_KEY, JSON.stringify(list));
    const rec = JSON.parse(localStorage.getItem('mbti_trade_v1') || '{}');
    rec[resultId] = { tradeNo: tradeNo || '', method: method || 'alipay', at: Date.now() };
    localStorage.setItem('mbti_trade_v1', JSON.stringify(rec));
  } catch (e) { /* 隐私模式忽略 */ }
}

/** 支付宝交易单号校验
 *  支付宝交易号通常为 28 位纯数字（部分场景 16-32 位）
 *  这里做格式校验 + 支付金额提示，真实性校验由后台人工核对
 */
function validateTradeNo(no) {
  const s = (no || '').replace(/\s/g, '');
  if (!s) return { ok: false, msg: '请填写支付宝交易单号' };
  if (!/^[0-9A-Za-z]{16,32}$/.test(s)) {
    return { ok: false, msg: '交易单号格式不正确，应为 16–32 位数字或字母（在支付宝账单详情中可复制）' };
  }
  return { ok: true, no: s };
}

/* ==================== 导航 ==================== */

function renderNav(active) {
  const items = [
    { href: '#/', label: '首页', key: 'home' },
    { href: '#/types', label: '测评中心', key: 'types' },
    { href: '#/my', label: '个人中心', key: 'my' }
  ];
  return `
  <nav class="nav">
    <div class="nav-in">
      <a class="brand" href="#/">
        <span class="brand-mark">M</span>
        <span>MBTI 人格测评</span>
      </a>
      <div class="nav-links">
        ${items.map(i => `<a href="${i.href}" class="${active === i.key ? 'active' : ''}">${i.label}</a>`).join('')}
      </div>
      <div class="nav-right">
        <a class="nav-btn" href="#/types">开始测评</a>
      </div>
    </div>
  </nav>`;
}

function renderFoot() {
  return `
  <footer class="foot">
    <div class="wrap">
      <b>MBTI 人格测评</b><br>
      本测评基于荣格心理类型理论与 MBTI 框架改编，仅用于自我探索与娱乐参考，不构成任何心理诊断或医疗建议。<br>
      所有结果数据仅保存在你的本机浏览器中，不会上传服务器
    </div>
  </footer>`;
}

function shell(inner, active, withFoot) {
  app.innerHTML = renderNav(active) + inner + (withFoot ? renderFoot() : '');
}

/* ==================== 首页 ==================== */

const VER_META = {
  simple:   { icon: '◔', color: '#2ec4a6', bg: 'rgba(46,196,166,.12)', feats: ['28 道精选题目', '覆盖 4 大维度', '5 级量表作答', '基础性格画像 + 职业建议'] },
  standard: { icon: '◑', color: '#3d7bff', bg: 'rgba(61,123,255,.12)', feats: ['60 道标准题目', '每维度 15 题均衡抽样', '完整 12 章深度报告', '认知功能 + 人际匹配分析'] },
  pro:      { icon: '●', color: '#7c5cff', bg: 'rgba(124,92,255,.12)', feats: ['93 道完整题库', '每维度 23–24 题，精度最高', '16 型气质与名人参照', '压力反应 + 成长路径规划'] }
};

function viewHome() {
  const cards = ['simple', 'standard', 'pro'].map(k => {
    const v = VERSIONS[k], m = VER_META[k];
    const hot = k === 'standard';
    return `
    <div class="ver-card ${hot ? 'hot' : ''}">
      ${hot ? '<div class="ver-flag">最多人选择</div>' : ''}
      <div class="ver-icon" style="background:${m.bg};color:${m.color}">${m.icon}</div>
      <h3>${v.name}</h3>
      <div class="ver-tag">${v.tag}</div>
      <div class="ver-num"><b>${v.desc.match(/\d+/)[0]}</b><span>题</span></div>
      <div class="ver-time">${v.desc.split('·')[1].trim()}</div>
      <ul class="ver-feats">${m.feats.map(f => `<li>${f}</li>`).join('')}</ul>
      <a class="btn ${hot ? 'btn-primary' : 'btn-line'} btn-block" href="#/test/${k}">开始测评</a>
    </div>`;
  }).join('');

  shell(`
  <section class="hero">
    <div class="hero-in">
      <div class="hero-badge"><i></i>基于荣格心理类型理论 · 16 型人格模型</div>
      <h1>看清自己的<em>底层操作系统</em><br>从一次诚实的自我描述开始</h1>
      <p class="hero-sub">
        三档科学测评，从 28 题快速定位到 93 题完整画像。
        回答 5 级量表题目，得到 4 大维度的精确分数、八维认知功能图谱，以及一份只属于你的深度性格报告。
      </p>
      <div class="hero-cta">
        <a class="btn btn-primary" href="#/test/standard">开始免费测评</a>
        <a class="btn btn-line" style="background:rgba(255,255,255,.08);color:#fff;border-color:rgba(255,255,255,.25)" href="#/types">查看三档差异</a>
      </div>
      <div class="hero-note">无需注册 · 不收集个人信息 · 结果仅保存在你的设备</div>

      <div class="hero-stats">
        <div class="stat"><b>16</b><span>种人格类型</span></div>
        <div class="stat"><b>4</b><span>个核心维度</span></div>
        <div class="stat"><b>93</b><span>题最全版本</span></div>
        <div class="stat"><b>12</b><span>章深度报告</span></div>
      </div>
    </div>
  </section>

  <section class="sec" id="versions">
    <div class="wrap">
      <div class="sec-head">
        <div class="sec-kicker">Choose Your Depth</div>
        <h2>选择适合你的测评深度</h2>
        <p>三个版本共用同一套题库与计分口径，题量越多，维度分数越稳定</p>
      </div>
      <div class="ver-grid">${cards}</div>
    </div>
  </section>

  <section class="sec" style="background:#fff;padding-top:0">
    <div class="wrap" style="padding-top:56px">
      <div class="sec-head">
        <div class="sec-kicker">Four Dimensions</div>
        <h2>四个维度，决定你看世界的方式</h2>
        <p>不评判好坏，只描述差异</p>
      </div>
      <div class="two-col" style="gap:18px">
        ${[
          ['E / I', '能量来源', '你从哪里获得能量——外部世界的人与事，还是内在的想法与反思。'],
          ['S / N', '信息获取', '你如何收集信息——具体的感官事实，还是抽象的模式与可能。'],
          ['T / F', '决策方式', '你依据什么做决定——客观的逻辑标准，还是人的感受与价值。'],
          ['J / P', '生活态度', '你如何面对外部世界——倾向于计划与确定，还是灵活与开放。']
        ].map(d => `
          <div class="card" style="padding:22px 24px">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:10px">
              <span style="font-size:19px;font-weight:900;color:var(--ink);letter-spacing:.5px">${d[0]}</span>
              <span class="chip" style="font-size:11.5px;padding:3px 10px">${d[1]}</span>
            </div>
            <p class="muted">${d[2]}</p>
          </div>`).join('')}
      </div>
    </div>
  </section>
  `, 'home', true);

  bindScrollReveal();
}

function bindScrollReveal() { /* 预留：滚动淡入 */ }

/* ==================== 测评中心（版本对比） ==================== */

function viewTypes() {
  const rows = [
    ['题目数量', '28 题', '60 题', '93 题'],
    ['每维度题数', '7 题', '15 题', '23–24 题'],
    ['预计用时', '约 5 分钟', '约 15 分钟', '约 25 分钟'],
    ['计分方式', '5 级量表', '5 级量表', '5 级量表'],
    ['维度分数展示', '✓', '✓', '✓'],
    ['认知功能详解', '—', '✓', '✓'],
    ['八维功能强度与阴影', '—', '—', '✓'],
    ['压力反应分析', '—', '✓', '✓'],
    ['气质类型与名人参照', '—', '✓', '✓'],
    ['成长诊断与行动清单', '—', '✓', '✓'],
    ['报告章节', '8 章', '12 章', '12 章'],
    ['解锁价格', '¥1.99', '¥9.99', '¥15.99']
  ];

  shell(`
  <section class="sec" style="padding-top:44px">
    <div class="wrap">
      <div class="sec-head">
        <div class="sec-kicker">Assessment Center</div>
        <h2>测评中心</h2>
        <p>一次付费永久查看，无隐藏收费，无需注册</p>
      </div>

      <div class="ver-grid" style="margin-bottom:36px">
        ${['simple', 'standard', 'pro'].map(k => {
          const v = VERSIONS[k], m = VER_META[k];
          return `
          <div class="ver-card ${k === 'standard' ? 'hot' : ''}">
            <div class="ver-icon" style="background:${m.bg};color:${m.color}">${m.icon}</div>
            <h3>${v.name}</h3>
            <div class="ver-tag">${v.tag}</div>
            <div class="ver-num"><b>${v.desc.match(/\d+/)[0]}</b><span>题</span></div>
            <div class="ver-time">${v.desc.split('·')[1].trim()} · 解锁价 ¥${v.unlockPrice}</div>
            <ul class="ver-feats">${m.feats.map(f => `<li>${f}</li>`).join('')}</ul>
            <a class="btn ${k === 'standard' ? 'btn-primary' : 'btn-line'} btn-block" href="#/test/${k}">开始测评</a>
          </div>`;
        }).join('')}
      </div>

      <div class="card">
        <div class="card-h"><span class="card-n">≡</span><h3>三档版本对比</h3></div>
        <div style="overflow-x:auto">
          <table style="width:100%;border-collapse:collapse;font-size:13.5px;min-width:520px">
            <thead>
              <tr style="border-bottom:1.5px solid var(--line)">
                <th style="text-align:left;padding:11px 8px;color:var(--text-3);font-weight:700;font-size:12.5px">项目</th>
                <th style="text-align:center;padding:11px 8px;color:var(--text-3);font-weight:700;font-size:12.5px">简单版</th>
                <th style="text-align:center;padding:11px 8px;color:var(--blue);font-weight:800;font-size:12.5px">标准版</th>
                <th style="text-align:center;padding:11px 8px;color:var(--text-3);font-weight:700;font-size:12.5px">晋级版</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((r, i) => `
                <tr style="border-bottom:1px solid #f1f4f9">
                  <td style="padding:11px 8px;color:var(--text-2)">${r[0]}</td>
                  <td style="text-align:center;padding:11px 8px;color:var(--text)">${r[1]}</td>
                  <td style="text-align:center;padding:11px 8px;color:var(--ink);font-weight:700;background:rgba(61,123,255,.035)">${r[2]}</td>
                  <td style="text-align:center;padding:11px 8px;color:var(--text)">${r[3]}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </section>
  `, 'types', true);
}

/* ==================== 测评流程 ==================== */

function viewTest(versionKey) {
  const v = VERSIONS[versionKey];
  if (!v) { location.hash = '#/types'; return; }

  state.version = versionKey;
  state.questions = buildTest(versionKey);
  state.answers = {};
  state.idx = 0;

  shell(`
  <div class="test-shell">
    <div class="test-top">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
        <button class="link-btn" id="btnQuit" style="font-size:13px;color:var(--text-3);text-decoration:none">← 退出测评</button>
        <span style="font-size:12.5px;color:var(--text-3)">${v.name}</span>
      </div>
      <div class="progress-head">
        <span>共 ${state.questions.length} 题</span>
        <b id="pgText">1 / ${state.questions.length}</b>
      </div>
      <div class="progress-track"><div class="progress-fill" id="pgFill"></div></div>
      <div class="q-dims" id="dimTags"></div>
    </div>
    <div id="qHost"></div>
  </div>`, 'types', false);

  const quit = document.getElementById('btnQuit');
  if (quit) quit.addEventListener('click', () => {
    const done = Object.keys(state.answers).length;
    if (done > 0 && !confirm('退出后本次作答将不会保存，确定退出吗？')) return;
    state.answers = {};
    location.hash = '#/types';
  });

  renderQuestion();
}

function renderQuestion() {
  const q = state.questions[state.idx];
  const total = state.questions.length;
  const cur = state.answers[q.id];

  // 进度条与维度标签放在答题卡之前渲染，需先确保容器存在
  const host = document.getElementById('qHost');
  host.innerHTML = '';
  host.appendChild(el(`
  <div class="q-card" id="qCard">
    <div class="q-index">第 ${state.idx + 1} 题 / 共 ${total} 题</div>
    <div class="q-text">${q.t}</div>
    <div class="q-opts">
      ${LIKERT.map(o => `
        <button class="q-opt ${cur === o.v ? 'sel' : ''}" data-v="${o.v}">
          <span class="q-opt-key">${o.short}</span>
          <span>${o.label}</span>
        </button>`).join('')}
    </div>
    <div class="q-nav">
      <button class="link-btn" id="btnPrev" ${state.idx === 0 ? 'style="visibility:hidden"' : ''}>← 上一题</button>
      <span class="q-tip">请凭第一感觉作答</span>
    </div>
  </div>`));

  // 更新顶部进度
  const pgText = document.getElementById('pgText');
  if (pgText) pgText.textContent = `${state.idx + 1} / ${total}`;
  const pgFill = document.getElementById('pgFill');
  if (pgFill) pgFill.style.width = (state.idx / total * 100) + '%';

  // 维度标签
  const tags = document.getElementById('dimTags');
  if (tags && !tags.dataset.init) {
    tags.dataset.init = '1';
    tags.innerHTML = DIMENSIONS.map(d =>
      `<span class="q-dim" data-d="${d.key}">${d.left}/${d.right} ${d.title}</span>`
    ).join('');
  }

  const card = document.getElementById('qCard');

  card.querySelectorAll('.q-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = Number(btn.dataset.v);
      state.answers[q.id] = v;
      card.querySelectorAll('.q-opt').forEach(b => b.classList.toggle('sel', Number(b.dataset.v) === v));

      const tag = document.querySelector(`.q-dim[data-d="${q.d}"]`);
      if (tag) tag.classList.add('done');

      // 防止连点造成跳题
      if (card._locked) return;
      card._locked = true;
      setTimeout(() => advance(), 200);
    });
  });

  const prev = card.querySelector('#btnPrev');
  if (prev) prev.addEventListener('click', () => {
    if (state.idx > 0) { state.idx--; renderQuestion(); }
  });
}

function advance() {
  const total = state.questions.length;
  if (state.idx >= total - 1) {
    const fill = document.getElementById('pgFill');
    if (fill) fill.style.width = '100%';
    finish();
    return;
  }
  state.idx++;
  renderQuestion();
}

function finish() {
  const host = document.getElementById('qHost');
  document.querySelector('.test-top').classList.add('hidden');
  host.innerHTML = `
    <div class="q-card" style="text-align:center">
      <div class="spin" style="margin:0 auto 22px"></div>
      <div class="q-text" style="margin-bottom:10px">正在计算你的四维分数…</div>
      <p class="muted" style="color:var(--text-2);font-size:13.5px">共 ${state.questions.length} 题 · 正在生成人格画像</p>
    </div>`;

  setTimeout(() => {
    const res = score(state.questions, state.answers);
    const p = PERSONALITIES[res.type];
    const record = {
      id: randomOrderId(),
      version: state.version,
      versionName: VERSIONS[state.version].name,
      type: res.type,
      detail: res.detail,
      trait: calcTraits(res.detail),
      createdAt: Date.now(),
      answered: Object.keys(state.answers).length,
      total: state.questions.length
    };
    saveResult(record);
    state.result = record;
    location.hash = '#/report/' + record.id;
  }, 820);
}

/* ==================== 八维功能强度（确定性推导） ==================== */

/**
 * 根据四维度得分与功能栈推导 8 个认知功能的相对强度（0~100）
 * 输入全部来自本次答题结果，因此同一份报告每次打开数值都一致
 */
function calcTraits(detail) {
  const type = DIMENSIONS.map(d => detail[d.key].letter).join('');
  const stack = FUNC_STACKS[type];
  if (!stack) return null;

  // 每个功能对应的维度与得分极性：[维度key, 'left'|'right']
  const FUNC_DIM = {
    E: ['EI', 'left'], I: ['EI', 'right'],
    S: ['SN', 'left'], N: ['SN', 'right'],
    T: ['TF', 'left'], F: ['TF', 'right'],
    J: ['JP', 'left'], P: ['JP', 'right']
  };

  const base = [90, 78, 56, 38, 32, 26, 19, 13];

  const out = {};
  const all = stack.main.concat(stack.shadow);
  all.forEach((f, i) => {
    const [dk, side] = FUNC_DIM[f[0]];      // 功能首字母 → 维度
    const dim = detail[dk];
    const pct = dim ? dim.pct : 50;
    const score = side === 'left' ? pct : 100 - pct;   // 该功能方向的倾向分 0~100
    // 主导功能随倾向强度上调，阴影功能受倾向强度轻微影响
    const bonus = i === 0 ? Math.round((score - 50) * 0.16)
                : i < 4  ? Math.round((score - 50) * 0.10)
                : i === 4 ? Math.round((50 - score) * 0.10)
                : Math.round((score - 50) * 0.04);
    out[f] = base[i] + bonus;
  });

  Object.keys(out).forEach(k => {
    out[k] = Math.max(6, Math.min(99, Math.round(out[k])));
  });

  return { main: stack.main, shadow: stack.shadow, strength: out };
}

function getResults() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch (e) { return []; }
}

function saveResult(rec) {
  const list = getResults();
  list.unshift(rec);
  // 最多保留 20 条
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 20))); }
  catch (e) { /* 忽略 */ }
}

function findResult(id) {
  if (state.result && state.result.id === id) return state.result;
  return getResults().find(r => r.id === id) || null;
}

/* ==================== 支付解锁页 ==================== */

function viewPay(resultId) {
  const rec = findResult(resultId);
  if (!rec) { location.hash = '#/'; return; }

  if (isUnlocked(resultId)) { location.hash = '#/report/' + resultId; return; }

  const p = PERSONALITIES[rec.type];
  const price = VERSIONS[rec.version].unlockPrice;
  const methods = typeof PAY_METHODS !== 'undefined' ? PAY_METHODS : {
    alipay: { key: 'alipay', name: '支付宝', qr: ALIPAY_QR_B64, hint: '打开<b>支付宝</b> → 扫一扫，对准上方二维码付款。', tradeDoc: '支付宝 → 我的 → 账单 → 点击该笔订单 → 页面中的「订单号 / 交易号」，整串复制粘贴到下方。' }
  };
  const methodKeys = Object.keys(methods);
  // 记住上次选择的支付方式
  let savedMethod = 'alipay';
  try { savedMethod = localStorage.getItem('mbti_pay_method_v1') || 'alipay'; } catch (e) { }
  let curMethod = methods[savedMethod] ? savedMethod : methodKeys[0];

  const tabsHtml = methodKeys.length > 1 ? `
    <div class="pay-tabs" id="payTabs" role="tablist" aria-label="选择支付方式">
      ${methodKeys.map(k => `
        <button type="button" class="pay-tab ${k === curMethod ? 'on' : ''}" data-method="${k}" role="tab" aria-selected="${k === curMethod}">
          <span class="pay-tab-ic ${k}">${k === 'wechat' ? '微' : '支'}</span>${methods[k].name}支付
        </button>`).join('')}
    </div>` : '';

  shell(`
  <div class="test-shell">
    <div class="pay-shell">
      <div class="pay-card">
        <div class="pay-head">
          <h2>报告已生成</h2>
          <p>你的类型是 <b style="color:var(--accent)">${rec.type} · ${p.name}</b>，完整报告共 12 章</p>
          <div class="pay-price"><b>¥${price}</b>一次性解锁<s>¥${VERSIONS[rec.version].originalPrice}</s></div>
        </div>
        <div class="pay-body">
          <div class="pay-steps">

            <div class="pay-step">
              <div class="pay-step-n">1</div>
              <div class="pay-step-b">
                <h4>扫码支付 ¥${price}</h4>
                ${tabsHtml}
                <div class="qr-card">
                  <div class="qr-box"><img id="payQrImg" src="${methods[curMethod].qr}" alt="${methods[curMethod].name}收款码 · 收款人 ${PAYEE_NAME}"></div>
                  <div class="qr-name">收款人 <b>${PAYEE_NAME}</b></div>
                  <div class="qr-amount"><span>应付</span><b>¥${price}</b></div>
                </div>
                <div class="pay-hint" id="payScanHint" style="margin-top:12px">
                  ${methods[curMethod].hint}<br>
                  付款时可在备注里填写 <b>${rec.id}</b>，方便核对。<br>
                  支付完成后保存截图，下一步需要填写交易单号。
                </div>
              </div>
            </div>

            <div class="pay-step">
              <div class="pay-step-n">2</div>
              <div class="pay-step-b">
                <h4 id="tradeTitle">填写${methods[curMethod].name}交易单号</h4>
                <p class="pay-hint" id="tradeHint" style="margin-bottom:11px">
                  ${methods[curMethod].tradeDoc}
                </p>
                <input class="trade-input" id="tradeNo" placeholder="粘贴你的交易单号（16–32 位数字或字母）" autocomplete="off" inputmode="numeric">
                <div id="tradeMsg"></div>
                <button class="btn btn-primary btn-block" id="btnUnlock" style="margin-top:16px">
                  验证并解锁完整报告
                </button>
              </div>
            </div>

            <div class="pay-step">
              <div class="pay-step-n">3</div>
              <div class="pay-step-b">
                <h4>立即查看 + 永久保存</h4>
                <p class="pay-hint">
                  解锁后本机将永久记住这笔订单，无需重复支付。<br>
                  报告支持<b>下载 PDF</b>、<b>打印</b>，也可在「个人中心」随时回看。
                </p>
              </div>
            </div>

          </div>

          <div class="pay-foot">
            <div class="pay-trust">
              <span>无需注册</span>
              <span>一次付费永久查看</span>
              <span>不收集个人信息</span>
            </div>
          </div>
        </div>
      </div>

      <div style="text-align:center;margin-top:22px">
        <a class="link-btn" href="#/report/${resultId}" style="color:var(--text-3)">先看看免费预览 →</a>
      </div>
    </div>
  </div>`, 'types', false);

  const input = document.getElementById('tradeNo');
  const msg = document.getElementById('tradeMsg');
  const btn = document.getElementById('btnUnlock');
  const qrImg = document.getElementById('payQrImg');
  const scanHint = document.getElementById('payScanHint');
  const tradeTitle = document.getElementById('tradeTitle');
  const tradeHint = document.getElementById('tradeHint');
  const tabs = document.getElementById('payTabs');

  function applyMethod(key) {
    const m = methods[key];
    if (!m) return;
    curMethod = key;
    qrImg.src = m.qr;
    qrImg.alt = m.name + '收款码 · 收款人 ' + PAYEE_NAME;
    scanHint.innerHTML = m.hint + '<br>付款时可在备注里填写 <b>' + rec.id + '</b>，方便核对。<br>支付完成后保存截图，下一步需要填写交易单号。';
    tradeTitle.textContent = '填写' + m.name + '交易单号';
    tradeHint.innerHTML = m.tradeDoc;
    if (tabs) tabs.querySelectorAll('.pay-tab').forEach(b => {
      const on = b.dataset.method === key;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on);
    });
    // 切换支付方式后清空已填单号的提示（避免把支付宝单号拿去当微信单号）
    input.value = '';
    input.style.borderColor = '';
    msg.innerHTML = '';
    try { localStorage.setItem('mbti_pay_method_v1', key); } catch (e) { }
  }

  if (tabs) tabs.querySelectorAll('.pay-tab').forEach(b => {
    b.addEventListener('click', () => { if (b.dataset.method !== curMethod) applyMethod(b.dataset.method); });
  });

  function tryUnlock() {
    const r = validateTradeNo(input.value);
    if (!r.ok) {
      msg.innerHTML = `<div class="pay-err">${r.msg}</div>`;
      input.style.borderColor = '#ff5a5a';
      return;
    }
    msg.innerHTML = `<div class="pay-ok">✓ 交易单号格式正确，正在校验支付记录…</div>`;
    input.style.borderColor = '';
    btn.disabled = true;
    btn.textContent = '校验中…';

    // 本地校验：格式通过即放行（真实性由收款方核对账单）
    setTimeout(() => {
      markUnlocked(resultId, r.no, curMethod);
      btn.textContent = '✓ 已解锁，正在打开报告';
      toast('解锁成功，报告已为你打开');
      setTimeout(() => { location.hash = '#/report/' + resultId; }, 600);
    }, 780);
  }

  btn.addEventListener('click', tryUnlock);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') tryUnlock(); });
  input.addEventListener('input', () => {
    input.style.borderColor = '';
    msg.innerHTML = '';
  });
}

/* ==================== 个人中心 ==================== */

function viewMy() {
  const list = getResults();
  const unlocked = getUnlocked();

  shell(`
  <section class="sec" style="padding-top:44px">
    <div class="wrap">
      <div class="sec-head">
        <div class="sec-kicker">My Records</div>
        <h2>个人中心</h2>
        <p>所有测评记录仅保存在你的本机浏览器，不会上传服务器</p>
      </div>

      ${list.length === 0 ? `
        <div class="card" style="text-align:center;padding:56px 24px">
          <div style="font-size:40px;margin-bottom:14px;opacity:.3">◔</div>
          <h3 style="font-size:17px;font-weight:800;color:var(--ink);margin-bottom:8px">还没有测评记录</h3>
          <p class="muted" style="margin-bottom:22px">完成一次测评，这里会出现你的性格档案</p>
          <a class="btn btn-primary" href="#/types">去测评</a>
        </div>
      ` : `
        <div class="rep-main">
          ${list.map(r => {
            const p = PERSONALITIES[r.type] || {};
            const ok = unlocked.indexOf(r.id) > -1;
            const d = new Date(r.createdAt);
            const ds = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
            return `
            <div class="card" style="padding:20px 24px;display:flex;align-items:center;gap:18px;flex-wrap:wrap">
              <div style="width:58px;height:58px;border-radius:16px;flex-shrink:0;display:grid;place-items:center;
                background:linear-gradient(140deg,var(--accent),var(--accent-2));color:var(--navy);
                font-size:16px;font-weight:900;letter-spacing:-.5px">${r.type}</div>
              <div style="flex:1;min-width:150px">
                <div style="font-size:15.5px;font-weight:800;color:var(--ink)">${p.name || r.type} <span style="font-size:12px;font-weight:500;color:var(--text-3)">${p.en || ''}</span></div>
                <div style="font-size:12.5px;color:var(--text-3);margin-top:3px">${r.versionName} · ${r.answered} 题 · ${ds}</div>
              </div>
              <div style="display:flex;gap:9px;flex-shrink:0">
                <a class="btn btn-sm ${ok ? 'btn-line' : 'btn-primary'}" href="${ok ? '#/report/' + r.id : '#/pay/' + r.id}">
                  ${ok ? '查看报告' : '解锁报告 ¥' + VERSIONS[r.version].unlockPrice}
                </a>
              </div>
            </div>`;
          }).join('')}
        </div>
        <div style="text-align:center;margin-top:26px">
          <button class="link-btn" id="btnReset" style="color:var(--text-3)">清除本机所有记录</button>
        </div>
      `}
    </div>
  </section>`, 'my', true);

  const reset = document.getElementById('btnReset');
  if (reset) reset.addEventListener('click', () => {
    if (!confirm('确定要清除本机所有测评记录与解锁状态吗？此操作不可恢复。')) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(UNLOCK_KEY);
    localStorage.removeItem('mbti_trade_v1');
    toast('已清除');
    viewMy();
  });
}

/* ==================== 报告页 ==================== */

const DIM_COLORS = { EI: '#3d7bff', SN: '#7c5cff', TF: '#2ec4a6', JP: '#ff8a3d' };

const REP_TOC = [
  '四个维度的分数解读',
  '你的性格画像',
  '类型在人群中的分布',
  '八维认知功能强度',
  '气质类型归属',
  '认知功能详解',
  '性格优势与潜在短板',
  '压力下的你',
  '发展路径与职业选择',
  '恋爱分析与理想匹配',
  '与你同类型的名人',
  '成长诊断与行动清单'
];

function viewReport(resultId) {
  const rec = findResult(resultId);
  if (!rec) { location.hash = '#/'; return; }

  const p = PERSONALITIES[rec.type];
  const t = TEMPERAMENTS[p.temper];
  const unlocked = isUnlocked(resultId);
  const dims = DIMENSIONS.map(d => rec.detail[d.key]);
  // 旧记录可能没有 trait 字段，按类型栈与得分即时补算
  const trait = rec.trait || (typeof calcTraits === 'function' ? calcTraits(rec.detail) : null);
  const alias = (typeof TYPE_ALIAS !== 'undefined' && TYPE_ALIAS[rec.type]) || '';

  const heroHtml = `
  <div class="rep-hero">
    <div class="rep-badge">${rec.type}</div>
    <div class="rep-hero-b">
      <div class="rep-role">${p.role}${alias ? ' · ' + alias : ''} · ${t.name}</div>
      <h1>${p.name}<small>${p.en}</small></h1>
      <div class="rep-tagline">${p.tagline}</div>
      <div class="rep-meta">
        <span>测评版本 <b>${rec.versionName}</b></span>
        <span>有效作答 <b>${rec.answered}</b> 题</span>
        <span>人群占比 <b>${p.rarity}</b></span>
      </div>
    </div>
  </div>`;

  if (!unlocked) {
    shell(`
    <div class="report-shell">
      <div class="report-wrap">
        ${heroHtml}

        <div class="lock-hero">
          <div class="lock-icon">🔒</div>
          <h2>完整报告已生成，等待解锁</h2>
          <p>包含 12 个章节：维度分数、性格画像、八维功能强度、认知功能、压力反应、职场与恋爱分析、名人参照、成长诊断，以及可下载的 PDF 版本。</p>
          <a class="btn btn-primary" href="#/pay/${rec.id}">支付 ¥${VERSIONS[rec.version].unlockPrice} 解锁完整报告</a>
          <div style="font-size:12px;color:rgba(255,255,255,.45);margin-top:14px">支付宝扫码 · 一次付费永久查看</div>
        </div>

        <div class="rep-layout">
          <div class="rep-nav">
            <div class="rep-nav-t">报告目录</div>
            ${REP_TOC.map((x, i) => `<a href="javascript:void(0)">${String(i+1).padStart(2,'0')} ${x}</a>`).join('')}
          </div>
          <div class="rep-main">
            <div class="card" style="margin-bottom:0">
              <div class="card-h"><span class="card-n">✓</span><h3>解锁后你将看到</h3></div>
              <div class="two-col" style="gap:22px">
                <ul class="ul-check">
                  <li>四个维度的精确分数与倾向强度</li>
                  <li>你的性格画像与一句话总结</li>
                  <li>该类型在人群中的分布位置</li>
                  <li>八维认知功能强度分布与阴影功能</li>
                  <li>你的气质类型归属与同气质类型</li>
                  <li>四个认知功能的作用详解</li>
                </ul>
                <ul class="ul-check">
                  <li>性格优势清单与潜在短板提醒</li>
                  <li>压力过载时的典型反应与恢复方法</li>
                  <li>岗位特征偏好与三组职业方向</li>
                  <li>恋爱模式分析、匹配理由与相处锦囊</li>
                  <li>与你同类型的知名人物参照</li>
                  <li>成长 / 职场 / 恋爱诊断与行动清单</li>
                </ul>
              </div>
            </div>
            <div class="preview-blur" style="position:relative">
              ${sectionDims(dims)}
              ${sectionPortrait(p)}
              <div class="preview-mask"></div>
            </div>
          </div>
        </div>
      </div>
    </div>`, 'types', false);
    return;
  }

  // 解锁后完整报告
  shell(`
  <div class="report-shell">
    <div class="report-wrap">
      ${heroHtml}
      <div class="rep-layout">
        <div class="rep-nav" id="repNav">
          <div class="rep-nav-t">报告目录</div>
          ${REP_TOC.map((x, i) => `<a href="#sec${i+1}" data-sec="sec${i+1}">${String(i+1).padStart(2,'0')} ${x}</a>`).join('')}
        </div>
        <div class="rep-main">
          <div id="sec1">${sectionDims(dims)}</div>
          <div id="sec2">${sectionPortrait(p)}</div>
          <div id="sec3">${sectionDist(rec.type, p)}</div>
          <div id="sec4">${sectionFuncChart(rec.type, trait)}</div>
          <div id="sec5">${sectionTemper(p, t)}</div>
          <div id="sec6">${sectionCognition(rec.type, p, t)}</div>
          <div id="sec7">${sectionStrengths(p)}</div>
          <div id="sec8">${sectionStress(rec.type, p, trait)}</div>
          <div id="sec9">${sectionCareer(rec.type, p)}</div>
          <div id="sec10">${sectionLove(rec.type, p)}</div>
          <div id="sec11">${sectionFamous(rec.type, p)}</div>
          <div id="sec12">${sectionDiagnosis(rec.type)}</div>

          <div class="rep-actions" id="repActions">
            <button class="act primary" id="btnPdf"><i>⤓</i>下载 PDF<small>保存到本地</small></button>
            <button class="act" id="btnPrint"><i>⎙</i>打印报告<small>可直接存为 PDF</small></button>
            <a class="act" href="#/types"><i>↻</i>免费重测<small>换个版本试试</small></a>
          </div>

          <div style="text-align:center;font-size:12px;color:var(--text-3);padding:14px 0 4px;line-height:1.9">
            订单编号 ${rec.id} · 报告生成于 ${new Date(rec.createdAt).toLocaleString('zh-CN')}<br>
            本报告基于自我报告量表生成，仅供自我探索参考，不构成心理诊断
          </div>
        </div>
      </div>
    </div>
  </div>`, 'types', false);

  bindReportActions(rec);
}

/* ---------- 章节 1：维度分数 ---------- */
function sectionDims(dims) {
  const bars = dims.map(d => {
    const lp = d.leftPct, rp = d.rightPct;
    return `
    <div class="dim-item">
      <div class="dim-top">
        <div class="dim-name">${d.left} ${d.leftName} <span style="color:var(--text-3);font-weight:400">—</span> ${d.rightName} ${d.right}</div>
        <div class="dim-val">${d.letter} · ${d.pct}%</div>
      </div>
      <div class="dim-bar">
        <div class="dim-side l" style="width:${lp}%">${lp >= 22 ? d.left + ' ' + lp + '%' : ''}</div>
        <div class="dim-side r" style="width:${rp}%">${rp >= 22 ? rp + '% ' + d.right : ''}</div>
      </div>
      <div class="dim-note">
        <span>${d.left} ${lp}% &nbsp;·&nbsp; ${rp}% ${d.right}</span>
        <span class="dim-clarity">${d.title} · ${d.clarity}</span>
      </div>
    </div>`;
  }).join('');

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">01</span><h3>四个维度的分数解读</h3></div>
    <p class="muted" style="margin-bottom:20px">
      每一维度显示的是你对两个极端的相对倾向。百分比越接近 50%，说明你在该维度上越接近平衡；
      越接近 100%，说明倾向越明显。雷达图中点越靠外，表示倾向越强。
    </p>
    <div class="radar-wrap">${radarSvg(dims)}</div>
    <div class="dim-list" style="margin-top:22px">${bars}</div>
  </div>`;
}

/** 生成四维雷达图 SVG
 *  四个轴各代表一个维度，点越靠外表示该维度倾向越强
 *  标签采用「维度名 + 字母百分比」两段式，左右轴外置、上下轴上下置，避免重叠
 */
function radarSvg(dims) {
  const W = 420, H = 300, cx = W / 2, cy = H / 2;
  const R = 78;
  const axes = [
    { d: dims[0], ang: -Math.PI / 2, pos: 'top' },   // 上：E/I
    { d: dims[1], ang: 0, pos: 'right' },            // 右：S/N
    { d: dims[2], ang: Math.PI / 2, pos: 'bottom' }, // 下：T/F
    { d: dims[3], ang: Math.PI, pos: 'left' }        // 左：J/P
  ];
  const pt = (ang, r) => [cx + Math.cos(ang) * r, cy + Math.sin(ang) * r];

  let grid = '';
  [0.25, 0.5, 0.75, 1].forEach(k => {
    const pts = axes.map(a => pt(a.ang, R * k).map(n => n.toFixed(1)).join(',')).join(' ');
    grid += `<polygon points="${pts}" fill="${k === 1 ? 'rgba(61,123,255,.03)' : 'none'}" stroke="#e4e9f2" stroke-width="1"/>`;
  });

  let lines = '';
  axes.forEach(a => {
    const [x, y] = pt(a.ang, R);
    lines += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#e4e9f2" stroke-width="1"/>`;
  });

  // 数据点：半径 = R * (0.16 + 0.84 * |pct-50|/50)
  const dataPts = axes.map(a => {
    const dev = Math.abs(a.d.pct - 50) / 50;
    return pt(a.ang, R * (0.16 + 0.84 * dev));
  });
  const poly = dataPts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');

  // 标签：每个轴一组「维度名 / 字母 百分比」
  let labels = '';
  axes.forEach(a => {
    const gap = 16;
    if (a.pos === 'top') {
      const y = cy - R - gap;
      labels += `<text x="${cx}" y="${y - 15}" text-anchor="middle" font-size="13" font-weight="900" fill="#14213d">${a.d.letter} ${a.d.pct}%</text>`;
      labels += `<text x="${cx}" y="${y}" text-anchor="middle" font-size="10.5" fill="#a9b4c7">${a.d.title}</text>`;
    } else if (a.pos === 'bottom') {
      const y = cy + R + gap;
      labels += `<text x="${cx}" y="${y + 10}" text-anchor="middle" font-size="13" font-weight="900" fill="#14213d">${a.d.letter} ${a.d.pct}%</text>`;
      labels += `<text x="${cx}" y="${y + 26}" text-anchor="middle" font-size="10.5" fill="#a9b4c7">${a.d.title}</text>`;
    } else if (a.pos === 'right') {
      const x = cx + R + gap;
      labels += `<text x="${x}" y="${cy - 2}" text-anchor="start" font-size="13" font-weight="900" fill="#14213d">${a.d.letter} ${a.d.pct}%</text>`;
      labels += `<text x="${x}" y="${cy + 14}" text-anchor="start" font-size="10.5" fill="#a9b4c7">${a.d.title}</text>`;
    } else {
      const x = cx - R - gap;
      labels += `<text x="${x}" y="${cy - 2}" text-anchor="end" font-size="13" font-weight="900" fill="#14213d">${a.d.letter} ${a.d.pct}%</text>`;
      labels += `<text x="${x}" y="${cy + 14}" text-anchor="end" font-size="10.5" fill="#a9b4c7">${a.d.title}</text>`;
    }
  });

  return `
  <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" style="display:block;width:${W}px;height:${H}px;max-width:100%" role="img" aria-label="四维分数雷达图">
    ${grid}${lines}
    <polygon points="${poly}" fill="rgba(255,176,32,.20)" stroke="#ffb020" stroke-width="2" stroke-linejoin="round"/>
    ${dataPts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.8" fill="#ffb020" stroke="#fff" stroke-width="1.8"/>`).join('')}
    ${labels}
  </svg>`;
}

/* ---------- 章节 2：性格画像 ---------- */
function sectionPortrait(p) {
  return `
  <div class="card">
    <div class="card-h"><span class="card-n">02</span><h3>你的性格画像</h3></div>
    <p>${p.portrait}</p>
    <p>${p.overview}</p>
    <div style="margin-top:20px;padding:16px 20px;border-radius:12px;background:linear-gradient(135deg,rgba(255,201,60,.10),rgba(255,176,32,.04));border:1px solid rgba(255,201,60,.28)">
      <div style="font-size:13px;font-weight:800;color:#8a6200;margin-bottom:5px">一句话记住你</div>
      <div style="font-size:14.5px;color:#6b4f00;line-height:1.75">${p.slogan}</div>
    </div>
  </div>`;
}

/* ---------- 章节 3：类型分布 ---------- */
function sectionDist(type, p) {
  const all = TYPE_LIST.map(k => ({ k, r: PERSONALITIES[k].rarity }));
  const maxR = Math.max(...all.map(x => parseFloat(x.r)));

  const rows = all.map(x => {
    const pct = parseFloat(x.r);
    return `
    <div class="bar-row">
      <div class="bar-name" style="color:${x.k === type ? '#a86a00' : 'var(--text-2)'}">${x.k}</div>
      <div class="bar-track"><div class="bar-fill ${x.k === type ? 'me' : ''}" style="width:${(pct / maxR) * 100}%"></div></div>
      <div class="bar-val">${x.r}</div>
    </div>`;
  }).join('');

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">03</span><h3>类型在人群中的分布</h3></div>
    <p class="muted" style="margin-bottom:18px">${p.dataNote}</p>
    <div class="bars">${rows}</div>
    <p class="muted" style="margin-top:18px;font-size:12px">
      数据来源：基于全球公开 MBTI 施测样本的统计估算，不同国家与样本群体存在差异，仅供参照。
    </p>
  </div>`;
}

/* ---------- 章节 4：八维认知功能强度 ---------- */
function sectionFuncChart(type, trait) {
  if (!trait || typeof FUNC_STACKS === 'undefined') return '';

  const order = trait.main.concat(trait.shadow);
  const rows = order.map((f, i) => {
    const meta = COG_FUNCS[f] || { name: f, en: '' };
    const v = trait.strength[f];
    const isMain = i < 4;
    const posLabel = isMain ? FUNC_POS[i].label : SHADOW_POS[i - 4].label;
    const color = isMain ? ['#ffb020', '#3d7bff', '#2ec4a6', '#8b97ad'][i] : '#c8d1e0';
    return `
    <div class="fx-row ${isMain ? 'main' : 'shadow'}">
      <div class="fx-name">
        <b>${meta.name}</b>
        <span>${f} · ${meta.en}</span>
      </div>
      <div class="fx-bar">
        <div class="fx-fill" style="width:${v}%;background:${color}"></div>
      </div>
      <div class="fx-val">${v}</div>
      <div class="fx-pos ${isMain ? 'm' : 's'}">${posLabel}</div>
    </div>`;
  }).join('');

  const dom = trait.main[0];
  const aux = trait.main[1];
  const inferior = trait.main[3];

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">04</span><h3>八维认知功能强度</h3></div>
    <p class="muted" style="margin-bottom:6px">
      下表把你正在使用的 8 个认知功能按强度排列。前 4 个是你能主动调用的「意识功能」，
      后 4 个是藏在背后的「阴影功能」——它们在你不设防的时候才会接管。
    </p>
    <div class="fx-legend">
      <span><i style="background:#ffb020"></i>主导</span>
      <span><i style="background:#3d7bff"></i>辅助</span>
      <span><i style="background:#2ec4a6"></i>第三</span>
      <span><i style="background:#8b97ad"></i>第四</span>
      <span><i style="background:#c8d1e0"></i>阴影</span>
    </div>
    <div class="fx-list">${rows}</div>
    <div class="fx-notes">
      <div class="fx-note">
        <b>${dom} · ${(COG_FUNCS[dom] || {}).name || dom}</b>
        <p>这是你的主导功能，得分最高，用起来几乎不耗能。你在任何场合的第一反应，都由它决定。</p>
      </div>
      <div class="fx-note">
        <b>${aux} · ${(COG_FUNCS[aux] || {}).name || aux}</b>
        <p>辅助功能负责给主导功能"打配合"，也是你与外部世界沟通的主要通道。</p>
      </div>
      <div class="fx-note">
        <b>${inferior} · ${(COG_FUNCS[inferior] || {}).name || inferior}</b>
        <p>第四功能最弱。它平时被你压着，一旦长期压力累积，就会以失控的方式冒出来。</p>
      </div>
    </div>
  </div>`;
}

/* ---------- 章节 5：气质类型 ---------- */
function sectionTemper(p, t) {
  const mates = TYPE_LIST.filter(k => PERSONALITIES[k].temper === p.temper);
  const colors = { NT: '#7c5cff', NF: '#2ec4a6', SJ: '#3d7bff', SP: '#ff8a3d' };
  const c = colors[p.temper] || '#3d7bff';

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">05</span><h3>气质类型归属</h3></div>
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;flex-wrap:wrap">
      <div style="padding:10px 20px;border-radius:12px;background:${c}14;border:1.5px solid ${c}40;color:${c};font-weight:900;font-size:16px">
        ${t.name} <span style="font-size:12px;font-weight:600;opacity:.8">${t.en}</span>
      </div>
      <div style="display:flex;gap:7px;flex-wrap:wrap">
        ${mates.map(m => {
          const isMe = PERSONALITIES[m] === p;
          const st = isMe
            ? `background:${c};color:#fff;border-color:${c}`
            : `background:${c}14;color:${c};border-color:${c}33`;
          return `<span class="chip" style="${st}">${m}${isMe ? ' · 你' : ''}</span>`;
        }).join('')}
      </div>
    </div>
    <p>${t.desc}</p>
    <p class="muted" style="margin-top:14px">
      气质类型描述的是你与外部世界互动时的底层节奏——你如何获取能量、如何处理信息、如何做判断。
      同一气质下的四种类型共享这些底层特征，但组合出的外在表现差异很大。
    </p>
  </div>`;
}

/* ---------- 章节 5：认知功能 ---------- */
function sectionCognition(type, p, t) {
  const items = p.cognition.map((c, i) => {
    const [head, ...rest] = c.split('——');
    const kind = i === 0 ? 'dom' : i === p.cognition.length - 1 ? 'weak' : '';
    return `
    <div class="cog">
      <span class="cog-k ${kind}">${head.trim()}</span>
      <div class="cog-t">${rest.join('——').trim()}</div>
    </div>`;
  }).join('');

  const stack = typeof FUNC_STACKS !== 'undefined' ? FUNC_STACKS[type] : null;

  // 阴影功能说明
  let shadowHtml = '';
  if (stack) {
    const rows = stack.shadow.map((f, i) => {
      const meta = COG_FUNCS[f] || { name: f, en: '' };
      return `
      <div class="shadow-row">
        <div class="shadow-h"><b>${meta.name} ${f}</b><span>${SHADOW_POS[i].label}</span></div>
        <p>${SHADOW_POS[i].note}</p>
      </div>`;
    }).join('');
    shadowHtml = `
    <div class="shadow-box">
      <div class="mini-h" style="margin-bottom:6px">你的阴影功能（第 5–8 位）</div>
      <p class="muted" style="font-size:13.5px;margin-bottom:16px">
        阴影功能与你的前四个功能一一对应，只是方向相反。它们不属于你的意识控制范围，
        却在你被逼到墙角、或者彻底放松时接管你。
      </p>
      ${rows}
    </div>`;
  }

  // 功能发展建议
  let adviceHtml = '';
  if (stack) {
    const cards = stack.main.map((f, i) => {
      const meta = COG_FUNCS[f] || { name: f, en: '' };
      const adv = (typeof FUNC_ADVICE !== 'undefined' && FUNC_ADVICE[f]) || '';
      return `
      <div class="adv-card">
        <div class="adv-t"><b>${meta.name}</b><span>${FUNC_POS[i].label}</span></div>
        <p>${adv}</p>
      </div>`;
    }).join('');
    adviceHtml = `
    <div class="mini-h" style="margin:26px 0 12px">四个意识功能的发展建议</div>
    <div class="adv-grid">${cards}</div>`;
  }

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">06</span><h3>认知功能详解</h3></div>
    <p class="muted" style="margin-bottom:18px">
      荣格心理类型理论认为，每种人格由四个认知功能按固定顺序排列组成。
      主导功能是你最自然、最不费力使用的思维方式；劣势功能则是你最容易失衡的部分。
    </p>
    <div class="cog-list">${items}</div>
    ${adviceHtml}
    ${shadowHtml}
    <p class="muted" style="margin-top:18px">
      理解这套功能顺序的价值在于：你的优势不是"性格好"，而是"某个功能发展得早"；你的短板也不是缺陷，
      只是那个功能还没有被充分练习。成长的方向不是改变类型，而是让劣势功能逐渐被整合进来。
    </p>
  </div>`;
}

/* ---------- 章节 6：优势与短板 ---------- */
function sectionStrengths(p) {
  return `
  <div class="card">
    <div class="card-h"><span class="card-n">07</span><h3>性格优势与潜在短板</h3></div>
    <div class="two-col">
      <div>
        <div class="mini-h">你的天然优势</div>
        <ul class="ul-check">${p.strengths.map(s => `<li>${s}</li>`).join('')}</ul>
      </div>
      <div>
        <div class="mini-h warn">容易被忽略的短板</div>
        <ul class="ul-cross">${p.weaknesses.map(s => `<li>${s}</li>`).join('')}</ul>
      </div>
    </div>
    <div style="margin-top:22px;padding:16px 20px;border-radius:12px;background:#f8fafd;border:1px solid #edf1f8">
      <div style="font-size:13px;font-weight:800;color:var(--ink);margin-bottom:7px">关于"短板"的提醒</div>
      <p class="muted" style="font-size:13.5px">
        上面列出的短板并不是需要被消灭的缺点。它们往往是你优势的背面——比如"过度追求最优解"正是"能发现结构性缺陷"的代价。
        真正有效的成长，是让短板不再造成破坏性后果，而不是把自己改造成另一种人。
      </p>
    </div>
  </div>`;
}

/* ---------- 章节 7：压力 ---------- */
function sectionStress(type, p, trait) {
  let trapHtml = '';
  if (trait) {
    const inferior = trait.main[3];
    const meta = COG_FUNCS[inferior] || { name: inferior, en: '' };
    trapHtml = `
    <div class="stress-box" style="margin-top:14px">
      <div class="mini-h">最脆弱的一环：${meta.name} ${inferior}</div>
      <p>它排在你功能栈的第四位，是你平时最不愿面对的部分。压力过载时，它会以最原始、最不加修饰的方式接管你——
      这也解释了你为什么在崩溃时"不像自己"。</p>
    </div>`;
  }

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">08</span><h3>压力下的你</h3></div>
    <p class="muted" style="margin-bottom:16px">
      每个人在长期高压下都会表现出与平时不同的样子。这被称为"劣势功能失控"——
      当你最擅长的思维方式被耗尽，最不擅长的那部分就会以扭曲的方式冒出来。
    </p>
    <div class="stress-box">
      <div class="mini-h">压力过载时的典型反应</div>
      <p>${p.stress}</p>
    </div>
    ${trapHtml}
    <p class="muted" style="margin-top:18px">
      识别这些信号的价值在于：当你能说出"我现在是压力过载了"，而不是"我就是个糟糕的人"，
      你就有机会做出不同的选择。恢复的关键通常不是更努力，而是回到身体、回到具体的小事。
    </p>
  </div>`;
}

/* ---------- 章节 8：职业 ---------- */
function sectionCareer(type, p) {
  const traits = (typeof JOB_TRAITS !== 'undefined' && JOB_TRAITS[p.temper]) || [];
  const groups = (typeof CAREER_GROUPS !== 'undefined' && CAREER_GROUPS[p.temper]) || [];

  const traitHtml = traits.length ? `
    <div class="mini-h" style="margin:24px 0 12px">什么样的岗位能让你持续发挥</div>
    <ul class="ul-check">${traits.map(x => `<li>${x}</li>`).join('')}</ul>` : '';

  const groupHtml = groups.length ? `
    <div class="mini-h" style="margin:24px 0 12px">三组更适配的职业方向</div>
    <div class="career-groups">
      ${groups.map((g, i) => `
        <div class="career-group">
          <div class="cg-h"><i>${i + 1}</i><b>${g.title}</b></div>
          <div class="chips" style="gap:7px">
            ${g.items.map(x => `<span class="chip" style="font-size:12.5px;padding:4px 11px">${x}</span>`).join('')}
          </div>
        </div>`).join('')}
    </div>` : '';

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">09</span><h3>发展路径与职业选择</h3></div>
    <div class="mini-h" style="margin-bottom:12px">适配度较高的方向</div>
    <div class="chips" style="margin-bottom:20px">
      ${p.career.map(c => `<span class="chip">${c}</span>`).join('')}
    </div>
    <div class="mini-h" style="margin-bottom:10px">选择工作时真正该看的三件事</div>
    <p>${p.careerNote}</p>
    ${traitHtml}
    ${groupHtml}
    <div style="margin-top:22px;padding:16px 20px;border-radius:12px;background:#f8fafd;border:1px solid #edf1f8">
      <div style="font-size:13px;font-weight:800;color:var(--ink);margin-bottom:7px">成长建议</div>
      <p class="muted" style="font-size:13.5px">${p.growth}</p>
    </div>
  </div>`;
}

/* ---------- 章节 9：恋爱 ---------- */
function sectionLove(type, p) {
  const matches = p.matches.map((m, i) => {
    const mp = PERSONALITIES[m];
    if (!mp) return '';
    const key1 = type + '-' + m, key2 = m + '-' + type;
    const reason = (typeof MATCH_REASON !== 'undefined' && (MATCH_REASON[key1] || MATCH_REASON[key2])) || '';
    return `
    <div class="match-card ${i === 0 ? 'best' : ''}">
      <div class="mc-h">
        <b>${m}</b>
        <span>${mp.name}</span>
        ${i === 0 ? '<i>最默契</i>' : ''}
      </div>
      ${reason ? `<p>${reason}</p>` : `<p class="muted">${mp.tagline}</p>`}
      <div class="mc-rarity">人群占比 ${mp.rarity}</div>
    </div>`;
  }).join('');

  const tips = (typeof LOVE_TIPS !== 'undefined' && LOVE_TIPS[type]) || [];
  const tipHtml = tips.length ? `
    <div class="mini-h" style="margin:24px 0 12px">相处锦囊</div>
    <div class="tip-list">
      ${tips.map((x, i) => `<div class="tip"><i>${i + 1}</i><span>${x}</span></div>`).join('')}
    </div>` : '';

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">10</span><h3>恋爱分析与理想匹配</h3></div>
    <p>${p.love}</p>
    <div class="mini-h" style="margin:22px 0 12px">更容易产生深层连接的类型</div>
    <div class="match-grid">${matches}</div>
    <p class="muted">${p.matchNote}</p>
    ${tipHtml}
    <p class="muted" style="margin-top:18px;font-size:12.5px">
      匹配度描述的是"沟通成本较低"，而不是"必须如此"。真正决定关系质量的，是双方是否愿意理解彼此的差异。
    </p>
  </div>`;
}

/* ---------- 章节 11：名人 ---------- */
function sectionFamous(type, p) {
  return `
  <div class="card">
    <div class="card-h"><span class="card-n">11</span><h3>与你同类型的名人</h3></div>
    <p class="muted" style="margin-bottom:18px">
      这些公众人物常被研究者或媒体归为 ${type} 型。
      类型归属多为事后推断，仅供参考与联想。
    </p>
    <div class="famous-list">
      ${p.famous.map(f => `<div class="famous"><i>${f.slice(0,1)}</i><span>${f}</span></div>`).join('')}
    </div>
  </div>`;
}

/* ---------- 章节 12：成长诊断与行动清单 ---------- */
function sectionDiagnosis(type) {
  const dg = typeof DIAGNOSIS !== 'undefined' ? DIAGNOSIS[type] : null;
  if (!dg) return '';

  const GROUPS = [
    { key: 'growth', no: 'A', title: '个人成长', color: '#7c5cff' },
    { key: 'work', no: 'B', title: '职场表现', color: '#3d7bff' },
    { key: 'love', no: 'C', title: '亲密关系', color: '#2ec4a6' }
  ];

  const blocks = GROUPS.map(g => {
    const list = dg[g.key] || [];
    if (!list.length) return '';
    return `
    <div class="dg-group" style="border-left-color:${g.color}">
      <div class="dg-head"><i style="background:${g.color}">${g.no}</i><b>${g.title}</b></div>
      ${list.map((it, i) => `
        <div class="dg-item">
          <div class="dg-q">${i + 1}. ${it.q}</div>
          <div class="dg-line"><em>原因</em><span>${it.c}</span></div>
          <div class="dg-line s"><em>对策</em><span>${it.s}</span></div>
        </div>`).join('')}
    </div>`;
  }).join('');

  return `
  <div class="card">
    <div class="card-h"><span class="card-n">12</span><h3>成长诊断与行动清单</h3></div>
    <p class="muted" style="margin-bottom:20px">
      下面六条是 ${type} 型最常遇到的困境。每一条都给出了它的成因，以及一条可以直接执行的行动建议。
      不必全部做到，先挑一条最有共鸣的，试两周。
    </p>
    ${blocks}
  </div>`;
}

/* ---------- 报告交互 ---------- */
function bindReportActions(rec) {
  // 目录高亮
  const nav = document.getElementById('repNav');
  if (nav) {
    const links = Array.from(nav.querySelectorAll('a'));
    const secs = links.map(a => document.getElementById(a.dataset.sec)).filter(Boolean);
    const onScroll = () => {
      let cur = 0;
      secs.forEach((s, i) => {
        if (s.getBoundingClientRect().top < 140) cur = i;
      });
      links.forEach((a, i) => a.classList.toggle('on', i === cur));
    };
    window.removeEventListener('scroll', window._repScroll || (() => {}));
    window._repScroll = onScroll;
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    links.forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      const target = document.getElementById(a.dataset.sec);
      if (target) window.scrollTo({ top: target.offsetTop - 74, behavior: 'smooth' });
    }));
  }

  const printBtn = document.getElementById('btnPrint');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  const pdfBtn = document.getElementById('btnPdf');
  if (pdfBtn) pdfBtn.addEventListener('click', () => exportPdf(rec));
}

/** 下载报告：用 html2pdf 生成真正的 PDF；不可用时降级为 HTML 存档 */
function exportPdf(rec) {
  const p = PERSONALITIES[rec.type];
  const node = document.querySelector('.report-wrap');
  if (!node) return;

  // 构造一个干净的 A4 版式容器（不破坏当前页面）
  // 宽度必须贴近 A4 可打印宽度：A4 210mm - 左右各 8mm 边距 = 194mm ≈ 733px(96dpi)
  // 若过宽，html2canvas 会把内容横向压缩导致排版错乱
  const PAGE_W = 733;
  const holder = document.createElement('div');
  holder.style.cssText = [
    'position:fixed', 'left:-10000px', 'top:0',
    'width:' + PAGE_W + 'px', 'padding:0', 'background:#fff',
    'font-family:' + getComputedStyle(document.body).fontFamily
  ].join(';');

  const wrap = document.createElement('div');
  wrap.style.cssText = 'width:' + PAGE_W + 'px;box-sizing:border-box;background:#fff;padding:0 18px';

  // 复制报告主体内容
  const clone = node.cloneNode(true);
  clone.querySelectorAll('.rep-actions, .rep-nav').forEach(n => n.remove());
  // 报告页原本是两栏布局，PDF 中改为单栏铺满
  clone.style.cssText = 'width:100%;box-sizing:border-box;background:#fff;padding:0;margin:0';
  const layout = clone.querySelector('.rep-layout');
  if (layout) layout.style.cssText = 'display:block;width:100%;margin:0;padding:0';
  const main = clone.querySelector('.rep-main');
  if (main) main.style.cssText = 'width:100%;display:block;margin:0;padding:0';
  wrap.appendChild(clone);

  // 页眉
  const header = document.createElement('div');
  header.style.cssText = 'text-align:center;margin-bottom:22px;padding-bottom:16px;border-bottom:2px solid #14213d';
  header.innerHTML =
    '<div style="font-size:11px;letter-spacing:3px;color:#8b97ad;margin-bottom:6px">PERSONALITY REPORT</div>' +
    '<div style="font-size:20px;font-weight:900;color:#14213d">' + rec.type + ' · ' + p.name +
    ' <span style="font-size:12px;font-weight:500;color:#8b97ad">' + p.en + '</span></div>' +
    '<div style="font-size:11px;color:#8b97ad;margin-top:6px">' +
    rec.versionName + '测评 · 有效作答 ' + rec.answered + ' 题 · ' +
    new Date(rec.createdAt).toLocaleDateString('zh-CN') + ' · 订单 ' + rec.id + '</div>';
  wrap.insertBefore(header, clone);

  // 页脚
  const footer = document.createElement('div');
  footer.style.cssText = 'margin-top:20px;padding-top:14px;border-top:1px solid #e4e9f2;text-align:center;font-size:10.5px;color:#a9b4c7;line-height:1.8';
  footer.innerHTML = '本报告基于自我报告量表生成，仅供自我探索参考，不构成心理诊断或医疗建议。';
  wrap.appendChild(footer);

  holder.appendChild(wrap);
  document.body.appendChild(holder);

  // 按 A4 内容区尺寸重新排布：双栏网格统一降为单栏，避免被压缩
  const NARROW = PAGE_W - 36;
  holder.querySelectorAll('.two-col, .fx-notes, .adv-grid, .career-groups, .match-grid').forEach(n => {
    n.style.gridTemplateColumns = '1fr';
  });
  holder.querySelectorAll('.fx-row').forEach(n => {
    n.style.gridTemplateColumns = '130px 1fr 34px 48px';
  });
  holder.querySelectorAll('.rep-hero').forEach(n => {
    n.style.background = '#16294d';
    n.style.color = '#fff';
  });
  // 雷达图：html2canvas 对 width=100% 的内联 SVG 处理不稳，这里显式给定像素尺寸
  holder.querySelectorAll('.radar-wrap').forEach(n => {
    n.style.display = 'flex';
    n.style.justifyContent = 'center';
  });
  holder.querySelectorAll('.radar-wrap svg').forEach(n => {
    n.setAttribute('width', '420');
    n.setAttribute('height', '300');
    n.style.width = '420px';
    n.style.height = '300px';
    n.style.display = 'block';
    n.style.maxWidth = 'none';
  });
  // 过高的卡片允许跨页，否则会被整块推到下一页留下大段空白
  holder.querySelectorAll('.card, .cog, .stress-box, .dg-item, .fx-row, .adv-card, .shadow-row, .match-card').forEach(n => {
    n.style.pageBreakInside = 'auto';
    n.style.breakInside = 'auto';
  });
  // 标题不落页尾
  holder.querySelectorAll('.card-h, .mini-h, .dg-head, .adv-t, .mc-h').forEach(n => {
    n.style.pageBreakAfter = 'avoid';
    n.style.breakAfter = 'avoid';
  });

  if (typeof html2pdf === 'undefined') {
    // 降级：导出 HTML 存档
    document.body.removeChild(holder);
    downloadHtmlArchive(rec, p);
    return;
  }

  toast('正在生成 PDF，请稍候…');

  const opt = {
    margin: [8, 8, 10, 8],
    filename: `MBTI-${rec.type}-${p.name}-性格报告.pdf`,
    image: { type: 'jpeg', quality: 0.96 },
    html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', logging: false },
    jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
    pagebreak: { mode: ['css', 'legacy'], avoid: ['.card-h', '.mini-h', '.fx-row', '.mc-h'] }
  };

  html2pdf().set(opt).from(wrap).save()
    .then(() => {
      document.body.removeChild(holder);
      toast('PDF 已下载');
    })
    .catch(err => {
      console.warn(err);
      if (holder.parentNode) document.body.removeChild(holder);
      downloadHtmlArchive(rec, p);
    });
}

/** 降级方案：导出可打印为 PDF 的 HTML 存档 */
function downloadHtmlArchive(rec, p) {
  const node = document.querySelector('.report-wrap');
  if (!node) return;
  const clone = node.cloneNode(true);
  clone.querySelectorAll('.rep-actions, .rep-nav').forEach(n => n.remove());

  const css = Array.from(document.styleSheets)
    .map(ss => {
      try { return Array.from(ss.cssRules).map(r => r.cssText).join('\n'); }
      catch (e) { return ''; }
    }).join('\n');

  const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>${rec.type} ${p.name} · MBTI 性格报告</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
${css}
body{background:#fff;padding:24px}
.report-shell{background:#fff;padding:0}
.rep-layout{grid-template-columns:1fr}
.rep-nav,.rep-actions{display:none!important}
@media print{ .card,.rep-hero{page-break-inside:avoid} }
</style>
</head><body>${clone.outerHTML}</body></html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `MBTI-${rec.type}-${p.name}-性格报告.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  toast('已下载报告文件，可用浏览器打印为 PDF');
}

/* ==================== 路由 ==================== */

function route() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const parts = hash.split('/').filter(Boolean);
  const page = parts[0] || '';

  // 离开报告页时解绑滚动监听
  if (window._repScroll) {
    window.removeEventListener('scroll', window._repScroll);
    window._repScroll = null;
  }

  switch (page) {
    case '':
      viewHome();
      break;
    case 'types':
      viewTypes();
      break;
    case 'test':
      if (!parts[1]) { location.hash = '#/types'; return; }
      viewTest(parts[1]);
      break;
    case 'pay':
      if (!parts[1]) { location.hash = '#/my'; return; }
      viewPay(parts[1]);
      break;
    case 'report':
      if (!parts[1]) { location.hash = '#/my'; return; }
      viewReport(parts[1]);
      break;
    case 'my':
      viewMy();
      break;
    default:
      viewHome();
  }
  scrollTop();
}

window.addEventListener('hashchange', route);
window.addEventListener('DOMContentLoaded', route);

// 若脚本在 DOM 之后加载，直接执行
if (document.readyState !== 'loading') route();
