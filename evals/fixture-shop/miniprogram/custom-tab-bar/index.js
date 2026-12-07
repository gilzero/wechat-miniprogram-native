// @file: index.js
// @desc: custom tab bar component
Component({
  data: {
    selected: 0,
    list: [
      { pagePath: '/pages/home/index', text: '首页' },
      { pagePath: '/pages/orders/index', text: '订单' },
      { pagePath: '/pages/profile/index', text: '我的' }
    ]
  },
  methods: {
    switchTab(event) {
      wx.switchTab({ url: event.currentTarget.dataset.path })
    }
  }
})
