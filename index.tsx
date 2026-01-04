import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI } from "@google/genai";
import { 
  Upload, 
  Trash2, 
  Eraser, 
  Download, 
  RefreshCcw, 
  CheckCircle2, 
  AlertCircle,
  Layers,
  MousePointer2,
  Maximize2
} from 'lucide-react';

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const App = () => {
  const [originalImage, setOriginalImage] = useState<string | null>(null);
  const [processedImage, setProcessedImage] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [brushSize, setBrushSize] = useState(40);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'original' | 'processed'>('original');
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  // Handle File Upload
  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setOriginalImage(event.target?.result as string);
        setProcessedImage(null);
        setError(null);
        setViewMode('original');
      };
      reader.readAsDataURL(file);
    }
  };

  // Initialize Canvas when image changes
  useEffect(() => {
    if (originalImage && canvasRef.current && imageRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const img = imageRef.current;

      img.onload = () => {
        // Set canvas size to match image display size
        const container = canvas.parentElement;
        if (container) {
          const maxWidth = container.clientWidth;
          const ratio = Math.min(maxWidth / img.naturalWidth, 600 / img.naturalHeight);
          canvas.width = img.naturalWidth * ratio;
          canvas.height = img.naturalHeight * ratio;
          
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
        }
      };
    }
  }, [originalImage]);

  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    setIsDrawing(true);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing || !canvasRef.current || processedImage) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    let x, y;

    if ('touches' in e) {
      x = e.touches[0].clientX - rect.left;
      y = e.touches[0].clientY - rect.top;
    } else {
      x = (e as React.MouseEvent).clientX - rect.left;
      y = (e as React.MouseEvent).clientY - rect.top;
    }

    ctx.fillStyle = 'rgba(239, 68, 68, 0.5)'; // Semi-transparent red
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  };

  const clearMask = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, canvas.width, canvas.height);
    }
  };

  const handleRemoveLogo = async () => {
    if (!originalImage) return;
    
    setIsProcessing(true);
    setError(null);

    try {
      // Convert original image to base64 without the header
      const base64Data = originalImage.split(',')[1];
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: 'image/png',
              },
            },
            {
              text: 'Please remove any logos, watermarks, or text overlays from this image. Reconstruct the background behind the removed objects naturally so the edit is invisible. Ensure high fidelity for the rest of the image.',
            },
          ],
        },
      });

      let foundImage = false;
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          const resultBase64 = `data:image/png;base64,${part.inlineData.data}`;
          setProcessedImage(resultBase64);
          setViewMode('processed');
          foundImage = true;
          break;
        }
      }

      if (!foundImage) {
        throw new Error("Không tìm thấy hình ảnh kết quả từ AI.");
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Đã xảy ra lỗi khi xử lý ảnh.");
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadImage = () => {
    if (!processedImage) return;
    const link = document.createElement('a');
    link.href = processedImage;
    link.download = 'logo-removed-image.png';
    link.click();
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 md:p-8">
      {/* Header */}
      <header className="w-full max-w-6xl flex justify-between items-center mb-8">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2 rounded-xl shadow-lg shadow-indigo-500/20">
            <Eraser className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
            AI Logo Remover
          </h1>
        </div>
        <div className="hidden md:flex gap-4">
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <div className="w-2 h-2 rounded-full bg-green-500"></div>
            Powered by Gemini
          </div>
        </div>
      </header>

      <main className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Controls */}
        <div className="lg:col-span-1 flex flex-col gap-6">
          <div className="glass-panel rounded-3xl p-6 shadow-xl">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-indigo-400" />
              Công cụ
            </h2>
            
            <div className="space-y-6">
              {/* Upload Section */}
              <div className="relative">
                <input 
                  type="file" 
                  accept="image/*" 
                  onChange={onFileChange}
                  className="hidden" 
                  id="image-upload" 
                />
                <label 
                  htmlFor="image-upload"
                  className="flex flex-col items-center justify-center border-2 border-dashed border-slate-700 rounded-2xl p-6 cursor-pointer hover:border-indigo-500 transition-all hover:bg-slate-800/50 group"
                >
                  <Upload className="w-8 h-8 text-slate-500 group-hover:text-indigo-400 mb-2 transition-colors" />
                  <span className="text-sm font-medium text-slate-400 group-hover:text-slate-200">
                    Tải ảnh lên
                  </span>
                </label>
              </div>

              {originalImage && !processedImage && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm text-slate-400 flex justify-between">
                      Kích thước cọ
                      <span>{brushSize}px</span>
                    </label>
                    <input 
                      type="range" 
                      min="10" 
                      max="100" 
                      value={brushSize} 
                      onChange={(e) => setBrushSize(parseInt(e.target.value))}
                      className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                    />
                  </div>
                  
                  <button 
                    onClick={clearMask}
                    className="w-full py-3 rounded-xl border border-slate-700 hover:bg-slate-800 transition-colors text-sm flex items-center justify-center gap-2"
                  >
                    <Trash2 className="w-4 h-4" />
                    Xóa vùng chọn
                  </button>
                </div>
              )}

              {processedImage && (
                <div className="space-y-3">
                  <div className="flex bg-slate-800 rounded-xl p-1">
                    <button 
                      onClick={() => setViewMode('original')}
                      className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all ${viewMode === 'original' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                    >
                      Trước
                    </button>
                    <button 
                      onClick={() => setViewMode('processed')}
                      className={`flex-1 py-2 text-xs font-medium rounded-lg transition-all ${viewMode === 'processed' ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                    >
                      Sau
                    </button>
                  </div>
                  
                  <button 
                    onClick={downloadImage}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 transition-all text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
                  >
                    <Download className="w-4 h-4" />
                    Tải ảnh về
                  </button>

                  <button 
                    onClick={() => {
                      setOriginalImage(null);
                      setProcessedImage(null);
                    }}
                    className="w-full py-3 rounded-xl border border-slate-700 hover:bg-slate-800 transition-colors text-sm flex items-center justify-center gap-2"
                  >
                    <RefreshCcw className="w-4 h-4" />
                    Làm mới
                  </button>
                </div>
              )}

              {originalImage && !processedImage && (
                <button 
                  onClick={handleRemoveLogo}
                  disabled={isProcessing}
                  className={`w-full py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-700 disabled:cursor-not-allowed transition-all text-white font-bold shadow-xl shadow-indigo-600/20 flex items-center justify-center gap-3 ${isProcessing ? 'animate-pulse' : ''}`}
                >
                  {isProcessing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                      Đang xử lý...
                    </>
                  ) : (
                    <>
                      <Eraser className="w-5 h-5" />
                      Xóa Logo ngay
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Quick Tips */}
          <div className="glass-panel rounded-3xl p-6">
            <h3 className="text-sm font-semibold text-slate-300 mb-3 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-indigo-400" />
              Mẹo sử dụng
            </h3>
            <ul className="text-xs text-slate-500 space-y-2 list-disc pl-4">
              <li>Tô kín vùng logo cần xóa để đạt hiệu quả tốt nhất.</li>
              <li>Chỉnh kích thước cọ phù hợp với logo.</li>
              <li>Sử dụng Gemini AI để xóa cực nhanh chỉ trong vài giây.</li>
            </ul>
          </div>
        </div>

        {/* Canvas Area */}
        <div className="lg:col-span-3">
          <div className="glass-panel rounded-3xl p-4 md:p-8 min-h-[600px] flex items-center justify-center relative overflow-hidden group">
            {!originalImage ? (
              <div className="text-center">
                <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:scale-110 transition-transform duration-500">
                  <Upload className="w-10 h-10 text-slate-500" />
                </div>
                <h3 className="text-xl font-bold text-slate-200 mb-2">Bắt đầu xóa logo</h3>
                <p className="text-slate-500 max-w-xs mx-auto">Tải ảnh lên và tô chọn vùng chứa logo bạn muốn xóa sạch khỏi ảnh.</p>
                <button 
                  onClick={() => document.getElementById('image-upload')?.click()}
                  className="mt-8 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl font-semibold transition-all"
                >
                  Chọn tệp của bạn
                </button>
              </div>
            ) : (
              <div className="relative max-w-full">
                {/* Visual indicator for drawing */}
                {!processedImage && (
                  <div className="absolute top-4 left-4 z-20 bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-white/10 text-[10px] uppercase tracking-wider font-bold text-indigo-400 pointer-events-none flex items-center gap-2">
                    <MousePointer2 className="w-3 h-3" />
                    Tô vùng chứa logo
                  </div>
                )}
                
                {/* Processed view status */}
                {processedImage && (
                  <div className={`absolute top-4 right-4 z-20 px-3 py-1.5 rounded-lg border border-white/10 text-[10px] uppercase tracking-wider font-bold pointer-events-none ${viewMode === 'processed' ? 'bg-emerald-900/80 text-emerald-400' : 'bg-amber-900/80 text-amber-400'}`}>
                    {viewMode === 'processed' ? 'Kết quả AI' : 'Ảnh gốc'}
                  </div>
                )}

                <div className="relative inline-block shadow-2xl rounded-lg overflow-hidden border border-slate-700">
                  {/* The Image */}
                  <img 
                    ref={imageRef}
                    src={viewMode === 'processed' ? processedImage! : originalImage} 
                    alt="Original" 
                    className={`max-w-full h-auto block transition-opacity duration-300 ${isProcessing ? 'opacity-50' : 'opacity-100'}`}
                  />
                  
                  {/* Drawing Layer - Only active during masking */}
                  {!processedImage && (
                    <canvas
                      ref={canvasRef}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                      className="absolute top-0 left-0 w-full h-full z-10"
                    />
                  )}
                </div>

                {isProcessing && (
                  <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/40 backdrop-blur-[2px]">
                    <div className="bg-slate-900/90 border border-white/10 p-6 rounded-2xl shadow-2xl flex flex-col items-center gap-4">
                      <div className="relative">
                        <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
                      </div>
                      <div className="text-center">
                        <p className="font-bold text-white">Gemini đang xử lý</p>
                        <p className="text-xs text-slate-400">Đang tái tạo nền ảnh...</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-red-500/10 border border-red-500/50 backdrop-blur-md px-4 py-3 rounded-xl flex items-center gap-3 text-red-400 shadow-xl">
                <AlertCircle className="w-5 h-5" />
                <span className="text-sm font-medium">{error}</span>
                <button onClick={() => setError(null)} className="ml-2 hover:text-white">&times;</button>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-6xl mt-auto py-8 text-center text-slate-600 text-sm">
        &copy; {new Date().getFullYear()} AI Studio - Công cụ xóa Logo chuyên nghiệp
      </footer>
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);