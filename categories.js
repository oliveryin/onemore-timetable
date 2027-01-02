(() => {
  const entries = [
    ['瑜伽', 'YOGA 瑜伽'],
    ['PILATES', 'PILATES 普拉提'],
    ['力量', 'BARBELL POWER 力量提升'],
    ['DEKA', 'DEKA'],
    ['HYBRID TRAINING', 'HYBRID TRAINING'],
    ['CrossFit', 'CrossFit 综合体能'],
    ['运动表现', '运动表现提升'],
    ['企业课', '企业课']
  ];
  const labels = new Map(entries);
  const pilates = ['器械普拉提', '普拉提大器械', '垫上普拉提'];
  const group = value => {
    if (value === 'HYROX') return 'HYBRID TRAINING';
    if (pilates.includes(value)) return 'PILATES';
    return entries.find(([key, name]) => value === key || value === name)?.[0] || value;
  };
  const label = value => labels.get(group(value)) || value;
  const leaf = value => value === '器械普拉提' ? '普拉提大器械' : pilates.includes(value) ? value : label(value);
  window.ONE_MORE_CATEGORIES = { order: entries.map(([key]) => key), group, label, leaf };
})();
