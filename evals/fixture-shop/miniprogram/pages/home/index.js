// @file: index.js
// @desc: shop home product list
Page({
  data: {
    keyword: '',
    products: [
      { id: 'p1', title: '挂耳咖啡 10 包', price: '64.00', thumb: '' },
      { id: 'p2', title: '冷萃咖啡液', price: '59.00', thumb: '' }
    ]
  },
  onShow() {
    this.getTabBar().setData({ selected: 0 })
  },
  onSearch(event) {
    this.setData({ keyword: event.detail })
  },
  addToCart() {
    wx.showToast({ title: '已加入购物车' })
  }
})
