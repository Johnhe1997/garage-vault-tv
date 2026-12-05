<div align="center">

<img src="docs/images/hero-banner.jpg" alt="车房宝库 TV 版 · Garage Vault TV" width="100%" />

<h1>车房宝库 TV 版 · Garage Vault TV</h1>

<p>
  <strong>用电视遥控器找片、看直播、跨源续播 —— 为大屏电视打造的轻量级影视与直播播放器</strong><br />
  <sub>A Simplified Chinese TV-remote player for films, series and live channels on LG webOS, Samsung Tizen, Android TV / Google TV &amp; XGIMI.</sub>
</p>

<p>
  <a href="https://github.com/Johnhe1997/garage-vault-tv/releases/latest">
    <img src="https://img.shields.io/github/v/release/Johnhe1997/garage-vault-tv?style=flat-square&amp;color=ffb100&amp;labelColor=161b22&amp;label=Release" alt="Latest Release" />
  </a>
  <a href="#选择安装包--downloads">
    <img src="https://img.shields.io/badge/Platforms-webOS%20%7C%20Tizen%20%7C%20Android%20TV%20%7C%20XGIMI-1f6feb?style=flat-square&amp;labelColor=161b22" alt="Supported Platforms" />
  </a>
  <a href="service/sources.json">
    <img src="https://img.shields.io/badge/Catalogs-17%20VOD%20%2B%202%20Live-2ea043?style=flat-square&amp;labelColor=161b22" alt="17 VOD + 2 Live Catalogs" />
  </a>
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-AGPL--3.0-8957e5?style=flat-square&amp;labelColor=161b22" alt="License AGPL-3.0" />
  </a>
</p>

<p>
  <a href="#界面预览--interface-preview">界面预览</a> ·
  <a href="#选择安装包--downloads">下载安装包</a> ·
  <a href="#简体中文">简体中文</a> ·
  <a href="#english">English</a> ·
  <a href="#参与开发">本地预览</a> ·
  <a href="CONTRIBUTING.md">参与贡献 / Contributing</a> ·
  <a href="https://github.com/Johnhe1997/garage-vault-tv/releases">版本记录 / Releases</a>
</p>

</div>

---

车房宝库让你用电视遥控器找片、看直播，也能接着上次的进度看完一部电影。Android TV 和 Google TV 使用同一个通用 APK，内置海信 Vidda R55 和 TCL 65A400 Pro 的播放配置；LG webOS、三星 Q60R 和极米 Z7X 使用各自的安装包。收藏与观看进度仅保存在本机。「观看历史」保留各集与独立版本的进度，首页「继续观看」显示每个版本的最近进度。

Garage Vault TV is a Simplified Chinese app for browsing films, series and live channels with a TV remote. One APK runs on Android TV and Google TV, with built-in profiles for the Hisense Vidda R55 and TCL 65A400 Pro. LG webOS, Samsung Q60R and XGIMI Z7X have separate packages. Favorites and watch progress are saved on the device. Viewing History keeps individual episodes and distinct versions. Continue Watching shows the latest progress for each version.

---

## 界面预览 · Interface Preview

> 以下截图均来自仓库内 `node tools/preview.js` 的真实 1080p 电视界面运行画面（播控画面为 Blender Studio 4K 开放电影实播）。
> *Captured directly from the live 1080p TV UI via `node tools/preview.js` (playback shows a real 4K Blender Studio open movie).*

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/screen-detail.jpg" alt="影片详情与多源切换" width="100%" /><br />
      <sub><strong>影片详情与智能选源</strong> · Title Details &amp; Source Switching</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/screen-filter.jpg" alt="17 个片源聚合与侧滑筛选" width="100%" /><br />
      <sub><strong>17 源片库与多维筛选</strong> · 17 Catalogs &amp; Facet Filter Drawer</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/images/screen-player.jpg" alt="大屏 4K 原生播放与遥控器控制栏" width="100%" /><br />
      <sub><strong>4K 原生播放与大屏控制栏</strong> · 4K Playback &amp; Remote OSD</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/images/screen-live.jpg" alt="电视直播频道分组" width="100%" /><br />
      <sub><strong>电视直播多分组频道</strong> · Live TV Channel Groups</sub>
    </td>
  </tr>
</table>

---

## 核心亮点 · Highlights

| 特性 / Feature | 说明 / Overview |
| --- | --- |
| **遥控器优先的大屏交互**<br />*TV-Remote First UI* | 1920×1080 电视安全边距布局，方向键丝滑焦点切换；播放时长按左右键自动阶梯快进（10s → 30s → 60s），下一集支持 8 秒可取消倒计时，长剧每 48 集分组选集。 |
| **四大电视生态原生适配**<br />*Multi-Platform Native Playback* | 一套前端与目录服务驱动 **LG webOS**（原生播放）、**Samsung Tizen 5.0**（AVPlay 自适应）、**Android TV / Google TV**（Media3 ExoPlayer + SurfaceView）及 **XGIMI Z7X**。 |
| **17 个点播目录 + 2 份直播表**<br />*17 VOD Catalogs + Live TV* | 聚合主流点播源、西瓜、华语经典电影（12 部）、美国国会图书馆放映厅（8 部）、Internet Archive 电影/纪录影像及 Blender 开放电影，支持多维筛选与全库搜索。 |
| **智能选线与跨源续播**<br />*Smart Ranking &amp; Cross-Source Resume* | 按机型和面板能力优先匹配最高可解码画质（最高 2160p 4K 自适应 HLS）；可手动切换线路或跨源匹配同片同集，无缝保留观看进度，数据完全留存本地。 |

---

## 选择安装包 · Downloads

> 状态说明：`真机验证` 表示已在实体电视完成实播与遥控测试；`模拟器验证` 表示已在对应固件/系统模拟器完成自动化与实播验证。

| 设备 / Device | 下载 / Package | 验证状态 / Status | 验证记录 / Test coverage |
| --- | --- | --- | --- |
| **Android TV / Google TV**<br />Android 9+ | [安卓电视通用 APK / Universal APK][android-apk] | 模拟器 / Emulator | Android 9 / Android TV 14 · 验证 MP4、自适应 HLS 和遥控器跳转，4K 输出实际解码 3840 × 2160。Verified MP4, adaptive HLS up to 2160p and remote seeking. |
| **LG webOS**<br />OLED48C2PCA (C2) | [LG IPK][ipk] | **真机 / Hardware** | Blender《Charge》以 3840 × 1608 播放，续播后切换到 1720 × 720。Playback resumed and continued across the quality switch. |
| **Samsung Q60R 55″**<br />QA55Q60RAJXXZ (Tizen 5.0) | [Samsung WGT][wgt] | **真机 / Hardware** | AVPlay 实播 720p HLS、720p MP4、3840 × 2160 H.264 MP4，验证续播、暂停和快进。Resume, pause and seek worked on all three clips. |
| **海信 / Hisense Vidda R55**<br />55V1KD-R（国行 Android） | [安卓电视通用 APK / Universal APK][android-apk] | 模拟器 / Emulator | 模拟 R55 固件标识，从旧专版覆盖升级。1080p 桌面解码 2160p HLS。Tested firmware detection, upgrade, launcher and playback. [结果 / Results](releases/v0.13.0.md) |
| **TCL 65A400 Pro**<br />Google TV | [安卓电视通用 APK / Universal APK][android-apk] | 模拟器 / Emulator | 模拟 TCL 型号，从旧专版覆盖升级。验证桌面磁贴及 MP4、2160p HLS 跳转后的画面。Tested model detection, upgrade, launcher and visible frames after seeks. [结果 / Results](releases/v0.13.0.md) |
| **极米 / XGIMI Z7X**<br />GMUI | [Z7X APK][apk] | 模拟器 / Emulator | Android 9 / WebView 66，HLS 和 MP4 均可续播、暂停。GMUI installation, the physical remote and A/V output await hardware testing. |

<details>
<summary><strong>安装包校验值 / SHA-256 checksums</strong>（点击展开）</summary>

v0.14.0 Android TV APK · SHA-256 `393107bf4f025cb9f1ade70ae8db580212a69e891493e46d3ee6a3d0fcffdf59`

v0.14.0 Z7X APK · SHA-256 `66f9edc7ddcdccd82546ae22e0da118ac977ffa5ca8a208f99d517e0e84d72fa`

v0.14.0 IPK · SHA-256 `881a90111c8f3a19b50f4a3c7c02696fb2f7b7e40e233ad51f19b7a5a106e991`

v0.14.0 Samsung Q60R WGT (unsigned) · SHA-256 `6f8cecbbcdbbde3855ecbb702bcdab50dc26be1c7bd34f3edf03bcd447b1ec4a`

</details>

---

## 简体中文

### 找片与播放

- **多维筛选与全库搜索**：在「片库」按类别、题材、地区和年份筛选，也可以直接搜索片名。片库接入 **17 个点播目录**和**两份直播频道表**。西瓜提供电影、剧集和动漫点播，部分影片带片头广告。「华语经典电影」收录《马路天使》《神女》等 12 部影片，「美国国会图书馆放映厅选片」收录《火车大劫案》等 8 部影片，两个目录均支持中文片名搜索。实时目录和播放需要联网。配置为 HTTP 的片源仅支持浏览和按条目打开，搜索、同片匹配与海报查询不会向这些入口发送片名。直播列表支持 TXT 和 M3U 格式，M3U 中的频道名称和播放地址会完整保留。[片源清单][sources]
- **平滑迁移与跨源续播**：覆盖升级后，iKun 从片库和自动选线中下架。原有收藏和历史仍可打开，其他源有同一作品和对应集数时可以续播。
- **继续观看与智能画质**：在首页打开「继续观看」即可续播。同一集有多条线路时，应用优先选择设备可解码的高清线路，也可以在「片源」里手动换线并保留进度。通用 APK 自动识别海信 Vidda R55 和 TCL 65A400 Pro，为这两款 4K 电视按最高 2160p 选片；其他机型按当前输出分辨率选片。Media3 使用完整 HLS 主清单，按解码能力和带宽选档；极米版优先匹配 1080p。
- **遥控器播控与选集**：长剧每 48 集分一组，可选音轨和字幕取决于片源；下一集开始前有 8 秒可取消的倒计时，应用隐藏时暂停倒计时。

| 遥控器按键 | 播放控制说明 |
| --- | --- |
| `确定 / OK` | 按一次暂停或继续播放，长按不会重复切换 |
| `左 / 右`（短按） | 快退或快进 10 秒 |
| `左 / 右`（长按） | 步进加速至 30 秒或 60 秒 |
| `返回 / Back` | 首次按收起控制栏，再次按退出播放 |
| `频道 + / -` | 直播模式下快速换台（支持部分机型及三星 Q60R） |

#### 机型专项适配说明

- **三星 Q60R（Tizen 5.0）**：「自适应优先」会先尝试有多档码率的兼容 HLS，让 AVPlay 从低码率起播。只有固定线路可用时，默认优先选 1080p 及以下。遇到持续停顿，有更低码率的同版片源时会保留进度换线。详情页仍可手选 4K，直播时可用遥控器的频道加减键换台。如果频道迟迟没有起播，应用会尝试同一频道的备用地址。[Q60R 真机记录](releases/v0.10.2.md)
- **海信 Vidda R55（55V1KD-R）**：4K 电视。同型号一台国行 Android 11 设备向应用报告的显示模式为 1920 × 1080。通用 APK 的 R55 配置在选片和播放时按 4K 面板处理，把完整的 HLS 主清单交给 Media3，按解码器和带宽选择视频轨道。播放器的媒体缓冲目标设为 32 MiB，为片库和系统解码器留出内存。[海信产品页][hisense-r55] · [同型号设备诊断][hisense-report]
- **TCL 65A400 Pro（Google TV）**：遥控器可用方向环、确定和返回操作。播放时，左右键合并连续跳转，到可解码的邻近关键帧恢复画面。播放点播影片时，如果一条线路只有音轨，应用会尝试下一条可用线路。详情页的横图随片名滚动，竖版海报保留原比例，文字和按钮留出电视安全边距。[TCL A400 Pro 操作手册，第 6 页][tcl-manual] · [Google TV 播放指南][tv-playback] · [电视布局指南][tv-layout]

### 安装到电视

#### LG webOS

将电脑和电视接入同一网络。在电视的 Developer Mode 应用启用开发者模式，重启后打开 **Key Server**，再用 LG webOS CLI 配对。下载 IPK，在下载目录运行下列命令，把 `myTV` 换成配对时设置的电视名。安装后从 LG 主页打开「车房宝库」。开发者会话到期前可在电视上选择 **EXTEND** 续期。[LG 配对与续期指南][devmode]

```sh
ares-install -d myTV ./garage-vault-tv_0.14.0_all.ipk
```

#### 三星 Q60R（Tizen 5.0）

将电脑和电视接入同一局域网。在电视 **Apps** 页输入 **12345**，开启 **Developer Mode**，填写电脑的局域网 IPv4 地址并重启。用 Tizen 开发工具连接电视，通过 Samsung Certificate Extension 创建 TV 作者证书和 Public 分发证书，并将电视的 DUID 加入分发证书。在 Device Manager 选择 **Permit to install applications**。[连接电视][samsung-device] · [创建证书][samsung-cert]

下载表中未签名的 WGT。在下载目录执行以下命令，将 `MySamsungTV` 换成证书配置名，将 `TV_NAME` 换成 `sdb devices` 列出的电视名。[三星 CLI 指南][samsung-cli]

```sh
unzip garage-vault-tv_0.14.0_samsung-q60r_unsigned.wgt -d q60r-widget
mkdir -p q60r-signed
tizen package -t wgt -s MySamsungTV -o q60r-signed -- q60r-widget
tizen install -n "$(basename "$(find q60r-signed -name '*.wgt' -print -quit)")" -t TV_NAME -- q60r-signed
tizen run -p GarageVlt1.GarageVault -t TV_NAME
```

#### Android TV、Google TV 和安卓电视盒子

海信 Vidda R55（国行 Android 型号 55V1KD-R）、TCL 65A400 Pro 和其他安卓电视选择「安卓电视通用 APK」。已有海信或 TCL 专版的用户直接覆盖安装。打开「我的 → 播放机型」可查看自动识别结果；若电视隐藏型号，可选对应机型，之后也可恢复「自动识别」。极米 Z7X 仍使用极米专版。

两款 APK 均要求 Android 9（API 28）或更高版本，片库使用系统 WebView。将 APK 复制到 U 盘，在设备的文件管理器中打开并确认安装（USB 安装入口取决于固件）。电脑已获设备的 ADB 调试授权时，可在下载目录运行对应的一条命令。同一签名覆盖升级会保留收藏和观看进度。[Android 安装指南][adb]

```sh
# Android TV / Google TV · Hisense 55V1KD-R · TCL 65A400 Pro
adb install -r ./garage-vault-tv_0.14.0_android-tv.apk

# 极米 Z7X
adb install -r ./garage-vault-tv_0.14.0_z7x.apk
```

> **测试覆盖与已知待验证范围**
> - v0.12.0 海信、TCL 和通用三款正式 APK 分别直接升级后都保留了收藏。两条专版升级路径均在 Android TV 系统桌面显示一个应用磁贴，按确定可启动。机型识别使用模拟器提供的测试身份，厂商桌面和实体电视的影音输出仍待实机验证。[通用版测试记录](releases/v0.13.0.md)
> - 目前 LG C2 和三星 Q60R 有真机播放记录。TCL 的测试在 Android TV 14 模拟器上核对了跳转后的屏幕像素及三个片名的详情页布局；用户反馈的真机黑屏尚未在该固件上复测，HDR 和杜比视界也待验证。极米的 MP4 和 HLS 测试来自 Android 9 模拟器，GMUI 安装、实体遥控器和影音输出待验证。[LG 测试记录](AUDIT-0.4.0.md) · [TCL 测试记录](releases/v0.10.1.md) · [极米测试记录](releases/v0.9.0.md)

### 参与开发

用 Node.js 24 在仓库根目录运行本地预览服务，浏览器打开 `http://127.0.0.1:8787`，即可用方向键、回车和 `Esc` 体验完整电视界面：

```sh
node tools/preview.js
```

**仓库结构速览**

```text
garage-vault-tv/
├── app/        # 电视端 Web 界面、遥控焦点导航与播放控制（LG webOS 入口）
├── service/    # 片库与直播目录服务、片源配置（sources.json）与备用快照
├── android/    # Android TV / Google TV 通用版（Media3）与极米 Z7X 工程
├── samsung/    # 三星 Q60R（Tizen 5.0）AVPlay 与网络适配层
├── tools/      # 本地浏览器预览、IPK 打包与发布校验脚本
└── tests/      # 自动化构建与发布校验测试
```

欢迎提交修复、机型适配、真机测试记录和文档改进。Fork 仓库，在自己的分支修改后向本仓库的 `main` 提交 PR。[贡献指南](CONTRIBUTING.md) · [提交 PR][compare]

---

## English

### Browse and play

- **Multi-facet filtering & search**: Browse **17 on-demand catalogs**. Xigua carries films, series and animation (some titles include a pre-roll ad). Chinese Film Classics includes 12 films such as *Street Angel* and *The Goddess*, and the National Screening Room selection includes eight Library of Congress films such as *The Great Train Robbery*; both selections support Chinese title search. Filter by category, genre, region and year, or search by title. Catalogs configured with an HTTP endpoint support browsing and opening titles by ID. Search, edition matching and poster lookup skip these endpoints when sending a title. The Live tab has two channel lists. Live lists support TXT and M3U formats, preserving full channel names and stream URLs in M3U entries. Online catalogs and streams need an internet connection. [Source configuration][sources]
- **Smooth migration & cross-source resume**: The update removes iKun from the catalog and automatic source selection. Existing favorites and history stay accessible, and playback can resume on another source when the same work and episode are available.
- **Continue watching & adaptive quality**: Select **继续观看** (Continue Watching) on Home to resume. For each episode the app prefers the highest known resolution the device can decode. Choose **片源** (Source) to switch manually and keep your position. The universal APK recognizes the Hisense Vidda R55 and TCL 65A400 Pro and ranks streams up to 2160p on their 4K panels. Other models use the current display or HDMI resolution. Media3 receives the full HLS master and adapts to decoder capabilities and bandwidth. The Z7X build targets 1080p. The native player selects the bitrate on adaptive streams with separate audio.
- **Remote controls & episode picker**: The episode picker groups long series in sets of 48. Audio and subtitle choices depend on the stream. You can cancel the eight-second countdown before the next episode. The countdown pauses while the app is hidden.

| Remote key | Playback action |
| --- | --- |
| `OK` | Pause or resume playback once per press |
| `Left / Right` (tap) | Seek backward or forward by 10 seconds |
| `Left / Right` (hold) | Accelerate seek steps to 30 or 60 seconds |
| `Back` | Dismiss the on-screen controls, then exit playback |
| `Channel + / -` | Switch live TV channels (supported models incl. Samsung Q60R) |

#### Device-specific profiles

- **Samsung Q60R (Tizen 5.0)**: **自适应优先** (Prefer adaptive playback) gives AVPlay a compatible multirate HLS playlist and starts at a low bitrate. For fixed streams the TV prefers renditions up to 1080p. If playback stalls and a lower-bitrate copy of the same edition is available, the app switches while preserving your position. You can select 4K on the title page and use the channel rocker to change live channels. When a channel stalls at startup, the player tries another address for that channel. [Q60R hardware results](releases/v0.10.2.md)
- **Hisense Vidda R55 (55V1KD-R)**: Equipped with a 4K panel; one mainland Chinese unit running Android 11 reported a 1920 × 1080 display mode to apps. The R55 profile in the universal APK ranks streams for the 4K panel and gives Media3 the full HLS master so it can adapt to decoder support and bandwidth. Its media buffer target is 32 MiB to leave memory for the catalog and the system decoder. [Hisense product listing][hisense-r55] · [Device diagnostics][hisense-report]
- **TCL 65A400 Pro (Google TV)**: Use the directional pad, OK and Back. During playback, repeated left or right presses commit one seek near a decodable keyframe. An on-demand line with only an audio track gives way to the next available line. Each title’s landscape backdrop scrolls with its banner. Portrait artwork keeps its proportions and controls stay inside the TV safe area. [TCL A400 Pro operation manual, p. 6][tcl-manual] · [Google TV playback][tv-playback] · [TV layout][tv-layout]

### Install on your TV

#### LG webOS

Connect the computer and TV to the same network. Enable Developer Mode on the TV, restart, turn on **Key Server** and pair the TV with the LG webOS CLI. Download the IPK and run the command below from the download directory, replacing `myTV` with your paired TV name. Open **Garage Vault** on LG Home. Use **EXTEND** in the TV’s Developer Mode app before the session expires. [LG pairing and session guide][devmode]

```sh
ares-install -d myTV ./garage-vault-tv_0.14.0_all.ipk
```

#### Samsung Q60R (Tizen 5.0)

Connect the computer and TV to the same LAN. In **Apps** on the TV, enter **12345**, enable **Developer Mode**, enter the computer’s LAN IPv4 address and restart. Connect with the Tizen development tools. Use Samsung Certificate Extension to create a TV author certificate and a Public distributor certificate for the TV’s DUID. In Device Manager, select **Permit to install applications**. [Connect a TV][samsung-device] · [Create certificates][samsung-cert]

Download the unsigned WGT from the table above. In the download directory, replace `MySamsungTV` with your certificate profile and `TV_NAME` with the target listed by `sdb devices`. [Samsung CLI guide][samsung-cli]

```sh
unzip garage-vault-tv_0.14.0_samsung-q60r_unsigned.wgt -d q60r-widget
mkdir -p q60r-signed
tizen package -t wgt -s MySamsungTV -o q60r-signed -- q60r-widget
tizen install -n "$(basename "$(find q60r-signed -name '*.wgt' -print -quit)")" -t TV_NAME -- q60r-signed
tizen run -p GarageVlt1.GarageVault -t TV_NAME
```

#### Android TV, Google TV and Android TV boxes

Install the universal APK on the mainland Android Hisense Vidda R55 (55V1KD-R), the TCL 65A400 Pro and other Android TVs. Install over the existing Hisense or TCL edition to upgrade. Open **我的 → 播放机型** (My Library → Playback model) to see the detected profile. If the firmware hides its model, select it here. Choose **自动识别** to restore automatic selection. XGIMI Z7X retains its dedicated APK.

Both APKs require Android 9 (API 28) or later and use the system WebView for the catalog. Copy the APK to a USB drive and open it in the device’s file manager to install (the USB installation menu varies by firmware). If the device has authorized your computer for ADB, run its command below from the download directory. An upgrade signed with the same key preserves favorites and watch progress. [Android installation guide][adb]

```sh
# Android TV / Google TV · Hisense 55V1KD-R · TCL 65A400 Pro
adb install -r ./garage-vault-tv_0.14.0_android-tv.apk

# XGIMI Z7X
adb install -r ./garage-vault-tv_0.14.0_z7x.apk
```

> **Test coverage & pending hardware verification**
> - Upgrades from the signed v0.12.0 Hisense, TCL and universal APKs retained a favorite on each emulator. The Android TV launcher showed one tile after each model-specific upgrade and OK opened the app. Device detection used simulated identities. Vendor launchers and physical TV output still need hardware verification. [Universal APK test notes](releases/v0.13.0.md)
> - The LG C2 and Samsung Q60R results in the download table come from physical TVs. Android TV 14 emulator tests sampled the actual picture after seeks and checked the detail layout for three titles. The reported black screen still needs verification on the affected TCL firmware, as do HDR and Dolby Vision output. The Z7X MP4 and HLS results come from an Android 9 emulator. GMUI installation, the physical remote and audiovisual output still need testing on a projector. [LG test notes](AUDIT-0.4.0.md) · [TCL test notes](releases/v0.10.1.md) · [Z7X test notes](releases/v0.9.0.md)

### Contribute

To try the interface on a computer, run `node tools/preview.js` from the repository root with Node.js 24, then open `http://127.0.0.1:8787` and navigate with the arrow keys, Enter and `Esc`.

Fixes, device ports, hardware test reports and documentation improvements are welcome. Fork the repository, make the change on a branch in your fork and open a pull request against `main`. [Contributor guide](CONTRIBUTING.md) · [Open a pull request][compare]

---

## Credits

| 中文用途 | How the source is used | 来源 / Source |
| --- | --- | --- |
| 安卓电视通用 APK 使用 AndroidX Media3 ExoPlayer、HLS 和 SurfaceView。 | The universal Android APK uses Media3, includes its license and renders video on a native surface. | [AndroidX Media3][media3] · [SurfaceView][tv-surface] |
| Android 版的目录请求与旧版 WebView 兼容。 | The Android builds use OkHttp for catalog requests and core-js for older WebViews. | [OkHttp](https://square.github.io/okhttp/) · [core-js](https://github.com/zloirock/core-js) |
| Android 版为功能设计提供参考。本项目为 webOS 实现电视界面、目录服务及播放控制。 | The Android project informed the feature design. This repository implements the webOS interface, catalog service and playback controls. | [Android 源码 / Upstream at `41b6481`][upstream] |
| 豆瓣筛选项来自发布者配置中的 `csp_Douban`。片单使用豆瓣条目与带日期的榜单归档，包内附有备用快照。 | Filter names and values come from the publisher’s `csp_Douban` configuration. Douban supplies title metadata. The rankings archive supplies dated lists, also bundled as a fallback. | [发布者配置 / Publisher configuration][publisher] · [豆瓣电影 / Douban Film][douban-film] · [豆瓣剧集 / Douban TV][douban-tv] · [artmono/cinephile-douban][charts] |
| 西瓜通过其公开目录提供点播。华语经典使用 Internet Archive 的影片及缩略图。美国国会图书馆选片使用馆方发布的 MP4 及封面。 | Xigua supplies its public on-demand catalog. The Chinese classics selection uses films and thumbnails from Internet Archive. The National Screening Room supplies MP4 viewing copies and posters for the Library of Congress selection. | [片源配置 / Catalogs][sources] · [西瓜 / Xigua][xigua] · [《马路天使》 / Street Angel][street-angel] · [National Screening Room][loc-screening] |
| 经典电影、普雷林格纪录影像与 Blender 开放电影。 | Internet Archive supplies early feature films and the Prelinger collection. Blender Studio publishes its open films on its PeerTube channel. | [Feature Films][archive-films] · [Prelinger Archives][prelinger] · [Blender Open Movies][blender] |
| 缺少横图时，用 Wikidata 核对豆瓣与 IMDb 编号，从 MetaHub 获取剧照。 | Wikidata maps Douban titles to IMDb IDs for MetaHub backdrop lookups. | [Wikidata P4529][wikidata] · [MetaHub《可能的爱》][metahub-love] · [MetaHub《峡湾》][metahub-fjord] |
| 内置的宣传图取自 FIRST 影展、爱奇艺影片专辑和长信传媒发行公告。 | Bundled promotional artwork comes from FIRST, the films’ iQIYI pages and GHY Culture & Media. | [FIRST《DB》][first] · [爱奇艺《公主之梦》][iq-princess] · [爱奇艺《天女之梦》][iq-dream] · [GHY Culture & Media][ghy] |
| 三张经典电影竖版海报来自维基共享资源。 | Wikimedia Commons hosts the original poster scans for these three films. | [The Phantom of the Opera][phantom] · [20,000 Leagues Under the Sea][leagues] · [Sherlock Jr.][sherlock] |
| LG 启动器图标、启动画面、首页标志和浏览器图标使用同一份 Rockstar Games R★ 图稿。 | The launcher icons, splash screen, app header and browser tab icon use the same Rockstar Games R★ artwork. | [Rockstar Games favicon][rockstar] |
| README 顶部展示图与界面预览截图截取自 `tools/preview.js` 真实界面，播控画面来自 Blender Studio 开放电影《CHARGE》。 | README hero artwork and UI screenshots are captured from `tools/preview.js`; playback preview shows Blender Studio’s open movie *CHARGE*. | [Blender Open Movies][blender] · [`docs/images/`](docs/images/) |

## License · 许可证

本项目的代码采用 GNU Affero General Public License v3。影片、节目资料、海报及商标的权利归各自权利人。

The project code is licensed under the GNU Affero General Public License v3. Films, metadata, artwork and trademarks are subject to their respective rights holders’ terms. [LICENSE](LICENSE)

[android-apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.14.0/garage-vault-tv_0.14.0_android-tv.apk
[apk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.14.0/garage-vault-tv_0.14.0_z7x.apk
[hisense-r55]: https://mall.hisense.com/items/5919
[hisense-report]: https://github.com/pengchujin/aerial-tv/issues/670
[adb]: https://developer.android.com/tools/adb#move
[ipk]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.14.0/garage-vault-tv_0.14.0_all.ipk
[releases]: https://github.com/Johnhe1997/garage-vault-tv/releases
[sources]: service/sources.json
[devmode]: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
[upstream]: https://github.com/z234009184/DanboTV/tree/41b6481d203623e75a56c181aa43128ffca89801
[publisher]: https://danboxingqiu.cn/config.json
[douban-film]: https://movie.douban.com/explore
[douban-tv]: https://movie.douban.com/tv/
[charts]: https://github.com/artmono/cinephile-douban
[xigua]: https://xgzy8.tv/help/
[street-angel]: https://archive.org/details/street_angel
[loc-screening]: https://www.loc.gov/collections/national-screening-room/about-this-collection/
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
[wgt]: https://github.com/Johnhe1997/garage-vault-tv/releases/download/v0.14.0/garage-vault-tv_0.14.0_samsung-q60r_unsigned.wgt
[samsung-device]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html
[samsung-cert]: https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode/creating-certificates.html
[samsung-cli]: https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/command-line-interface.html
[compare]: https://github.com/Johnhe1997/garage-vault-tv/compare?expand=1

[tcl-manual]: https://drive.google.com/file/d/1HVq-_I-F8MVxRbcFMrVQ-9CbAHkGJSKh/view
[tv-playback]: https://developer.android.com/media/implement/surfaces/android-tv
[tv-layout]: https://developer.android.com/training/tv/playback/compose/layouts#overscan
[tv-surface]: https://developer.android.com/media/media3/ui/surface
[media3]: https://developer.android.com/jetpack/androidx/releases/media3#1.9.4
