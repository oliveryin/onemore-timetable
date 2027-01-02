(() => {
  'use strict';
  // The overview uses the same published topic descriptions and weekly timetable
  // as the former course-intro page; no additional schedule data is generated.
  const data = window.ONE_MORE_DATA;
  const classes = (data?.days || []).flatMap(day => day.classes || []);
  const descriptions = {
    '瑜伽': window.ONE_MORE_YOGA,
    '器械普拉提': window.ONE_MORE_PILATES,
    'HYBRID TRAINING': window.ONE_MORE_HYBRID_TRAINING,
    '运动表现': window.ONE_MORE_PERFORMANCE,
    '力量': window.ONE_MORE_BARBELL
  };
  const normalize = title => title.replace(/\s*\d+\s*(?:min|分钟)$/i, '').trim();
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
  function buildTopics(category, predicate = () => true) {
    const info = descriptions[category];
    const topics = new Map();
    if (info) Object.entries(info.topics).forEach(([key, copy]) => {
      const [title, ...body] = copy.split('\n');
      topics.set(key, {title:title.replace(/\*\*/g, ''), body, count:0, hasPlan:false});
    });
    classes.filter(c => c.category === category && predicate(c)).forEach(course => {
      const key = info && topicKey(course, info);
      const id = key || 'schedule:' + normalize(course.title);
      if (!topics.has(id)) {
        const body = window.ONE_MORE_BARBELL?.matches(course) ? window.ONE_MORE_BARBELL.introduction.split('\n') : [];
        topics.set(id, {title:normalize(course.title), body, count:0, hasPlan:false});
      }
      const topic = topics.get(id);
      topic.count++;
      topic.hasPlan ||= Boolean(course.planUrl);
    });
    return [...topics.values()];
  }
  const cfId = title => /举重/.test(title) ? 'weightlifting' : /体操/.test(title) ? 'gymnastics' : /新手|ROAD TO ATHLETE/i.test(title) ? 'beginner' : 'crossfit';
  function groups(p) {
    if (p.category === 'PILATES') return ['器械普拉提','垫上普拉提'].map(type => ({title:window.ONE_MORE_CATEGORIES.leaf(type),topics:buildTopics(type)}));
    if (p.category === 'CrossFit') {
      const topics = buildTopics('CrossFit', c => cfId(c.title) === p.id);
      if (!topics.length && p.id === 'beginner') topics.push({title:'新手训练营',body:[],count:0,hasPlan:false});
      return [{title:'',topics}];
    }
    return [{title:'',topics:buildTopics(p.category)}];
  }
  window.ONE_MORE_OVERVIEW_TOPICS = {groups, loaded:Boolean(data)};
})();
