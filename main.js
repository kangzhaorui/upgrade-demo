const { app, BrowserWindow, ipcMain, Menu, dialog, Tray } = require("electron");
const path = require("path");
const fs = require("fs");
const WebSocket = require("ws");
const mqtt = require("mqtt"); // 添加MQTT库
const https = require("https"); // 添加https模块用于API请求
const { exec } = require("child_process"); // 添加子进程模块用于终止进程
const { scanWebSocketCandidates } = require(path.join(
  __dirname,
  "src",
  "js",
  "lanScanner"
));
const apiConfig = require(path.join(__dirname, "config", "api-config"));
const { checkForUpdatesOnStartup } = require(path.join(__dirname, "updater")); // 引入自动更新模块

// 禁用GPU加速
app.disableHardwareAcceleration();

let mainWindow;
let tray = null; // 系统托盘
let ws = null;
let mqttClient = null; // 添加MQTT客户端变量
let isConnected = false;
let isMqttConnected = false; // 添加MQTT连接状态
let heartbeatInterval = null; // 心跳定时器

// 配置文件路径
const configPath = path.join(app.getPath("userData"), "config.json");

// 默认配置 - 添加MQTT配置
const defaultConfig = {
  websocketUrl: "",
  autoConnect: false,
  reconnectInterval: 5000,
  // 添加MQTT配置
  mqtt: {
    brokerUrl: "tcp://172.35.65.17:1883", // MQTT服务器地址
    clientId: "hsayi-5F-franke",
    password:
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJoc2F5aS01Ri1mcmFua2UiLCJpYXQiOjE3NTUwNjc5OTUsImV4cCI6MTc1NTE1NDM5NX0.HpMYdU-1_Z7_9YWnZtlvEzQqCkfQ6EnUdbcE6FBbvMM",
    //password: '202508111807', // MQTT密码
    topic: "hsayi/device/data", // 发布主题
    qos: 1, // 消息质量等级
    autoConnect: true, // 改为true以启用消息转发
  },
};

// 心跳机制函数
function startHeartbeat() {
  // 清除之前的心跳定时器（如果存在）
  stopHeartbeat();

  // 每10分钟发送一次心跳（600000毫秒）
  heartbeatInterval = setInterval(() => {
    if (isConnected && ws && ws.readyState === WebSocket.OPEN) {
      const heartbeatMessage = {
        type: "Ping",
        heartbeat: Date.now().toString(),
      };

      try {
        ws.send(JSON.stringify(heartbeatMessage));
        // console.log("Heartbeat sent:", heartbeatMessage);
      } catch (error) {
        // console.error("Failed to send heartbeat:", error);
      }
    }
  }, 600000); // 10分钟 = 600000毫秒

  // console.log("Heartbeat mechanism started");
}

function stopHeartbeat() {
  if (heartbeatInterval) {
    clearInterval(heartbeatInterval);
    heartbeatInterval = null;
    // console.log("Heartbeat mechanism stopped");
  }
}

// 获取服务端token的函数
async function fetchTokenFromServer() {
  return new Promise((resolve, reject) => {
    // 生成精确到秒的时间戳
    const timestamp = Math.floor(Date.now() / 1000).toString();
    // 使用API配置文件中的设备API地址
    const apiBaseUrl = apiConfig.getApiUrl("device");
    const apiUrl = `${apiBaseUrl}/iot-service/device/genToken/${timestamp}`;

    // console.log("Environment:", process.env.NODE_ENV || "default");
    // console.log("API Base URL:", apiBaseUrl);

    // console.log("Fetching token from:", apiUrl);

    https
      .get(apiUrl, (res) => {
        let data = "";

        res.on("data", (chunk) => {
          data += chunk;
        });

        res.on("end", () => {
          try {
            const response = JSON.parse(data);
            if (response.code === 200 && response.data) {
              // console.log("Token fetched successfully");
              resolve(response.data);
            } else {
              console.error("Token fetch failed:", response);
              reject(new Error("Token not found in response"));
            }
          } catch (error) {
            // console.error("Failed to parse token response:", error);
            reject(error);
          }
        });
      })
      .on("error", (error) => {
        console.error("Token fetch request failed:", error);
        reject(error);
      });
  });
}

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
  // console.log("Using default config, waiting for user input WebSocket URL");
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

    // 启动时获取token并更新配置
    try {
      const token = await fetchTokenFromServer();
      if (token) {
        appConfig.mqtt.password = token;
        saveConfig(appConfig);
        // console.log("Token updated successfully in config");
      }
    } catch (error) {
      // console.error("Failed to fetch token on startup:", error);
      // 如果获取token失败，继续使用现有配置
    }

    // 发送当前配置到渲染进程
    safeWebContentsSend("config-loaded", appConfig);

    // 自动连接MQTT（如果配置允许）
    if (appConfig.mqtt.autoConnect && appConfig.mqtt.brokerUrl) {
      setTimeout(() => {
        // console.log("Starting auto-connect to MQTT:", appConfig.mqtt.brokerUrl);
        connectMQTT();
      }, 1000);
    }

    // 只有在配置允许自动连接且URL有效时才自动连接WebSocket
    if (
      appConfig.autoConnect &&
      appConfig.websocketUrl &&
      appConfig.websocketUrl.trim() !== ""
    ) {
      setTimeout(() => {
        // console.log(
        //   "Starting auto-connect to WebSocket:",
        //   appConfig.websocketUrl
        // );
        connectWebSocket(appConfig.websocketUrl);
      }, 2000);
    } else {
      // console.log(
      //   "Waiting for user to input WebSocket URL and connect manually"
      // );
      safeWebContentsSend("websocket-status", {
        connected: false,
        message: "请输入WebSocket服务器地址并点击连接",
      });
    }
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
      label: "连接状态",
      enabled: false,
    },
    {
      label: `WebSocket: ${isConnected ? "已连接" : "未连接"}`,
      enabled: false,
    },
    {
      label: `MQTT: ${isMqttConnected ? "已连接" : "未连接"}`,
      enabled: false,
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

// 更新托盘菜单的连接状态
function updateTrayMenu() {
  if (!tray) {
    // console.log("Tray not available for menu update");
    return;
  }

  // console.log("Updating tray menu with connection status:", {
  //   websocket: isConnected,
  //   mqtt: isMqttConnected,
  // });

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
      label: "连接状态",
      enabled: false,
    },
    {
      label: `WebSocket: ${isConnected ? "已连接" : "未连接"}`,
      enabled: false,
    },
    {
      label: `MQTT: ${isMqttConnected ? "已连接" : "未连接"}`,
      enabled: false,
    },
    {
      type: "separator",
    },
    {
      label: "退出程序",
      click: async () => {
        // console.log(
        //   "Tray exit clicked (from update), starting cleanup and force kill..."
        // );
        cleanupAllConnections();
        await forceKillRelatedProcesses();
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  // console.log("Tray menu updated successfully");
}

// WebSocket连接管理
function connectWebSocket(url) {
  // 如果没有提供URL，使用配置中的URL
  if (!url) {
    url = appConfig.websocketUrl;
  }

  // 验证URL是否有效
  if (!url || url.trim() === "") {
    const errorMsg =
      "WebSocket URL cannot be empty, please set connection address first";
    console.error(errorMsg);
    safeWebContentsSend("websocket-error", {
      error: "WebSocket URL不能为空，请先设置连接地址",
    });
    return;
  }

  try {
    // console.log("Preparing to connect to:", url);

    // 通知渲染进程开始连接
    safeWebContentsSend("websocket-status", {
      connected: false,
      message: `正在连接到 ${url}...`,
    });

    // 创建WebSocket连接，禁用SSL证书验证
    ws = new WebSocket(url, {
      rejectUnauthorized: false,
      checkServerIdentity: () => undefined,
    });

    ws.on("open", () => {
      isConnected = true;
      // console.log("WebSocket connection established:", url);
      safeWebContentsSend("websocket-status", {
        connected: true,
        message: `已连接到 ${url}`,
      });

      // 更新托盘菜单状态
      updateTrayMenu();

      // 启动心跳机制
      startHeartbeat();
    });

    ws.on("message", (data) => {
      const dataString = data.toString();

      try {
        // 尝试解析为JSON
        const message = JSON.parse(dataString);
        // console.log("JSON message received:", message);
        safeWebContentsSend("websocket-message", message);

        // 添加MQTT转发逻辑（仅对JSON消息）
        // console.log(
        //   "MQTT转发检查 - isMqttConnected:",
        //   isMqttConnected,
        //   "autoConnect:",
        //   appConfig.mqtt.autoConnect
        // );
        if (isMqttConnected && appConfig.mqtt.autoConnect) {
          // console.log("开始转发消息到MQTT:", message);
          publishToMQTT(message);
        } else {
          // console.log("未转发到MQTT - 原因:", {
          //   mqttConnected: isMqttConnected,
          //   autoConnect: appConfig.mqtt.autoConnect,
          // });
        }
      } catch (error) {
        // 如果不是JSON格式，作为普通文本消息处理
        // console.log("Text message received:", dataString);

        // 发送文本消息到渲染进程
        safeWebContentsSend("websocket-text-message", {
          type: "text",
          content: dataString,
          timestamp: new Date().toISOString(),
        });

        // 可选：也可以转发文本消息到MQTT
        if (isMqttConnected && appConfig.mqtt.autoConnect) {
          publishToMQTT({
            type: "text",
            content: dataString,
            timestamp: new Date().toISOString(),
          });
        }
      }
    });

    ws.on("close", () => {
      isConnected = false;
      // console.log("WebSocket connection closed:", url);
      safeWebContentsSend("websocket-status", {
        connected: false,
        message: "连接已断开",
      });

      // 更新托盘菜单状态
      updateTrayMenu();

      // 停止心跳机制
      stopHeartbeat();

      // 只有在配置允许且URL有效时才自动重连
      if (
        appConfig.autoConnect &&
        appConfig.websocketUrl &&
        appConfig.websocketUrl.trim() !== ""
      ) {
        setTimeout(() => {
          if (!isConnected) {
            // console.log("Attempting to reconnect to:", appConfig.websocketUrl);
            connectWebSocket(appConfig.websocketUrl);
          }
        }, appConfig.reconnectInterval);
      }
    });

    ws.on("error", (error) => {
      // console.error(
      //   "WebSocket connection error:",
      //   error.message,
      //   "Target URL:",
      //   url
      // );
      safeWebContentsSend("websocket-error", {
        error: error.message,
        url: url,
      });

      // 连接错误时也要停止心跳
      stopHeartbeat();
    });
  } catch (error) {
    // console.error("Connection failed:", error.message, "Target URL:", url);
    safeWebContentsSend("websocket-error", {
      error: error.message,
      url: url,
    });
  }
}

// IPC事件处理
ipcMain.handle("connect-websocket", async (event, url) => {
  if (!url || url.trim() === "") {
    return { success: false, error: "WebSocket URL cannot be empty" };
  }

  // 如果URL与当前配置不同，更新并保存配置
  if (url !== appConfig.websocketUrl) {
    // console.log("Updating WebSocket URL to:", url);
    appConfig.websocketUrl = url;
    appConfig.autoConnect = true; // 用户手动连接后，下次启用自动连接
    saveConfig(appConfig);
  }

  connectWebSocket(url);
  return { success: true };
});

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

  // 停止心跳机制
  stopHeartbeat();

  // 关闭WebSocket连接
  if (ws) {
    // console.log("Closing WebSocket connection...");
    ws.close();
    ws = null;
    isConnected = false;
  }

  // 关闭MQTT连接
  if (mqttClient) {
    // console.log("Closing MQTT connection...");
    mqttClient.end(true); // 强制关闭
    mqttClient = null;
    isMqttConnected = false;
  }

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
      label: "Connection",
      submenu: [
        {
          label: "Connect WebSocket",
          accelerator: "CmdOrCtrl+K",
          click: () => {
            if (!isConnected) {
              connectWebSocket(appConfig.websocketUrl);
            }
          },
        },
        {
          label: "Disconnect",
          accelerator: "CmdOrCtrl+D",
          click: () => {
            if (isConnected && ws) {
              ws.close();
            }
          },
        },
        {
          type: "separator",
        },
        {
          label: "Reconnect",
          accelerator: "CmdOrCtrl+R",
          click: () => {
            if (ws) {
              ws.close();
            }
            setTimeout(() => {
              connectWebSocket(appConfig.websocketUrl);
            }, 1000);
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
              detail: `Version: 1.0.0\nConfig file: ${configPath}\nCurrent connection: ${
                appConfig.websocketUrl || "Not set"
              }`,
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

// 获取连接状态（保留此版本）
ipcMain.handle("get-connection-status", async () => {
  return { connected: isConnected, url: appConfig.websocketUrl };
});

// 扫描局域网WebSocket候选
ipcMain.handle("scan-websocket-candidates", async () => {
  try {
    const urls = await scanWebSocketCandidates();
    return { success: true, urls };
  } catch (e) {
    console.error("Scan WebSocket candidates failed:", e);
    return { success: false, error: e.message };
  }
});

// 断开连接（保留此版本）
ipcMain.handle("disconnect-websocket", async () => {
  if (isConnected && ws) {
    ws.close();
    return { success: true };
  }
  return { success: false, error: "WebSocket未连接" };
});

// 发送消息（保留此版本）
ipcMain.handle("send-message", async (event, message) => {
  if (!isConnected || !ws) {
    return { success: false, error: "WebSocket未连接" };
  }

  try {
    const messageStr =
      typeof message === "string" ? message : JSON.stringify(message);
    ws.send(messageStr);
    // console.log("Message sent:", messageStr);
    return { success: true };
  } catch (error) {
    console.error("Failed to send message:", error);
    return { success: false, error: error.message };
  }
});

// 删除这个重复的disconnect-websocket处理器
// ipcMain.handle('disconnect-websocket', async () => {
//   if (isConnected && ws) {
//     ws.close();
//     return { success: true };
//   }
//   return { success: false, error: 'WebSocket未连接' };
// });

// 删除这个重复的get-connection-status处理器
// ipcMain.handle('get-connection-status', async () => {
//   return { connected: isConnected };
// });

// 删除这个重复的send-message处理器
// ipcMain.handle('send-message', async (event, message) => {
//   if (ws && isConnected) {
//     try {
//       ws.send(JSON.stringify(message));
//       return { success: true };
//     } catch (error) {
//       return { success: false, error: error.message };
//     }
//   }
//   return { success: false, error: '未连接到WebSocket服务器' };
// });

// 添加MQTT连接函数
function connectMQTT() {
  if (mqttClient) {
    mqttClient.end();
  }

  const mqttConfig = appConfig.mqtt;
  // console.log("Connecting to MQTT broker:", mqttConfig.brokerUrl);

  const options = {
    clientId: mqttConfig.clientId,
    clean: true,
    connectTimeout: 4000,
    reconnectPeriod: 1000,
  };

  // 优化认证信息设置：使用clientId作为username，如果有密码则传递
  if (
    (mqttConfig.clientId && mqttConfig.clientId !== "") ||
    (mqttConfig.password && mqttConfig.password !== "")
  ) {
    options.username = mqttConfig.clientId || undefined;
    options.password = mqttConfig.password || undefined;
    // console.log("MQTT auth provided:", {
    //   hasUsername: !!mqttConfig.clientId,
    //   hasPassword: !!mqttConfig.password,
    // });
  } else {
    // console.log("MQTT connecting without auth");
  }

  mqttClient = mqtt.connect(mqttConfig.brokerUrl, options);

  mqttClient.on("connect", () => {
    isMqttConnected = true;
    // console.log("MQTT connected successfully");
    safeWebContentsSend("mqtt-status", {
      connected: true,
      message: `已连接到MQTT服务器: ${mqttConfig.brokerUrl}`,
    });

    // 更新托盘菜单状态
    updateTrayMenu();
  });

  mqttClient.on("error", (error) => {
    // console.error("MQTT connection error:", error);
    safeWebContentsSend("mqtt-error", {
      error: error.message,
    });
  });

  mqttClient.on("close", () => {
    isMqttConnected = false;
    // console.log("MQTT connection closed");
    safeWebContentsSend("mqtt-status", {
      connected: false,
      message: "MQTT连接已断开",
    });

    // 更新托盘菜单状态
    updateTrayMenu();
  });
}

// 发送消息到MQTT
function publishToMQTT(message) {
  if (!mqttClient || !isMqttConnected) {
    console.warn("MQTT not connected, message not sent:", message);
    return false;
  }

  const mqttConfig = appConfig.mqtt;
  // console.log("Current MQTT topic config:", mqttConfig.topic); // 添加这行调试

  // 将WebSocket消息与deviceId包装为指定格式
  const wrappedPayload = {
    device: mqttConfig.clientId, // 使用 clientId 作为设备标识符
    msg: JSON.stringify(message), // 将原始消息序列化为字符串
  };

  mqttClient.publish(
    mqttConfig.topic,
    JSON.stringify(wrappedPayload),
    { qos: mqttConfig.qos },
    (error) => {
      if (error) {
        //  console.error("MQTT publish error:", error);
        safeWebContentsSend("mqtt-error", {
          error: "MQTT发送失败: " + error.message,
        });
      } else {
        // console.log("Message published to MQTT:", mqttConfig.topic);
        // console.log("Wrapped payload:", JSON.stringify(wrappedPayload));
        safeWebContentsSend("mqtt-message-sent", {
          topic: mqttConfig.topic,
          message: wrappedPayload,
        });
      }
    }
  );

  return true;
}

// 添加MQTT相关的IPC处理
ipcMain.handle("connect-mqtt", async () => {
  connectMQTT();
  return { success: true };
});

ipcMain.handle("disconnect-mqtt", async () => {
  if (mqttClient) {
    mqttClient.end();
    mqttClient = null;
    isMqttConnected = false;
  }
  return { success: true };
});

ipcMain.handle("get-mqtt-status", async () => {
  return {
    connected: isMqttConnected,
    config: appConfig.mqtt,
  };
});

ipcMain.handle("publish-mqtt-message", async (event, message) => {
  const success = publishToMQTT(message);
  return { success };
});
