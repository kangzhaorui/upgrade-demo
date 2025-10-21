/**
 * API配置使用示例
 * 展示如何在不同模块中使用统一的API配置
 */

const apiConfig = require('../config/api-config');

// 示例1: 获取设备相关API
function getDeviceToken() {
  const deviceApiUrl = apiConfig.getApiUrl('device');
  const tokenEndpoint = apiConfig.getEndpoint('device', '/iot-service/device/genToken/' + Date.now());
  
  console.log('设备API地址:', deviceApiUrl);
  console.log('Token获取端点:', tokenEndpoint);
  
  // 这里可以进行实际的API调用
  // return fetch(tokenEndpoint);
}

// 示例2: 获取商品相关API
function getProductList() {
  const productApiUrl = apiConfig.getApiUrl('product');
  const productListEndpoint = apiConfig.getEndpoint('product', '/api/products');
  
  console.log('商品API地址:', productApiUrl);
  console.log('商品列表端点:', productListEndpoint);
  
  // 这里可以进行实际的API调用
  // return fetch(productListEndpoint);
}

// 示例3: 用户认证相关API
function userLogin(username, password) {
  const authApiUrl = apiConfig.getApiUrl('auth');
  const loginEndpoint = apiConfig.getEndpoint('auth', '/api/auth/login');
  
  console.log('认证API地址:', authApiUrl);
  console.log('登录端点:', loginEndpoint);
  
  // 这里可以进行实际的API调用
  // return fetch(loginEndpoint, {
  //   method: 'POST',
  //   headers: { 'Content-Type': 'application/json' },
  //   body: JSON.stringify({ username, password })
  // });
}

// 示例4: WebSocket连接
function connectWebSocket() {
  const websocketUrl = apiConfig.websocketUrl;
  
  console.log('WebSocket地址:', websocketUrl);
  
  // 这里可以进行实际的WebSocket连接
  // const ws = new WebSocket(websocketUrl);
  // return ws;
}

// 示例5: 获取当前环境信息
function getCurrentEnvironment() {
  console.log('当前环境:', apiConfig.environment);
  console.log('所有配置:', {
    deviceApiUrl: apiConfig.deviceApiUrl,
    productApiUrl: apiConfig.productApiUrl,
    authApiUrl: apiConfig.authApiUrl,
    websocketUrl: apiConfig.websocketUrl
  });
}

// 导出示例函数
module.exports = {
  getDeviceToken,
  getProductList,
  userLogin,
  connectWebSocket,
  getCurrentEnvironment
};

// 如果直接运行此文件，则执行示例
if (require.main === module) {
  console.log('=== API配置使用示例 ===');
  getCurrentEnvironment();
  console.log('\n=== 设备API示例 ===');
  getDeviceToken();
  console.log('\n=== 商品API示例 ===');
  getProductList();
  console.log('\n=== 认证API示例 ===');
  userLogin('testuser', 'testpass');
  console.log('\n=== WebSocket示例 ===');
  connectWebSocket();
}