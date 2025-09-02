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
            
            // Simulate very human-like typing with pauses
            await this.typeCommentSlow(commentInput, comment);
            
            // Wait longer before checking button state
            await this.sleep(2000 + Math.random() * 1000); // 2-3 seconds
            
            postButton = await this.findPostButton();
            if (!postButton) {
                throw new Error('Post button not found after typing');
            }
            
            const finalDisabled = postButton.getAttribute('aria-disabled') === 'true';
            console.log('Post button disabled after typing:', finalDisabled);
            
            if (finalDisabled) {
                throw new Error('Post button remained disabled - text may not have been recognized as human input');
            }
            
            // Wait before clicking (human would read their comment)
            await this.sleep(1000 + Math.random() * 2000); // 1-3 seconds
            
            // Click the post button
            postButton.click();
            
            // Wait for the comment to be posted
            await this.sleep(3000 + Math.random() * 2000); // 3-5 seconds
            
            // Verify comment was posted (optional)
            const success = await this.verifyCommentPosted();
            
            chrome.runtime.sendMessage({
                action: 'commentPosted',
                success: success,
                url: url
            });
            
        } catch (error) {
            console.error('Comment process error:', error.message || error.toString());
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
            
            // Step 5: Type very slowly with natural pauses
            await this.typeVerySlowly(editor, comment);
            
            // Step 6: Final gentle events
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
            
            // Simple character insertion
            try {
                document.execCommand('insertText', false, char);
                
                // Very gentle input event
                editor.dispatchEvent(new Event('input', { bubbles: true }));
                
            } catch (e) {
                console.log(`Failed to type character: ${char}`);
            }
            
            // Much longer, more human delays
            let delay;
            if (char === ' ') {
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
