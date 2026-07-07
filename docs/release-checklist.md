# Wordwitch 上架/真机检查清单

## 真机 smoke test

- 自动化护栏:
  - `tests/mobileReadiness.test.ts` 覆盖 `viewport-fit=cover`、safe-area padding、移动端手势禁用、横屏/窄屏遮罩和 44px 最小触控尺寸。
  - 每次上架前跑 `npm test && npm run lint && npm run build`,确认移动壳护栏仍为绿。
- iPhone SE 尺寸:盲注、手牌、商店、设置、统计页不被刘海/底部手势条挡住。
- 普通 iPhone:长词、Boss 提示、卷轴栏、结算覆盖层不重叠。
- Android 小屏:返回键在战斗/商店/设置中的行为符合预期。
- Android debug APK:`android/app/build/outputs/apk/debug/app-debug.apk` 可安装并启动。
- iOS simulator/真机:Xcode 打开 `ios/App/App.xcodeproj`,选择 Team 后可 Run。
- 离线启动:首次资源加载后,断网重开不访问第三方服务(字体除外;若上架严控,需本地化字体)。
- 存档:关边界退出后重开仍保留 meta/settings。
- 性能:长词粒子/震屏/音效在低端机无明显掉帧。

## 商店素材

- 5 张截图:
  1. 手牌爆分:6+ 字母词、计分预览、长词奖励文字、最近出词。
  2. 商店构筑:遗物、锁定提示、最近操作、牌库查看入口。
  3. Boss 限制:Boss 预告例子或战斗中违规原因。
  4. 图鉴进度:Boss/遗物/卷轴/稀有字母长期进度。
  5. 首页挑战:角色资源、Tome、每日/固定挑战入口。
- 15 秒录屏:Start small → build → score big → Boss → title。
- 隐私政策:使用 `docs/privacy-policy.md`。
- 隐私/后台填写口径:使用 `docs/store-submission-answers.md`。
- 商店文案:使用 `docs/store-listing.md`。
- App icon:使用 `public/assets/art/icon-1024.png`。
- BGM:若加入,记录来源/授权到 `docs/credits.md`。

## 上架前人工核查

- App Store / Google Play 重名:初筛见 `docs/name-clearance-notes.md`;Google Play 已有 `WordWitch`/`Word Witch` 近似应用,正式上架前必须在后台复核。
- USPTO/商标搜索:初筛见 `docs/name-clearance-notes.md`;最终以 USPTO Trademark Search 和律师/人工 clearance 为准。
- Apple Developer Program / Google Play Console 账号。
- iOS Bundle ID / Android applicationId 是否最终确认:`com.geoclaw.wordwitch`。
- 版本号:Web/package `0.1.0`; Android `versionName 0.1.0`, `versionCode 1`; iOS `MARKETING_VERSION 0.1.0`, `CURRENT_PROJECT_VERSION 1`。
- Android 签名模板:`android/release-signing.properties.template`;真实 `release-signing.properties` / `.jks` / `.keystore` 不入库。
- iOS 隐私 manifest:`ios/App/App/PrivacyInfo.xcprivacy`。
- 签名证书、隐私问卷后台提交。

## 2026-07-07 包壳验证记录

- ✅ `npm run cap:sync`:成功同步 Web assets 到 Android/iOS。
- ✅ iOS simulator Debug:`xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -derivedDataPath ios/DerivedData CODE_SIGNING_ALLOWED=NO build` 成功。
- ✅ Android debug APK:`JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" ANDROID_HOME="/opt/homebrew/share/android-commandlinetools" ANDROID_SDK_ROOT="/opt/homebrew/share/android-commandlinetools" ./gradlew assembleDebug` 成功。
- ✅ Android release unsigned APK:`./gradlew assembleRelease` 成功;未配置真实 release keystore 时产物为 `android/app/build/outputs/apk/release/app-release-unsigned.apk`。
- ✅ iOS simulator 启动截图:`artifacts/ios-simulator-wordwitch-fontfix.png`(本地验证产物,不入库);首页中文/英文正常显示,刘海和 Home indicator 未遮挡主要按钮。
- ✅ Android emulator 启动截图:`artifacts/android-emulator-wordwitch-systembars.png`(本地验证产物,不入库);首页中文/英文正常显示,状态栏和 Home indicator 未遮挡主要按钮。
- ✅ Android logcat 未再出现 `Error injecting safe area CSS`;`Displayed com.geoclaw.wordwitch/.MainActivity` 正常。
- Android debug APK 路径:`android/app/build/outputs/apk/debug/app-debug.apk`;SHA256 `aacfeffb7e56fc17a9dbead405e30990f44f7bbe3cf02ca4513bd37d110940ac`。
- Android unsigned release APK SHA256 `b2001fb80b0a83d7099f7c74e5fb2f53d047af77f461b3f3283ce566fd0dc5a0`。
