class CoffeeMachineClient {
    constructor() {
        this.messages = [];
        this.mqttMessages = [];
        this.messageCount = 0; // WebSocket
        this.mqttMessageCount = 0;
        this.connectionStartTime = null;
        this.connectionTimer = null;
        
        this.initializeElements();
        this.bindEvents();
        this.setupWebSocketListeners();
        this.setupConfigListeners();
        this.setupMQTTListeners();   // 监听MQTT事件
        this.checkInitialConnectionStatus();
        this.initMQTTStatus(); // 首次拉取MQTT状态
        this.loadMessageTemplates();
        this.initConfigToUI();
    }

    async checkInitialConnectionStatus() {
        try {
            const status = await window.electronAPI.getConnectionStatus();
            console.log('Initial connection status:', status);
            this.updateConnectionStatus(status.connected, status.connected ? `已连接到 ${status.url}` : '未连接');
        } catch (error) {
            console.error('获取连接状态失败:', error);
            this.updateConnectionStatus(false, '状态检查失败');
        }
    }

    initializeElements() {
        // 基本元素
        this.urlInput = document.getElementById('websocket-url');
        this.connectBtn = document.getElementById('connect-btn');
        this.disconnectBtn = document.getElementById('disconnect-btn');
        this.sendBtn = document.getElementById('send-message');
        this.statusIndicator = document.getElementById('status-indicator');
        this.statusText = document.getElementById('status-text');
        this.messageCountEl = document.getElementById('message-count');
        this.mqttMessageCountEl = document.getElementById('mqtt-message-count');
        this.connectionTimeEl = document.getElementById('connection-time');
        this.lastMessageTimeEl = document.getElementById('last-message-time');

        // WebSocket 消息区域元素
        this.messageDisplay = document.getElementById('websocket-message-display');
        this.clearWsBtn = document.getElementById('clear-websocket-messages');
        this.exportWsBtn = document.getElementById('export-websocket-messages');

        // MQTT 控件与消息区域
        this.mqttStatusText = document.getElementById('mqtt-status-text');
        this.mqttConnectBtn = document.getElementById('mqtt-connect-btn');
        this.mqttDisconnectBtn = document.getElementById('mqtt-disconnect-btn');
        this.mqttTopicInput = document.getElementById('mqtt-topic');
        this.mqttQosSelect = document.getElementById('mqtt-qos');
        this.mqttPublishInput = document.getElementById('mqtt-payload');
        this.mqttPublishBtn = document.getElementById('mqtt-publish-btn');
        this.mqttBrokerUrlInput = document.getElementById('mqtt-broker-url');
        this.mqttClientIdInput = document.getElementById('mqtt-client-id');
        this.mqttPasswordInput = document.getElementById('mqtt-password');
        this.autoConnectMqttCheckbox = document.getElementById('auto-connect-mqtt');
        this.mqttMessageDisplay = document.getElementById('mqtt-message-display');
        this.clearMqttBtn = document.getElementById('clear-mqtt-messages');
        this.exportMqttBtn = document.getElementById('export-mqtt-messages');

        // WebSocket 自动连接checkbox
        this.autoConnectWsCheckbox = document.getElementById('auto-connect-ws');

        // 模态框
        this.modal = document.getElementById('message-modal');
        this.messageDetail = document.getElementById('message-detail');
        this.modalCloseBtn = document.querySelector('.modal-close');

        // 发送
        this.messageInput = document.getElementById('message-input');
        this.formatBtn = document.getElementById('format-json');
        // 扫描按钮
        this.scanWsBtn = document.getElementById('scan-ws-btn');
    }

    bindEvents() {
        // WebSocket按钮
        if (this.connectBtn) this.connectBtn.addEventListener('click', () => this.connect());
        if (this.disconnectBtn) this.disconnectBtn.addEventListener('click', () => this.disconnect());

        // 清理/导出 WS
        if (this.clearWsBtn) this.clearWsBtn.addEventListener('click', () => this.clearMessages());
        if (this.exportWsBtn) this.exportWsBtn.addEventListener('click', () => this.exportMessages());

        // MQTT 交互事件（元素存在时才绑定）
        if (this.mqttConnectBtn) this.mqttConnectBtn.addEventListener('click', () => this.connectMQTT());
        if (this.mqttDisconnectBtn) this.mqttDisconnectBtn.addEventListener('click', () => this.disconnectMQTT());
        if (this.mqttPublishBtn) this.mqttPublishBtn.addEventListener('click', () => this.publishMQTT());
        if (this.mqttTopicInput) this.mqttTopicInput.addEventListener('change', () => this.syncMQTTConfig());
        if (this.mqttQosSelect) this.mqttQosSelect.addEventListener('change', () => this.syncMQTTConfig());
        if (this.clearMqttBtn) this.clearMqttBtn.addEventListener('click', () => this.clearMQTTMessages());
        if (this.exportMqttBtn) this.exportMqttBtn.addEventListener('click', () => this.exportMQTTMessages());

        // 新增配置控件事件
        if (this.autoConnectWsCheckbox) this.autoConnectWsCheckbox.addEventListener('change', () => this.syncConfig());
        if (this.urlInput) this.urlInput.addEventListener('blur', () => this.syncConfig());
        if (this.mqttBrokerUrlInput) this.mqttBrokerUrlInput.addEventListener('blur', () => this.syncConfig());
        if (this.mqttClientIdInput) this.mqttClientIdInput.addEventListener('blur', () => this.syncConfig());
        if (this.mqttPasswordInput) this.mqttPasswordInput.addEventListener('blur', () => this.syncConfig());
        if (this.autoConnectMqttCheckbox) this.autoConnectMqttCheckbox.addEventListener('change', () => this.syncConfig());

        // 模态
        if (this.modalCloseBtn) this.modalCloseBtn.addEventListener('click', () => this.closeModal());

        // 发送
        if (this.formatBtn) this.formatBtn.addEventListener('click', () => this.formatJSON());
        if (this.sendBtn) this.sendBtn.addEventListener('click', () => this.sendMessage());
        if (this.scanWsBtn) this.scanWsBtn.addEventListener('click', () => this.scanAndFillWs());
    }

    setupWebSocketListeners() {
        // 监听WebSocket消息
        window.electronAPI.onWebSocketMessage((message) => {
            this.handleMessage(message);
        });
        
        // 监听连接状态
        window.electronAPI.onWebSocketStatus((status) => {
            this.updateConnectionStatus(status.connected, status.message);
        });
        
        // 监听错误
        window.electronAPI.onWebSocketError((error) => {
            this.handleError(error);
        });
        
        // 监听文本消息
        window.electronAPI.onWebSocketTextMessage((message) => {
            this.handleTextMessage(message);
        });
    }

    handleTextMessage(message) {
        const messageObj = {
            id: Date.now() + Math.random(),
            timestamp: new Date(message.timestamp || Date.now()),
            type: 'Text',
            data: { content: message.content },
            raw: message.content
        };
        
        this.messages.unshift(messageObj);
        this.messageCount++;
        this.updateMessageDisplay();
        this.updateStatusBar();
        this.showNotification(`收到文本消息: ${message.content.substring(0, 30)}...`, 'info');
    }

    async connect() {
        const url = this.urlInput.value.trim();
        if (!url) {
            this.showNotification('请输入WebSocket地址', 'error');
            return;
        }
        
        this.connectBtn.disabled = true;
        this.connectBtn.textContent = '连接中...';
        
        try {
            await window.electronAPI.connectWebSocket(url);
            // 连接成功后保存当前配置并设置自动连接
            await this.syncConfig({ setAutoConnectWs: true });
        } catch (error) {
            this.showNotification('连接失败: ' + error.message, 'error');
            this.connectBtn.disabled = false;
            this.connectBtn.textContent = '连接';
        }
    }

    async disconnect() {
        try {
            await window.electronAPI.disconnectWebSocket();
        } catch (error) {
            this.showNotification('断开连接失败: ' + error.message, 'error');
        }
    }

    updateConnectionStatus(connected, message) {
        this.isConnected = connected;
        
        if (connected) {
            this.statusIndicator.className = 'status-indicator connected';
            this.statusText.textContent = '已连接';
            this.connectBtn.disabled = true;
            this.connectBtn.textContent = '已连接';
            this.disconnectBtn.disabled = false;
            this.sendBtn.disabled = false;
            this.connectionStartTime = new Date();
            if (this.connectionTimer) clearInterval(this.connectionTimer); // 清理旧计时器
            this.startConnectionTimer();
        } else {
            this.statusIndicator.className = 'status-indicator disconnected';
            this.statusText.textContent = '未连接';
            this.connectBtn.disabled = false;
            this.connectBtn.textContent = '连接';
            this.disconnectBtn.disabled = true;
            this.sendBtn.disabled = true;
            this.connectionStartTime = null;
            if (this.connectionTimer) clearInterval(this.connectionTimer); // 清理计时器
            this.connectionTimeEl.textContent = '连接时间: --';
        }
        
        if (message) {
            this.showNotification(message, connected ? 'success' : 'warning');
        }
    }

    startConnectionTimer() {
        if (!this.connectionStartTime) return;
        const updateTime = () => {
            if (!this.isConnected || !this.connectionStartTime) return;
            const duration = Date.now() - this.connectionStartTime.getTime();
            const seconds = Math.floor(duration / 1000) % 60;
            const minutes = Math.floor(duration / 60000) % 60;
            const hours = Math.floor(duration / 3600000);
            const timeStr = hours > 0 
                ? `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
                : `${minutes}:${seconds.toString().padStart(2, '0')}`;
            this.connectionTimeEl.textContent = `连接时间: ${timeStr}`;
        };
        updateTime();
        this.connectionTimer = setInterval(updateTime, 1000);
    }

    handleMessage(message) {
        const messageObj = {
            id: Date.now() + Math.random(),
            timestamp: new Date(),
            type: message.type || 'Unknown',
            data: message,
            raw: JSON.stringify(message, null, 2)
        };
        
        this.messages.unshift(messageObj);
        this.messageCount++;
        if (this.messages.length > 1000) {
            this.messages = this.messages.slice(0, 1000);
        }
        this.updateMessageDisplay();
        this.updateStatusBar();
        this.showNotification(`收到 ${message.type} 消息`, 'info');
    }

    handleError(error) {
        console.error('WebSocket错误:', error);
        this.showNotification('WebSocket错误: ' + error.error, 'error');
    }

    updateMessageDisplay() {
        if (!this.messageDisplay) return;
        if (this.messages.length === 0) {
            this.messageDisplay.innerHTML = `
                <div class="no-messages">
                    <span class="icon">📡</span>
                    <p>等待WebSocket消息...</p>
                </div>
            `;
            return;
        }
        
        const messagesHtml = this.messages.map(msg => `
            <div class="message-item" data-id="${msg.id}">
                <div class="message-header">
                    <span class="message-type">${msg.type}</span>
                    <span class="message-time">${this.formatTime(msg.timestamp)}</span>
                </div>
                <div class="message-preview">${this.getMessagePreview(msg.data)}</div>
            </div>
        `).join('');
        
        this.messageDisplay.innerHTML = messagesHtml;
        
        // 绑定点击事件
        this.messageDisplay.querySelectorAll('.message-item').forEach(item => {
            item.addEventListener('click', () => {
                const messageId = item.dataset.id;
                const message = this.messages.find(m => m.id == messageId);
                if (message) {
                    this.showMessageDetail(message);
                }
            });
        });
    }

    updateMQTTMessageDisplay() {
        if (!this.mqttMessageDisplay) return;
        if (this.mqttMessages.length === 0) {
            this.mqttMessageDisplay.innerHTML = `
                <div class="no-messages">
                    <span class="icon">📨</span>
                    <p>等待MQTT消息...</p>
                </div>
            `;
            return;
        }
        const messagesHtml = this.mqttMessages.map(msg => `
            <div class="message-item" data-id="${msg.id}">
                <div class="message-header">
                    <span class="message-type">${msg.type}</span>
                    <span class="message-time">${this.formatTime(msg.timestamp)}</span>
                </div>
                <div class="message-preview">${this.getMessagePreview(msg.data)}</div>
            </div>
        `).join('');
        this.mqttMessageDisplay.innerHTML = messagesHtml;
        this.mqttMessageDisplay.querySelectorAll('.message-item').forEach(item => {
            item.addEventListener('click', () => {
                const messageId = item.dataset.id;
                const message = this.mqttMessages.find(m => m.id == messageId);
                if (message) this.showMessageDetail(message);
            });
        });
    }

    getMessagePreview(data) {
        const preview = JSON.stringify(data);
        return preview.length > 100 ? preview.substring(0, 100) + '...' : preview;
    }

    showMessageDetail(message) {
        this.messageDetail.textContent = message.raw;
        this.modal.classList.add('show');
    }

    closeModal() {
        this.modal.classList.remove('show');
    }

    async sendMessage() {
        const messageText = this.messageInput.value.trim();
        if (!messageText) {
            this.showNotification('请输入消息内容', 'warning');
            return;
        }
        
        try {
            const message = JSON.parse(messageText);
            const result = await window.electronAPI.sendMessage(message);
            
            if (result.success) {
                this.showNotification('消息发送成功', 'success');
                // 可选：清空输入框或添加到发送历史
            } else {
                this.showNotification('发送失败: ' + result.error, 'error');
            }
        } catch (error) {
            this.showNotification('JSON格式错误: ' + error.message, 'error');
        }
    }

    formatJSON() {
        try {
            const json = JSON.parse(this.messageInput.value);
            this.messageInput.value = JSON.stringify(json, null, 2);
            this.showNotification('JSON格式化成功', 'success');
        } catch (error) {
            this.showNotification('JSON格式错误: ' + error.message, 'error');
        }
    }

    validateJSON() {
        try {
            JSON.parse(this.messageInput.value);
            this.messageInput.style.borderColor = '#52c41a';
            this.sendBtn.disabled = !this.isConnected;
        } catch (error) {
            this.messageInput.style.borderColor = '#ff4d4f';
            this.sendBtn.disabled = true;
        }
    }

    loadTemplate(templateType) {
        const templates = {
            ping: {
                type: 'Ping',
                heartbeat: 'client_ping_' + Date.now()
            },
            status: {
                type: 'GetStatus',
                requestId: 'status_' + Date.now()
            },
            custom: {
                type: 'CustomMessage',
                data: {
                    // 自定义数据
                }
            }
        };
        
        const template = templates[templateType];
        if (template) {
            this.messageInput.value = JSON.stringify(template, null, 2);
            this.validateJSON();
        }
    }

    loadMessageTemplates() {
        // 加载默认模板
        this.loadTemplate('ping');
    }

    clearMessages() {
        this.messages = [];
        this.messageCount = 0;
        this.updateMessageDisplay();
        this.updateStatusBar();
        this.showNotification('消息已清空', 'info');
    }

    exportMessages() {
        if (this.messages.length === 0) {
            this.showNotification('没有消息可导出', 'warning');
            return;
        }
        const exportData = {
            exportTime: new Date().toISOString(),
            messageCount: this.messages.length,
            messages: this.messages.map(msg => ({
                timestamp: msg.timestamp.toISOString(),
                type: msg.type,
                data: msg.data
            }))
        };
        // 改为系统保存对话框
        window.electronAPI.showSaveDialog({
            title: '导出消息日志',
            defaultPath: `coffee-machine-messages-${new Date().toISOString().split('T')[0]}.json`,
            filters: [{ name: 'JSON 文件', extensions: ['json'] }]
        }).then(async (result) => {
            if (result.canceled || !result.filePath) return;
            const content = JSON.stringify(exportData, null, 2);
            const res = await window.electronAPI.saveFile(result.filePath, content);
            if (res && res.success) {
                this.showNotification('消息导出成功', 'success');
            } else {
                this.showNotification('导出失败: ' + (res.error || '未知错误'), 'error');
            }
        });
    }

    clearMQTTMessages() {
        this.mqttMessages = [];
        this.mqttMessageCount = 0;
        this.updateMQTTMessageDisplay();
        this.updateStatusBar();
        this.showNotification('已清空MQTT消息', 'info');
    }

    exportMQTTMessages() {
        if (!this.mqttMessages || this.mqttMessages.length === 0) {
            this.showNotification('没有MQTT消息可导出', 'warning');
            return;
        }
        const exportData = {
            exportTime: new Date().toISOString(),
            messageCount: this.mqttMessages.length,
            messages: this.mqttMessages.map(m => ({ id: m.id, timestamp: m.timestamp, type: m.type, data: m.data }))
        };
        const content = JSON.stringify(exportData, null, 2);
        window.electronAPI.showSaveDialog({
            title: '导出MQTT消息日志',
            defaultPath: `mqtt-messages-${new Date().toISOString().split('T')[0]}.json`,
            filters: [{ name: 'JSON 文件', extensions: ['json'] }]
        }).then(async (result) => {
            if (!result.canceled && result.filePath) {
                await window.electronAPI.saveFile(result.filePath, content);
                this.showNotification('MQTT消息日志已导出', 'success');
            }
        });
    }

    updateStatusBar() {
        if (this.messageCountEl) this.messageCountEl.textContent = `WebSocket消息: ${this.messageCount}`;
        if (this.mqttMessageCountEl) this.mqttMessageCountEl.textContent = `MQTT消息: ${this.mqttMessageCount}`;
        // 计算最近一条消息时间（WS/MQTT 二者中较新者）
        const lastWs = this.messages && this.messages[0] ? this.messages[0].timestamp : null;
        const lastMqtt = this.mqttMessages && this.mqttMessages[0] ? this.mqttMessages[0].timestamp : null;
        let latest = null;
        if (lastWs && lastMqtt) {
            latest = new Date(lastWs) > new Date(lastMqtt) ? lastWs : lastMqtt;
        } else {
            latest = lastWs || lastMqtt;
        }
        if (this.lastMessageTimeEl) {
            this.lastMessageTimeEl.textContent = latest ? `最后消息: ${this.formatTime(new Date(latest))}` : '最后消息: --';
        }
    }



    formatTime(date) {
        return date.toLocaleTimeString('zh-CN', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    }

    showNotification(message, type = 'info') {
        // 简单的通知实现，可以替换为更复杂的通知系统
        console.log(`[${type.toUpperCase()}] ${message}`);
        
        // 可以在这里添加更复杂的通知UI
        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 12px 20px;
            background: ${type === 'success' ? '#52c41a' : type === 'error' ? '#ff4d4f' : type === 'warning' ? '#faad14' : '#1890ff'};
            color: white;
            border-radius: 6px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.2);
            z-index: 1001;
            animation: slideIn 0.3s ease;
        `;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease';
            setTimeout(() => {
                notification.remove();
            }, 300);
        }, 3000);
    }

    // 配置监听器
    setupConfigListeners() {
        window.electronAPI.onConfigLoaded((config) => {
            this.fillConfigToUI(config);
        });
        
        window.electronAPI.onConfigUpdated((config) => {
            this.fillConfigToUI(config);
        });
    }

    // 首次拉取配置并填充UI
    async initConfigToUI() {
        try {
            const config = await window.electronAPI.getConfig();
            this.fillConfigToUI(config);
        } catch (error) {
            console.error('加载配置失败:', error);
        }
    }

    // 填充配置到UI
    fillConfigToUI(config) {
        if (config) {
            if (this.urlInput && typeof config.websocketUrl === 'string') {
                this.urlInput.value = config.websocketUrl;
            }
            if (this.autoConnectWsCheckbox && typeof config.autoConnect === 'boolean') {
                this.autoConnectWsCheckbox.checked = config.autoConnect;
            }
        }
        if (config && config.mqtt) {
            if (this.mqttTopicInput) this.mqttTopicInput.value = config.mqtt.topic || '';
            if (this.mqttQosSelect) this.mqttQosSelect.value = config.mqtt.qos || 1;
            if (this.mqttBrokerUrlInput) this.mqttBrokerUrlInput.value = config.mqtt.brokerUrl || '';
            if (this.mqttClientIdInput) this.mqttClientIdInput.value = config.mqtt.clientId || '';
            if (this.mqttPasswordInput) this.mqttPasswordInput.value = config.mqtt.password || '';
            if (this.autoConnectMqttCheckbox && typeof config.mqtt.autoConnect === 'boolean') {
                this.autoConnectMqttCheckbox.checked = config.mqtt.autoConnect;
            }
        }
    }

    // MQTT 监听器
    setupMQTTListeners() {
        window.electronAPI.onMQTTStatus((data) => {
            this.updateMQTTStatus(data.connected, data.message);
        });
        
        window.electronAPI.onMQTTError((error) => {
            this.showNotification('MQTT错误: ' + error.error, 'error');
        });
        
        window.electronAPI.onMQTTMessageSent((data) => {
            // 将已发布成功的消息也记录到MQTT消息面板
            const msg = {
                id: Date.now() + Math.random(),
                timestamp: new Date(),
                type: 'Publish',
                data: data,
                raw: JSON.stringify(data, null, 2)
            };
            this.mqttMessages.unshift(msg);
            this.mqttMessageCount++;
            if (this.mqttMessages.length > 1000) this.mqttMessages = this.mqttMessages.slice(0, 1000);
            this.updateMQTTMessageDisplay();
            this.updateStatusBar();
        });
    }

    // 首次拉取MQTT状态
    async initMQTTStatus() {
        try {
            const status = await window.electronAPI.getMQTTStatus();
            this.updateMQTTStatus(status.connected);
            if (status.config) {
                this.fillConfigToUI({ mqtt: status.config });
            }
        } catch (error) {
            console.error('获取MQTT状态失败:', error);
        }
    }

    // 更新MQTT状态显示
    updateMQTTStatus(connected, message) {
        if (!this.mqttStatusText) return;
        
        this.mqttStatusText.textContent = connected ? '已连接' : '未连接';
        this.mqttStatusText.className = `mqtt-status-text ${connected ? 'connected' : 'disconnected'}`;
        
        if (this.mqttConnectBtn && this.mqttDisconnectBtn) {
            this.mqttConnectBtn.disabled = connected;
            this.mqttDisconnectBtn.disabled = !connected;
        }
        
        if (message) {
            this.showNotification(message, connected ? 'success' : 'warning');
        }
    }

    // 连接MQTT
    async connectMQTT() {
        try {
            await window.electronAPI.connectMQTT();
        } catch (error) {
            this.showNotification('MQTT连接失败: ' + error.message, 'error');
        }
    }

    // 断开MQTT
    async disconnectMQTT() {
        try {
            await window.electronAPI.disconnectMQTT();
        } catch (error) {
            this.showNotification('MQTT断开失败: ' + error.message, 'error');
        }
    }

    // 发布MQTT消息
    async publishMQTT() {
        if (!this.mqttPublishInput) return;
        const payload = this.mqttPublishInput.value.trim();
        if (!payload) {
            this.showNotification('请输入要发布的消息', 'warning');
            return;
        }
        
        try {
            const message = JSON.parse(payload);
            const result = await window.electronAPI.publishMQTTMessage(message);
            if (result.success) {
                this.showNotification('MQTT消息发布成功', 'success');
            } else {
                this.showNotification('MQTT消息发布失败', 'error');
            }
        } catch (error) {
            this.showNotification('JSON格式错误: ' + error.message, 'error');
        }
    }

    // 同步MQTT配置
    async syncMQTTConfig() {
        if (!this.mqttTopicInput || !this.mqttQosSelect) return;
        
        try {
            const config = await window.electronAPI.getConfig();
            const newConfig = {
                ...config,
                mqtt: {
                    ...config.mqtt,
                    topic: this.mqttTopicInput.value,
                    qos: parseInt(this.mqttQosSelect.value)
                }
            };
            await window.electronAPI.saveConfig(newConfig);
        } catch (error) {
            console.error('保存MQTT配置失败:', error);
        }
    }

    // 同步整体配置（WS + MQTT）
    async syncConfig(options = {}) {
        try {
            const config = await window.electronAPI.getConfig();
            const newConfig = {
                ...config,
                websocketUrl: this.urlInput ? this.urlInput.value.trim() : config.websocketUrl,
                autoConnect: options.setAutoConnectWs ? true : (this.autoConnectWsCheckbox ? this.autoConnectWsCheckbox.checked : config.autoConnect),
                mqtt: {
                    ...config.mqtt,
                    brokerUrl: this.mqttBrokerUrlInput ? this.mqttBrokerUrlInput.value.trim() : (config.mqtt && config.mqtt.brokerUrl),
                    clientId: this.mqttClientIdInput ? this.mqttClientIdInput.value.trim() : (config.mqtt && config.mqtt.clientId),
                    password: this.mqttPasswordInput ? this.mqttPasswordInput.value : (config.mqtt && config.mqtt.password),
                    autoConnect: this.autoConnectMqttCheckbox ? this.autoConnectMqttCheckbox.checked : (config.mqtt && config.mqtt.autoConnect),
                    topic: this.mqttTopicInput ? this.mqttTopicInput.value : (config.mqtt && config.mqtt.topic),
                    qos: this.mqttQosSelect ? parseInt(this.mqttQosSelect.value) : (config.mqtt && config.mqtt.qos)
                }
            };
            await window.electronAPI.saveConfig(newConfig);
            // 如果勾选自动连接MQTT且有broker地址，尝试连接
            if (newConfig.mqtt && newConfig.mqtt.autoConnect && newConfig.mqtt.brokerUrl) {
                await window.electronAPI.connectMQTT();
            }
        } catch (error) {
            console.error('保存整体配置失败:', error);
        }
    }

    async scanAndFillWs() {
        if (!this.scanWsBtn) return;
        this.scanWsBtn.disabled = true;
        const originalText = this.scanWsBtn.textContent;
        this.scanWsBtn.textContent = '扫描中...';
        try {
            const res = await window.electronAPI.scanWebSocketCandidates();
            if (!res || !res.success) {
                this.showNotification('扫描失败: ' + (res && res.error ? res.error : '未知错误'), 'error');
                return;
            }
            const urls = res.urls || [];
            if (urls.length === 0) {
                this.showNotification('未发现可用的WebSocket服务', 'warning');
                return;
            }
            // 简单策略：如果只有一个，直接填入；如果多个，弹出选择
            if (urls.length === 1) {
                this.urlInput.value = urls[0];
                await this.syncConfig();
                this.showNotification('已填入: ' + urls[0], 'success');
            } else {
                const choice = await this.pickFromList(urls, '选择一个WebSocket地址');
                if (choice) {
                    this.urlInput.value = choice;
                    await this.syncConfig();
                    this.showNotification('已填入: ' + choice, 'success');
                }
            }
        } catch (e) {
            this.showNotification('扫描异常: ' + e.message, 'error');
        } finally {
            this.scanWsBtn.disabled = false;
            this.scanWsBtn.textContent = originalText;
        }
    }

    // 简易选择器（无需依赖UI库）
    async pickFromList(items, title = '请选择') {
        return new Promise((resolve) => {
            // 创建对话框
            const overlay = document.createElement('div');
            overlay.style.position = 'fixed';
            overlay.style.inset = '0';
            overlay.style.background = 'rgba(0,0,0,0.35)';
            overlay.style.display = 'flex';
            overlay.style.alignItems = 'center';
            overlay.style.justifyContent = 'center';

            const box = document.createElement('div');
            box.style.background = '#fff';
            box.style.borderRadius = '8px';
            box.style.width = '520px';
            box.style.maxWidth = '90vw';
            box.style.maxHeight = '70vh';
            box.style.overflow = 'auto';
            box.style.boxShadow = '0 10px 24px rgba(0,0,0,0.2)';

            const header = document.createElement('div');
            header.style.padding = '12px 16px';
            header.style.borderBottom = '1px solid #f0f0f0';
            header.style.fontWeight = '600';
            header.textContent = title;

            const list = document.createElement('div');
            list.style.padding = '8px';
            items.forEach((url) => {
                const item = document.createElement('div');
                item.textContent = url;
                item.style.padding = '10px 12px';
                item.style.borderRadius = '6px';
                item.style.cursor = 'pointer';
                item.style.userSelect = 'none';
                item.style.border = '1px solid #f0f0f0';
                item.style.margin = '6px 0';
                item.addEventListener('mouseenter', () => {
                    item.style.background = '#fafafa';
                });
                item.addEventListener('mouseleave', () => {
                    item.style.background = '#fff';
                });
                item.addEventListener('click', () => {
                    document.body.removeChild(overlay);
                    resolve(url);
                });
                list.appendChild(item);
            });

            const footer = document.createElement('div');
            footer.style.padding = '12px 16px';
            footer.style.borderTop = '1px solid #f0f0f0';
            footer.style.textAlign = 'right';
            const cancel = document.createElement('button');
            cancel.className = 'btn btn-secondary';
            cancel.textContent = '取消';
            cancel.addEventListener('click', () => {
                document.body.removeChild(overlay);
                resolve(null);
            });
            footer.appendChild(cancel);

            box.appendChild(header);
            box.appendChild(list);
            box.appendChild(footer);
            overlay.appendChild(box);
            document.body.appendChild(overlay);
        });
    }
}

// 注入通知动画样式（保持原样）
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// 启动
document.addEventListener('DOMContentLoaded', () => {
    window.client = new CoffeeMachineClient();
});