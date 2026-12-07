# Implementing a stock Mini Program

Contents: [Project setup](#project-setup) · [Wire the interaction](#wire-the-interaction) · [Platform requirements](#platform-requirements) · [Record version checks](#record-version-checks) · [Verify the build](#verify-the-build)

## Project setup

### AppID

Start at the directory containing `project.config.json` and read its `appid` first, because it decides how much you can verify. The CLI rejects `touristappid` and a missing AppID (不存在此 AppID) for `cli open`, `cli build-npm` and `cli auto` alike, and an invented or copied placeholder can prevent the simulator from opening.

- Preserve an existing AppID.
- If the project has none that works, ask the user for the project's AppID, or to log in to DevTools and create a test AppID. Do not invent one.
- Until one is available, plan for the local checks under *Verify the build*.
- For a new project, write the supplied AppID into `appid`. With none supplied, write `touristappid` and report that the project needs a real or test AppID before it can open.

### Existing projects

- Resolve `miniprogramRoot` to find the app sources. Check local DevTools overrides in `project.private.config.json` when debugging configuration.
- Preserve the source layout and the JS or TS toolchain.
- Leave an existing app-wide `usingComponents` registration in place and register nothing new globally.
- Editing a screen that uses library components for another reason is not a migration: keep its components.
- Do not add `"style": "v2"` to a project that uses a component library. It restyles the built-in controls those libraries wrap, and Vant Weapp's setup tells users to remove it.
- When replacing custom chrome with the system navigation bar or tab bar:
  - delete the custom component (`custom-tab-bar/`, the header component) and its registration;
  - move each title it showed into that page's `navigationBarTitleText`;
  - remove handlers that a `navigator` replaces.
- If there is no backend, keep sample records in one shared module, mark them as sample data, and add only the fields a requested page needs.

### npm dependencies

If `package.json` lists a library but `miniprogram_npm` is missing:

- Install with `bun install` in the directory holding that `package.json`, then run `cli build-npm` before opening the project.
- Install even when the AppID blocks `build-npm`, so the project is ready once one is available, and report the build as pending.
- Keep the lockfile with the project.
- Add `node_modules/` to the `.gitignore` at the repository root (the directory with `project.config.json` when there is no repository).
- Leave the project's existing handling of `miniprogram_npm/` unchanged.
- Report each of these as a change.

### New projects

Use the native Mini Program template or a minimal JS project. Remove template demo pages and any custom navigation component the template registers. A minimal `project.config.json`:

```json
{ "appid": "<appid>", "compileType": "miniprogram", "miniprogramRoot": "./", "libVersion": "<checked version>", "setting": { "es6": true, "enhance": true } }
```

- `libVersion` sets the base library DevTools debugs against. The oldest version real users may run is set separately, in the admin console's minimum base library setting (基础库最低版本设置).
- `enhance` compiles newer syntax such as object spread.

[Project configuration](https://developers.weixin.qq.com/miniprogram/dev/devtools/projectconfig.html) · [Project file types](https://developers.weixin.qq.com/miniprogram/dev/framework/quickstart/code.html)

### Pages and app.json

Register the application with `App({})` and each ordinary page with `Page({...})`. Register page paths without an extension in `app.json`. Match each route to a JS file (or TS with the compiler configured) and a WXML file with the same basename. Use page JSON for a title or other page-specific configuration and WXSS where layout needs it. This single-page configuration expects a settings page and a sitemap file.

```json
{
  "pages": ["pages/settings/index"],
  "window": { "navigationBarTitleText": "Settings" },
  "style": "v2",
  "sitemapLocation": "sitemap.json"
}
```

- `style: "v2"` selects WeChat's upgraded appearance for built-in controls. It requires no component registration.
- Leave `navigationStyle` at its system default and keep `tabBar.custom` disabled.
- For a fresh stock project the default WebView renderer supports WXML pages and system chrome.

### Dark mode

- Add `"darkmode": true` and `"themeLocation": "theme.json"` to `app.json`.
- Write `window` and `tabBar` colors as variables such as `"navigationBarBackgroundColor": "@navBgColor"`.
- Define every variable `app.json` references under both `light` and `dark` in `theme.json`, including `backgroundColor` and `backgroundTextStyle` when they are set. `navigationBarTextStyle` takes `black` or `white` and `backgroundTextStyle` takes `dark` or `light`.
- In WXSS, set page colors as CSS variables on `page` and override them inside `@media (prefers-color-scheme: dark)`.

```json
{ "light": { "navBgColor": "#ededed", "navTextStyle": "black", "bgColor": "#ededed", "bgTextStyle": "dark" },
  "dark": { "navBgColor": "#191919", "navTextStyle": "white", "bgColor": "#111111", "bgTextStyle": "light" } }
```

### Renderer

Inspect renderer settings on existing pages. If Skyline is required, verify the needed controls and system navigation on the target client before choosing a template or changing the renderer. Embedding an H5 site via `<web-view>` is a different architecture and falls outside this skill. [App configuration](https://developers.weixin.qq.com/miniprogram/dev/reference/configuration/app.html) · [Skyline migration guide](https://developers.weixin.qq.com/miniprogram/dev/framework/runtime/skyline/migration/index.html)

## Wire the interaction

### Navigation

- For detail pages use `navigator` or `wx.navigateTo`, pass a stable record ID in the route, and read it in `onLoad(options)`. Use the native back stack.
- For a configured tab destination use `open-type="switchTab"` or `wx.switchTab` with its page path and no query string.
- Refresh in `onShow` when a returning user should see edits.
- A detail page opened from a share or scan has nothing to go back to: when `getCurrentPages().length === 1`, offer a stock link to the home tab, or the tab that lists that record, with `wx.switchTab` or `wx.reLaunch`.

[Page routing](https://developers.weixin.qq.com/miniprogram/dev/framework/app-service/route.html)

### State and events

- Bind handlers in WXML. Keep renderable state in `data` and update the changed fields with `this.setData(...)`.
- Use `event.detail.value` for a changed form control. A selector picker returns an index into its range, while a date picker returns a date string.
- Display the new choice in `bindchange` and leave it unchanged in `bindcancel`.

[Picker](https://developers.weixin.qq.com/miniprogram/dev/component/picker.html)

### Forms

- Place named controls inside `<form bindsubmit="save">` with `<button type="primary" form-type="submit">Save</button>`. Read the fields from `event.detail.value`.
- Preserve pending input while saving, prevent duplicate submits, clear loading on failure and acknowledge success only after persistence succeeds.

[Form](https://developers.weixin.qq.com/miniprogram/dev/component/form.html) · [Button](https://developers.weixin.qq.com/miniprogram/dev/component/button.html)

### Nickname review

WeChat reviews an `<input type="nickname">` value when the field loses focus and may clear it. Tapping Save is itself what blurs the field and starts the review, so a Save button disabled during review could never be tapped. Instead:

- Where `bindnicknamereview` is supported, queue the save until the result arrives, and show an error by the field when `event.detail.pass` is false.
- Treat `timeout: true`, clients without the event, and no result within a few seconds as passed.
- A review is pending only after the value changed since the last result. Record the value on `bindblur` so a result applies to the value it reviewed, and clear the page's copy when a failed review clears the field.
- Detect support by comparing `wx.getAppBaseInfo().SDKVersion` with the minimum base library the [input](https://developers.weixin.qq.com/miniprogram/dev/component/input.html) page lists for `bindnicknamereview` (2.29.1 when checked on 2026-12-07).
- Set the admin console's minimum base library at or above the version the input page lists for `type="nickname"`.

### Storage, network and privacy

- Use `wx` storage for device-local preferences and the app's backend for shared records.
- Storage is limited (10 MB per user per Mini Program, 1 MB per key at the time of writing), so handle write failures. Record a control's new value in `data` when it changes, so that reverting after a failed save is a real change the view re-renders.
- For network features check the configured server domains, HTTPS and the HTTP status in `wx.request`'s success callback, which also runs for 4xx and 5xx responses.
- For privacy-sensitive actions use the platform's documented user gesture and official privacy prompt where applicable. Handle refusal on the page that requested the feature.
- Avoid `wx.getUserInfo` and `wx.getUserProfile`, which no longer return real profile data. Collect an avatar with `<button open-type="chooseAvatar">` and a nickname with `<input type="nickname">`, and identify users through `wx.login` exchanged on the backend.

[Network guide](https://developers.weixin.qq.com/miniprogram/dev/framework/ability/network.html) · [Privacy authorization](https://developers.weixin.qq.com/miniprogram/dev/framework/user-privacy/PrivacyAuthorize.html)

## Platform requirements

- **Login:** call `wx.login` silently at launch, exchange the code on the backend (`code2Session`) for a session, and log in again when an action finds the session expired. Never ship the AppSecret in the Mini Program.
- **Payment:** call `wx.requestPayment` with parameters the backend signs after creating the order on a WeChat Pay merchant account, and treat the order as paid only when the backend confirms it, not on the client callback. Refunds also go through the backend.
- **Privacy:** request location and other personal data from a user tap on the feature that needs it, keep the page usable without it, declare location APIs such as `getLocation` and `chooseLocation` in `app.json` `requiredPrivateInfos`, and keep the privacy guide (用户隐私保护指引) in the admin console in step with the data the app collects.
- **Notifications:** request subscription messages with `wx.requestSubscribeMessage` as the first call in a button's `bindtap` handler, before any `await`, then continue the action whatever the user chose. On a `form-type="submit"` button, put the request in that button's `bindtap`, which fires on the same tap as the form's `bindsubmit`, and do not make the submission wait for it. Use template IDs configured in the admin console, and send the messages from the backend.
- **Phone number:** `<button open-type="getPhoneNumber">` is limited by account type and may be charged. Check current eligibility before designing around it and keep a manual-entry fallback.

[Login](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/login.html) · [Subscription messages](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/subscribe-message.html) · [Phone number](https://developers.weixin.qq.com/miniprogram/dev/framework/open-ability/getPhoneNumber.html)

## Record version checks

When a capability depends on the base library, note what you checked in the project README if it has one, otherwise in the handoff report (JSON config cannot hold comments), for example: "Checked 2026-12-07: release log top entry 3.18.2; `<component or API>` minimum base library `<version>`; project `libVersion` `<version>`." Recheck before relying on an older note.

The release log has no `.md` copy. Fetch its HTML with `curl --compressed` (the server sends it gzipped) and search for version headings such as `v3.18.2 (2026-11-20)` rather than reading the stripped text, which also contains navigation numbers.

## Verify the build

### In DevTools

Open the directory containing `project.config.json` in WeChat DevTools and compile.

- With the CLI available and its service port enabled (DevTools → Settings → Security), use `cli open --project <directory>`. On macOS the CLI is `/Applications/wechatwebdevtools.app/Contents/MacOS/cli`; on Windows it is `cli.bat` in the DevTools install directory.
- Run `cli build-npm --project <directory>` after changing npm dependencies.
- Read the output of every CLI command, including `build-npm`, and confirm that the project actually opened: the CLI can print an AppID error and still exit successfully.
- Inspect compiler diagnostics and exercise the requested flow in the simulator, including back or tab navigation, cancellation and failure where relevant.
- For version-dependent behavior, use a documented feature probe such as `wx.canIUse('button.open-type.contact')` and check the minimum supported base library in DevTools.
- To script a flow, start `cli auto --project <directory> --auto-port 9420` and drive it with the `miniprogram-automator` npm package (navigate, tap, read page data).

[DevTools CLI](https://developers.weixin.qq.com/miniprogram/dev/devtools/cli.html) · [Capability checks](https://developers.weixin.qq.com/miniprogram/dev/api/base/wx.canIUse.html) · [Automation](https://developers.weixin.qq.com/miniprogram/dev/devtools/auto/)

### Local checks when DevTools cannot open the project

**Compile.** Use DevTools' local WXML and WXSS compilers. On macOS they are `wcc` and `wcsc` in `/Applications/wechatwebdevtools.app/Contents/Resources/app.asar.unpacked/node_modules/wcc-exec/`; `wcc -d <file.wxml>` and `wcsc -db <file.wxss>` compile one file and exit non-zero on error. They do not resolve `usingComponents`, so a page built from library components compiles without checking those components; report its rendering as unverified until DevTools runs with `miniprogram_npm` built.

**Exercise handlers.** Run page handlers with mocked wx APIs for navigation, storage or request outcomes, and report those results as local checks. [`scripts/mock-wx.js`](../scripts/mock-wx.js) needs no packages and runs under bun or node:

```js
const { loadPage, checkRoutes, resetModules } = require('<skill>/scripts/mock-wx.js')
const { page, calls } = loadPage('pages/orders/detail.js', { stack: 1, fail: ['request'] })
page.onLoad({ id: '101' })
console.log(checkRoutes('miniprogram'))
```

- `loadPage` loads a CommonJS page file built with `Page()` or `Component()`, with stubbed `wx`, `getApp` and `getCurrentPages`. It records every wx call in `calls` and makes the calls named in `fail` fail. The option list is at the top of the script.
- `checkRoutes(miniprogramRoot)` lists literal navigation targets that are unregistered, `switchTab` targets that are not tabs, and `navigateTo` or `redirectTo` targets that are.
- Several pages can be loaded in one script, for example a list and the detail page that edits its records. Each keeps its own `calls` and `storage`, they share required modules such as the sample-data module, and passing the same `app` object to each shares `getApp()`.
- Call `resetModules()` or pass `fresh: true` to start the next scenario from unmodified modules.
- `wx.getStorage` fails for a key that was never stored, as on a device.
- Save the check script in the project (for example `checks/` or `tests/`), loading `mock-wx.js` from a path given by an environment variable or argument, and list the scenarios it covers in the report. A claim that checks passed is only useful if the user can rerun them.
- Stack traces printed while a simulated failure runs come from the page's own error logging and are expected; judge the run by its assertions.

### On a device, and reporting

For a device-dependent interaction such as keyboard input, privacy authorization or camera capture, verify in WeChat on an available target device. State which flows and environments were exercised and identify anything still unverified. When you replaced or removed something the user did not name, such as a simulated control on a screen you were changing, say what you did and why, so the user can ask for it back. Upload and release are separate operations requiring a release request.
