

const API_URL = "https://0z1rhzzqrb.execute-api.us-east-1.amazonaws.com/detect";

const imageInput = document.getElementById("imageInput");
const uploadArea = document.getElementById("uploadArea");
const previewContainer = document.getElementById("previewContainer");
const imagePreview = document.getElementById("imagePreview");
const resultCanvas = document.getElementById("resultCanvas");
const detectButton = document.getElementById("detectButton");
const removeImage = document.getElementById("removeImage");
const analysisMode = document.getElementById("analysisMode");

const faceCount = document.getElementById("faceCount");
const faceDetails = document.getElementById("faceDetails");
const detailsCount = document.getElementById("detailsCount");
const messageBox = document.getElementById("messageBox");
const resultStatus = document.getElementById("resultStatus");
const fileName = document.getElementById("fileName");
const metricLabel = document.querySelector(".metric-label");

let selectedFile = null;

const MAX_SIZE = 3 * 1024 * 1024;

// Update button according to selected analysis mode
function updateButtonLabel() {
    const mode = analysisMode.value;

    detectButton.innerHTML = mode === "celebrity"
        ? "<span>Recognize Celebrity</span><span>→</span>"
        : "<span>Analyze Faces</span><span>→</span>";
}

// Change analysis mode
analysisMode.addEventListener("change", function () {
    updateButtonLabel();
    clearResults();
    clearCanvas();
    showMessage("Analysis mode changed. Click the button to analyze your image.");
});

// Select image
imageInput.addEventListener("change", function () {
    const file = this.files[0];

    if (!file) return;

    if (!["image/jpeg", "image/png"].includes(file.type)) {
        showMessage("Please select a JPG or PNG image.", "error");
        imageInput.value = "";
        return;
    }

    if (file.size > MAX_SIZE) {
        showMessage("Image size must be 3 MB or smaller.", "error");
        imageInput.value = "";
        return;
    }

    selectedFile = file;

    const reader = new FileReader();

    reader.onload = function (event) {
        imagePreview.onload = function () {
            previewContainer.hidden = false;
            uploadArea.hidden = true;

            fileName.textContent = file.name;
            detectButton.disabled = false;

            clearResults();
            clearCanvas();

            showMessage("Image uploaded successfully. Ready for analysis.");
        };

        imagePreview.src = event.target.result;
    };

    reader.onerror = function () {
        showMessage("Unable to read the selected image.", "error");
    };

    reader.readAsDataURL(file);
});

// Remove selected image
removeImage.addEventListener("click", function () {
    resetApplication();
});

// Drag and drop support
uploadArea.addEventListener("dragover", function (event) {
    event.preventDefault();
    uploadArea.classList.add("drag-active");
});

uploadArea.addEventListener("dragleave", function () {
    uploadArea.classList.remove("drag-active");
});

uploadArea.addEventListener("drop", function (event) {
    event.preventDefault();
    uploadArea.classList.remove("drag-active");

    const file = event.dataTransfer.files[0];

    if (!file) return;

    const transfer = new DataTransfer();
    transfer.items.add(file);
    imageInput.files = transfer.files;

    imageInput.dispatchEvent(new Event("change"));
});

// Analyze image using selected mode
detectButton.addEventListener("click", async function () {
    if (!selectedFile) {
        showMessage("Please upload an image first.", "error");
        return;
    }

    const mode = analysisMode.value;

    detectButton.disabled = true;
    detectButton.innerHTML = "<span>Analyzing image...</span><span>⌛</span>";

    resultStatus.textContent = "Processing";
    showMessage("Connecting to Amazon Rekognition. Please wait...");

    clearResults();
    clearCanvas();

    try {
        const base64Image = await convertToBase64(selectedFile);

        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                image: base64Image,
                imageType: selectedFile.type,
                mode: mode
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Analysis request failed.");
        }

        if (result.success !== true) {
            throw new Error(result.error || "Unexpected response from the server.");
        }

        if (mode === "celebrity") {
            if (!Array.isArray(result.celebrities)) {
                throw new Error("Unexpected celebrity recognition response.");
            }

            displayCelebrityResults(result);
        } else {
            if (!Array.isArray(result.faces)) {
                throw new Error("Unexpected face detection response.");
            }

            displayResults(result);
        }

    } catch (error) {
        console.error("Analysis error:", error);

        resultStatus.textContent = "Failed";

        showMessage(
            error.message || "Unable to connect to the analysis service.",
            "error"
        );

        faceCount.textContent = "--";

    } finally {
        detectButton.disabled = false;
        updateButtonLabel();
    }
});

// Convert selected image to Base64
function convertToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = function () {
            const dataURL = reader.result;
            resolve(dataURL.split(",")[1]);
        };

        reader.onerror = function () {
            reject(new Error("Unable to process the selected image."));
        };

        reader.readAsDataURL(file);
    });
}

// Display face detection results
function displayResults(result) {
    const faces = result.faces;

    metricLabel.textContent = "FACES DETECTED";
    faceCount.textContent = result.faceCount ?? faces.length;

    detailsCount.textContent =
        `${faces.length} ${faces.length === 1 ? "result" : "results"}`;

    resultStatus.textContent = "Completed";

    if (faces.length === 0) {
        showMessage("Analysis completed. No faces were detected.", "success");

        faceDetails.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⌕</div>
                <p>No faces were found in this image.</p>
            </div>
        `;

        return;
    }

    showMessage(
        `Analysis completed successfully. ${faces.length} face(s) detected.`,
        "success"
    );

    drawBoundingBoxes(faces);

    faceDetails.innerHTML = "";

    faces.forEach((face) => {
        const card = document.createElement("div");
        card.className = "face-item";

        const header = document.createElement("div");
        header.className = "face-item-header";

        const title = document.createElement("h4");
        title.textContent = `Face ${face.faceNumber}`;

        const confidence = document.createElement("span");
        confidence.className = "confidence";
        confidence.textContent = `${face.confidence}% Confidence`;

        header.append(title, confidence);

        const attributes = face.attributes || {};

        const grid = document.createElement("div");
        grid.className = "attribute-grid";

        const age = attributes.ageRange
            ? `${attributes.ageRange.Low}–${attributes.ageRange.High}`
            : "Unavailable";

        const gender = attributes.gender?.Value || "Unavailable";

        const smile = attributes.smile?.Value === undefined
            ? "Unavailable"
            : attributes.smile.Value ? "Yes" : "No";

        const eyes = attributes.eyesOpen?.Value === undefined
            ? "Unavailable"
            : attributes.eyesOpen.Value ? "Open" : "Closed";

        const mouth = attributes.mouthOpen?.Value === undefined
            ? "Unavailable"
            : attributes.mouthOpen.Value ? "Open" : "Closed";

        const glasses = attributes.eyeglasses?.Value === undefined
            ? "Unavailable"
            : attributes.eyeglasses.Value ? "Yes" : "No";

        const sunglasses = attributes.sunglasses?.Value === undefined
            ? "Unavailable"
            : attributes.sunglasses.Value ? "Yes" : "No";

        const emotions = Array.isArray(attributes.emotions)
            ? attributes.emotions
                .slice(0, 3)
                .map(item => item.Type)
                .join(", ")
            : "Unavailable";

        const values = [
            ["Estimated Age Range", age],
            ["Gender Estimate", gender],
            ["Smile", smile],
            ["Eyes", eyes],
            ["Mouth", mouth],
            ["Eyeglasses", glasses],
            ["Sunglasses", sunglasses],
            ["Emotions", emotions]
        ];

        values.forEach(([label, value]) => {
            const item = document.createElement("div");
            item.className = "attribute";

            const labelElement = document.createElement("span");
            labelElement.textContent = label;

            const valueElement = document.createElement("strong");
            valueElement.textContent = value;

            item.append(labelElement, valueElement);
            grid.appendChild(item);
        });

        card.append(header, grid);
        faceDetails.appendChild(card);
    });
}

// Display celebrity recognition results
function displayCelebrityResults(result) {
    const celebrities = result.celebrities;
    const unrecognized = Array.isArray(result.unrecognizedFaces)
        ? result.unrecognizedFaces
        : [];

    metricLabel.textContent = "CELEBRITIES RECOGNIZED";
    faceCount.textContent = result.celebrityCount ?? celebrities.length;

    detailsCount.textContent =
        `${celebrities.length} ${celebrities.length === 1 ? "result" : "results"}`;

    resultStatus.textContent = "Completed";
    faceDetails.innerHTML = "";

    if (celebrities.length === 0) {
        showMessage(
            `Analysis completed. No supported celebrities were recognized. ${unrecognized.length} unrecognized face(s) found.`,
            "success"
        );

        faceDetails.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">⌕</div>
                <p>No supported celebrities were recognized in this image.</p>
                <p>People may still be present but not match the supported celebrity database.</p>
            </div>
        `;

        return;
    }

    showMessage(
        `Recognition completed. ${celebrities.length} supported celebrity match(es) found.`,
        "success"
    );

    drawCelebrityBoundingBoxes(celebrities);

    celebrities.forEach((celebrity) => {
        const card = document.createElement("div");
        card.className = "face-item";

        const header = document.createElement("div");
        header.className = "face-item-header";

        const title = document.createElement("h4");
        title.textContent = celebrity.name || "Unknown celebrity";

        const confidence = document.createElement("span");
        confidence.className = "confidence";
        confidence.textContent =
            `${Number(celebrity.confidence || 0).toFixed(2)}% Confidence`;

        header.append(title, confidence);

        const grid = document.createElement("div");
        grid.className = "attribute-grid";

        const item = document.createElement("div");
        item.className = "attribute";

        const label = document.createElement("span");
        label.textContent = "Recognition";

        const value = document.createElement("strong");
        value.textContent = "Supported celebrity match";

        item.append(label, value);
        grid.appendChild(item);

        card.append(header, grid);

        // Add verified HTTPS information links, when provided by AWS
        if (Array.isArray(celebrity.urls)) {
            const links = celebrity.urls.filter(url =>
                typeof url === "string" && url.startsWith("https://")
            );

            if (links.length > 0) {
                const linkContainer = document.createElement("div");
                linkContainer.className = "attribute";

                const linkTitle = document.createElement("span");
                linkTitle.textContent = "More information";

                linkContainer.appendChild(linkTitle);

                links.forEach(url => {
                    const link = document.createElement("a");
                    link.href = url;
                    link.textContent = "View source";
                    link.target = "_blank";
                    link.rel = "noopener noreferrer";
                    linkContainer.appendChild(link);
                });

                card.appendChild(linkContainer);
            }
        }

        faceDetails.appendChild(card);
    });

    if (unrecognized.length > 0) {
        const note = document.createElement("p");
        note.className = "privacy-note";
        note.textContent =
            `${unrecognized.length} additional face(s) were detected but not recognized as supported celebrities.`;

        faceDetails.appendChild(note);
    }
}

// Draw bounding boxes around detected faces
function drawBoundingBoxes(faces) {
    drawBoxes(faces, face => `Face ${face.faceNumber}`);
}

// Draw bounding boxes around recognized celebrities
function drawCelebrityBoundingBoxes(celebrities) {
    drawBoxes(celebrities, celebrity => celebrity.name || "Celebrity");
}

// Shared bounding-box drawing function
function drawBoxes(items, getLabel) {
    const canvas = resultCanvas;
    const image = imagePreview;

    if (!image.naturalWidth || !image.naturalHeight) return;

    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;

    const context = canvas.getContext("2d");

    context.lineWidth = Math.max(3, image.naturalWidth * 0.004);
    context.strokeStyle = "#00E6A8";
    context.fillStyle = "#00E6A8";

    const fontSize = Math.max(16, image.naturalWidth * 0.025);
    context.font = `bold ${fontSize}px Arial`;

    items.forEach((item) => {
        const box = item.boundingBox;

        if (!box) return;

        const x = box.left * canvas.width;
        const y = box.top * canvas.height;
        const width = box.width * canvas.width;
        const height = box.height * canvas.height;

        context.strokeRect(x, y, width, height);

        const label = getLabel(item);
        const labelWidth = context.measureText(label).width + 12;
        const labelY = Math.max(fontSize + 6, y);

        context.fillRect(
            x,
            Math.max(0, labelY - fontSize - 6),
            labelWidth,
            fontSize + 8
        );

        context.fillStyle = "#14251f";
        context.fillText(
            label,
            x + 6,
            labelY - 5
        );

        context.fillStyle = "#00E6A8";
    });
}

// Clear previous results
function clearResults() {
    faceCount.textContent = "--";
    detailsCount.textContent = "0 results";
    resultStatus.textContent = "Waiting";

    metricLabel.textContent = analysisMode.value === "celebrity"
        ? "CELEBRITIES RECOGNIZED"
        : "FACES DETECTED";

    faceDetails.innerHTML = `
        <div class="empty-state">
            <div class="empty-icon">⌕</div>
            <p>Analysis results will appear here.</p>
        </div>
    `;
}

// Clear bounding-box canvas
function clearCanvas() {
    const context = resultCanvas.getContext("2d");
    context.clearRect(0, 0, resultCanvas.width, resultCanvas.height);
}

// Display messages
function showMessage(message, type = "") {
    messageBox.textContent = message;
    messageBox.className = "message-box";

    if (type) {
        messageBox.classList.add(type);
    }
}

// Reset application
function resetApplication() {
    selectedFile = null;
    imageInput.value = "";
    imagePreview.removeAttribute("src");

    previewContainer.hidden = true;
    uploadArea.hidden = false;

    detectButton.disabled = true;

    clearCanvas();
    clearResults();

    showMessage("Upload an image and click Analyze Faces to see the results.");
    updateButtonLabel();
}

// Initialize button text
updateButtonLabel();
