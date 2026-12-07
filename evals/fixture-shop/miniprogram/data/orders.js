// @file: orders.js
// @desc: sample order records
module.exports = [
  { id: '1001', number: 'SO20261201001', date: '2026-12-01', status: 'pending', statusText: '待发货', total: '128.00', items: [{ name: '挂耳咖啡 10 包', quantity: 2, price: '64.00' }], address: '上海市徐汇区漕溪北路 88 号' },
  { id: '1002', number: 'SO20261128007', date: '2026-11-28', status: 'shipped', statusText: '已发货', total: '59.00', items: [{ name: '冷萃咖啡液', quantity: 1, price: '59.00' }], address: '上海市徐汇区漕溪北路 88 号' },
  { id: '1003', number: 'SO20261115003', date: '2026-11-15', status: 'done', statusText: '已完成', total: '236.00', items: [{ name: '手冲壶套装', quantity: 1, price: '236.00' }], address: '杭州市西湖区文三路 20 号' }
]
