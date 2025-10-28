const fs = require("fs");
const path = require("path");

// 清理 upgrade 目录中的旧文件
function cleanupUpgradeDir() {
  const upgradeDir = path.join(__dirname, "..", "upgrade");

  console.log("开始清理 upgrade 目录...");

  if (!fs.existsSync(upgradeDir)) {
    console.log("upgrade 目录不存在，无需清理");
    return;
  }

  try {
    // 读取目录内容
    const files = fs.readdirSync(upgradeDir);

    // 要删除的文件模式
    const patternsToDelete = [
      /coffeeIot-upgrade-.*\.exe$/,
      /coffeeIot-upgrade-.*\.exe\.blockmap$/,
      /latest\.yml$/,
      /builder-debug\.yml$/,
      /builder-effective-config\.yaml$/,
    ];

    let deletedCount = 0;

    files.forEach((file) => {
      const filePath = path.join(upgradeDir, file);
      const stat = fs.statSync(filePath);

      if (stat.isFile()) {
        // 检查文件是否匹配删除模式
        const shouldDelete = patternsToDelete.some((pattern) =>
          pattern.test(file)
        );

        if (shouldDelete) {
          fs.unlinkSync(filePath);
          console.log(`已删除文件: ${file}`);
          deletedCount++;
        }
      } else if (stat.isDirectory() && file === "win-unpacked") {
        // 删除 win-unpacked 目录
        fs.rmSync(filePath, { recursive: true, force: true });
        console.log(`已删除目录: ${file}`);
        deletedCount++;
      }
    });

    console.log(`清理完成，共删除 ${deletedCount} 个文件/目录`);
  } catch (error) {
    console.error("清理过程中发生错误:", error);
    process.exit(1);
  }
}

// 如果直接运行此脚本
if (require.main === module) {
  cleanupUpgradeDir();
}

module.exports = cleanupUpgradeDir;
