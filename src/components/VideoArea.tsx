import { useRef, useEffect, useCallback, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { convertFileSrc } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { PlayerState } from "../App";

interface FileDialogResult {
  path: string;
  name: string;
}

interface VideoAreaProps {
  playerState: PlayerState;
  setPlayerState: React.Dispatch<React.SetStateAction<PlayerState>>;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
}

function VideoArea({ playerState, setPlayerState, videoRef: externalVideoRef }: VideoAreaProps) {
  const videoRefLocal = useRef<HTMLVideoElement>(null);
  const bgVideoRef = useRef<HTMLVideoElement>(null);
  const isVideoReadyRef = useRef(false);
  const [isVerticalVideo, setIsVerticalVideo] = useState(false);
  const [videoSrc, setVideoSrc] = useState<string>("");
  const [videoSize, setVideoSize] = useState({ width: 0, height: 0 });
  const [bgImageUrl, setBgImageUrl] = useState<string>("");

  // 同步视频引用到外部
  useEffect(() => {
    if (externalVideoRef && videoRefLocal.current) {
      (externalVideoRef as React.MutableRefObject<HTMLVideoElement>).current = videoRefLocal.current;
    }
  }, [externalVideoRef]);

  // 同步背景视频播放
  useEffect(() => {
    const bgVideo = bgVideoRef.current;
    const mainVideo = videoRefLocal.current;
    if (!bgVideo || !mainVideo || !playerState.videoPath) return;

    // 画中画模式下不控制背景视频
    if (playerState.isPiP) return;

    if (playerState.isPlaying && mainVideo.paused) {
      bgVideo.play().catch(() => {});
    } else if (!playerState.isPlaying && !bgVideo.paused) {
      bgVideo.pause();
    }
  }, [playerState.isPlaying, playerState.videoPath, playerState.isPiP]);

  // 定时更新背景帧
  useEffect(() => {
    const bgVideo = bgVideoRef.current;
    if (!bgVideo || !videoSrc) return;

    // 设置背景视频源
    if (bgVideo.src !== videoSrc) {
      bgVideo.src = videoSrc;
    }

    // 同步播放状态
    if (playerState.isPlaying && bgVideo.paused) {
      bgVideo.play().catch(() => {});
    } else if (!playerState.isPlaying && !bgVideo.paused) {
      bgVideo.pause();
    }

    const updateBgFrame = () => {
      const canvas = document.createElement("canvas");
      canvas.width = 100;
      canvas.height = 100;
      const ctx = canvas.getContext("2d");
      if (ctx && bgVideo.readyState >= 2 && !bgVideo.paused) {
        ctx.drawImage(bgVideo, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.5);
        if (isVerticalVideo) {
          setBgImageUrl(dataUrl);
        }
      }
    };

    const handleLoadedData = () => {
      // 视频数据加载完成后立即更新一帧
      updateBgFrame();
    };

    bgVideo.addEventListener("loadeddata", handleLoadedData);

    // 初始加载完成后立即更新
    if (bgVideo.readyState >= 2) {
      updateBgFrame();
    }

    const interval = setInterval(updateBgFrame, 100);
    return () => {
      clearInterval(interval);
      bgVideo.removeEventListener("loadeddata", handleLoadedData);
    };
  }, [isVerticalVideo, videoSrc, playerState.isPlaying]);

  // 监听窗口大小变化
  useEffect(() => {
    const updateVideoSize = () => {
      const video = videoRefLocal.current;
      if (!video || !playerState.videoPath) return;

      const containerHeight = window.innerHeight;
      const containerWidth = window.innerWidth;
      const aspectRatio = video.videoWidth / video.videoHeight;

      let newWidth, newHeight;

      if (isVerticalVideo || aspectRatio < 1) {
        newHeight = containerHeight;
        newWidth = newHeight * aspectRatio;
      } else {
        newWidth = containerWidth;
        newHeight = newWidth / aspectRatio;
        if (newHeight > containerHeight) {
          newHeight = containerHeight;
          newWidth = newHeight * aspectRatio;
        }
      }

      setVideoSize({ width: newWidth, height: newHeight });
    };

    updateVideoSize();
    window.addEventListener("resize", updateVideoSize);
    return () => window.removeEventListener("resize", updateVideoSize);
  }, [playerState.videoPath, isVerticalVideo]);

  // 视频事件处理函数
  const handleTimeUpdate = useCallback(() => {
    const video = videoRefLocal.current;
    if (video) {
      setPlayerState((prev) => ({ ...prev, currentTime: video.currentTime }));
    }
  }, [setPlayerState]);

  // 画中画模式下定时同步进度
  useEffect(() => {
    if (!playerState.isPiP) return;

    const video = videoRefLocal.current;
    if (!video) return;

    const interval = setInterval(() => {
      // 直接从 DOM 获取最新进度
      const domVideo = document.querySelector("video");
      if (domVideo) {
        setPlayerState((prev) => ({ ...prev, currentTime: domVideo.currentTime }));
      }
    }, 500);

    return () => clearInterval(interval);
  }, [playerState.isPiP, setPlayerState]);

  // 页面可见性变化时同步进度（窗口恢复时）
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        const video = document.querySelector("video") as HTMLVideoElement;
        if (video) {
          setPlayerState((prev) => ({ ...prev, currentTime: video.currentTime }));
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRefLocal.current;
    if (video) {
      const isVertical = video.videoHeight > video.videoWidth;
      setIsVerticalVideo(isVertical);
      setPlayerState((prev) => ({ ...prev, duration: video.duration }));

      const containerHeight = window.innerHeight;
      const containerWidth = window.innerWidth;
      const aspectRatio = video.videoWidth / video.videoHeight;

      let newWidth, newHeight;

      if (isVertical || aspectRatio < 1) {
        newHeight = containerHeight;
        newWidth = newHeight * aspectRatio;
      } else {
        newWidth = containerWidth;
        newHeight = newWidth / aspectRatio;
        if (newHeight > containerHeight) {
          newHeight = containerHeight;
          newWidth = newHeight * aspectRatio;
        }
      }
      setVideoSize({ width: newWidth, height: newHeight });
    }
  }, [setPlayerState]);

  const handleEnded = useCallback(() => {
    setPlayerState((prev) => ({ ...prev, isPlaying: false }));
  }, [setPlayerState]);

  const handleError = useCallback(() => {
    // 视频加载错误处理
  }, []);

  const handleLoadStart = useCallback(() => {
    isVideoReadyRef.current = false;
  }, []);

  const handleCanPlay = useCallback(() => {
    const video = videoRefLocal.current;
    if (video) {
      isVideoReadyRef.current = true;
      // 画中画模式下不自动播放
      if (playerState.isPlaying && !playerState.isPiP) {
        video.play().catch(() => {});
      }
    }
  }, [playerState.isPlaying, playerState.isPiP]);

  const handleCanPlayThrough = useCallback(() => {
    isVideoReadyRef.current = true;
  }, []);

  // 播放/暂停控制
  useEffect(() => {
    const video = videoRefLocal.current;
    if (!video) return;

    // 画中画模式下不响应播放状态变化（画中画窗口会自己控制）
    if (playerState.isPiP) return;

    if (playerState.isPlaying) {
      if (isVideoReadyRef.current || video.readyState >= 3) {
        video.play().catch(() => {});
      }
    } else {
      video.pause();
    }
  }, [playerState.isPlaying, playerState.isPiP]);

  // 音量控制
  useEffect(() => {
    const video = videoRefLocal.current;
    if (!video) return;
    video.volume = playerState.isMuted ? 0 : playerState.volume / 100;
  }, [playerState.volume, playerState.isMuted]);

  // 播放速度控制
  useEffect(() => {
    const video = videoRefLocal.current;
    if (!video) return;
    video.playbackRate = playerState.playbackSpeed;
  }, [playerState.playbackSpeed]);

  // 视频路径变化时加载视频
  useEffect(() => {
    const video = videoRefLocal.current;
    if (!video || !playerState.videoPath) return;

    const src = convertFileSrc(playerState.videoPath);
    setVideoSrc(src);
    video.src = src;
    video.load();
  }, [playerState.videoPath]);

  // 跳转播放位置
  useEffect(() => {
    const video = videoRefLocal.current;
    const bgVideo = bgVideoRef.current;
    if (!video || !playerState.videoPath) return;
    if (Math.abs(video.currentTime - playerState.currentTime) > 1) {
      video.currentTime = playerState.currentTime;
    }
    // 同时同步背景视频的播放位置
    if (bgVideo && Math.abs(bgVideo.currentTime - playerState.currentTime) > 1) {
      bgVideo.currentTime = playerState.currentTime;
    }
  }, [playerState.currentTime, playerState.videoPath]);

  // 画中画模式切换时同步背景视频
  useEffect(() => {
    const bgVideo = bgVideoRef.current;
    const video = videoRefLocal.current;
    if (!bgVideo || !video || !playerState.videoPath) return;

    // 从画中画返回时，强制同步背景视频
    if (!playerState.isPiP && video.currentTime > 0) {
      bgVideo.currentTime = video.currentTime;
    }
  }, [playerState.isPiP, playerState.videoPath]);

  // 字幕处理
  useEffect(() => {
    const video = videoRefLocal.current;
    if (!video) return;

    if (playerState.subtitlePath) {
      const track = document.createElement("track");
      track.kind = "subtitles";
      track.label = "Subtitles";
      track.srclang = "en";
      track.src = convertFileSrc(playerState.subtitlePath);
      track.default = true;

      const existingTrack = video.querySelector("track");
      if (existingTrack) {
        existingTrack.remove();
      }
      video.appendChild(track);
      video.textTracks[0].mode = "showing";
    } else {
      const existingTrack = video.querySelector("track");
      if (existingTrack) {
        existingTrack.remove();
      }
    }
  }, [playerState.subtitlePath]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPlayerState((prev) => ({ ...prev, isPlaying: !prev.isPlaying }));
  };

  const handleDoubleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      const appWindow = getCurrentWindow();
      const isFullscreen = await appWindow.isFullscreen();
      await appWindow.setFullscreen(!isFullscreen);
      setPlayerState((prev) => ({ ...prev, isFullscreen: !isFullscreen }));
    } catch (err) {
      // 全屏切换失败处理
    }
  };

  const handleVideoDoubleClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try {
      const appWindow = getCurrentWindow();
      const isFullscreen = await appWindow.isFullscreen();
      await appWindow.setFullscreen(!isFullscreen);
      setPlayerState((prev) => ({ ...prev, isFullscreen: !isFullscreen }));
    } catch (err) {
      // 全屏切换失败处理
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const isVideoFile = (path: string): boolean => {
    const ext = path.split(".").pop()?.toLowerCase();
    const videoExts = ["mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "rmvb", "ts", "m4v"];
    return ext ? videoExts.includes(ext) : false;
  };

  const handleOpenFile = async () => {
    try {
      const result = await invoke<FileDialogResult>("open_file_dialog");
      if (result) {
        setPlayerState((prev) => ({
          ...prev,
          videoPath: result.path,
          isPlaying: true,
          currentTime: 0,
        }));
      }
    } catch (error) {
      // 文件打开失败处理
    }
  };

  useEffect(() => {
    const handleKeyDown = async (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "o" || e.key === "O") {
          e.preventDefault();
          handleOpenFile();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    const unlisten = listen<{ paths: string[] }>("tauri://drag-drop", (event) => {
      const paths = event.payload.paths;
      if (paths && paths.length > 0) {
        const path = paths[0];
        if (isVideoFile(path)) {
          setPlayerState((prev) => ({
            ...prev,
            videoPath: path,
            isPlaying: true,
            currentTime: 0,
          }));
        }
      }
    });

    return () => {
      unlisten.then((fn) => fn());
    };
  }, []);

  return (
    <div
      className="absolute inset-0 flex items-center justify-center bg-black"
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {playerState.videoPath ? (
        <>
          <video
            ref={bgVideoRef}
            src={videoSrc}
            className="hidden"
            crossOrigin="anonymous"
            muted
            playsInline
            loop
          />
          {isVerticalVideo && bgImageUrl && (
            <div 
              className="absolute inset-0 z-0"
              style={{
                backgroundImage: `url(${bgImageUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                filter: 'blur(50px)',
                transform: 'scale(1.2)',
              }}
            />
          )}
          <video
            ref={videoRefLocal}
            className="max-w-full max-h-full"
            style={{
              width: videoSize.width || "auto",
              height: videoSize.height || "auto",
              zIndex: 1,
            }}
            crossOrigin="anonymous"
            onDoubleClick={handleVideoDoubleClick}
            onClick={handleClick}
            onTimeUpdate={handleTimeUpdate}
            onLoadedMetadata={handleLoadedMetadata}
            onEnded={handleEnded}
            onError={handleError}
            onLoadStart={handleLoadStart}
            onCanPlay={handleCanPlay}
            onCanPlayThrough={handleCanPlayThrough}
          />
        </>
      ) : (
        <div className="text-white/60 text-center">
          <p className="text-lg mb-2">拖拽视频文件到此处播放</p>
          <p className="text-sm">或按 Ctrl+O 打开文件</p>
        </div>
      )}
    </div>
  );
}

export default VideoArea;