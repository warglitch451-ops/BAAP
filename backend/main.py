
import os
from fastapi import FastAPI
from google import genai

# PASTE YOUR GEMINI API KEY HERE
GEMINI_API_KEY = AQ.Ab8RN6J6-H_Y_xTsktBkdznEW1vBlOv2cxabMTxMwkUgxp55sQ

MODEL = "gemini-3-flash-preview"

app = FastAPI(title="FORGE AI")

client = genai.Client(api_key=GEMINI_API_KEY)

@app.get("/")
def home():
    return {"status": "FORGE AI is running"}

@app.get("/health")
def health():
    return {"status": "healthy"}

@app.post("/generate")
def generate(data: dict):
    prompt = data.get("prompt", "")

    if not prompt:
        return {"error": "Prompt is required"}

    response = client.models.generate_content(
        model=MODEL,
        contents=prompt
    )

    return {
        "success": True,
        "model": MODEL,
        "response": response.text
    }
