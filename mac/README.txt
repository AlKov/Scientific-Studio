Scientific Studio 1.1.0 for Intel Macs with macOS 11 or newer
Internet needed during initial setup
Before updating, back up your Projects folder and stop the old app with Control-C.

1. Extract the entire ZIP. Keep Studio.zip beside Install Scientific Studio.command.
2. Double-click Install Scientific Studio.command. Terminal shows setup progress.
   This is an unsigned script. If macOS blocks it, review the script first.
   If you trust this download, use System Settings > Privacy & Security >
   Open Anyway for this specific file. Leave system-wide protections enabled.
3. The editor opens in Chrome, or your default browser. Chrome is recommended.
   Keep Terminal open. Save before pressing Control-C in Terminal to stop.
4. Next time use Finder > Go > Go to Folder, enter ~/Applications and open
   Scientific Studio.command. You can drag the launcher to your Dock.

Choose Open backup and select Example.studio to try an editable sample.
The installer downloads uv, Python 3.12, Python packages including FFmpeg,
and the multilingual Faster-Whisper tiny model. No admin rights or Homebrew
are required. Use a normal network connection with access to PyPI, GitHub
and Hugging Face. Allow several GB of free space for setup and media.

Projects live in ~/Library/Application Support/Scientific Studio/Projects.
Keep backups of this folder. Reinstalling creates a separate runtime and
retains your projects. To uninstall, quit the editor and remove the launcher.
Back up your projects before deleting the Application Support folder.

The package was assembled on Linux. The Intel dependencies were resolved
and downloaded. Native execution on Mac is still awaiting verification.
