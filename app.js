(() => {
  'use strict';

  const data = window.ONE_MORE_DATA;
  const planData = window.ONE_MORE_PLANS || {};
  if (!data || !Array.isArray(data.days)) {
    document.body.innerHTML = '<p class="fatal-error">课程数据加载失败，请刷新页面。</p>';
    return;
  }

  const DAY_NAMES = data.days.map(day => day.weekday);
  const ALL_CLASSES = data.days.flatMap(day => day.classes.map((course, index) => ({
    ...course,
    id: `${day.id}-${index}`,
    dayId: day.id,
    dayIndex: data.days.findIndex(item => item.id === day.id),
    date: day.date,
    dayNumber: day.day,
    weekday: day.weekday,
    en: day.en
  })));
  const COACHES = [...new Set(ALL_CLASSES.map(course => course.coach))];
  const categoryUI = window.ONE_MORE_CATEGORIES;
  const activeCategories = new Set(ALL_CLASSES.map(course => categoryUI.group(course.category)));
  const CATEGORIES = [...new Set([...categoryUI.order, ...activeCategories])];
  const requestedCategory = categoryUI.group(new URLSearchParams(location.search).get('category'));
  const BANDS = ['上午', '下午', '晚上'];
  const BAND_RANGES = { '上午': '07:00–12:00', '下午': '12:00–17:30', '晚上': '17:30–22:00' };
  const STORAGE_KEY = 'one-more-timetable-state-v1';

  const state = {
    selectedDay: readInitialDay(),
    coach: '',
    category: '',
    view: 'time',
    selectedCourseId: null
  };

  const els = {
    dayList: document.getElementById('day-list'),
    selectedDayNumber: document.getElementById('selected-day-number'),
    selectedWeekday: document.getElementById('selected-weekday'),
    selectedEn: document.getElementById('selected-en'),
    resultSummary: document.getElementById('result-summary'),
    agendaList: document.getElementById('agenda-list'),
    activeFilters: document.getElementById('active-filters'),
    coachSelect: document.getElementById('coach-select'),
    categorySelect: document.getElementById('category-select'),
    resetFilters: document.getElementById('reset-filters'),
    filterPanel: document.getElementById('filter-panel'),
    filterTrigger: document.getElementById('open-filters'),
    closeFilters: document.getElementById('close-filters'),
    filterBadge: document.getElementById('filter-badge'),
    trainingCard: document.getElementById('training-card'),
    viewSwitch: document.querySelector('.view-switch'),
    drawer: document.getElementById('course-drawer'),
    drawerContent: document.getElementById('drawer-content'),
    closeDrawer: document.getElementById('close-drawer'),
    backdrop: document.getElementById('drawer-backdrop'),
    totalCount: document.getElementById('total-count'),
    yogaCount: document.getElementById('yoga-count'),
    sportCount: document.getElementById('sport-count')
  };

  function readInitialDay() {
    const hash = location.hash.replace('#', '');
    if (data.days.some(day => day.id === hash)) return hash;
    return data.days[0].id;
  }

  function saveFilters(pendingRestore = false) {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ coach: state.coach, category: state.category, pendingRestore }));
    } catch (_) {}
  }

  function restoreFiltersOnce() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '{}');
      sessionStorage.removeItem(STORAGE_KEY);
      if (!saved.pendingRestore) return;
      if (COACHES.includes(saved.coach)) state.coach = saved.coach;
      if (CATEGORIES.includes(categoryUI.group(saved.category))) state.category = categoryUI.group(saved.category);
    } catch (_) {}
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function courseMatches(course) {
    return (!state.coach || course.coach === state.coach) &&
      (!state.category || categoryUI.group(course.category) === state.category);
  }

  function selectedDay() {
    return data.days.find(day => day.id === state.selectedDay) || data.days[0];
  }

  function filteredDayCourses(day = selectedDay()) {
    return ALL_CLASSES
      .filter(course => course.dayId === day.id && courseMatches(course))
      .sort((a, b) => a.start.localeCompare(b.start));
  }

  function populateSelect(select, allLabel, options, label = value => value) {
    select.innerHTML = '';
    const all = document.createElement('option');
    all.value = '';
    all.textContent = allLabel;
    select.appendChild(all);
    options.forEach(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label(value);
      select.appendChild(option);
    });
  }

  function renderCounts() {
    const yoga = ALL_CLASSES.filter(course => course.track === 'y').length;
    els.totalCount.textContent = ALL_CLASSES.length;
    els.yogaCount.textContent = yoga;
    els.sportCount.textContent = ALL_CLASSES.length - yoga;
  }

  function renderDays() {
    els.dayList.innerHTML = data.days.map(day => {
      const count = filteredDayCourses(day).length;
      const active = day.id === state.selectedDay;
      return `
        <a class="day-item${active ? ' active' : ''}${count === 0 ? ' empty' : ''}" href="#${day.id}" data-day="${day.id}" aria-current="${active ? 'date' : 'false'}">
          <span class="day-number">${day.date.slice(-2)}</span>
          <span class="day-copy"><strong>${day.weekday}</strong><small>${day.en}</small></span>
          <span class="day-count">${count}<em>节</em></span>
        </a>`;
    }).join('');
  }

  function renderHeading() {
    const day = selectedDay();
    const shown = filteredDayCourses(day).length;
    const total = day.classes.length;
    els.selectedDayNumber.textContent = day.date.slice(-2);
    els.selectedWeekday.textContent = day.weekday;
    els.selectedEn.textContent = `${day.en} · ${day.date.replaceAll('-', '.')}${day.close ? ' · ' + day.close + ' 闭店' : ''}`;
    els.resultSummary.textContent = shown === total ? `${total} 节课程` : `${shown} / ${total} 节`;
  }

  function renderActiveFilters() {
    const chips = [];
    if (state.coach) chips.push(`<button type="button" class="active-filter" data-clear="coach">${escapeHtml(state.coach)} <span aria-hidden="true">×</span></button>`);
    if (state.category) chips.push(`<button type="button" class="active-filter" data-clear="category">${escapeHtml(categoryUI.label(state.category))} <span aria-hidden="true">×</span></button>`);
    els.activeFilters.hidden = chips.length === 0;
    els.activeFilters.innerHTML = chips.length
      ? `<span class="filter-caption">当前筛选</span>${chips.join('')}`
      : '';
    els.filterBadge.hidden = chips.length === 0;
    els.filterBadge.textContent = chips.length;
    els.filterTrigger.setAttribute('aria-expanded', document.body.classList.contains('filters-open') ? 'true' : 'false');
  }

  function levelDots(level) {
    if (!level) return '';
    return `<span class="level" aria-label="难度 ${level} 级">${Array.from({ length: level }, (_, i) => `<i${i === 0 ? ' class="first"' : ''}></i>`).join('')}</span>`;
  }

  function topicText(copy) {
    return copy.split('\n').map((line, index) => {
      const text = escapeHtml(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      if (!index) return `<h4>${text}</h4>`;
      const indent = /^(· |\d+\. )/.test(line) ? 'padding-left:1.4em;text-indent:-1.4em;' : '';
      const heading = /^(课程目标|课程介绍|课程特点|适合人群)：$/.test(line);
      return `<p style="margin-top:0.65em;${indent}">${heading ? '<strong>'+text+'</strong>' : text}</p>`;
    }).join('');
  }

  function renderCourse(course) {
    const info = {
      '瑜伽': window.ONE_MORE_YOGA,
      '器械普拉提': window.ONE_MORE_PILATES,
      '运动表现': window.ONE_MORE_PERFORMANCE,
      'HYBRID TRAINING': window.ONE_MORE_HYBRID_TRAINING
    }[course.category];
    const theme = course.title.split('·').pop().trim();
    let key = theme.replace(/\s*\d+\s*(?:min|分钟)$/i, '').trim();
    if (course.category === 'HYBRID TRAINING' && info) {
      const name = course.title.toUpperCase().replace(/^HYBRID TRAINING\s*/, '').replace(/[·｜-]/g, ' ').replace(/\s+/g, ' ').trim();
      key = name.startsWith('RUNNING ') ? 'RUNNING MODULE' : Object.keys(info.topics).find(module => name === module || name.startsWith(module + ' '));
    }
    const barbell = window.ONE_MORE_BARBELL;
    const topic = barbell?.matches(course)
      ? course.title + '\n' + barbell.introduction
      : info && info.topics[info.aliases?.[key] || key];
    const hasIntro = Boolean(topic);
    const row = `<span class="course-time"><strong>${course.start}</strong><small>${course.end}</small></span>
        <span class="course-main">
          <span class="course-title">${escapeHtml(course.title)} ${levelDots(course.level)}</span>
          <span class="course-meta"><span>${escapeHtml(categoryUI.leaf(course.category))}</span><span>${escapeHtml(course.coach)}</span>${hasIntro ? '<span class="plan-label">课程介绍</span>' : course.planUrl ? '<span class="plan-label">含训练计划</span>' : ''}</span>
        </span>`;
    if (hasIntro) {
      return `<details class="pilates-course">
        <summary class="course-row ${course.track}">
          ${row}
          <span class="course-end"><span class="course-arrow" aria-hidden="true">↓</span></span>
        </summary>
        <div class="pilates-copy">
          ${topicText(topic)}
        </div>
      </details>`;
    }
    return `
      <button class="course-row ${course.track}" type="button" data-course-id="${course.id}" aria-label="查看 ${escapeHtml(course.title)}，${course.start} 至 ${course.end}，${escapeHtml(course.coach)}">
        ${row}
        <span class="course-end"><span class="course-arrow" aria-hidden="true">→</span></span>
      </button>`;
  }

  function renderAgenda() {
    const day = selectedDay();
    const courses = filteredDayCourses(day);
    if (!courses.length) {
      els.agendaList.innerHTML = `
        <div class="empty-state">
          <span class="empty-mark">—</span>
          <h3>这一天暂无匹配课程</h3>
          <p>试试其他日期，或清除教练与课程类型筛选。</p>
          <button type="button" class="text-button" data-reset-all>查看全部课程</button>
        </div>`;
    } else if (state.view === 'category') {
      const grouped = new Map();
      courses.forEach(course => {
        const category = categoryUI.group(course.category);
        if (!grouped.has(category)) grouped.set(category, []);
        grouped.get(category).push(course);
      });
      els.agendaList.innerHTML = CATEGORIES.filter(category => grouped.has(category)).map(category => [category, grouped.get(category)]).map(([category, categoryCourses]) => `
        <section class="band category-group" aria-labelledby="category-${escapeHtml(category)}">
          <header class="band-head">
            <h3 id="category-${escapeHtml(category)}">${escapeHtml(categoryUI.label(category))}</h3>
            <span>按时间顺序</span>
            <em>${categoryCourses.length} 节</em>
          </header>
          <div class="course-list">${categoryCourses.map(renderCourse).join('')}</div>
        </section>`).join('');
    } else {
      els.agendaList.innerHTML = BANDS.map(band => {
        const bandCourses = courses.filter(course => course.band === band);
        if (!bandCourses.length) return '';
        return `
          <section class="band" aria-labelledby="band-${band}">
            <header class="band-head">
              <h3 id="band-${band}">${band}</h3>
              <span>${BAND_RANGES[band] || ''}</span>
              <em>${bandCourses.length} 节</em>
            </header>
            <div class="course-list">${bandCourses.map(renderCourse).join('')}</div>
          </section>`;
      }).join('');
    }
    renderTodayTraining(day, courses);
  }

  function renderTodayTraining(day, visibleCourses = filteredDayCourses(day)) {
    const byPlan = new Map();
    visibleCourses.filter(course => course.planUrl).forEach(course => {
      if (!byPlan.has(course.planUrl)) byPlan.set(course.planUrl, []);
      byPlan.get(course.planUrl).push(course);
    });
    if (!byPlan.size) {
      els.trainingCard.innerHTML = '<p class="training-empty">当前筛选下没有已发布的训练计划。</p>';
      return;
    }
    els.trainingCard.innerHTML = [...byPlan.entries()].map(([planUrl, planCourses], index) => {
      const course = planCourses[0];
      const plan = planData[planUrl];
      return `
        <article class="training-card">
          <div class="training-meta"><span>PLAN ${String(index + 1).padStart(2, '0')}</span><span>${escapeHtml(categoryUI.leaf(course.category))}</span></div>
          <h3>${escapeHtml(plan ? plan.title : course.title)}</h3>
          <p>${escapeHtml([...new Set(planCourses.map(c => c.coach))].join(' / '))} · ${escapeHtml(categoryUI.leaf(course.category))}${plan ? ` · ${escapeHtml(plan.en)}` : ''}</p>
          <button type="button" class="training-link" data-plan-id="${escapeHtml(planUrl)}">
            查看训练计划 <span aria-hidden="true">↗</span>
          </button>
        </article>`;
    }).join('');
  }

  function renderAll() {
    renderDays();
    renderHeading();
    renderActiveFilters();
    renderAgenda();
    els.coachSelect.value = state.coach;
    els.categorySelect.value = state.category;
    els.resetFilters.disabled = !state.coach && !state.category;
    els.viewSwitch.querySelectorAll('[data-view]').forEach(button => {
      const active = button.dataset.view === state.view;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function selectDay(dayId) {
    if (!data.days.some(day => day.id === dayId)) return;
    state.selectedDay = dayId;
    history.replaceState(null, '', `#${dayId}`);
    closeDrawer();
    renderAll();
  }

  function clearCoach() { state.coach = ''; saveFilters(); renderAll(); }
  function syncCategoryLink() {
    const url = new URL(location.href);
    if (state.category) url.searchParams.set('category', state.category);
    else url.searchParams.delete('category');
    history.replaceState(null, '', url);
  }
  function clearCategory() { state.category = ''; syncCategoryLink(); saveFilters(); renderAll(); }
  function resetFilters() { state.coach = ''; state.category = ''; syncCategoryLink(); saveFilters(); renderAll(); }

  function openDrawer(courseId, mode = 'course') {
    const course = ALL_CLASSES.find(item => item.id === courseId);
    if (!course) return;
    state.selectedCourseId = courseId;
    renderDrawerContent(course, mode);
    els.drawer.hidden = false;
    els.backdrop.hidden = false;
    document.body.classList.add('drawer-open');
    requestAnimationFrame(() => {
      els.drawer.classList.add('open');
      els.backdrop.classList.add('open');
      els.closeDrawer.focus();
    });
  }

  function openPlanDrawer(planId) {
    const plan = planData[planId];
    if (!plan) return;
    state.selectedCourseId = null;
    renderPlanContent(plan);
    els.drawer.hidden = false;
    els.backdrop.hidden = false;
    document.body.classList.add('drawer-open');
    requestAnimationFrame(() => {
      els.drawer.classList.add('open');
      els.backdrop.classList.add('open');
      els.closeDrawer.focus();
    });
  }

  function renderDrawerContent(course, mode) {
    const planButton = course.planUrl && mode !== 'plan'
      ? `<button type="button" class="drawer-plan" data-open-plan="${escapeHtml(course.planUrl)}">查看训练计划 <span aria-hidden="true">↓</span></button>`
      : '';
    const planPreview = mode === 'plan' && course.planUrl ? renderPlanBody(planData[course.planUrl]) : '';
    els.drawerContent.innerHTML = `
      ${mode === 'plan' ? '<button type="button" class="drawer-back" data-back-course="' + escapeHtml(course.id) + '">← 返回课程信息</button>' : ''}
      <p class="drawer-kicker">${escapeHtml(course.weekday)} · ${course.date.replaceAll('-', '.')} · ${escapeHtml(course.band)}</p>
      <div class="drawer-time">${course.start}<span>—</span>${course.end}</div>
      <h2 id="drawer-title">${escapeHtml(course.title)}</h2>
      <p class="drawer-category">${escapeHtml(categoryUI.leaf(course.category))}${course.level ? ` · ${'★'.repeat(course.level)}` : ''}</p>
      <dl class="drawer-facts">
        <div><dt>教练</dt><dd>${escapeHtml(course.coach)}</dd></div>
        <div><dt>课程时长</dt><dd>${durationMinutes(course.start, course.end)} 分钟</dd></div>
        <div><dt>训练方向</dt><dd>${course.track === 'y' ? '瑜伽 / 普拉提' : '体能与运动表现'}</dd></div>
      </dl>
      <div class="drawer-divider"></div>
      ${['瑜伽', '器械普拉提'].includes(course.category) ? '' : mode === 'plan' ? planPreview : `
        <p class="drawer-label">SESSION NOTES</p>
        <p class="drawer-description">${course.planUrl ? '这节课配有训练计划，可在下方直接查看动作、强度与训练目标。' : '适合按当天状态选择课程；具体动作与强度由授课教练现场调整。'}</p>
        ${planButton || '<p class="drawer-note">该课程暂未发布配套训练计划，课程时间与教练安排以门店当日公示为准。</p>'}
      `}
    `;
  }

  function renderPlanContent(plan) {
    els.drawerContent.innerHTML = `
      <p class="drawer-kicker">${escapeHtml(plan.kicker)}</p>
      <h2 id="drawer-title">${escapeHtml(plan.title)}</h2>
      <p class="drawer-category">${escapeHtml(plan.en)}</p>
      ${renderPlanBody(plan)}
    `;
  }

  function renderPlanBody(plan) {
    if (!plan) return '<p class="drawer-note">训练计划内容暂不可用。</p>';
    const metas = plan.metas.map(meta => `<span class="plan-drawer-chip"><b>${escapeHtml(meta.label)}</b>${escapeHtml(meta.value)}</span>`).join('');
    const sections = plan.sections.map(section => `
      <section class="drawer-plan-section">
        <h3>${escapeHtml(section.name)}</h3>
        ${section.lines.map(line => `<p>${escapeHtml(line)}</p>`).join('')}
      </section>`).join('');
    const objectives = plan.objectives.map(item => `
      <div class="drawer-objective"><span>${escapeHtml(item.label)}</span><p>${escapeHtml(item.text)}</p></div>`).join('');
    return `
      <div class="drawer-plan-meta">${metas}</div>
      <div class="drawer-plan-content">${sections}</div>
      ${objectives ? `<div class="drawer-objectives">${objectives}</div>` : ''}
      ${plan.stimulus ? `<p class="drawer-stimulus"><b>STIMULUS</b>${escapeHtml(plan.stimulus)}</p>` : ''}
    `;
  }
  function closeDrawer() {
    if (els.drawer.hidden) return;
    const opener = document.activeElement;
    els.drawer.classList.remove('open');
    els.backdrop.classList.remove('open');
    document.body.classList.remove('drawer-open');
    state.selectedCourseId = null;
    window.setTimeout(() => {
      els.drawer.hidden = true;
      els.backdrop.hidden = true;
      if (opener && typeof opener.focus === 'function' && document.body.contains(opener)) opener.focus();
    }, 220);
  }

  function durationMinutes(start, end) {
    const [sh, sm] = start.split(':').map(Number);
    const [eh, em] = end.split(':').map(Number);
    return (eh * 60 + em) - (sh * 60 + sm);
  }

  function openMobileFilters() {
    document.body.classList.add('filters-open');
    els.filterTrigger.setAttribute('aria-expanded', 'true');
    els.closeFilters.focus();
  }

  function closeMobileFilters() {
    document.body.classList.remove('filters-open');
    els.filterTrigger.setAttribute('aria-expanded', 'false');
    els.filterTrigger.focus();
  }

  function trapFocus(event) {
    if (event.key !== 'Tab' || els.drawer.hidden) return;
    const focusable = [...els.drawer.querySelectorAll('a[href], button:not([disabled]), select, [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  populateSelect(els.coachSelect, '全部教练', COACHES);
  populateSelect(els.categorySelect, '全部课程类型', CATEGORIES, categoryUI.label);
  restoreFiltersOnce();
  if (requestedCategory && CATEGORIES.includes(requestedCategory)) {
    state.category = requestedCategory;
    state.coach = '';
    if (!data.days.some(day => '#' + day.id === location.hash)) {
      const firstDay = data.days.find(day => day.classes.some(course => categoryUI.group(course.category) === requestedCategory));
      if (firstDay) state.selectedDay = firstDay.id;
    }
  }
  renderCounts();
  renderAll();

  els.dayList.addEventListener('click', event => {
    const link = event.target.closest('[data-day]');
    if (!link) return;
    event.preventDefault();
    selectDay(link.dataset.day);
  });

  els.coachSelect.addEventListener('change', event => { state.coach = event.target.value; saveFilters(); renderAll(); });
  els.categorySelect.addEventListener('change', event => { state.category = event.target.value; syncCategoryLink(); saveFilters(); renderAll(); });
  els.resetFilters.addEventListener('click', resetFilters);
  els.activeFilters.addEventListener('click', event => {
    const button = event.target.closest('[data-clear]');
    if (button) button.dataset.clear === 'coach' ? clearCoach() : clearCategory();
  });
  els.agendaList.addEventListener('click', event => {
    if (event.target.closest('[data-reset-all]')) return resetFilters();
    const button = event.target.closest('[data-course-id]');
    if (button) openDrawer(button.dataset.courseId);
  });
  els.trainingCard.addEventListener('click', event => {
    const planButton = event.target.closest('[data-plan-id]');
    if (planButton) openPlanDrawer(planButton.dataset.planId);
  });
  els.viewSwitch.addEventListener('click', event => {
    const button = event.target.closest('[data-view]');
    if (!button) return;
    state.view = button.dataset.view;
    renderAll();
  });
  els.drawerContent.addEventListener('click', event => {
    const openPlan = event.target.closest('[data-open-plan]');
    if (openPlan) { renderPlanContent(planData[openPlan.dataset.openPlan]); return; }
    const backCourse = event.target.closest('[data-back-course]');
    if (backCourse) { openDrawer(backCourse.dataset.backCourse, 'course'); return; }
  });
  els.closeDrawer.addEventListener('click', closeDrawer);
  els.backdrop.addEventListener('click', closeDrawer);
  els.filterTrigger.addEventListener('click', openMobileFilters);
  els.closeFilters.addEventListener('click', closeMobileFilters);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!els.drawer.hidden) closeDrawer();
      else if (document.body.classList.contains('filters-open')) closeMobileFilters();
    }
    trapFocus(event);
  });
  window.addEventListener('hashchange', () => {
    const dayId = location.hash.replace('#', '');
    if (data.days.some(day => day.id === dayId) && dayId !== state.selectedDay) {
      state.selectedDay = dayId;
      renderAll();
    }
  });
})();
