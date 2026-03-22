import { useState, useEffect } from "react";
import { X, Play, FileVideo } from "lucide-react";

interface PlaylistProps {
  visible: boolean;
  onClose: () => void;
  videoList: string[];
  currentIndex: number;
  onSelectVideo: (index: number) => void;
}

function Playlist({ visible, onClose, videoList, currentIndex, onSelectVideo }: PlaylistProps) {
  const [isClosing, setIsClosing] = useState(false);
  const [localVisible, setLocalVisible] = useState(visible);

  // 处理外部可见性变化
  useEffect(() => {
    if (visible) {
      setLocalVisible(true);
      setIsClosing(false);
    } else {
      setIsClosing(true);
      const timer = setTimeout(() => {
        setLocalVisible(false);
        setIsClosing(false);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  if (!localVisible) return null;

  const getFileName = (path: string) => {
    return path.split(/[/\\]/).pop() || path;
  };

  return (
    <div 
      className={`fixed right-0 top-0 bottom-0 w-80 bg-[#1a1a1a]/95 backdrop-blur-xl border-l border-white/10 z-30 flex flex-col transition-all duration-300 ${
        isClosing ? "translate-x-full opacity-0" : "translate-x-0 opacity-100"
      }`}
    >
      {/* 头部 */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <h3 className="text-white font-medium">播放列表</h3>
        <button
          onClick={onClose}
          className="text-white/60 hover:text-white transition-colors"
        >
          <X size={18} />
        </button>
      </div>

      {/* 视频列表 */}
      <div className="flex-1 overflow-y-auto py-2 custom-scrollbar">
        {videoList.length === 0 ? (
          <div className="text-white/40 text-center py-8 text-sm">
            暂无播放列表
          </div>
        ) : (
          videoList.map((video, index) => (
            <button
              key={index}
              onClick={() => onSelectVideo(index)}
              className={`w-full px-4 py-2 flex items-center gap-3 text-left transition-all duration-200 ${
                index === currentIndex
                  ? "bg-white/10 text-white border-l-2 border-l-blue-400"
                  : "text-white/70 hover:bg-white/5 hover:text-white border-l-2 border-l-transparent"
              }`}
            >
              {index === currentIndex ? (
                <Play size={14} className="flex-shrink-0 text-blue-400" />
              ) : (
                <FileVideo size={14} className="flex-shrink-0" />
              )}
              <span className="text-sm truncate flex-1">
                {getFileName(video)}
              </span>
            </button>
          ))
        )}
      </div>

      {/* 底部信息 */}
      <div className="px-4 py-2 border-t border-white/10 text-white/40 text-xs">
        共 {videoList.length} 个视频
      </div>
    </div>
  );
}

export default Playlist;