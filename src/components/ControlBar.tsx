import { Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, PictureInPicture, Maximize2, Minimize2, ListVideo } from "lucide-react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { PlayerState } from "../App";
import ProgressBar from "./ProgressBar";
import { useEffect } from "react";

interface ControlBarProps {
  playerState: PlayerState;
  setPlayerState: React.Dispatch<React.SetStateAction<PlayerState>>;
  visible: boolean;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
  onTogglePlaylist?: () => void;
  showPlaylist?: boolean;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || !isFinite(seconds)) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function ControlBar({ playerState, setPlayerState, visible, videoRef, onTogglePlaylist, showPlaylist }: ControlBarProps) {
  // 监听画中画离开事件（用户点击小窗关闭按钮）
  useEffect(() => {
    const handleLeavePiP = async () => {
      // 恢复窗口 - 使用多次重试确保成功
      const restoreWindow = async (retryCount = 0) => {
        if (retryCount > 3) {
          return;
        }

        try {
          const appWindow = getCurrentWindow();
          const videoElement = document.querySelector("video");

          // 先检查窗口状态
          const isMinimized = await appWindow.isMinimized();

          if (isMinimized) {
            await appWindow.unminimize();
          }

          await appWindow.show();
          await appWindow.setFocus();

          // 验证窗口是否可见
          const isVisible = await appWindow.isVisible();

          if (!isVisible) {
            // 如果还是不可见，再次尝试
            setTimeout(() => restoreWindow(retryCount + 1), 200);
          } else {
            // 窗口恢复后，同步视频进度和播放状态
            if (videoElement) {
              const currentTime = videoElement.currentTime;
              const wasPlaying = !videoElement.paused;

              if (wasPlaying) {
                videoElement.play().catch(() => {});
              }

              setPlayerState((prev) => ({
                ...prev,
                isPiP: false,
                isPlaying: wasPlaying,
                currentTime
              }));
            } else {
              setPlayerState((prev) => ({ ...prev, isPiP: false, isPlaying: true }));
            }
          }
        } catch (e) {
          // 重试
          setTimeout(() => restoreWindow(retryCount + 1), 200);
        }
      };

      // 延迟执行确保画中画窗口已关闭
      setTimeout(() => restoreWindow(0), 300);
    };

    document.addEventListener("leavepictureinpicture", handleLeavePiP);
    return () => {
      document.removeEventListener("leavepictureinpicture", handleLeavePiP);
    };
  }, [setPlayerState]);

  const handlePlayPause = () => {
    setPlayerState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
  };

  const handleSeek = (time: number) => {
    setPlayerState((prev) => ({ ...prev, currentTime: time }));
  };

  const handleVolumeChange = (volume: number) => {
    setPlayerState((prev) => ({ ...prev, volume, isMuted: volume === 0 }));
  };

  const handleMuteToggle = () => {
    setPlayerState((prev) => ({ ...prev, isMuted: !prev.isMuted }));
  };

  const handleSkipBack = () => {
    setPlayerState((prev) => ({
      ...prev,
      currentTime: Math.max(0, prev.currentTime - 5),
    }));
  };

  const handleSkipForward = () => {
    setPlayerState((prev) => ({
      ...prev,
      currentTime: Math.min(prev.duration, prev.currentTime + 5),
    }));
  };

  const handlePiP = async () => {
    try {
      const videoElement = document.querySelector("video");
      const appWindow = getCurrentWindow();

      if (videoElement) {
        if (document.pictureInPictureElement) {
          // 退出画中画，恢复窗口
          // 同步视频的实际进度
          const currentTime = videoElement.currentTime;
          const wasPlaying = !videoElement.paused;
          
          await document.exitPictureInPicture();
          await appWindow.unminimize();
          await appWindow.setFocus();
          
          // 窗口恢复后恢复播放
          if (wasPlaying) {
            videoElement.play().catch(() => {});
          }
          
          // 更新状态
          setPlayerState((prev) => ({ 
            ...prev, 
            isPlaying: wasPlaying, 
            isPiP: false,
            currentTime 
          }));
        } else {
          // 确保视频已准备好
          if (videoElement.readyState >= 2) {
            // 进入画中画前：直接设置视频进度到最新状态
            videoElement.currentTime = playerState.currentTime;
            
            // 等待 seek 完成后再进入画中画
            await new Promise<void>(resolve => {
              if (Math.abs(videoElement.currentTime - playerState.currentTime) < 0.1) {
                resolve();
              } else {
                const handleSeeked = () => {
                  videoElement.removeEventListener('seeked', handleSeeked);
                  resolve();
                };
                videoElement.addEventListener('seeked', handleSeeked);
                // 超时保护
                setTimeout(() => resolve(), 1);
              }
            });
          }
          
          // 确保视频正在播放
          if (videoElement.paused) {
            await videoElement.play();
            setPlayerState((prev) => ({ ...prev, isPlaying: true }));
          }
          setPlayerState((prev) => ({ ...prev, isPiP: true }));
          
          // 进入画中画
          await videoElement.requestPictureInPicture();
          
          // 最小化窗口
          await appWindow.minimize();
        }
      }
    } catch (error) {
      // 画中画切换失败处理
    }
  };

  const handleFullscreen = async () => {
    const appWindow = getCurrentWindow();
    const isFullscreen = await appWindow.isFullscreen();
    await appWindow.setFullscreen(!isFullscreen);
    setPlayerState((prev) => ({ ...prev, isFullscreen: !isFullscreen }));
  };

  return (
    <div
      className={`control-bar-transition absolute bottom-6 left-6 right-6 glass-effect rounded-xl p-4 shadow-lg z-20 ${
        visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4 pointer-events-none"
      }`}
    >
      <ProgressBar
        currentTime={playerState.currentTime}
        duration={playerState.duration}
        onSeek={handleSeek}
        videoRef={videoRef}
      />

      <div className="flex items-center justify-between mt-3">
        <div className="flex items-center gap-4">
          <button
            onClick={handlePlayPause}
            className="text-white hover:text-white/80 transition-colors"
          >
            {playerState.isPlaying ? (
              <Pause size={20} fill="white" />
            ) : (
              <Play size={20} fill="white" />
            )}
          </button>

          <div className="text-white/60 text-sm font-mono">
            {formatTime(playerState.currentTime)} / {formatTime(playerState.duration)}
          </div>

          <button
            onClick={handleSkipBack}
            className="text-white hover:text-white/80 transition-colors"
          >
            <SkipBack size={18} />
          </button>

          <button
            onClick={handleSkipForward}
            className="text-white hover:text-white/80 transition-colors"
          >
            <SkipForward size={18} />
          </button>
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={handleMuteToggle}
              className="text-white hover:text-white/80 transition-colors"
            >
              {playerState.isMuted ? (
                <VolumeX size={18} />
              ) : (
                <Volume2 size={18} />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="100"
              value={playerState.isMuted ? 0 : playerState.volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              className="w-20 accent-white"
              style={{
                background: `linear-gradient(to right, white ${playerState.isMuted ? 0 : playerState.volume}%, rgba(255,255,255,0.3) ${playerState.isMuted ? 0 : playerState.volume}%)`
              }}
            />
          </div>

          <button
            onClick={handlePiP}
            className="text-white hover:text-white/80 transition-colors"
            title="画中画"
          >
            <PictureInPicture size={18} />
          </button>

          {onTogglePlaylist && (
            <button
              onClick={onTogglePlaylist}
              className={`text-white hover:text-white/80 transition-colors ${showPlaylist ? "text-blue-400" : ""}`}
              title="播放列表"
            >
              <ListVideo size={18} />
            </button>
          )}

          <button
            onClick={handleFullscreen}
            className="text-white hover:text-white/80 transition-colors"
            title={playerState.isFullscreen ? "退出全屏" : "全屏"}
          >
            {playerState.isFullscreen ? (
              <Minimize2 size={18} />
            ) : (
              <Maximize2 size={18} />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ControlBar;