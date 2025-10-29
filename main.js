const { app, BrowserWindow, ipcMain, Menu, dialog, Tray } = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https"); // 添加https模块用于API请求
const { exec } = require("child_process"); // 添加子进程模块用于终止进程
const apiConfig = require(path.join(__dirname, "config", "api-config"));
const { checkForUpdatesOnStartup } = require(path.join(__dirname, "updater")); // 引入自动更新模块

// 禁用GPU加速
app.disableHardwareAcceleration();

let mainWindow;
let tray = null; // 系统托盘

// 配置文件路径
const configPath = path.join(app.getPath("userData"), "config.json");

// 默认配置
const defaultConfig = {
  // 基础配置保留
};



// 添加这一行来初始化全局配置对象
let appConfig = loadConfig();

// 读取配置文件
function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      const configData = fs.readFileSync(configPath, "utf8");
      const config = JSON.parse(configData);
      // console.log("Config loaded successfully:", config);
      return { ...defaultConfig, ...config };
    }
  } catch (error) {
    // console.error("Failed to load config file:", error);
  }

  // 如果配置文件不存在或读取失败，返回默认配置
  return defaultConfig;
}

// 保存配置文件
function saveConfig(config) {
  try {
    // 确保用户数据目录存在
    const userDataDir = app.getPath("userData");
    if (!fs.existsSync(userDataDir)) {
      fs.mkdirSync(userDataDir, { recursive: true });
    }

    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
    // console.log("Config saved successfully:", config);
    return true;
  } catch (error) {
    // console.error("Failed to save config file:", error);
    return false;
  }
}

// 创建主窗口
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
    icon: path.join(__dirname, "build/icons/app-icon.ico"), // 使用build/icons下的图标
    title: "Coffee Machine IoT Client",
    show: false,
    skipTaskbar: false, // 确保在任务栏显示
  });

  mainWindow.loadFile("src/index1.html");

  // 绑定主窗口关闭事件 - 点击关闭按钮时隐藏到系统托盘
  mainWindow.on("close", (event) => {
    // 阻止默认的关闭行为
    event.preventDefault();
    // 隐藏窗口（从任务栏和屏幕上完全消失）
    mainWindow.hide();
    // console.log("Window hidden to system tray instead of closing");
  });

  // 绑定主窗口销毁事件（真正关闭时的清理）
  mainWindow.on("closed", async () => {
    // console.log("Main window closed, cleaning up...");
    cleanupAllConnections();
    await forceKillRelatedProcesses();
    mainWindow = null;
  });

  // 窗口加载完成后正常显示
  mainWindow.once("ready-to-show", async () => {
    // 程序启动时正常显示窗口和任务栏图标
    mainWindow.show();
    // console.log("Application window loaded and displayed normally");

    // 发送当前配置到渲染进程
    safeWebContentsSend("config-loaded", appConfig);
  });

  createMenu();
  // console.log("About to create tray...");
  createTray();
  // console.log("Tray creation attempt completed");
}

// 创建系统托盘
function createTray() {
  // 使用build/icons文件夹下的图标
  let iconPath = path.join(__dirname, "build/icons/app-icon.ico");

  // 检查图标文件是否存在
  if (!fs.existsSync(iconPath)) {
    // 尝试其他图标文件
    iconPath = path.join(__dirname, "build/icons/256x256.ico");
    if (!fs.existsSync(iconPath)) {
      iconPath = path.join(__dirname, "build/icons/app-icon1.ico");
      if (!fs.existsSync(iconPath)) {
        // console.error("No tray icon found in build/icons directory");
        return;
      }
    }
  }

  try {
    // console.log("Creating tray with icon:", iconPath);
    tray = new Tray(iconPath);
    // console.log("Tray created successfully");
  } catch (error) {
    //    console.error("Failed to create tray with icon:", error.message);
    return;
  }

  // 设置托盘提示文本
  tray.setToolTip("Coffee Machine IoT Client");

  // 创建托盘右键菜单
  const contextMenu = Menu.buildFromTemplate([
    {
      label: "显示主窗口",
      click: () => {
        if (mainWindow) {
          if (mainWindow.isMinimized()) {
            mainWindow.restore();
          }
          mainWindow.show();
          mainWindow.focus();
          // 确保窗口在任务栏显示
          mainWindow.setSkipTaskbar(false);
        }
      },
    },
    {
      label: "隐藏窗口",
      click: () => {
        if (mainWindow) {
          // 隐藏窗口，从任务栏和屏幕上完全消失
          mainWindow.hide();
        }
      },
    },
    {
      type: "separator",
    },
    {
      label: "退出程序",
      click: async () => {
        // console.log("Tray exit clicked, starting cleanup and force kill...");
        cleanupAllConnections();
        await forceKillRelatedProcesses();
        app.quit();
      },
    },
  ]);

  // 设置托盘右键菜单
  tray.setContextMenu(contextMenu);
  // console.log("Tray context menu set successfully");

  // 双击托盘图标显示窗口
  tray.on("double-click", () => {
    // console.log("Tray double-clicked");
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        // 如果窗口可见，则隐藏到托盘
        mainWindow.hide();
      } else {
        // 如果窗口隐藏，则显示并恢复到任务栏
        if (mainWindow.isMinimized()) {
          mainWindow.restore();
        }
        mainWindow.show();
        mainWindow.focus();
        mainWindow.setSkipTaskbar(false);
      }
    }
  });

  // 添加右键点击事件（备用）
  tray.on("right-click", () => {
    // console.log("Tray right-clicked");
    tray.popUpContextMenu();
  });

  // console.log("Tray setup completed successfully");
}




ipcMain.handle("save-config", async (event, newConfig) => {
  try {
    appConfig = { ...appConfig, ...newConfig };
    const success = saveConfig(appConfig);

    if (success) {
      // 通知渲染进程配置已更新
      safeWebContentsSend("config-updated", appConfig);
      return { success: true, config: appConfig };
    } else {
      return { success: false, error: "Failed to save configuration" };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
});

ipcMain.handle("reset-config", async () => {
  try {
    appConfig = { ...defaultConfig };
    const success = saveConfig(appConfig);

    if (success) {
      safeWebContentsSend("config-updated", appConfig);
      return { success: true, config: appConfig };
    } else {
      return { success: false, error: "Failed to reset configuration" };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 安全发送消息到渲染进程的函数
function safeWebContentsSend(channel, data) {
  if (mainWindow && mainWindow.webContents && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, data);
  }
}

// 强制终止相关进程的函数
function forceKillRelatedProcesses() {
  return new Promise((resolve) => {
    // console.log("Force killing related processes...");

    // 终止 coffeeIot.exe 进程
    exec("taskkill /f /im coffeeIot.exe", (error, stdout, stderr) => {
      if (error) {
        // console.log(
        //   "coffeeIot.exe process not found or already terminated:",
        //   error.message
        // );
      } else {
        // console.log("coffeeIot.exe process terminated:", stdout);
      }
    });

    // 终止当前应用的所有相关进程
    const appName = path.basename(process.execPath, ".exe");
    exec(`taskkill /f /im ${appName}.exe`, (error, stdout, stderr) => {
      if (error) {
        // console.log(`${appName}.exe process termination error:`, error.message);
      } else {
        // console.log(`${appName}.exe process terminated:`, stdout);
      }

      // 给一点时间让进程完全终止
      setTimeout(resolve, 500);
    });
  });
}

// 清理所有连接和后台进程的函数
function cleanupAllConnections() {
  // console.log("Cleaning up all connections and background processes...");

  // 清理系统托盘
  if (tray) {
    // console.log("Destroying system tray...");
    tray.destroy();
    tray = null;
  }

  // console.log("All connections and background processes cleaned up");
}

// 单实例应用程序锁定
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  // 如果获取锁失败，说明已经有一个实例在运行，退出当前实例
  // console.log("Another instance is already running, exiting...");
  app.quit();
} else {
  // 当有第二个实例尝试启动时，聚焦到第一个实例的窗口
  app.on("second-instance", (event, commandLine, workingDirectory) => {
    // console.log("Second instance detected, focusing main window...");
    // 如果窗口存在，显示并聚焦
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      if (!mainWindow.isVisible()) {
        mainWindow.show();
        mainWindow.setSkipTaskbar(false);
      }
      mainWindow.focus();
    }
  });

  //自启动
  app.setLoginItemSettings({
    openAtLogin: true,
    path: path.join(process.resourcesPath, "runIot.bat"),
  });

  // 应用事件
  app.whenReady().then(() => {
    // 启动时立即检查更新
    const hasUpdate = checkForUpdatesOnStartup();

    // 如果有更新，应用会立即退出并安装，不会执行后续代码
    if (hasUpdate) {
      return; // 有更新时直接返回，不创建窗口
    }

    // 没有更新时，正常启动应用
    createWindow();
  });
}

// 窗口关闭事件处理
app.on("window-all-closed", async () => {
  // console.log("All windows closed, cleaning up...");
  cleanupAllConnections();
  await forceKillRelatedProcesses();

  if (process.platform !== "darwin") {
    app.quit();
  }
});

// 应用即将退出事件处理
app.on("before-quit", async (event) => {
  // console.log("Application is about to quit, cleaning up...");

  // 执行清理并退出
  event.preventDefault(); // 阻止默认退出行为

  cleanupAllConnections();
  await forceKillRelatedProcesses();

  // 完成清理后真正退出
  app.exit(0);
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Add this function after the createWindow function (around line 100)
ipcMain.handle("show-save-dialog", async (event, options) => {
  const defaultOptions = {
    title: "保存文件",
    buttonLabel: "保存",
    filters: [{ name: "JSON 文件", extensions: ["json"] }],
    properties: ["createDirectory", "showOverwriteConfirmation"],
  };
  const result = await dialog.showSaveDialog(mainWindow, {
    ...defaultOptions,
    ...(options || {}),
  });
  return result; // { canceled, filePath }
});

// 保存文件到指定路径
ipcMain.handle("save-file", async (event, { filePath, content }) => {
  try {
    if (!filePath) return { success: false, error: "无效的文件路径" };
    fs.writeFileSync(filePath, content, "utf8");
    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// 创建应用菜单
function createMenu() {
  const template = [
    {
      label: "File",
      submenu: [
        {
          label: "Settings",
          accelerator: "CmdOrCtrl+,",
          click: () => {
            // 发送打开设置窗口的消息
            safeWebContentsSend("open-settings");
          },
        },
        {
          type: "separator",
        },
        {
          label: "Exit",
          accelerator: "CmdOrCtrl+Q",
          click: async () => {
            // 真正退出程序，先清理连接再强制终止所有相关进程
            // console.log(
            //   "Exit menu clicked, starting cleanup and force kill..."
            // );
            cleanupAllConnections();
            await forceKillRelatedProcesses();
            app.quit();
          },
        },
      ],
    },
    {
      label: "View",
      submenu: [
        {
          label: "Reload",
          accelerator: "F5",
          click: () => {
            mainWindow.reload();
          },
        },
        {
          label: "Developer Tools",
          accelerator: "F12",
          click: () => {
            mainWindow.webContents.toggleDevTools();
          },
        },
      ],
    },
    {
      label: "Help",
      submenu: [
        {
          label: "About",
          click: () => {
            const { dialog } = require("electron");
            dialog.showMessageBox(mainWindow, {
              type: "info",
              title: "About",
              message: "Coffee Machine IoT Client",
              detail: `Version: 1.0.0\nConfig file: ${configPath}`,
            });
          },
        },
      ],
    },
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

// 获取当前配置
ipcMain.handle("get-config", async () => {
  return appConfig;
});



