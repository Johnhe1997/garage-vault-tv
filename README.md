# 蛋蛋不语 TV · LG webOS 个人移植版

版本 0.7.0。应用左上角显示「车房宝库」和 Rockstar Games 的 R★ 标志。应用 ID 为 `com.local.danbotv`，可直接覆盖升级，观看历史、收藏和各栏目的筛选条件都会保留。界面针对 LG 遥控器设计，视频交给电视的原生播放器。[首页标志原图](https://media-rockstargames-com.akamaized.net/favicons/rockstar/favicon-180x180.png)

## 使用

- 顶栏依次是首页、电影、剧集、综艺、片库、直播，右侧是搜索和「我的」。方向键移动焦点，确定键进入。在页面里按返回键先回到顶栏，在首页顶栏再按一次退出应用。
- 首页上方轮换展示当日热门电影，「立即观看」直接开始播放。下方依次是继续观看、热门电影、热播剧集、口碑榜单等横排片单，每排末尾可以查看全部。没看完的节目在「继续观看」里带有进度条，选中即从上次的位置续播。
- 首页焦点停在影片上时，背景显示该片的横版宣传图或剧照。快速翻过的影片会跳过取图。找不到横图时，使用同一部影片的海报，卡片始终保留完整竖图。
- 电影、剧集、综艺各有热门、榜单和全部三个分页。选项少的条件直接排在页面上，例如排序、地区和榜单。类型、年代、平台等较长的条件收在右侧的「筛选」面板里，选好后按「查看结果」。每个分页分别记住上次的条件。
- 片库汇集全部 15 个点播渠道，可按分类、题材、地区和年份组合筛选，右上角可以查看各渠道本次返回的收录量。搜索同时查询开放关键词搜索的渠道，并保留最近搜索。茅台仅开放目录浏览，其节目仍出现在片库中。
- 海报墙没有翻页按钮，焦点接近末尾时自动读取后面的节目。条件较窄时可以选「继续检索」，个别渠道超时可以单独重试。
- 打开节目后，电视会从各渠道查找同一作品。默认开启「画质优先」：比较同一集在各片源的播放清单、文件规格和明确标出的画质，在这台 4K 电视可用的线路中优先分辨率，同档再比较 HDR、帧率、默认音轨的声道和码率。标题下方的标记显示当前选用线路的规格。「片源」一排可以手动指定渠道，选「自动」恢复画质优先。提前按播放会短暂等待还在返回的规格。
- 长剧按每组 48 集分组。播放中打开「选集 → 切换分组」也可以跳到任意一集。上次看到的那一集带有标记。
- 「我的」里是观看历史和收藏。直播另有两份频道表，可按分组浏览。
- 点播和直播依赖片源当时的可用线路，以及电视支持的编码。Android 专用网盘登录、动态插件和专用网页解析器仍需 Android 版。

### 播放时的遥控器操作

| 按键 | 作用 |
| --- | --- |
| 确定 | 暂停或继续，同时显示控制栏 |
| 左、右 | 快退或快进。连续按会合并成一次跳转，按住不放时步长从 10 秒加大到 30 秒、60 秒 |
| 上、下 | 显示控制栏。直播时切换到上一个或下一个频道 |
| 返回 | 先收起控制栏或面板，再按一次退出播放 |
| 播放、暂停、停止、快退、快进 | 与遥控器上的标记一致 |

控制栏里可以从头播放、播放下一集、选集、切换线路。片源带有多条音轨或字幕时，会出现「音轨」和「字幕」。一集播完后倒数 8 秒自动播放下一集，倒数期间可以取消。标题下的「实播」显示固定线路的播放器尺寸。自适应线路或设置过分辨率上限的 HLS 另标「管线输出」，C2 的这个读数可能包含缩放。

### 播放内核

视频由电视自带的媒体管线解码，这是在 webOS 上保留 4K、HDR、杜比视界和环绕声的途径。0.6.0 按 LG 的 `mediaOption` 文档调整了向管线提交播放请求的方式：

- LG 的 HLS 自适应参数默认上限为 1920 × 1080。已知尺寸的固定高清线路直接交给电视。自适应清单按已知的最高规格请求起播，未知尺寸的 HLS 保留 4K 上限。
- 续播位置随请求一起交给管线，从对应的分片直接开始。此前是先从片头载入再跳转。
- 这类请求若被电视拒绝，同一地址会改用普通方式再试一次。连续两条线路都只能用普通方式播放时，本次运行不再使用上述参数。
- 起播 25 秒内进度未前移，或播放中连续 22 秒没有进展，会带着当前进度换到同一版本的下一条线路。只有一条线路时原地重连，连续最多两次。直播频道同样会依次尝试它的备用地址。

电视的管线仅支持 1 倍速播放，所以没有倍速选项。[mediaOption 参数](https://webostv.developer.lge.com/develop/guides/mediaoption-parameter) · [用 mediaOption 续播](https://webostv.developer.lge.com/develop/guides/resuming-media-with-mediaoption) · [流媒体协议与限制](https://webostv.developer.lge.com/develop/specifications/streaming-protocol-drm)

0.6.1 在 LG C2 上实测了搜索、自动选源、续播和手动换线。Blender 开放电影《Charge》实播 3840×1608，从约 32 秒续播后切到 1720×720，进度继续前移。《福尔摩斯二世》自动选中 1080p 的魔都线路，实播 1920×1080。也在电视上验证了旧版筛选的继承、分页失败后重试以及连续空页后继续检索。

## 数据

首页优先使用内置横图与片单提供的剧照。缺图时根据豆瓣条目编号查询 Wikidata，只在对应唯一 IMDb 编号时取图。《可能的爱》和《峡湾》使用相应编号的 MetaHub 横图，《DB》取自 FIRST 影展，两部《灵魂摆渡》取自爱奇艺的影片专辑。[Wikidata 豆瓣电影编号](https://www.wikidata.org/wiki/Property:P4529) · [《可能的爱》横图](https://images.metahub.space/background/medium/tt37803364/img) · [《峡湾》横图](https://images.metahub.space/background/medium/tt35410859/img) · [FIRST《DB》](https://www.firstfilm.org.cn/movies/film-library/db/) · [爱奇艺《公主之梦》](https://www.iq.com/album/灵魂摆渡-公主之梦-2026-hg4cee2dm0?lang=zh_cn) · [爱奇艺《天女之梦》](https://www.iq.com/album/灵魂摆渡-天女之梦-2026-lexbhlabt8?lang=zh_cn)

栏目下的筛选名称、取值和排列顺序来自发布者配置里的 `csp_Douban` 扩展。热门片单与榜单保留公开归档的顺序、评分和更新日期。打开栏目时应用检查近期归档。安装包另附一份标有日期的片单，供资料源暂时断开时使用。[发布者配置](https://danboxingqiu.cn/config.json) · [豆瓣榜单数据归档](https://github.com/artmono/cinephile-douban)

原有的「电影筛选」和「电视筛选」使用豆瓣公开片库。「全部片库」直接读取各点播渠道，优先按渠道原生分类翻页，再检查条目中的地区、年份和题材。缺少对应标签的节目可能仅在较宽的条件下出现。部分常用节目的海报内置于安装包。[豆瓣选电影](https://movie.douban.com/explore) · [豆瓣选剧集](https://movie.douban.com/tv/)

### 新增渠道

- iKun 是综合影视目录。接口地址选自 GitHub 上发布的普通影视源列表。[LunaTV-config 片源配置](https://github.com/hafrey1/LunaTV-config/blob/d5e484a40869d035dfb43b5c852da0240d8694c4/jingjian.json)
- 经典电影档案接入互联网档案馆 Feature Films 中标有 1890 至 1929 年、提供 MP4 的公开影像。普雷林格纪录影像单独收录该档案馆的工业、教育和生活纪录片。节目支持原名搜索，部分经典影片另附常用中文片名。[Feature Films](https://archive.org/details/feature_films) · [Prelinger Archives](https://archive.org/details/prelinger) · [Internet Archive 开源客户端](https://github.com/jjjake/internetarchive)
- Blender 开放电影读取 Blender Studio 官方频道，包含独立动画、预告和制作花絮，可用原名搜索。播放器读取发布者提供的自适应画质与 MP4 版本。[官方片单](https://video.blender.org/c/blender_open_movies/videos) · [PeerTube 开源项目](https://github.com/Chocobozzz/PeerTube)

部分早期电影的档案缩略图是横幅剧照。安装包按片名和发行年份匹配三张原版竖海报。[歌剧魅影](https://commons.wikimedia.org/wiki/File:The_Phantom_of_the_Opera_%281925_film%29.jpg) · [海底两万里](https://commons.wikimedia.org/wiki/File:Poster_-_20%2C000_Leagues_under_the_Sea_%281916%29.jpg) · [福尔摩斯二世](https://commons.wikimedia.org/wiki/File:Sherlock_jr_poster.jpg)

## 打包与安装

界面、片库和播放器在 0.4.0 的检查见[《0.4.0 审计与验证记录》](AUDIT-0.4.0.md)。在本目录运行 `node --test tests/review.test.cjs` 可以离线复测片源分页、跨源匹配、海报、播放进度、画质选择，以及播放请求、自动换线、快进合并和连播。

`node tools/preview.js` 会在电脑上打开同一套界面，地址是 `http://127.0.0.1:8787`。片单和详情由本目录的目录服务代码提供，方向键、回车和 Esc 对应遥控器的方向、确定和返回。

`node tools/package.js` 会在 `dist/` 生成安装包并给出 SHA-256，不需要 LG 的命令行工具，文件按原样打包。也可以照旧用 `ares-package app service -o dist`。

在装有 LG webOS CLI 的电脑上安装。将 `myTV` 换成已通过 LG Developer Mode 配对的电视名。

```sh
ares-install -d myTV dist/com.local.danbotv_0.7.0_all.ipk
ares-launch -d myTV com.local.danbotv
```

需要退回上一版时，安装 `dist/` 里的 `com.local.danbotv_0.6.1_all.ipk` 即可。

更新安装包内置片单时，可先用 `node tools/update-snapshot.js YYYY-MM-DD` 读取指定日期已发布的数据。日常使用和自动读取新片单均在电视上完成。

上游项目为 [z234009184/DanboTV](https://github.com/z234009184/DanboTV/tree/41b6481d203623e75a56c181aa43128ffca89801)，应用图标来自该版本。移植版代码按 [GNU AGPL v3](LICENSE) 提供。影视海报来自对应节目资料提供方。《灵魂摆渡·公主梦》使用出品方公开的竖版海报。[长信传媒发行公告](https://ghyculturemedia.com/%e3%80%8a%e7%81%b5%e9%ad%82%e6%91%86%e6%b8%a1%e3%80%8b%e6%b5%ae%e7%94%9f%e6%a2%a6%e7%b3%bb%e5%88%97%e7%ac%ac%e4%b8%89%e9%83%a8%e4%bb%8a%e6%97%a5%e4%b8%8a%e7%ba%bf-%e9%95%bf%e4%bf%a1/?lang=cn)
