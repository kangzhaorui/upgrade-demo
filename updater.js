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
autoUpdater.autoInstallOnAppQuit = false; // 禁用自动安装，我们手动控制

// 监听更新事件
autoUpdater.on("checking-for-update", () => {
  log.info("正在检查更新...");
});

autoUpdater.on("update-available", (info) => {
  log.info("发现新版本:", info.version);
  log.info("更新信息:", info);
  log.info("开始下载更新...");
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
  log.info("开始安装更新并重启应用...");

  // 标记有下载完成的更新
  autoUpdater.downloadedUpdate = info;

  // 立即安装更新并重启
  setTimeout(() => {
    log.info("准备安装更新:", info.version);
    // 参数说明：
    // isSilent: true - 静默安装，不显示安装界面
    // isForceRunAfter: true - 安装后自动启动应用
    autoUpdater.quitAndInstall(true, true);
  }, 1000); // 延迟1秒确保日志写入完成
});

// 导出 autoUpdater 实例
module.exports = {
  autoUpdater,
  // 启动更新检查
  checkForUpdates: () => {
    log.info("开始检查更新...");
    autoUpdater.checkForUpdates();
  },
  // 启动时检查更新（同步检查，如果有更新直接安装）
  checkForUpdatesOnStartup: () => {
    log.info("启动时检查更新...");

    // 检查是否有已下载的更新
    if (autoUpdater.downloadedUpdate) {
      log.info(
        "发现已下载的更新，开始安装:",
        autoUpdater.downloadedUpdate.version
      );
      autoUpdater.quitAndInstall(true, true);
      return true; // 返回 true 表示有更新并开始安装
    }

    // 如果没有已下载的更新，检查是否有新版本
    autoUpdater.checkForUpdates();
    return false; // 返回 false 表示没有立即安装的更新
  },
  // 手动安装更新
  installUpdate: () => {
    if (autoUpdater.downloadedUpdate) {
      log.info("开始安装更新:", autoUpdater.downloadedUpdate.version);
      autoUpdater.quitAndInstall(true, true);
    } else {
      log.warn("没有可安装的更新");
    }
  },
  // 检查是否有待安装的更新
  hasDownloadedUpdate: () => {
    return !!autoUpdater.downloadedUpdate;
  },
};
