// @file: index.js
// @desc: orders list with status tabs
const orders = require('../../data/orders.js')

const FILTERS = [
  { key: 'all', text: '全部' },
  { key: 'pending', text: '待发货' },
  { key: 'shipped', text: '已发货' },
  { key: 'done', text: '已完成' }
]

Page({
  data: { filters: FILTERS, activeFilter: 'all', orders },
  onShow() {
    this.getTabBar().setData({ selected: 1 })
  },
  onFilterTap(event) {
    const activeFilter = event.currentTarget.dataset.key
    this.setData({
      activeFilter,
      orders: activeFilter === 'all' ? orders : orders.filter((order) => order.status === activeFilter)
    })
  }
})
