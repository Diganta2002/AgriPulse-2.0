from pathlib import Path
from fastapi import APIRouter, HTTPException
from backend.schemas import SoilInput, RecommendationResult
import joblib
import numpy as np
import pandas as pd

router = APIRouter(prefix="/recommend", tags=["Crop Recommendation"])

MODEL_PATH = Path(__file__).resolve().parent.parent / "models" / "crop_recommendation_model.pkl"
FEATURE_NAMES = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"]
model = None

def get_model():
    global model
    if model is None:
        try:
            model = joblib.load(MODEL_PATH)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Model could not be loaded: {str(e)}")
    return model

def warm_up_model():
    """Eagerly loads the ML model into memory and executes a dummy inference
    to prime scikit-learn Cython extensions and OpenMP thread pools during startup."""
    try:
        clf = get_model()
        dummy_df = pd.DataFrame([[50.0, 50.0, 50.0, 25.0, 70.0, 6.5, 100.0]], columns=FEATURE_NAMES)
        clf.predict_proba(dummy_df)
        print("  [AI] Crop Recommendation Model successfully loaded and warmed up.")
        return True
    except Exception as e:
        print(f"  [AI WARN] Failed to warm up Crop Recommendation Model: {e}")
        return False

@router.post("/predict", response_model=RecommendationResult)
def predict_crop(data: SoilInput):
    clf = get_model()
    
    # 7 features in the exact training order with feature names to match training dataset
    features = pd.DataFrame([[
        data.N,
        data.P,
        data.K,
        data.temperature,
        data.humidity,
        data.ph,
        data.rainfall
    ]], columns=FEATURE_NAMES)
    
    # Get top 3 predictions with probabilities
    probs = clf.predict_proba(features)[0]
    top_indices = np.argsort(probs)[::-1][:3]
    
    top_crops = [clf.classes_[i].title() for i in top_indices]
    confidences = [round(float(probs[i]) * 100, 2) for i in top_indices]
    
    return RecommendationResult(crops=top_crops, confidence=confidences)

