const express = require("express");
const path = require("path");
const fs = require("fs");

const app = express();
const PORT = 3000;

// 升级包目录
const UPGRADE_DIR = path.join(__dirname, "upgrade");

// 静态文件服务 - 提供升级包文件下载
app.use("/updates", express.static(UPGRADE_DIR));

// 健康检查接口
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    message: "更新服务器运行正常",
    upgradeDir: UPGRADE_DIR,
    files: fs.readdirSync(UPGRADE_DIR).filter((file) => !file.startsWith(".")),
  });
});

// 获取升级包信息接口
app.get("/updates/info", (req, res) => {
  try {
    const latestYmlPath = path.join(UPGRADE_DIR, "latest.yml");

    if (!fs.existsSync(latestYmlPath)) {
      return res.status(404).json({
        error: "未找到 latest.yml 文件",
        message: "请先运行 npm run upgrade 生成升级包",
      });
    }

    const latestYml = fs.readFileSync(latestYmlPath, "utf8");

    res.json({
      status: "success",
      message: "升级包信息获取成功",
      latestYml: latestYml,
      files: fs
        .readdirSync(UPGRADE_DIR)
        .filter((file) => !file.startsWith(".")),
    });
  } catch (error) {
    res.status(500).json({
      error: "读取升级包信息失败",
      message: error.message,
    });
  }
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`🚀 更新服务器已启动`);
  console.log(`📦 升级包目录: ${UPGRADE_DIR}`);
  console.log(`🌐 更新服务地址: http://localhost:${PORT}/updates`);
  console.log(`📋 健康检查: http://localhost:${PORT}/health`);
  console.log(`ℹ️  升级包信息: http://localhost:${PORT}/updates/info`);
  console.log("");

  // 检查升级包文件
  try {
    const files = fs
      .readdirSync(UPGRADE_DIR)
      .filter((file) => !file.startsWith("."));
    if (files.length > 0) {
      console.log("📁 发现的升级包文件:");
      files.forEach((file) => {
        const filePath = path.join(UPGRADE_DIR, file);
        const stats = fs.statSync(filePath);
        const size = (stats.size / 1024 / 1024).toFixed(2);
        console.log(`   - ${file} (${size} MB)`);
      });
    } else {
      console.log("⚠️  升级包目录为空，请先运行: npm run upgrade");
    }
  } catch (error) {
    console.log("❌ 无法读取升级包目录:", error.message);
  }
});
