const FACE_API_SCRIPT_URL = 'https://cdn.jsdelivr.net/npm/face-api.js/dist/face-api.min.js';

class FaceApiService {
  constructor() {
    this.modelsLoaded = false;
    this.loadingPromise = null;
    this.scriptLoadingPromise = null;
  }

  loadFaceApiScript() {
    if (window.faceapi) {
      return Promise.resolve();
    }

    if (this.scriptLoadingPromise) {
      return this.scriptLoadingPromise;
    }

    this.scriptLoadingPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = FACE_API_SCRIPT_URL;
      script.async = true;
      script.onload = () => {
        if (window.faceapi) {
          resolve();
        } else {
          reject(new Error('face-api.js loaded but window.faceapi is not available'));
        }
      };
      script.onerror = () => reject(new Error('Failed to load face-api.js script'));
      document.body.appendChild(script);
    });

    return this.scriptLoadingPromise;
  }

  // Load required face-api.js models
  async loadModels() {
    if (this.modelsLoaded) {
      return true;
    }

    if (this.loadingPromise) {
      return this.loadingPromise;
    }

    this.loadingPromise = (async () => {
      try {
        await this.loadFaceApiScript();

        const faceapi = window.faceapi;
        const MODEL_URL = '/models'; // Path to face-api.js models
        
        console.log('Loading face-api.js models from local:', MODEL_URL);
        
        if (!faceapi) {
          throw new Error('face-api.js library not loaded');
        }
        
        // Load models one by one for better error handling
        console.log('Loading tiny face detector model...');
        try {
          await faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
        } catch (error) {
          console.error('Failed to load tiny face detector:', error);
          throw new Error('Failed to load tiny face detector model. Ensure models are in /models directory.');
        }
        
        console.log('Loading face landmark model...');
        try {
          await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
        } catch (error) {
          console.error('Failed to load face landmark model:', error);
          throw new Error('Failed to load face landmark model. Ensure models are in /models directory.');
        }
        
        console.log('Loading face recognition model...');
        try {
          await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
        } catch (error) {
          console.error('Failed to load face recognition model:', error);
          throw new Error('Failed to load face recognition model. Ensure models are in /models directory.');
        }

        this.modelsLoaded = true;
        console.log('Face-api.js models loaded successfully from local directory');
        return true;
      } catch (error) {
        console.error('Failed to load face-api.js models:', error);
        this.loadingPromise = null;
        throw new Error(`Failed to load face recognition models: ${error.message}. Please ensure the models directory exists in client/public/models/`);
      }
    })();

    return this.loadingPromise;
  }

  // Detect face from image/video element and extract descriptor
  async detectFaceAndExtractDescriptor(mediaElement) {
    try {
      await this.loadModels();

      const faceapi = window.faceapi;
      if (!faceapi) {
        throw new Error('face-api.js library not loaded');
      }

      const detection = await faceapi
        .detectSingleFace(mediaElement, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptor();

      if (!detection) {
        throw new Error('No face detected in the provided media');
      }

      return {
        descriptor: Array.from(detection.descriptor),
        detection: detection,
        confidence: detection.detection.score,
      };
    } catch (error) {
      console.error('Face detection failed:', error);
      throw error;
    }
  }

  // Compare two face descriptors
  compareDescriptors(descriptor1, descriptor2, threshold = 0.6) {
    const faceapi = window.faceapi;
    if (!faceapi) {
      throw new Error('face-api.js library not loaded');
    }

    const distance = faceapi.euclideanDistance(
      new Float32Array(descriptor1),
      new Float32Array(descriptor2)
    );
    
    return {
      match: distance < threshold,
      distance: distance,
      threshold: threshold,
    };
  }

  // Convert image to descriptor (for face setup)
  async imageToDescriptor(imageElement) {
    const result = await this.detectFaceAndExtractDescriptor(imageElement);
    return result.descriptor;
  }

  // Verify face against stored descriptor
  async verifyFace(imageElement, storedDescriptor, threshold = 0.6) {
    try {
      const currentDescriptor = await this.imageToDescriptor(imageElement);
      const comparison = this.compareDescriptors(currentDescriptor, storedDescriptor, threshold);
      
      return {
        verified: comparison.match,
        confidence: 1 - comparison.distance,
        distance: comparison.distance,
      };
    } catch (error) {
      console.error('Face verification failed:', error);
      throw error;
    }
  }

  // Detect multiple faces in an image
  async detectAllFaces(mediaElement) {
    try {
      await this.loadModels();

      const faceapi = window.faceapi;
      if (!faceapi) {
        throw new Error('face-api.js library not loaded');
      }

      const detections = await faceapi
        .detectAllFaces(mediaElement, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks()
        .withFaceDescriptors();

      return detections.map(detection => ({
        descriptor: Array.from(detection.descriptor),
        confidence: detection.detection.score,
        box: detection.detection.box,
      }));
    } catch (error) {
      console.error('Multiple face detection failed:', error);
      throw error;
    }
  }

  // Check if models are loaded
  isModelsLoaded() {
    return this.modelsLoaded;
  }
}

// Export singleton instance
export const faceApiService = new FaceApiService();
export default faceApiService;
