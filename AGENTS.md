# 本機 Git 管理

在這個專案完成一項變更後，先執行相關測試，檢查差異，再把屬於該變更的檔案提交到本機 Git。

發佈新版時，核對 `app/appinfo.json`、`service/package.json` 及 `dist/` 裡正式 IPK 的版本。將對應的原始碼和安裝包一併提交，建立 `vX.Y.Z` 附註標籤，並在標籤訊息記錄該安裝包的 SHA-256。
