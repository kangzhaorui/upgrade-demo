const log = require("electron-log");
const path = require("path");

// 根据是否为打包环境决定日志根目录：
// 开发环境 -> 项目根目录；打包环境 -> 安装目录下的 logs 文件夹
let baseDir;
try {
  const { app } = require("electron");
  if (app && app.isPackaged) {
    // 打包环境：使用安装目录下的 logs 文件夹
    // process.resourcesPath 指向 resources 目录，我们需要上一级的安装目录
    const installDir = path.dirname(process.resourcesPath);
    baseDir = path.join(installDir, "logs");
  } else {
    // 开发环境：使用项目根目录
    baseDir = process.cwd();
  }
} catch (e) {
  // 如果不在 Electron 环境中，使用当前目录
  baseDir = process.cwd();
}

const logPath = path.join(baseDir, "logs");

// 配置日志设置
log.transports.file.level = "info";
log.transports.file.maxSize = 10 * 1024 * 1024; // 10MB
log.transports.file.archiveLogFn = (oldLogFile) => {
  return path.join(logPath, "archive", path.basename(oldLogFile));
};

// 设置日志文件路径
log.transports.file.resolvePathFn = () => path.join(logPath, "app.log");

// 控制台输出配置
log.transports.console.level = "info";
log.transports.console.format =
  "[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}] {text}";

// 文件输出格式
log.transports.file.format = "[{y}-{m}-{d} {h}:{i}:{s}.{ms}] [{level}] {text}";

// 确保日志目录存在
const fs = require("fs");
if (!fs.existsSync(logPath)) {
  fs.mkdirSync(logPath, { recursive: true });
}

// 创建归档目录
const archivePath = path.join(logPath, "archive");
if (!fs.existsSync(archivePath)) {
  fs.mkdirSync(archivePath, { recursive: true });
}

console.log("日志配置完成，日志文件路径:", logPath);

module.exports = log;
