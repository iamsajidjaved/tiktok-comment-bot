class TikTokCommentAutomation {
    constructor() {
        this.isRunning = false;
        this.currentUrls = [];
        this.currentComment = '';
        this.minDelay = 10;
        this.maxDelay = 30;
        this.currentIndex = 0;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadState();
        this.updateUI();
    }
    
    bindEvents() {
        document.getElementById('startBtn').addEventListener('click', () => this.start());
        document.getElementById('stopBtn').addEventListener('click', () => this.stop());
        
        // Save state on input changes
        document.getElementById('urls').addEventListener('input', () => this.saveState());
        document.getElementById('comment').addEventListener('input', () => this.saveState());
        document.getElementById('minDelay').addEventListener('input', () => this.saveState());
        document.getElementById('maxDelay').addEventListener('input', () => this.saveState());
    }
    
    async loadState() {
        try {
            const result = await chrome.storage.local.get([
                'urls', 'comment', 'minDelay', 'maxDelay', 'isRunning', 'currentIndex'
            ]);
            
            if (result.urls) document.getElementById('urls').value = result.urls;
            if (result.comment) document.getElementById('comment').value = result.comment;
            if (result.minDelay) document.getElementById('minDelay').value = result.minDelay;
            if (result.maxDelay) document.getElementById('maxDelay').value = result.maxDelay;
            
            this.isRunning = result.isRunning || false;
            this.currentIndex = result.currentIndex || 0;
            
            if (this.isRunning) {
                this.updateStatus('Automation is running...', 'active');
            }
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
            currentIndex: this.currentIndex
        };
        
        try {
            await chrome.storage.local.set(data);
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
            this.updateStatus('Please enter TikTok URLs', 'error');
            return;
        }
        
        if (!comment) {
            this.updateStatus('Please enter a comment message', 'error');
            return;
        }
        
        if (minDelay >= maxDelay) {
            this.updateStatus('Min delay must be less than max delay', 'error');
            return;
        }
        
        this.currentUrls = urls.split('\n')
            .map(url => url.trim())
            .filter(url => url && this.isValidTikTokUrl(url));
        
        if (this.currentUrls.length === 0) {
            this.updateStatus('No valid TikTok URLs found', 'error');
            return;
        }
        
        this.currentComment = comment;
        this.minDelay = minDelay;
        this.maxDelay = maxDelay;
        this.isRunning = true;
        
        await this.saveState();
        this.updateUI();
        this.updateStatus(`Starting automation for ${this.currentUrls.length} videos...`, 'active');
        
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
        this.updateStatus('Automation stopped', 'error');
        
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
    }
    
    updateStatus(message, type = '') {
        const statusEl = document.querySelector('.status');
        const statusTextEl = document.getElementById('status');
        
        statusEl.className = 'status' + (type ? ` ${type}` : '');
        statusTextEl.textContent = message;
    }
    
    updateProgress(current, total) {
        const progressEl = document.getElementById('progress');
        progressEl.textContent = `Processing ${current + 1} of ${total}`;
    }
}

// Listen for messages from background script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'updateStatus') {
        automation.updateStatus(message.status, message.type);
    } else if (message.action === 'updateProgress') {
        automation.updateProgress(message.current, message.total);
    } else if (message.action === 'automationComplete') {
        automation.isRunning = false;
        automation.currentIndex = 0;
        automation.saveState();
        automation.updateUI();
        automation.updateStatus('Automation completed successfully!', 'success');
        
        // Update URLs textarea to remove processed URLs
        document.getElementById('urls').value = message.remainingUrls.join('\n');
        automation.saveState();
    } else if (message.action === 'updateUrls') {
        // Update the URLs textarea when a URL is removed
        document.getElementById('urls').value = message.urls;
        automation.saveState();
    } else if (message.action === 'automationError') {
        automation.isRunning = false;
        automation.saveState();
        automation.updateUI();
        automation.updateStatus(`Error: ${message.error}`, 'error');
    }
});

// Initialize the automation when popup loads
const automation = new TikTokCommentAutomation();
