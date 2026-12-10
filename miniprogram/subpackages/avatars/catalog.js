// 编号与选图板一致，情侣头像按左、右顺序展示。
const groups = [
  ['avatarSingles', [['04', '青衣侠客'], ['05', '斗笠侠客'], ['06', '杏衣女侠'], ['07', '双侠同框']]],
  ['avatarCouple', [['08', '女侠'], ['09', '男侠']]],
  ['avatarCropCouple', [['12', '女侠 · 原图直裁'], ['13', '男侠 · 原图直裁']]],
  ['avatarSoftEdgeCouple', [['14', '女侠 · 柔边'], ['15', '男侠 · 柔边']]],
  ['avatarRoundCouple', [['16', '女侠 · 圆框'], ['17', '男侠 · 圆框']]]
]

exports.avatarGroups = groups.map(([title, entries]) => ({
  title,
  items: entries.map(([id, name]) => ({ id, name, image: `/subpackages/avatars/assets/${id}.jpg` }))
}))
