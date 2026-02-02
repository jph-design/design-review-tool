# Quick Start Guide

## First Time Setup (5 minutes)

### Step 1: Install Prerequisites
- Install Node.js: https://nodejs.org (download and run installer)
- Install Git: https://git-scm.com (download and run installer)

### Step 2: Get the Tool Running
```bash
# Navigate to the tool directory
cd design-review-tool

# Install dependencies (only needed once)
npm install

# Start the application
npm start
```

## Your First Review Session (10 minutes)

### 1. Load Your Project
- Click **"Select Project"** in the toolbar
- Browse to your web project folder
- Click "Select Folder"

### 2. Choose What to Review
- Select a branch from the dropdown (usually a feature branch from engineering)
- Click **"Checkout"**

### 3. Start the Preview
- Make sure the server command matches your project:
  - React/Vite: `npm run dev`
  - Next.js: `npm run dev`
  - Angular: `ng serve`
  - Custom: whatever command you normally use
- Click **"Start Dev Server"**
- Wait 5-10 seconds for the server to start
- The preview window will load automatically

### 4. Make Visual Adjustments

**Option A: Simple CSS Changes**
1. Click **"Toggle Inspector"**
2. Click any element in the preview
3. Adjust spacing, colors, fonts in the right panel
4. Click **"Apply Changes"** to see them live
5. Click **"Save to File"** when done

**Option B: AI-Assisted Changes**
1. Type what you want to change in the AI chat (e.g., "make the header padding larger")
2. Press Ctrl+Enter to send
3. (Note: You'll need to set up AI integration first - see README)

### 5. Save Your Work
1. Review changes in the "Changes" panel
2. Enter a commit message like "Design review: adjusted header spacing"
3. Click **"Commit"**
4. Click **"Push"** to send to the remote repository

## Common Workflows

### Reviewing a Pull Request
```
1. Select Project → Choose your repo
2. Select Branch → Pick the PR branch
3. Start Dev Server → Preview the changes
4. Make adjustments → Use inspector or AI chat
5. Commit & Push → Changes go back to the PR
```

### Quick CSS Tweaks
```
1. Toggle Inspector ON
2. Click element → Edit in right panel
3. Apply Changes → See instantly
4. Save to File → Get CSS file with all changes
```

### Comparing to Designs
```
1. Open your Figma/design file in another window
2. Use the preview to compare side-by-side
3. Make adjustments to match the design
4. Commit when everything looks right
```

## Keyboard Tips
- **Ctrl+Enter** in AI chat: Send message
- **Refresh Preview**: F5 or click refresh button
- **Console**: View at bottom for server logs and errors

## Troubleshooting

**Preview shows blank page?**
- Check console at bottom for errors
- Verify your dev server command is correct
- Make sure your project has a package.json with dev script

**Can't select elements?**
- Make sure "Toggle Inspector" button is green/active
- Click "Refresh Preview" and try again
- Check console for CORS errors (may need same-origin)

**Changes not saving?**
- Verify you clicked "Apply Changes" first
- Check that you have write permissions to the project folder
- Look for errors in the console

**Git operations failing?**
- Ensure Git is installed and configured
- Check you have access to the remote repository
- Verify you're on the correct branch

## Tips for Designers

1. **Start Small**: Make one change at a time and apply it before moving on
2. **Use the Console**: It tells you what's happening - don't ignore errors
3. **Save Often**: Commit small batches of changes rather than huge sets
4. **Ask for Help**: If something isn't working, ask your engineering team
5. **Learn Basic CSS**: Understanding margin vs padding will help a lot

## Getting Help

- Check the full README.md for detailed documentation
- Look at the console output for error messages
- Ask your engineering team about project-specific setup
- File an issue if you find bugs or have feature requests
