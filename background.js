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
            return true; // Keep message channel open for async response
        });
        
        // Initialize published count from storage
        this.initializePublishedCount();
    }
    
    async initializePublishedCount() {
        try {
            // Use chrome.storage as primary for published count (more reliable)
            try {
                const result = await chrome.storage.local.get(['publishedCount']);
                const storedCount = parseInt(result.publishedCount) || 0;
                if (storedCount >= 0) {
                    this.processedUrls = new Array(storedCount).fill('processed');
                    console.log(`Initialized published count from chrome.storage: ${storedCount}`);
                    return;
                }
            } catch (error) {
                console.log('Failed to initialize from chrome.storage, trying localStorage');
            }
            
            // Fallback to localStorage if chrome.storage fails
            try {
                const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                if (tabs.length > 0 && tabs[0].url && tabs[0].url.includes('tiktok.com')) {
                    const publishedCount = await this.getFromLocalStorage('tikTokExtensionPublishedCount');
                    const storedCount = parseInt(publishedCount) || 0;
                    if (storedCount >= 0) {
                        this.processedUrls = new Array(storedCount).fill('processed');
                        console.log(`Initialized published count from localStorage: ${storedCount}`);
                    }
                }
            } catch (error) {
                console.log('Failed to initialize from localStorage');
            }
        } catch (error) {
            console.error('Error initializing published count:', error);
        }
    }
    
    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.action) {
                case 'startAutomation':
                    await this.startAutomation(message.data);
                    sendResponse({ success: true });
                    break;
                    
                case 'stopAutomation':
                    this.stopAutomation();
                    sendResponse({ success: true });
                    break;
                    
                case 'commentPosted':
                    await this.handleCommentPosted(message.success, message.url);
                    sendResponse({ success: true });
                    break;
                
                case 'removeUrlFromStorage':
                    const result = await this.removeUrlFromStorage(message.url);
                    sendResponse(result);
                    break;
                    
                case 'getNextUrl':
                    const nextUrlResult = await this.getNextUrl();
                    sendResponse(nextUrlResult);
                    break;
                    
                case 'getDelaySettings':
                    const delaySettings = await this.getDelaySettings();
                    sendResponse(delaySettings);
                    break;
                    
                case 'getAllUrls':
                    const urlsResult = await this.getAllUrls();
                    sendResponse(urlsResult);
                    break;
                    
                case 'automationComplete':
                    this.handleAutomationComplete();
                    sendResponse({ success: true });
                    break;
                    
                case 'getAutomationStatus':
                    // Check if automation should be restored from storage
                    await this.restoreAutomationStateIfNeeded();
                    sendResponse({
                        success: true,
                        isRunning: this.isRunning,
                        comment: this.automationData?.comment || ''
                    });
                    break;
                    
                case 'navigationComplete':
                    await this.handleNavigationComplete();
                    sendResponse({ success: true });
                    break;
                    
                default:
                    sendResponse({ success: false, error: 'Unknown action' });
            }
        } catch (error) {
            console.error('Error handling message:', error);
            sendResponse({ success: false, error: error.message });
        }
    }
    
    async startAutomation(data) {
        this.isRunning = true;
        this.automationData = data;
        this.currentIndex = 0;
        // Don't reset processedUrls - preserve existing published count
        // this.processedUrls = [];
        
        // Save automation state to localStorage as primary storage
        try {
            // Use localStorage directly in content script context
            await this.saveToLocalStorage('tikTokExtensionRunning', 'true');
            await this.saveToLocalStorage('tikTokExtensionComment', data.comment);
            await this.saveToLocalStorage('tikTokExtensionUrls', data.urls.join('\n'));
            await this.saveToLocalStorage('tikTokExtensionMinDelay', data.minDelay.toString());
            await this.saveToLocalStorage('tikTokExtensionMaxDelay', data.maxDelay.toString());
            console.log('Automation state saved to localStorage');
        } catch (error) {
            console.log('Failed to save to localStorage, using chrome.storage as fallback');
        }
        
        // Save automation state to chrome.storage as backup
        try {
            await chrome.storage.local.set({
                automationRunning: true,
                automationData: data,
                urls: data.urls.join('\n')
            });
        } catch (error) {
            console.error('Failed to save to chrome.storage:', error);
        }
        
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
        console.log('Stopping automation...');
        this.isRunning = false;
        this.currentTabId = null;
        
        // Clear automation state from localStorage as primary storage
        // BUT DO NOT clear URLs or COMMENT - only clear running state
        try {
            this.removeFromLocalStorage('tikTokExtensionRunning');
            // DON'T CLEAR: this.removeFromLocalStorage('tikTokExtensionComment'); - PRESERVE COMMENT FOR REUSE
            // DON'T CLEAR: this.removeFromLocalStorage('tikTokExtensionUrls');
            this.removeFromLocalStorage('tikTokExtensionMinDelay');
            this.removeFromLocalStorage('tikTokExtensionMaxDelay');
            console.log('Automation state cleared from localStorage (URLs and comment preserved)');
        } catch (error) {
            console.log('Failed to clear localStorage');
        }
        
        // Clear automation state from chrome.storage as backup
        try {
            chrome.storage.local.set({
                automationRunning: false,
                automationData: null
                // DON'T CLEAR urls: '' - preserve URLs for user
            });
        } catch (error) {
            console.error('Failed to clear chrome.storage:', error);
        }
        
        // Don't immediately null the automation data in case other operations are using it
        setTimeout(() => {
            this.automationData = null;
        }, 1000); // Give other operations 1 second to finish
        this.currentIndex = 0;
        // Don't reset processedUrls - preserve published count even when stopping
        // this.processedUrls = [];
    }
    
    async restoreAutomationStateIfNeeded() {
        // If not currently running, check if we should restore from localStorage first
        if (!this.isRunning) {
            try {
                // Try localStorage first (primary storage)
                const running = await this.getFromLocalStorage('tikTokExtensionRunning');
                const comment = await this.getFromLocalStorage('tikTokExtensionComment');
                const urlsData = await this.getFromLocalStorage('tikTokExtensionUrls');
                const minDelay = await this.getFromLocalStorage('tikTokExtensionMinDelay');
                const maxDelay = await this.getFromLocalStorage('tikTokExtensionMaxDelay');
                const publishedCount = await this.getFromLocalStorage('tikTokExtensionPublishedCount');
                
                if (running === 'true' && comment && urlsData) {
                    console.log('Restoring automation state from localStorage');
                    this.isRunning = true;
                    this.automationData = {
                        comment: comment,
                        urls: urlsData.split('\n').filter(url => url.trim().length > 0),
                        minDelay: parseInt(minDelay) || 10,
                        maxDelay: parseInt(maxDelay) || 30
                    };
                    this.currentIndex = 0;
                    // Restore processedUrls array to maintain published count
                    const storedPublishedCount = parseInt(publishedCount) || 0;
                    this.processedUrls = new Array(storedPublishedCount).fill('processed');
                    
                    // Get active tab
                    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                    if (tabs.length > 0) {
                        this.currentTabId = tabs[0].id;
                    }
                    return;
                }
            } catch (error) {
                console.log('Failed to restore from localStorage, trying chrome.storage');
            }
            
            // Fallback to chrome.storage if localStorage fails
            try {
                const result = await chrome.storage.local.get(['automationRunning', 'automationData', 'publishedCount']);
                
                if (result.automationRunning && result.automationData) {
                    console.log('Restoring automation state from chrome.storage (fallback)');
                    this.isRunning = true;
                    this.automationData = result.automationData;
                    this.currentIndex = 0;
                    // Restore processedUrls array to maintain published count
                    const storedPublishedCount = parseInt(result.publishedCount) || 0;
                    this.processedUrls = new Array(storedPublishedCount).fill('processed');
                    
                    // Get active tab
                    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                    if (tabs.length > 0) {
                        this.currentTabId = tabs[0].id;
                    }
                }
            } catch (error) {
                console.error('Error restoring automation state from chrome.storage:', error);
            }
        }
    }
    
    async processNextUrl() {
        // Add null checks to prevent errors
        if (!this.isRunning || !this.automationData || !this.automationData.urls || 
            this.currentIndex >= this.automationData.urls.length) {
            // Automation complete or invalid state
            const remainingUrls = this.automationData && this.automationData.urls ? 
                this.automationData.urls.filter(url => !this.processedUrls.includes(url)) : [];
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
                if (this.automationData && this.automationData.comment) {
                    this.sendMessageToContent('startCommentProcess', {
                        comment: this.automationData.comment,
                        url: currentUrl
                    });
                }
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
            
            // Save published count to both storage systems
            await this.saveToLocalStorage('tikTokExtensionPublishedCount', this.processedUrls.length.toString());
            await chrome.storage.local.set({ publishedCount: this.processedUrls.length });
            
            // Notify popup about successful comment posting
            this.sendMessage('commentPublished', { 
                publishedCount: this.processedUrls.length,
                currentIndex: this.currentIndex + 1,
                url: url
            });
        } else {
            // Even on failure, remove the URL so automation continues
            await this.removeUrlFromStorage(url);
            
            this.sendMessage('updateStatus', { 
                status: `Failed to post comment (video unavailable or error). Moving to next video...`, 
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
    
    async removeUrlFromStorage(urlToRemove) {
        try {
            console.log('Removing URL from storage:', urlToRemove);
            
            // Update localStorage first (primary storage)
            const success = await this.removeFromLocalStorage('tikTokExtensionUrls', urlToRemove);
            
            // Also update chrome.storage as backup
            try {
                const result = await chrome.storage.local.get(['urls']);
                if (result.urls) {
                    const currentUrls = result.urls
                        .split('\n')
                        .map(url => url.trim())
                        .filter(url => url.length > 0);
                    
                    const updatedUrls = currentUrls.filter(url => url !== urlToRemove);
                    
                    await chrome.storage.local.set({
                        urls: updatedUrls.join('\n')
                    });
                    
                    console.log(`Updated chrome.storage. Remaining: ${updatedUrls.length} URLs`);
                    
                    // Send message to popup to update the textarea
                    this.sendMessage('updateUrls', { urls: updatedUrls.join('\n') });
                    
                    return {
                        success: true,
                        remainingUrls: updatedUrls,
                        remainingCount: updatedUrls.length
                    };
                }
            } catch (error) {
                console.log('Chrome.storage update failed, but localStorage should be updated');
            }
            
            return { 
                success: success, 
                remainingUrls: [], 
                remainingCount: 0 
            };
            
        } catch (error) {
            console.error('Error removing URL from storage:', error);
            return { success: false, error: error.message };
        }
    }
    
    handleAutomationComplete() {
        console.log('Automation completed - all URLs processed');
        this.isRunning = false;
        
        // Clear automation state from localStorage as primary storage
        try {
            this.removeFromLocalStorage('tikTokExtensionRunning');
            this.removeFromLocalStorage('tikTokExtensionComment');
            this.removeFromLocalStorage('tikTokExtensionUrls');
            this.removeFromLocalStorage('tikTokExtensionMinDelay');
            this.removeFromLocalStorage('tikTokExtensionMaxDelay');
            console.log('Automation state cleared from localStorage');
        } catch (error) {
            console.log('Failed to clear localStorage');
        }
        
        // Clear automation state from chrome.storage as backup
        try {
            chrome.storage.local.set({
                automationRunning: false,
                automationData: null,
                urls: ''
            });
        } catch (error) {
            console.error('Failed to clear chrome.storage:', error);
        }
        
        // Don't immediately null the automation data in case other operations are using it
        setTimeout(() => {
            this.automationData = null;
        }, 1000); // Give other operations 1 second to finish
        this.currentIndex = 0;
        // Don't reset processedUrls - preserve published count even when automation completes
        // this.processedUrls = [];
        
        // Notify popup that automation is complete
        this.sendMessage('automationComplete', { 
            message: 'All videos have been processed successfully!',
            remainingUrls: []
        });
    }
    
    async getNextUrl() {
        try {
            // Try localStorage first (primary storage)
            try {
                const urlsData = await this.getFromLocalStorage('tikTokExtensionUrls');
                if (urlsData) {
                    const urls = urlsData
                        .split('\n')
                        .map(url => url.trim())
                        .filter(url => url.length > 0);
                    
                    const nextUrl = urls.length > 0 ? urls[0] : null;
                    
                    return {
                        success: true,
                        nextUrl: nextUrl,
                        totalRemaining: urls.length
                    };
                }
            } catch (error) {
                console.log('Failed to get URLs from localStorage, trying chrome.storage');
            }
            
            // Fallback to chrome.storage
            const result = await chrome.storage.local.get(['urls']);
            
            if (result.urls) {
                const urls = result.urls
                    .split('\n')
                    .map(url => url.trim())
                    .filter(url => url.length > 0);
                
                const nextUrl = urls.length > 0 ? urls[0] : null;
                
                return {
                    success: true,
                    nextUrl: nextUrl,
                    totalRemaining: urls.length
                };
            }
            
            return { success: true, nextUrl: null, totalRemaining: 0 };
            
        } catch (error) {
            console.error('Error getting next URL:', error);
            return { success: false, error: error.message, nextUrl: null };
        }
    }
    
    async getDelaySettings() {
        if (this.automationData) {
            return {
                success: true,
                minDelay: this.automationData.minDelay || 10,
                maxDelay: this.automationData.maxDelay || 30
            };
        } else {
            // Try to get from localStorage if automationData is not available
            try {
                const minDelayStr = await this.getFromLocalStorage('tikTokExtensionMinDelay');
                const maxDelayStr = await this.getFromLocalStorage('tikTokExtensionMaxDelay');
                const minDelay = minDelayStr ? parseInt(minDelayStr) : 10;
                const maxDelay = maxDelayStr ? parseInt(maxDelayStr) : 30;
                return {
                    success: true,
                    minDelay: minDelay,
                    maxDelay: maxDelay
                };
            } catch (error) {
                return {
                    success: true,
                    minDelay: 10,
                    maxDelay: 30
                };
            }
        }
    }
    
    async getAllUrls() {
        try {
            // Try localStorage first (primary storage)
            try {
                const urlsData = await this.getFromLocalStorage('tikTokExtensionUrls');
                if (urlsData !== null) {
                    return {
                        success: true,
                        urls: urlsData
                    };
                }
            } catch (error) {
                console.log('Failed to get URLs from localStorage, trying chrome.storage');
            }
            
            // Fallback to chrome.storage
            const result = await chrome.storage.local.get(['urls']);
            return {
                success: true,
                urls: result.urls || ''
            };
        } catch (error) {
            console.error('Error getting all URLs:', error);
            return { success: false, error: error.message, urls: '' };
        }
    }
    
    async handleNavigationComplete() {
        console.log('Navigation complete');
        // This method can be used for any post-navigation logic
    }
    
    // LocalStorage helper methods that work through content script execution
    async saveToLocalStorage(key, value) {
        try {
            let tabId = this.currentTabId;
            if (!tabId) {
                const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                if (tabs.length > 0) {
                    tabId = tabs[0].id;
                }
            }
            
            if (tabId) {
                await chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    func: (key, value) => {
                        localStorage.setItem(key, value);
                    },
                    args: [key, value]
                });
            }
        } catch (error) {
            console.error('Failed to save to localStorage:', error);
        }
    }
    
    async getFromLocalStorage(key) {
        try {
            let tabId = this.currentTabId;
            if (!tabId) {
                const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                if (tabs.length > 0) {
                    tabId = tabs[0].id;
                }
            }
            
            if (tabId) {
                const results = await chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    func: (key) => {
                        return localStorage.getItem(key);
                    },
                    args: [key]
                });
                return results && results[0] && results[0].result ? results[0].result : null;
            }
        } catch (error) {
            console.error('Failed to get from localStorage:', error);
        }
        return null;
    }
    
    async removeFromLocalStorage(key, urlToRemove = null) {
        try {
            let tabId = this.currentTabId;
            if (!tabId) {
                const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
                if (tabs.length > 0) {
                    tabId = tabs[0].id;
                }
            }
            
            if (tabId) {
                if (key === 'tikTokExtensionUrls' && urlToRemove) {
                    // Special handling for URL removal
                    const results = await chrome.scripting.executeScript({
                        target: { tabId: tabId },
                        func: (storageKey, urlToDelete) => {
                            const urlsData = localStorage.getItem(storageKey);
                            if (urlsData) {
                                const urls = urlsData.split('\n').map(url => url.trim()).filter(url => url.length > 0);
                                const updatedUrls = urls.filter(url => url !== urlToDelete);
                                localStorage.setItem(storageKey, updatedUrls.join('\n'));
                                console.log(`Removed URL from localStorage: ${urlToDelete}`);
                                console.log(`Remaining URLs: ${updatedUrls.length}`);
                                return { success: true, remainingCount: updatedUrls.length };
                            }
                            return { success: false, remainingCount: 0 };
                        },
                        args: [key, urlToRemove]
                    });
                    
                    return results && results[0] && results[0].result && results[0].result.success;
                } else {
                    // Regular key removal
                    await chrome.scripting.executeScript({
                        target: { tabId: tabId },
                        func: (key) => {
                            localStorage.removeItem(key);
                        },
                        args: [key]
                    });
                    return true;
                }
            }
        } catch (error) {
            console.error('Failed to remove from localStorage:', error);
        }
        return false;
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
