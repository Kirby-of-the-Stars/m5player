import { useState, useRef, useCallback } from "react";

interface ProgressBarProps {
  currentTime: number;
  duration: number;
  onSeek: (time: number) => void;
  videoRef?: React.RefObject<HTMLVideoElement | null>;
}

function formatTime(seconds: number): string {
  if (isNaN(seconds) || !isFinite(seconds)) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function ProgressBar({ currentTime, duration, onSeek, videoRef }: ProgressBarProps) {
  const [isHovering, setIsHovering] = useState(false);
  const [hoverTime, setHoverTime] = useState(0);
  const [hoverPosition, setHoverPosition] = useState(0);
  const [previewImage, setPreviewImage] = useState<string>("");
  const [previewSize, setPreviewSize] = useState({ width: 160, height: 90 });
  const progressRef = useRef<HTMLDivElement>(null);

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;

  // 直接从 DOM 获取视频元素
  const getVideoElement = useCallback(() => {
    // 优先使用传入的 videoRef
    if (videoRef?.current) {
      return videoRef.current;
    }
    // 备用：从 DOM 查询
    return document.querySelector("video") as HTMLVideoElement | null;
  }, [videoRef]);

  // 获取视频尺寸并计算预览尺寸
  const getPreviewSize = useCallback(() => {
    const video = getVideoElement();
    if (!video || !video.videoWidth || !video.videoHeight) {
      return { width: 160, height: 90 };
    }
    const aspectRatio = video.videoWidth / video.videoHeight;
    // 最大宽度160，按比例计算高度
    let width = 160;
    let height = Math.round(width / aspectRatio);
    // 如果高度超过120限制，则以高度为准
    if (height > 120) {
      height = 120;
      width = Math.round(height * aspectRatio);
    }
    return { width, height };
  }, [getVideoElement]);

  // 捕获预览帧
  const capturePreviewFrame = useCallback((time: number) => {
    const video = getVideoElement();

    if (!video || !video.src || video.readyState < 2) {
      return;
    }

    // 获取动态预览尺寸
    const size = getPreviewSize();
    setPreviewSize(size);

    // 如果视频正在播放，先暂停以避免闪烁
    const wasPlaying = !video.paused;
    if (wasPlaying) {
      video.pause();
    }

    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    // 保存当前时间
    const currentTime = video.currentTime;

    // 跳转到目标时间
    video.currentTime = time;

    // 等待视频跳转后捕获帧
    const handleSeeked = () => {
      try {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
        setPreviewImage(dataUrl);
      } catch (e) {
        // 预览帧捕获失败处理
      }
      video.removeEventListener("seeked", handleSeeked);
      // 恢复原始时间和播放状态
      video.currentTime = currentTime;
      if (wasPlaying) {
        video.play().catch(() => {});
      }
    };

    // 使用 setTimeout 确保事件监听器已添加
    setTimeout(() => {
      if (video.currentTime !== currentTime) {
        video.addEventListener("seeked", handleSeeked, { once: true });
        // 如果视频还没跳转，手动触发
        video.currentTime = time;
      } else {
        // 已经在目标时间，直接捕获
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        setPreviewImage(canvas.toDataURL("image/jpeg", 0.6));
      }
    }, 0);
  }, [getVideoElement]);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!progressRef.current) return;
    const rect = progressRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    const time = percentage * duration;
    setHoverTime(time);
    setHoverPosition(x);
    
    // 捕获预览帧
    if (duration > 0) {
      capturePreviewFrame(time);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!progressRef.current) return;
    const rect = progressRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.max(0, Math.min(1, x / rect.width));
    const time = percentage * duration;
    onSeek(time);
  };

  return (
    <div
      ref={progressRef}
      className="relative h-1.5 bg-white/20 rounded-full cursor-pointer group"
      style={{
        height: isHovering ? "6px" : "3px",
        transition: "height 150ms ease-in-out",
      }}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => {
        setIsHovering(false);
        setPreviewImage("");
      }}
      onMouseMove={handleMouseMove}
      onClick={handleClick}
    >
      <div
        className="absolute left-0 top-0 h-full bg-white rounded-full"
        style={{ width: `${progress}%` }}
      />
      {isHovering && (
        <>
          {/* 预览缩略图 */}
          {previewImage && (
            <div
              className="absolute bottom-full mb-2 rounded-lg overflow-hidden shadow-lg border border-white/20"
              style={{
                left: Math.max(0, Math.min(hoverPosition - previewSize.width / 2, (progressRef.current?.clientWidth || 200) - previewSize.width)),
              }}
            >
              <img
                src={previewImage}
                alt="preview"
                style={{
                  width: previewSize.width,
                  height: previewSize.height,
                }}
                className="object-cover"
              />
              <div className="bg-black/70 text-white text-xs text-center py-1">
                {formatTime(hoverTime)}
              </div>
            </div>
          )}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow"
            style={{ left: `calc(${progress}% - 6px)` }}
          />
          <div
            className="absolute -top-8 bg-black/80 text-white text-xs px-2 py-1 rounded transform -translate-x-1/2 pointer-events-none"
            style={{ left: hoverPosition }}
          >
            {formatTime(hoverTime)}
          </div>
        </>
      )}
    </div>
  );
}

export default ProgressBar;