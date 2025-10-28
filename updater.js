const { autoUpdater } = require("electron-updater");
const log = require("./config/logger");

// ==================== 自动更新配置 ====================

// 配置更新服务器地址
autoUpdater.setFeedURL({
  provider: "generic",
  url: "http://localhost:3000/updates",
});

// 开发环境强制启用更新检查（仅用于测试）
if (
  process.env.NODE_ENV === "development" ||
  !require("electron").app.isPackaged
) {
  autoUpdater.forceDevUpdateConfig = true;
  log.info("开发环境：已强制启用更新检查");
}

// 配置自动更新
autoUpdater.autoDownload = true; // 启用自动下载，发现新版本后自动下载
autoUpdater.autoInstallOnAppQuit = true; // 应用退出时自动安装

// 监听更新事件
autoUpdater.on("checking-for-update", () => {
  log.info("正在检查更新...");
});

autoUpdater.on("update-available", (info) => {
  log.info("发现新版本:", info.version);
  log.info("更新信息:", info);
  // autoDownload = true 时会自动开始下载，无需手动调用
});

autoUpdater.on("update-not-available", (info) => {
  log.info("当前已是最新版本");
});

autoUpdater.on("error", (err) => {
  log.error("更新错误:", err);
});

autoUpdater.on("download-progress", (progressObj) => {
  log.info("下载进度:", progressObj.percent.toFixed(2) + "%");
  log.info(
    "已下载:",
    (progressObj.transferred / 1024 / 1024).toFixed(2),
    "MB /",
    (progressObj.total / 1024 / 1024).toFixed(2),
    "MB"
  );
});

autoUpdater.on("update-downloaded", (info) => {
  log.info("更新下载完成:", info.version);
  log.info("应用将在退出时自动安装更新");
  // 静默更新：不立即重启，等待应用正常退出时安装
});

// 导出 autoUpdater 实例
module.exports = {
  autoUpdater,
  // 启动更新检查
  checkForUpdates: () => {
    log.info("开始检查更新...");
    autoUpdater.checkForUpdates();
  },
};
