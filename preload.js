const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // WebSocket相关
  connectWebSocket: (url) => ipcRenderer.invoke('connect-websocket', url),
  disconnectWebSocket: () => ipcRenderer.invoke('disconnect-websocket'),
  sendMessage: (message) => ipcRenderer.invoke('send-message', message),
  getConnectionStatus: () => ipcRenderer.invoke('get-connection-status'),
  // 扫描局域网WebSocket
  scanWebSocketCandidates: () => ipcRenderer.invoke('scan-websocket-candidates'),
  
  // 配置相关
  getConfig: () => ipcRenderer.invoke('get-config'),
  saveConfig: (config) => ipcRenderer.invoke('save-config', config),
  resetConfig: () => ipcRenderer.invoke('reset-config'),
  
  // MQTT相关
  connectMQTT: () => ipcRenderer.invoke('connect-mqtt'),
  disconnectMQTT: () => ipcRenderer.invoke('disconnect-mqtt'),
  getMQTTStatus: () => ipcRenderer.invoke('get-mqtt-status'),
  publishMQTTMessage: (message) => ipcRenderer.invoke('publish-mqtt-message', message),
  
  // 事件监听
  onWebSocketStatus: (callback) => {
    ipcRenderer.on('websocket-status', (event, data) => callback(data));
  },
  onWebSocketMessage: (callback) => {
    ipcRenderer.on('websocket-message', (event, message) => callback(message));
  },
  onWebSocketError: (callback) => {
    ipcRenderer.on('websocket-error', (event, error) => callback(error));
  },
  onWebSocketTextMessage: (callback) => {
    ipcRenderer.on('websocket-text-message', (event, message) => callback(message));
  },
  onConfigLoaded: (callback) => {
    ipcRenderer.on('config-loaded', (event, config) => callback(config));
  },
  onConfigUpdated: (callback) => {
    ipcRenderer.on('config-updated', (event, config) => callback(config));
  },
  onMQTTStatus: (callback) => {
    ipcRenderer.on('mqtt-status', (event, data) => callback(data));
  },
  onMQTTError: (callback) => {
    ipcRenderer.on('mqtt-error', (event, error) => callback(error));
  },
  onMQTTMessageSent: (callback) => {
    ipcRenderer.on('mqtt-message-sent', (event, data) => callback(data));
  },
  
  // 系统保存对话框
  showSaveDialog: (options) => ipcRenderer.invoke('show-save-dialog', options),
  // 保存文件
  saveFile: (filePath, content) => ipcRenderer.invoke('save-file', { filePath, content }),
  
  // 移除监听器
  removeAllListeners: () => {
    ipcRenderer.removeAllListeners('websocket-status');
    ipcRenderer.removeAllListeners('websocket-message');
    ipcRenderer.removeAllListeners('websocket-error');
    ipcRenderer.removeAllListeners('websocket-text-message');
    ipcRenderer.removeAllListeners('config-loaded');
    ipcRenderer.removeAllListeners('config-updated');
    ipcRenderer.removeAllListeners('mqtt-status');
    ipcRenderer.removeAllListeners('mqtt-error');
    ipcRenderer.removeAllListeners('mqtt-message-sent');
  }
});