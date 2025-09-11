class TikTokContentScript {
    constructor() {
        this.isProcessing = false;
        this.init();
    }
    
    init() {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
        });
        
        // Check if we should automatically start processing when page loads
        this.checkAndStartAutomatically();
        
        // Also listen for URL changes (for single-page navigation)
        this.setupURLChangeListener();
    }
    
    setupURLChangeListener() {
        let currentUrl = window.location.href;
        
        // Check for URL changes periodically
        setInterval(() => {
            if (window.location.href !== currentUrl) {
                console.log('URL changed from', currentUrl, 'to', window.location.href);
                currentUrl = window.location.href;
                
                // Wait a bit for the new page to load, then check for automation
                setTimeout(() => {
                    this.checkAndStartAutomatically();
                }, 3000);
            }
        }, 1000);
    }
    
    async checkAndStartAutomatically() {
        // Wait for page to fully load
        if (document.readyState !== 'complete') {
            window.addEventListener('load', () => {
                setTimeout(() => this.checkAndStartAutomatically(), 2000);
            });
            return;
        }
        
        // Check if we're on a TikTok video page
        if (!this.isTikTokVideoPage()) {
            console.log('Not on a TikTok video page');
            return;
        }
        
        console.log('On TikTok video page, checking if automation is running...');
        
        // Check if video is unavailable before proceeding
        if (await this.isVideoUnavailable()) {
            console.log('Video is unavailable - removing URL and moving to next');
            await this.handleUnavailableVideo();
            return;
        }
        
        // Always try to sync data to localStorage as backup
        await this.syncUrlsToLocalStorage();
        
        try {
            // Check if automation is running
            const response = await this.sendMessageSafely({
                action: 'getAutomationStatus'
            });
            
            if (response && response.isRunning && response.comment) {
                console.log('Automation is running - starting comment process automatically');
                
                // Sync URLs to localStorage as backup
                this.syncUrlsToLocalStorage();
                
                // Start immediately if not already processing
                if (!this.isProcessing) {
                    this.processComment(response.comment, window.location.href);
                }
            } else if (response === null) {
                console.log('Extension context invalidated - checking localStorage for automation data');
                // Fallback: check if we have automation data in localStorage
                const comment = localStorage.getItem('tikTokExtensionComment');
                if (comment && this.getNextUrlFromLocalStorage()) {
                    console.log('Found automation data in localStorage - continuing automation');
                    if (!this.isProcessing) {
                        this.processComment(comment, window.location.href);
                    }
                } else {
                    console.log('No automation data found in localStorage either');
                }
            } else {
                console.log('Automation not running or no comment set');
                console.log('Checking localStorage for automation data as fallback...');
                
                // Always check localStorage as fallback when extension context fails
                const comment = localStorage.getItem('tikTokExtensionComment');
                const urlsData = localStorage.getItem('tikTokExtensionUrls');
                
                console.log('localStorage comment:', comment ? 'Found' : 'Not found');
                console.log('localStorage URLs:', urlsData ? 'Found' : 'Not found');
                
                if (comment && urlsData) {
                    const urls = urlsData.split('\n').map(url => url.trim()).filter(url => url.length > 0);
                    if (urls.length > 0) {
                        console.log('Found automation data in localStorage - starting automation');
                        if (!this.isProcessing) {
                            this.processComment(comment, window.location.href);
                        }
                    } else {
                        console.log('No URLs remaining in localStorage');
                    }
                } else {
                    console.log('No complete automation data found in localStorage');
                }
            }
        } catch (error) {
            console.error('Error checking automation status:', error);
        }
    }
    
    isTikTokVideoPage() {
        return window.location.href.includes('tiktok.com') && 
               (window.location.href.includes('/@') && window.location.href.includes('/video/'));
    }
    
    async isVideoUnavailable() {
        // Common selectors for unavailable video messages on TikTok
        const unavailableSelectors = [
            // Text-based checks for unavailable videos
            '*',  // We'll check text content of all elements
        ];
        
        // Text patterns that indicate an unavailable video
        const unavailablePatterns = [
            /video.*currently.*unavailable/i,
            /video.*not.*available/i,
            /content.*unavailable/i,
            /video.*removed/i,
            /video.*deleted/i,
            /this.*video.*is.*no.*longer.*available/i,
            /sorry.*this.*video.*is.*not.*available/i,
            /video.*has.*been.*removed/i
        ];
        
        // Wait a bit for the page to fully load
        await this.sleep(3000);
        
        // Check for unavailable video text in the page
        const pageText = document.body.innerText || document.body.textContent || '';
        
        for (const pattern of unavailablePatterns) {
            if (pattern.test(pageText)) {
                console.log('Found unavailable video pattern:', pattern);
                return true;
            }
        }
        
        // Also check specific elements that might contain error messages
        const errorSelectors = [
            '[data-e2e="browse-video-desc"]',
            '.video-info',
            '.error-message', 
            '.not-available',
            '.video-removed',
            '.content-unavailable'
        ];
        
        for (const selector of errorSelectors) {
            const element = document.querySelector(selector);
            if (element) {
                const elementText = element.innerText || element.textContent || '';
                for (const pattern of unavailablePatterns) {
                    if (pattern.test(elementText)) {
                        console.log('Found unavailable video in element:', selector);
                        return true;
                    }
                }
            }
        }
        
        return false;
    }
    
    async handleUnavailableVideo() {
        console.log('Handling unavailable video - removing URL and proceeding to next');
        
        const currentUrl = window.location.href;
        
        // Remove current URL from storage
        await this.removeUrlFromStorage(currentUrl);
        
        // Log the action for user awareness
        console.log('Removed unavailable video URL and proceeding to next video');
        
        // Process the next URL
        await this.processNextUrl();
    }
    
    async syncUrlsToLocalStorage() {
        try {
            console.log('Syncing data to localStorage...');
            
            // First try to get automation status and comment
            const response = await this.sendMessageSafely({
                action: 'getAutomationStatus'
            });
            
            if (response && response.comment) {
                localStorage.setItem('tikTokExtensionComment', response.comment);
                console.log('Synced comment to localStorage');
            }
            
            // Try to get current URLs from extension storage
            const urlsResponse = await this.sendMessageSafely({
                action: 'getAllUrls'
            });
            
            if (urlsResponse && urlsResponse.success && urlsResponse.urls) {
                localStorage.setItem('tikTokExtensionUrls', urlsResponse.urls);
                console.log('Synced URLs to localStorage:', urlsResponse.urls);
            } else {
                console.log('Could not get URLs from extension storage');
            }
            
        } catch (error) {
            console.log('Could not sync to localStorage:', error);
        }
    }
    
    isExtensionContextValid() {
        try {
            return chrome.runtime && chrome.runtime.id;
        } catch (error) {
            return false;
        }
    }
    
    async sendMessageSafely(message) {
        if (!this.isExtensionContextValid()) {
            console.log('Extension context invalidated - skipping message');
            return null;
        }
        
        return new Promise((resolve, reject) => {
            try {
                chrome.runtime.sendMessage(message, (response) => {
                    if (chrome.runtime.lastError) {
                        const error = chrome.runtime.lastError;
                        if (error.message && error.message.includes('Extension context invalidated')) {
                            console.log('Extension context invalidated during message send');
                            resolve(null);
                        } else {
                            reject(error);
                        }
                    } else {
                        resolve(response);
                    }
                });
            } catch (error) {
                if (error.message && error.message.includes('Extension context invalidated')) {
                    console.log('Extension context invalidated when trying to send message');
                    resolve(null);
                } else {
                    reject(error);
                }
            }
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
        
        console.log(`🚀 Starting comment process for: ${url}`);
        console.log('⏱️ 3-minute timeout active - will move to next URL if stuck');
        
        // Set 3-minute timeout that will ALWAYS move to next URL
        const timeoutId = setTimeout(async () => {
            console.log('⚠️ 3-minute timeout reached - moving to next URL');
            this.isProcessing = false;
            await this.moveToNextUrlAfterTimeout(url);
        }, 180000); // 3 minutes = 180,000ms
        
        try {
            console.log('Starting comment process for:', url);
            
            // Wait for page to load
            await this.waitForPageLoad();
            
            // Add longer delay to seem more human
            await this.sleep(2000 + Math.random() * 2000); // 2-4 seconds
            
            // Scroll to ensure comment section is visible
            await this.scrollToCommentSection();
            
            // Wait before interacting with comment input
            await this.sleep(1500 + Math.random() * 1500); // 1.5-3 seconds
            
            // Find the comment input
            const commentInput = await this.findCommentInput();
            if (!commentInput) {
                throw new Error('Comment input not found');
            }
            
            console.log('Found comment input, waiting before interaction...');
            
            // Wait a bit more before interacting (human behavior)
            await this.sleep(1000 + Math.random() * 2000); // 1-3 seconds
            
            // Check initial state of post button
            let postButton = await this.findPostButton();
            if (postButton) {
                const initialDisabled = postButton.getAttribute('aria-disabled') === 'true';
                console.log('Post button initially disabled:', initialDisabled);
            }
            
            // Enhance comment with mentions and emojis to trigger Draft.js validation
            const enhancedComment = this.enhanceCommentForTikTok(comment, url);
            console.log('Enhanced comment:', enhancedComment);
            
            // Simulate very human-like typing with pauses
            await this.typeCommentSlow(commentInput, enhancedComment);
            
            // Wait longer before checking button state
            await this.sleep(2000 + Math.random() * 1000); // 2-3 seconds
            
            postButton = await this.findPostButton();
            if (!postButton) {
                throw new Error('Post button not found after typing');
            }
            
            const finalDisabled = postButton.getAttribute('aria-disabled') === 'true';
            console.log('Post button disabled after typing:', finalDisabled);
            
            if (finalDisabled) {
                console.log('Button still disabled, trying alternative activation methods...');
                
                // Try alternative methods to trigger Draft.js recognition
                await this.tryAlternativeActivation(commentInput);
            }
            
            // Wait before clicking (human would read their comment)
            await this.sleep(1000 + Math.random() * 2000); // 1-3 seconds
            
            // Click the post button
            postButton.click();
            
            // Wait for the comment to be posted
            await this.sleep(3000 + Math.random() * 2000); // 3-5 seconds
            
            // Verify comment was posted (optional)
            const success = await this.verifyCommentPosted();
            
            // If comment was posted successfully, remove URL and show alert
            if (success) {
                // Remove current URL from the text area
                await this.removeUrlFromStorage(url);
                
                // Display alert indicating comment has been posted
                // alert('Comment has been posted successfully!');
                
                // Request the next URL to be processed
                await this.processNextUrl();
            }
            
            this.sendMessageSafely({
                action: 'commentPosted',
                success: success,
                url: url
            });
            
        } catch (error) {
            console.error('Comment process error:', error.message || error.toString());
            this.sendMessageSafely({
                action: 'commentPosted',
                success: false,
                url: url
            });
        } finally {
            // Clear timeout if process completes normally
            if (typeof timeoutId !== 'undefined') {
                clearTimeout(timeoutId);
            }
            this.isProcessing = false;
        }
    }
    
    async moveToNextUrlAfterTimeout(currentUrl) {
        console.log(`🔄 Timeout reached - moving to next URL: ${currentUrl}`);
        
        // Remove current URL from storage and process next
        await this.removeUrlFromStorage(currentUrl);
        await this.processNextUrl();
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
        console.log('Gently scrolling to comment section...');
        
        // Much slower, more human-like scrolling
        const scrollSteps = 2; // Fewer steps
        const scrollDistance = window.innerHeight * 0.6; // Smaller steps
        
        for (let i = 0; i < scrollSteps; i++) {
            // Random scroll amount for human-like behavior
            const randomScroll = scrollDistance + (Math.random() * 200 - 100);
            window.scrollBy({ 
                top: randomScroll, 
                behavior: 'smooth' 
            });
            
            // Longer pause between scrolls
            await this.sleep(1500 + Math.random() * 1000); // 1.5-2.5 seconds
        }
        
        // Try to find and gently scroll to comment section
        const commentSelectors = [
            '.css-17kdrdu-5e6d46e3--DivCommentInputContainer',
            '[data-e2e="comment-input"]',
            '.DraftEditor-root'
        ];
        
        let commentSection = null;
        for (const selector of commentSelectors) {
            commentSection = document.querySelector(selector);
            if (commentSection) break;
        }
        
        if (commentSection) {
            console.log('Found comment section, scrolling gently...');
            
            // Very gentle scroll to comment section
            commentSection.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center' 
            });
            
            // Longer wait after scrolling
            await this.sleep(2000 + Math.random() * 1500); // 2-3.5 seconds
        }
        
        // Additional gentle scroll to ensure visibility
        const commentInput = document.querySelector('.public-DraftEditor-content[contenteditable="true"]');
        if (commentInput) {
            console.log('Fine-tuning scroll to comment input...');
            
            commentInput.scrollIntoView({ 
                behavior: 'smooth', 
                block: 'center' 
            });
            
            await this.sleep(1500 + Math.random() * 1000); // 1.5-2.5 seconds
        }
        
        console.log('Scrolling complete');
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
            
            // Fallback selectors (removed invalid :contains() selectors)
            'button[type="submit"]',
            '.comment-post-button'
        ];
        
        for (let i = 0; i < 5; i++) {
            for (const selector of selectors) {
                const button = document.querySelector(selector);
                if (button && this.isElementVisible(button)) {
                    // For the main post button, return it even if disabled - we'll check later
                    const hasPostAttr = button.getAttribute('data-e2e') === 'comment-post';
                    if (hasPostAttr) {
                        return button;
                    }
                    
                    // For other buttons, check if they're enabled and contain "Post" text
                    const isDisabled = button.getAttribute('aria-disabled') === 'true' || 
                                     button.disabled === true;
                    
                    if (!isDisabled) {
                        const text = button.textContent?.toLowerCase() || '';
                        if (text.includes('post') || text.includes('submit')) {
                            return button;
                        }
                    }
                }
            }
            
            // Also look for buttons near comment input by traversing the DOM
            const commentInput = await this.findCommentInput();
            if (commentInput) {
                const container = commentInput.closest('.css-1017hsk-5e6d46e3--DivCommentInputWrapper, .css-17kdrdu-5e6d46e3--DivCommentInputContainer');
                if (container) {
                    const nearbyButton = container.querySelector('[data-e2e="comment-post"]');
                    if (nearbyButton && this.isElementVisible(nearbyButton)) {
                        return nearbyButton;
                    }
                }
            }
            
            await this.sleep(500);
        }
        
        return null;
    }
    
    async typeCommentSlow(input, comment) {
        console.log('Starting slow, human-like typing...');
        
        // Check if this is a Draft.js editor
        const isDraftEditor = input.classList.contains('public-DraftEditor-content') || 
                             input.closest('.DraftEditor-root') !== null;
        
        console.log('Is Draft.js editor:', isDraftEditor);
        
        try {
            if (isDraftEditor) {
                await this.typeSlowToDraftEditor(input, comment);
            } else {
                await this.typeSlowToRegularInput(input, comment);
            }
            
        } catch (error) {
            console.error('Slow typing failed:', error.message || error.toString());
            throw error;
        }
        
        console.log('Finished slow typing');
    }
    
    async typeSlowToDraftEditor(editor, comment) {
        console.log('Starting very slow Draft.js typing...');
        
        try {
            // Step 1: Very gentle activation
            await this.gentleActivateDraftEditor(editor);
            
            // Step 2: Human-like pause before typing
            await this.sleep(800 + Math.random() * 1200); // 0.8-2 seconds
            
            // Step 3: Gentle clearing
            await this.gentleClearDraftEditor(editor);
            
            // Step 4: Another human pause
            await this.sleep(500 + Math.random() * 1000); // 0.5-1.5 seconds
            
            // Step 5: Critical first character simulation
            await this.simulateFirstCharacterTyping(editor, comment);
            
            // Step 6: Type the rest using React-aware method
            if (comment.length > 1) {
                await this.typeRestOfCommentReactAware(editor, comment.substring(1));
            }
            
            // Step 7: Final gentle events
            await this.gentleFinalizeDraft(editor);
            
        } catch (error) {
            console.log('Slow Draft editor typing error:', error.message || error.toString());
            throw error;
        }
    }
    
    async gentleActivateDraftEditor(editor) {
        console.log('Gently activating editor...');
        
        // Very simple, gentle activation to avoid detection
        editor.focus();
        await this.sleep(300 + Math.random() * 200);
        
        // Single gentle click
        editor.click();
        await this.sleep(500 + Math.random() * 500);
        
        // Focus again
        editor.focus();
        await this.sleep(400 + Math.random() * 400);
    }
    
    async gentleClearDraftEditor(editor) {
        console.log('Gently clearing editor...');
        
        // Very simple clearing - just try to select and delete gently
        try {
            editor.focus();
            await this.sleep(200);
            
            // Try a gentle Ctrl+A
            document.execCommand('selectAll');
            await this.sleep(300 + Math.random() * 200);
            
            // Gentle delete
            document.execCommand('delete', false, null);
            await this.sleep(400 + Math.random() * 300);
            
        } catch (e) {
            console.log('Gentle clear failed, continuing...');
        }
    }
    
    async typeVerySlowly(editor, comment) {
        console.log('Typing very slowly:', comment);
        
        for (let i = 0; i < comment.length; i++) {
            const char = comment[i];
            
            // Ensure gentle focus
            editor.focus();
            await this.sleep(50 + Math.random() * 100);
            
            // Special handling for @ symbol (mention trigger)
            if (char === '@') {
                console.log('Typing @ symbol - this might trigger TikTok validation');
                await this.typeSpecialCharacter(editor, char);
            } else if (char === '#') {
                console.log('Typing # symbol - hashtag trigger');
                await this.typeSpecialCharacter(editor, char);
            } else {
                // Simple character insertion
                try {
                    document.execCommand('insertText', false, char);
                    
                    // Very gentle input event
                    editor.dispatchEvent(new Event('input', { bubbles: true }));
                    
                } catch (e) {
                    console.log(`Failed to type character: ${char}`);
                }
            }
            
            // Human-like typing delay with extra pause for special characters
            const isSpecialChar = char === '@' || char === '#' || /[🔥💯😍🤩👏❤️😂🙌✨💫]/.test(char);
            let delay;
            if (isSpecialChar) {
                delay = 400 + Math.random() * 600; // Longer pause for special chars
            } else if (char === ' ') {
                delay = 200 + Math.random() * 300; // Space: 200-500ms
            } else if (i === 0) {
                delay = 300 + Math.random() * 500; // First char: 300-800ms
            } else if (Math.random() < 0.1) {
                delay = 800 + Math.random() * 1200; // Random long pause: 800-2000ms
            } else {
                delay = 100 + Math.random() * 300; // Normal: 100-400ms
            }
            
            await this.sleep(delay);
            
            // Check placeholder status after first few characters
            if (i <= 2) {
                const placeholder = editor.closest('.DraftEditor-root')?.querySelector('.public-DraftEditorPlaceholder-root');
                if (placeholder) {
                    const isHidden = window.getComputedStyle(placeholder).display === 'none';
                    console.log(`Placeholder hidden after char ${i + 1}:`, isHidden);
                }
            }
        }
        
        console.log('Finished very slow typing');
    }
    
    async typeSpecialCharacter(editor, char) {
        // Type special characters with extra simulation
        try {
            // Focus first
            editor.focus();
            await this.sleep(100);
            
            // Simulate keydown for special character
            const keydownEvent = new KeyboardEvent('keydown', {
                key: char,
                char: char,
                charCode: char.charCodeAt(0),
                keyCode: char.charCodeAt(0),
                which: char.charCodeAt(0),
                bubbles: true,
                cancelable: true
            });
            editor.dispatchEvent(keydownEvent);
            await this.sleep(50);
            
            // Insert the character
            document.execCommand('insertText', false, char);
            
            // Multiple input events to ensure recognition
            editor.dispatchEvent(new Event('input', { bubbles: true }));
            await this.sleep(50);
            editor.dispatchEvent(new Event('change', { bubbles: true }));
            
            // Keyup event
            const keyupEvent = new KeyboardEvent('keyup', {
                key: char,
                char: char,
                charCode: char.charCodeAt(0),
                keyCode: char.charCodeAt(0),
                which: char.charCodeAt(0),
                bubbles: true,
                cancelable: true
            });
            editor.dispatchEvent(keyupEvent);
            
        } catch (e) {
            console.log('Special character typing failed:', e);
            // Fallback to simple insert
            document.execCommand('insertText', false, char);
            editor.dispatchEvent(new Event('input', { bubbles: true }));
        }
    }
    
    async gentleFinalizeDraft(editor) {
        console.log('Gently finalizing input...');
        
        // Very simple finalization
        editor.focus();
        await this.sleep(300 + Math.random() * 500);
        
        // Single gentle event
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        await this.sleep(500 + Math.random() * 500);
        
        // Optional gentle blur/focus
        editor.blur();
        await this.sleep(200);
        editor.focus();
        await this.sleep(800 + Math.random() * 1200);
    }
    
    async simulateFirstCharacterTyping(editor, comment) {
        if (!comment || comment.length === 0) return;
        
        console.log('Simulating React-aware first character typing...');
        const firstChar = comment[0];
        
        try {
            // Step 1: Find the React fiber node
            const reactFiber = this.getReactFiber(editor);
            if (!reactFiber) {
                console.log('React fiber not found, falling back to DOM manipulation');
                return this.fallbackTyping(editor, firstChar);
            }
            
            console.log('Found React fiber, using React-native approach');
            
            // Step 2: Focus the editor properly
            editor.focus();
            await this.sleep(200);
            
            // Step 3: Create a synthetic React event
            const syntheticEvent = this.createSyntheticInputEvent(editor, firstChar);
            
            // Step 4: Find and trigger React's onChange handler
            const onChange = this.findReactOnChangeHandler(reactFiber);
            if (onChange) {
                console.log('Found React onChange handler, triggering...');
                onChange(syntheticEvent);
                await this.sleep(100);
            }
            
            // Step 5: Update the DOM content to match React's expected state
            editor.textContent = firstChar;
            
            // Step 6: Trigger React's internal state update
            this.triggerReactStateUpdate(editor, firstChar);
            
            // Step 7: Force React to re-render
            await this.forceReactRerender(reactFiber);
            
            // Step 8: Validation
            await this.sleep(300);
            this.validateReactState(editor);
            
        } catch (error) {
            console.error('React-aware typing failed:', error);
            return this.fallbackTyping(editor, firstChar);
        }
    }
    
    getReactFiber(element) {
        // React fiber keys used by React 16+
        const possibleKeys = [
            '__reactInternalInstance',
            '__reactFiber',
            '_reactInternalFiber',
            '_reactInternalInstance'
        ];
        
        for (const key of possibleKeys) {
            if (element[key]) {
                console.log(`Found React fiber via ${key}`);
                return element[key];
            }
        }
        
        // Try to find fiber in parent elements
        let current = element;
        while (current && current.parentNode) {
            current = current.parentNode;
            for (const key of possibleKeys) {
                if (current[key]) {
                    console.log(`Found React fiber in parent via ${key}`);
                    return current[key];
                }
            }
        }
        
        return null;
    }
    
    createSyntheticInputEvent(target, data) {
        // Create a React-like synthetic event
        const event = {
            target: {
                value: data,
                textContent: data,
                innerText: data
            },
            currentTarget: target,
            type: 'input',
            bubbles: true,
            cancelable: true,
            isTrusted: true,
            timeStamp: Date.now(),
            preventDefault: () => {},
            stopPropagation: () => {}
        };
        
        return event;
    }
    
    findReactOnChangeHandler(fiber) {
        // Look for onChange in props
        let current = fiber;
        let attempts = 0;
        
        while (current && attempts < 10) {
            if (current.memoizedProps && current.memoizedProps.onChange) {
                return current.memoizedProps.onChange;
            }
            
            if (current.pendingProps && current.pendingProps.onChange) {
                return current.pendingProps.onChange;
            }
            
            // Check for onInput as well (alternative handler)
            if (current.memoizedProps && current.memoizedProps.onInput) {
                return current.memoizedProps.onInput;
            }
            
            current = current.return || current.parent;
            attempts++;
        }
        
        return null;
    }
    
    triggerReactStateUpdate(element, value) {
        // Try to trigger React's internal mechanisms
        try {
            // Method 1: Trigger input event with React-like properties
            const inputEvent = new Event('input', { bubbles: true });
            inputEvent.simulated = true;
            
            // Add React-specific properties
            Object.defineProperty(inputEvent, 'target', {
                value: {
                    value: value,
                    textContent: value,
                    innerText: value
                },
                enumerable: true
            });
            
            element.dispatchEvent(inputEvent);
            
            // Method 2: Trigger change event
            const changeEvent = new Event('change', { bubbles: true });
            changeEvent.simulated = true;
            element.dispatchEvent(changeEvent);
            
        } catch (e) {
            console.log('React state update trigger failed:', e);
        }
    }
    
    async forceReactRerender(fiber) {
        try {
            // Method 1: Try to trigger a re-render by calling forceUpdate if available
            let current = fiber;
            let attempts = 0;
            
            while (current && attempts < 10) {
                if (current.stateNode && current.stateNode.forceUpdate) {
                    console.log('Calling React forceUpdate');
                    current.stateNode.forceUpdate();
                    await this.sleep(100);
                    return;
                }
                
                current = current.return || current.parent;
                attempts++;
            }
            
            // Method 2: Try to trigger setState if available
            current = fiber;
            attempts = 0;
            
            while (current && attempts < 10) {
                if (current.stateNode && current.stateNode.setState) {
                    console.log('Calling React setState');
                    current.stateNode.setState({});
                    await this.sleep(100);
                    return;
                }
                
                current = current.return || current.parent;
                attempts++;
            }
            
        } catch (e) {
            console.log('Force re-render failed:', e);
        }
    }
    
    validateReactState(editor) {
        const placeholder = editor.closest('.DraftEditor-root')?.querySelector('.public-DraftEditorPlaceholder-root');
        const postButton = document.querySelector('[data-e2e="comment-post"]');
        
        console.log('React validation results:');
        console.log('- Editor content:', editor.textContent);
        console.log('- Placeholder exists:', !!placeholder);
        console.log('- Placeholder visible:', placeholder ? window.getComputedStyle(placeholder).display !== 'none' : false);
        console.log('- Post button enabled:', postButton ? postButton.getAttribute('aria-disabled') !== 'true' : false);
    }
    
    fallbackTyping(editor, char) {
        console.log('Using fallback DOM typing');
        editor.textContent = char;
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        editor.dispatchEvent(new Event('change', { bubbles: true }));
    }
    
    async typeRestOfCommentReactAware(editor, remainingText) {
        console.log('Typing rest of comment with React awareness:', remainingText);
        
        const reactFiber = this.getReactFiber(editor);
        const onChange = reactFiber ? this.findReactOnChangeHandler(reactFiber) : null;
        
        for (let i = 0; i < remainingText.length; i++) {
            const char = remainingText[i];
            const currentText = editor.textContent + char;
            
            // Update DOM content
            editor.textContent = currentText;
            
            // Create synthetic event for this character
            if (onChange) {
                const syntheticEvent = this.createSyntheticInputEvent(editor, currentText);
                onChange(syntheticEvent);
            }
            
            // Trigger React state update
            this.triggerReactStateUpdate(editor, currentText);
            
            // Human-like delay
            const isSpecialChar = char === '@' || char === '#' || /[🔥💯😍🤩👏❤️😂🙌✨💫]/.test(char);
            const delay = isSpecialChar ? 
                (400 + Math.random() * 600) : 
                (120 + Math.random() * 280);
            
            await this.sleep(delay);
        }
        
        // Final React update
        if (reactFiber) {
            await this.forceReactRerender(reactFiber);
        }
    }
    
    async tryAlternativeActivation(editor) {
        console.log('Trying alternative Draft.js activation methods...');
        
        // Method 1: Trigger Draft.js onChange manually
        await this.triggerDraftOnChange(editor);
        
        // Method 2: Focus/blur cycle with events
        await this.triggerFocusBlurCycle(editor);
        
        // Method 3: Simulate clipboard paste
        await this.simulateClipboardPaste(editor);
        
        // Method 4: Try React event simulation
        await this.triggerReactEvents(editor);
        
        // Method 5: Mutation observer trigger
        await this.triggerMutationEvents(editor);
        
        // Method 6: Selection manipulation
        await this.triggerSelectionEvents(editor);
        
        return true;
    }
    
    async triggerDraftOnChange(editor) {
        console.log('Method 1: Triggering Draft.js onChange...');
        
        try {
            // Try to find and trigger Draft.js onChange directly
            const draftRoot = editor.closest('.DraftEditor-root');
            if (draftRoot) {
                // Look for React instance on the node
                const reactKey = Object.keys(draftRoot).find(key => 
                    key.startsWith('__reactInternalInstance') || key.startsWith('_reactInternalFiber')
                );
                
                if (reactKey) {
                    console.log('Found React instance, attempting onChange trigger');
                    // Trigger change event on the React component
                    const changeEvent = new Event('change', { bubbles: true });
                    draftRoot.dispatchEvent(changeEvent);
                }
            }
            
            // Also try triggering on the editor itself
            editor.dispatchEvent(new Event('change', { bubbles: true }));
            editor.dispatchEvent(new CustomEvent('draftChange', { bubbles: true }));
            
            await this.sleep(300);
        } catch (e) {
            console.log('Draft onChange trigger failed');
        }
    }
    
    async triggerFocusBlurCycle(editor) {
        console.log('Method 2: Focus/blur cycle with comprehensive events...');
        
        try {
            // Multiple focus/blur cycles with different event types
            for (let i = 0; i < 3; i++) {
                editor.blur();
                await this.sleep(100);
                
                editor.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
                await this.sleep(50);
                
                editor.focus();
                await this.sleep(100);
                
                editor.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
                editor.dispatchEvent(new Event('input', { bubbles: true }));
                await this.sleep(150);
            }
        } catch (e) {
            console.log('Focus/blur cycle failed');
        }
    }
    
    async simulateClipboardPaste(editor) {
        console.log('Method 3: Simulating clipboard paste...');
        
        try {
            editor.focus();
            await this.sleep(200);
            
            // Get current content
            const currentText = editor.textContent || editor.innerText || '';
            
            // Simulate Ctrl+A to select all
            editor.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'a',
                code: 'KeyA',
                ctrlKey: true,
                bubbles: true
            }));
            await this.sleep(100);
            
            // Simulate Ctrl+V (paste) - this often triggers different validation
            editor.dispatchEvent(new KeyboardEvent('keydown', {
                key: 'v',
                code: 'KeyV',
                ctrlKey: true,
                bubbles: true
            }));
            await this.sleep(50);
            
            // Simulate paste event
            const pasteEvent = new ClipboardEvent('paste', {
                bubbles: true,
                cancelable: true,
                clipboardData: new DataTransfer()
            });
            
            // Try to set clipboard data
            try {
                pasteEvent.clipboardData.setData('text/plain', currentText);
            } catch (e) {
                console.log('Clipboard data setting failed');
            }
            
            editor.dispatchEvent(pasteEvent);
            await this.sleep(100);
            
            // Re-insert the text
            document.execCommand('insertText', false, currentText);
            editor.dispatchEvent(new Event('input', { bubbles: true }));
            
            await this.sleep(300);
        } catch (e) {
            console.log('Clipboard paste simulation failed');
        }
    }
    
    async triggerReactEvents(editor) {
        console.log('Method 4: Triggering React-specific events...');
        
        try {
            // React-specific events that might trigger state updates
            const reactEvents = [
                'onInput',
                'onChange', 
                'onKeyUp',
                'onFocus',
                'onCompositionEnd'
            ];
            
            for (const eventName of reactEvents) {
                const customEvent = new CustomEvent(eventName, {
                    bubbles: true,
                    detail: { synthetic: true }
                });
                editor.dispatchEvent(customEvent);
                await this.sleep(50);
            }
            
            // Trigger input with more realistic data
            const syntheticInputEvent = new CustomEvent('input', {
                bubbles: true,
                detail: {
                    target: editor,
                    currentTarget: editor,
                    nativeEvent: true
                }
            });
            editor.dispatchEvent(syntheticInputEvent);
            
            await this.sleep(300);
        } catch (e) {
            console.log('React events trigger failed');
        }
    }
    
    async triggerMutationEvents(editor) {
        console.log('Method 5: Triggering DOM mutations...');
        
        try {
            // Create subtle DOM mutations that might trigger observers
            const contentDiv = editor.querySelector('[data-contents="true"]');
            if (contentDiv) {
                // Add and remove an invisible element
                const invisibleSpan = document.createElement('span');
                invisibleSpan.style.display = 'none';
                invisibleSpan.textContent = '';
                
                contentDiv.appendChild(invisibleSpan);
                await this.sleep(100);
                
                contentDiv.removeChild(invisibleSpan);
                await this.sleep(100);
                
                // Trigger mutation-related events
                editor.dispatchEvent(new Event('DOMNodeInserted', { bubbles: true }));
                editor.dispatchEvent(new Event('DOMNodeRemoved', { bubbles: true }));
                editor.dispatchEvent(new Event('DOMSubtreeModified', { bubbles: true }));
            }
            
            await this.sleep(200);
        } catch (e) {
            console.log('Mutation events trigger failed');
        }
    }
    
    async triggerSelectionEvents(editor) {
        console.log('Method 6: Triggering selection change events...');
        
        try {
            const selection = window.getSelection();
            const range = document.createRange();
            
            // Create multiple selection changes
            for (let i = 0; i < 3; i++) {
                // Select different parts of the content
                range.selectNodeContents(editor);
                selection.removeAllRanges();
                selection.addRange(range);
                
                // Trigger selection events
                document.dispatchEvent(new Event('selectionchange'));
                editor.dispatchEvent(new Event('select', { bubbles: true }));
                
                await this.sleep(100);
                
                // Collapse selection to end
                range.collapse(false);
                selection.removeAllRanges();
                selection.addRange(range);
                
                await this.sleep(100);
            }
            
            // Final input event after selection manipulation
            editor.dispatchEvent(new Event('input', { bubbles: true }));
            await this.sleep(200);
            
        } catch (e) {
            console.log('Selection events trigger failed');
        }
    }
    
    async triggerManualKeystroke(editor) {
        console.log('Triggering manual keystroke to activate Draft.js...');
        
        try {
            // Focus the editor
            editor.focus();
            editor.click();
            await this.sleep(300);
            
            // Position cursor at the end of existing content
            const range = document.createRange();
            const selection = window.getSelection();
            
            // Find the content div
            const contentDiv = editor.querySelector('[data-contents="true"]') || editor;
            
            // Move cursor to the very end
            range.selectNodeContents(contentDiv);
            range.collapse(false); // Collapse to end
            selection.removeAllRanges();
            selection.addRange(range);
            
            await this.sleep(200);
            
            // Method 1: Try adding and removing a space at the end
            console.log('Method 1: Adding/removing space...');
            await this.addAndRemoveSpace(editor);
            
            // Method 2: If that doesn't work, try retyping the last character
            console.log('Method 2: Retyping last character...');
            await this.retypeLastCharacter(editor);
            
            // Method 3: Trigger a more comprehensive manual input simulation
            console.log('Method 3: Comprehensive input simulation...');
            await this.comprehensiveInputTrigger(editor);
            
            return true;
            
        } catch (error) {
            console.log('Manual keystroke trigger failed:', error.message);
            return false;
        }
    }
    
    async addAndRemoveSpace(editor) {
        try {
            editor.focus();
            
            // Add a space
            document.execCommand('insertText', false, ' ');
            await this.sleep(100);
            
            // Trigger input event
            editor.dispatchEvent(new Event('input', { bubbles: true }));
            await this.sleep(200);
            
            // Remove the space with backspace
            document.execCommand('delete', false, null);
            await this.sleep(100);
            
            // Trigger input event again
            editor.dispatchEvent(new Event('input', { bubbles: true }));
            await this.sleep(200);
            
        } catch (e) {
            console.log('Add/remove space failed');
        }
    }
    
    async retypeLastCharacter(editor) {
        try {
            editor.focus();
            
            // Try to get the last character by selecting and retyping it
            const contentDiv = editor.querySelector('[data-contents="true"]');
            if (contentDiv) {
                const textContent = contentDiv.textContent || '';
                if (textContent.length > 0) {
                    const lastChar = textContent.charAt(textContent.length - 1);
                    
                    // Delete last character
                    document.execCommand('delete', false, null);
                    await this.sleep(150);
                    
                    // Retype it
                    document.execCommand('insertText', false, lastChar);
                    await this.sleep(100);
                    
                    // Trigger events
                    editor.dispatchEvent(new Event('input', { bubbles: true }));
                    await this.sleep(200);
                }
            }
            
        } catch (e) {
            console.log('Retype last character failed');
        }
    }
    
    async comprehensiveInputTrigger(editor) {
        try {
            editor.focus();
            await this.sleep(100);
            
            // Simulate a very realistic keystroke sequence for a single character
            const testChar = 'a';
            
            // Complete keystroke simulation
            const keydownEvent = new KeyboardEvent('keydown', {
                key: testChar,
                code: 'KeyA',
                keyCode: 65,
                which: 65,
                bubbles: true,
                cancelable: true,
                composed: true,
                view: window
            });
            
            const keyupEvent = new KeyboardEvent('keyup', {
                key: testChar,
                code: 'KeyA', 
                keyCode: 65,
                which: 65,
                bubbles: true,
                cancelable: true,
                composed: true,
                view: window
            });
            
            const inputEvent = new InputEvent('input', {
                inputType: 'insertText',
                data: testChar,
                bubbles: true,
                cancelable: false,
                composed: true,
                view: window
            });
            
            // Fire the sequence
            editor.dispatchEvent(keydownEvent);
            await this.sleep(10);
            
            document.execCommand('insertText', false, testChar);
            await this.sleep(10);
            
            editor.dispatchEvent(inputEvent);
            await this.sleep(10);
            
            editor.dispatchEvent(keyupEvent);
            await this.sleep(100);
            
            // Now delete the test character
            document.execCommand('delete', false, null);
            await this.sleep(10);
            
            editor.dispatchEvent(new InputEvent('input', {
                inputType: 'deleteContentBackward',
                bubbles: true,
                cancelable: false,
                composed: true,
                view: window
            }));
            
            await this.sleep(200);
            
        } catch (e) {
            console.log('Comprehensive input trigger failed');
        }
    }
    
    async typeSlowToRegularInput(input, comment) {
        try {
            // Clear existing content gently
            if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
                input.value = '';
            } else if (input.contentEditable === 'true') {
                input.textContent = '';
            }
            
            input.focus();
            await this.sleep(500 + Math.random() * 500);
            
            // Type character by character slowly
            for (let i = 0; i < comment.length; i++) {
                const char = comment[i];
                
                if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
                    input.value += char;
                } else if (input.contentEditable === 'true') {
                    input.textContent += char;
                }
                
                input.dispatchEvent(new Event('input', { bubbles: true }));
                
                // Slow, human-like delay
                const delay = 150 + Math.random() * 350; // 150-500ms
                await this.sleep(delay);
            }
            
            // Gentle final event
            input.dispatchEvent(new Event('change', { bubbles: true }));
            await this.sleep(500);
            
        } catch (error) {
            console.log('Regular slow typing error:', error.message || error.toString());
            throw error;
        }
    }
    
    async typeToDraftEditor(editor, comment) {
        console.log('Starting Draft.js editor activation...');
        
        try {
            // Step 1: Properly focus and activate the editor
            await this.activateDraftEditor(editor);
            
            // Step 2: Clear any existing content and remove placeholder
            await this.clearDraftEditorContent(editor);
            
            // Step 3: Verify the editor is ready for input
            await this.verifyEditorReady(editor);
            
            // Step 4: Type the comment
            await this.typeIntoDraftEditor(editor, comment);
            
            // Step 5: Finalize the input
            await this.finalizeDraftInput(editor);
            
            console.log('Draft.js typing completed');
            
        } catch (error) {
            console.error('Draft editor typing error:', error.message || error.toString());
            throw error;
        }
    }
    
    async activateDraftEditor(editor) {
        console.log('Activating Draft.js editor with human simulation...');
        
        // Get editor position for realistic mouse events
        const rect = editor.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;
        
        // 1. Mouse hover (human-like approach)
        editor.dispatchEvent(new MouseEvent('mouseover', {
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            view: window
        }));
        await this.sleep(100);
        
        // 2. Mouse move (cursor positioning)
        editor.dispatchEvent(new MouseEvent('mousemove', {
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            view: window
        }));
        await this.sleep(50);
        
        // 3. Mouse down (start of click)
        editor.dispatchEvent(new MouseEvent('mousedown', {
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            button: 0,
            buttons: 1,
            view: window
        }));
        await this.sleep(80); // Human-like click duration
        
        // 4. Mouse up (end of click)
        editor.dispatchEvent(new MouseEvent('mouseup', {
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            button: 0,
            buttons: 0,
            view: window
        }));
        await this.sleep(50);
        
        // 5. Click event (browser generated)
        editor.dispatchEvent(new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            clientX: centerX,
            clientY: centerY,
            button: 0,
            buttons: 0,
            view: window
        }));
        await this.sleep(100);
        
        // 6. Focus events (natural sequence)
        editor.dispatchEvent(new FocusEvent('focusin', { 
            bubbles: true,
            view: window
        }));
        await this.sleep(50);
        
        editor.focus();
        await this.sleep(100);
        
        editor.dispatchEvent(new FocusEvent('focus', { 
            bubbles: true,
            view: window
        }));
        await this.sleep(200);
        
        // 7. Additional click to ensure cursor positioning
        editor.click();
        await this.sleep(150);
        
        console.log('Editor activation complete');
    }
    
    async clearDraftEditorContent(editor) {
        console.log('Clearing Draft.js content with human simulation...');
        
        // First, ensure editor is focused and active
        editor.focus();
        editor.click();
        await this.sleep(200);
        
        // Method 1: Simulate human clearing by typing and deleting
        try {
            // Type a character first to activate the editor and remove placeholder
            await this.simulateHumanKeystroke(editor, 'a');
            await this.sleep(100);
            
            // Now delete it with backspace (more human-like than delete)
            await this.simulateBackspace(editor);
            await this.sleep(200);
            
            // Check if placeholder is gone
            const placeholder = editor.closest('.DraftEditor-root')?.querySelector('.public-DraftEditorPlaceholder-root');
            if (placeholder) {
                const isHidden = window.getComputedStyle(placeholder).display === 'none';
                console.log('Placeholder hidden after human clear:', isHidden);
                
                if (!isHidden) {
                    // Try selecting all and deleting
                    await this.selectAllAndDelete(editor);
                }
            }
            
        } catch (e) {
            console.log('Human clear method failed:', e);
        }
    }
    
    async simulateHumanKeystroke(editor, char) {
        // Simulate a complete human keystroke with all proper events
        const keyCode = char.charCodeAt(0);
        const keyUpper = char.toUpperCase();
        
        // 1. Keydown event (pressed key)
        const keydownEvent = new KeyboardEvent('keydown', {
            key: char,
            code: `Key${keyUpper}`,
            keyCode: keyCode,
            which: keyCode,
            charCode: 0,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(keydownEvent);
        await this.sleep(15);
        
        // 2. Keypress event (character input)
        const keypressEvent = new KeyboardEvent('keypress', {
            key: char,
            code: `Key${keyUpper}`,
            keyCode: keyCode,
            which: keyCode,
            charCode: keyCode,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(keypressEvent);
        await this.sleep(15);
        
        // 3. BeforeInput event (modern browsers)
        const beforeInputEvent = new InputEvent('beforeinput', {
            inputType: 'insertText',
            data: char,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(beforeInputEvent);
        await this.sleep(10);
        
        // 4. Actually insert the text
        document.execCommand('insertText', false, char);
        await this.sleep(10);
        
        // 5. Input event (content changed)
        const inputEvent = new InputEvent('input', {
            inputType: 'insertText',
            data: char,
            bubbles: true,
            cancelable: false,
            composed: true,
            view: window
        });
        editor.dispatchEvent(inputEvent);
        await this.sleep(15);
        
        // 6. Keyup event (released key)
        const keyupEvent = new KeyboardEvent('keyup', {
            key: char,
            code: `Key${keyUpper}`,
            keyCode: keyCode,
            which: keyCode,
            charCode: 0,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(keyupEvent);
    }
    
    async simulateBackspace(editor) {
        // Simulate human backspace key
        const keydownEvent = new KeyboardEvent('keydown', {
            key: 'Backspace',
            code: 'Backspace',
            keyCode: 8,
            which: 8,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(keydownEvent);
        await this.sleep(15);
        
        // BeforeInput for deletion
        const beforeInputEvent = new InputEvent('beforeinput', {
            inputType: 'deleteContentBackward',
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(beforeInputEvent);
        await this.sleep(10);
        
        // Execute the deletion
        document.execCommand('delete', false, null);
        await this.sleep(10);
        
        // Input event for deletion
        const inputEvent = new InputEvent('input', {
            inputType: 'deleteContentBackward',
            bubbles: true,
            cancelable: false,
            composed: true,
            view: window
        });
        editor.dispatchEvent(inputEvent);
        await this.sleep(15);
        
        // Keyup
        const keyupEvent = new KeyboardEvent('keyup', {
            key: 'Backspace',
            code: 'Backspace',
            keyCode: 8,
            which: 8,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(keyupEvent);
    }
    
    async selectAllAndDelete(editor) {
        // Ctrl+A to select all
        const selectAllEvent = new KeyboardEvent('keydown', {
            key: 'a',
            code: 'KeyA',
            keyCode: 65,
            which: 65,
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
            composed: true,
            view: window
        });
        editor.dispatchEvent(selectAllEvent);
        await this.sleep(100);
        
        // Delete selected content
        await this.simulateBackspace(editor);
    }
    
    async verifyEditorReady(editor) {
        console.log('Verifying editor is ready...');
        
        // Check if placeholder is still visible
        const placeholder = editor.closest('.DraftEditor-root')?.querySelector('.public-DraftEditorPlaceholder-root');
        if (placeholder) {
            const isVisible = window.getComputedStyle(placeholder).display !== 'none';
            console.log('Placeholder still visible:', isVisible);
            
            if (isVisible) {
                // Try to trigger focus again
                editor.focus();
                editor.click();
                await this.sleep(300);
            }
        }
        
        // Ensure cursor is positioned
        editor.focus();
        await this.sleep(200);
    }
    
    async typeIntoDraftEditor(editor, comment) {
        console.log('Typing into Draft.js editor:', comment);
        
        for (let i = 0; i < comment.length; i++) {
            const char = comment[i];
            
            // Ensure editor is focused before each character
            editor.focus();
            
            // Create a more realistic typing sequence
            await this.typeCharacterToDraft(editor, char);
            
            // Random human-like delay
            const delay = Math.random() * 120 + 80;
            await this.sleep(delay);
            
            // Check if placeholder disappeared after first character
            if (i === 0) {
                const placeholder = editor.closest('.DraftEditor-root')?.querySelector('.public-DraftEditorPlaceholder-root');
                if (placeholder) {
                    const stillVisible = window.getComputedStyle(placeholder).display !== 'none';
                    console.log('Placeholder visible after first character:', stillVisible);
                }
            }
        }
    }
    
    async typeCharacterToDraft(editor, char) {
        // Use the same human simulation for each character
        await this.simulateHumanKeystroke(editor, char);
    }
    
    async finalizeDraftInput(editor) {
        console.log('Finalizing Draft.js input...');
        
        // Final sequence to ensure Draft.js recognizes the complete input
        editor.focus();
        await this.sleep(200);
        
        // Trigger final events
        editor.dispatchEvent(new Event('input', { bubbles: true }));
        await this.sleep(100);
        
        editor.dispatchEvent(new Event('change', { bubbles: true }));
        await this.sleep(100);
        
        // Blur and refocus to trigger validation
        editor.blur();
        await this.sleep(100);
        editor.focus();
        await this.sleep(300);
        
        // Check final state
        const placeholder = editor.closest('.DraftEditor-root')?.querySelector('.public-DraftEditorPlaceholder-root');
        if (placeholder) {
            const stillVisible = window.getComputedStyle(placeholder).display !== 'none';
            console.log('Final placeholder visibility:', stillVisible);
        }
    }
    
    async typeToRegularInput(input, comment) {
        try {
            // Clear existing content
            if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
                input.value = '';
            } else if (input.contentEditable === 'true') {
                input.textContent = '';
            }
            
            input.focus();
            
            // Type character by character
            for (let i = 0; i < comment.length; i++) {
                const char = comment[i];
                
                if (input.tagName === 'TEXTAREA' || input.tagName === 'INPUT') {
                    input.value += char;
                } else if (input.contentEditable === 'true') {
                    input.textContent += char;
                }
                
                input.dispatchEvent(new Event('input', { bubbles: true }));
                
                // Random delay
                const delay = Math.random() * 100 + 50;
                await this.sleep(delay);
            }
            
            // Trigger final events
            input.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (error) {
            console.log('Regular input typing error:', error.message || error.toString());
            throw error;
        }
    }
    
    async verifyCommentPosted() {
        // Wait a bit for the comment to appear
        await this.sleep(2000);
        
        // Check if Draft.js editor content is cleared
        const draftEditor = document.querySelector('.public-DraftEditor-content[contenteditable="true"]');
        if (draftEditor) {
            const contentDiv = draftEditor.querySelector('[data-contents="true"]');
            if (contentDiv) {
                const textContent = contentDiv.textContent || contentDiv.innerText || '';
                if (!textContent.trim() || textContent.trim() === '') {
                    return true;
                }
            }
        }
        
        // Check if post button is disabled again
        const postButton = document.querySelector('[data-e2e="comment-post"]');
        if (postButton && postButton.getAttribute('aria-disabled') === 'true') {
            return true;
        }
        
        return true; // Assume success if no clear failure indicators
    }
    
    enhanceCommentForTikTok(originalComment, videoUrl = '') {
        // Extract publisher handle from URL
        const publisherHandle = this.extractPublisherHandle(videoUrl);
        
        // Common TikTok emojis that might trigger validation
        const commonEmojis = ['🔥', '💯', '😍', '🤩', '👏', '❤️', '😂', '🙌', '✨', '💫'];
        
        // Randomly decide what enhancements to add
        const shouldAddEmoji = Math.random() < 0.7; // 70% chance
        const shouldAddHashtag = Math.random() < 0.4; // 40% chance
        
        let enhancedComment = originalComment;
        
        // Add publisher mention at the beginning if we found one
        if (publisherHandle) {
            enhancedComment = `${publisherHandle} ${enhancedComment}`;
            console.log(`Added publisher mention: ${publisherHandle}`);
        }
        
        // Add emoji at the end
        if (shouldAddEmoji) {
            const randomEmoji = commonEmojis[Math.floor(Math.random() * commonEmojis.length)];
            enhancedComment = enhancedComment + ' ' + randomEmoji;
        }
        
        // Add hashtag
        if (shouldAddHashtag) {
            const hashtags = ['#fyp', '#viral', '#trending', '#amazing', '#cool'];
            const randomHashtag = hashtags[Math.floor(Math.random() * hashtags.length)];
            enhancedComment = enhancedComment + ' ' + randomHashtag;
        }
        
        return enhancedComment.trim();
    }
    
    extractPublisherHandle(videoUrl) {
        try {
            if (!videoUrl || typeof videoUrl !== 'string') {
                return null;
            }
            
            // Extract handle from TikTok URL pattern: https://www.tiktok.com/@username/video/...
            const urlPattern = /https?:\/\/(?:www\.)?tiktok\.com\/@([^\/]+)\/video\//i;
            const match = videoUrl.match(urlPattern);
            
            if (match && match[1]) {
                const handle = '@' + match[1];
                console.log(`Extracted publisher handle: ${handle} from URL: ${videoUrl}`);
                return handle;
            }
            
            // Fallback: try to get from current page URL if videoUrl parameter is not provided
            if (!videoUrl) {
                const currentUrl = window.location.href;
                const currentMatch = currentUrl.match(urlPattern);
                if (currentMatch && currentMatch[1]) {
                    const handle = '@' + currentMatch[1];
                    console.log(`Extracted publisher handle from current URL: ${handle}`);
                    return handle;
                }
            }
            
            console.log('Could not extract publisher handle from URL:', videoUrl);
            return null;
        } catch (error) {
            console.error('Error extracting publisher handle:', error);
            return null;
        }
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
    
    async processNextUrl() {
        try {
            console.log('Requesting next URL to process...');
            
            // Get the next URL from storage
            const response = await this.sendMessageSafely({
                action: 'getNextUrl'
            });
            
            if (!response) {
                console.log('Extension context invalidated - using localStorage fallback to get next URL');
                // Fallback: get next URL from localStorage
                const nextUrl = this.getNextUrlFromLocalStorage();
                if (nextUrl) {
                    console.log('Got next URL from localStorage:', nextUrl);
                    // Use default delay and continue
                    const delay = 15; // Default 15 seconds
                    console.log(`Moving to next video in ${delay} seconds...`);
                    await this.sleep(delay * 1000);
                    window.location.replace(nextUrl);
                } else {
                    console.log('All videos have been processed! Automation complete.');
                }
                return;
            }
            
            if (response && response.success && response.nextUrl) {
                console.log('Opening next URL:', response.nextUrl);
                
                // Get delay settings
                const delayResponse = await this.sendMessageSafely({
                    action: 'getDelaySettings'
                });
                
                if (!delayResponse) {
                    console.log('Extension context invalidated - using default delay');
                    // Use default delay if extension context is invalidated
                    const delay = 15; // Default 15 seconds
                    console.log(`Moving to next video in ${delay} seconds...`);
                    await this.sleep(delay * 1000);
                    window.location.replace(response.nextUrl);
                    return;
                }
                
                const delay = this.calculateRandomDelay(delayResponse);
                console.log(`Waiting ${delay} seconds before opening next URL...`);
                
                // Log status to user
                console.log(`Moving to next video in ${delay} seconds...`);
                
                // Wait for the delay
                await this.sleep(delay * 1000);
                
                // Navigate to the next URL (this will reload the page and re-initialize the content script)
                console.log('Navigating to next URL...');
                window.location.replace(response.nextUrl);
                
            } else if (response && response.success && !response.nextUrl) {
                console.log('No more URLs to process - automation complete');
                console.log('All videos have been processed! Automation complete.');
                
                // Notify background script that automation is complete
                this.sendMessageSafely({
                    action: 'automationComplete'
                });
            } else {
                console.error('Failed to get next URL:', response?.error);
            }
            
        } catch (error) {
            console.error('Error processing next URL:', error);
        }
    }
    
    calculateRandomDelay(delayResponse) {
        if (delayResponse && delayResponse.success) {
            const min = delayResponse.minDelay || 10;
            const max = delayResponse.maxDelay || 30;
            return Math.floor(Math.random() * (max - min + 1)) + min;
        }
        return 15; // Default delay
    }
    
    async removeUrlFromStorage(url) {
        try {
            console.log('Removing URL from localStorage:', url);
            
            // Use localStorage directly - most reliable method
            this.removeUrlFromLocalStorage(url);
            
            // Also try to sync with extension storage as backup
            try {
                const response = await this.sendMessageSafely({
                    action: 'removeUrlFromStorage',
                    url: url
                });
                console.log('Sync with extension storage:', response ? 'success' : 'failed');
            } catch (error) {
                console.log('Extension sync failed, but localStorage removal succeeded');
            }
            
            return true;
        } catch (error) {
            console.error('Error removing URL from storage:', error);
            return false;
        }
    }
    
    removeUrlFromLocalStorage(urlToRemove) {
        try {
            const urlsData = localStorage.getItem('tikTokExtensionUrls');
            if (urlsData) {
                const urls = urlsData.split('\n').map(url => url.trim()).filter(url => url.length > 0);
                const updatedUrls = urls.filter(url => url !== urlToRemove);
                
                // Save updated URLs back to localStorage
                localStorage.setItem('tikTokExtensionUrls', updatedUrls.join('\n'));
                
                console.log(`URL removed from localStorage: ${urlToRemove}`);
                console.log(`Remaining URLs: ${updatedUrls.length}`);
                
                // Notify popup to update its display
                this.sendMessageSafely({
                    action: 'updateUrls',
                    urls: updatedUrls.join('\n')
                });
                
                return true;
            }
            console.log('No URLs found in localStorage to remove');
            return false;
        } catch (error) {
            console.error('Error removing URL from localStorage:', error);
            return false;
        }
    }
    
    getNextUrlFromLocalStorage() {
        try {
            const urlsData = localStorage.getItem('tikTokExtensionUrls');
            if (urlsData) {
                const urls = urlsData.split('\n').map(url => url.trim()).filter(url => url.length > 0);
                const nextUrl = urls.length > 0 ? urls[0] : null;
                console.log(`Next URL from localStorage: ${nextUrl}`);
                console.log(`Total URLs remaining: ${urls.length}`);
                return nextUrl;
            }
            console.log('No URLs found in localStorage');
            return null;
        } catch (error) {
            console.error('Error getting next URL from localStorage:', error);
            return null;
        }
    }
    
    getAllUrlsFromLocalStorage() {
        try {
            const urlsData = localStorage.getItem('tikTokExtensionUrls') || '';
            const urls = urlsData.split('\n').map(url => url.trim()).filter(url => url.length > 0);
            console.log(`Total URLs in localStorage: ${urls.length}`);
            return urls;
        } catch (error) {
            console.error('Error getting all URLs from localStorage:', error);
            return [];
        }
    }
    
    saveUrlsToLocalStorage(urls) {
        try {
            const urlString = Array.isArray(urls) ? urls.join('\n') : urls;
            localStorage.setItem('tikTokExtensionUrls', urlString);
            console.log('URLs saved to localStorage');
            return true;
        } catch (error) {
            console.error('Error saving URLs to localStorage:', error);
            return false;
        }
    }
    
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize content script
new TikTokContentScript();
