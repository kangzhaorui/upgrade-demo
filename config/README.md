# API配置文件说明

本目录包含应用程序的API配置文件，用于统一管理不同环境下的API地址。

## 文件结构

```
config/
├── api-config.js     # 主配置文件
└── README.md         # 说明文档
```

## 配置文件说明

### api-config.js

主要的API配置文件，支持以下功能：

1. **多环境支持**：dev（开发）、test（测试）、prod（生产）
2. **多API类型**：设备API、商品API、认证API等
3. **动态配置**：根据 `NODE_ENV` 环境变量自动选择配置

### 配置结构

```javascript
{
  dev: {
    deviceApiUrl: 'https://oapi-gateway.shpr.top',
    productApiUrl: 'https://product-api-dev.shpr.top',
    authApiUrl: 'https://auth-api-dev.shpr.top',
    websocketUrl: 'ws://10.10.2.88:8000/ws'
  },
  test: {
    // 测试环境配置
  },
  prod: {
    // 生产环境配置
  }
}
```

## 使用方法

### 1. 基本使用

```javascript
const apiConfig = require('./config/api-config');

// 获取当前环境
console.log(apiConfig.environment); // 'dev', 'test', 'prod'

// 获取特定API地址
const deviceApi = apiConfig.getApiUrl('device');
const productApi = apiConfig.getApiUrl('product');
const authApi = apiConfig.getApiUrl('auth');
```

### 2. 获取完整端点

```javascript
// 获取完整的API端点地址
const tokenEndpoint = apiConfig.getEndpoint('device', '/iot-service/device/genToken/123456');
// 结果: https://oapi-gateway.shpr.top/iot-service/device/genToken/123456

const loginEndpoint = apiConfig.getEndpoint('auth', '/api/auth/login');
// 结果: https://auth-api-dev.shpr.top/api/auth/login
```

### 3. 直接访问配置

```javascript
// 直接访问当前环境的配置
console.log(apiConfig.deviceApiUrl);
console.log(apiConfig.websocketUrl);
```

## 环境变量

通过设置 `NODE_ENV` 环境变量来切换不同的配置：

```bash
# 开发环境
NODE_ENV=dev npm start

# 测试环境
NODE_ENV=test npm start

# 生产环境
NODE_ENV=prod npm start
```

## 添加新的API类型

如果需要添加新的API类型（如订单API），请按以下步骤操作：

1. 在 `api-config.js` 的每个环境配置中添加新的API地址：

```javascript
dev: {
  deviceApiUrl: 'https://oapi-gateway.shpr.top',
  productApiUrl: 'https://product-api-dev.shpr.top',
  authApiUrl: 'https://auth-api-dev.shpr.top',
  orderApiUrl: 'https://order-api-dev.shpr.top', // 新增
  websocketUrl: 'ws://10.10.2.88:8000/ws'
}
```

2. 在代码中使用：

```javascript
const orderApi = apiConfig.getApiUrl('order');
const orderEndpoint = apiConfig.getEndpoint('order', '/api/orders');
```

## 注意事项

1. **环境一致性**：确保所有环境的API类型保持一致
2. **URL格式**：API地址不要以 `/` 结尾
3. **路径格式**：端点路径建议以 `/` 开头
4. **配置验证**：建议在应用启动时验证配置的完整性

## 示例代码

查看 `examples/api-usage-example.js` 文件获取更多使用示例。