// 部分微信运行环境未提供 Array.prototype.flatMap，菜库在首页注册前就需要展开这些数据。
export function flatMap<T, U>(items: readonly T[], map: (item: T, index: number) => readonly U[]): U[] {
  const result: U[] = []
  items.forEach((item, index) => {
    for (const value of map(item, index)) result.push(value)
  })
  return result
}
