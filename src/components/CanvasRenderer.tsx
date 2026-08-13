import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { GestureType, detectGesture } from '../utils/gestureLogic';

interface CanvasRendererProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  detectHands: () => any;
  isHandTrackingReady: boolean;
  onFlowerCountChange: (count: number) => void;
}

const FLOWERS = ['🌹', '🌷', '🌼', '🌻', '🌸', '🌺'];

interface Flower {
  id: number;
  x: number;
  y: number;
  emoji: string;
  size: number;
  rotation: number;
  bloomScale: number; // 0 to 1
  opacity: number;
}

interface Petal {
  id: number;
  x: number;
  y: number;
  emoji: string;
  vx: number;
  vy: number;
  rotation: number;
  vRot: number;
  life: number;
  maxLife: number;
  size: number;
}

interface Sparkle {
  id: number;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export interface CanvasHandle {
  clearCanvas: () => void;
  getCanvasUrl: () => string;
  getCanvasStream: () => MediaStream;
}

const CanvasRenderer = forwardRef<CanvasHandle, CanvasRendererProps>(({ videoRef, detectHands, isHandTrackingReady, onFlowerCountChange }, ref) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const flowersRef = useRef<Flower[]>([]);
  const petalsRef = useRef<Petal[]>([]);
  const sparklesRef = useRef<Sparkle[]>([]);
  const nextId = useRef(0);
  const lastPlantPos = useRef<{x: number, y: number} | null>(null);
  const lastLandmarksRef = useRef<any>(null);

  useImperativeHandle(ref, () => ({
    clearCanvas: () => {
      flowersRef.current.forEach(f => {
        // Explode all flowers into petals
        for (let i = 0; i < 25; i++) {
          petalsRef.current.push({
            id: nextId.current++,
            x: f.x,
            y: f.y,
            emoji: f.emoji,
            vx: (Math.random() - 0.5) * 20,
            vy: (Math.random() - 0.5) * 20,
            rotation: Math.random() * Math.PI * 2,
            vRot: (Math.random() - 0.5) * 0.2,
            life: 0,
            maxLife: 60 + Math.random() * 40,
            size: f.size * (0.3 + Math.random() * 0.3)
          });
        }
      });
      flowersRef.current = [];
      onFlowerCountChange(0);
    },
    getCanvasUrl: () => {
      if (!canvasRef.current) return '';
      return canvasRef.current.toDataURL('image/png');
    },
    getCanvasStream: () => {
      if (!canvasRef.current) return new MediaStream();
      return (canvasRef.current as any).captureStream(60);
    }
  }));

  useEffect(() => {
    if (!isHandTrackingReady || !canvasRef.current || !videoRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const spawnSparkles = (x: number, y: number) => {
      for (let i = 0; i < 5; i++) {
        sparklesRef.current.push({
          id: nextId.current++,
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 20,
          life: 0,
          maxLife: 30 + Math.random() * 20
        });
      }
    };

    const scatterFlowers = (x: number, y: number) => {
      const scatterRadius = 300; // Increased radius to make erasing easier
      const remainingFlowers: Flower[] = [];
      
      flowersRef.current.forEach(f => {
        const dist = Math.sqrt(Math.pow(f.x - x, 2) + Math.pow(f.y - y, 2));
        if (dist < scatterRadius) {
          // Explode into petals
          for (let i = 0; i < 25; i++) {
            petalsRef.current.push({
              id: nextId.current++,
              x: f.x,
              y: f.y,
              emoji: f.emoji,
              vx: (Math.random() - 0.5) * 15,
              vy: (Math.random() - 0.5) * 15,
              rotation: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 0.2,
              life: 0,
              maxLife: 60 + Math.random() * 30, // ~1 to 1.5 seconds at 60fps
              size: f.size * (0.3 + Math.random() * 0.3)
            });
          }
        } else {
          remainingFlowers.push(f);
        }
      });
      
      flowersRef.current = remainingFlowers;
      onFlowerCountChange(flowersRef.current.length);
    };

    const render = () => {
      if (!videoRef.current || videoRef.current.readyState < 2) {
        animationFrameId = requestAnimationFrame(render);
        return;
      }
      
      // Resize canvas to match video
      const videoWidth = videoRef.current.videoWidth;
      const videoHeight = videoRef.current.videoHeight;
      if (canvas.width !== videoWidth || canvas.height !== videoHeight) {
        canvas.width = videoWidth;
        canvas.height = videoHeight;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // Draw Video Background
      ctx.save();
      // Mirror the video since the webcam is usually mirrored
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      ctx.restore();

      // Detect Hands
      const results = detectHands();
      if (results && results.landmarks) {
        lastLandmarksRef.current = results.landmarks;
      }
      
      const landmarksToUse = lastLandmarksRef.current;
      
      if (landmarksToUse && landmarksToUse.length > 0) {
        const landmarks = landmarksToUse[0];
        const gesture = detectGesture(landmarks);
        
        // Map normalized coordinates to canvas coordinates
        // Since we mirrored the video, we must mirror the X coordinate of the landmark
        const indexTip = landmarks[8];
        const palmCenter = landmarks[9];
        const px = (1 - indexTip.x) * canvas.width;
        const py = indexTip.y * canvas.height;
        const palmX = (1 - palmCenter.x) * canvas.width;
        const palmY = palmCenter.y * canvas.height;
        
        // Draw hand points (skeleton/landmarks) to show tracking
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.lineWidth = 2;
        
        // Draw connections (simple lines between adjacent landmarks for fingers)
        const drawLine = (i: number, j: number) => {
          ctx.beginPath();
          ctx.moveTo((1 - landmarks[i].x) * canvas.width, landmarks[i].y * canvas.height);
          ctx.lineTo((1 - landmarks[j].x) * canvas.width, landmarks[j].y * canvas.height);
          ctx.stroke();
        };
        
        // Thumb
        drawLine(0, 1); drawLine(1, 2); drawLine(2, 3); drawLine(3, 4);
        // Index
        drawLine(0, 5); drawLine(5, 6); drawLine(6, 7); drawLine(7, 8);
        // Middle
        drawLine(9, 10); drawLine(10, 11); drawLine(11, 12);
        // Ring
        drawLine(13, 14); drawLine(14, 15); drawLine(15, 16);
        // Pinky
        drawLine(17, 18); drawLine(18, 19); drawLine(19, 20);
        // Palm base connections
        drawLine(5, 9); drawLine(9, 13); drawLine(13, 17); drawLine(0, 17);

        // Draw points
        landmarks.forEach((lm: {x: number, y: number, z?: number}) => {
          ctx.beginPath();
          ctx.arc((1 - lm.x) * canvas.width, lm.y * canvas.height, 3, 0, Math.PI * 2);
          ctx.fill();
        });
        
        // Highlight active point (Index tip for planting, Palm for erasing)
        ctx.fillStyle = gesture === GestureType.Scattering ? 'rgba(255, 59, 48, 0.8)' : 'rgba(255, 255, 255, 0.8)';
        ctx.beginPath();
        if (gesture === GestureType.Scattering) {
          ctx.arc(palmX, palmY, 15, 0, Math.PI * 2);
        } else {
          ctx.arc(px, py, 8, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
        
        if (gesture === GestureType.Planting) {
          if (!lastPlantPos.current || Math.sqrt(Math.pow(lastPlantPos.current.x - px, 2) + Math.pow(lastPlantPos.current.y - py, 2)) > 20) {
            flowersRef.current.push({
              id: nextId.current++,
              x: px,
              y: py,
              emoji: FLOWERS[Math.floor(Math.random() * FLOWERS.length)],
              size: 40 + Math.random() * 30,
              rotation: (Math.random() - 0.5) * 0.5,
              bloomScale: 0,
              opacity: 1
            });
            spawnSparkles(px, py);
            lastPlantPos.current = { x: px, y: py };
            onFlowerCountChange(flowersRef.current.length);
          }
        } else if (gesture === GestureType.Scattering) {
          scatterFlowers(palmX, palmY);
          lastPlantPos.current = null; // Reset
        } else {
          lastPlantPos.current = null;
        }
      } else {
        lastPlantPos.current = null;
      }

      // Draw Flowers
      flowersRef.current.forEach(f => {
        if (f.bloomScale < 1) {
          f.bloomScale += 0.05; // Bloom speed
          if (f.bloomScale > 1) f.bloomScale = 1;
        }
        
        // Slight wind effect
        f.rotation += (Math.random() - 0.5) * 0.01;

        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rotation);
        ctx.scale(f.bloomScale, f.bloomScale);
        ctx.globalAlpha = f.opacity;
        ctx.font = `${f.size}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.emoji, 0, 0);
        ctx.restore();
      });

      // Draw Petals
      for (let i = petalsRef.current.length - 1; i >= 0; i--) {
        const p = petalsRef.current[i];
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vRot;
        p.life++;
        
        const progress = p.life / p.maxLife;
        const opacity = Math.max(0, 1 - progress);

        if (p.life >= p.maxLife) {
          petalsRef.current.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = opacity;
        ctx.font = `${p.size}px Arial`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.emoji, 0, 0);
        ctx.restore();
      }

      // Draw Sparkles
      for (let i = sparklesRef.current.length - 1; i >= 0; i--) {
        const s = sparklesRef.current[i];
        s.y -= 1; // Float up
        s.life++;
        
        const progress = s.life / s.maxLife;
        const opacity = Math.max(0, 1 - progress);
        
        if (s.life >= s.maxLife) {
          sparklesRef.current.splice(i, 1);
          continue;
        }
        
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.globalAlpha = opacity;
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(0, 0, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 5;
        ctx.restore();
      }

      // Request next frame
      animationFrameId = requestAnimationFrame(render);
    };
    
    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [isHandTrackingReady, videoRef, detectHands, onFlowerCountChange]);

  return (
    <canvas 
      ref={canvasRef} 
      style={{ 
        position: 'absolute', 
        top: 0, 
        left: 0, 
        width: '100%', 
        height: '100%', 
        objectFit: 'cover' 
      }} 
    />
  );
});

export default CanvasRenderer;
