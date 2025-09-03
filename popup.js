class TikTokCommentAutomation {
    constructor() {
        this.isRunning = false;
        this.currentUrls = [];
        this.currentComment = '';
        this.minDelay = 10;
        this.maxDelay = 30;
        this.currentIndex = 0;
        this.publishedUrls = [];
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadState();
        this.updateUI();
        this.updateInfoDisplay();
    }
    
    bindEvents() {
        document.getElementById('resetBtn').addEventListener('click', () => this.reset());
        document.getElementById('saveBtn').addEventListener('click', () => this.saveState());
        document.getElementById('startBtn').addEventListener('click', () => this.start());
        document.getElementById('stopBtn').addEventListener('click', () => this.stop());
        document.getElementById('urls').addEventListener('input', () => this.updateInfoDisplay());
    }
    
    async loadState() {
        try {
            // Try localStorage first (primary storage) via content script
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs.length > 0 && tabs[0].url && tabs[0].url.includes('tiktok.com')) {
                try {
                    const results = await chrome.scripting.executeScript({
                        target: { tabId: tabs[0].id },
                        func: () => {
                            return {
                                urls: localStorage.getItem('tikTokExtensionUrls') || '',
                                publishedUrls: localStorage.getItem('tikTokExtensionPublishedUrls') || '',
                                comment: localStorage.getItem('tikTokExtensionComment') || '',
                                minDelay: localStorage.getItem('tikTokExtensionMinDelay') || '10',
                                maxDelay: localStorage.getItem('tikTokExtensionMaxDelay') || '30',
                                isRunning: localStorage.getItem('tikTokExtensionRunning') === 'true'
                            };
                        }
                    });
                    
                    if (results && results[0] && results[0].result) {
                        const data = results[0].result;
                        document.getElementById('urls').value = data.urls;
                        document.getElementById('publishedUrls').value = data.publishedUrls;
                        document.getElementById('comment').value = data.comment;
                        document.getElementById('minDelay').value = data.minDelay;
                        document.getElementById('maxDelay').value = data.maxDelay;
                        this.isRunning = data.isRunning;
                        console.log('State loaded from localStorage via content script');
                        this.updateInfoDisplay();
                        return;
                    }
                } catch (error) {
                    console.log('Failed to load from localStorage, trying chrome.storage');
                }
            }
            
            // Fallback to chrome.storage
            const result = await chrome.storage.local.get([
                'urls', 'publishedUrls', 'comment', 'minDelay', 'maxDelay', 'isRunning', 'currentIndex'
            ]);
            
            if (result.urls) document.getElementById('urls').value = result.urls;
            if (result.publishedUrls) document.getElementById('publishedUrls').value = result.publishedUrls;
            if (result.comment) document.getElementById('comment').value = result.comment;
            if (result.minDelay) document.getElementById('minDelay').value = result.minDelay;
            if (result.maxDelay) document.getElementById('maxDelay').value = result.maxDelay;
            
            this.isRunning = result.isRunning || false;
            this.currentIndex = result.currentIndex || 0;
            
            this.updateInfoDisplay();
            
        } catch (error) {
            console.error('Error loading state:', error);
        }
    }
    
    async saveState() {
        const data = {
            urls: document.getElementById('urls').value,
            publishedUrls: document.getElementById('publishedUrls').value,
            comment: document.getElementById('comment').value,
            minDelay: parseInt(document.getElementById('minDelay').value),
            maxDelay: parseInt(document.getElementById('maxDelay').value),
            isRunning: this.isRunning,
            currentIndex: this.currentIndex
        };
        
        try {
            // Save to chrome.storage
            await chrome.storage.local.set(data);
            
            // Also save to localStorage via content script if on TikTok page
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs.length > 0 && tabs[0].url && tabs[0].url.includes('tiktok.com')) {
                try {
                    await chrome.scripting.executeScript({
                        target: { tabId: tabs[0].id },
                        func: (urls, publishedUrls, comment, minDelay, maxDelay, isRunning) => {
                            localStorage.setItem('tikTokExtensionUrls', urls);
                            localStorage.setItem('tikTokExtensionPublishedUrls', publishedUrls);
                            localStorage.setItem('tikTokExtensionComment', comment);
                            localStorage.setItem('tikTokExtensionMinDelay', minDelay.toString());
                            localStorage.setItem('tikTokExtensionMaxDelay', maxDelay.toString());
                            localStorage.setItem('tikTokExtensionRunning', isRunning ? 'true' : 'false');
                        },
                        args: [data.urls, data.publishedUrls, data.comment, data.minDelay, data.maxDelay, data.isRunning]
                    });
                    console.log('State synced to localStorage');
                } catch (error) {
                    console.log('Failed to sync to localStorage:', error);
                }
            }
        } catch (error) {
            console.error('Error saving state:', error);
        }
    }
    
    async start() {
        const urls = document.getElementById('urls').value.trim();
        const comment = document.getElementById('comment').value.trim();
        const minDelay = parseInt(document.getElementById('minDelay').value);
        const maxDelay = parseInt(document.getElementById('maxDelay').value);
        
        if (!urls) {
            return;
        }
        
        if (!comment) {
            return;
        }
        
        if (minDelay >= maxDelay) {
            return;
        }
        
        this.currentUrls = urls.split('\n')
            .map(url => url.trim())
            .filter(url => url && this.isValidTikTokUrl(url));
        
        if (this.currentUrls.length === 0) {
            return;
        }
        
        this.currentComment = comment;
        this.minDelay = minDelay;
        this.maxDelay = maxDelay;
        this.isRunning = true;
        
        await this.saveState();
        this.updateUI();
        
        // Send message to background script to start automation
        chrome.runtime.sendMessage({
            action: 'startAutomation',
            data: {
                urls: this.currentUrls,
                comment: this.currentComment,
                minDelay: this.minDelay,
                maxDelay: this.maxDelay
            }
        });
    }
    
    async stop() {
        this.isRunning = false;
        this.currentIndex = 0;
        await this.saveState();
        this.updateUI();
        
        // Send message to background script to stop automation
        chrome.runtime.sendMessage({
            action: 'stopAutomation'
        });
    }
    
    async reset() {
        // Reset form fields
        document.getElementById('urls').value = '';
        document.getElementById('publishedUrls').value = '';
        document.getElementById('comment').value = '';
        document.getElementById('minDelay').value = '5';
        document.getElementById('maxDelay').value = '10';
        
        // Reset internal state
        this.isRunning = false;
        this.currentIndex = 0;
        this.currentUrls = [];
        this.currentComment = '';
        this.minDelay = 5;
        this.maxDelay = 10;
        
        // Clear localStorage
        try {
            const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tabs.length > 0 && tabs[0].url && tabs[0].url.includes('tiktok.com')) {
                try {
                    await chrome.scripting.executeScript({
                        target: { tabId: tabs[0].id },
                        func: () => {
                            localStorage.removeItem('tikTokExtensionUrls');
                            localStorage.removeItem('tikTokExtensionPublishedUrls');
                            localStorage.removeItem('tikTokExtensionComment');
                            localStorage.removeItem('tikTokExtensionMinDelay');
                            localStorage.removeItem('tikTokExtensionMaxDelay');
                            localStorage.removeItem('tikTokExtensionRunning');
                        }
                    });
                } catch (error) {
                    console.log('Failed to clear localStorage');
                }
            }
        } catch (error) {
            console.error('Error clearing localStorage:', error);
        }
        
        // Clear chrome.storage
        try {
            await chrome.storage.local.clear();
        } catch (error) {
            console.error('Error clearing chrome.storage:', error);
        }
        
        // Update UI
        this.updateUI();
        this.updateInfoDisplay();
    }
    
    isValidTikTokUrl(url) {
        return url.includes('tiktok.com') && (url.includes('/video/') || url.includes('/@'));
    }
    
    updateUI() {
        document.getElementById('startBtn').disabled = this.isRunning;
        document.getElementById('stopBtn').disabled = !this.isRunning;
        this.updateInfoDisplay();
    }
    
    updateInfoDisplay() {
        const urlsText = document.getElementById('urls').value.trim();
        const publishedUrlsText = document.getElementById('publishedUrls').value.trim();
        
        const currentUrls = urlsText ? urlsText.split('\n')
            .map(url => url.trim())
            .filter(url => url && this.isValidTikTokUrl(url)) : [];
            
        const publishedUrls = publishedUrlsText ? publishedUrlsText.split('\n')
            .map(url => url.trim())
            .filter(url => url && this.isValidTikTokUrl(url)) : [];
        
        const remainingCount = currentUrls.length;
        const publishedCount = publishedUrls.length;
        
        document.getElementById('publishedCount').textContent = publishedCount;
        document.getElementById('remainingCount').textContent = remainingCount;
    }
    
    moveUrlToPublished(url) {
        // Get current published URLs
        const publishedUrlsText = document.getElementById('publishedUrls').value.trim();
        const publishedUrls = publishedUrlsText ? publishedUrlsText.split('\n').map(u => u.trim()).filter(u => u) : [];
        
        // Add the new URL if not already there
        if (!publishedUrls.includes(url)) {
            publishedUrls.push(url);
            document.getElementById('publishedUrls').value = publishedUrls.join('\n');
            this.saveState();
            this.updateInfoDisplay();
        }
    }
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'automationComplete') {
        automation.isRunning = false;
        automation.currentIndex = 0;
        automation.saveState();
        automation.updateUI();
    } else if (message.action === 'updateUrls') {
        // Update the URLs textarea when a URL is removed
        document.getElementById('urls').value = message.urls;
        automation.saveState();
        automation.updateInfoDisplay();
    } else if (message.action === 'updateProgress') {
        // Update progress tracking
        automation.currentIndex = message.current;
        automation.updateInfoDisplay();
    } else if (message.action === 'commentPublished') {
        // Move URL to published list when comment is successfully posted
        if (message.url) {
            automation.moveUrlToPublished(message.url);
        }
    } else if (message.action === 'automationError') {
        automation.isRunning = false;
        automation.saveState();
        automation.updateUI();
    }
});

// Initialize the automation when popup loads
const automation = new TikTokCommentAutomation();
