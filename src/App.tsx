import { useState, useEffect, useCallback, useRef } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import TitleBar from "./components/TitleBar";
import VideoArea from "./components/VideoArea";
import ControlBar from "./components/ControlBar";
import ContextMenu from "./components/ContextMenu";
import Toast from "./components/Toast";
import Playlist from "./components/Playlist";

export interface PlayerState {
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playbackSpeed: number;
  isFullscreen: boolean;
  isPiP: boolean;
  videoPath: string | null;
  subtitlePath: string | null;
}

function App() {
  const [playerState, setPlayerState] = useState<PlayerState>({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    volume: 80,
    isMuted: false,
    playbackSpeed: 1.0,
    isFullscreen: false,
    isPiP: false,
    videoPath: null,
    subtitlePath: null,
  });

  const [showControls, setShowControls] = useState(true);
  const [mouseTimer, setMouseTimer] = useState<number | null>(null);
  
  // 视频列表状态
  const [videoList, setVideoList] = useState<string[]>([]);
  const [currentVideoIndex, setCurrentVideoIndex] = useState(-1);
  
  // 播放列表显示状态
  const [showPlaylist, setShowPlaylist] = useState(false);
  
  // 视频引用
  const videoRef = useRef<HTMLVideoElement>(null);

  // Toast 状态
  const [toastMessage, setToastMessage] = useState("");
  const [toastVisible, setToastVisible] = useState(false);

  // 显示 Toast 的函数
  const displayToast = useCallback((message: string) => {
    setToastMessage(message);
    setToastVisible(true);
    setTimeout(() => setToastVisible(false), 3000);
  }, []);

  const handleMouseMove = useCallback(() => {
    setShowControls(true);
    if (mouseTimer) {
      clearTimeout(mouseTimer);
    }
    if (playerState.isPlaying) {
      const timer = window.setTimeout(() => {
        setShowControls(false);
        // 隐藏控制按钮时也隐藏播放列表
        if (showPlaylist) {
          setShowPlaylist(false);
        }
      }, 3000);
      setMouseTimer(timer);
    }
  }, [playerState.isPlaying, mouseTimer, showPlaylist]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case " ":
          e.preventDefault();
          setPlayerState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
          break;
        case "ArrowLeft":
          setPlayerState((prev) => ({
            ...prev,
            currentTime: Math.max(0, prev.currentTime - 5),
          }));
          break;
        case "ArrowRight":
          setPlayerState((prev) => ({
            ...prev,
            currentTime: Math.min(prev.duration, prev.currentTime + 5),
          }));
          break;
        case "ArrowUp":
          e.preventDefault();
          setPlayerState((prev) => ({
            ...prev,
            volume: Math.min(100, prev.volume + 5),
            isMuted: false,
          }));
          break;
        case "ArrowDown":
          e.preventDefault();
          setPlayerState((prev) => ({
            ...prev,
            volume: Math.max(0, prev.volume - 5),
            isMuted: false,
          }));
          break;
        case "p":
        case "P":
          handlePrevVideo();
          break;
        case "n":
        case "N":
          handleNextVideo();
          break;
        case "m":
        case "M":
          setPlayerState((prev) => ({ ...prev, isMuted: !prev.isMuted }));
          break;
        case "f":
        case "F":
          toggleFullscreen();
          break;
        case "[":
          adjustSpeed(-0.25);
          break;
        case "]":
          adjustSpeed(0.25);
          break;
      }
    };

    const adjustSpeed = (delta: number) => {
      const speeds = [0.5, 1.0, 1.25, 1.5, 2.0];
      setPlayerState((prev) => {
        const currentIndex = speeds.indexOf(prev.playbackSpeed);
        const newIndex = Math.max(0, Math.min(speeds.length - 1, currentIndex + (delta > 0 ? 1 : -1)));
        return { ...prev, playbackSpeed: speeds[newIndex] };
      });
    };

    const toggleFullscreen = async () => {
      const appWindow = getCurrentWindow();
      const isFullscreen = await appWindow.isFullscreen();
      await appWindow.setFullscreen(!isFullscreen);
      setPlayerState((prev) => ({ ...prev, isFullscreen: !isFullscreen }));
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (playerState.isPlaying) {
      const timer = window.setTimeout(() => {
        setShowControls(false);
      }, 3000);
      setMouseTimer(timer);
      return () => clearTimeout(timer);
    } else {
      setShowControls(true);
    }
  }, [playerState.isPlaying]);

  // 播放时关闭播放列表
  useEffect(() => {
    if (playerState.isPlaying && showPlaylist) {
      setShowPlaylist(false);
    }
  }, [playerState.isPlaying]);

  // 监听文件关联打开的事件
  useEffect(() => {
    const handleOpenFile = async (filePath: string) => {
      try {
        const videos = await invoke<string[]>("get_directory_videos", { path: filePath });
        setVideoList(videos);
        const index = videos.indexOf(filePath);
        setCurrentVideoIndex(index);

        setPlayerState((prev) => ({
          ...prev,
          videoPath: filePath,
          isPlaying: true,
          currentTime: 0,
        }));

        if (videos.length > 1) {
          displayToast(`已加载 ${videos.length} 个视频`);
        }
      } catch (error) {
        // 文件打开失败处理
      }
    };

    // 监听 Tauri 事件
    const unlisten = listen<string>("open-file", async (event) => {
      await handleOpenFile(event.payload);
    });

    // 监听自定义事件（页面加载时获取命令行参数）
    const handleCliFile = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      handleOpenFile(customEvent.detail);
    };
    window.addEventListener("open-cli-file", handleCliFile);

    return () => {
      unlisten.then((fn) => fn());
      window.removeEventListener("open-cli-file", handleCliFile);
    };
  }, [displayToast]);

  const handleOpenFile = useCallback(async () => {
    try {
      const result = await invoke<{ path: string; name: string }>("open_file_dialog");
      if (result) {
        // 获取同目录下的视频列表
        const videos = await invoke<string[]>("get_directory_videos", { path: result.path });
        setVideoList(videos);
        const index = videos.indexOf(result.path);
        setCurrentVideoIndex(index);
        
        setPlayerState((prev) => ({
          ...prev,
          videoPath: result.path,
          isPlaying: true,
          currentTime: 0,
        }));
        
        if (videos.length > 1) {
          displayToast(`已加载 ${videos.length} 个视频`);
        }
      }
    } catch (error) {
      // 文件打开失败处理
    }
  }, [displayToast]);

  // 切换到上一个视频
  const handlePrevVideo = useCallback(() => {
    if (videoList.length === 0 || currentVideoIndex <= 0) return;
    const newIndex = currentVideoIndex - 1;
    setCurrentVideoIndex(newIndex);
    setPlayerState((prev) => ({
      ...prev,
      videoPath: videoList[newIndex],
      isPlaying: true,
      currentTime: 0,
    }));
  }, [videoList, currentVideoIndex]);

  // 切换到下一个视频
  const handleNextVideo = useCallback(() => {
    if (videoList.length === 0 || currentVideoIndex >= videoList.length - 1) return;
    const newIndex = currentVideoIndex + 1;
    setCurrentVideoIndex(newIndex);
    setPlayerState((prev) => ({
      ...prev,
      videoPath: videoList[newIndex],
      isPlaying: true,
      currentTime: 0,
    }));
  }, [videoList, currentVideoIndex]);

  // 切换播放列表显示
  const handleTogglePlaylist = useCallback(() => {
    setShowPlaylist((prev) => !prev);
  }, []);

  // 从播放列表选择视频
  const handleSelectVideo = useCallback((index: number) => {
    if (index < 0 || index >= videoList.length) return;
    setCurrentVideoIndex(index);
    setPlayerState((prev) => ({
      ...prev,
      videoPath: videoList[index],
      isPlaying: true,
      currentTime: 0,
    }));
    setShowPlaylist(false);
  }, [videoList]);

  const handleScreenshot = useCallback(async () => {
    const video = document.querySelector("video");
    if (!video) return;

    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        displayToast("截图失败：无法获取画布上下文");
        return;
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/png");

      await invoke("take_screenshot", {
        imageData: dataUrl,
        fileName: `screenshot_${Date.now()}.png`,
      });

      displayToast("截图已保存");
    } catch (error) {
      displayToast("截图失败");
    }
  }, [displayToast]);

  return (
    <div
      className="w-full h-full relative bg-black"
      onMouseMove={handleMouseMove}
    >
      <TitleBar
        title={playerState.videoPath ? playerState.videoPath.split(/[/\\]/).pop() || "QPlayer" : "QPlayer"}
        visible={showControls}
      />
      <VideoArea
        playerState={playerState}
        setPlayerState={setPlayerState}
        videoRef={videoRef}
      />
      <ControlBar
        playerState={playerState}
        setPlayerState={setPlayerState}
        visible={showControls}
        videoRef={videoRef}
        onTogglePlaylist={handleTogglePlaylist}
        showPlaylist={showPlaylist}
      />
      <Playlist
        visible={showPlaylist}
        onClose={() => setShowPlaylist(false)}
        videoList={videoList}
        currentIndex={currentVideoIndex}
        onSelectVideo={handleSelectVideo}
      />
      <ContextMenu
        playerState={playerState}
        setPlayerState={setPlayerState}
        onOpenFile={handleOpenFile}
        onScreenshot={handleScreenshot}
        onPrevVideo={handlePrevVideo}
        onNextVideo={handleNextVideo}
        hasPrevVideo={currentVideoIndex > 0}
        hasNextVideo={currentVideoIndex < videoList.length - 1}
        videoList={videoList}
        currentVideoIndex={currentVideoIndex}
      />
      <Toast message={toastMessage} visible={toastVisible} onClose={() => setToastVisible(false)} />
    </div>
  );
}

export default App;