Scientific Studio 1.3.0-dev.2 (Narration Studio preview) for Intel Macs with macOS 11 or newer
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

Choose Open backup and select Example.studio to try a recorded narration sample.
For an actual transcription test, upload the included Sample narration.wav.

DeepSeek: existing configuration is retained automatically. Personal test packages
may include a private configuration seed, used only if no API key is already saved.
Keep such a package private; never share its ZIP or DeepSeek.private.json.
The seed is not in the public source or regular build.
In DeepSeek settings you can inspect/edit the analysis and regeneration prompts.
Upload or paste narration to analyze automatically; an existing project can use
Analyze again without reimporting audio. Long test narration.txt is a synthetic
2,534-word fixture, not your own recording. One live DeepSeek request on that
fixture produced 18 intro, 8 MOA, and 7 outro scenes, six corrections and two
scientific flags. The editor matched all 2,534 original words locally.
TTS voiceover generation is not part of this build; revised scripts have
estimated timing until final narration is available.
The installer downloads uv, Python 3.12, Python packages including FFmpeg,
and the multilingual Faster-Whisper tiny model. No admin rights or Homebrew
are required. Use a normal network connection with access to PyPI, GitHub
and Hugging Face. Allow several GB of free space for setup and media.

Projects live in ~/Library/Application Support/Scientific Studio/Projects.
Keep backups of this folder. Reinstalling creates a separate runtime and
retains your projects. To uninstall, quit the editor and remove the launcher.
Back up your projects before deleting the Application Support folder.

This preview was assembled and verified on Linux. The installer uses the
previously resolved Intel Mac dependency list. Native execution on Mac is
still awaiting verification.
