
import os
import json
import re

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from google import genai
from google.genai import types

# -----------------------------
# FORGE AI BACKEND CONFIGURATION
# -----------------------------

MODEL = "gemini-3.7-flash"

app = FastAPI(
    title="FORGE AI Backend",
    version="1.0.0"
)

# Temporary development setting.
# Restrict this to your website domain before production.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"]
)

# API key comes from the hosting environment.
# NEVER put the actual key in this file.
def get_gemini_client():
    api_key = os.environ.get("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is not configured on the server."
        )

    return genai.Client(api_key=api_key)


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=5, max_length=12000)


SYSTEM_INSTRUCTIONS = """
You are FORGE AI, a professional website generation engine.

Create premium, production-quality, responsive websites.

Return ONLY valid JSON in this exact structure:

{
  "project_name": "project-name",
  "files": [
    {
      "path": "index.html",
      "content": "complete HTML code"
    },
    {
      "path": "style.css",
      "content": "complete CSS code"
    },
    {
      "path": "app.js",
      "content": "complete JavaScript code"
    }
  ]
}

RULES:

1. Generate separate files. Never put CSS or JavaScript
   inside the HTML file.
2. index.html must link to style.css and app.js.
3. Include complete working code in every file.
4. Use semantic HTML5.
5. Create responsive desktop, tablet and mobile layouts.
6. Use premium typography, spacing, colors and animations.
7. Include realistic content relevant to the user's prompt.
8. Add functional navigation and interactive elements.
9. Use accessible design practices.
10. Do not leave TODOs, placeholders or unfinished sections.
11. Add more files when the project genuinely needs them.
12. Use relative file paths.
13. Return valid JSON only, without Markdown fences.
"""


@app.get("/")
def home():
    return {
        "name": "FORGE AI",
        "status": "online",
        "model": MODEL
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/generate")
def generate_website(request: GenerateRequest):

    try:
        client = get_gemini_client()

        response = client.models.generate_content(
            model=MODEL,
            contents=(
                SYSTEM_INSTRUCTIONS
                + "\n\nUSER WEBSITE REQUEST:\n"
                + request.prompt
            ),
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.7,
                max_output_tokens=30000
            )
        )

        if not response.text:
            raise ValueError("Gemini returned an empty response.")

        result = json.loads(response.text)

        project_name = result.get(
            "project_name",
            "forge-project"
        )

        files = result.get("files", [])

        if not isinstance(files, list) or not files:
            raise ValueError("No project files were generated.")

        validated_files = []

        for file in files:
            path = file.get("path", "")
            content = file.get("content", "")

            if (
                not isinstance(path, str)
                or not isinstance(content, str)
                or not path
                or path.startswith("/")
                or "\\" in path
                or ".." in path.split("/")
            ):
                continue

            validated_files.append({
                "path": path,
                "content": content
            })

        if not any(f["path"] == "index.html" for f in validated_files):
            raise ValueError("Generated project has no index.html.")

        return {
            "success": True,
            "project_name": project_name,
            "model": MODEL,
            "files": validated_files
        }

    except HTTPException:
        raise

    except json.JSONDecodeError:
        raise HTTPException(
            status_code=502,
            detail="Gemini returned invalid JSON. Please try again."
        )

    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Website generation failed: {str(error)}"
        )
