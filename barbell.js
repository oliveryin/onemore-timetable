(() => {
  const introduction = `在杠铃的世界里，扛起多大的重量，往往也意味着你对自己的身体有多强的掌控力。很多人对力量训练的印象还停留在“盲目冲极限”，但真正的 **BARBELL POWER**，绝不是靠蛮力硬抗。
在这里，我们回归最经典的复合动作——深蹲、卧推、硬拉、上肢拉。通过科学的 **RPE** 把控每一组的训练强度，在安全与突破之间找到最精准的平衡；配合扎实的 **GPP** 体能基础，让你的每一次发力都更稳、更高效。
当你把曾经觉得“不可能”的重量稳稳举起，你会发现，杠铃赋予你的不只是更强的力量与线条，更是面对生活重压时的底气。
力量不是天赋，而是每一次认真对待杠铃的积累。`;
  const themes = ['深蹲', '卧推', '硬拉', '上斜拉', '核心抗力', 'GPP 综合素质（上肢）', 'GPP 综合素质（下肢）'];
  window.ONE_MORE_BARBELL = {
    introduction,
    topics: Object.fromEntries(themes.map(theme => [theme, 'BARBELL POWER · ' + theme + '\n' + introduction])),
    matches: course => course.category === '力量' && /^BARBELL\s*POWER\b/i.test(course.title)
  };
})();
