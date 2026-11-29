# 车房宝库 TV 版 · Garage Vault TV

车房宝库让你用电视遥控器找片、看直播，也能接着上次的进度看完一部电影。Android TV 和 Google TV 可安装通用 APK。另有 LG webOS、三星 Q60R、海信 Vidda R55、TCL 65A400 Pro 和极米 Z7X 专用安装包。

Garage Vault TV is a Simplified Chinese app for browsing films, series and live channels with a TV remote. The universal APK runs on Android TV and Google TV. Model-specific builds are also available. Favorites and watch progress are saved on the device.

[简体中文](#简体中文) · [English](#english) · [参与贡献 / Contributing](CONTRIBUTING.md) · [版本记录 / Releases][releases]

## 选择安装包 · Downloads

| 设备 / Device | 下载 / Package | 验证记录 / Test coverage |
| --- | --- | --- |
| Android TV / Google TV · Android 9+ | [安卓电视通用 APK / Universal APK][android-apk] | **模拟器 / Emulator** · Android 9 / Android TV 14 · 验证 MP4、自适应 HLS 和遥控器跳转，4K 输出实际解码 3840 × 2160。Verified MP4, adaptive HLS up to 2160p and remote seeking. |
| LG webOS · OLED48C2PCA (C2) | [LG IPK][ipk] | **真机 / Hardware** · Blender《Charge》以 3840 × 1608 播放，续播后切换到 1720 × 720。Playback resumed and continued across the quality switch. |
| Samsung Q60R 55″ · QA55Q60RAJXXZ (Tizen 5.0) | [Samsung WGT][wgt] | **真机 / Hardware** · AVPlay 实播 720p HLS、720p MP4、3840 × 2160 H.264 MP4，验证续播、暂停和快进。Resume, pause and seek worked on all three clips. |
| 海信 / Hisense Vidda R55 · 55V1KD-R（国行 Android） | [海信 R55 APK / Hisense APK][hisense-apk] | **模拟器 / Emulator** · 1080p 桌面解码 3840 × 2160 HLS，验证遥控器跳转、720p 回退和覆盖升级。Verified 4K decoding, remote seeks, 720p fallback and in-place upgrade. [测试记录 / Results](releases/v0.12.0.md) |
| TCL 65A400 Pro · Google TV | [TCL APK][tcl-apk] | **模拟器 / Emulator** · Android TV 14，屏幕取样核对 MP4 和 3840 × 2160 HLS 的快进、快退画面。Screen captures verified the picture after seeking. Physical TV, HDR and Dolby Vision await testing. |
| 极米 / XGIMI Z7X · GMUI | [Z7X APK][apk] | **模拟器 / Emulator** · Android 9 / WebView 66，HLS 和 MP4 均可续播、暂停。GMUI installation, the physical remote and A/V output await hardware testing. |

<details>
<summary>安装包校验值 / SHA-256 checksums</summary>

v0.12.0 Android TV APK · SHA-256 `9e1e9263f2e113e348b8d6256c484f9cd7daceb86be28813014284da68bc2c42`

v0.12.0 Hisense 55V1KD-R APK · SHA-256 `b20397f9a79cfbab6f2908156f25fc5168507d63c81cf7ea0c68a10387593213`

v0.12.0 TCL 65A400 Pro APK · SHA-256 `826571bd1da3c787174ddf3d724008fee81f964f9860e8b855551ca35cd8a071`

v0.12.0 Z7X APK · SHA-256 `337d63c9ab2f7d1dd06954a2ba3206f0bc897f0881562ce318ddf8c67d65bfbb`

v0.12.0 IPK · SHA-256 `a5b417f8b57de8434bf561181ba4f0be5156c4b5576766cb977e8edafcc50e25`

v0.12.0 Samsung Q60R WGT (unsigned) · SHA-256 `23d4a06e60000a4881a223d31ddeed63bfb0def265c2bf87cad7fecb545cfa13`

</details>

## 简体中文

### 找片与播放

- 在「片库」按类别、题材、地区和年份筛选，也可以直接搜索片名。应用配置了 15 个点播目录和两份直播频道表，包括 Blender 开放电影和 Internet Archive 馆藏。实时目录和播放需要联网，部分渠道仅支持按分类浏览。[片源清单][sources]
- 在首页打开「继续观看」即可续播。同一集有多条线路时，应用优先选择设备可解码的高清线路，也可以在「片源」里手动换线并保留进度。安卓电视通用版按电视或盒子的当前输出分辨率选择线路。遇到多档 HLS 时，Media3 按输出模式、解码能力和带宽选档。TCL 版将完整 HLS 主清单交给 Media3，根据实际解码能力和带宽选档，最高 2160p。极米版优先匹配 1080p。
- 三星 Q60R 的「自适应优先」会先尝试有多档码率的兼容 HLS，让 AVPlay 从低码率起播。只有固定线路可用时，默认优先选 1080p 及以下。遇到持续停顿，有更低码率的同版片源时会保留进度换线。详情页仍可手选 4K，直播时可用遥控器的频道加减键换台。如果频道迟迟没有起播，应用会尝试同一频道的备用地址。[Q60R 真机记录](releases/v0.10.2.md)
- 播放时按确定键暂停或继续，按左右键快退或快进 10 秒，长按可加到 30 或 60 秒。按返回键先收起控制栏，再退出播放。长剧每 48 集分一组，可选音轨和字幕取决于片源。下一集开始前有 8 秒可取消的倒计时。

海信 Vidda R55（55V1KD-R）是 4K 电视。同型号一台国行 Android 11 设备向应用报告的显示模式为 1920 × 1080。海信专用版在选片和播放时按 4K 面板处理，把完整的 HLS 主清单交给 Media3，按解码器和带宽选择视频轨道。播放器的媒体缓冲目标设为 32 MiB，为片库和系统解码器留出内存。[海信产品页][hisense-r55] · [同型号设备诊断][hisense-report]

TCL 65A400 Pro 的遥控器可用方向环、确定和返回操作。播放时，左右键合并连续跳转，到可解码的邻近关键帧恢复画面。播放点播影片时，如果一条线路只有音轨，应用会尝试下一条可用线路。详情页的横图随片名滚动，竖版海报保留原比例，文字和按钮留出电视安全边距。[TCL A400 Pro 操作手册，第 6 页][tcl-manual] · [Google TV 播放指南][tv-playback] · [电视布局指南][tv-layout]

### 安装到电视

**LG webOS**　将电脑和电视接入同一网络。在电视的 Developer Mode 应用启用开发者模式，重启后打开 **Key Server**，再用 LG webOS CLI 配对。下载 IPK，在下载目录运行下列命令，把 `myTV` 换成配对时设置的电视名。安装后从 LG 主页打开「车房宝库」。开发者会话到期前可在电视上选择 **EXTEND** 续期。[LG 配对与续期指南][devmode]

```sh
ares-install -d myTV ./garage-vault-tv_0.12.0_all.ipk
```

**三星 Q60R**　将电脑和电视接入同一局域网。在电视 **Apps** 页输入 **12345**，开启 **Developer Mode**，填写电脑的局域网 IPv4 地址并重启。用 Tizen 开发工具连接电视，通过 Samsung Certificate Extension 创建 TV 作者证书和 Public 分发证书，并将电视的 DUID 加入分发证书。在 Device Manager 选择 **Permit to install applications**。[连接电视][samsung-device] · [创建证书][samsung-cert]

下载表中未签名的 WGT。在下载目录执行以下命令，将 `MySamsungTV` 换成证书配置名，将 `TV_NAME` 换成 `sdb devices` 列出的电视名。[三星 CLI 指南][samsung-cli]

```sh
unzip garage-vault-tv_0.12.0_samsung-q60r_unsigned.wgt -d q60r-widget
mkdir -p q60r-signed
tizen package -t wgt -s MySamsungTV -o q60r-signed -- q60r-widget
tizen install -n "$(basename "$(find q60r-signed -name '*.wgt' -print -quit)")" -t TV_NAME -- q60r-signed
tizen run -p GarageVlt1.GarageVault -t TV_NAME
```

**Android TV、Google TV 和安卓电视盒子**　一般机型选择「安卓电视通用 APK」，国行 Android 版海信 Vidda R55（55V1KD-R）、TCL 65A400 Pro 和极米 Z7X 可选择对应的专用包。四款 APK 均要求 Android 9（API 28）或更高版本，片库使用系统 WebView。将 APK 复制到 U 盘，在设备的文件管理器中打开并确认安装。USB 安装入口取决于固件。电脑已获设备的 ADB 调试授权时，可在下载目录运行对应的一条命令。同一签名覆盖升级会保留收藏和观看进度。[Android 安装指南][adb]

```sh
# Android TV / Google TV
adb install -r ./garage-vault-tv_0.12.0_android-tv.apk

# Hisense Vidda R55 (55V1KD-R)
adb install -r ./garage-vault-tv_0.12.0_hisense-55v1kd-r.apk

# TCL 65A400 Pro
adb install -r ./garage-vault-tv_0.12.0_tcl-65a400-pro.apk

# 极米 Z7X
adb install -r ./garage-vault-tv_0.12.0_z7x.apk
```

通用版已在 Android 9 和 Android TV 14 模拟器播放 MP4 和 HLS，并验证覆盖升级保留收藏。[通用版测试记录](releases/v0.11.0.md)

目前 LG C2 和三星 Q60R 有真机播放记录。TCL 的测试在 Android TV 14 模拟器上核对了跳转后的屏幕像素及三个片名的详情页布局。用户反馈的真机黑屏尚未在该固件上复测，HDR 和杜比视界也待验证。极米的 MP4 和 HLS 测试来自 Android 9 模拟器，GMUI 安装、实体遥控器和影音输出待验证。[LG 测试记录](AUDIT-0.4.0.md) · [TCL 测试记录](releases/v0.10.1.md) · [极米测试记录](releases/v0.9.0.md)

### 参与开发

用 Node.js 24 在仓库根目录运行 `node tools/preview.js`，浏览器打开 `http://127.0.0.1:8787`，即可用方向键、回车和 Esc 体验电视界面。

欢迎提交修复、机型适配、真机测试记录和文档改进。Fork 仓库，在自己的分支修改后向本仓库的 `main` 提交 PR。[贡献指南](CONTRIBUTING.md) · [提交 PR][compare]

## English

### Browse and play

- Browse 15 on-demand catalogs, including Blender Open Movies and Internet Archive collections. Filter by category, genre, region and year, or search by title. Some catalogs only support category browsing. The Live tab has two channel lists. Online catalogs and streams need an internet connection. [Source configuration][sources]
- Select **继续观看** (Continue Watching) on Home to resume. For each episode the app prefers the highest known resolution the device can decode. Choose **片源** (Source) to switch manually and keep your position. The universal APK ranks sources for the active TV or HDMI output resolution and gives Media3 the complete HLS master so it can adapt to the display, decoder and bandwidth. The TCL build passes HLS master playlists to Media3 for adaptive playback up to 2160p, subject to decoder support and bandwidth. The Z7X build targets 1080p. The native player selects the bitrate on adaptive streams with separate audio.
- On the Samsung Q60R, **自适应优先** (Prefer adaptive playback) gives AVPlay a compatible multirate HLS playlist and starts at a low bitrate. For fixed streams the TV prefers renditions up to 1080p. If playback stalls and a lower-bitrate copy of the same edition is available, the app switches while preserving your position. You can select 4K on the title page and use the channel rocker to change live channels. When a channel stalls at startup, the player tries another address for that channel. [Q60R hardware results](releases/v0.10.2.md)
- Press OK to pause or play. Left and right seek in 10-second steps, increasing to 30 or 60 seconds when held. Back closes the controls, then exits playback. The episode picker groups long series in sets of 48. Audio and subtitle choices depend on the stream. You can cancel the eight-second countdown before the next episode.

The Hisense Vidda R55 (55V1KD-R) has a 4K panel. One mainland Chinese unit running Android 11 reported a 1920 × 1080 display mode to apps. The R55 APK ranks streams for the 4K panel and gives Media3 the full HLS master so it can adapt to decoder support and bandwidth. Its media buffer target is 32 MiB to leave memory for the catalog and the system decoder. [Hisense product listing][hisense-r55] · [Device diagnostics][hisense-report]

On the TCL 65A400 Pro, use the directional pad, OK and Back. During playback, repeated left or right presses commit one seek near a decodable keyframe. An on-demand line with only an audio track gives way to the next available line. Each title’s landscape backdrop scrolls with its banner. Portrait artwork keeps its proportions and controls stay inside the TV safe area. [TCL A400 Pro operation manual, p. 6][tcl-manual] · [Google TV playback][tv-playback] · [TV layout][tv-layout]

### Install on your TV

**LG webOS.** Connect the computer and TV to the same network. Enable Developer Mode on the TV, restart, turn on **Key Server** and pair the TV with the LG webOS CLI. Download the IPK and run the command below from the download directory, replacing `myTV` with your paired TV name. Open **Garage Vault** on LG Home. Use **EXTEND** in the TV’s Developer Mode app before the session expires. [LG pairing and session guide][devmode]

```sh
ares-install -d myTV ./garage-vault-tv_0.12.0_all.ipk
```

**Samsung Q60R.** Connect the computer and TV to the same LAN. In **Apps** on the TV, enter **12345**, enable **Developer Mode**, enter the computer’s LAN IPv4 address and restart. Connect with the Tizen development tools. Use Samsung Certificate Extension to create a TV author certificate and a Public distributor certificate for the TV’s DUID. In Device Manager, select **Permit to install applications**. [Connect a TV][samsung-device] · [Create certificates][samsung-cert]

Download the unsigned WGT from the table above. In the download directory, replace `MySamsungTV` with your certificate profile and `TV_NAME` with the target listed by `sdb devices`. [Samsung CLI guide][samsung-cli]

```sh
unzip garage-vault-tv_0.12.0_samsung-q60r_unsigned.wgt -d q60r-widget
mkdir -p q60r-signed
tizen package -t wgt -s MySamsungTV -o q60r-signed -- q60r-widget
tizen install -n "$(basename "$(find q60r-signed -name '*.wgt' -print -quit)")" -t TV_NAME -- q60r-signed
tizen run -p GarageVlt1.GarageVault -t TV_NAME
```

**Android TV, Google TV and Android TV boxes.** Choose the universal APK for general use. The mainland Android edition of the Hisense Vidda R55 (55V1KD-R), the TCL 65A400 Pro and the XGIMI Z7X have model-specific packages. All four APKs require Android 9 (API 28) or later and use the system WebView for the catalog. Copy the APK to a USB drive and open it in the device’s file manager to install. The USB installation menu varies by firmware. If the device has authorized your computer for ADB, run its command below from the download directory. An upgrade signed with the same key preserves favorites and watch progress. [Android installation guide][adb]

```sh
# Android TV / Google TV
adb install -r ./garage-vault-tv_0.12.0_android-tv.apk

# Hisense Vidda R55 (55V1KD-R)
adb install -r ./garage-vault-tv_0.12.0_hisense-55v1kd-r.apk

# TCL 65A400 Pro
adb install -r ./garage-vault-tv_0.12.0_tcl-65a400-pro.apk

# XGIMI Z7X
adb install -r ./garage-vault-tv_0.12.0_z7x.apk
```

The universal APK played MP4 and HLS on Android 9 and Android TV 14 emulators. An in-place upgrade retained a saved favorite. [Universal APK test notes](releases/v0.11.0.md)

The LG C2 and Samsung Q60R results in the download table come from physical TVs. Android TV 14 emulator tests sampled the actual picture after seeks and checked the detail layout for three titles. The reported black screen still needs verification on the affected TCL firmware, as do HDR and Dolby Vision output. The Z7X MP4 and HLS results come from an Android 9 emulator. GMUI installation, the physical remote and audiovisual output still need testing on a projector. [LG test notes](AUDIT-0.4.0.md) · [TCL test notes](releases/v0.10.1.md) · [Z7X test notes](releases/v0.9.0.md)

### Contribute

To try the interface on a computer, run `node tools/preview.js` from the repository root with Node.js 24. Open `http://127.0.0.1:8787` and navigate with the arrow keys, Enter and Esc.

Fixes, device ports, hardware test reports and documentation improvements are welcome. Fork the repository, make the change on a branch in your fork and open a pull request against `main`. [Contributor guide](CONTRIBUTING.md) · [Open a pull request][compare]

## Credits

| 中文用途 | How the source is used | 来源 / Source |
| --- | --- | --- |
| 安卓电视通用版、海信和 TCL 版使用 AndroidX Media3 ExoPlayer、HLS 和 SurfaceView。 | The universal, Hisense and TCL APKs use Media3, include its license and render video on a native surface. | [AndroidX Media3][media3] · [SurfaceView][tv-surface] |
| Android 版的目录请求与旧版 WebView 兼容。 | The Android builds use OkHttp for catalog requests and core-js for older WebViews. | [OkHttp](https://square.github.io/okhttp/) · [core-js](https://github.com/zloirock/core-js) |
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

[android-apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.12.0/garage-vault-tv_0.12.0_android-tv.apk
[apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.12.0/garage-vault-tv_0.12.0_z7x.apk
[hisense-apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.12.0/garage-vault-tv_0.12.0_hisense-55v1kd-r.apk
[hisense-r55]: https://mall.hisense.com/items/5919
[hisense-report]: https://github.com/pengchujin/aerial-tv/issues/670
[tcl-apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.12.0/garage-vault-tv_0.12.0_tcl-65a400-pro.apk
[adb]: https://developer.android.com/tools/adb#move
[ipk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.12.0/garage-vault-tv_0.12.0_all.ipk
[releases]: https://github.com/Johnhe1997/garage-vault-tv/releases
[sources]: service/sources.json
[devmode]: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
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
[wgt]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.12.0/garage-vault-tv_0.12.0_samsung-q60r_unsigned.wgt
[samsung-device]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html
[samsung-cert]: https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode/creating-certificates.html
[samsung-cli]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html
[compare]: https://github.com/Johnhe1997/garage-vault-tv/compare?expand=1

[tcl-manual]: https://drive.google.com/file/d/1HVq-_I-F8MVxRbcFMrVQ-9CbAHkGJSKh/view
[tv-playback]: https://developer.android.com/media/implement/surfaces/android-tv
[tv-layout]: https://developer.android.com/training/tv/playback/compose/layouts#overscan
[tv-surface]: https://developer.android.com/media/media3/ui/surface
[media3]: https://developer.android.com/jetpack/androidx/releases/media3#1.9.4
