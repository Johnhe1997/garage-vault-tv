# 车房宝库 TV 版维护指南

本指南适用于整个仓库。正式上线包含 GitHub 同步。执行上线的维护者负责推送本地提交和版本标签、跟进 Actions，并确认 GitHub Release 中可下载的安装包。仓库默认分支为 `main`。[GitHub 仓库](https://github.com/Johnhe1997/garage-vault-tv)

## 项目与应用标识

| 位置 | 中文 | English |
| --- | --- | --- |
| GitHub 项目、README 标题、Release 标题 | 车房宝库 TV 版 | Garage Vault TV |
| LG 启动器、自定义桌面、应用页眉及页面标题 | 车房宝库 | Garage Vault |

应用 ID 为 `com.local.danbotv`，Luna 服务 ID 为 `com.local.danbotv.catalog`。覆盖升级依赖这些 ID，观看历史、收藏、筛选及片源偏好使用现有的 `danbo.*` 存储键。更改持久化格式时兼容已有数据。R★ 原图在 `app/rockstar.png`，更换标志时一起检查启动器的两种尺寸、启动画面、页眉和浏览器图标。自定义桌面会缓存应用清单，改名或换图后要看电视实际显示的磁贴。

## 开发与验证

- `app/` 是 LG webOS 前端。遥控器导航和首页在 `app/app.js`，原生播放控制在 `app/player.js`。中英文应用名分别定义在 `app/appinfo.json` 和 `app/resources/en/appinfo.json`，页眉与页面标题也要对应。
- `android/` 构建安卓电视通用 APK 和海信 Vidda R55（55V1KD-R）、TCL 65A400 Pro、极米 Z7X 专用 APK，复用 `app/` 和目录服务。安装与构建步骤见双语 README。用 JDK 17、Android SDK 35 和 Build Tools 35.0.0 构建。通用版、海信版与 TCL 版共用的 Media3 播放器和 SurfaceView 位于 `android/src/media3/`。改动跳转或详情页时，运行 `TvSmokeTest`，核对快进后的屏幕像素和遥控器打开条目后的布局。
- 三星 Q60R（Tizen 5.0）使用 `samsung/` 的 AVPlay、网络适配器和 Chromium 63 构建。发布前运行 `npm --prefix samsung ci` 和 `npm --prefix samsung test`。WGT 与 LG 包使用同一版本号，在线发布未签名 WGT，每台电视的三星签名配置、DUID 和已签名包保存在本机。
- `service/` 是随应用安装的 JavaScript 目录服务。片源配置在 `service/sources.json`，榜单备用数据由 `tools/update-snapshot.js` 维护。新增渠道、海报或宣传图时记录具体来源及用途。
- 在仓库根目录运行 `node --test tests/*.test.cjs`。用 `node tools/preview.js` 预览界面。涉及遥控器焦点、原生解码、续播或桌面图标的改动，优先在已配对的 LG C2 上验证相应操作，记录实际观察到的型号、行为及未验证的范围。
- 完成变更后检查 `git status --short --branch` 与 `git diff --check`，只提交本次任务的文件。配对码、SSH 密钥、令牌和个人观看数据留在本机。

## README 维护

功能、导航、安装步骤、兼容性或来源发生变化时，同一次提交更新 README 的「简体中文」和「English」。两种语言保留相同的操作步骤、限制和实测结论。片源数量对照 `service/sources.json`，素材与上游参考项目列在 Credits。历史版本说明写入相应的 GitHub Release，README 保留当前下载入口与校验值。[README](README.md) · [历史版本](https://github.com/Johnhe1997/garage-vault-tv/releases)

README 顶部的六个校验值、双语安装命令和安装包下载链接由 `node tools/release.js prepare` 更新。编辑说明时保留这些字段，`node tools/release.js check-readme` 可以单独核对。纯文档、测试或维护流程更新照常提交并推送到 GitHub `main`，沿用现有应用版本和 Release。

## 正式上线

1. 在 `app/appinfo.json`、`service/package.json` 和 `samsung/config.xml` 填入同一个新的 `X.Y.Z`。更新双语功能说明，准备一份 UTF-8 发布说明，写清用户可见变化、适配范围及实际验证情况，中英文各一段。
   在 `android/` 执行 `npm ci`、`./gradlew assembleRelease`、`bash sign-release.sh`。TCL 版另运行 `./gradlew -PtvProfile=tcl-65a400-pro assembleRelease` 和 `bash sign-release.sh tcl-65a400-pro`。海信版运行 `./gradlew -PtvProfile=hisense-55v1kd-r assembleRelease` 和 `bash sign-release.sh hisense-55v1kd-r`。通用版运行 `./gradlew -PtvProfile=android-tv assembleRelease` 和 `bash sign-release.sh android-tv`。签名脚本从本机 `~/.config/garage-vault-tv/` 读取 `release.p12` 和 `store-password`；也支持 `GARAGE_VAULT_KEYSTORE`、`GARAGE_VAULT_PASSWORD_FILE` 和 `GARAGE_VAULT_KEY_ALIAS`。后续升级使用同一签名。仓库的 `android/signer.sha256` 记录公开证书指纹。保存用于升级的密钥时使用私密备份。

2. 运行下面的命令。准备命令会生成 `dist/garage-vault-tv_X.Y.Z_all.ipk` 并更新 README。检查命令会重新构建，比较安装包内容和文档校验值。macOS 与 Linux 使用不同压缩器时，校验工具使用 `ar` 比对包内的原始内容。

   ```sh
   node --test tests/*.test.cjs
   node tools/release.js prepare
   node tools/release.js check
   git diff --check
   ```

3. 检查变更，将源码、测试、双语 README、正式 APK 和 IPK 一起提交到 `main`。若要清理 `dist/` 的上一版，先核对相应标签或 Release 已保存同一份旧包，再移除该已归档文件。
4. 运行 `node tools/release.js publish /path/to/release-notes.md`。它将六个安装包的 SHA-256 写入 `vX.Y.Z` 附注标签，并用一次原子推送同步 `main` 和该标签。现有标签与本地提交、校验值都一致时可以重试。若 GitHub 已有新提交，先核对远端变更，保留已发布版本的标签及附件。

   发布 PR 同时更新应用版本并提交 `releases/vX.Y.Z.md` 双语说明时，合并后自动建标签并发布六个附件。

   使用 GitHub 连接或桌面客户端时，先把完整提交同步到远端 `main`，再在 **Verify and publish → Run workflow** 选择 `main`，填入精确的 `release_tag` 和双语 `notes`。工作流使用仓库自带的短期凭据建标签、发布和校验。已有标签会核对原始发布源码和 IPK。版本留空只做检查。远端创建标签后，用已授权的 Git 客户端取回该标签，例如 `git fetch origin tag vX.Y.Z`，核对本地与远端指向同一发布提交。两条路径都由本次执行上线的维护者跟进。
5. 跟进本次 **Verify and publish** 任务。Actions 核对发布源码、安装包和 README，在草稿中上传附件，重新下载逐字节比对后发布到仓库。仓库当前发行版本应出现在 Releases 的 **Latest**。确认远端 `main` 包含发布提交、标签指向该提交、Release 附件名和 SHA-256 均匹配，再报告 GitHub 上线成功。[Actions](https://github.com/Johnhe1997/garage-vault-tv/actions/workflows/release.yml) · [Latest](https://github.com/Johnhe1997/garage-vault-tv/releases/latest)
6. 任务包含电视部署时，覆盖安装刚校验的同一份 IPK，从电视桌面启动并验证这次改动。分别报告 GitHub 发布结果和真机结果。开发期间的本地试装可以在发版前进行。

网络或上传中断时，查看失败步骤。推送中断可以重新执行 `publish`。标签已推送而 Actions 失败时，在对应运行页重试，已上传的同名附件会重新下载比对。包含本工作流的标签如需手动触发，可在 Actions 的 **Run workflow** 选择该标签，或运行 `gh workflow run release.yml --ref vX.Y.Z`。校验冲突时保留已有附件，核对本地包、标签和远端发布记录后处理。使用受保护的 `main` 时，先按仓库规则合并发布提交，再对该提交发版。
