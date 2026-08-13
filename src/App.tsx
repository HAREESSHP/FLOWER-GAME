import { useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useWebcam } from './hooks/useWebcam';
import { useHandTracking } from './hooks/useHandTracking';
import CanvasRenderer from './components/CanvasRenderer';
import type { CanvasHandle } from './components/CanvasRenderer';
import { Video, Trash2, StopCircle, Camera } from 'lucide-react';
import './index.css';

function App() {
  const [hasStarted, setHasStarted] = useState(false);
  const [flowerCount, setFlowerCount] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  
  const { videoRef, error: webcamError, startWebcam } = useWebcam();
  const { isHandTrackingReady, detectHands } = useHandTracking(videoRef);
  const canvasRendererRef = useRef<CanvasHandle>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const handleStart = () => {
    setHasStarted(true);
    startWebcam();
  };

  const handleSaveImage = useCallback(() => {
    if (canvasRendererRef.current) {
      const url = canvasRendererRef.current.getCanvasUrl();
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ToMyQueen.png';
      a.click();
    }
  }, []);

  const handleToggleRecording = useCallback(() => {
    if (isRecording) {
      // Stop recording
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
      }
      setIsRecording(false);
    } else {
      // Start recording
      if (canvasRendererRef.current) {
        const stream = canvasRendererRef.current.getCanvasStream();
        const options = { mimeType: 'video/webm;codecs=vp9' };
        try {
          const recorder = new MediaRecorder(stream, options);
          mediaRecorderRef.current = recorder;
          chunksRef.current = [];

          recorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
              chunksRef.current.push(e.data);
            }
          };

          recorder.onstop = () => {
            const blob = new Blob(chunksRef.current, { type: 'video/webm' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'MyQueen.webm';
            a.click();
            URL.revokeObjectURL(url);
          };

          recorder.start();
          setIsRecording(true);
        } catch (e) {
          console.error('MediaRecorder error:', e);
        }
      }
    }
  }, [isRecording]);

  const handleClear = useCallback(() => {
    if (canvasRendererRef.current) {
      canvasRendererRef.current.clearCanvas();
    }
  }, []);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      {/* Welcome Screen */}
      <AnimatePresence>
        {!hasStarted && (
          <motion.div 
            className="welcome-screen"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.1, filter: 'blur(10px)' }}
            transition={{ duration: 1.5, ease: 'easeInOut' }}
          >
            <div className="welcome-content">
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.5, duration: 1 }}
              >
                <h1 className="welcome-title">🌸 To My Queen ❤️</h1>
              </motion.div>
              
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 1, duration: 1 }}
              >
                <p className="welcome-subtitle">Every flower blooms because of you.</p>
              </motion.div>
              
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 1.5, duration: 1 }}
              >
                <button className="start-btn" onClick={handleStart}>
                  Start the Magic ✨
                </button>
              </motion.div>
            </div>
            
            {/* Soft animated background elements */}
            <motion.div
              style={{
                position: 'absolute',
                top: '10%',
                left: '20%',
                fontSize: '24px',
                opacity: 0.5
              }}
              animate={{ y: [0, -20, 0], x: [0, 10, 0], rotate: [0, 10, 0] }}
              transition={{ repeat: Infinity, duration: 5, ease: 'easeInOut' }}
            >
              🌸
            </motion.div>
            <motion.div
              style={{
                position: 'absolute',
                bottom: '20%',
                right: '15%',
                fontSize: '32px',
                opacity: 0.5
              }}
              animate={{ y: [0, -30, 0], x: [0, -15, 0], rotate: [0, -15, 0] }}
              transition={{ repeat: Infinity, duration: 7, ease: 'easeInOut' }}
            >
              🌷
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Experience */}
      {hasStarted && (
        <>
          {/* Hidden video element used for tracking and rendering */}
          <video
            ref={videoRef}
            style={{ display: 'none' }}
            playsInline
            muted
          />

          {/* Error Handling */}
          {webcamError && (
            <div style={{ position: 'absolute', top: 20, left: 20, color: 'red', zIndex: 100 }}>
              Error: {webcamError}
            </div>
          )}

          {/* Canvas Overlay */}
          <CanvasRenderer 
            ref={canvasRendererRef}
            videoRef={videoRef}
            detectHands={detectHands}
            isHandTrackingReady={isHandTrackingReady}
            onFlowerCountChange={setFlowerCount}
          />

          {/* UI Layer */}
          <div className="ui-layer">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="title">❤️ To My Queen</div>
              <div className="counter">🌸 {flowerCount}</div>
            </div>

            <div className="controls-bottom">
              <div 
                className="icon-btn clickable" 
                style={{ width: 'auto', padding: '0 20px', gap: '8px' }}
                onClick={handleSaveImage}
                title="Capture Photo"
              >
                <Camera size={24} />
                <span style={{ fontWeight: 600 }}>Capture</span>
              </div>
              
              <div 
                className={`icon-btn record-btn clickable ${isRecording ? 'recording' : ''}`} 
                onClick={handleToggleRecording}
                title={isRecording ? "Stop Recording" : "Record Video"}
              >
                {isRecording ? <StopCircle size={28} color="white" /> : <Video size={24} color="white" />}
              </div>
              
              <div 
                className="icon-btn clickable" 
                onClick={handleClear}
                title="Clear Garden"
              >
                <Trash2 size={24} />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default App;
