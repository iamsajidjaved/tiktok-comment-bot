class TikTokCommentAutomation {
    constructor() {
        this.isRunning = false;
        this.currentUrls = [];
        this.currentComment = '';
        this.minDelay = 10;
        this.maxDelay = 30;
        this.currentIndex = 0;
        this.publishedCount = 0;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadState();
        this.updateUI();
        this.updateInfoDisplay();
    }
    
    bindEvents() {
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
                                comment: localStorage.getItem('tikTokExtensionComment') || '',
                                minDelay: localStorage.getItem('tikTokExtensionMinDelay') || '10',
                                maxDelay: localStorage.getItem('tikTokExtensionMaxDelay') || '30',
                                isRunning: localStorage.getItem('tikTokExtensionRunning') === 'true',
                                publishedCount: parseInt(localStorage.getItem('tikTokExtensionPublishedCount')) || 0
                            };
                        }
                    });
                    
                    if (results && results[0] && results[0].result) {
                        const data = results[0].result;
                        document.getElementById('urls').value = data.urls;
                        document.getElementById('comment').value = data.comment;
                        document.getElementById('minDelay').value = data.minDelay;
                        document.getElementById('maxDelay').value = data.maxDelay;
                        this.isRunning = data.isRunning;
                        this.publishedCount = data.publishedCount || 0;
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
                'urls', 'comment', 'minDelay', 'maxDelay', 'isRunning', 'currentIndex', 'publishedCount'
            ]);
            
            if (result.urls) document.getElementById('urls').value = result.urls;
            if (result.comment) document.getElementById('comment').value = result.comment;
            if (result.minDelay) document.getElementById('minDelay').value = result.minDelay;
            if (result.maxDelay) document.getElementById('maxDelay').value = result.maxDelay;
            
            this.isRunning = result.isRunning || false;
            this.currentIndex = result.currentIndex || 0;
            this.publishedCount = result.publishedCount || 0;
            
            this.updateInfoDisplay();
            
        } catch (error) {
            console.error('Error loading state:', error);
        }
    }
    
    async saveState() {
        const data = {
            urls: document.getElementById('urls').value,
            comment: document.getElementById('comment').value,
            minDelay: parseInt(document.getElementById('minDelay').value),
            maxDelay: parseInt(document.getElementById('maxDelay').value),
            isRunning: this.isRunning,
            currentIndex: this.currentIndex,
            publishedCount: this.publishedCount || 0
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
                        func: (urls, comment, minDelay, maxDelay, isRunning, publishedCount) => {
                            localStorage.setItem('tikTokExtensionUrls', urls);
                            localStorage.setItem('tikTokExtensionComment', comment);
                            localStorage.setItem('tikTokExtensionMinDelay', minDelay.toString());
                            localStorage.setItem('tikTokExtensionMaxDelay', maxDelay.toString());
                            localStorage.setItem('tikTokExtensionRunning', isRunning ? 'true' : 'false');
                            localStorage.setItem('tikTokExtensionPublishedCount', publishedCount.toString());
                        },
                        args: [data.urls, data.comment, data.minDelay, data.maxDelay, data.isRunning, data.publishedCount]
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
        this.publishedCount = 0;
        await this.saveState();
        this.updateUI();
        
        // Send message to background script to stop automation
        chrome.runtime.sendMessage({
            action: 'stopAutomation'
        });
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
        const currentUrls = urlsText ? urlsText.split('\n')
            .map(url => url.trim())
            .filter(url => url && this.isValidTikTokUrl(url)) : [];
        
        const remainingCount = currentUrls.length;
        const publishedCount = this.publishedCount || 0;
        
        document.getElementById('publishedCount').textContent = publishedCount;
        document.getElementById('remainingCount').textContent = remainingCount;
    }
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'automationComplete') {
        automation.isRunning = false;
        automation.currentIndex = 0;
        automation.publishedCount = 0;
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
        // Update published count when a comment is successfully posted
        automation.publishedCount = message.publishedCount || 0;
        automation.updateInfoDisplay();
    } else if (message.action === 'automationError') {
        automation.isRunning = false;
        automation.saveState();
        automation.updateUI();
    }
});

// Initialize the automation when popup loads
const automation = new TikTokCommentAutomation();
