import { useState, useEffect, useRef } from 'react';
import { HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

export function useHandTracking(videoRef: React.RefObject<HTMLVideoElement | null>) {
  const [isHandTrackingReady, setIsHandTrackingReady] = useState(false);
  const handLandmarkerRef = useRef<HandLandmarker | null>(null);
  const lastVideoTimeRef = useRef(-1);

  useEffect(() => {
    async function initializeHandTracking() {
      try {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );
        const handLandmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
            delegate: "GPU"
          },
          runningMode: "VIDEO",
          numHands: 1, // Only tracking one hand as per requirements
        });
        handLandmarkerRef.current = handLandmarker;
        setIsHandTrackingReady(true);
      } catch (err) {
        console.error("Error initializing MediaPipe:", err);
      }
    }
    initializeHandTracking();
  }, []);

  const detectHands = () => {
    if (!handLandmarkerRef.current || !videoRef.current) return null;

    let startTimeMs = performance.now();
    if (videoRef.current.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = videoRef.current.currentTime;
      const results = handLandmarkerRef.current.detectForVideo(videoRef.current, startTimeMs);
      return results;
    }
    return null;
  };

  return { isHandTrackingReady, detectHands };
}
