/**
 * API配置文件
 * 统一管理所有API地址，支持不同环境配置
 */

// 获取当前环境
const environment = process.env.NODE_ENV || 'dev';

// 不同环境的API配置
const apiConfigs = {
  dev: {
    // 设备相关API
    deviceApiUrl: 'https://oapi-gateway.shpr.top',
    // 商品相关API（示例）
    productApiUrl: 'https://product-api-dev.shpr.top',
    // 用户登录相关API（示例）
    authApiUrl: 'https://auth-api-dev.shpr.top',
    // WebSocket地址
    websocketUrl: 'ws://10.10.2.88:8000/ws'
  },
  test: {
    // 设备相关API
    deviceApiUrl: 'https://oapi-gateway-test.shpr.top',
    // 商品相关API（示例）
    productApiUrl: 'https://product-api-test.shpr.top',
    // 用户登录相关API（示例）
    authApiUrl: 'https://auth-api-test.shpr.top',
    // WebSocket地址
    websocketUrl: 'ws://test-ws.shpr.top:8000/ws'
  },
  prod: {
    // 设备相关API
    deviceApiUrl: 'https://oapi-gateway.shpr.top',
    // 商品相关API（示例）
    productApiUrl: 'https://product-api.shpr.top',
    // 用户登录相关API（示例）
    authApiUrl: 'https://auth-api.shpr.top',
    // WebSocket地址
    websocketUrl: 'ws://ws.shpr.top:8000/ws'
  }
};

// 获取当前环境的配置
const currentConfig = apiConfigs[environment] || apiConfigs.dev;

// 导出配置
module.exports = {
  // 当前环境
  environment,
  // 当前环境的所有API配置
  ...currentConfig,
  // 获取特定API地址的方法
  getApiUrl: (apiType) => {
    return currentConfig[`${apiType}ApiUrl`] || currentConfig.deviceApiUrl;
  },
  // 获取完整的API端点地址
  getEndpoint: (apiType, path) => {
    const baseUrl = currentConfig[`${apiType}ApiUrl`] || currentConfig.deviceApiUrl;
    return `${baseUrl}${path.startsWith('/') ? path : '/' + path}`;
  },
  // 所有环境配置（用于调试）
  allConfigs: apiConfigs
};

// 打印当前配置信息（仅在开发环境）
if (environment === 'dev') {
  console.log('API Config loaded:', {
    environment,
    deviceApiUrl: currentConfig.deviceApiUrl,
    productApiUrl: currentConfig.productApiUrl,
    authApiUrl: currentConfig.authApiUrl,
    websocketUrl: currentConfig.websocketUrl
  });
}