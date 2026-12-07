---
name: wechat-miniprogram-native
description: Design and build stock WeChat Mini Programs (微信小程序 / 微信原生小程序) using WXML, WXSS, app.json, built-in components, system navigation and wx APIs, verified in WeChat DevTools (微信开发者工具). Use for native Mini Program scaffolding, screen design, feature implementation, or converting a screen to standard WeChat controls. Not for Taro, uni-app, mpvue or other cross-platform frameworks, nor for H5 sites embedded via web-view.
---

# Native WeChat Mini Programs

Use WeChat's Mini Program project format and the controls shipped by the client. Keep the requested product flow and vocabulary, and write titles and copy in the user's language while keeping route paths in ASCII. For a design request, describe the pages, titles, actions, states and actual WeChat controls. For a build request, implement that flow in a project that opens in WeChat DevTools. Read the [implementation guide](references/implementation.md) when writing or verifying code. Read its *Platform requirements* section even for a design-only request when the product has per-user records (which need login), bookings or orders (which usually need contact details and notifications), payment, location or phone numbers, because those constraints change which pages and steps the design needs.

## Design with the stock controls

Give each page a clear task and title. Use the system navigation bar, back affordance and upper-right capsule. Let content scroll with the page by default. For a linear flow, use the page stack. Use the standard `app.json` tab bar when the product has two to five peer destinations worth switching between. [WeChat design guide](https://developers.weixin.qq.com/miniprogram/design/) · [App configuration](https://developers.weixin.qq.com/miniprogram/dev/reference/configuration/app.html)

| Screen need | Stock implementation |
| --- | --- |
| List and detail | Repeat a plain row with `wx:for` and a stable `wx:key` (a record ID or other unique field, or `*this` for a list of unique strings or numbers; omit it only for a static list that never changes order). Use `navigator` for a row that opens a page and `text` for its label. |
| Data entry and submission | Use visible field labels, `input` or `textarea`, a `form` and a submit `button`. Use the button's built-in primary, disabled and loading states. After creating a record, `wx.redirectTo` its detail page so Back skips the finished form; after editing, `wx.navigateBack` and refresh the previous page in `onShow`; after a status change on a detail page such as cancel, update that page in place and let the list refresh in `onShow`. |
| Date, time or a long set of options | Use `picker` with the matching mode. Put the current value or a meaningful prompt inside it so the closed control is visible. Leave the value unchanged on `bindcancel`. For dates or slots limited by availability, such as bookable days or appointment times, use a `selector` picker over the available values rather than `mode="date"` or `mode="time"`. |
| Short choices and settings | Use `radio-group` for one choice among up to about five options (a `selector` picker beyond that), `checkbox-group` for multiple choices and `switch` for a binary setting. Apply a switch or choice as soon as it changes; reserve a Save button for text fields. If a setting only stores a preference, such as a notification switch without subscription messages, label it so the user does not expect it to send anything. |
| Filters or views within a page | Use a horizontal `radio-group` for two to four filters and a `selector` picker for more. If the views are separate destinations, use separate pages or the tab bar. |
| Contextual actions and confirmation | Use `wx.showActionSheet` for a short action menu and `wx.showModal` when an action needs a decision. Treat dismissal as cancellation. Put a destructive action such as cancel or delete on the record's detail page as a `button type="warn"` confirmed with `wx.showModal`, offering it from list rows through `wx.showActionSheet` only when users routinely act on several records from the list. Use `wx.makePhoneCall`, `wx.openLocation` and `wx.setClipboardData` for contact details, and `wx.setNavigationBarTitle` for a title that comes from data. |
| Dependent and unavailable states | Keep a picker that depends on another field disabled with a prompt until that field is set and while its options load, say so beside it when none are available, and clear its value only when a change to that field makes it invalid, such as a slot missing from the new day's options; a setting that is merely switched off keeps its value. When the server rejects a choice at submit, such as a slot taken in the meantime, show the error by that control, reload its options and keep the rest of the input. Show an action that no longer applies as disabled with the reason beside it. |
| Feedback and recovery | Use `wx.showToast` for brief success. For a field error, show text by the field and preserve the input. For an empty list, explain what belongs there and show the relevant stock action if there is one. |

Compose page content directly from documented WXML primitives. A settings row can be a `view` containing a label and a `switch`. Use WXSS for layout, spacing and wrapping: `rpx` for widths and spacing that should scale with screen width, `px` for hairlines and fixed type sizes, and `env(safe-area-inset-bottom)` padding for content pinned to the bottom. Keep platform typography, button surfaces, focus, pressed and disabled states. To follow the system dark mode, set `"darkmode": true` with a `theme.json` for navigation and tab bar colors, and use `@media (prefers-color-scheme: dark)` in WXSS for page colors; the implementation guide has the configuration. [Dark mode](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/darkmode.html)

Omit bespoke components, custom headers and tabs, simulated controls, branded skins and component libraries, including optional WeUI extensions. In an existing project that already uses a component library such as Vant Weapp or TDesign, keep it on existing screens and build new work with stock controls unless asked to migrate. Replace simulated controls on screens you are already changing; mention, but leave alone, those on screens outside the request.

For a gesture or widget with no stock equivalent, adapt the interaction to a standard choice, action or page. If that changes an essential requirement, explain the tradeoff before implementing it.

For a design request, give a page map (tabs and page-stack flows), then describe each page in this shape, then list platform requirements and open product questions. Write titles and copy in the user's language (for example 标题「我的预约」), and mark pages that can be opened from a share or notification, which need a way to the home tab or the tab that lists that record. The Page, Content, Actions and States labels may stay in English:

```text
Page: pages/orders/index — title "My Orders" (tab: Orders); a data-driven title reads e.g. title: order number via wx.setNavigationBarTitle
Content: list of order rows (number, date, status) → pages/orders/detail?id=…
Actions: pull-to-refresh; row tap opens detail
States: `wx.showLoading` on first load · empty: "No orders yet" + navigator "Browse products" · request failure: retry button
```

## Check current platform support

Open the exact component or API entry when choosing a capability. Check the renderer, minimum base library (基础库), supported clients and any deprecation or permission notes. Compare them with the project's target. The release log records changes across versions. Keep a working stock fallback when older clients are supported. For text retrieval, replace `.html` with `.md` in an official page URL (the “查看 Markdown” link). [Built-in components](https://developers.weixin.qq.com/miniprogram/dev/component/) · [API index](https://developers.weixin.qq.com/miniprogram/dev/api/) · [Base-library release log](https://developers.weixin.qq.com/miniprogram/dev/framework/release/)

Recheck the live entry before making a version claim or changing a project target, and record the date and version you saw. If a source is unavailable, or the answer is a design only, make no version claims and list which compatibility details still need confirmation.
