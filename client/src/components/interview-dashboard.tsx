import React, { useState, useEffect, useRef } from 'react'
import { VideoStage } from './video-stage'
import { TelemetryPanel } from './telemetry-panel'
import { FeedbackModal } from './feedback-modal'
import type { GradingPayload } from './feedback-modal'
import type { CandidateProfile } from './candidate-settings'
import { apiClient } from '../services/api'
import { 
  Settings, 
  Sliders, 
  LogOut, 
  HelpCircle as HelpIcon,
  ToggleLeft,
  ToggleRight
} from 'lucide-react'

interface InterviewDashboardProps {
  user: { name: string; email: string; isGuest?: boolean } | null
  candidateProfile: CandidateProfile | null
  onLogout: () => void
}

export const InterviewDashboard: React.FC<InterviewDashboardProps> = ({ 
  user, 
  candidateProfile,
  onLogout 
}) => {
  // App States
  const [interviewState, setInterviewState] = useState<'setup' | 'recording' | 'grading' | 'completed'>('setup')
  const [isMuted, setIsMuted] = useState(false)
  const [stream, setStream] = useState<MediaStream | null>(null)
  
  // Real-time metrics
  const [transcript, setTranscript] = useState('')
  const [confidenceScore, setConfidenceScore] = useState(70)
  const [pace, setPace] = useState(0)
  
  // Feedback Overlay States
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [gradingData, setGradingData] = useState<GradingPayload | null>(null)

  // WebSocket Server configurations
  const [serverUrl, setServerUrl] = useState('http://localhost:5001')
  const [showSettings, setShowSettings] = useState(false)
  const [socketConnected, setSocketConnected] = useState(false)

  // Refs for native WebSocket, Speech Recognition & Interview Session ID
  const wsRef = useRef<WebSocket | null>(null)
  const recognitionRef = useRef<any>(null)
  const [currentInterviewId, setCurrentInterviewId] = useState<string | null>(null)
  const [currentAnswer, setCurrentAnswer] = useState('')

  // Request media streams on mount
  useEffect(() => {
    let activeStream: MediaStream | null = null;
    
    navigator.mediaDevices.getUserMedia({ video: true, audio: true })
      .then((userStream) => {
        setStream(userStream)
        activeStream = userStream
      })
      .catch((err) => {
        console.error("Failed to acquire user media", err)
      })

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop())
      }
    }
  }, [])

  // Setup Web Speech API for real-time transcription
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onresult = (event: any) => {
        const latestResult = event.results[event.results.length - 1];
        const text = latestResult[0].transcript.trim();
        if (text && interviewState === 'recording') {
          // Append to local editable answer state
          setCurrentAnswer(prev => {
            const separator = prev ? ' ' : '';
            return prev + separator + text;
          });
        }
      };

      rec.onend = () => {
        // Keep speech recognition running during active recording
        if (interviewState === 'recording') {
          try { rec.start(); } catch { }
        }
      };

      recognitionRef.current = rec;
    }
  }, [interviewState]);

  // Establish standard WebSocket connection when serverUrl changes
  useEffect(() => {
    // Format WS URL from HTTP URL (e.g., http://localhost:5001 -> ws://localhost:5001/ws/interview)
    let wsUrl = 'ws://localhost:5001/ws/interview';
    try {
      const parsed = new URL(serverUrl);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${wsProto}//${parsed.host}/ws/interview`;
    } catch (patternError) { }

    const ws = new WebSocket(wsUrl);
    ws.binaryType = 'arraybuffer'; // Expect binary data for TTS audio
    wsRef.current = ws;

    ws.onopen = () => {
      setSocketConnected(true);
      console.log('WebSocket server connected');
    };

    ws.onclose = () => {
      setSocketConnected(false);
      console.log('WebSocket server disconnected');
    };

    ws.onmessage = async (event) => {
      // 🔊 Play voice audio if binary arraybuffer is received
      if (event.data instanceof ArrayBuffer) {
        try {
          const blob = new Blob([event.data], { type: 'audio/mpeg' });
          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          audio.play().catch(err => console.error("Audio playback error:", err));
        } catch (e) {
          console.error("Failed to parse binary audio", e);
        }
        return;
      }

      // Handle text messages
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === 'session_id') {
          setCurrentInterviewId(payload.id);
        } else if (payload.type === 'ai_response_start') {
          setTranscript(prev => prev + 'AI: ');
        } else if (payload.type === 'ai_response_chunk') {
          setTranscript(prev => prev + payload.text);
        } else if (payload.type === 'ai_response_complete') {
          setTranscript(prev => prev + '\n\n');
        } else if (payload.type === 'metric_update') {
          setConfidenceScore(payload.confidence);
          setPace(payload.pace);
        }
      } catch (e) {
        console.error("Error parsing WebSocket message:", e);
      }
    };

    return () => {
      ws.close();
    };
  }, [serverUrl]);

  // Poll for evaluation results when in 'grading' state
  useEffect(() => {
    if (interviewState !== 'grading' || !currentInterviewId) return;

    const parseFeedback = (feedbackStr: string) => {
      const clean = feedbackStr || '';
      let summary = clean;
      let strengths: string[] = ["Solid overall performance"];
      let improvements: string[] = ["Deepen knowledge of tradeoff patterns"];

      try {
        const parts = clean.split(/###\s+/);
        for (const part of parts) {
          if (part.startsWith("Summary")) {
            summary = part.replace("Summary", "").trim();
          } else if (part.startsWith("Key Strengths")) {
            strengths = part.replace("Key Strengths", "").trim().split('\n').map(s => s.replace(/^-\s*/, '').trim()).filter(Boolean);
          } else if (part.startsWith("Areas for Improvement")) {
            improvements = part.replace("Areas for Improvement", "").trim().split('\n').map(i => i.replace(/^-\s*/, '').trim()).filter(Boolean);
          }
        }
      } catch (e) {
        console.error("Failed to parse feedback sections", e);
      }

      return { summary, strengths, improvements };
    };

    const getGrade = (score: number) => {
      if (score >= 90) return 'A+';
      if (score >= 80) return 'A';
      if (score >= 70) return 'B';
      if (score >= 60) return 'C';
      return 'D';
    };

    const intervalId = setInterval(async () => {
      try {
        const response = await apiClient.get(`/interviews/${currentInterviewId}`);
        // Once status is completed and score is ready
        if (response.data && typeof response.data.score === 'number' && response.data.status === 'COMPLETED') {
          clearInterval(intervalId);
          const { summary, strengths, improvements } = parseFeedback(response.data.feedback);
          setGradingData({
            overallScore: response.data.score,
            overallGrade: getGrade(response.data.score),
            fillerWords: { like: 0, um: 0, ah: 0, so: 0, youKnow: 0 },
            qualitativeFeedback: {
              summary,
              strengths,
              improvements
            }
          });
          setInterviewState('completed');
          setFeedbackOpen(true);
        }
      } catch (err) {
        console.error("Error polling grading status", err);
      }
    }, 2000);

    return () => clearInterval(intervalId);
  }, [interviewState, currentInterviewId]);

  // Handle live toggle mute
  const handleToggleMute = () => {
    if (stream) {
      stream.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
      });
      setIsMuted(!isMuted);
    }
  };

  // Triggered when clicking "Start Interview" in setup overlay
  const handleStartInterview = () => {
    if (!stream) return;

    setTranscript('');
    setConfidenceScore(75);
    setPace(0);
    setInterviewState('recording');

    // 1. Send opening start message to start conversation and seed database session
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'user_transcript',
        text: 'Hello, I am ready to start my mock interview session.',
        role: 'Full-Stack Developer',
        userId: user?.id
      }));
    }

    // 2. Start Speech Recognition
    try {
      recognitionRef.current?.start();
    } catch (e) {
      console.error("Error starting speech recognition:", e);
    }
  };

  const handleSendAnswer = () => {
    const answerToSend = currentAnswer.trim() || "Next question, please.";

    // 1. Send user transcript to WebSocket
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'user_transcript',
        text: answerToSend
      }));
    }

    // 2. Append to main transcript display
    setTranscript(prev => prev + `Candidate: ${answerToSend}\n\n`);

    // 3. Clear the current answer buffer
    setCurrentAnswer('');
  };

  // Triggered when ending mock interview
  const handleEndInterview = () => {
    // 1. Stop Speech Recognition
    try {
      recognitionRef.current?.stop();
    } catch (e) { }

    setInterviewState('grading');

    // 2. Close WebSocket (this automatically triggers grading calculation on backend)
    if (wsRef.current) {
      wsRef.current.close();
    }
  };

  // Reset interview session to setup state
  const handleResetSession = () => {
    setFeedbackOpen(false);
    setGradingData(null);
    setTranscript('');
    setConfidenceScore(75);
    setPace(0);
    setInterviewState('setup');
    // Reconnect socket by triggering reload
    window.location.reload();
  };

  return (
    <div className="relative min-h-screen bg-zinc-50 flex flex-col text-zinc-900">
      {/* Glow mesh elements */}
      <div className="absolute inset-0 bg-radial-dash pointer-events-none" />

      {/* Header */}
      <header className="relative w-full border-b border-zinc-200 bg-white/70 backdrop-blur-md px-6 py-4 flex items-center justify-between z-20">
        <div className="flex items-center gap-3">
          <button 
            onClick={onLogout}
            className="p-2 rounded-xl text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100 border border-zinc-200 bg-white transition-colors cursor-pointer shadow-xs"
            title="Log out and exit"
          >
            <LogOut className="h-4.5 w-4.5 rotate-180" />
          </button>
          
          <div className="h-6 w-[1px] bg-zinc-200" />
          
          <div className="flex flex-col">
            <h1 className="text-sm font-bold text-zinc-950 flex items-center gap-2">
              Nexora Dashboard
            </h1>
            <span className="text-[10px] text-zinc-400 font-mono tracking-wider">MOCK INTERVIEW SESSION</span>
          </div>
        </div>

        {/* Status badges & configuration settings button */}
        <div className="flex items-center gap-3">
          
          {/* Connected badge with pulsing status dot */}
          <div className={`flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-mono border bg-white shadow-xs ${
            socketConnected
              ? 'border-emerald-200 text-emerald-700 bg-emerald-50/20'
              : 'border-zinc-200 text-zinc-500 bg-zinc-50/30'
          }`}>
            <span className="relative flex h-2 w-2">
              <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                socketConnected ? 'bg-emerald-400' : 'bg-red-400'
              }`}></span>
              <span className={`relative inline-flex rounded-full h-2 w-2 ${
                socketConnected ? 'bg-emerald-500' : 'bg-red-500'
              }`}></span>
            </span>
            <span>
              {socketConnected ? 'Connected' : 'Offline'}
            </span>
          </div>

          {/* User Profile avatar initials */}
          {user && (
            <div className="hidden sm:flex items-center gap-2 border border-zinc-200 rounded-xl px-2.5 py-1.5 bg-white text-xs text-zinc-700 shadow-xs select-none">
              <div className="h-5 w-5 rounded-lg bg-zinc-950 text-white flex items-center justify-center font-bold text-[10px] uppercase font-mono">
                {user.name.slice(0, 2)}
              </div>
              <div className="flex flex-col text-left">
                <span className="font-bold text-zinc-950 mt-[-1px] max-w-[80px] truncate leading-none">
                  {user.name}
                </span>
                <span className="text-[8px] text-zinc-400 font-mono leading-none mt-1">
                  {user.isGuest ? 'GUEST' : 'ENGINEER'}
                </span>
              </div>
            </div>
          )}

          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-xl border transition-all cursor-pointer bg-white shadow-xs ${
              showSettings 
                ? 'bg-zinc-100 border-zinc-400 text-zinc-950 font-semibold' 
                : 'border-zinc-200 text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50'
            }`}
            title="Configure connection settings"
          >
            <Settings className="h-4.5 w-4.5" />
          </button>
        </div>
      </header>

      {/* Settings Popover */}
      {showSettings && (
        <div className="relative w-full max-w-7xl mx-auto px-6 pt-4 z-20">
          <div className="glass-panel rounded-2xl border border-zinc-200 p-4.5 max-w-md ml-auto shadow-2xl flex flex-col gap-3">
            <h4 className="text-xs font-semibold text-zinc-800 uppercase tracking-widest font-mono flex items-center gap-1.5">
              <Sliders className="h-3.5 w-3.5 text-zinc-950" />
              Connection Settings
            </h4>
            <div className="flex flex-col gap-1.5">
              <label className="text-[11px] font-mono text-zinc-500">WEBSOCKET SERVER URL</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={serverUrl}
                  onChange={(e) => setServerUrl(e.target.value)}
                  className="flex-1 bg-white border border-zinc-200 rounded-xl px-3 py-2 text-xs font-mono text-zinc-800 focus:outline-none focus:border-zinc-950"
                  placeholder="http://localhost:5001"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid Dashboard */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-3 gap-6 z-10">
        
        {/* Left/Center side: The Stage (Main video) */}
        <div className="lg:col-span-2 flex flex-col justify-start gap-4">
          <div className="flex items-center justify-between px-1">
            <div>
              <h2 className="text-lg font-bold text-zinc-950 font-sans">Interview Stage</h2>
              <p className="text-xs text-zinc-500 font-light mt-0.5">Focus here and answer the technical prompt when active.</p>
            </div>
            {interviewState === 'recording' && (
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                </span>
                <span className="text-[10px] text-red-600 font-mono tracking-wider font-semibold">STREAMING</span>
              </div>
            )}
          </div>

          <VideoStage
            stream={stream}
            isMuted={isMuted}
            onToggleMute={handleToggleMute}
            onEndInterview={handleEndInterview}
            onStartInterview={handleStartInterview}
            interviewState={interviewState}
            currentAnswer={currentAnswer}
            onSendAnswer={handleSendAnswer}
          />
          
          {/* Subtle Tip Card */}
          <div className="glass-panel rounded-2xl border border-zinc-200/80 bg-white p-4.5 flex gap-3.5 items-start">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-50 border border-zinc-200 text-zinc-500">
              <HelpIcon className="h-4.5 w-4.5" />
            </div>
            <div className="flex-1">
              <h4 className="text-xs font-semibold text-zinc-800">Quick Guidelines</h4>
              <p className="text-zinc-500 text-xs font-light mt-1 leading-relaxed">
                Position your camera so your face is clearly visible. Speak naturally at an average pace. AI evaluation grades technical substance, grammar structure, and fillers.
              </p>
            </div>
          </div>
        </div>

        {/* Right side: Telemetry split view */}
        <div className="lg:col-span-1">
          <TelemetryPanel
            transcript={transcript}
            confidenceScore={confidenceScore}
            pace={pace}
            isRecording={interviewState === 'recording'}
          />
        </div>

      </main>

      {/* Slide up/overlay Feedback Modal */}
      <FeedbackModal
        isOpen={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        onReset={handleResetSession}
        grading={gradingData}
      />
    </div>
  )
}
