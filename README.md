# TikTok Comment Automation Chrome Extension

A professional Chrome extension for automating comments on TikTok videos with human-like behavior and enterprise-level features.

## Features

- **Batch Processing**: Process multiple TikTok video URLs at once
- **Human-like Automation**: Simulates real typing with random delays
- **Smart Controls**: Start/stop automation at any time
- **Professional UI**: Clean, modern interface
- **State Persistence**: Saves your settings and progress
- **Error Handling**: Robust error handling and status updates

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

1. **Add Video URLs**
   - Paste TikTok video URLs in the first textarea
   - One URL per line
   - Supports both full URLs and short links

2. **Set Comment Message**
   - Enter your comment text in the second textarea
   - The same comment will be used for all videos

3. **Configure Delays**
   - **Min Delay**: Minimum seconds to wait between comments (default: 10)
   - **Max Delay**: Maximum seconds to wait between comments (default: 30)
   - Random delays help avoid detection

### Running Automation

1. **Start Automation**
   - Click the "Start" button
   - The extension will begin processing URLs one by one
   - Status updates will show progress

2. **Monitor Progress**
   - Watch the status area for updates
   - Progress indicator shows current video number
   - Successfully processed URLs are automatically removed

3. **Stop if Needed**
   - Click "Stop" to pause automation
   - You can resume later by clicking "Start" again

## How It Works

1. **Navigation**: Opens each video URL in the current tab
2. **Page Loading**: Waits for the page to fully load
3. **Scrolling**: Scrolls to ensure comment section is visible
4. **Input Detection**: Finds the comment input field
5. **Human Typing**: Types the comment character by character with random delays
6. **Submission**: Clicks the Post button
7. **Verification**: Confirms the comment was posted
8. **Delay**: Waits random delay before next video

## Best Practices

### For Safety
- Use reasonable delays (10-30 seconds minimum)
- Don't process too many videos at once
- Vary your comment messages
- Take breaks between automation sessions

### For Effectiveness
- Ensure you're logged into TikTok before starting
- Use the same browser tab throughout the process
- Keep the TikTok tab active and visible
- Don't navigate away during automation

## Troubleshooting

### Common Issues

**Extension not working:**
- Ensure you're on TikTok.com
- Check that you're logged in
- Refresh the page and try again

**Comment not posting:**
- Verify the comment input field is visible
- Check for TikTok rate limiting
- Ensure your account has commenting privileges

**URLs not processing:**
- Verify URLs are valid TikTok video links
- Check internet connection
- Ensure TikTok pages are loading properly

### Error Messages

- **"No active tab found"**: Make sure a browser tab is open
- **"Please navigate to TikTok.com first"**: Open TikTok in the current tab
- **"Comment input not found"**: The page may not have loaded completely
- **"Post button not found"**: The comment may not have been typed correctly

## Technical Details

### Files Structure
```
tiktok-ext/
├── manifest.json      # Extension configuration
├── popup.html        # Main UI interface
├── popup.css         # Professional styling
├── popup.js          # UI logic and state management
├── background.js     # Automation orchestration
├── content.js        # TikTok page interaction
└── README.md         # This documentation
```

### Permissions Used
- `activeTab`: Access current tab for automation
- `storage`: Save settings and state
- `tabs`: Navigate between video URLs
- `https://www.tiktok.com/*`: Access TikTok pages

## Support

If you encounter issues:
1. Check the browser console for error messages
2. Ensure you're using the latest version of Chrome
3. Verify TikTok hasn't changed their page structure
4. Try refreshing the TikTok page and restarting the extension

## Disclaimer

This extension is for educational and personal use only. Users are responsible for:
- Complying with TikTok's Terms of Service
- Following community guidelines
- Using appropriate comment content
- Respecting rate limits and automation policies

Use responsibly and at your own risk.
