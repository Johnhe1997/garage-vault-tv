# Garage Vault TV · 车房宝库 TV 版

在 LG webOS 或三星 Q60R 电视上打开 **车房宝库**，用遥控器浏览电影、剧集、综艺和直播，选好节目后直接播放。

Open **Garage Vault** on your LG webOS or Samsung Q60R TV to browse films, series, variety shows and live TV with the remote. Playback uses the native webOS player or Samsung AVPlay. The on-screen interface is in Simplified Chinese.

[简体中文](#简体中文) · [English](#english) · [LG IPK][ipk] · [Samsung Q60R WGT][wgt] · [版本记录 / Releases][releases] · [来源 / Credits](#credits)

v0.8.0 IPK · SHA-256 `099617fdc45070119b2ff61a123a770f53d55d7f8f95668f45408f3262f39a12`

v0.8.0 Samsung Q60R WGT (unsigned) · SHA-256 `48f2b6f37542a2cfe80431ce10884a333e20690b91a162c7c91eaca5ec9e713e`

## 简体中文

### 安装到 LG 电视

1. 在电视和电脑上完成开发者模式配对。两台设备接入同一网络，在电视的 **Developer Mode** 中启用开发者模式，重启后打开 **Key Server**。电脑使用 LG webOS CLI。下文以 `myTV` 为已配对的电视名。[LG 官方配对指南][devmode]
2. 下载本页的安装包，在下载目录打开终端。如果已克隆仓库，先进入 `dist/`。[下载 IPK][ipk]
3. 将 `myTV` 换成自己的电视名，执行安装命令。

```sh
ares-install -d myTV ./garage-vault-tv_0.8.0_all.ipk
```

安装完成后，在 LG 主页找到黄色 **R★** 图标，打开 **车房宝库**。覆盖安装会沿用电视上已有的观看历史、收藏和筛选条件。

侧载应用依赖有效的开发者会话。可在电视的 Developer Mode 中查看剩余时间，并在到期前点 **EXTEND** 续期。[LG 会话说明][devmode]

### 安装到三星 Q60R（55 英寸）

适配型号为 **QA55Q60RAJXXZ**，属于 2019 年 Q60R 系列。应用自带片库与榜单快照，在电视上直接访问片源。界面按 Chromium 63 构建，HLS 和 MP4 交给三星 AVPlay。自动选线识别片源明确标注的 AV1、杜比视界和超规格帧率。三星遥控器支持方向键、确定、返回和播放/暂停。[机型与 Tizen 版本][samsung-model] · [三星视频规格][samsung-media]

1. 将电视和电脑接入同一局域网。在电视 **Apps** 页输入 **12345**，打开 **Developer Mode**，填入电脑的局域网 IPv4 地址并重启电视。
2. 使用带 Samsung Certificate Extension 的 Tizen 开发工具连接电视。用自己的 Samsung 账号创建 TV 作者证书和 Public 分发证书，将此电视的 DUID 加入分发证书。在设备管理器为该电视执行 **Permit to install applications**。[真机连接][samsung-device] · [三星证书][samsung-cert]
3. 下载三星版未签名 WGT，解压后用自己的证书重新打包。下面以证书配置名 `MySamsungTV` 为例。在 `sdb devices` 中查到电视的目标名称，替换 `TV_NAME`。[下载三星 WGT][wgt]

```sh
unzip garage-vault-tv_0.8.0_samsung-q60r_unsigned.wgt -d q60r-widget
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

界面使用 HTML、CSS 和 JavaScript，按遥控器方向键设计焦点顺序。随包安装的 JavaScript 服务通过 Luna 接收片库和搜索请求，归并同一作品的候选线路。界面将选中的 HLS 或 MP4 线路交给电视原生播放器。Android 版的网盘登录、动态插件和专用网页解析器依赖 Android 运行时。[界面源码][app] · [目录服务][service] · [LG 播放协议][protocols]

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

### 维护与发布

维护者在同一次变更中更新中英文的功能说明、安装步骤和来源。电视上验证过的型号和结果记在「webOS 适配与实测」，每个版本的变更说明收录在 GitHub Releases。[维护约定](AGENTS.md) · [版本记录][releases]

正式发版时，将应用和服务的版本号改为相同的新版本，运行 `node tools/release.js prepare` 生成 IPK，并同步本页的校验值、下载链接和两处安装命令。提交源码、文档和安装包后，运行 `node tools/release.js publish <发布说明文件>` 将 `main` 和附注标签一同推送。GitHub Actions 会核对带标签的源码、发布对应 IPK，并下载附件校验。维护者确认任务成功后，用同一安装包升级电视。[发布工作流][workflow]

也可通过已授权的 GitHub 客户端把发布提交同步到 `main`，在 Actions 的 **Run workflow** 选择 `main`，填入 `vX.Y.Z` 和双语发布说明。工作流会建立附注标签并完成同样的发布校验。留空版本号会执行只读检查。[从 GitHub 发版][workflow]

## English

### Install on an LG TV

1. Connect the TV and computer to the same network. Enable **Developer Mode** on the TV, restart it, then enable **Key Server** and pair the TV with the LG webOS CLI. The commands below use `myTV` as the device name. [LG pairing guide][devmode]
2. Download the package linked above and open a terminal in the download directory. From a local checkout, use the `dist/` directory. [Download the IPK][ipk]
3. Replace `myTV` with your paired device name and run the install command.

```sh
ares-install -d myTV ./garage-vault-tv_0.8.0_all.ipk
```

After installation, select the yellow **R★** icon labeled **Garage Vault** on LG Home. An in-place upgrade preserves watch history, favorites and saved filters on the TV.

Sideloaded apps rely on an active Developer Mode session. Check the time remaining on the TV and select **EXTEND** before it expires. [LG session guide][devmode]

### Install on a 55-inch Samsung Q60R

The target is the 2019 **QA55Q60RAJXXZ**. The widget includes the catalog and fallback charts and queries providers directly from the TV. The UI targets Chromium 63. Samsung AVPlay handles HLS and MP4. Source selection checks advertised AV1, Dolby Vision and frame rates against the Q60R profile. The directional pad, OK, Return and Play/Pause work with the shared TV controls. [Model group and Tizen version][samsung-model] · [Samsung video specifications][samsung-media]

1. Connect the TV and computer to the same LAN. In **Apps** on the TV, enter **12345**, enable **Developer Mode**, enter the computer’s LAN IPv4 address and restart the TV.
2. Connect with the Tizen developer tools and Samsung Certificate Extension. Create a TV author certificate and Public distributor certificate with your Samsung account, add the TV’s DUID and select **Permit to install applications** in Device Manager. [TV connection][samsung-device] · [Samsung certificates][samsung-cert]
3. Download and unpack the unsigned Samsung WGT, then sign it with your TV certificate profile. Replace `MySamsungTV` with the profile name and `TV_NAME` with the target name shown by `sdb devices`. [Download Samsung WGT][wgt]

```sh
unzip garage-vault-tv_0.8.0_samsung-q60r_unsigned.wgt -d q60r-widget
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

The HTML, CSS and JavaScript interface is designed for directional navigation. A bundled JavaScript service receives catalog and search requests over Luna and matches streams for the same title across providers. The interface passes the selected HLS or MP4 stream to the TV’s native player. The Android edition’s cloud-drive sign-in, dynamic plugins and custom web parsers require its Android runtime. [App source][app] · [Catalog service][service] · [LG streaming protocols][protocols]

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

### Maintenance and releases

Update both language sections when features, installation steps or sources change. Record device models and observed results under “webOS adaptation and device testing.” Each release has its own bilingual notes on GitHub. [Maintainer guide](AGENTS.md) · [Release history][releases]

For a release, set the app and service manifests to the same new version. Run `node tools/release.js prepare` to build the IPK and refresh the checksum, download link and both install commands. Commit the source, docs and package, then run `node tools/release.js publish <notes-file>` to push `main` and its annotated tag together. GitHub Actions checks the tagged source, publishes the IPK and downloads the attachment for verification. Once the workflow passes, install that same package on the TV. [Release workflow][workflow]

You can also sync the release commit to `main` with an authorized GitHub client, then select **Run workflow** on `main` and enter `vX.Y.Z` and bilingual release notes. Actions creates the annotated tag and follows the same publication checks. Leave the version blank for a read-only check. [Publish from GitHub][workflow]

## Credits

| 中文用途 | How the source is used | 来源 / Source |
| --- | --- | --- |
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

[ipk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.8.0/garage-vault-tv_0.8.0_all.ipk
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

[wgt]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.8.0/garage-vault-tv_0.8.0_samsung-q60r_unsigned.wgt
[samsung-model]: https://developer.samsung.com/smarttv/develop/specifications/tv-model-groups.html
[samsung-media]: https://developer.samsung.com/smarttv/develop/specifications/media-specifications/2019-tv-video-specifications.html
[samsung-device]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html
[samsung-cert]: https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode/creating-certificates.html
[samsung-cli]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html
