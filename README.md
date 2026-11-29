# Garage Vault TV · 车房宝库 TV 版

在 TCL 65A400 Pro、极米 Z7X 投影仪、LG webOS 或三星 Q60R 电视上打开 **车房宝库**，用遥控器浏览电影、剧集、综艺和直播，选好节目后直接播放。

Open **Garage Vault** on a TCL 65A400 Pro, XGIMI Z7X projector, LG webOS TV or Samsung Q60R TV to browse films, series, variety shows and live TV with the remote. Playback uses Android media decoding, the native webOS player or Samsung AVPlay. The on-screen interface is in Simplified Chinese.

[简体中文](#简体中文) · [English](#english) · [TCL 65A400 Pro APK][tcl-apk] · [极米 Z7X APK][apk] · [LG IPK][ipk] · [Samsung Q60R WGT][wgt] · [版本记录 / Releases][releases] · [来源 / Credits](#credits)

v0.10.0 TCL 65A400 Pro APK · SHA-256 `7c28b6e73d447b2c8013a68cbb16ada5c67852da4b8c1a45171ca130d1669cb0`

v0.10.0 Z7X APK · SHA-256 `7c5dec979751ea8cf64cd661ef64a648fa024b04b7e1c3e770583ad024803fad`

v0.10.0 IPK · SHA-256 `76bab9a8ccc4bc26cd368b54993ff82fb8f3066078ae9bd3bf3acebcfa13d407`

v0.10.0 Samsung Q60R WGT (unsigned) · SHA-256 `a3eab3025f46daf124df250d68122ec703651fd3d3f8af18bf8b6922e7e08c03`

## 简体中文

### 安装到 TCL 65A400 Pro

TCL 台湾将这款 4K 机型列为 Google TV。TCL 安装包适用于支持安装第三方 APK 的 Android 9（API 28）及以上固件，使用电视的 WebView 和媒体解码器。[TCL 官方规格][tcl-spec]

1. 下载 **TCL 65A400 Pro APK** 并复制到 U 盘。在电视文件管理器中打开 APK，按固件提示完成安装，在应用列表打开 **车房宝库**。[下载 TCL 安装包][tcl-apk]
2. 如果电视已授权电脑通过 ADB 调试，也可以在下载目录执行以下命令。使用同一签名覆盖安装会保留观看历史和收藏。[Android 安装说明][adb]

```sh
adb install -r ./garage-vault-tv_0.10.0_tcl-65a400-pro.apk
```

TCL 版按最高 2160p 选择可单独播放的线路。桌面的渲染分辨率不会限制选源，带独立音轨的自适应清单仍交由播放器选择码率。在 Android TV 14 ARM64 模拟器上，已验证电视桌面入口、方向键、确定、返回、MP4 和 HLS 续播及暂停。H.264 HLS 测试片实播分辨率为 3840 × 2160。TCL 真机上的遥控器、HDR 和杜比视界输出仍待验证。

### 安装到极米 Z7X

1. 下载签名 APK，复制到 U 盘，插入投影仪。[下载极米 Z7X 安装包][apk]
2. 在极米的文件管理器中打开 APK，按系统提示确认安装。在「我的应用」打开 **车房宝库**。USB 安装入口以本机 GMUI 固件为准。
3. 已经通过 ADB 授权连接投影仪的用户也可以在下载目录运行以下命令。以后用同一签名的新版覆盖安装可以保留本机收藏和观看进度。

```sh
adb install -r ./garage-vault-tv_0.10.0_z7x.apk
```

APK 面向 Android 9（API 28）及以上版本，使用系统 WebView 和 Android 媒体解码。界面、15 个点播目录、两份直播配置和备用榜单都在包内，联网即可使用。对于可单独选择的已知清晰度，自动选线优先匹配 1080p，带独立音轨的自适应清单由播放器自行选择码率。[Z7X 固件机型记录][z7x] · [Android TV 桌面规范][android-tv]

在 Android 9 ARM64 模拟器（WebView 66）上，正式签名 APK 已通过安装、电视桌面入口、方向键、确定、返回，以及 H.264/AAC MP4 和 HLS 测试。两种测试视频都从指定进度起播，支持暂停和退出。Z7X 真机上的 GMUI 安装、遥控器和影音输出仍待实测。

### 安装到 LG 电视

1. 在电视和电脑上完成开发者模式配对。两台设备接入同一网络，在电视的 **Developer Mode** 中启用开发者模式，重启后打开 **Key Server**。电脑使用 LG webOS CLI。下文以 `myTV` 为已配对的电视名。[LG 官方配对指南][devmode]
2. 下载本页的安装包，在下载目录打开终端。如果已克隆仓库，先进入 `dist/`。[下载 IPK][ipk]
3. 将 `myTV` 换成自己的电视名，执行安装命令。

```sh
ares-install -d myTV ./garage-vault-tv_0.10.0_all.ipk
```

安装完成后，在 LG 主页找到黄色 **R★** 图标，打开 **车房宝库**。覆盖安装会沿用电视上已有的观看历史、收藏和筛选条件。

侧载应用依赖有效的开发者会话。可在电视的 Developer Mode 中查看剩余时间，并在到期前点 **EXTEND** 续期。[LG 会话说明][devmode]

### 安装到三星 Q60R（55 英寸）

适配型号为 **QA55Q60RAJXXZ**，属于 2019 年 Q60R 系列。应用自带片库与榜单快照，在电视上直接访问片源。界面按 Chromium 63 构建，HLS 和 MP4 交给三星 AVPlay。自动选线识别片源明确标注的 AV1、杜比视界和超规格帧率。三星遥控器支持方向键、确定、返回和播放/暂停。[机型与 Tizen 版本][samsung-model] · [三星视频规格][samsung-media]

1. 将电视和电脑接入同一局域网。在电视 **Apps** 页输入 **12345**，打开 **Developer Mode**，填入电脑的局域网 IPv4 地址并重启电视。
2. 使用带 Samsung Certificate Extension 的 Tizen 开发工具连接电视。用自己的 Samsung 账号创建 TV 作者证书和 Public 分发证书，将此电视的 DUID 加入分发证书。在设备管理器为该电视执行 **Permit to install applications**。[真机连接][samsung-device] · [三星证书][samsung-cert]
3. 下载三星版未签名 WGT，解压后用自己的证书重新打包。下面以证书配置名 `MySamsungTV` 为例。在 `sdb devices` 中查到电视的目标名称，替换 `TV_NAME`。[下载三星 WGT][wgt]

```sh
unzip garage-vault-tv_0.10.0_samsung-q60r_unsigned.wgt -d q60r-widget
mkdir -p q60r-signed
tizen package -t wgt -s MySamsungTV -o q60r-signed -- q60r-widget
tizen install -n "$(basename "$(find q60r-signed -name '*.wgt' -print -quit)")" -t TV_NAME -- q60r-signed
tizen run -p GarageVlt1.GarageVault -t TV_NAME
```

在 Tizen 5.0 的 QA55Q60RAJXXZ 上安装并启动后，首页以 1920 × 1080 显示 127 张节目卡片。方向键、确定和返回键可打开详情并回到首页。三星 AVPlay 播放了局域网内的 720p HLS、720p MP4 和 3840 × 2160 H.264 MP4。三段测试片均从第 4 秒续播，暂停时进度保持不变，快进后继续播放。在线片库还列出了 23 部 Blender 开放电影，《Charge》的 720p 线路实测为 1720 × 720。

开发者可运行 `npm --prefix samsung ci`、`npm --prefix samsung test` 和 `node samsung/build.cjs` 构建同一份 WGT。片源可用性取决于服务端和电视网络。[三星命令行说明][samsung-cli]

### 找片与播放

- **首页**根据焦点切换横版宣传图或剧照，缺图时使用同一部影片的海报。卡片显示完整竖版海报。选「继续观看」可从上次的位置续播。
- **片库**逐页读取 15 个点播渠道，可组合筛选类别、题材、地区和年份。各热门榜单只展示当期入选的作品。搜索会查询开放关键词检索的渠道，茅台的节目可在片库按分类浏览。直播页另有两份频道表。[片源配置][sources]
- **画质优先**会比较同一集的播放清单、文件规格和片源标注，优先选电视可解码的最高已知分辨率，再比较 HDR、帧率、音轨和码率。可在「片源」手动指定渠道，选「自动」恢复。实际画质取决于片源、编码和电视能力。
- **选集与换线**支持每组 48 集的长剧、带进度切线、音轨和字幕选择。下一集在 8 秒倒计时后自动播放，可取消。单条线路停滞时最多重连两次，多条线路则尝试同一版本的备选地址。

| 遥控器 | 浏览时 | 播放时 |
| --- | --- | --- |
| 方向键 | 在海报、筛选和操作按钮间移动焦点 | 左右每次快退或快进 10 秒，长按逐步加到 30 和 60 秒。上下显示控制栏，直播时切换频道 |
| 确定 / OK | 打开所选项目 | 播放或暂停 |
| 返回 | 从片单回到顶栏，再从其他栏目的顶栏回到首页。在首页顶栏按下可退出 | 先收起打开的面板或控制栏，再按一次退出播放 |

### webOS 适配与实测

界面使用 HTML、CSS 和 JavaScript，按遥控器方向键设计焦点顺序。随包安装的 JavaScript 服务通过 Luna 接收片库和搜索请求，归并同一作品的候选线路。界面将选中的 HLS 或 MP4 线路交给电视原生播放器。上游 Android 参考项目另有网盘登录、动态插件和专用网页解析器。[界面源码][app] · [目录服务][service] · [LG 播放协议][protocols]

播放器通过 LG 的 `mediaOption` 设置自适应视频的分辨率上限与续播位置。若起播 25 秒仍无进度，或播放中连续 22 秒无进展，播放器会尝试恢复。4K、HDR、杜比视界和环绕声的输出取决于片源和电视支持的格式。[LG 媒体参数][media-option] · [LG 续播指南][resume]

| 项目 | 实测结果 |
| --- | --- |
| 测试设备 | LG OLED48C2PCA（C2），开发者模式安装。应用界面分辨率为 1920 × 1080，视频由电视单独解码。其他型号的兼容性有待实机验证。 |
| 播放与续播 | C2 播放 Blender 的《Charge》时画面为 3840 × 1608，从约 32 秒处续播并切到 1720 × 720 后，进度继续前移。《福尔摩斯二世》自动选中 1920 × 1080 线路。自适应 HLS 标成「管线输出」的数值可能包含电视缩放。 |

### 本地开发

在仓库根目录使用 Node.js。可先运行离线回归，再启动桌面预览。浏览器打开 `http://127.0.0.1:8787`，用方向键、回车和 Esc 模拟遥控器。视频解码与 HDR 效果需在电视上验证。

```sh
node --test tests/*.test.cjs
node tools/preview.js
```

运行 `node tools/package.js` 会在 `dist/` 生成 IPK 并打印 SHA-256。要更新包内备用片单，运行 `node tools/update-snapshot.js YYYY-MM-DD`，日期选用数据源已发布的一天。

Android 构建使用 JDK 17、Node.js 及 Android SDK 35（Build Tools 35.0.0）。设置 `ANDROID_HOME`，在 `android/` 运行 `npm ci` 和 `./gradlew assembleDebug` 生成可安装的调试版。构建和测试 TCL 版时加上 `-PtvProfile=tcl-65a400-pro`。例如，连接测试设备后，运行 `./gradlew -PtvProfile=tcl-65a400-pro connectedDebugAndroidTest` 验证遥控器、画质选择和 4K 播放。

### 维护与发布

维护者在同一次变更中更新中英文的功能说明、安装步骤和来源。电视上验证过的型号和结果记在「webOS 适配与实测」，每个版本的变更说明收录在 GitHub Releases。[维护约定](AGENTS.md) · [版本记录][releases]

正式发版时同步应用、服务和三星清单版本，安装三星构建依赖，在 `android/` 运行 `./gradlew assembleRelease` 和 `bash sign-release.sh` 打包极米版，再运行 `./gradlew -PtvProfile=tcl-65a400-pro assembleRelease` 和 `bash sign-release.sh tcl-65a400-pro` 打包 TCL 版。在仓库根目录运行 `node tools/release.js prepare` 更新四种安装包的下载信息。发布 PR 带有 `releases/vX.Y.Z.md` 双语说明并更新应用版本时，合并到 `main` 后会自动建标签、发布并重新下载校验四个附件。[发布工作流][workflow]

也可通过已授权的 GitHub 客户端把发布提交同步到 `main`，在 Actions 的 **Run workflow** 选择 `main`，填入 `vX.Y.Z` 和双语发布说明。工作流会建立附注标签并完成同样的发布校验。留空版本号会执行只读检查。[从 GitHub 发版][workflow]

## English

### Install on a TCL 65A400 Pro

TCL Taiwan lists this 4K model with Google TV. The TCL APK runs on Android 9 (API 28) or later firmware that permits APK installation. It uses the TV’s system WebView and media decoders. [TCL specifications][tcl-spec]

1. Download the **TCL 65A400 Pro APK** to a USB drive. Open it in the TV’s file manager, confirm the installation and launch **Garage Vault** from the apps list. [Download the TCL APK][tcl-apk]
2. If the TV has already authorized your computer for ADB debugging, you can also run the command below from the download directory. Updating with the same signing certificate preserves watch history and favorites. [Android installation guide][adb]

```sh
adb install -r ./garage-vault-tv_0.10.0_tcl-65a400-pro.apk
```

The TCL build selects eligible streams up to 2160p regardless of the launcher’s rendering resolution. The player controls the bitrate of adaptive masters with separate audio. On an ARM64 Android TV 14 emulator, the app passed TV launcher, D-pad, OK, Back, MP4 and HLS resume and pause checks. An H.264 HLS test clip played at 3840 × 2160. The physical TCL remote, HDR and Dolby Vision output still need device testing.

### Install on an XGIMI Z7X

1. Download the signed APK, copy it to a USB drive and plug it into the projector. [Download the Z7X APK][apk]
2. Open the APK in the projector’s file manager, confirm the system installation prompt and select **Garage Vault** under My Apps. USB installation options vary by GMUI firmware.
3. If the projector already has an authorized ADB connection, you can also run the following command from the download directory. Upgrades signed with the same key retain favorites and watch progress on the device.

```sh
adb install -r ./garage-vault-tv_0.10.0_z7x.apk
```

The APK targets devices running Android 9 (API 28) or later and uses the system WebView and Android media decoders. The interface, 15 on-demand catalog configurations, two live channel lists and fallback charts ship inside the APK. Online sources require internet access. Automatic source selection prefers known streams that fit a 1080p display. The player selects the bitrate for adaptive masters with separate audio. [Z7X firmware report][z7x] · [Android TV launcher requirements][android-tv]

On an Android 9 ARM64 emulator with WebView 66, the signed APK passed installation, TV launcher, D-pad, OK and Back checks. H.264/AAC MP4 and HLS test clips both started from a saved offset and passed pause and exit checks. GMUI installation, the physical remote and audiovisual output on an actual Z7X still need hardware testing.

### Install on an LG TV

1. Connect the TV and computer to the same network. Enable **Developer Mode** on the TV, restart it, then enable **Key Server** and pair the TV with the LG webOS CLI. The commands below use `myTV` as the device name. [LG pairing guide][devmode]
2. Download the package linked above and open a terminal in the download directory. From a local checkout, use the `dist/` directory. [Download the IPK][ipk]
3. Replace `myTV` with your paired device name and run the install command.

```sh
ares-install -d myTV ./garage-vault-tv_0.10.0_all.ipk
```

After installation, select the yellow **R★** icon labeled **Garage Vault** on LG Home. An in-place upgrade preserves watch history, favorites and saved filters on the TV.

Sideloaded apps rely on an active Developer Mode session. Check the time remaining on the TV and select **EXTEND** before it expires. [LG session guide][devmode]

### Install on a 55-inch Samsung Q60R

The target is the 2019 **QA55Q60RAJXXZ**. The widget includes the catalog and fallback charts and queries providers directly from the TV. The UI targets Chromium 63. Samsung AVPlay handles HLS and MP4. Source selection checks advertised AV1, Dolby Vision and frame rates against the Q60R profile. The directional pad, OK, Return and Play/Pause work with the shared TV controls. [Model group and Tizen version][samsung-model] · [Samsung video specifications][samsung-media]

1. Connect the TV and computer to the same LAN. In **Apps** on the TV, enter **12345**, enable **Developer Mode**, enter the computer’s LAN IPv4 address and restart the TV.
2. Connect with the Tizen developer tools and Samsung Certificate Extension. Create a TV author certificate and Public distributor certificate with your Samsung account, add the TV’s DUID and select **Permit to install applications** in Device Manager. [TV connection][samsung-device] · [Samsung certificates][samsung-cert]
3. Download and unpack the unsigned Samsung WGT, then sign it with your TV certificate profile. Replace `MySamsungTV` with the profile name and `TV_NAME` with the target name shown by `sdb devices`. [Download Samsung WGT][wgt]

```sh
unzip garage-vault-tv_0.10.0_samsung-q60r_unsigned.wgt -d q60r-widget
mkdir -p q60r-signed
tizen package -t wgt -s MySamsungTV -o q60r-signed -- q60r-widget
tizen install -n "$(basename "$(find q60r-signed -name '*.wgt' -print -quit)")" -t TV_NAME -- q60r-signed
tizen run -p GarageVlt1.GarageVault -t TV_NAME
```

On a QA55Q60RAJXXZ running Tizen 5.0, the installed widget displayed 127 program cards on a 1920 × 1080 home screen. Directional, OK and Return key events opened the details page and returned home. Samsung AVPlay played 720p HLS, 720p MP4 and a 3840 × 2160 H.264 MP4 over the LAN. All three clips resumed at four seconds, held their position while paused and continued playing after a forward seek. The online catalog also returned 23 Blender open movies. The 720p stream of *Charge* played at 1720 × 720.

To build the same WGT, run `npm --prefix samsung ci`, `npm --prefix samsung test` and `node samsung/build.cjs`. Provider availability depends on the service and the TV’s network. [Samsung CLI reference][samsung-cli]

### Browse and play

- **Home** shows a landscape still or promotional image for the focused title. If a still is unavailable, Home uses that title’s poster. Poster cards keep the full portrait image. Select **继续观看** (Continue Watching) to resume.
- **Library** (片库) pages through 15 on-demand catalogs and filters by category, genre, region and year. The charts show a dated selection. Search queries the providers that support keyword lookup. Maotai titles are available through category browsing. Live TV has two separate channel lists. [Provider configuration][sources]
- **Automatic source selection** compares the available playlists, file metadata and labeled quality for the same episode. It prioritizes the highest known resolution the TV can decode, then HDR, frame rate, audio and bitrate. Use **片源** (Source) to choose a provider or **自动** (Auto) to restore automatic selection. Playback quality depends on the stream, codec and TV.
- **Playback controls** include episode groups of 48, switching streams at the current position, and audio or subtitle selection when the stream provides them. The next episode starts after a cancelable eight-second countdown. A stalled stream can switch to another URL for the same edition or retry a single URL up to twice.

| Remote button | While browsing | During playback |
| --- | --- | --- |
| Direction pad | Move between posters, filters and actions | Left/right seek in 10-second steps, increasing to 30 and 60 seconds when held. Up/down shows the controls or changes live channels. |
| OK | Open the selected item | Play or pause |
| Back | Return from a listing to the top bar. From another tab, press again to reach Home. Press Back in the Home navigation to exit. | Close the open panel or controls, then press again to leave the player. |

### webOS adaptation and device testing

The HTML, CSS and JavaScript interface is designed for directional navigation. A bundled JavaScript service receives catalog and search requests over Luna and matches streams for the same title across providers. The interface passes the selected HLS or MP4 stream to the TV’s native player. The upstream Android reference project separately implements cloud-drive sign-in, dynamic plugins and custom web parsers. [App source][app] · [Catalog service][service] · [LG streaming protocols][protocols]

The player uses LG’s `mediaOption` to set an adaptive video resolution limit and a resume position. It attempts recovery after 25 seconds without progress at startup or 22 seconds during playback. Output in 4K, HDR, Dolby Vision or surround sound depends on the formats supported by the source and the TV. [LG media options][media-option] · [LG resume guide][resume]

| Area | Observed on hardware |
| --- | --- |
| Device | LG OLED48C2PCA (C2) in Developer Mode. The interface renders at 1920 × 1080. The TV decodes video on a separate native playback surface. Device testing to date covers this model. |
| Playback and resume | Blender’s *Charge* played at 3840 × 1608. Playback resumed around 32 seconds and continued after a switch to 1720 × 720. Automatic selection played *Sherlock Jr.* at 1920 × 1080. On adaptive HLS, the **管线输出** (pipeline output) reading can include scaling. |

### Local development

Run the offline tests and start the desktop preview from the repository root using Node.js. Open `http://127.0.0.1:8787` and use the arrow keys, Enter and Esc. Use the TV to check native decoding and HDR output.

```sh
node --test tests/*.test.cjs
node tools/preview.js
```

Run `node tools/package.js` to build the IPK in `dist/` and print its SHA-256 checksum. To refresh the bundled fallback charts, run `node tools/update-snapshot.js YYYY-MM-DD` with a date published by the data source.

Android builds use JDK 17, Node.js and Android SDK 35 with Build Tools 35.0.0. Set `ANDROID_HOME`, enter `android/`, run `npm ci` and `./gradlew assembleDebug` to generate an installable debug APK. Add `-PtvProfile=tcl-65a400-pro` to Gradle commands for the TCL build. With a test device connected, run `./gradlew -PtvProfile=tcl-65a400-pro connectedDebugAndroidTest` to check remote controls, stream selection and 4K playback.

### Maintenance and releases

Update both language sections when features, installation steps or sources change. Record device models and observed results under “webOS adaptation and device testing.” Each release has its own bilingual notes on GitHub. [Maintainer guide](AGENTS.md) · [Release history][releases]

Set the app, service and Samsung manifests to the same version, install the Samsung build dependencies, then run `./gradlew assembleRelease` and `bash sign-release.sh` in `android/` for the projector. For TCL, run `./gradlew -PtvProfile=tcl-65a400-pro assembleRelease` and `bash sign-release.sh tcl-65a400-pro`. At the repository root, run `node tools/release.js prepare` to refresh all four downloads. Merging a version change with bilingual notes in `releases/vX.Y.Z.md` into `main` creates the tag, publishes the packages and verifies all four downloads. [Release workflow][workflow]

You can also sync the release commit to `main` with an authorized GitHub client, then select **Run workflow** on `main` and enter `vX.Y.Z` and bilingual release notes. Actions creates the annotated tag and follows the same publication checks. Leave the version blank for a read-only check. [Publish from GitHub][workflow]

## Credits

| 中文用途 | How the source is used | 来源 / Source |
| --- | --- | --- |
| 极米版的网络传输与旧版 WebView 兼容。 | The projector APK uses OkHttp for catalog requests and core-js for older WebViews. | [OkHttp](https://square.github.io/okhttp/) · [core-js](https://github.com/zloirock/core-js) |
| Android 版为功能设计提供参考。本项目为 webOS 实现电视界面、目录服务及播放控制。 | The Android project informed the feature design. This repository implements the webOS interface, catalog service and playback controls. | [Android 源码 / Upstream at `41b6481`][upstream] |
| 豆瓣筛选项来自发布者配置中的 `csp_Douban`。片单使用豆瓣条目与带日期的榜单归档，包内附有备用快照。 | Filter names and values come from the publisher’s `csp_Douban` configuration. Douban supplies title metadata. The rankings archive supplies dated lists, also bundled as a fallback. | [发布者配置 / Publisher configuration][publisher] · [豆瓣电影 / Douban Film][douban-film] · [豆瓣剧集 / Douban TV][douban-tv] · [artmono/cinephile-douban][charts] |
| 点播与直播的接口在仓库配置中列明。iKun 的目录地址取自 LunaTV-config。 | The checked-in configuration lists on-demand providers and live channel lists. The iKun catalog endpoint comes from LunaTV-config. | [service/sources.json][sources] · [hafrey1/LunaTV-config at `d5e484a`][luna] |
| 经典电影、普雷林格纪录影像与 Blender 开放电影。 | Internet Archive supplies early feature films and the Prelinger collection. Blender Studio publishes its open films on its PeerTube channel. | [Feature Films][archive-films] · [Prelinger Archives][prelinger] · [Blender Open Movies][blender] |
| 缺少横图时，用 Wikidata 核对豆瓣与 IMDb 编号，从 MetaHub 获取剧照。 | Wikidata maps Douban titles to IMDb IDs for MetaHub backdrop lookups. | [Wikidata P4529][wikidata] · [MetaHub《可能的爱》][metahub-love] · [MetaHub《峡湾》][metahub-fjord] |
| 内置的宣传图取自 FIRST 影展、爱奇艺影片专辑和长信传媒发行公告。 | Bundled promotional artwork comes from FIRST, the films’ iQIYI pages and GHY Culture & Media. | [FIRST《DB》][first] · [爱奇艺《公主之梦》][iq-princess] · [爱奇艺《天女之梦》][iq-dream] · [GHY Culture & Media][ghy] |
| 三张经典电影竖版海报来自维基共享资源。 | Wikimedia Commons hosts the original poster scans for these three films. | [The Phantom of the Opera][phantom] · [20,000 Leagues Under the Sea][leagues] · [Sherlock Jr.][sherlock] |
| LG 启动器图标、启动画面、首页标志和浏览器图标使用同一份 Rockstar Games R★ 图稿。 | The launcher icons, splash screen, app header and browser tab icon use the same Rockstar Games R★ artwork. | [Rockstar Games favicon][rockstar] |

## License · 许可证

本项目的代码采用 GNU Affero General Public License v3。影片、节目资料、海报及商标的权利归各自权利人。

The project code is licensed under the GNU Affero General Public License v3. Films, metadata, artwork and trademarks are subject to their respective rights holders’ terms. [LICENSE](LICENSE)

[apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.10.0/garage-vault-tv_0.10.0_z7x.apk
[z7x]: https://github.com/pengchujin/aerial-tv/issues/107
[android-tv]: https://developer.android.com/training/tv/get-started/create
[tcl-apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.10.0/garage-vault-tv_0.10.0_tcl-65a400-pro.apk
[tcl-spec]: https://www.tcl-shop.com.tw/item/226/65%E5%90%8B%20A400%20Pro%20QD-Mini%20LED%20%E8%97%9D%E8%A1%93%E6%99%BA%E8%83%BD%E9%80%A3%E7%B6%B2%E6%B6%B2%E6%99%B6%E9%A1%AF%E7%A4%BA%E5%99%A8/?W=Search
[adb]: https://developer.android.com/tools/adb#move
[ipk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.10.0/garage-vault-tv_0.10.0_all.ipk
[releases]: https://github.com/Johnhe1997/garage-vault-tv/releases
[workflow]: https://github.com/Johnhe1997/garage-vault-tv/actions/workflows/release.yml
[app]: app/
[service]: service/
[sources]: service/sources.json
[devmode]: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
[protocols]: https://webostv.developer.lge.com/develop/specifications/streaming-protocol-drm
[media-option]: https://webostv.developer.lge.com/develop/guides/mediaoption-parameter
[resume]: https://webostv.developer.lge.com/develop/guides/resuming-media-with-mediaoption
[upstream]: https://github.com/z234009184/DanboTV/tree/41b6481d203623e75a56c181aa43128ffca89801
[publisher]: https://danboxingqiu.cn/config.json
[douban-film]: https://movie.douban.com/explore
[douban-tv]: https://movie.douban.com/tv/
[charts]: https://github.com/artmono/cinephile-douban
[luna]: https://github.com/hafrey1/LunaTV-config/blob/d5e484a40869d035dfb43b5c852da0240d8694c4/jingjian.json
[archive-films]: https://archive.org/details/feature_films
[prelinger]: https://archive.org/details/prelinger
[blender]: https://video.blender.org/c/blender_open_movies/videos
[wikidata]: https://www.wikidata.org/wiki/Property:P4529
[metahub-love]: https://images.metahub.space/background/medium/tt37803364/img
[metahub-fjord]: https://images.metahub.space/background/medium/tt35410859/img
[first]: https://www.firstfilm.org.cn/movies/film-library/db/
[iq-princess]: https://www.iq.com/album/灵魂摆渡-公主之梦-2026-hg4cee2dm0?lang=zh_cn
[iq-dream]: https://www.iq.com/album/灵魂摆渡-天女之梦-2026-lexbhlabt8?lang=zh_cn
[phantom]: https://commons.wikimedia.org/wiki/File:The_Phantom_of_the_Opera_%281925_film%29.jpg
[leagues]: https://commons.wikimedia.org/wiki/File:Poster_-_20%2C000_Leagues_under_the_Sea_%281916%29.jpg
[sherlock]: https://commons.wikimedia.org/wiki/File:Sherlock_jr_poster.jpg
[ghy]: https://ghyculturemedia.com/%e3%80%8a%e7%81%b5%e9%ad%82%e6%91%86%e6%b8%a1%e3%80%8b%e6%b5%ae%e7%94%9f%e6%a2%a6%e7%b3%bb%e5%88%97%e7%ac%ac%e4%b8%89%e9%83%a8%e4%bb%8a%e6%97%a5%e4%b8%8a%e7%ba%bf-%e9%95%bf%e4%bf%a1/?lang=cn
[rockstar]: https://media-rockstargames-com.akamaized.net/favicons/rockstar/favicon-180x180.png

[wgt]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.10.0/garage-vault-tv_0.10.0_samsung-q60r_unsigned.wgt
[samsung-model]: https://developer.samsung.com/smarttv/develop/specifications/tv-model-groups.html
[samsung-media]: https://developer.samsung.com/smarttv/develop/specifications/media-specifications/2019-tv-video-specifications.html
[samsung-device]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html
[samsung-cert]: https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode/creating-certificates.html
[samsung-cli]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html
