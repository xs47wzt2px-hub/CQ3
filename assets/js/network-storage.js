// 网络数据存储服务 - 支持将抽签应用数据保存到远程服务器

// 配置信息
const NetworkStorageConfig = {
    // API基础URL（实际使用时需要替换为真实的后端API地址）
    apiBaseUrl: 'https://api.example.com/draw-app',
    // 启用网络存储（可以通过配置启用/禁用）
    enabled: true,
    // 同步间隔（毫秒）
    syncInterval: 30000, // 30秒自动同步一次
    // 重试次数
    retryCount: 3,
    // 重试间隔（毫秒）
    retryInterval: 1000,
    // 请求超时时间（毫秒）
    timeout: 10000,
    // 指数退避因子
    retryBackoffFactor: 2
};

// 网络存储服务类
class NetworkStorageService {
    constructor() {
        this.isOnline = navigator.onLine;
        this.syncTimer = null;
        this.pendingChanges = false;
        this.lastSyncTime = null;
        this.saveStatus = 'idle'; // idle, saving, success, error
        
        // 绑定网络状态变化事件
        this.bindNetworkEvents();
    }
    
    // 绑定网络状态变化事件
    bindNetworkEvents() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            console.log('网络已连接，尝试同步数据...');
            if (this.pendingChanges) {
                this.syncData();
            }
        });
        
        window.addEventListener('offline', () => {
            this.isOnline = false;
            console.log('网络已断开，将在重新连接后同步数据');
        });
    }
    
    // 初始化网络存储服务
    init() {
        if (!NetworkStorageConfig.enabled) {
            console.log('网络存储功能已禁用');
            return;
        }
        
        // 启动自动同步
        this.startAutoSync();
        
        // 尝试从服务器加载数据
        this.loadFromServer()
            .then(data => {
                if (data) {
                    console.log('成功从服务器加载数据');
                    this.applyServerData(data);
                }
            })
            .catch(error => {
                console.warn('从服务器加载数据失败，使用本地数据:', error);
            });
    }
    
    // 启动自动同步
    startAutoSync() {
        if (this.syncTimer) {
            clearInterval(this.syncTimer);
        }
        
        this.syncTimer = setInterval(() => {
            if (this.isOnline && this.pendingChanges) {
                this.syncData();
            }
        }, NetworkStorageConfig.syncInterval);
    }
    
    // 停止自动同步
    stopAutoSync() {
        if (this.syncTimer) {
            clearInterval(this.syncTimer);
            this.syncTimer = null;
        }
    }
    
    // 从服务器加载数据
    async loadFromServer() {
        if (!this.isOnline || !NetworkStorageConfig.enabled) {
            return null;
        }
        
        try {
            const url = `${NetworkStorageConfig.apiBaseUrl}/data`;
            const response = await this.fetchWithRetry(url, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error(`HTTP错误! 状态: ${response.status}`);
            }
            
            return await response.json();
        } catch (error) {
            console.error('从服务器加载数据失败:', error);
            throw error;
        }
    }
    
    // 保存数据到服务器
    async saveToServer(data) {
        if (!this.isOnline || !NetworkStorageConfig.enabled) {
            this.pendingChanges = true;
            this.notifyStatusChange();
            return false;
        }
        
        try {
            this.saveStatus = 'saving';
            this.notifyStatusChange();
            
            const url = `${NetworkStorageConfig.apiBaseUrl}/data`;
            const response = await this.fetchWithRetry(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });
            
            if (!response.ok) {
                throw new Error(`HTTP错误! 状态: ${response.status}`);
            }
            
            // 获取并记录服务器响应
            const responseData = await response.json();
            
            this.pendingChanges = false;
            this.lastSyncTime = new Date();
            this.saveStatus = 'success';
            this.notifyStatusChange();
            
            console.log('数据成功保存到服务器', responseData);
            return true;
        } catch (error) {
            console.error('保存数据到服务器失败:', error);
            this.pendingChanges = true;
            this.saveStatus = 'error';
            this.notifyStatusChange();
            return false;
        }
    }
    
    // 同步数据
    async syncData() {
        if (!NetworkStorageConfig.enabled) {
            return false;
        }
        
        try {
            // 从localStorage获取当前数据
            const data = this.collectCurrentData();
            return await this.saveToServer(data);
        } catch (error) {
            console.error('同步数据失败:', error);
            this.pendingChanges = true;
            this.saveStatus = 'error';
            this.notifyStatusChange();
            return false;
        }
    }
    
    // 手动同步数据
    async sync() {
        if (!NetworkStorageConfig.enabled) {
            throw new Error('网络存储功能已禁用');
        }
        
        // 如果正在同步中，返回提示
        if (this.saveStatus === 'saving') {
            return { success: true, message: '已有同步任务在进行中' };
        }
        
        try {
            // 更新状态为同步中
            this.saveStatus = 'saving';
            this.notifyStatusChange();
            
            console.log('开始手动同步数据');
            
            // 先尝试从服务器获取最新数据
            try {
                const serverData = await this.loadFromServer();
                if (serverData) {
                    // 比较服务器数据与本地数据的最后更新时间
                    const localData = this.collectCurrentData();
                    const serverTime = new Date(serverData.lastUpdated || 0);
                    const localTime = new Date(localData.lastUpdated || 0);
                    
                    // 如果服务器数据更新，则应用到本地
                    if (serverTime > localTime) {
                        this.applyServerData(serverData);
                        console.log('已从服务器获取并应用最新数据');
                    }
                }
            } catch (loadError) {
                console.warn('从服务器获取数据失败，但继续保存本地数据:', loadError);
                // 不抛出异常，继续尝试保存本地数据
            }
            
            // 保存本地数据到服务器
            const saveResult = await this.syncData();
            
            if (saveResult) {
                this.saveStatus = 'success';
                this.notifyStatusChange();
                return { success: true, message: '数据同步成功' };
            } else {
                this.saveStatus = 'error';
                this.notifyStatusChange();
                return { success: false, message: '数据同步失败' };
            }
        } catch (error) {
            console.error('手动同步失败:', error);
            this.saveStatus = 'error';
            this.pendingChanges = true;
            this.notifyStatusChange();
            throw error;
        }
    }
    
    // 收集当前应用数据
    collectCurrentData() {
        try {
            const companyGroups = localStorage.getItem('companyGroups');
            const currentGroup = localStorage.getItem('currentGroup');
            const drawHistory = localStorage.getItem('drawHistory');
            const isDarkMode = localStorage.getItem('isDarkMode');
            
            return {
                companyGroups: companyGroups ? JSON.parse(companyGroups) : {},
                currentGroup: currentGroup || 'default',
                drawHistory: drawHistory ? JSON.parse(drawHistory) : [],
                isDarkMode: isDarkMode === 'true',
                lastUpdated: new Date().toISOString()
            };
        } catch (error) {
            console.error('收集数据失败:', error);
            return {
                companyGroups: {},
                currentGroup: 'default',
                drawHistory: [],
                isDarkMode: false,
                lastUpdated: new Date().toISOString()
            };
        }
    }
    
    // 应用服务器数据到本地
    applyServerData(serverData) {
        if (!serverData || typeof serverData !== 'object') {
            return;
        }
        
        try {
            // 更新localStorage
            if (serverData.companyGroups) {
                localStorage.setItem('companyGroups', JSON.stringify(serverData.companyGroups));
            }
            
            if (serverData.currentGroup) {
                localStorage.setItem('currentGroup', serverData.currentGroup);
            }
            
            if (Array.isArray(serverData.drawHistory)) {
                localStorage.setItem('drawHistory', JSON.stringify(serverData.drawHistory));
            }
            
            if (typeof serverData.isDarkMode === 'boolean') {
                localStorage.setItem('isDarkMode', serverData.isDarkMode ? 'true' : 'false');
            }
            
            // 通知应用数据已更新
            this.notifyDataUpdate();
            
        } catch (error) {
            console.error('应用服务器数据失败:', error);
        }
    }
    
    // 带重试的fetch请求
    async fetchWithRetry(url, options, retries = 0) {
        try {
            // 设置超时
            const timeoutPromise = new Promise((_, reject) => 
                setTimeout(() => reject(new Error('请求超时')), NetworkStorageConfig.timeout)
            );
            
            // 使用Promise.race来处理超时
            const response = await Promise.race([fetch(url, options), timeoutPromise]);
            return response;
        } catch (error) {
            if (retries < NetworkStorageConfig.retryCount) {
                // 使用指数退避策略
                const delay = NetworkStorageConfig.retryInterval * 
                    Math.pow(NetworkStorageConfig.retryBackoffFactor, retries);
                
                console.warn(`请求失败，${delay}ms后重试(${retries + 1}/${NetworkStorageConfig.retryCount})...`);
                await this.sleep(delay);
                return this.fetchWithRetry(url, options, retries + 1);
            }
            throw error;
        }
    }
    
    // 延时函数
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    // 通知数据更新
    notifyDataUpdate() {
        // 创建并触发自定义事件
        const event = new CustomEvent('network-storage:data-updated');
        window.dispatchEvent(event);
    }
    
    // 通知状态变化
    notifyStatusChange() {
        // 创建并触发自定义事件
        const event = new CustomEvent('network-storage:status-changed', {
            detail: {
                status: this.saveStatus,
                isOnline: this.isOnline,
                pendingChanges: this.pendingChanges,
                lastSyncTime: this.lastSyncTime
            }
        });
        window.dispatchEvent(event);
    }
    
    // 手动触发保存
    triggerSave() {
        this.pendingChanges = true;
        return this.syncData();
    }
    
    // 获取当前状态
    getStatus() {
        return {
            status: this.saveStatus,
            isOnline: this.isOnline,
            pendingChanges: this.pendingChanges,
            lastSyncTime: this.lastSyncTime
        };
    }
    
    // 销毁服务
    destroy() {
        this.stopAutoSync();
        window.removeEventListener('online', null);
        window.removeEventListener('offline', null);
    }
}

// 创建全局实例
const networkStorage = new NetworkStorageService();

// 导出服务实例（如果支持模块化）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = networkStorage;
}

// 如果不支持模块化，则添加到全局对象
globalThis.networkStorage = networkStorage;

// 为了兼容性，同时设置到window对象
window.networkStorage = networkStorage;

// 简单的API接口模拟实现（用于演示，实际部署时应替换为真实后端）
class ApiMock {
    static async mockFetch(url, options) {
        console.log('模拟API请求:', url, options);
        
        // 模拟网络延迟
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // 模拟成功响应
        return {
            ok: true,
            async json() {
                return {
                    message: '成功',
                    timestamp: new Date().toISOString()
                };
            }
        };
    }
}

// 当页面加载完成后初始化网络存储服务
document.addEventListener('DOMContentLoaded', () => {
    networkStorage.init();
});