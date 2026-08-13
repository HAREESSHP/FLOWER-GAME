import type { NormalizedLandmark } from '@mediapipe/tasks-vision';

export const GestureType = {
  Planting: 'Planting',
  Scattering: 'Scattering',
  Paused: 'Paused',
  None: 'None'
} as const;

export type GestureType = typeof GestureType[keyof typeof GestureType];

// Helper to calculate distance between two points
const getDistance = (p1: NormalizedLandmark, p2: NormalizedLandmark) => {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
};

export const detectGesture = (landmarks: NormalizedLandmark[]): GestureType => {
  if (!landmarks || landmarks.length === 0) return GestureType.None;

  const wrist = landmarks[0];
  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const indexBase = landmarks[5];
  const middleBase = landmarks[9];
  const ringBase = landmarks[13];
  const pinkyBase = landmarks[17];

  // Check if a finger is extended by comparing the distance from wrist to tip vs wrist to base
  const isIndexExtended = getDistance(wrist, indexTip) > getDistance(wrist, indexBase);
  const isMiddleExtended = getDistance(wrist, middleTip) > getDistance(wrist, middleBase);
  const isRingExtended = getDistance(wrist, ringTip) > getDistance(wrist, ringBase);
  const isPinkyExtended = getDistance(wrist, pinkyTip) > getDistance(wrist, pinkyBase);

  const extendedCount = [isIndexExtended, isMiddleExtended, isRingExtended, isPinkyExtended].filter(Boolean).length;

  if (extendedCount >= 3) {
    return GestureType.Scattering; // Open palm
  } else if (extendedCount === 1 && isIndexExtended) {
    return GestureType.Planting; // Pointing with index finger
  } else if (extendedCount === 0) {
    return GestureType.Paused; // Closed fist
  }

  return GestureType.None;
};
