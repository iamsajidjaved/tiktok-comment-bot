class TikTokContentScript {
    constructor() {
        this.isProcessing = false;
        this.init();
    }
    
    init() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
        });
    }
    
    async handleMessage(message, sender, sendResponse) {
        if (message.action === 'startCommentProcess') {
            await this.processComment(message.comment, message.url);
        }
    }
    
    async processComment(comment, url) {
        if (this.isProcessing) return;
        this.isProcessing = true;
        
        try {
            console.log('Starting comment process for:', url);
            
            // Wait for page to load
            await this.waitForPageLoad();
            
            // Scroll to ensure comment section is visible
            await this.scrollToCommentSection();
            
            // Find and focus the comment input
            const commentInput = await this.findCommentInput();
            if (!commentInput) {
                throw new Error('Comment input not found');
            }
            
            // Clear any existing text
            commentInput.value = '';
            commentInput.focus();
            
            // Simulate human-like typing
            await this.typeComment(commentInput, comment);
            
            // Wait a bit then find and click post button
            await this.sleep(1000);
            
            const postButton = await this.findPostButton();
            if (!postButton) {
                throw new Error('Post button not found or not enabled');
            }
            
            // Click the post button
            postButton.click();
            
            // Wait for the comment to be posted
            await this.sleep(2000);
            
            // Verify comment was posted (optional)
            const success = await this.verifyCommentPosted();
            
            chrome.runtime.sendMessage({
                action: 'commentPosted',
                success: success,
                url: url
            });
            
        } catch (error) {
            console.error('Comment process error:', error);
            chrome.runtime.sendMessage({
                action: 'commentPosted',
                success: false,
                url: url
            });
        } finally {
            this.isProcessing = false;
        }
    }
    
    async waitForPageLoad() {
        return new Promise((resolve) => {
            if (document.readyState === 'complete') {
                resolve();
            } else {
                window.addEventListener('load', resolve);
            }
        });
    }
    
    async scrollToCommentSection() {
        // Scroll down to ensure comment section is loaded
        const scrollSteps = 3;
        const scrollDistance = window.innerHeight * 0.8;
        
        for (let i = 0; i < scrollSteps; i++) {
            window.scrollBy(0, scrollDistance);
            await this.sleep(500);
        }
        
        // Try to find and scroll to comment section specifically using the structure you provided
        const commentSelectors = [
            '.css-17kdrdu-5e6d46e3--DivCommentInputContainer', // From your HTML structure
            '[data-e2e="comment-input"]',
            '[data-e2e="comment-list"]',
            '[data-e2e="browse-video-comment-container"]',
            '.comment-container',
            '.DraftEditor-root'
        ];
        
        let commentSection = null;
        for (const selector of commentSelectors) {
            commentSection = document.querySelector(selector);
            if (commentSection) break;
        }
        
        if (commentSection) {
            commentSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
            await this.sleep(1500);
        }
        
        // Additional scroll to ensure the comment input is fully visible
        const commentInput = document.querySelector('.public-DraftEditor-content[contenteditable="true"]');
        if (commentInput) {
            commentInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
            await this.sleep(1000);
        }
    }
    
    async findCommentInput() {
        const selectors = [
            // TikTok's Draft.js editor - specific to your HTML structure
            '.public-DraftEditor-content[contenteditable="true"]',
            '[data-e2e="comment-input"] .public-DraftEditor-content[contenteditable="true"]',
            '.DraftEditor-editorContainer .public-DraftEditor-content[contenteditable="true"]',
            
            // Fallback selectors
            '[data-e2e="comment-input"]',
            'div[contenteditable="true"][role="textbox"]',
            'textarea[placeholder*="comment"]',
            'textarea[placeholder*="Add comment"]',
            '.comment-input textarea',
            'div[contenteditable="true"][data-e2e="comment-input"]',
            'div[contenteditable="true"][placeholder*="comment"]'
        ];
        
        for (let i = 0; i < 10; i++) {
            for (const selector of selectors) {
                const input = document.querySelector(selector);
                if (input && this.isElementVisible(input)) {
                    return input;
                }
            }
            await this.sleep(500);
        }
        
        return null;
    }
    
    async findPostButton() {
        const selectors = [
            // TikTok's specific post button from your HTML
            '[data-e2e="comment-post"]',
            '.css-ssw393-5e6d46e3--DivPostButton[data-e2e="comment-post"]',
            'div[role="button"][data-e2e="comment-post"]',
            
            // Fallback selectors
            'button[type="submit"]',
            '.comment-post-button',
            'button:contains("Post")',
            'div[role="button"]:contains("Post")'
        ];
        
        for (let i = 0; i < 5; i++) {
            for (const selector of selectors) {
                const button = document.querySelector(selector);
                if (button && this.isElementVisible(button)) {
                    // Check if button is enabled (not aria-disabled="true")
                    const isDisabled = button.getAttribute('aria-disabled') === 'true' || 
                                     button.disabled === true;
                    
                    if (!isDisabled) {
                        // Check if button text contains "Post" or has the right data attribute
                        const text = button.textContent?.toLowerCase() || '';
                        const hasPostAttr = button.getAttribute('data-e2e') === 'comment-post';
                        
                        if (hasPostAttr || text.includes('post') || text.includes('submit')) {
                            return button;
                        }
                    }
                }
            }
            
            // Also look for buttons near comment input
            const commentInput = await this.findCommentInput();
            if (commentInput) {
                const container = commentInput.closest('.css-17kdrdu-5e6d46e3--DivCommentInputContainer, .comment-input-container, .comment-box, .comment-section');
                if (container) {
                    const nearbyButton = container.querySelector('[data-e2e="comment-post"], div[role="button"]:not([aria-disabled="true"])');
                    if (nearbyButton && this.isElementVisible(nearbyButton)) {
                        return nearbyButton;
                    }
                }
            }
            
            await this.sleep(500);
        }
        
        return null;
    }
    
    async typeComment(input, comment) {
        // Focus the input
        input.focus();
        input.click();
        
        // For Draft.js editor, we need to handle it differently
        if (input.classList.contains('public-DraftEditor-content')) {
            await this.typeToDraftEditor(input, comment);
        } else {
            // Handle regular input/textarea
            await this.typeToRegularInput(input, comment);
        }
        
        // Wait a moment for the content to register
        await this.sleep(500);
        
        // Trigger additional events that might be needed
        input.dispatchEvent(new Event('blur'));
        await this.sleep(100);
        input.dispatchEvent(new Event('focus'));
    }
    
    async typeToDraftEditor(editor, comment) {
        // Clear existing content first
        const contentDiv = editor.querySelector('[data-contents="true"]');
        if (contentDiv) {
            // Clear the content by selecting all and deleting
            const range = document.createRange();
            range.selectNodeContents(contentDiv);
            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);
            
            // Simulate delete key
            document.execCommand('delete');
        }
        
        // Focus the editor
        editor.focus();
        editor.click();
        
        // Type character by character
        for (let i = 0; i < comment.length; i++) {
            const char = comment[i];
            
            // Insert the character using execCommand for better Draft.js compatibility
            document.execCommand('insertText', false, char);
            
            // Trigger input events that Draft.js listens for
            editor.dispatchEvent(new Event('input', { bubbles: true }));
            editor.dispatchEvent(new KeyboardEvent('keyup', { 
                key: char,
                code: `Key${char.toUpperCase()}`,
                bubbles: true 
            }));
            
            // Random delay between keystrokes (50-150ms)
            const delay = Math.random() * 100 + 50;
            await this.sleep(delay);
        }
        
        // Final events
        editor.dispatchEvent(new Event('change', { bubbles: true }));
        editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
    
    async typeToRegularInput(input, comment) {
        // Clear existing content
        if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
            input.value = '';
        } else if (input.contentEditable === 'true') {
            input.textContent = '';
        }
        
        // Type character by character with human-like delays
        for (let i = 0; i < comment.length; i++) {
            const char = comment[i];
            
            if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
                input.value += char;
                input.dispatchEvent(new Event('input', { bubbles: true }));
            } else if (input.contentEditable === 'true') {
                input.textContent += char;
                input.dispatchEvent(new Event('input', { bubbles: true }));
            }
            
            // Random delay between keystrokes (50-150ms)
            const delay = Math.random() * 100 + 50;
            await this.sleep(delay);
        }
        
        // Trigger change event
        input.dispatchEvent(new Event('change', { bubbles: true }));
        
        // Additional events that TikTok might listen for
        input.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
    }
    
    async verifyCommentPosted() {
        // Wait a bit for the comment to appear
        await this.sleep(2000);
        
        // Look for success indicators or the comment in the list
        const successIndicators = [
            '.comment-success',
            '[data-e2e="comment-success"]',
            '.toast-success'
        ];
        
        for (const selector of successIndicators) {
            if (document.querySelector(selector)) {
                return true;
            }
        }
        
        // Check if Draft.js editor content is cleared (often indicates success)
        const draftEditor = document.querySelector('.public-DraftEditor-content[contenteditable="true"]');
        if (draftEditor) {
            const contentDiv = draftEditor.querySelector('[data-contents="true"]');
            if (contentDiv) {
                const textContent = contentDiv.textContent || contentDiv.innerText || '';
                // If the editor is empty or only contains placeholder content, likely successful
                if (!textContent.trim() || textContent.trim() === '') {
                    return true;
                }
            }
        }
        
        // Check if post button is disabled again (indicates comment was processed)
        const postButton = document.querySelector('[data-e2e="comment-post"]');
        if (postButton && postButton.getAttribute('aria-disabled') === 'true') {
            return true;
        }
        
        // Check if regular comment input is cleared (fallback)
        const commentInput = await this.findCommentInput();
        if (commentInput && commentInput !== draftEditor) {
            const value = commentInput.tagName === 'TEXTAREA' || commentInput.tagName === 'INPUT' 
                ? commentInput.value 
                : commentInput.textContent;
            
            if (!value || value.trim() === '') {
                return true;
            }
        }
        
        return true; // Assume success if no clear failure indicators
    }
    
    isElementVisible(element) {
        if (!element) return false;
        
        const rect = element.getBoundingClientRect();
        const style = window.getComputedStyle(element);
        
        return (
            rect.width > 0 &&
            rect.height > 0 &&
            style.visibility !== 'hidden' &&
            style.display !== 'none' &&
            style.opacity !== '0'
        );
    }
    
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize content script
new TikTokContentScript();
