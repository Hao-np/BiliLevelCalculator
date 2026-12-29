/**
 * @fileoverview Bili等级计算器核心交互（Haoの主页风格版）
 *
 * 包含：
 *   1. 等级升级天数计算（保留原算法，增加实时计算与等级阶梯展示）
 *   2. 打字机效果：循环展示关键词，兼容「减少动态效果」偏好
 *   3. 悬浮按钮由独立 fab-button.js 负责
 *   4. 站点运行计时器
 */
(() => {
  'use strict';

  /* ========================================================================
     1. 等级计算
     ======================================================================== */
  const lvExp = [0, 0, 200, 1500, 4500, 10800, 28800];
  const $ = (id) => document.getElementById(id);

  const inputs = [
    'expNow', 'coinNow', 'vipLeft', 'coinPerDay', 'targetLv',
    'doLogin', 'doWatch', 'doShare', 'doVip'
  ].map($);

  /** 渲染 Lv1 ~ Lv6 等级阶梯 */
  function renderLvSteps(now, tgt) {
    const list = $('lvSteps');
    if (!list) return;
    let currentLv = 1;
    for (let lv = 1; lv <= 6; lv++) {
      if (now >= lvExp[lv]) currentLv = lv;
    }
    list.innerHTML = '';
    for (let lv = 1; lv <= 6; lv++) {
      const li = document.createElement('li');
      li.textContent = `Lv${lv}`;
      if (lv < currentLv) li.classList.add('reached');
      if (lv === currentLv) li.classList.add('current');
      if (lv === tgt) li.classList.add('target');
      list.appendChild(li);
    }
  }

  /** 主计算：与原版算法保持一致 */
  function calc() {
    const now = Math.max(0, Math.floor(Number($('expNow').value) || 0));
    const coin0 = Math.max(0, Math.floor(Number($('coinNow').value) || 0));
    const vip0 = Math.max(0, Math.floor(Number($('vipLeft').value) || 0));
    const tgt = parseInt($('targetLv').value, 10);
    const need = lvExp[tgt] - now;

    const output = $('output');
    const empty = $('resultEmpty');
    const bar = $('bar');
    const barWrap = bar.parentElement;
    output.style.display = 'block';
    if (empty) empty.style.display = 'none';

    renderLvSteps(now, tgt);

    if (need <= 0) {
      $('resTitle').textContent = '🎉 已达成或超过目标等级';
      $('resCoin').textContent = '';
      $('resBody').textContent = '';
      $('progressText').textContent = `Lv${tgt} 已达成`;
      $('progressPercent').textContent = '100%';
      bar.style.width = '100%';
      barWrap.setAttribute('aria-valuenow', '100');
      return;
    }

    const base = 0
      + ($('doLogin').checked ? 5 : 0)
      + ($('doWatch').checked ? 5 : 0)
      + ($('doShare').checked ? 5 : 0);
    const vipBonus = $('doVip').checked ? 10 : 0;
    const coinPerDay = parseInt($('coinPerDay').value, 10);

    let expLeft = need;
    let coinLeft = coin0;
    let vipLeft = vip0;
    let days = 0;
    let coinDays = null; // 记录硬币耗尽那天
    let impossible = false;

    while (expLeft > 0) {
      const use = Math.min(coinLeft + 1, coinPerDay);
      const gain = base + use * 10 + (vipLeft > 0 ? vipBonus : 0);
      if (gain <= 0) {
        impossible = true;
        break;
      }
      expLeft -= gain;
      coinLeft = Math.max(0, coinLeft - (use - 1));
      if (vipLeft > 0) vipLeft--;
      days++;

      // 第一次耗尽硬币，记下天数
      if (coinDays === null && coinLeft === 0) coinDays = days;
    }

    if (impossible) {
      $('resTitle').textContent = '⚠️ 当前配置无法获得经验';
      $('resCoin').textContent = '';
      $('resBody').textContent = '请至少勾选一项每日任务，或设置每日投币数量';
      $('progressText').textContent = '当前等级进度';
      $('progressPercent').textContent = '0%';
      bar.style.width = '0%';
      barWrap.setAttribute('aria-valuenow', '0');
      return;
    }

    $('resTitle').textContent = `还需 ${days} 天到达 Lv${tgt}`;
    const showCoinDur = coin0 > 0 && coinPerDay > 0;
    $('resCoin').textContent = showCoinDur
      ? `硬币可坚持 ${coinDays ?? days} 天${coinDays !== null ? '（之后每天只剩登录送的1枚）' : ''}`
      : '';
    $('resBody').textContent = `每日任务 ${base} 经验 + 投币 ${coinPerDay}×10${vipBonus ? ' + 大会员' + vipBonus : ''} = ${base + coinPerDay * 10 + vipBonus} 经验/天`;

    const prevNeed = lvExp[tgt] - lvExp[tgt - 1];
    const percent = Math.max(0, Math.min(100, Math.floor((now - lvExp[tgt - 1]) / prevNeed * 100)));
    $('progressText').textContent = `Lv${tgt - 1} → Lv${tgt} 进度`;
    $('progressPercent').textContent = `${percent}%`;
    bar.style.width = percent + '%';
    barWrap.setAttribute('aria-valuenow', String(percent));
  }

  // 暴露全局函数，兼容 onclick="calc()" 调用
  window.calc = calc;

  /** 绑定输入实时更新；点击按钮时附加轻微反馈动画 */
  function initCalculator() {
    inputs.forEach((el) => {
      if (!el) return;
      el.addEventListener('input', calc);
      el.addEventListener('change', calc);
    });

    const btn = $('calcBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        calc();
        btn.classList.remove('pulse');
        void btn.offsetWidth;
        btn.classList.add('pulse');
      });
    }
    calc();
  }

  /* ========================================================================
     2. 配置常量
     ======================================================================== */
  const ROLES = ['计算', '规划', '升级', '进步'];
  const TYPING_DELAY = 100;
  const ERASING_DELAY = 50;
  const NEW_TEXT_DELAY = 2000;
  /** 站点开始搭建的时间：2025 年 1 月 1 日（Date 月份从 0 开始，12 表示 1 月） */
  const START_DATE = new Date(2024, 12, 1, 0, 0, 0);

  /* ========================================================================
     3. 打字机效果
     ======================================================================== */
  function initTypewriter() {
    const typedElement = document.querySelector('.typed');
    if (!typedElement || ROLES.length === 0) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      typedElement.textContent = ROLES[0];
      return;
    }

    let roleIndex = 0;
    let charIndex = 0;
    let isDeleting = false;
    let timerId = null;

    function scheduleTick() {
      const currentRole = ROLES[roleIndex];
      let delay;

      if (isDeleting) {
        charIndex -= 1;
        delay = ERASING_DELAY;
      } else {
        charIndex += 1;
        delay = TYPING_DELAY;
      }
      typedElement.textContent = currentRole.slice(0, charIndex);

      if (!isDeleting && charIndex === currentRole.length) {
        isDeleting = true;
        delay = NEW_TEXT_DELAY;
      } else if (isDeleting && charIndex === 0) {
        isDeleting = false;
        roleIndex = (roleIndex + 1) % ROLES.length;
        delay = TYPING_DELAY;
      }
      timerId = window.setTimeout(scheduleTick, delay);
    }

    function syncVisibility() {
      if (document.hidden) {
        window.clearTimeout(timerId);
        timerId = null;
      } else if (timerId === null) {
        scheduleTick();
      }
    }

    document.addEventListener('visibilitychange', syncVisibility);
    timerId = window.setTimeout(scheduleTick, NEW_TEXT_DELAY);
  }

  /* ========================================================================
     4. 站点运行计时器
     ======================================================================== */
  function initSiteTimer() {
    const fields = {
      days: $('days'),
      hours: $('hours'),
      minutes: $('minutes'),
      seconds: $('seconds')
    };
    if (Object.values(fields).some((el) => !el)) return;

    const pad = (value) => String(value).padStart(2, '0');

    function updateTimer() {
      const diff = Math.max(0, Date.now() - START_DATE.getTime());
      const oneDay = 24 * 60 * 60 * 1000;
      const oneHour = 60 * 60 * 1000;
      const oneMinute = 60 * 1000;

      fields.days.textContent = String(Math.floor(diff / oneDay));
      fields.hours.textContent = pad(Math.floor((diff % oneDay) / oneHour));
      fields.minutes.textContent = pad(Math.floor((diff % oneHour) / oneMinute));
      fields.seconds.textContent = pad(Math.floor((diff % oneMinute) / 1000));
    }

    updateTimer();
    window.setInterval(updateTimer, 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) updateTimer();
    });
  }

  /* ========================================================================
     统一初始化入口
     ======================================================================== */
  function init() {
    initCalculator();
    initTypewriter();
    initSiteTimer();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
