# 抽签应用网络数据存储 API 文档

## 1. 概述

本文档定义了抽签应用网络数据存储的API接口规范，用于实现数据的云端同步和持久化存储。

## 2. API 基础信息

- **基础URL**: `https://api.example.com/draw-app`
- **内容类型**: `application/json`
- **认证方式**: 可选（根据部署环境决定是否需要用户认证）

## 3. API 接口列表

### 3.1 获取应用数据

**接口**: `GET /data`

**功能**: 从服务器获取所有应用数据

**请求参数**: 无

**响应示例**: 
```json
{
  "companyGroups": {
    "default": {
      "name": "默认分组",
      "companies": ["公司A", "公司B", "公司C"]
    },
    "group1": {
      "name": "测试分组1",
      "companies": ["公司D", "公司E"]
    }
  },
  "currentGroup": "default",
  "drawHistory": [
    {
      "timestamp": "2024-01-01T12:00:00Z",
      "projectName": "测试项目",
      "results": ["公司A", "公司C"],
      "groupId": "default"
    }
  ],
  "isDarkMode": false,
  "lastUpdated": "2024-01-01T12:00:00Z"
}
```

### 3.2 保存应用数据

**接口**: `POST /data`

**功能**: 将应用数据保存到服务器

**请求体示例**: 
```json
{
  "companyGroups": {
    "default": {
      "name": "默认分组",
      "companies": ["公司A", "公司B", "公司C"]
    }
  },
  "currentGroup": "default",
  "drawHistory": [
    {
      "timestamp": "2024-01-01T12:00:00Z",
      "projectName": "测试项目",
      "results": ["公司A"],
      "groupId": "default"
    }
  ],
  "isDarkMode": false,
  "lastUpdated": "2024-01-01T12:00:00Z"
}
```

**响应示例**: 
```json
{
  "success": true,
  "message": "数据保存成功",
  "savedAt": "2024-01-01T12:00:00Z"
}
```

### 3.3 获取特定分组数据

**接口**: `GET /data/groups/:groupId`

**功能**: 获取特定分组的数据

**路径参数**:
- `groupId`: 分组ID

**响应示例**: 
```json
{
  "groupId": "default",
  "groupData": {
    "name": "默认分组",
    "companies": ["公司A", "公司B", "公司C"]
  }
}
```

### 3.4 保存特定分组数据

**接口**: `POST /data/groups/:groupId`

**功能**: 保存特定分组的数据

**路径参数**:
- `groupId`: 分组ID

**请求体示例**: 
```json
{
  "name": "默认分组",
  "companies": ["公司A", "公司B", "公司C", "公司D"]
}
```

**响应示例**: 
```json
{
  "success": true,
  "message": "分组数据保存成功",
  "groupId": "default"
}
```

### 3.5 获取抽签历史

**接口**: `GET /data/history`

**功能**: 获取抽签历史记录

**查询参数** (可选):
- `limit`: 限制返回记录数量
- `groupId`: 按分组筛选

**响应示例**: 
```json
{
  "history": [
    {
      "timestamp": "2024-01-01T12:00:00Z",
      "projectName": "测试项目",
      "results": ["公司A", "公司C"],
      "groupId": "default"
    },
    {
      "timestamp": "2024-01-01T11:00:00Z",
      "projectName": "另一个项目",
      "results": ["公司B"],
      "groupId": "default"
    }
  ],
  "total": 2
}
```

## 4. 数据模型

### 4.1 公司分组数据结构

```javascript
{
  "companyGroups": {
    "[groupId]": {
      "name": "分组名称",
      "companies": ["公司1", "公司2", ...]
    }
  }
}
```

### 4.2 抽签历史记录结构

```javascript
{
  "drawHistory": [
    {
      "timestamp": "ISO时间戳",
      "projectName": "项目名称",
      "results": ["中选公司1", "中选公司2", ...],
      "groupId": "分组ID"
    }
  ]
}
```

## 5. 错误处理

API可能返回的错误状态码:

| 状态码 | 描述 | 示例响应 |
|--------|------|----------|
| 400 | 请求参数错误 | `{"error": "Invalid request parameters"}` |
| 401 | 未授权访问 | `{"error": "Unauthorized"}` |
| 403 | 禁止访问 | `{"error": "Forbidden"}` |
| 404 | 资源不存在 | `{"error": "Resource not found"}` |
| 500 | 服务器内部错误 | `{"error": "Internal server error"}` |

## 6. 部署建议

### 6.1 后端实现

服务器端可以使用任何支持RESTful API的技术栈实现，例如：
- Node.js + Express
- Python + Flask/Django
- Java + Spring Boot
- PHP + Laravel

### 6.2 数据存储

可以使用以下数据库存储数据：
- MongoDB (适合存储JSON格式数据)
- MySQL/PostgreSQL (关系型数据库)
- SQLite (轻量级选项)

### 6.3 安全性考虑

- 实现适当的认证机制
- 添加请求频率限制
- 使用HTTPS加密传输
- 对敏感数据进行加密存储
- 实现数据备份机制

## 7. 前端集成说明

前端通过 `network-storage.js` 模块与API进行交互，自动处理数据同步、离线支持和错误重试等功能。

## 8. 示例后端代码（Node.js + Express）

```javascript
// 简单的Express服务器示例
const express = require('express');
const cors = require('cors');
const app = express();
const PORT = process.env.PORT || 3000;

// 中间件
app.use(cors());
app.use(express.json());

// 简单的数据存储（实际应用中应使用数据库）
let appData = {
  companyGroups: {},
  currentGroup: 'default',
  drawHistory: [],
  isDarkMode: false
};

// API路由

// 获取所有数据
app.get('/draw-app/data', (req, res) => {
  res.json(appData);
});

// 保存所有数据
app.post('/draw-app/data', (req, res) => {
  try {
    appData = req.body;
    appData.lastUpdated = new Date().toISOString();
    res.json({
      success: true,
      message: '数据保存成功',
      savedAt: appData.lastUpdated
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// 获取特定分组数据
app.get('/draw-app/data/groups/:groupId', (req, res) => {
  const { groupId } = req.params;
  const groupData = appData.companyGroups[groupId];
  
  if (!groupData) {
    return res.status(404).json({ error: 'Group not found' });
  }
  
  res.json({
    groupId,
    groupData
  });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`服务器运行在 http://localhost:${PORT}`);
});
```