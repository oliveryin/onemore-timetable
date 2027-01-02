(() => {
  'use strict';
  const data = window.ONE_MORE_DATA;
  const list = document.getElementById('catalog-list');
  const categoryUI = window.ONE_MORE_CATEGORIES;
  const descriptions = {
    '瑜伽': window.ONE_MORE_YOGA,
    '器械普拉提': window.ONE_MORE_PILATES,
    'HYBRID TRAINING': window.ONE_MORE_HYBRID_TRAINING,
    '运动表现': window.ONE_MORE_PERFORMANCE,
    '力量': window.ONE_MORE_BARBELL
  };
  const classes = (data?.days || []).flatMap(day => day.classes || []);
  const categories = [...new Set([...categoryUI.order, ...classes.map(course => categoryUI.group(course.category))])];

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
  }
  function format(value) {
    return escapeHtml(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
  function plain(value) { return value.replace(/\*\*/g, ''); }
  function normalize(title) { return title.replace(/\s*\d+\s*(?:min|分钟)$/i, '').trim(); }
  function topicKey(course, info) {
    const title = normalize(course.title);
    if (course.category === '力量' && !window.ONE_MORE_BARBELL?.matches(course)) return undefined;
    if (course.category === 'HYBRID TRAINING') {
      const name = title.toUpperCase().replace(/^HYBRID TRAINING\s*/, '').replace(/[·｜-]/g, ' ').replace(/\s+/g, ' ').trim();
      return Object.keys(info.topics).find(key => name === key || name.startsWith(key + ' '));
    }
    const theme = title.split('·').pop().trim();
    const key = info.aliases?.[theme] || theme;
    return Object.hasOwn(info.topics, key) ? key : undefined;
  }
  function buildTopics(category) {
    const info = descriptions[category];
    const topics = new Map();
    if (info) {
      Object.entries(info.topics).forEach(([key, copy]) => {
        const [title, ...body] = copy.split('\n');
        topics.set(key, { title:plain(title), body, count:0, hasPlan:false });
      });
    }
    classes.filter(course => course.category === category).forEach(course => {
      const key = info && topicKey(course, info);
      const id = key || 'schedule:' + normalize(course.title);
      if (!topics.has(id)) {
        const body = window.ONE_MORE_BARBELL?.matches(course) ? window.ONE_MORE_BARBELL.introduction.split('\n') : [];
        topics.set(id, { title:normalize(course.title), body, count:0, hasPlan:false });
      }
      const topic = topics.get(id);
      topic.count++;
      topic.hasPlan ||= Boolean(course.planUrl);
    });
    return [...topics.values()];
  }
  function renderTopic(topic) {
    const count = data ? (topic.count ? '本周 ' + topic.count + ' 节' : '本周暂无排课') : '课表暂未加载';
    const status = topic.body.length ? count : count + (topic.hasPlan ? ' · 含训练计划' : '');
    const title = '<span class="catalog-topic-title">' + escapeHtml(topic.title) + '<small class="catalog-topic-meta">' + escapeHtml(status) + '</small></span>';
    if (!topic.body.length) {
      return '<div class="catalog-topic catalog-topic-static">' + title + '<span class="catalog-missing">介绍待补充</span></div>';
    }
    const paragraphs = topic.body.map(line => {
      const cls = /^(· |\d+\.\s*)/.test(line) ? ' class="bullet"' : '';
      const text = /^(课程目标|课程介绍|课程特点|适合人群)：$/.test(line) ? '<strong>' + format(line) + '</strong>' : format(line);
      return '<p' + cls + '>' + text + '</p>';
    }).join('');
    return '<details class="catalog-topic"><summary>' + title + '<span class="catalog-topic-action" aria-hidden="true">+</span></summary><div class="catalog-copy">' + paragraphs + '</div></details>';
  }
  function renderTopics(topics) {
    return '<div class="catalog-topics">' + (topics.map(renderTopic).join('') || '<p class="catalog-missing">主题待补充</p>') + '</div>';
  }
  function render() {
    list.innerHTML = categories.map(category => {
      const subgroups = category === 'PILATES'
        ? ['器械普拉提', '垫上普拉提'].map(type => ({type, topics:buildTopics(type)}))
        : [{type:category, topics:buildTopics(category)}];
      const count = classes.filter(course => categoryUI.group(course.category) === category).length;
      const topicCount = subgroups.reduce((sum, group) => sum + group.topics.length, 0);
      const meta = topicCount + ' 个主题 · ' + (data ? '本周 ' + count + ' 节' : '课表暂未加载');
      const topics = category === 'PILATES' ? subgroups.map(({type, topics}) =>
        '<section class="catalog-subgroup"><h3>' + escapeHtml(categoryUI.leaf(type)) + '</h3>' + renderTopics(topics) + '</section>'
      ).join('') : renderTopics(subgroups[0].topics);
      return '<section class="catalog-category"><a class="catalog-category-link" href="index.html?category=' + encodeURIComponent(category) + '"><div><h2>' + escapeHtml(categoryUI.label(category)) + '</h2><span class="catalog-category-meta">' + escapeHtml(meta) + '</span></div><span class="catalog-category-cta">查看最新课表 ↗</span></a>' + topics + '</section>';
    }).join('') || '<p>暂无课程资料。</p>';
  }
  if (data?.range) document.getElementById('catalog-range').textContent = data.range.replace(/—/g, ' – ');
  render();
})();
