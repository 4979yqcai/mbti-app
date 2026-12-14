/**
 * MBTI 计分引擎
 * - 五级量表：1 非常不同意 / 2 比较不同意 / 3 不确定 / 4 比较同意 / 5 非常同意
 * - 每题 k=+1：答"同意"(4/5) 偏向维度首位字母；k=-1 反向
 * - 单题得分 = k * (answer - 3)，取值范围 [-2, +2]
 * - 维度原始分 = 该维度全部题目得分之和
 * - 维度百分比 = (raw + maxAbs) / (2 * maxAbs) * 100，即首位字母倾向的百分比
 */

const LIKERT = [
  { v: 1, label: '非常不同意', short: 'A' },
  { v: 2, label: '比较不同意', short: 'B' },
  { v: 3, label: '不确定', short: 'C' },
  { v: 4, label: '比较同意', short: 'D' },
  { v: 5, label: '非常同意', short: 'E' }
];

const DIMENSIONS = [
  { key: 'EI', left: 'E', right: 'I', leftName: '外向', rightName: '内向', title: '能量来源' },
  { key: 'SN', left: 'S', right: 'N', leftName: '实感', rightName: '直觉', title: '信息获取' },
  { key: 'TF', left: 'T', right: 'F', leftName: '思考', rightName: '情感', title: '决策方式' },
  { key: 'JP', left: 'J', right: 'P', leftName: '判断', rightName: '感知', title: '生活态度' }
];

/** 洗牌（Fisher-Yates） */
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 按版本配额抽题，返回本次测试的题目数组（已打乱顺序）
 * 抽题时尽量保证每个维度的正反向题目均衡，避免"默认同意"造成的系统性偏差
 */
function buildTest(versionKey) {
  const ver = VERSIONS[versionKey];
  if (!ver) throw new Error('未知版本：' + versionKey);

  const picked = [];
  DIMENSIONS.forEach(dim => {
    const pool = QUESTION_BANK.filter(q => q.d === dim.key);
    const pos = shuffle(pool.filter(q => q.k === 1));
    const neg = shuffle(pool.filter(q => q.k === -1));
    const need = ver.quota[dim.key];

    const total = pos.length + neg.length;
    if (need >= total) {
      // 题库不够，全部使用
      picked.push(...pos, ...neg);
      return;
    }

    // 正反向目标数量：各占一半，余数随机分配给一侧
    const base = Math.floor(need / 2);
    let wantPos = base;
    let wantNeg = base;
    if (need % 2 === 1) {
      if (Math.random() < 0.5) wantPos++;
      else wantNeg++;
    }

    // 某一侧不足时，从另一侧补齐
    if (wantPos > pos.length) {
      wantNeg += wantPos - pos.length;
      wantPos = pos.length;
    }
    if (wantNeg > neg.length) {
      wantPos += wantNeg - neg.length;
      wantNeg = neg.length;
    }

    picked.push(...pos.slice(0, wantPos), ...neg.slice(0, wantNeg));
  });

  return shuffle(picked);
}

/**
 * 计分
 * @param {Array} questions 本次测试的题目
 * @param {Object} answers  { [questionId]: 1..5 }
 * @returns {Object} 结果对象
 */
/**
 * 计分
 * 单题得分 = k * (answer - 3)，范围 [-2, +2]
 * 维度百分比 = 首位字母得分占比，范围 [0, 100]，50 为完全平衡
 *   百分制映射：(sum + 2n) / (4n) * 100，n 为该维度题数
 *   这样"全选非常同意"(每项 +2) 得 100%，"全选非常不同意"得 0%
 *
 * @param {Array} questions 本次测试的题目
 * @param {Object} answers  { [questionId]: 1..5 }
 * @returns {Object} 结果对象
 */
function score(questions, answers) {
  const dims = {};
  DIMENSIONS.forEach(d => {
    dims[d.key] = { raw: 0, count: 0 };
  });

  questions.forEach(q => {
    const ans = answers[q.id];
    if (ans == null) return;
    const d = dims[q.d];
    d.raw += q.k * (ans - 3);
    d.count += 1;
  });

  const detail = {};
  let type = '';
  DIMENSIONS.forEach(d => {
    const info = dims[d.key];
    const n = info.count;
    // 理论极值：每题 ±2
    const pct = n === 0
      ? 50
      : Math.round(((info.raw + 2 * n) / (4 * n)) * 100);

    const letter = pct >= 50 ? d.left : d.right;
    const strength = Math.abs(pct - 50) * 2; // 0~100，越大越偏向一侧

    detail[d.key] = {
      key: d.key,
      title: d.title,
      letter,
      pct,                    // 首位字母百分比
      leftPct: pct,
      rightPct: 100 - pct,
      left: d.left, right: d.right,
      leftName: d.leftName, rightName: d.rightName,
      strength,
      raw: info.raw,
      maxAbs: 2 * n,
      count: n,
      clarity: strength >= 60 ? '非常清晰' : strength >= 30 ? '较为清晰' : strength >= 12 ? '偏向轻微' : '近乎平衡'
    };
    type += letter;
  });

  return { type, detail };
}

const STORAGE_KEY = 'mbti_result_v1';
const UNLOCK_KEY = 'mbti_unlock_v1';
