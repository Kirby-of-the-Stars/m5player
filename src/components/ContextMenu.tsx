import { useState, useEffect, useRef } from "react";
import { open } from "@tauri-apps/plugin-dialog";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { PlayerState } from "../App";

interface ContextMenuProps {
  playerState: PlayerState;
  setPlayerState: React.Dispatch<React.SetStateAction<PlayerState>>;
  onOpenFile: () => void;
  onScreenshot: () => void;
  onPrevVideo?: () => void;
  onNextVideo?: () => void;
  hasPrevVideo?: boolean;
  hasNextVideo?: boolean;
  videoList?: string[];
  currentVideoIndex?: number;
}

const SPEEDS = [0.5, 1.0, 1.25, 1.5, 2.0];

function ContextMenu({
  playerState,
  setPlayerState,
  onOpenFile,
  onScreenshot,
  onPrevVideo,
  onNextVideo,
  hasPrevVideo,
  hasNextVideo,
}: ContextMenuProps) {
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [submenu, setSubmenu] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // 监听画中画离开事件
  useEffect(() => {
    const handleLeavePiP = async () => {
      setPlayerState((prev) => ({ ...prev, isPiP: false }));
      // 恢复窗口 - 使用延迟确保在画中画窗口关闭后执行
      setTimeout(async () => {
        try {
          const appWindow = getCurrentWindow();
          await appWindow.show();
          await appWindow.unminimize();
          await appWindow.setFocus();
          const isVisible = await appWindow.isVisible();
          if (!isVisible) {
            await appWindow.show();
          }
        } catch (e) {
          // 窗口恢复失败处理
        }
      }, 100);
    };

    document.addEventListener("leavepictureinpicture", handleLeavePiP);
    return () => {
      document.removeEventListener("leavepictureinpicture", handleLeavePiP);
    };
  }, [setPlayerState]);

  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      setPosition({ x: e.clientX, y: e.clientY });
      setVisible(true);
    };

    const handleClick = () => {
      setVisible(false);
      setSubmenu(null);
    };

    window.addEventListener("contextmenu", handleContextMenu);
    window.addEventListener("click", handleClick);

    return () => {
      window.removeEventListener("contextmenu", handleContextMenu);
      window.removeEventListener("click", handleClick);
    };
  }, []);

  useEffect(() => {
    if (visible && menuRef.current) {
      const menu = menuRef.current;
      const rect = menu.getBoundingClientRect();
      if (rect.right > window.innerWidth) {
        setPosition((prev) => ({ ...prev, x: prev.x - rect.width }));
      }
      if (rect.bottom > window.innerHeight) {
        setPosition((prev) => ({ ...prev, y: prev.y - rect.height }));
      }
    }
  }, [visible]);

  const handlePlayPause = () => {
    setPlayerState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
    setVisible(false);
  };

  const handleStop = () => {
    setPlayerState((prev) => ({ ...prev, isPlaying: false, currentTime: 0 }));
    setVisible(false);
  };

  const handleSpeedChange = (speed: number) => {
    setPlayerState((prev) => ({ ...prev, playbackSpeed: speed }));
    setSubmenu(null);
    setVisible(false);
  };

  const handlePiP = async () => {
    try {
      const videoElement = document.querySelector("video");
      const appWindow = getCurrentWindow();
      
      if (videoElement) {
        if (document.pictureInPictureElement) {
          // 退出画中画，恢复窗口
          await document.exitPictureInPicture();
          await appWindow.unminimize();
          await appWindow.setFocus();
        } else {
          // 进入画中画，最小化窗口
          await videoElement.requestPictureInPicture();
          await appWindow.minimize();
        }
      }
    } catch (error) {
      // 画中画切换失败处理
    }
    setVisible(false);
  };

  const handleLoadSubtitle = async () => {
    const selected = await open({
      multiple: false,
      filters: [
        {
          name: "Subtitle",
          extensions: ["srt", "ass", "ssa", "vtt"],
        },
      ],
    });

    if (selected) {
      setPlayerState((prev) => ({ ...prev, subtitlePath: selected as string }));
    }
    setSubmenu(null);
    setVisible(false);
  };

  const handleRemoveSubtitle = () => {
    setPlayerState((prev) => ({ ...prev, subtitlePath: null }));
    setSubmenu(null);
    setVisible(false);
  };

  if (!visible) return null;

  // Adjust position to keep menu in viewport
  const menuWidth = 180;
  const menuHeight = 400;
  const adjustedX = Math.min(position.x, window.innerWidth - menuWidth);
  const adjustedY = Math.min(position.y, window.innerHeight - menuHeight);

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        onClick={() => setVisible(false)}
      />
      <div
        ref={menuRef}
        className="fixed z-50 bg-[#2d2d2d] rounded-lg shadow-xl border border-[#3d3d3d] py-1 min-w-[180px]"
        style={{ left: adjustedX, top: adjustedY }}
        onClick={(e) => e.stopPropagation()}
      >
      <button
        className="w-full px-4 py-1.5 text-left text-white hover:bg-[#3d3d3d] text-sm"
        onClick={handlePlayPause}
      >
        {playerState.isPlaying ? "暂停" : "播放"}
      </button>
      <button
        className="w-full px-4 py-1.5 text-left text-white hover:bg-[#3d3d3d] text-sm"
        onClick={handleStop}
      >
        停止
      </button>

      <div className="border-t border-[#3d3d3d] my-1" />

      <div
        className="relative"
        onMouseEnter={() => setSubmenu("speed")}
        onMouseLeave={() => setSubmenu(null)}
      >
        <button className="w-full px-4 py-1.5 text-left text-white hover:bg-[#3d3d3d] text-sm flex justify-between items-center">
          <span>倍速</span>
          <span className="text-white/60">▶</span>
        </button>
        {submenu === "speed" && (
          <div className="absolute left-full top-0 bg-[#2d2d2d] rounded-lg shadow-xl border border-[#3d3d3d] py-1 min-w-[100px]">
            {SPEEDS.map((speed) => (
              <button
                key={speed}
                className={`w-full px-4 py-1.5 text-left text-sm ${
                  playerState.playbackSpeed === speed ? "text-blue-400" : "text-white hover:bg-[#3d3d3d]"
                }`}
                onClick={() => handleSpeedChange(speed)}
              >
                {speed}x {playerState.playbackSpeed === speed && "✓"}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-[#3d3d3d] my-1" />

      <div
        className="relative"
        onMouseEnter={() => setSubmenu("subtitle")}
        onMouseLeave={() => setSubmenu(null)}
      >
        <button className="w-full px-4 py-1.5 text-left text-white hover:bg-[#3d3d3d] text-sm flex justify-between items-center">
          <span>字幕</span>
          <span className="text-white/60">▶</span>
        </button>
        {submenu === "subtitle" && (
          <div className="absolute left-full top-0 bg-[#2d2d2d] rounded-lg shadow-xl border border-[#3d3d3d] py-1 min-w-[140px]">
            <button
              className={`w-full px-4 py-1.5 text-left text-sm ${
                !playerState.subtitlePath ? "text-blue-400" : "text-white hover:bg-[#3d3d3d]"
              }`}
              onClick={handleRemoveSubtitle}
            >
              无 {!playerState.subtitlePath && "✓"}
            </button>
            <button
              className="w-full px-4 py-1.5 text-left text-sm text-white hover:bg-[#3d3d3d]"
              onClick={handleLoadSubtitle}
            >
              加载字幕文件...
            </button>
          </div>
        )}
      </div>

      <div className="border-t border-[#3d3d3d] my-1" />

      <button
        className="w-full px-4 py-1.5 text-left text-white hover:bg-[#3d3d3d] text-sm"
        onClick={handlePiP}
      >
        画中画 {playerState.isPiP && "✓"}
      </button>
      <button
        className="w-full px-4 py-1.5 text-left text-white hover:bg-[#3d3d3d] text-sm"
        onClick={() => {
          onScreenshot();
          setVisible(false);
        }}
      >
        截图
      </button>

      <div className="border-t border-[#3d3d3d] my-1" />

      {onPrevVideo && (
        <button
          className={`w-full px-4 py-1.5 text-left text-sm ${hasPrevVideo ? "text-white hover:bg-[#3d3d3d]" : "text-white/30 cursor-not-allowed"}`}
          onClick={() => {
            if (hasPrevVideo) {
              onPrevVideo();
              setVisible(false);
            }
          }}
        >
          上一个视频
        </button>
      )}

      {onNextVideo && (
        <button
          className={`w-full px-4 py-1.5 text-left text-sm ${hasNextVideo ? "text-white hover:bg-[#3d3d3d]" : "text-white/30 cursor-not-allowed"}`}
          onClick={() => {
            if (hasNextVideo) {
              onNextVideo();
              setVisible(false);
            }
          }}
        >
          下一个视频
        </button>
      )}

      <div className="border-t border-[#3d3d3d] my-1" />

      <button
        className="w-full px-4 py-1.5 text-left text-white hover:bg-[#3d3d3d] text-sm"
        onClick={() => {
          onOpenFile();
          setVisible(false);
        }}
      >
        打开文件...
      </button>
    </div>
    </>
  );
}

export default ContextMenu;