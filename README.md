# Design Review Tool

A desktop application for designers to review code changes, make visual adjustments, and collaborate with AI development tools.

## Features

- **Git Integration**: Clone repos, checkout branches, commit and push changes
- **Live Preview**: View your application running locally in real-time
- **Visual Inspector**: Click on elements to inspect and edit CSS properties
- **AI Assistant**: Chat with Claude Code or other AI tools for complex changes (integration required)
- **Change Tracking**: See all your modifications and commit them
- **File Browser**: Navigate project files easily
- **Dev Server Management**: Start/stop your development server from the app

## Installation

1. **Install Node.js** (v16 or higher) from [nodejs.org](https://nodejs.org)

2. **Clone or download this repository**

3. **Install dependencies**:
   ```bash
   cd design-review-tool
   npm install
   ```

## Running the Application

```bash
npm start
```

For development mode (with DevTools):
```bash
npm run dev
```

## Usage Guide

### 1. Load a Project

- Click **"Select Project"** button
- Navigate to your project directory and select it
- The app will detect Git branches and load the file structure

### 2. Select a Branch

- Choose a branch from the dropdown
- Click **"Checkout"** to switch to that branch
- Current branch shows in the toolbar

### 3. Start Development Server

- Enter your dev server command (default: `npm run dev`)
- Click **"Start Dev Server"**
- Wait for server to start (check console output)
- The preview will auto-load after a few seconds

### 4. Visual Editing

**Enable Inspector Mode:**
- Click **"Toggle Inspector"** button
- Hover over elements in the preview to highlight them
- Click an element to select it for editing

**Edit CSS Properties:**
- Adjust values in the right panel (spacing, typography, colors, etc.)
- Click **"Apply Changes"** to see them in the preview
- Changes are tracked in the "Changes" panel

**Save Changes:**
- Click **"Save to File"** to export CSS to `review-changes.css`
- Or manually copy the generated CSS from the change log

### 5. AI Assistance

**Current Implementation:**
The AI chat is a placeholder. To integrate with Claude Code or other AI tools:

**Option 1 - Claude Code CLI:**
Update `main.js` in the `send-ai-message` handler to call Claude Code:
```javascript
const { exec } = require('child_process');

ipcMain.handle('send-ai-message', async (event, message, context) => {
  return new Promise((resolve) => {
    exec(`claude-code "${message}"`, { cwd: currentProjectPath }, (error, stdout) => {
      if (error) {
        resolve({ success: false, error: error.message });
      } else {
        resolve({ success: true, response: stdout });
      }
    });
  });
});
```

**Option 2 - Anthropic API:**
```bash
npm install @anthropic-ai/sdk
```

Then update the handler:
```javascript
const Anthropic = require('@anthropic-ai/sdk');
const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

ipcMain.handle('send-ai-message', async (event, message, context) => {
  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-5-20250929',
      max_tokens: 1024,
      messages: [{
        role: 'user',
        content: `Project: ${context.project}\nBranch: ${context.branch}\n\n${message}`
      }]
    });
    
    return {
      success: true,
      response: response.content[0].text
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
});
```

### 6. Committing Changes

- Review your changes in the "Changes" panel
- Enter a commit message
- Click **"Commit"** to commit locally
- Click **"Push"** to push to remote

## Project Structure

```
design-review-tool/
├── main.js          # Electron main process (backend logic)
├── preload.js       # Secure IPC bridge
├── renderer.js      # UI logic and interactions
├── index.html       # Application layout
├── styles.css       # Application styling
├── package.json     # Dependencies and scripts
└── README.md        # This file
```

## Customization

### Change Dev Server Port
Update the default preview URL in `index.html`:
```html
<input type="text" id="previewUrl" value="http://localhost:5173" class="preview-url">
```

### Add More CSS Properties
Edit the `index.html` to add more control groups in the Visual Editor section.

### Keyboard Shortcuts
Add to `renderer.js`:
```javascript
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 's') {
    e.preventDefault();
    saveStylesToFile();
  }
});
```

## Troubleshooting

### Preview Not Loading
- Check that your dev server is running (see console output)
- Verify the preview URL matches your server's port
- Make sure your project has a dev server configured

### Inspector Not Working
- The inspector only works with same-origin content
- If using a different port, you may need to configure CORS
- Try refreshing the preview after enabling inspector mode

### Git Operations Failing
- Ensure you have Git installed and configured
- Check that you have proper credentials for remote operations
- Verify the project is a valid Git repository

### File Watching Not Working
- Large projects may need adjusted watch settings
- Check console for file watcher errors
- Try restarting the dev server

## Building for Distribution

To package the app for distribution:

1. Install electron-builder:
   ```bash
   npm install --save-dev electron-builder
   ```

2. Add to `package.json`:
   ```json
   "build": {
     "appId": "com.yourcompany.designreview",
     "mac": {
       "category": "public.app-category.developer-tools"
     },
     "win": {
       "target": "nsis"
     },
     "linux": {
       "target": "AppImage"
     }
   },
   "scripts": {
     "dist": "electron-builder"
   }
   ```

3. Build:
   ```bash
   npm run dist
   ```

## Next Steps / Enhancements

- [ ] Add support for multiple file types (SCSS, styled-components, etc.)
- [ ] Implement undo/redo for style changes
- [ ] Add keyboard shortcuts for common actions
- [ ] Support for responsive design testing (viewport switching)
- [ ] Integration with design tokens/variables
- [ ] Screenshot comparison (before/after)
- [ ] Export changes as pull request
- [ ] Team collaboration features
- [ ] Plugin system for custom tools

## Contributing

This is a prototype/starter template. Feel free to customize and extend it for your team's needs.

## License

MIT License - feel free to use and modify as needed.
