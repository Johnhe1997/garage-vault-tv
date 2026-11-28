# 蛋蛋不语 TV · LG webOS 个人移植版

版本 0.5.0。应用首页左上角显示「车房宝库」和 Rockstar Games 的 R★ 标志。应用 ID 为 `com.local.danbotv`，可直接覆盖升级。界面针对 LG 遥控器设计，视频交给电视的原生播放器。[首页标志原图](https://media-rockstargames-com.akamaized.net/favicons/rockstar/favicon-180x180.png)

## 使用

- 默认进入「全部片库」。所有点播渠道共同出片，遥控器选择「筛选」可以组合分类、题材、地区和年份。「搜索」同时查询开放关键词搜索的渠道。茅台仅开放目录浏览，其节目仍加入「全部片库」。海报按原比例完整显示，片名和评分放在图下。
- 导航保留热门电影、热播剧集、热播综艺、电影筛选、电视筛选、电影榜单和电视榜单。进入栏目后，再按一次确定即可打开该栏筛选。
- 电影可组合类型、地区、年代和排序。电视还支持电视剧形式、综艺形式和播放平台。选好后按「应用筛选」。每个栏目分别保留上次应用的条件。
- 电影榜单包含实时热门、一周口碑和 Top 250。电视榜单包含实时热门、华语与全球口碑剧集，以及国内与国外口碑综艺。片单标示数据日期。「实时热门」沿用原榜名，电视显示该榜当天公开归档的名次。
- 打开节目后，电视会从各渠道查找同一作品，列出匹配的片源和版本。选择片源即可查看其线路和剧集。收藏、观看历史、续播位置和栏目筛选保存在电视本机。
- 点播默认开启「画质优先」。详情页比较同一集的播放清单、文件规格和明确标出的画质，在这台 4K 电视可用的线路中优先分辨率，同档再比较 HDR、帧率、默认音轨的声道和码率。提前按播放会短暂等待还在返回的规格。含独立音轨或字幕的自适应流保留原清单，播放器里的「实播」显示当前解码分辨率。手动选源后锁定该源，选具体线路则优先按所选线路播放。「恢复画质优先」可恢复跨源比较。
- 长剧每组显示 48 集，可用「上一组」「下一组」翻选。从历史返回节目，详情会定位到上次观看的线路和集数。同一版本的线路在切换时沿用当前进度。
- 本版接入 15 个点播渠道。右上角的「15 个点播源」可以查看各源在本次浏览中返回的收录量。各渠道会重复收录同一作品，条目数也会随更新变化。首页每页最多 25 张海报，后续页继续读取各渠道的目录。较窄的条件可以选「继续检索」，个别接口超时时可以单独重试。直播另有两份频道表。
- 点播和直播依赖片源当时的可用线路，以及电视支持的编码。Android 专用网盘登录、动态插件和专用网页解析器仍需 Android 版。

## 数据

栏目下的筛选名称、取值和排列顺序来自发布者配置里的 `csp_Douban` 扩展。热门片单与榜单保留公开归档的顺序、评分和更新日期。打开栏目时应用检查近期归档。安装包另附一份标有日期的片单，供资料源暂时断开时使用。[发布者配置](https://danboxingqiu.cn/config.json) · [豆瓣榜单数据归档](https://github.com/artmono/cinephile-douban)

原有的「电影筛选」和「电视筛选」使用豆瓣公开片库。「全部片库」直接读取各点播渠道，优先按渠道原生分类翻页，再检查条目中的地区、年份和题材。缺少对应标签的节目可能仅在较宽的条件下出现。部分常用节目的海报内置于安装包。[豆瓣选电影](https://movie.douban.com/explore) · [豆瓣选剧集](https://movie.douban.com/tv/)

### 新增渠道

- iKun 是综合影视目录。接口地址选自 GitHub 上发布的普通影视源列表。[LunaTV-config 片源配置](https://github.com/hafrey1/LunaTV-config/blob/d5e484a40869d035dfb43b5c852da0240d8694c4/jingjian.json)
- 经典电影档案接入互联网档案馆 Feature Films 中标有 1890 至 1929 年、提供 MP4 的公开影像。普雷林格纪录影像单独收录该档案馆的工业、教育和生活纪录片。节目支持原名搜索，部分经典影片另附常用中文片名。[Feature Films](https://archive.org/details/feature_films) · [Prelinger Archives](https://archive.org/details/prelinger) · [Internet Archive 开源客户端](https://github.com/jjjake/internetarchive)
- Blender 开放电影读取 Blender Studio 官方频道，包含独立动画、预告和制作花絮，可用原名搜索。播放器读取发布者提供的自适应画质与 MP4 版本。[官方片单](https://video.blender.org/c/blender_open_movies/videos) · [PeerTube 开源项目](https://github.com/Chocobozzz/PeerTube)

部分早期电影的档案缩略图是横幅剧照。安装包按片名和发行年份匹配三张原版竖海报。[歌剧魅影](https://commons.wikimedia.org/wiki/File:The_Phantom_of_the_Opera_%281925_film%29.jpg) · [海底两万里](https://commons.wikimedia.org/wiki/File:Poster_-_20%2C000_Leagues_under_the_Sea_%281916%29.jpg) · [福尔摩斯二世](https://commons.wikimedia.org/wiki/File:Sherlock_jr_poster.jpg)

## 打包与安装

界面、片库和播放器的上一轮检查见[《0.4.0 审计与验证记录》](AUDIT-0.4.0.md)。在本目录运行 `node --test tests/review.test.cjs` 可以离线复测片源分页、跨源匹配、海报、播放进度和画质选择。

在装有 LG webOS CLI 的电脑上，从本目录运行。将 `myTV` 换成已通过 LG Developer Mode 配对的电视名。

```sh
ares-package app service -o dist
ares-install -d myTV dist/com.local.danbotv_0.5.0_all.ipk
ares-launch -d myTV com.local.danbotv
```

更新安装包内置片单时，可先用 `node tools/update-snapshot.js YYYY-MM-DD` 读取指定日期已发布的数据。日常使用和自动读取新片单均在电视上完成。

上游项目为 [z234009184/DanboTV](https://github.com/z234009184/DanboTV/tree/41b6481d203623e75a56c181aa43128ffca89801)，应用图标来自该版本。移植版代码按 [GNU AGPL v3](LICENSE) 提供。影视海报来自对应节目资料提供方。《灵魂摆渡·公主梦》使用出品方公开的竖版海报。[长信传媒发行公告](https://ghyculturemedia.com/%e3%80%8a%e7%81%b5%e9%ad%82%e6%91%86%e6%b8%a1%e3%80%8b%e6%b5%ae%e7%94%9f%e6%a2%a6%e7%b3%bb%e5%88%97%e7%ac%ac%e4%b8%89%e9%83%a8%e4%bb%8a%e6%97%a5%e4%b8%8a%e7%ba%bf-%e9%95%bf%e4%bf%a1/?lang=cn)
