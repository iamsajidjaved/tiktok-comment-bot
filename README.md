# TikTok Comment Automation Chrome Extension

A professional Chrome extension for automating comments on TikTok videos with human-like behavior, dual URL tracking, and enterprise-level features.

## Features

- **Dual URL Management**: Separate pending and published URL tracking
- **Batch Processing**: Process multiple TikTok video URLs at once
- **Human-like Automation**: Simulates real typing with random delays
- **Smart Controls**: Start/stop/reset automation with full control
- **Real-time Tracking**: Live count of published and remaining URLs
- **Publisher Mentions**: Automatically mentions video creators in comments
- **Professional UI**: Clean, modern interface with status indicators
- **Persistent Storage**: Saves all data and progress across sessions
- **Error Handling**: Robust error handling with automatic recovery
- **Manual Save**: Control when your settings are saved

## Installation

1. **Download the Extension**
   - Download or clone this repository to your computer
   - Unzip the files if downloaded as a ZIP

2. **Load in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" in the top right corner
   - Click "Load unpacked"
   - Select the folder containing the extension files

3. **Pin the Extension**
   - Click the extensions icon in Chrome toolbar
   - Pin the "TikTok Comment Automation" extension for easy access

## Usage

### Setup

1. **Login to TikTok**
   - Navigate to TikTok.com
   - Log in to your account
   - Keep this tab active during automation

2. **Open Extension**
   - Click the extension icon in your toolbar
   - The popup window will appear

### Configuration

1. **Add Pending URLs**
   - Paste TikTok video URLs in the "TikTok Video URLs (Pending)" textarea
   - One URL per line
   - Supports both full URLs and short links
   - These URLs will be processed in order

2. **Monitor Published URLs**
   - The "TikTok Video URLs (Published)" textarea shows completed videos
   - Read-only area that updates automatically
   - Provides a complete audit trail of processed videos

3. **Set Comment Message**
   - Enter your comment text in the comment textarea
   - The extension will automatically add publisher mentions (e.g., @username)
   - Enhanced with emojis and formatting for better engagement

4. **Configure Delays**
   - **Min Delay**: Minimum seconds to wait between comments (default: 5)
   - **Max Delay**: Maximum seconds to wait between comments (default: 10)
   - Random delays help avoid detection and seem more human

5. **Real-time Tracking**
   - **Published**: Shows count of successfully processed videos
   - **Remaining**: Shows count of pending URLs waiting to be processed

### Control Options

1. **Save Button**: Manually save your current settings and state
2. **Start Button**: Begin automation process
3. **Stop Button**: Pause automation (can be resumed)
4. **Reset Button**: Clear all data and reset to defaults

### Running Automation

1. **Start Automation**
   - Click the "Start" button to begin processing
   - The extension will process URLs from the pending list one by one
   - Each processed URL automatically moves to the published list

2. **Monitor Progress**
   - Watch the real-time counters for published and remaining URLs
   - Status updates show current activity and progress
   - Published URLs appear in the read-only textarea as proof of completion

3. **Control Automation**
   - **Pause**: Click "Stop" to pause automation at any time
   - **Resume**: Click "Start" to continue from where you left off
   - **Save**: Click "Save" to manually store your current state
   - **Reset**: Click "Reset" to clear everything and start fresh

4. **Error Handling**
   - Failed videos (deleted, private, or inaccessible) are automatically skipped
   - URLs are removed from pending list even if commenting fails
   - Automation continues until all URLs are processed or manually stopped

## How It Works

1. **URL Processing**: Processes URLs from the pending list in order
2. **Navigation**: Opens each video URL in the current tab
3. **Page Loading**: Waits for the page to fully load and become interactive
4. **Publisher Detection**: Automatically extracts the video creator's username
5. **Scrolling**: Scrolls to ensure comment section is visible
6. **Input Detection**: Finds and focuses on the comment input field
7. **Human Typing**: Types the comment with publisher mention, character by character with random delays
8. **Submission**: Clicks the Post button after ensuring content is valid
9. **Verification**: Confirms the comment was posted successfully
10. **URL Management**: Moves URL from pending to published list
11. **Delay**: Waits random delay before processing next video
12. **Continuation**: Automatically continues until all URLs are processed

## Best Practices

### For Safety
- Use reasonable delays (5-10 seconds minimum recommended)
- Monitor the published count to track your daily activity
- Vary your comment messages to avoid repetition
- Take breaks between automation sessions
- Review published URLs to ensure all went as expected

### For Effectiveness
- Ensure you're logged into TikTok before starting
- Use the same browser tab throughout the process
- Keep the TikTok tab active and visible during automation
- Don't navigate away or switch tabs during processing
- Use the Save button periodically to preserve your state
- Check the published URLs list for successful completions

### Content Guidelines
- Write engaging, relevant comments
- The extension will automatically add publisher mentions (@username)
- Keep comments appropriate and follow TikTok community guidelines
- Avoid spam-like content that might trigger restrictions

## Troubleshooting

### Common Issues

**Extension not working:**
- Ensure you're on TikTok.com
- Check that you're logged in to your TikTok account
- Refresh the page and try again
- Make sure the extension is loaded and pinned

**Comments not posting:**
- Verify the comment input field is visible on the page
- Check for TikTok rate limiting or restrictions
- Ensure your account has commenting privileges
- Try manually commenting first to test your account status

**URLs not processing:**
- Verify URLs are valid TikTok video links
- Check internet connection stability
- Ensure TikTok pages are loading properly
- Remove any invalid or duplicate URLs from the pending list

**Data not saving:**
- Click the "Save" button manually to store current state
- Check browser storage permissions
- Ensure you're on a TikTok page when saving
- Try refreshing and reopening the extension

### Error Messages

- **"No active tab found"**: Make sure a browser tab is open and active
- **"Please navigate to TikTok.com first"**: Open TikTok.com in the current tab
- **"Comment input not found"**: The page may not have loaded completely, or video may be restricted
- **"Post button not found"**: The comment may not have been typed correctly or page structure changed
- **"Failed to post comment"**: Video may be deleted, private, or commenting may be disabled

### Interface Guide

**Published Count Shows 0:**
- Check if URLs are being moved to the Published textarea
- Ensure comments are actually posting successfully
- Verify the extension has proper permissions

**Remaining Count Not Updating:**
- Make sure URLs are properly formatted (one per line)
- Check for invalid URLs that may not be counted
- Refresh the display by clicking in the pending URLs textarea

## Technical Details

### Files Structure
```
tiktok-ext/
├── manifest.json      # Extension configuration and permissions
├── popup.html        # Main UI interface with dual textareas
├── popup.css         # Professional styling and responsive design
├── popup.js          # UI logic, state management, and dual URL tracking
├── background.js     # Automation orchestration and storage management
├── content.js        # TikTok page interaction and comment posting
└── README.md         # Complete documentation
```

### Key Features Implementation
- **Dual Storage System**: Uses both localStorage and chrome.storage for reliability
- **URL Management**: Automatic movement from pending to published lists
- **Publisher Mentions**: Dynamic extraction and inclusion of video creator handles
- **Human Simulation**: Random delays and character-by-character typing
- **Error Recovery**: Automatic retry logic and graceful failure handling
- **State Persistence**: Complete session state maintained across browser sessions

### Permissions Used
- `activeTab`: Access current tab for automation
- `storage`: Save settings, URLs, and progress state
- `tabs`: Navigate between video URLs during processing
- `scripting`: Inject scripts for advanced TikTok page interaction
- `https://www.tiktok.com/*`: Access TikTok pages and content

### Storage Data
The extension stores:
- Pending URLs list
- Published URLs history  
- Comment message templates
- Delay settings (min/max)
- Automation state and progress
- Publisher mention preferences

## Support

If you encounter issues:
1. Check the browser console for error messages (F12 → Console)
2. Ensure you're using the latest version of Chrome
3. Verify TikTok hasn't changed their page structure
4. Try refreshing the TikTok page and restarting the extension
5. Check the published URLs list to see what has been processed
6. Use the Reset button to clear all data and start fresh if needed
7. Ensure you have proper internet connectivity
8. Verify your TikTok account is in good standing

### Data Management
- Use the **Save** button to manually preserve your current state
- The **Reset** button clears all data including published URLs history
- Published URLs serve as a permanent record of completed work
- All data persists across browser sessions automatically

### Performance Tips
- Keep browser tabs to a minimum during automation
- Close unnecessary applications to free up system resources  
- Process URLs in smaller batches for better reliability
- Monitor system memory usage during long automation sessions

## Version History

**Latest Version Features:**
- Dual textarea system for pending and published URLs
- Real-time published and remaining counters
- Automatic publisher mention detection and inclusion
- Enhanced error handling with automatic URL removal
- Improved storage system with redundancy
- Manual save functionality for better control
- Complete reset capability for fresh starts

## Disclaimer

This extension is for educational and personal use only. Users are responsible for:
- Complying with TikTok's Terms of Service
- Following community guidelines
- Using appropriate comment content
- Respecting rate limits and automation policies

Use responsibly and at your own risk.
