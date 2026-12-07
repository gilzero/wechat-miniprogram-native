// @file: index.js
// @desc: custom navigation header component
Component({
  properties: { title: { type: String, value: '' }, back: { type: Boolean, value: false } },
  data: { statusBarHeight: 20 },
  lifetimes: {
    attached() {
      this.setData({ statusBarHeight: wx.getWindowInfo().statusBarHeight })
    }
  },
  methods: {
    goBack() {
      wx.navigateBack()
    }
  }
})
