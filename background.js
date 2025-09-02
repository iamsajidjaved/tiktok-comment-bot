class TikTokAutomationBackground {
    constructor() {
        this.isRunning = false;
        this.currentTabId = null;
        this.automationData = null;
        this.currentIndex = 0;
        this.processedUrls = [];
        
        this.init();
    }
    
    init() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
        });
    }
    
    async handleMessage(message, sender, sendResponse) {
        switch (message.action) {
            case 'startAutomation':
                await this.startAutomation(message.data);
                break;
                
            case 'stopAutomation':
                this.stopAutomation();
                break;
                
            case 'commentPosted':
                await this.handleCommentPosted(message.success, message.url);
                break;
                
            case 'navigationComplete':
                await this.handleNavigationComplete();
                break;
        }
    }
    
    async startAutomation(data) {
        this.isRunning = true;
        this.automationData = data;
        this.currentIndex = 0;
        this.processedUrls = [];
        
        // Get the active tab
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tabs.length === 0) {
            this.sendMessage('automationError', { error: 'No active tab found' });
            return;
        }
        
        this.currentTabId = tabs[0].id;
        
        // Check if we're on TikTok
        if (!tabs[0].url.includes('tiktok.com')) {
            this.sendMessage('automationError', { error: 'Please navigate to TikTok.com first' });
            return;
        }
        
        this.processNextUrl();
    }
    
    stopAutomation() {
        this.isRunning = false;
        this.currentTabId = null;
        this.automationData = null;
        this.currentIndex = 0;
        this.processedUrls = [];
    }
    
    async processNextUrl() {
        if (!this.isRunning || this.currentIndex >= this.automationData.urls.length) {
            // Automation complete
            const remainingUrls = this.automationData.urls.filter(url => !this.processedUrls.includes(url));
            this.sendMessage('automationComplete', { remainingUrls });
            this.stopAutomation();
            return;
        }
        
        const currentUrl = this.automationData.urls[this.currentIndex];
        this.sendMessage('updateStatus', { 
            status: `Navigating to video ${this.currentIndex + 1}...`, 
            type: 'active' 
        });
        this.sendMessage('updateProgress', { 
            current: this.currentIndex, 
            total: this.automationData.urls.length 
        });
        
        try {
            // Navigate to the URL
            await chrome.tabs.update(this.currentTabId, { url: currentUrl });
            
            // Wait a bit for navigation to complete
            setTimeout(() => {
                this.sendMessageToContent('startCommentProcess', {
                    comment: this.automationData.comment,
                    url: currentUrl
                });
            }, 3000);
            
        } catch (error) {
            console.error('Navigation error:', error);
            this.sendMessage('automationError', { error: 'Failed to navigate to URL' });
        }
    }
    
    async handleCommentPosted(success, url) {
        if (success) {
            this.processedUrls.push(url);
            this.sendMessage('updateStatus', { 
                status: `Comment posted successfully! Waiting before next video...`, 
                type: 'success' 
            });
        } else {
            this.sendMessage('updateStatus', { 
                status: `Failed to post comment. Moving to next video...`, 
                type: 'error' 
            });
        }
        
        // Wait random delay before next URL
        const delay = this.getRandomDelay();
        this.sendMessage('updateStatus', { 
            status: `Waiting ${delay} seconds before next video...`, 
            type: 'active' 
        });
        
        setTimeout(() => {
            this.currentIndex++;
            this.processNextUrl();
        }, delay * 1000);
    }
    
    getRandomDelay() {
        // Add null check to prevent TypeError
        if (!this.automationData) {
            return 5; // Default delay if data not available
        }
        
        const min = this.automationData.minDelay;
        const max = this.automationData.maxDelay;
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
    
    sendMessage(action, data = {}) {
        chrome.runtime.sendMessage({ action, ...data });
    }
    
    async sendMessageToContent(action, data = {}) {
        try {
            await chrome.tabs.sendMessage(this.currentTabId, { action, ...data });
        } catch (error) {
            console.error('Error sending message to content script:', error);
        }
    }
}

// Initialize background script
new TikTokAutomationBackground();
