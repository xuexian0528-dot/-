import React, { useState, useEffect } from 'react';
import * as mammoth from 'mammoth';
import { 
  Upload, 
  FileText, 
  Image as ImageIcon, 
  CheckCircle2, 
  ArrowRight, 
  Settings, 
  Download, 
  ChevronRight, 
  Trash2,
  Plus,
  Save,
  Loader2,
  BookOpen,
  FileCode
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  AppStep, 
  SpeakerSegment, 
  TermCorrection, 
  MeetingImage, 
  ProcessedTranscript 
} from './types';
import { 
  identifyTermCorrections, 
  rewriteTranscript, 
  matchImagesToText 
} from './services/gemini';
import { exportToPDF, exportToWord } from './services/export';

export default function App() {
  const [step, setStep] = useState<AppStep>('upload');
  const [loading, setLoading] = useState(false);
  const [loadingText, setLoadingText] = useState('');
  
  const [rawText, setRawText] = useState('');
  const [segments, setSegments] = useState<SpeakerSegment[]>([]);
  const [images, setImages] = useState<{id: string, data: string}[]>([]);
  const [userDictionary] = useState<Record<string, string>>({
    "爱猫园": "MO源",
    "安保员": "MO源",
    "迈克尔": "Micro LED",
    "家铜加锡": "CIGS"
  });

  const [corrections, setCorrections] = useState<TermCorrection[]>([]);
  const [processedData, setProcessedData] = useState<ProcessedTranscript | null>(null);

  const handleWordUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLoading(true);
      setLoadingText('正在解析 Word 文档...');
      try {
        const arrayBuffer = await file.arrayBuffer();
        
        // Extract Text
        const textResult = await mammoth.extractRawText({ arrayBuffer });
        const text = textResult.value;
        setRawText(text);

        // Parse Segments
        const lines = text.split('\n').filter(l => l.trim());
        const parsedSegments = lines.map(line => {
          const match = line.match(/^([^：:]+)[：:](.*)$/);
          if (match) {
            return { speaker: match[1].trim(), text: match[2].trim() };
          }
          return { speaker: '未知发言人', text: line.trim() };
        });
        setSegments(parsedSegments);

        // Extract Images
        const extractedImages: {id: string, data: string}[] = [];
        await mammoth.convertToHtml({ arrayBuffer }, {
          convertImage: mammoth.images.imgElement((image) => {
            return image.read("base64").then((imageBuffer) => {
              const dataUrl = `data:${image.contentType};base64,${imageBuffer}`;
              extractedImages.push({
                id: Math.random().toString(36).substr(2, 9),
                data: dataUrl
              });
              return { src: dataUrl };
            });
          })
        });
        setImages(extractedImages);

      } catch (error) {
        console.error("Error parsing Word file:", error);
      } finally {
        setLoading(false);
      }
    }
  };

  const startProcessing = async () => {
    setLoading(true);
    setLoadingText('正在识别行业术语...');
    try {
      const identifiedCorrections = await identifyTermCorrections(rawText, userDictionary);
      setCorrections(identifiedCorrections);
      setStep('review-terms');
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const finalizeCorrections = async () => {
    setLoading(true);
    setLoadingText('正在优化文本并匹配图片...');
    try {
      const confirmed = corrections.filter(c => c.confirmed !== false);
      const rewritten = await rewriteTranscript(segments, confirmed);
      const matchedImages = await matchImagesToText(images, rewritten);
      
      setProcessedData({
        originalSegments: segments,
        correctedSegments: rewritten,
        corrections: confirmed,
        images: matchedImages
      });
      setStep('edit');
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#1A1A1A] font-sans">
      <header className="border-b border-black/5 bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-black rounded-lg flex items-center justify-center">
              <FileText className="text-white w-5 h-5" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">TranscriptFix</h1>
          </div>
          
          <div className="flex items-center gap-6">
            <nav className="hidden md:flex items-center gap-4">
              <StepIndicator currentStep={step} />
            </nav>
            <button className="p-2 hover:bg-black/5 rounded-full transition-colors">
              <Settings className="w-5 h-5 opacity-60" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-12">
        <AnimatePresence mode="wait">
          {step === 'upload' && (
            <motion.div 
              key="upload"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-1 lg:grid-cols-2 gap-12"
            >
              <div className="space-y-8">
                <div>
                  <h2 className="text-4xl font-light mb-4 serif">开始整理您的会议</h2>
                  <p className="text-lg text-black/60 leading-relaxed">
                    上传您的会议转录稿和相关图片，AI 将自动为您修正术语、优化表达并匹配内容。
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="p-12 bg-white rounded-[40px] border-2 border-dashed border-black/5 shadow-sm hover:shadow-md hover:border-black/20 transition-all group relative overflow-hidden text-center">
                    <input 
                      type="file" 
                      accept=".docx" 
                      onChange={handleWordUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <div className="flex flex-col items-center gap-6">
                      <div className="w-20 h-20 bg-black/5 rounded-[32px] flex items-center justify-center group-hover:bg-black group-hover:text-white transition-all duration-500 transform group-hover:rotate-6">
                        <FileText className="w-10 h-10" />
                      </div>
                      <div className="space-y-2">
                        <h3 className="text-2xl font-medium">上传会议 Word 文档</h3>
                        <p className="text-black/40 max-w-xs mx-auto">
                          {segments.length > 0 
                            ? `已成功解析：${segments.length} 条记录 & ${images.length} 张图片` 
                            : '系统将自动提取文档中的文字与图片内容'}
                        </p>
                      </div>
                      {segments.length > 0 && (
                        <div className="flex gap-2">
                          <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            文字已提取
                          </span>
                          <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold flex items-center gap-1">
                            <ImageIcon className="w-3 h-3" />
                            {images.length} 张图片已提取
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <button 
                  onClick={startProcessing}
                  disabled={segments.length === 0 || loading}
                  className="w-full py-4 bg-black text-white rounded-2xl font-medium flex items-center justify-center gap-2 hover:bg-black/90 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                  开始智能分析
                </button>
              </div>

              <div className="bg-white rounded-[40px] p-10 border border-black/5 shadow-sm">
                <div className="flex items-center gap-2 mb-8 text-black/40 uppercase tracking-widest text-xs font-bold">
                  <BookOpen className="w-4 h-4" />
                  行业词典
                </div>
                <div className="space-y-4">
                  {Object.entries(userDictionary).map(([key, value]) => (
                    <div key={key} className="flex items-center justify-between p-4 bg-[#F9F9F7] rounded-2xl border border-black/5">
                      <span className="font-medium">{key}</span>
                      <ChevronRight className="w-4 h-4 opacity-20" />
                      <span className="text-black/60 italic">{value}</span>
                    </div>
                  ))}
                  <button className="w-full p-4 border border-dashed border-black/10 rounded-2xl text-black/40 hover:text-black hover:border-black/30 transition-all flex items-center justify-center gap-2">
                    <Plus className="w-4 h-4" />
                    添加自定义术语
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {step === 'review-terms' && (
            <motion.div 
              key="review"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-3xl mx-auto space-y-8"
            >
              <div className="text-center space-y-4">
                <h2 className="text-3xl font-light serif">术语修正确认</h2>
                <p className="text-black/60">AI 识别出以下可能存在的转录错误，请确认是否修正。</p>
              </div>

              <div className="flex justify-between items-center">
                <div className="text-sm text-black/40 font-medium">
                  共识别出 {corrections.length} 处建议
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => setCorrections(corrections.map(c => ({ ...c, confirmed: true })))}
                    className="text-xs font-bold text-emerald-600 hover:bg-emerald-50 px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 border border-emerald-100"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    全部确认
                  </button>
                  <button 
                    onClick={() => setCorrections(corrections.map(c => ({ ...c, confirmed: false })))}
                    className="text-xs font-bold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-xl transition-all flex items-center gap-1.5 border border-red-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    全部忽略
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {corrections.map((correction, idx) => (
                  <div key={idx} className="bg-white p-6 rounded-3xl border border-black/5 shadow-sm flex items-start gap-6">
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-4">
                        <span className="px-3 py-1 bg-red-50 text-red-600 rounded-full text-xs font-bold line-through">{correction.original}</span>
                        <ArrowRight className="w-4 h-4 opacity-20" />
                        <span className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-full text-xs font-bold">{correction.suggested}</span>
                      </div>
                      <p className="text-sm text-black/50 leading-relaxed italic">
                        "{correction.reason}"
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => {
                          const newCorrections = [...corrections];
                          newCorrections[idx].confirmed = false;
                          setCorrections(newCorrections);
                        }}
                        className={`p-3 rounded-2xl transition-all ${correction.confirmed === false ? 'bg-red-50 text-red-600' : 'hover:bg-black/5 opacity-30'}`}
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                      <button 
                        onClick={() => {
                          const newCorrections = [...corrections];
                          newCorrections[idx].confirmed = true;
                          setCorrections(newCorrections);
                        }}
                        className={`p-3 rounded-2xl transition-all ${correction.confirmed === true ? 'bg-emerald-50 text-emerald-600' : 'hover:bg-black/5 opacity-30'}`}
                      >
                        <CheckCircle2 className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button 
                onClick={finalizeCorrections}
                className="w-full py-4 bg-black text-white rounded-2xl font-medium flex items-center justify-center gap-2 hover:bg-black/90"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                确认并生成文档
              </button>
            </motion.div>
          )}

          {step === 'edit' && processedData && (
            <motion.div 
              key="edit"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              <div className="flex items-center justify-between mb-8">
                <h2 className="text-3xl font-light serif">编辑与整理</h2>
                <div className="flex gap-3">
                  <button className="px-6 py-3 bg-white border border-black/5 rounded-2xl font-medium hover:bg-black/5 transition-all flex items-center gap-2">
                    <Save className="w-4 h-4" />
                    保存草稿
                  </button>
                  <button 
                    onClick={() => setStep('export')}
                    className="px-6 py-3 bg-black text-white rounded-2xl font-medium hover:bg-black/90 transition-all flex items-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    导出文档
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 h-[70vh]">
                <div className="bg-white rounded-3xl border border-black/5 p-8 overflow-y-auto space-y-6">
                  <div className="text-xs font-bold text-black/20 uppercase tracking-widest mb-4">原始转录</div>
                  {processedData.originalSegments.map((seg, i) => (
                    <div key={i} className="space-y-1">
                      <div className="text-xs font-bold text-black/40">{seg.speaker}</div>
                      <p className="text-sm text-black/60 leading-relaxed">{seg.text}</p>
                    </div>
                  ))}
                </div>

                <div id="export-content" className="bg-white rounded-3xl border border-black/5 p-8 overflow-y-auto space-y-8">
                  <div className="text-xs font-bold text-black/20 uppercase tracking-widest mb-4">AI 优化版本</div>
                  {processedData.correctedSegments.map((seg, i) => (
                    <div key={i} className="space-y-4">
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-black/40">{seg.speaker}</div>
                        <p className="text-base leading-relaxed">{seg.text}</p>
                      </div>
                      
                      {processedData.images.filter(img => img.suggestedPosition === i).map(img => (
                        <div key={img.id} className="relative group">
                          <img 
                            src={img.url} 
                            alt={img.description} 
                            className="w-full rounded-2xl border border-black/5"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-2xl">
                            <p className="text-white text-xs font-medium px-4 text-center">{img.description}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {step === 'export' && (
            <motion.div 
              key="export"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-2xl mx-auto text-center space-y-12 py-20"
            >
              <div className="w-24 h-24 bg-emerald-50 text-emerald-600 rounded-[40px] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-12 h-12" />
              </div>
              <div className="space-y-4">
                <h2 className="text-4xl font-light serif">文档已就绪</h2>
                <p className="text-black/60">您的会议纪要已完成 AI 修正与结构化整理。</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button 
                  onClick={async () => {
                    setLoading(true);
                    setLoadingText('正在生成 PDF...');
                    try {
                      await exportToPDF('export-content', 'TranscriptFix_Meeting.pdf');
                    } finally {
                      setLoading(false);
                    }
                  }}
                  className="p-8 bg-white rounded-3xl border border-black/5 hover:border-black/20 transition-all group"
                >
                  <FileText className="w-8 h-8 mx-auto mb-4 opacity-40 group-hover:opacity-100" />
                  <span className="font-medium">导出为 PDF</span>
                </button>
                <button 
                  onClick={async () => {
                    if (processedData) {
                      setLoading(true);
                      setLoadingText('正在生成 Word...');
                      try {
                        await exportToWord(processedData, 'TranscriptFix_Meeting.docx');
                      } finally {
                        setLoading(false);
                      }
                    }
                  }}
                  className="p-8 bg-white rounded-3xl border border-black/5 hover:border-black/20 transition-all group"
                >
                  <Download className="w-8 h-8 mx-auto mb-4 opacity-40 group-hover:opacity-100" />
                  <span className="font-medium">导出为 Word</span>
                </button>
              </div>

              <button 
                onClick={() => setStep('upload')}
                className="text-black/40 hover:text-black transition-colors"
              >
                返回首页
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <AnimatePresence>
        {loading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-white/80 backdrop-blur-xl z-[100] flex flex-col items-center justify-center gap-6"
          >
            <div className="relative">
              <div className="w-20 h-20 border-4 border-black/5 rounded-full"></div>
              <div className="w-20 h-20 border-4 border-t-black rounded-full absolute inset-0 animate-spin"></div>
            </div>
            <div className="space-y-2 text-center">
              <p className="text-xl font-light serif">{loadingText}</p>
              <p className="text-xs text-black/40 uppercase tracking-widest animate-pulse">AI 正在深度分析中...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function StepIndicator({ currentStep }: { currentStep: AppStep }) {
  const steps: { id: AppStep; label: string }[] = [
    { id: 'upload', label: '上传' },
    { id: 'review-terms', label: '术语' },
    { id: 'edit', label: '编辑' },
    { id: 'export', label: '导出' }
  ];

  return (
    <div className="flex items-center gap-2">
      {steps.map((s, i) => (
        <div key={s.id} className="flex items-center gap-2">
          <div className={`text-xs font-bold px-3 py-1 rounded-full transition-all ${
            currentStep === s.id 
              ? 'bg-black text-white' 
              : 'bg-black/5 text-black/40'
          }`}>
            {s.label}
          </div>
          {i < steps.length - 1 && <ChevronRight className="w-3 h-3 opacity-20" />}
        </div>
      ))}
    </div>
  );
}
