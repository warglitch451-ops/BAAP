
"use strict";

/* ==========================================
   FORGE AI — FRONTEND ENGINE
   ========================================== */

/*
  IMPORTANT:
  Replace this URL when your backend is hosted.

  Local example:
  http://localhost:8000

  Colab public tunnel example:
  https://your-public-backend-url

  Never put your Gemini or other provider API key here.
*/

const FORGE_CONFIG = {
  BACKEND_URL: "YOUR_BACKEND_URL_HERE",
  HEALTH_ENDPOINT: "/health",
  GENERATE_ENDPOINT: "/generate-website",
  REQUEST_TIMEOUT: 300000,
  MAX_PROMPT_LENGTH: 12000
};

/* ==========================================
   APPLICATION STATE
   ========================================== */

const state = {
  files: [],
  activeFile: null,
  projectName: "FORGE Project",
  projectDescription: "",
  isGenerating: false,
  backendConnected: false,
  previewDevice: "desktop"
};

/* ==========================================
   DOM HELPERS
   ========================================== */

const $ = (selector) => document.querySelector(selector);

const elements = {
  prompt: $("#websitePrompt"),
  characterCount: $("#characterCount"),
  generateBtn: $("#generateBtn"),
  generateBtnText: $("#generateBtnText"),

  engineDot: $("#engineDot"),
  engineStatus: $("#engineStatus"),
  checkBackendBtn: $("#checkBackendBtn"),

  progressSection: $("#progressSection"),
  progressTitle: $("#progressTitle"),
  progressPercent: $("#progressPercent"),
  progressFill: $("#progressFill"),
  progressMessage: $("#progressMessage"),

  outputSection: $("#outputSection"),
  projectTitle: $("#projectTitle"),
  projectDescription: $("#projectDescription"),

  fileList: $("#fileList"),
  fileCount: $("#fileCount"),
  activeFileName: $("#activeFileName"),
  codeContent: $("#codeContent"),

  websitePreview: $("#websitePreview"),

  errorMessage: $("#errorMessage"),
  errorText: $("#errorText")
};

/* ==========================================
   GENERAL HELPERS
   ========================================== */

function showElement(element) {
  if (element) element.classList.remove("hidden");
}

function hideElement(element) {
  if (element) element.classList.add("hidden");
}

function setBackendStatus(connected, message) {
  state.backendConnected = connected;

  if (elements.engineDot) {
    elements.engineDot.classList.toggle("connected", connected);
  }

  if (elements.engineStatus) {
    elements.engineStatus.textContent =
      message || (connected ? "Backend connected" : "Backend disconnected");
  }
}

function showError(message) {
  if (!elements.errorMessage || !elements.errorText) return;

  elements.errorText.textContent = String(message);
  showElement(elements.errorMessage);

  elements.errorMessage.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

function clearError() {
  hideElement(elements.errorMessage);
}

function setGenerating(isGenerating) {
  state.isGenerating = isGenerating;

  if (!elements.generateBtn) return;

  elements.generateBtn.disabled = isGenerating;

  if (elements.generateBtnText) {
    elements.generateBtnText.textContent = isGenerating
      ? "Forging your website..."
      : "Forge my website";
  }
}

function getBackendUrl() {
  const url = FORGE_CONFIG.BACKEND_URL.trim();

  if (!url || url === "YOUR_BACKEND_URL_HERE") {
    throw new Error(
      "Backend URL is not configured. We need to connect your Colab backend first."
    );
  }

  return url.replace(/\/+$/, "");
}

function updateProgress(percent, message, activeStep) {
  const safePercent = Math.max(0, Math.min(100, percent));

  showElement(elements.progressSection);

  if (elements.progressPercent) {
    elements.progressPercent.textContent = safePercent + "%";
  }

  if (elements.progressFill) {
    elements.progressFill.style.width = safePercent + "%";
  }

  if (elements.progressMessage) {
    elements.progressMessage.textContent = message;
  }

  const stepOrder = [
    "planning",
    "design",
    "development",
    "testing"
  ];

  document.querySelectorAll(".progress-step").forEach((step) => {
    const index = stepOrder.indexOf(step.dataset.step);
    const activeIndex = stepOrder.indexOf(activeStep);

    step.classList.remove("active", "done");

    if (index < activeIndex) {
      step.classList.add("done");
    } else if (index === activeIndex) {
      step.classList.add("active");
    }
  });
}

/* ==========================================
   CHARACTER COUNTER
   ========================================== */

if (elements.prompt && elements.characterCount) {
  elements.prompt.addEventListener("input", () => {
    const length = elements.prompt.value.length;

    elements.characterCount.textContent =
      `${length} / ${FORGE_CONFIG.MAX_PROMPT_LENGTH}`;

    if (length > FORGE_CONFIG.MAX_PROMPT_LENGTH) {
      elements.prompt.value = elements.prompt.value.slice(
        0,
        FORGE_CONFIG.MAX_PROMPT_LENGTH
      );
    }
  });
}

/* ==========================================
   BACKEND HEALTH CHECK
   ========================================== */

async function checkBackend() {
  if (elements.checkBackendBtn) {
    elements.checkBackendBtn.disabled = true;
    elements.checkBackendBtn.textContent = "Checking...";
  }

  try {
    const baseUrl = getBackendUrl();

    const response = await fetch(
      baseUrl + FORGE_CONFIG.HEALTH_ENDPOINT,
      {
        method: "GET",
        headers: {
          "Accept": "application/json"
        },
        cache: "no-store"
      }
    );

    if (!response.ok) {
      throw new Error(`Backend returned HTTP ${response.status}`);
    }

    const result = await response.json();

    setBackendStatus(
      true,
      result.status === "ok" || result.status === "healthy"
        ? "Backend online"
        : "Backend connected"
    );

    return true;

  } catch (error) {
    setBackendStatus(false, "Backend disconnected");
    showError(error.message);
    return false;

  } finally {
    if (elements.checkBackendBtn) {
      elements.checkBackendBtn.disabled = false;
      elements.checkBackendBtn.textContent = "Check connection →";
    }
  }
}

/* ==========================================
   PROMPT VALIDATION
   ========================================== */

function validatePrompt() {
  const prompt = elements.prompt?.value.trim() || "";

  if (!prompt) {
    showError("Please describe the website you want FORGE AI to create.");
    elements.prompt?.focus();
    return null;
  }

  if (prompt.length < 20) {
    showError(
      "Please provide a little more detail so FORGE can understand your vision."
    );
    elements.prompt?.focus();
    return null;
  }

  if (prompt.length > FORGE_CONFIG.MAX_PROMPT_LENGTH) {
    showError("Your prompt is too long.");
    return null;
  }

  return prompt;
}

/* ==========================================
   GENERATE WEBSITE
   ========================================== */

async function generateWebsite() {
  if (state.isGenerating) return;

  clearError();

  const prompt = validatePrompt();
  if (!prompt) return;

  let baseUrl;

  try {
    baseUrl = getBackendUrl();
  } catch (error) {
    showError(error.message);
    return;
  }

  const projectType = $("#websiteType")?.value || "business";
  const quality = $("#qualityLevel")?.value || "premium";
  const pageCount = $("#pageCount")?.value || "auto";

  const payload = {
    prompt: prompt,
    project_type: projectType,
    quality: quality,
    page_count: pageCount,
    output_format: "multi_file",
    responsive: true,
    include_accessibility: true,
    include_metadata: true
  };

  setGenerating(true);
  hideElement(elements.outputSection);

  updateProgress(
    5,
    "Sending your creative brief to FORGE...",
    "planning"
  );

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, FORGE_CONFIG.REQUEST_TIMEOUT);

  try {
    const response = await fetch(
      baseUrl + FORGE_CONFIG.GENERATE_ENDPOINT,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      }
    );

    updateProgress(
      20,
      "FORGE is processing your website requirements...",
      "planning"
    );

    if (!response.ok) {
      let errorMessage = `Server error: HTTP ${response.status}`;

      try {
        const errorData = await response.json();

        errorMessage =
          errorData.detail ||
          errorData.error ||
          errorData.message ||
          errorMessage;
      } catch (_) {}

      throw new Error(errorMessage);
    }

    const result = await response.json();

    updateProgress(
      65,
      "Receiving your generated project files...",
      "development"
    );

    const normalized = normalizeProjectResponse(result);

    if (!normalized.files.length) {
      throw new Error(
        "The backend returned no project files. Please check the generation engine."
      );
    }

    updateProgress(
      85,
      "Preparing the preview and project explorer...",
      "testing"
    );

    state.files = normalized.files;
    state.projectName = normalized.name;
    state.projectDescription = normalized.description;
    state.activeFile = findMainFile(normalized.files);

    renderProject();

    updateProgress(
      100,
      "Your project has been received successfully.",
      "testing"
    );

    elements.progressTitle.textContent = "Project received";

    showElement(elements.outputSection);

    elements.outputSection.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });

  } catch (error) {
    if (error.name === "AbortError") {
      showError(
        "Generation timed out. The backend may still be working. Please check its status before retrying."
      );
    } else {
      showError(error.message || "Website generation failed.");
    }

  } finally {
    clearTimeout(timeout);
    setGenerating(false);
  }
}

/* ==========================================
   NORMALIZE BACKEND RESPONSE
   ========================================== */

/*
  Expected response example:

  {
    "project_name": "Luxury Studio",
    "description": "Premium architecture website",
    "files": [
      {
        "path": "index.html",
        "content": "<!DOCTYPE html>..."
      },
      {
        "path": "css/style.css",
        "content": "body { ... }"
      },
      {
        "path": "js/app.js",
        "content": "..."
      }
    ]
  }

  The backend will be designed to return this format.
*/

function normalizeProjectResponse(result) {
  if (!result || typeof result !== "object") {
    throw new Error("Invalid response received from the backend.");
  }

  let rawFiles = result.files || result.project_files || [];

  if (!Array.isArray(rawFiles) && typeof rawFiles === "object") {
    rawFiles = Object.entries(rawFiles).map(([path, content]) => ({
      path,
      content
    }));
  }

  if (!Array.isArray(rawFiles)) {
    throw new Error("The backend returned an invalid files structure.");
  }

  const files = rawFiles
    .map((file) => {
      if (!file || typeof file !== "object") return null;

      const path = String(
        file.path || file.filename || file.name || ""
      ).replace(/\\/g, "/");

      const content =
        typeof file.content === "string"
          ? file.content
          : typeof file.code === "string"
            ? file.code
            : "";

      if (!path || path.startsWith("/") || path.includes("..")) {
        return null;
      }

      return {
        path,
        content
      };
    })
    .filter(Boolean);

  return {
    name: String(
      result.project_name ||
      result.name ||
      "FORGE Website Project"
    ),
    description: String(
      result.description ||
      "Generated with FORGE AI."
    ),
    files
  };
}

/* ==========================================
   MAIN FILE DETECTION
   ========================================== */

function findMainFile(files) {
  const preferred = [
    "index.html",
    "src/index.html",
    "public/index.html"
  ];

  for (const path of preferred) {
    const match = files.find(
      (file) => file.path.toLowerCase() === path
    );

    if (match) return match.path;
  }

  const htmlFile = files.find(
    (file) => file.path.toLowerCase().endsWith(".html")
  );

  return htmlFile ? htmlFile.path : files[0]?.path || null;
}

/* ==========================================
   FILE EXPLORER
   ========================================== */

function renderProject() {
  if (!elements.fileList) return;

  elements.projectTitle.textContent = state.projectName;
  elements.projectDescription.textContent =
    state.projectDescription;

  elements.fileCount.textContent =
    `${state.files.length} files`;

  elements.fileList.replaceChildren();

  state.files.forEach((file) => {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "file-button";

    if (file.path === state.activeFile) {
      button.classList.add("active");
    }

    const icon = document.createElement("span");
    icon.className = "file-icon";
    icon.textContent = getFileIcon(file.path);

    const label = document.createElement("span");
    label.textContent = file.path;

    button.append(icon, label);

    button.addEventListener("click", () => {
      selectFile(file.path);
    });

    elements.fileList.appendChild(button);
  });

  if (state.activeFile) {
    selectFile(state.activeFile);
  }

  updateWebsitePreview();
}

function getFileIcon(path) {
  const lower = path.toLowerCase();

  if (lower.endsWith(".html")) return "◇";
  if (lower.endsWith(".css")) return "#";
  if (lower.endsWith(".js")) return "JS";
  if (lower.endsWith(".json")) return "{}";
  if (lower.endsWith(".svg")) return "◉";
  if (lower.endsWith(".md")) return "M";
  if (lower.endsWith(".py")) return "PY";

  return "·";
}

/* ==========================================
   SELECT FILE
   ========================================== */

function selectFile(path) {
  const file = state.files.find((item) => item.path === path);

  if (!file) return;

  state.activeFile = path;

  if (elements.activeFileName) {
    elements.activeFileName.textContent = path;
  }

  if (elements.codeContent) {
    elements.codeContent.textContent = file.content;
  }

  document.querySelectorAll(".file-button").forEach((button) => {
    const selected = button.textContent.trim() === path;
    button.classList.toggle("active", selected);
  });
}

/* ==========================================
   COPY FILE
   ========================================== */

async function copyActiveFile() {
  const file = state.files.find(
    (item) => item.path === state.activeFile
  );

  if (!file) {
    showError("Please select a file first.");
    return;
  }

  try {
    await navigator.clipboard.writeText(file.content);
    alert("File code copied successfully.");
  } catch (_) {
    showError("Could not access clipboard. Please copy the code manually.");
  }
}

/* ==========================================
   DOWNLOAD INDIVIDUAL FILE
   ========================================== */

function downloadFile(file) {
  if (!file) {
    showError("Please select a file first.");
    return;
  }

  const blob = new Blob(
    [file.content],
    { type: "text/plain;charset=utf-8" }
  );

  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = file.path.split("/").pop();

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadActiveFile() {
  const file = state.files.find(
    (item) => item.path === state.activeFile
  );

  downloadFile(file);
}

/* ==========================================
   ZIP EXPORT
   ========================================== */

async function downloadProjectZip() {
  if (!state.files.length) {
    showError("There is no project to download.");
    return;
  }

  const button = $("#downloadZipBtn");
  const originalText = button.textContent;

  button.disabled = true;
  button.textContent = "Preparing ZIP...";

  try {
    if (!window.JSZip) {
      await loadJSZip();
    }

    const zip = new JSZip();

    state.files.forEach((file) => {
      zip.file(file.path, file.content);
    });

    zip.file(
      "README.txt",
      [
        state.projectName,
        "",
        state.projectDescription,
        "",
        "Generated with FORGE AI."
      ].join("\n")
    );

    const blob = await zip.generateAsync({
      type: "blob",
      compression: "DEFLATE",
      compressionOptions: { level: 6 }
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");

    anchor.href = url;
    anchor.download =
      safeFilename(state.projectName) + ".zip";

    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1500);

  } catch (error) {
    showError("ZIP export failed: " + error.message);

  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

function loadJSZip() {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[data-forge-jszip="true"]'
    );

    if (existing) {
      existing.addEventListener("load", resolve, { once: true });
      existing.addEventListener("error", reject, { once: true });
      return;
    }

    const script = document.createElement("script");

    script.src =
      "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";

    script.dataset.forgeJszip = "true";

    script.onload = resolve;
    script.onerror = () => reject(
      new Error("Could not load ZIP library.")
    );

    document.head.appendChild(script);
  });
}

function safeFilename(name) {
  return String(name)
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .slice(0, 80) || "forge-project";
}

/* ==========================================
   WEBSITE PREVIEW
   ========================================== */

function updateWebsitePreview() {
  const mainFile = state.files.find(
    (file) => file.path === findMainFile(state.files)
  );

  if (!mainFile || !elements.websitePreview) return;

  const html = mainFile.content;

  const parser = new DOMParser();
  const documentPreview = parser.parseFromString(
    html,
    "text/html"
  );

  const base = documentPreview.createElement("base");
  base.href = getPreviewBaseUrl();

  documentPreview.head.prepend(base);

  /*
    Preview note:
    Relative CSS/JS paths can be resolved by the browser
    only when the generated project is hosted. We inject
    matching CSS and JavaScript files for local preview.
  */

  const cssFiles = state.files.filter(
    (file) => file.path.toLowerCase().endsWith(".css")
  );

  const jsFiles = state.files.filter(
    (file) => file.path.toLowerCase().endsWith(".js")
  );

  cssFiles.forEach((file) => {
    const style = documentPreview.createElement("style");
    style.textContent = file.content;
    documentPreview.head.appendChild(style);
  });

  jsFiles.forEach((file) => {
    const script = documentPreview.createElement("script");
    script.textContent = file.content;
    documentPreview.body.appendChild(script);
  });

  const finalHtml =
    "<!DOCTYPE html>\n" +
    documentPreview.documentElement.outerHTML;

  elements.websitePreview.srcdoc = finalHtml;
}

function getPreviewBaseUrl() {
  try {
    return getBackendUrl() + "/";
  } catch (_) {
    return window.location.href;
  }
}

function setPreviewDevice(device) {
  state.previewDevice = device;

  elements.websitePreview.classList.remove(
    "tablet",
    "mobile"
  );

  if (device !== "desktop") {
    elements.websitePreview.classList.add(device);
  }

  document.querySelectorAll(".preview-device").forEach((button) => {
    button.classList.toggle(
      "active",
      button.dataset.device === device
    );
  });
}

function openPreview() {
  const html = elements.websitePreview?.srcdoc;

  if (!html) {
    showError("Generate a website before opening its preview.");
    return;
  }

  const blob = new Blob(
    [html],
    { type: "text/html" }
  );

  const url = URL.createObjectURL(blob);
  window.open(url, "_blank", "noopener");

  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* ==========================================
   EXAMPLE PROMPTS
   ========================================== */

document.querySelectorAll(".example-card").forEach((card) => {
  card.addEventListener("click", () => {
    const prompt = card.dataset.prompt;

    if (prompt && elements.prompt) {
      elements.prompt.value = prompt;
      elements.prompt.dispatchEvent(
        new Event("input", { bubbles: true })
      );

      elements.prompt.focus();

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }
  });
});

/* ==========================================
   NAVIGATION & MOBILE SIDEBAR
   ========================================== */

const sidebar = $("#sidebar");

$("#mobileMenuBtn")?.addEventListener("click", () => {
  sidebar?.classList.toggle("open");
});

document.addEventListener("click", (event) => {
  if (
    window.innerWidth <= 760 &&
    sidebar?.classList.contains("open") &&
    !sidebar.contains(event.target) &&
    !$("#mobileMenuBtn")?.contains(event.target)
  ) {
    sidebar.classList.remove("open");
  }
});

$("#newProjectBtn")?.addEventListener("click", () => {
  elements.prompt.value = "";
  elements.prompt.dispatchEvent(
    new Event("input", { bubbles: true })
  );

  hideElement(elements.outputSection);
  hideElement(elements.progressSection);
  clearError();

  state.files = [];
  state.activeFile = null;

  window.scrollTo({ top: 0, behavior: "smooth" });
});

$("#projectsBtn")?.addEventListener("click", () => {
  alert("Project library will be added in a future version.");
});

$("#templatesBtn")?.addEventListener("click", () => {
  alert("Template library will be added in a future version.");
});

$("#historyBtn")?.addEventListener("click", () => {
  alert("Generation history will be added in a future version.");
});

$("#settingsBtn")?.addEventListener("click", () => {
  alert("Studio settings will be added in a future version.");
});

$("#profileMenuBtn")?.addEventListener("click", () => {
  alert("Profile management will be added in a future version.");
});

$("#helpBtn")?.addEventListener("click", () => {
  alert(
    "FORGE AI Studio\n\nDescribe your website idea and select Forge my website. Your backend must be online."
  );
});

/* ==========================================
   BUTTON EVENTS
   ========================================== */

elements.generateBtn?.addEventListener(
  "click",
  generateWebsite
);

elements.checkBackendBtn?.addEventListener(
  "click",
  checkBackend
);

$("#copyFileBtn")?.addEventListener(
  "click",
  copyActiveFile
);

$("#downloadFileBtn")?.addEventListener(
  "click",
  downloadActiveFile
);

$("#downloadZipBtn")?.addEventListener(
  "click",
  downloadProjectZip
);

$("#openPreviewBtn")?.addEventListener(
  "click",
  openPreview
);

$("#dismissErrorBtn")?.addEventListener(
  "click",
  clearError
);

document.querySelectorAll(".preview-device").forEach((button) => {
  button.addEventListener("click", () => {
    setPreviewDevice(button.dataset.device);
  });
});

/* ==========================================
   KEYBOARD SHORTCUTS
   ========================================== */

elements.prompt?.addEventListener("keydown", (event) => {
  if (
    (event.ctrlKey || event.metaKey) &&
    event.key === "Enter"
  ) {
    event.preventDefault();
    generateWebsite();
  }
});

/* ==========================================
   INITIALIZATION
   ========================================== */

function initializeForge() {
  setBackendStatus(false, "Backend not configured");

  if (elements.characterCount) {
    elements.characterCount.textContent =
      `0 / ${FORGE_CONFIG.MAX_PROMPT_LENGTH}`;
  }

  console.log(
    "%cFORGE AI Studio",
    "font-size:20px;font-weight:bold;color:#a78bfa"
  );

  console.log(
    "Frontend initialized. Configure BACKEND_URL to connect your backend."
  );
}

initializeForge();
