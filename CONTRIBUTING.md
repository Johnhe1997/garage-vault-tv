# 参与贡献 · Contributing to Garage Vault TV

## 简体中文

1. [Fork 本仓库][fork]，克隆自己的 fork，从最新的 `main` 创建一个分支，例如 `git switch -c fix-player-resume`。
2. 一个 PR 解决一个具体问题。说明原来的行为和预期结果。如果涉及机型适配，写明品牌、完整型号、系统版本，以及哪些操作已在真机、模拟器或桌面预览中验证。只做了其中一种验证也可以提交。
3. 在仓库根目录运行下方的离线测试，并按改动选择对应的平台检查。变更影响操作步骤、兼容性或素材来源时，请一起更新 README 的简体中文和 English 部分。添加片源或素材时附上原始出处。
4. 把分支推到自己的 fork，打开比较页，点 **compare across forks**。选择本仓库的 `main` 作为 **base**、自己 fork 中的分支作为 **compare**。在 PR 里写明改动和验证结果。首次贡献时，GitHub 可能会等维护者批准后再运行 Actions。[新建 PR][compare]

普通功能与修复提交源码和相关测试即可，维护者在发版时统一更新版本、签署正式 APK 并发布。请在分享截图或日志前移除配对码、设备标识和观看记录。[维护与发布说明](AGENTS.md)

## English

1. [Fork this repository][fork], clone your fork and start a branch from the latest `main`, for example with `git switch -c fix-player-resume`.
2. Keep the PR focused on one change. Describe the original behavior and the result you expected. For a device report, include the exact model, OS version, steps and observed result. Identify whether you used hardware, an emulator or the browser preview. A report from one environment is welcome.
3. Run the offline tests below from the repository root and the platform checks relevant to your change. Update both languages in the README when usage, compatibility or credits change. Include the original source for new catalog entries or artwork.
4. Push the branch to your fork. On the comparison page, click **compare across forks**. Select this repository’s `main` as the **base** and your fork’s branch as the **compare** branch. Describe the change and how you tested it. GitHub may ask a maintainer to approve the first workflow run from a new contributor. [Open a pull request][compare]

For features and fixes, submit the source and relevant tests. Maintainers update the version, sign the official Android packages and publish releases. Remove pairing codes, device identifiers and viewing history from any logs or screenshots you share. [Maintainer and release guide](AGENTS.md)

## 本地开发 · Local development

| 改动范围 / Area | 源码 / Location |
| --- | --- |
| 遥控器导航、界面与播放 / Navigation, UI and playback | [app/](app/) |
| 片库、搜索与选线 / Catalogs, search and stream selection | [service/](service/) |
| 三星 Tizen 与 AVPlay / Samsung Tizen and AVPlay | [samsung/](samsung/) |
| 通用、TCL 和极米 Android 适配 / Universal, TCL and XGIMI Android builds | [android/](android/) |

**离线测试和桌面预览 / Offline tests and desktop preview**　使用 Node.js 24，在仓库根目录运行。打开 `http://127.0.0.1:8787`，用方向键、回车和 Esc 模拟遥控器。Run from the repository root with Node.js 24. Use the arrow keys, Enter and Esc in the preview. Check native playback and HDR on the target device.

```sh
node --test tests/*.test.cjs
node tools/preview.js
```

**LG webOS 和三星 / LG webOS and Samsung**　以下命令将本地构建输出到临时目录。These commands build an LG IPK and a Samsung WGT in a temporary directory and run the Samsung runtime tests.

```sh
build_dir=$(mktemp -d)
node tools/package.js "$build_dir"
npm --prefix samsung ci
npm --prefix samsung test
node samsung/build.cjs "$build_dir"
```

**Android**　需要 JDK 17、Android SDK 35、Build Tools 35.0.0，以及指向 SDK 的 `ANDROID_HOME`。Use JDK 17 and Android SDK 35 with Build Tools 35.0.0. Set `ANDROID_HOME` to the SDK directory. 以下命令分别构建极米、TCL 和通用调试包。The three Gradle commands build the Z7X, TCL and universal debug APKs.

```sh
cd android
npm ci
./gradlew assembleDebug
./gradlew -PtvProfile=tcl-65a400-pro assembleDebug
./gradlew -PtvProfile=android-tv assembleDebug
```

连接测试设备后可运行 `./gradlew connectedDebugAndroidTest`，TCL 版加上 `-PtvProfile=tcl-65a400-pro`，通用版加上 `-PtvProfile=android-tv`。With a device or emulator connected, run `./gradlew connectedDebugAndroidTest` for Z7X, adding `-PtvProfile=tcl-65a400-pro` for TCL or `-PtvProfile=android-tv` for the universal build.

[fork]: https://github.com/Johnhe1997/garage-vault-tv/fork
[compare]: https://github.com/Johnhe1997/garage-vault-tv/compare?expand=1
